import { EventHandler, L10n, remove } from '@syncfusion/ej2-base';
import { AutoComplete, FilteringEventArgs, PopupEventArgs, SelectEventArgs } from '@syncfusion/ej2-dropdowns';
import { Query } from '@syncfusion/ej2-data';
import { RuleModel } from '@syncfusion/ej2-querybuilder';
import { Tooltip } from '@syncfusion/ej2-popups';
import * as events from '../base/constant';
import { IGrid } from '../base/interface';
import { ServiceLocator } from '../services/service-locator';
import {
    QueryColumnInfo, QueryColumnType, QueryParseError, QueryParseResult, QueryToken, QueryOperatorInfo,
    getQueryOperator, getQuerySpelling, parseQuery, tokenizeQuery, serializeQueryRules, serializeQueryRulesForDisplay
} from '../common/query-processor';
import { AdvancedFilter } from './advanced-filter';

/** @hidden */
export interface QuerySuggestion {
    text: string;
    value: string;
    kind: 'column' | 'operator' | 'logical';
}

/** @hidden */
export type QuerySuggestionContext = 'column' | 'operator' | 'logical' | 'none';

class QueryFilterAutoComplete extends AutoComplete {
    private suggestionList: HTMLElement | null = null;
    private listMouseDownHandler: Function = this.preventBlurOnListMouseDown.bind(this);

    /**
     * Clearing the input leaves `queryString` as null (set by refreshSuggestions), while the base AutoComplete
     * reads `queryString.length` when its own keyup filtering runs after Backspace. Use an empty string instead.
     *
     * @returns {void}
     */
    public normalizeQueryString(): void {
        if (this.queryString === null || this.queryString === undefined) {
            this.queryString = '';
        }
    }

    public refreshSuggestions(dataSource: { [key: string]: Object }[], queryString: string): void {
        this.queryString = queryString;
        this.setProperties({ dataSource: dataSource }, true);
        if (!this.list) {
            this.renderList();
        }
        if (this.suggestionList !== this.list) {
            if (this.suggestionList) {
                EventHandler.remove(this.suggestionList, 'mousedown', this.listMouseDownHandler);
            }
            this.suggestionList = this.list;
            EventHandler.add(this.suggestionList, 'mousedown', this.listMouseDownHandler);
        }
        if (queryString === '') {
            this.queryString = null;
            this.beforePopupOpen = true;
            this.resetList(dataSource, this.fields, new Query());
            this.normalizeQueryString();
            return;
        }
        this.filter(dataSource, new Query());
    }

    public destroy(): void {
        if (this.suggestionList) {
            EventHandler.remove(this.suggestionList, 'mousedown', this.listMouseDownHandler);
            this.suggestionList = null;
        }
        super.destroy();
    }

    private preventBlurOnListMouseDown(event: Event): void {
        event.preventDefault();
    }
}

/** @hidden */
export class QueryFilter {
    private parent: IGrid;
    private serviceLocator: ServiceLocator;
    private l10n: L10n;
    private rowElement: HTMLElement | null = null;
    private inputElement: HTMLInputElement | null = null;
    private autoComplete: QueryFilterAutoComplete | null = null;
    private applyButton: HTMLButtonElement | null = null;
    private builderButton: HTMLButtonElement | null = null;
    private errorElement: HTMLElement | null = null;
    private validationTooltip: Tooltip | null = null;
    private validationTooltipContent: HTMLElement | null = null;
    private suggestions: QuerySuggestion[] = [];
    private preservePopupAfterSelection: boolean = false;
    private isInsertingSuggestion: boolean = false;
    private suppressSuggestionsOnFocus: boolean = false;
    /** @hidden */
    public isPopupOpen: boolean = false;
    private draftRules: RuleModel | null = null;
    private appliedRangeText: string = '';
    private isValid: boolean = true;
    private inputHandler: Function = this.onInput.bind(this);
    private keyDownHandler: Function = this.onKeyDown.bind(this);
    private focusHandler: Function = this.onFocus.bind(this);
    private blurHandler: Function = this.onBlur.bind(this);
    private keyUpHandler: Function = this.onKeyUp.bind(this);
    private clickHandler: Function = this.onCaretMove.bind(this);
    private documentMouseDownHandler: Function = this.onDocumentMouseDown.bind(this);
    private applyHandler: Function = this.onApplyClick.bind(this);
    private builderHandler: Function = this.onBuilderClick.bind(this);
    private dataBoundFocusHandler: Function = this.focusContentAfterDataBound.bind(this);

    private ownAdvancedFilter: AdvancedFilter | null = null;

    constructor(parent: IGrid, serviceLocator?: ServiceLocator) {
        this.parent = parent;
        this.serviceLocator = serviceLocator as ServiceLocator;
        this.l10n = this.serviceLocator.getService<L10n>('localization');
        this.addEventListener();
    }

    protected getModuleName(): string {
        return 'queryFilter';
    }

    public addEventListener(): void {
        if (this.parent.isDestroyed) { return; }
        this.parent.on(events.headerRefreshed, this.render, this);
    }

    public removeEventListener(): void {
        if (this.parent.isDestroyed) { return; }
        this.parent.off(events.headerRefreshed, this.render);
    }

    public render(): void {
        if (!this.parent.element) {
            return;
        }
        if (!this.parent.allowQueryFilter) {
            this.destroyRow();
            return;
        }
        this.l10n = this.serviceLocator.getService<L10n>('localization');
        if (this.rowElement && !!this.builderButton !== !!this.parent.allowAdvancedFiltering) {
            this.destroyRow();
        }
        if (!this.rowElement) {
            this.createRow();
        }
        this.insertRow();
        this.updateInputFromActiveRule();
    }

    /**
     * Returns the shared Advanced Filter module when injected; otherwise a private instance owned by this module,
     * so Query Filter works without injecting Filter or AdvancedFilter.
     *
     * @returns {AdvancedFilter} The advanced filter used to apply rules.
     * @hidden
     */
    public getAdvancedFilter(): AdvancedFilter | null {
        if (this.parent.advancedFilterModule) {
            return this.parent.advancedFilterModule;
        }
        if (!this.ownAdvancedFilter) {
            this.ownAdvancedFilter = new AdvancedFilter(this.parent, this.serviceLocator);
        }
        return this.ownAdvancedFilter;
    }

    public destroy(): void {
        this.removeEventListener();
        this.destroyRow();
        if (this.ownAdvancedFilter) {
            this.ownAdvancedFilter.destroy();
            this.ownAdvancedFilter = null;
        }
    }

    private destroyRow(): void {
        if (!this.parent.isDestroyed) {
            this.parent.off(events.dataBound, this.dataBoundFocusHandler);
        }
        EventHandler.remove(document, 'mousedown', this.documentMouseDownHandler);
        if (this.inputElement) {
            EventHandler.remove(this.inputElement, 'input', this.inputHandler);
            EventHandler.remove(this.inputElement, 'keydown', this.keyDownHandler);
            EventHandler.remove(this.inputElement, 'focus', this.focusHandler);
            EventHandler.remove(this.inputElement, 'blur', this.blurHandler);
            EventHandler.remove(this.inputElement, 'keyup', this.keyUpHandler);
            EventHandler.remove(this.inputElement, 'click', this.clickHandler);
        }
        if (this.applyButton) {
            EventHandler.remove(this.applyButton, 'click', this.applyHandler);
        }
        if (this.builderButton) {
            EventHandler.remove(this.builderButton, 'click', this.builderHandler);
        }
        if (this.validationTooltip) {
            this.validationTooltip.destroy();
            this.validationTooltip = null;
            this.validationTooltipContent = null;
        }
        this.closePopup();
        if (this.autoComplete) {
            this.autoComplete.destroy();
            this.autoComplete = null;
        }
        if (this.rowElement) {
            remove(this.rowElement);
            this.rowElement = null;
        }
        this.inputElement = null;
        this.applyButton = null;
        this.builderButton = null;
        this.errorElement = null;
        this.draftRules = null;
    }

    private createRow(): void {
        const row: HTMLElement = this.parent.createElement('div', {
            className: 'e-queryfilterrow' + (this.parent.cssClass ? ' ' + this.parent.cssClass : ''),
            attrs: { role: 'search', 'aria-label': this.l10n.getConstant('QueryFilter') }
        });
        const wrapper: HTMLElement = this.parent.createElement('div', { className: 'e-queryfilter-wrapper' });
        const input: HTMLInputElement = this.parent.createElement('input', {
            className: 'e-input e-queryfilter-input',
            attrs: {
                type: 'text',
                id: this.parent.element.id + '_queryfilter_input',
                'aria-label': this.l10n.getConstant('QueryFilter'),
                autocomplete: 'off',
                role: 'combobox',
                'aria-autocomplete': 'list',
                'aria-expanded': 'false',
                'aria-describedby': this.parent.element.id + '_queryfilter_status'
            }
        }) as HTMLInputElement;
        const error: HTMLElement = this.parent.createElement('span', {
            className: 'e-queryfilter-error e-queryfilter-sr-only',
            attrs: {
                id: this.parent.element.id + '_queryfilter_status',
                role: 'alert',
                'aria-live': 'polite'
            }
        });
        const applyButton: HTMLButtonElement = this.parent.createElement('button', {
            className: 'e-btn e-queryfilter-apply',
            attrs: { type: 'button', 'aria-label': this.l10n.getConstant('QueryFilterApply') }
        }) as HTMLButtonElement;
        applyButton.textContent = this.l10n.getConstant('QueryFilterApply');
        let builderButton: HTMLButtonElement | null = null;
        if (this.parent.allowAdvancedFiltering) {
            const builder: HTMLButtonElement = this.parent.createElement('button', {
                className: 'e-btn e-queryfilter-builder',
                attrs: { type: 'button', 'aria-label': this.l10n.getConstant('QueryFilterBuilder') }
            }) as HTMLButtonElement;
            const builderIcon: HTMLElement = this.parent.createElement('span', {
                className: 'e-icons e-adjustment',
                attrs: { 'aria-hidden': 'true' }
            });
            const builderLabel: HTMLElement = this.parent.createElement('span', {
                className: 'e-queryfilter-builder-label'
            });
            builderLabel.textContent = this.l10n.getConstant('QueryFilterBuilder');
            builder.appendChild(builderIcon);
            builder.appendChild(builderLabel);
            builderButton = builder;
        }

        wrapper.appendChild(input);
        wrapper.appendChild(applyButton);
        if (builderButton) {
            wrapper.appendChild(builderButton);
        }
        row.appendChild(wrapper);
        row.appendChild(error);

        this.rowElement = row;
        this.inputElement = input;
        this.errorElement = error;
        this.applyButton = applyButton;
        this.builderButton = builderButton;

        EventHandler.add(this.inputElement, 'keydown', this.keyDownHandler);
        EventHandler.add(this.inputElement, 'focus', this.focusHandler);
        EventHandler.add(this.inputElement, 'blur', this.blurHandler);
        EventHandler.add(this.inputElement, 'click', this.clickHandler);
        EventHandler.add(document, 'mousedown', this.documentMouseDownHandler);
        EventHandler.add(this.applyButton, 'click', this.applyHandler);
        if (this.builderButton) {
            EventHandler.add(this.builderButton, 'click', this.builderHandler);
        }

        this.autoComplete = new QueryFilterAutoComplete({
            dataSource: [],
            fields: { text: 'text', value: 'value' },
            allowCustom: true,
            autofill: false,
            filterType: 'Contains',
            minLength: 0,
            popupHeight: '340px',
            popupWidth: 250,
            showClearButton: false,
            enableRtl: this.parent.enableRtl,
            locale: this.parent.locale,
            filtering: (args: FilteringEventArgs): void => {
                args.preventDefaultAction = true;
                const context: QuerySuggestionContext = this.getSuggestionContext();
                const canShowSuggestions: boolean = context === 'column' || context === 'operator' ||
                    (context === 'logical' && (this.isValid || this.isCaretOnLogical()));
                const suggestionData: { [key: string]: Object }[] = this.getSuggestionDataSource();
                if (!canShowSuggestions || !suggestionData.length) {
                    args.cancel = true;
                    this.closePopup();
                    return;
                }
                this.autoComplete.normalizeQueryString();
                args.updateData(suggestionData, new Query());
            },
            select: (args: SelectEventArgs): void => {
                args.cancel = true;
                const selectedValue: string = args.item.getAttribute('data-value') || '';
                const index: number = this.suggestions.findIndex((suggestion: QuerySuggestion) =>
                    suggestion.value === selectedValue);
                if (index >= 0) {
                    // eslint-disable-next-line security/detect-object-injection
                    const suggestion: QuerySuggestion = this.suggestions[index];
                    const text: string = this.inputElement ? this.inputElement.value : '';
                    const range: { start: number, end: number } = this.getPartialTokenRange();
                    if (suggestion.kind === 'operator') {
                        const column: QueryColumnInfo | undefined = this.getColumnAtCaret();
                        this.preservePopupAfterSelection = false;
                        if (this.inputElement && document.activeElement !== this.inputElement) {
                            this.suppressSuggestionsOnFocus = true;
                        }
                        this.closePopup();
                        if (this.inputElement) {
                            const popup: HTMLElement | null = document.getElementById(this.inputElement.id + '_popup');
                            if (popup) {
                                popup.classList.remove('e-popup-open');
                                popup.classList.add('e-popup-close');
                            }
                        }
                        this.insertSuggestion(suggestion, text, range, column);
                    } else {
                        this.insertSuggestion(suggestion, text, range);
                    }
                }
            },
            open: (): void => {
                this.isPopupOpen = true;
                if (this.inputElement) {
                    this.inputElement.setAttribute('aria-expanded', 'true');
                }
            },
            close: (args: PopupEventArgs): void => {
                if (this.preservePopupAfterSelection) {
                    args.cancel = true;
                    this.isPopupOpen = true;
                    if (this.inputElement) {
                        this.inputElement.setAttribute('aria-expanded', 'true');
                    }
                    return;
                }
                this.isPopupOpen = false;
                if (this.inputElement) {
                    this.inputElement.setAttribute('aria-expanded', 'false');
                }
            }
        });
        this.autoComplete.appendTo(this.inputElement);
        EventHandler.add(this.inputElement, 'input', this.inputHandler);
        EventHandler.add(this.inputElement, 'keyup', this.keyUpHandler);
    }

    private insertRow(): void {
        if (!this.rowElement || !this.parent.element) {
            return;
        }
        const content: Element = this.parent.element.querySelector('.e-gridcontent');
        if (content && content.parentElement) {
            if (this.rowElement.parentElement !== content.parentElement ||
                content.parentElement.querySelector('.e-queryfilterrow') !== this.rowElement) {
                content.parentElement.insertBefore(this.rowElement, content);
            }
        } else if (this.rowElement.parentElement !== this.parent.element) {
            this.parent.element.appendChild(this.rowElement);
        }
    }

    public getQueryColumns(): QueryColumnInfo[] {
        const columns: QueryColumnInfo[] = [];
        const gridColumns: any[] = this.parent.getColumns() || [];
        const processColumns: (items: any[]) => void = (items: any[]): void => {
            for (const column of items) {
                if (column.columns && column.columns.length) {
                    processColumns(column.columns);
                    continue;
                }
                if (column.allowFiltering === false || !column.field) {
                    continue;
                }
                const operatorSet: string[] = this.getColumnOperators(column);
                if (!operatorSet.length) {
                    continue;
                }
                columns.push({
                    field: column.field,
                    label: column.headerText || column.field,
                    type: this.getColumnType(column),
                    operators: operatorSet,
                    format: column.format,
                    locale: this.parent.locale
                });
            }
        };
        processColumns(gridColumns);
        return columns;
    }

    private getColumnOperators(column: any): string[] {
        const advancedFilter: any = this.getAdvancedFilter();
        if (advancedFilter && typeof advancedFilter.getOperatorsForType === 'function') {
            const type: string = advancedFilter.mapGridTypeToQBType(column.type);
            return advancedFilter.getOperatorsForType(type) as string[];
        }
        return [];
    }

    private getColumnType(column: any): QueryColumnType {
        const advancedFilter: any = this.getAdvancedFilter();
        if (advancedFilter && typeof advancedFilter.mapGridTypeToQBType === 'function') {
            return advancedFilter.mapGridTypeToQBType(column.type) as QueryColumnType;
        }
        return 'string';
    }

    private onInput(): void {
        if (!this.isInsertingSuggestion) {
            this.preservePopupAfterSelection = false;
        }
        this.updateInputState();
        this.updateSuggestionsForContext(this.isValid);
        if (this.inputElement && !this.inputElement.value) {
            this.showColumnsWhenEmpty();
        }
    }

    private showColumnsWhenEmpty(): void {
        if (this.inputElement && !this.inputElement.value && document.activeElement === this.inputElement) {
            this.isPopupOpen = false;
            this.updateSuggestionsForContext(false);
        }
    }

    private onKeyUp(e: KeyboardEvent): void {
        if (this.inputElement && !this.inputElement.value) {
            this.showColumnsWhenEmpty();
        } else if (/^(Arrow(Left|Right)|Home|End)$/.test(e.key)) {
            this.onCaretMove();
        }
    }

    private onCaretMove(): void {
        this.updateSuggestionsForContext(this.isValid);
    }

    private updateInputState(): void {
        const text: string = this.inputElement ? this.inputElement.value : '';
        const result: QueryParseResult = parseQuery(text, this.getQueryColumns());
        this.isValid = result.isValid;
        this.draftRules = result.rules;
        this.updateValidationState(result.error);
        this.updateActionState();
    }

    private updateValidationState(error: QueryParseError | null): void {
        if (!this.inputElement) {
            return;
        }
        const validationElement: HTMLElement = this.inputElement.parentElement;
        if (error) {
            validationElement.classList.add('e-error');
            this.inputElement.classList.add('e-invalid');
            this.inputElement.setAttribute('aria-invalid', 'true');
            if (this.errorElement) {
                const errorText: string = this.getErrorText(error);
                this.errorElement.textContent = errorText;
                this.showValidationTooltip(errorText);
            }
        } else {
            validationElement.classList.remove('e-error');
            this.inputElement.classList.remove('e-invalid');
            this.inputElement.setAttribute('aria-invalid', 'false');
            if (this.errorElement) {
                this.errorElement.textContent = '';
            }
            if (this.validationTooltip) {
                this.validationTooltip.close();
            }
        }
    }

    private showValidationTooltip(message: string): void {
        if (!this.inputElement) {
            return;
        }
        if (!this.validationTooltip) {
            const content: HTMLElement = this.parent.createElement('label', {
                className: 'e-error',
                attrs: {
                    for: this.inputElement.id,
                    id: this.inputElement.id + '_validation_error'
                }
            });
            this.validationTooltipContent = content;
            this.validationTooltip = new Tooltip({
                content: content,
                cssClass: 'e-griderror e-queryfilter-validation-tooltip',
                enableRtl: this.parent.enableRtl,
                opensOn: 'Custom',
                position: 'BottomCenter',
                offsetY: 9,
                target: '.e-queryfilter-input',
                animation: {
                    open: { effect: 'None', duration: 0 },
                    close: { effect: 'None', duration: 0 }
                }
            }, this.parent.element);
        }
        if (this.validationTooltipContent) {
            this.validationTooltipContent.textContent = message;
        }
        this.validationTooltip.open(this.inputElement);
    }

    private getErrorText(error: QueryParseError): string {
        const text: string = this.l10n.getConstant(error.message);
        if (!error.field && !error.operator) {
            return text;
        }
        return text.replace('{{field}}', error.field || '').replace('{{operator}}', error.operator || '');
    }

    private updateActionState(): void {
        if (this.applyButton) {
            const text: string = this.inputElement ? this.inputElement.value : '';
            const changed: boolean = !this.isSameAsActiveFilter(text);
            const canApply: boolean = this.isValid && changed;
            this.applyButton.disabled = !canApply;
            this.applyButton.setAttribute('aria-disabled', (!canApply).toString());
        }
        if (this.builderButton) {
            this.builderButton.disabled = !this.isValid;
            this.builderButton.setAttribute('aria-disabled', (!this.isValid).toString());
        }
    }

    private isSameAsActiveFilter(text: string): boolean {
        const active: string = this.getKeptQueryText() || this.getActiveQueryDisplayText();
        const draft: string = (text || '').trim();
        if (!active && !draft) {
            return true;
        }
        if (!active || !draft) {
            return false;
        }
        return active === draft;
    }

    public getActiveQueryText(): string {
        return this.serializeActiveQuery(false);
    }

    private getActiveQueryDisplayText(): string {
        return this.serializeActiveQuery(true);
    }

    private serializeActiveQuery(formatDatesForDisplay: boolean): string {
        const advancedFilter: AdvancedFilter | null = this.getAdvancedFilter();
        const rule: RuleModel | null = advancedFilter ? advancedFilter.getRule() : null;
        if (!rule) {
            return '';
        }
        const columns: QueryColumnInfo[] = this.getQueryColumns();
        return formatDatesForDisplay
            ? serializeQueryRulesForDisplay(rule, columns)
            : serializeQueryRules(rule, columns);
    }

    private getKeptQueryText(): string {
        if (this.appliedRangeText && this.getActiveQueryText() ===
            serializeQueryRules(parseQuery(this.appliedRangeText, this.getQueryColumns()).rules, this.getQueryColumns())) {
            return this.appliedRangeText;
        }
        this.appliedRangeText = '';
        return '';
    }

    private updateInputFromActiveRule(): void {
        if (!this.inputElement) {
            return;
        }
        const active: string = this.getKeptQueryText() || this.getActiveQueryDisplayText();
        if (this.inputElement.value !== active) {
            this.inputElement.value = active;
        }
        const result: QueryParseResult = parseQuery(active, this.getQueryColumns());
        this.isValid = result.isValid;
        this.draftRules = result.rules;
        this.updateValidationState(result.error);
        this.updateActionState();
    }

    private onApplyClick(): void {
        this.applyQuery();
    }

    public applyQuery(query?: string): boolean {
        const advancedFilter: AdvancedFilter | null = this.getAdvancedFilter();
        if (!advancedFilter) {
            return false;
        }
        const text: string = query !== undefined ? query : (this.inputElement ? this.inputElement.value : '');
        if (!text || !text.trim()) {
            advancedFilter.clearFilter();
            this.draftRules = null;
            this.isValid = true;
            this.updateValidationState(null);
            this.updateActionState();
            return true;
        }
        const result: QueryParseResult = parseQuery(text, this.getQueryColumns());
        if (!result.isValid || !result.rules) {
            this.isValid = false;
            this.updateValidationState(result.error);
            this.updateActionState();
            return false;
        }
        this.draftRules = result.rules;
        this.isValid = true;
        advancedFilter.applyFilter(result.rules);
        this.appliedRangeText = /between\s*\(/i.test(text) ? text.trim() : '';
        const displayText: string = this.appliedRangeText ||
            serializeQueryRulesForDisplay(result.rules, this.getQueryColumns());
        if (this.inputElement && this.inputElement.value !== displayText) {
            this.inputElement.value = displayText;
        }
        this.updateValidationState(null);
        this.updateActionState();
        return true;
    }

    private onBuilderClick(): void {
        const advancedFilter: AdvancedFilter | null = this.parent.allowAdvancedFiltering ? this.getAdvancedFilter() : null;
        if (!advancedFilter || !this.isValid) {
            return;
        }
        const rule: RuleModel = this.draftRules || advancedFilter.getRule() || { condition: 'and', rules: [] };
        advancedFilter.setDialogRule(rule);
        advancedFilter.openDialog();
    }

    private onKeyDown(e: Event): void {
        const event: KeyboardEvent = e as KeyboardEvent;
        if (event.key === 'Escape' && this.isPopupOpen) {
            event.preventDefault();
            this.closePopup();
            return;
        }
        if (event.key === 'Enter' && this.isPopupOpen) {
            return;
        }
        if (event.key === 'Enter') {
            event.preventDefault();
            this.parent.off(events.dataBound, this.dataBoundFocusHandler);
            this.parent.on(events.dataBound, this.dataBoundFocusHandler, this);
            if (!this.applyQuery()) {
                this.parent.off(events.dataBound, this.dataBoundFocusHandler);
            }
        }
    }

    private focusContentAfterDataBound(): void {
        this.parent.off(events.dataBound, this.dataBoundFocusHandler);
        if (this.parent.focusModule) {
            this.parent.focusModule.focusContent();
        }
    }

    private onFocus(): void {
        if (this.suppressSuggestionsOnFocus) {
            this.suppressSuggestionsOnFocus = false;
            return;
        }
        this.updateSuggestionsForContext(false);
    }

    private onDocumentMouseDown(e: MouseEvent): void {
        if (!this.isPopupOpen || !this.inputElement) {
            return;
        }
        const target: HTMLElement = e.target as HTMLElement;
        const popup: HTMLElement | null = document.getElementById(this.inputElement.id + '_popup');
        if (target !== this.inputElement && !(popup && popup.contains(target))) {
            this.closePopup();
        }
    }

    private onBlur(): void {
        this.closePopup();
    }

    public getColumnSuggestions(filter: string): QuerySuggestion[] {
        const partial: string = (filter || '').toLowerCase();
        const suggestions: QuerySuggestion[] = [];
        for (const column of this.getQueryColumns()) {
            if (!partial || column.field.toLowerCase().indexOf(partial) >= 0 ||
                column.label.toLowerCase().indexOf(partial) >= 0) {
                suggestions.push({
                    text: column.label,
                    value: '[' + column.field.replace(/]/g, ']]') + ']',
                    kind: 'column'
                });
            }
        }
        return suggestions;
    }

    public getOperatorSuggestions(column: QueryColumnInfo): QuerySuggestion[] {
        const suggestions: QuerySuggestion[] = [];
        for (const operator of column.operators || []) {
            const spelling: string = getQuerySpelling(operator);
            if (spelling) {
                suggestions.push({ text: spelling, value: spelling, kind: 'operator' });
            }
        }
        return suggestions;
    }

    public getLogicalSuggestions(): QuerySuggestion[] {
        const suggestions: QuerySuggestion[] = [
            { text: 'AND', value: 'AND', kind: 'logical' },
            { text: 'OR', value: 'OR', kind: 'logical' }
        ];
        const selectedOperator: string = this.getQueryChainLogicalOperator();
        return selectedOperator ? suggestions.filter((item: QuerySuggestion) => item.value === selectedOperator) : suggestions;
    }

    private getQueryChainLogicalOperator(): string {
        if (!this.inputElement) {
            return '';
        }
        const text: string = this.inputElement.value;
        const caret: number = this.inputElement.selectionStart === null ? text.length : this.inputElement.selectionStart;
        const tokens: QueryToken[] = tokenizeQuery(text);
        let rangeSeparatorPending: boolean = false;
        for (const token of tokens) {
            if (token.start >= caret || token.type === 'end') {
                break;
            }
            if (token.type === 'operator') {
                const operatorInfo: QueryOperatorInfo = getQueryOperator(token.value);
                if (operatorInfo && operatorInfo.isRange) {
                    rangeSeparatorPending = true;
                }
            } else if (token.type === 'logical') {
                if (rangeSeparatorPending && token.value === 'AND') {
                    rangeSeparatorPending = false;
                    continue;
                }
                return token.value;
            }
        }
        return '';
    }

    public getSuggestionContext(): QuerySuggestionContext {
        if (!this.inputElement) {
            return 'none';
        }
        const text: string = this.inputElement.value;
        const caret: number = this.inputElement.selectionStart === null ? text.length : this.inputElement.selectionStart;
        const tokens: QueryToken[] = tokenizeQuery(text);
        const previous: QueryToken[] = tokens.filter((token: QueryToken) => token.start < caret && token.type !== 'end');
        if (!previous.length) {
            return 'column';
        }
        const last: QueryToken = previous[previous.length - 1];
        if (last.type === 'field') {
            if (this.getFieldAtCaret()) {
                return 'column';
            }
            return last.end === caret && !this.isInsertingSuggestion ? 'none' : 'operator';
        }
        if (last.type === 'unknown') {
            return 'column';
        }
        if (last.type === 'operator') {
            const info: QueryOperatorInfo = getQueryOperator(last.value);
            if (info && (info.isUnary || info.isRange)) {
                return 'operator';
            }
            return last.end === caret ? 'operator' : 'none';
        }
        if (last.type === 'logical' && caret <= last.end) {
            return 'logical';
        }
        if (last.type === 'string' || last.type === 'number' || last.type === 'boolean' || last.type === 'date') {
            return last.end <= caret && /\s/.test(text.substring(last.end, caret)) ? 'logical' : 'none';
        }
        if (last.type === 'rparen') {
            let open: number = previous.length - 2;
            // eslint-disable-next-line security/detect-object-injection
            while (open >= 0 && previous[open].type !== 'lparen') {
                open--;
            }
            const before: QueryToken | undefined = open > 0 ? previous[open - 1] : undefined;
            const info: QueryOperatorInfo | undefined = before && before.type === 'operator' ? getQueryOperator(before.value) : undefined;
            if (info && info.isRange) {
                return last.end <= caret && /\s/.test(text.substring(last.end, caret)) ? 'logical' : 'none';
            }
        }
        return 'column';
    }

    private getFieldAtCaret(): QueryToken | undefined {
        if (!this.inputElement) {
            return undefined;
        }
        const text: string = this.inputElement.value;
        const caret: number = this.inputElement.selectionStart === null ? text.length : this.inputElement.selectionStart;
        return tokenizeQuery(text).filter((token: QueryToken) => {
            const closed: boolean = token.end - token.start > 1 && text.charAt(token.end - 1) === ']';
            return token.type === 'field' && caret > token.start && (closed ? caret < token.end : caret <= token.end);
        })[0];
    }

    private isCaretOnLogical(): boolean {
        const text: string = this.inputElement ? this.inputElement.value : '';
        const caret: number = this.inputElement.selectionStart === null ? text.length : this.inputElement.selectionStart;
        return tokenizeQuery(text).some((token: QueryToken) => token.type === 'logical' && caret > token.start && caret <= token.end);
    }

    private getPartialTokenRange(): { start: number, end: number } {
        const text: string = this.inputElement ? this.inputElement.value : '';
        const caret: number = this.inputElement && this.inputElement.selectionStart !== null ?
            this.inputElement.selectionStart : text.length;
        const field: QueryToken | undefined = this.getFieldAtCaret();
        if (field) {
            return { start: field.start, end: field.end };
        }
        let start: number = caret;
        while (start > 0) {
            const char: string = text.charAt(start - 1);
            if (/\s/.test(char) || char === '(' || char === ')' || char === '[' || char === ']' || char === '"') {
                break;
            }
            start--;
        }
        return { start: start, end: caret };
    }

    public updateSuggestions(): void {
        this.updateSuggestionsForContext(true);
    }

    private updateSuggestionsForContext(showLogical: boolean): void {
        if (!this.inputElement) {
            return;
        }
        const context: QuerySuggestionContext = this.getSuggestionContext();
        const text: string = this.inputElement.value;
        const caret: number = this.inputElement.selectionStart === null ? text.length : this.inputElement.selectionStart;
        const last: QueryToken | undefined = tokenizeQuery(text).filter((token: QueryToken) =>
            token.start < caret && token.type !== 'end').pop();
        if (context === 'column') {
            const field: QueryToken | undefined = this.getFieldAtCaret();
            if (field) {
                const typed: string = text.substring(field.start + 1, caret).toLowerCase();
                this.showSuggestions(this.getColumnSuggestions(typed).filter((item: QuerySuggestion) =>
                    item.text.toLowerCase().indexOf(typed) === 0 || item.value.toLowerCase().indexOf('[' + typed) === 0));
            } else {
                const range: { start: number, end: number } = this.getPartialTokenRange();
                this.showSuggestions(this.getColumnSuggestions(text.substring(range.start, range.end)));
            }
        } else if (context === 'operator') {
            const column: QueryColumnInfo = this.getColumnAtCaret();
            if (column) {
                const typed: string = last && last.type === 'operator' && last.end === caret
                    ? text.substring(last.start, caret).toLowerCase() : '';
                this.showSuggestions(this.getOperatorSuggestions(column).filter((item: QuerySuggestion) =>
                    item.value.toLowerCase().indexOf(typed) >= 0));
            } else {
                this.closePopup();
            }
        } else if (context === 'logical' && (showLogical || this.isCaretOnLogical())) {
            const typed: string = last && last.type === 'logical' && caret <= last.end
                ? text.substring(last.start, caret).toUpperCase() : '';
            this.showSuggestions(this.getLogicalSuggestions().filter((item: QuerySuggestion) =>
                item.value.indexOf(typed) === 0));
        } else {
            this.closePopup();
        }
    }

    private getColumnAtCaret(): QueryColumnInfo | undefined {
        if (!this.inputElement) {
            return undefined;
        }
        const text: string = this.inputElement.value;
        const caret: number = this.inputElement.selectionStart === null ? text.length : this.inputElement.selectionStart;
        const tokens: QueryToken[] = tokenizeQuery(text);
        const fields: QueryToken[] = tokens.filter((token: QueryToken) => token.type === 'field' && token.start < caret);
        if (!fields.length) {
            return undefined;
        }
        const field: string = fields[fields.length - 1].value;
        return this.getQueryColumns().filter((column: QueryColumnInfo) => column.field === field)[0];
    }

    private showSuggestions(items: QuerySuggestion[]): void {
        this.suggestions = items;
        if (!items.length || !this.autoComplete) {
            this.closePopup();
            return;
        }
        const suggestionData: { [key: string]: Object }[] = this.getSuggestionDataSource();
        const queryString: string = this.inputElement ? this.inputElement.value : '';
        const popupWasOpen: boolean = this.isPopupOpen;
        this.autoComplete.refreshSuggestions(suggestionData, queryString);
        if (!popupWasOpen) {
            this.autoComplete.showPopup();
        }
        this.isPopupOpen = true;
        if (this.inputElement) {
            this.inputElement.setAttribute('aria-expanded', 'true');
        }
    }

    private getSuggestionDataSource(): { [key: string]: Object }[] {
        return this.suggestions.map((item: QuerySuggestion) => ({
            text: item.text,
            value: item.value,
            kind: item.kind
        }));
    }

    public applySuggestion(index: number): void {
        if (index < 0 || index >= this.suggestions.length || !this.inputElement) {
            return;
        }
        // eslint-disable-next-line security/detect-object-injection
        const suggestion: QuerySuggestion = this.suggestions[index];
        this.insertSuggestion(suggestion, this.inputElement.value, this.getPartialTokenRange());
    }

    private insertSuggestion(
        suggestion: QuerySuggestion, text: string, range: { start: number, end: number },
        selectedColumn?: QueryColumnInfo
    ): void {
        if (!this.inputElement) {
            return;
        }
        const before: string = text.substring(0, range.start);
        const after: string = text.substring(range.end);
        const separator: string = before && !/\s$/.test(before) ? ' ' : '';
        let insertion: string = separator + suggestion.value;
        if (suggestion.kind === 'operator') {
            const column: QueryColumnInfo | undefined = selectedColumn || this.getColumnAtCaret();
            const operator: QueryOperatorInfo | undefined = getQueryOperator(suggestion.value);
            if (column && column.type === 'string' && operator && !operator.isUnary && !operator.isRange) {
                insertion += ' "';
            } else if (operator && operator.isRange) {
                insertion += ' (';
            } else if (operator && !operator.isUnary) {
                insertion += ' ';
            }
        } else if (suggestion.kind === 'logical') {
            insertion += ' ';
        }
        this.inputElement.value = before + insertion + after;
        const caret: number = before.length + insertion.length;
        this.inputElement.setSelectionRange(caret, caret);
        if (suggestion.kind === 'operator') {
            this.updateInputState();
            this.closePopup();
            if (document.activeElement !== this.inputElement) {
                this.suppressSuggestionsOnFocus = true;
                this.inputElement.focus();
            }
            this.inputElement.setSelectionRange(caret, caret);
            return;
        }
        const inputEvent: Event = document.createEvent('HTMLEvents');
        inputEvent.initEvent('input', true, false);
        this.preservePopupAfterSelection = true;
        this.isInsertingSuggestion = true;
        try {
            this.inputElement.dispatchEvent(inputEvent);
        } finally {
            this.isInsertingSuggestion = false;
        }
        this.inputElement.focus();
        this.inputElement.setSelectionRange(caret, caret);
    }

    public closePopup(): void {
        this.preservePopupAfterSelection = false;
        if (this.autoComplete) {
            this.autoComplete.hidePopup();
        }
        this.isPopupOpen = false;
        if (this.inputElement) {
            this.inputElement.setAttribute('aria-expanded', 'false');
        }
    }
}
