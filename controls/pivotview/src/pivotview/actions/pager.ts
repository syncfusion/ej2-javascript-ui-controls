import { PivotView } from '../base/pivotview';
import { PivotEngine } from '../../base/engine';
import { OlapEngine } from '../../base/olap/engine';
import * as cls from '../../common/base/css-constant';
import * as events from '../../common/base/constant';
import { PivotUtil } from '../../base/util';
import { createElement, remove, select, EventHandler, MouseEventArgs, isNullOrUndefined, initializeCSPTemplate, getInstance } from '@syncfusion/ej2-base';
import { Pager as GridPager } from '@syncfusion/ej2-grids';
import { DropDownList, ChangeEventArgs } from '@syncfusion/ej2-dropdowns';
import { PagerSettingsModel } from '../base/pivotview-model';
import { NumericTextBox, ChangeEventArgs as TextBoxChangeEventArgs } from '@syncfusion/ej2-inputs';

/**
 * Module for Pager rendering
 */
/** @hidden */
export class Pager {
    /** @hidden */
    public pager: GridPager;
    /** @hidden */
    public parent: PivotView;
    private initialRowPageSize: number;
    private initialColumnPageSize: number;
    private uiComponents: { type: string, instance: DropDownList | NumericTextBox }[] = [];

    constructor(parent: PivotView) {
        this.parent = parent;
        this.parent.pagerModule = this;
        this.addEventListener();
    }

    /**
     * It returns the Module name.
     *
     * @returns {string} - string
     * @hidden
     */
    public getModuleName(): string {
        return 'pager';
    }

    /**
     *
     * @hidden
     *
     */

    /**
     * Resolves the engine instance that matches the current data source type (relational or OLAP).
     *
     * @returns {PivotEngine | OlapEngine} The active paging engine.
     */
    private getEngine(): PivotEngine | OlapEngine {
        return this.parent.dataType === 'olap' ? this.parent.olapEngineModule : this.parent.engineModule;
    }

    public addEventListener(): void {
        if (this.parent.isDestroyed) {
            return;
        }
        this.parent.on(events.initPivotPager, this.createPager, this);
    }

    /**
     *
     * @hidden
     */

    public removeEventListener(): void {
        if (this.parent.isDestroyed) {
            return;
        }
        if (isNullOrUndefined(this.parent.pagerSettings.template)) {
            this.unWireEvent();
        }
        this.parent.off(events.initPivotPager, this.createPager);
    }

    /**
     * Track UI component for later cleanup
     *
     * @param {string} type Component type
     * @param {DropDownList | NumericTextBox} instance Component instance
     * @returns {void}
     */
    private trackUIComponent(type: string, instance: DropDownList | NumericTextBox): void {
        if (instance && typeof instance === 'object') {
            this.uiComponents.push({ type, instance });
        }
    }

    private createPager(): void {
        const existingPager: HTMLElement = select('#' + this.parent.element.id + 'pivot-pager', this.parent.element);
        if (existingPager !== null) {
            remove(existingPager);
            this.destroy();
            this.addEventListener();
        }
        const tableWidth: number = (this.parent.grid ? this.parent.getGridWidthAsNumber() : this.parent.getWidthAsNumber());
        const pagerOptions: PagerSettingsModel = this.parent.pagerSettings;
        if (this.parent.enablePaging) {
            const pagerElement: HTMLElement = createElement('div', {
                id: this.parent.element.id + 'pivot-pager',
                className: cls.GRID_PAGER + ' ' + (((this.parent.isAdaptive || tableWidth < 650) ? cls.DEVICE : '') + ' ' + (this.parent.enableRtl ? cls.RTL : '') + ' ' + (this.parent.pagerSettings.position === 'Top' ? ' ' + cls.GRID_PAGER_TOP : ' ' + cls.GRID_PAGER_BOTTOM)
          + ' ' + ((pagerOptions.enableCompactView || tableWidth < 400) ? cls.COMPACT_VIEW : '')),
                styles: 'width:' + (this.parent.grid ? this.parent.getGridWidthAsNumber() : this.parent.getWidthAsNumber()) + 'px'
            });
            if (this.parent.pagerSettings.position === 'Top') {
                const fieldList: HTMLElement = this.parent.showFieldList ?
                    select('#' + this.parent.element.id + '_PivotFieldList', this.parent.element) : null;
                const groupingBar: HTMLElement = this.parent.showGroupingBar ?
                    select('#' + this.parent.element.id + ' .' + cls.GRID_GROUPING_BAR_CLASS, this.parent.element) : null;
                if (fieldList && !this.parent.showToolbar) {
                    this.parent.element.insertBefore(pagerElement, fieldList);
                } else if (groupingBar) {
                    this.parent.element.insertBefore(pagerElement, groupingBar);
                } else if (this.parent.displayOption.view === 'Chart' || (this.parent.displayOption.view === 'Both' && this.parent.displayOption.primary === 'Chart')) {
                    this.parent.element.insertBefore(pagerElement, select('#' + this.parent.element.id + '_chart', this.parent.element));
                } else {
                    this.parent.element.insertBefore(pagerElement, select('#' + this.parent.element.id + '_grid', this.parent.element));
                }
            } else {
                this.parent.element.append(pagerElement);
            }
            const _this: Pager = this as Pager;
            const tempFunc: Function = function (): string {
                return _this.createPagerContainer();
            };
            this.pager = new GridPager({
                enableRtl: this.parent.enableRtl,
                locale: this.parent.locale,
                template: pagerOptions.template === '' || pagerOptions.template ? pagerOptions.template : initializeCSPTemplate(tempFunc),
                cssClass: this.parent.cssClass
            });
            this.pager.isVue = (<{ isVue?: boolean }>this.parent).isVue;
            this.pager.appendTo(pagerElement);
            if (isNullOrUndefined(pagerOptions.template)) {
                if (pagerOptions.showRowPager) {
                    if (!pagerOptions.enableCompactView && tableWidth > 400) {
                        const rowPagerTextBox: NumericTextBox = new NumericTextBox({
                            min: 1,
                            max: this.getEngine().rowPageCount,
                            showSpinButton: false,
                            format: '#',
                            validateDecimalOnType: true,
                            decimals: 0,
                            strictMode: true,
                            value: this.parent.pageSettings.currentRowPage,
                            enableRtl: this.parent.enableRtl,
                            locale: this.parent.locale,
                            change: this.rowPageChange.bind(this),
                            cssClass: this.parent.cssClass
                        });
                        rowPagerTextBox.appendTo(select('#' + this.parent.element.id + '_row_textbox', this.parent.element));
                        const rowPageContainer: HTMLElement =
                            select('#' + this.parent.element.id + '_' + 'row' + '_PageInfoContainer', this.parent.element);
                        const rowNumericTextBox: HTMLElement = select('.e-numeric', rowPageContainer);
                        this.setPagerWidthClasses(rowNumericTextBox, tableWidth);
                        this.trackUIComponent('NumericTextBox', rowPagerTextBox);
                    }
                    if (pagerOptions.showRowPageSize) {
                        const rowPages: number[] = this.parent.pagerSettings.rowPageSizes.slice(0);
                        this.initialRowPageSize = this.initialRowPageSize || this.parent.pageSettings.rowPageSize;
                        [this.initialRowPageSize, this.parent.pageSettings.rowPageSize].forEach((size: number) => {
                            if (rowPages.indexOf(size) === -1) {
                                rowPages.push(size);
                            }
                        });
                        rowPages.sort(function (a: number, b: number): number { return a - b; });
                        const rowPageSizeDropDown: DropDownList = new DropDownList({
                            dataSource: rowPages,
                            value: this.parent.pageSettings.rowPageSize,
                            enableRtl: this.parent.enableRtl,
                            locale: this.parent.locale,
                            change: this.rowPageSizeChange.bind(this),
                            popupHeight: '300px',
                            popupWidth: '100%',
                            cssClass: this.parent.cssClass
                        });
                        rowPageSizeDropDown.isAngular = this.parent.isModalDialog;
                        rowPageSizeDropDown.appendTo(select('#' + this.parent.element.id + '_' + 'row' + '_size_list', this.parent.element));
                        this.trackUIComponent('DropDownList', rowPageSizeDropDown);
                    }
                }
                if (pagerOptions.showColumnPager) {
                    if (!pagerOptions.enableCompactView && tableWidth > 400) {
                        const columnPagerTextBox: NumericTextBox = new NumericTextBox({
                            min: 1,
                            max: this.getEngine().columnPageCount,
                            showSpinButton: false,
                            format: '#',
                            validateDecimalOnType: true,
                            decimals: 0,
                            strictMode: true,
                            value: this.parent.pageSettings.currentColumnPage,
                            enableRtl: this.parent.enableRtl,
                            locale: this.parent.locale,
                            change: this.columnPageChange.bind(this),
                            cssClass: this.parent.cssClass
                        });
                        columnPagerTextBox.appendTo(select('#' + this.parent.element.id + '_column_textbox', this.parent.element));
                        const columnPageContainer: HTMLElement =
                            select('#' + this.parent.element.id + '_' + 'column' + '_PageInfoContainer', this.parent.element);
                        const columnNumericTextBox: HTMLElement = select('.e-numeric', columnPageContainer);
                        this.setPagerWidthClasses(columnNumericTextBox, tableWidth);
                        this.trackUIComponent('NumericTextBox', columnPagerTextBox);
                    }
                    if (pagerOptions.showColumnPageSize) {
                        const columnPages: number[] = this.parent.pagerSettings.columnPageSizes.slice(0);
                        this.initialColumnPageSize = this.initialColumnPageSize || this.parent.pageSettings.columnPageSize;
                        [this.initialColumnPageSize, this.parent.pageSettings.columnPageSize].forEach((size: number) => {
                            if (columnPages.indexOf(size) === -1) {
                                columnPages.push(size);
                            }
                        });
                        columnPages.sort(function (a: number, b: number): number { return a - b; });
                        const columnPageSizeDropDown: DropDownList = new DropDownList({
                            dataSource: columnPages,
                            value: this.parent.pageSettings.columnPageSize,
                            enableRtl: this.parent.enableRtl,
                            locale: this.parent.locale,
                            change: this.columnPageSizeChange.bind(this),
                            popupHeight: '300px',
                            popupWidth: '100%',
                            cssClass: this.parent.cssClass
                        });
                        columnPageSizeDropDown.isAngular = this.parent.isModalDialog;
                        columnPageSizeDropDown.appendTo(select('#' + this.parent.element.id + '_' + 'column' + '_size_list', this.parent.element));
                        this.trackUIComponent('DropDownList', columnPageSizeDropDown);
                    }
                }
                this.unWireEvent();
                this.wireEvent();
            }
        }
    }

    private setPagerWidthClasses(pageContainer: HTMLElement, tableWidth: number): void {
        if (tableWidth > 669) {
            pageContainer.classList.add('wide-width');
            pageContainer.classList.remove('narrow-width');
        } else {
            pageContainer.classList.add('narrow-width');
            pageContainer.classList.remove('wide-width');
        }
    }
    private onPagerIconKeyDown(e: KeyboardEvent): void {
        if ((e.key === 'Enter' || e.key === ' ') && !(e.target as HTMLElement).classList.contains(cls.ICON_DISABLE)) {
            e.preventDefault();
            (e.target as HTMLElement).click();
        }
    }
    private wireEvent(): void {
        const elements: HTMLElement[] = [].slice.call(this.parent.element.querySelectorAll('.' + cls.FIRST_PAGER_ICON + ', .' + cls.PREV_PAGER_ICON + ', .' + cls.NEXT_PAGER_ICON + ', .' + cls.LAST_PAGER_ICON));
        for (let i: number = 0; i < elements.length; i++) {
            EventHandler.add(elements[i as number], 'click', this.updatePageSettings, this);
            EventHandler.add(elements[i as number], 'keydown', this.onPagerIconKeyDown, this);
        }
    }
    private unWireEvent(): void {
        const elements: HTMLElement[] = [].slice.call(this.parent.element.querySelectorAll('.' + cls.FIRST_PAGER_ICON + ', .' + cls.PREV_PAGER_ICON + ', .' + cls.NEXT_PAGER_ICON + ', .' + cls.LAST_PAGER_ICON));
        for (let i: number = 0; i < elements.length; i++) {
            EventHandler.remove(elements[i as number], 'click', this.updatePageSettings);
            EventHandler.remove(elements[i as number], 'keydown', this.onPagerIconKeyDown);
        }
    }

    private columnPageChange(args: TextBoxChangeEventArgs): void {
        if (PivotUtil.invokeActionMethod(this.parent, events.actionBegin, events.columnPageNavigation)) {
            return;
        }
        this.parent.pageSettings.currentColumnPage = args.value;
        PivotUtil.invokeActionMethod(
            this.parent, events.actionComplete, events.columnPageNavigated,
            { pagingInfo: { currentColumnPage: args.value } }
        );
    }

    private rowPageChange(args: TextBoxChangeEventArgs): void {
        if (PivotUtil.invokeActionMethod(this.parent, events.actionBegin, events.rowPageNavigation)) {
            return;
        }
        this.parent.pageSettings.currentRowPage = args.value;
        PivotUtil.invokeActionMethod(
            this.parent, events.actionComplete, events.rowPageNavigated,
            { pagingInfo: { currentRowPage: args.value } }
        );
    }

    private columnPageSizeChange(args: ChangeEventArgs): void {
        const newColumnPageSize: number = Number(args.value);
        if (PivotUtil.invokeActionMethod(this.parent, events.actionBegin, events.changeColumnPageSize)) {
            return;
        }
        this.parent.pageSettings.columnPageSize = newColumnPageSize;
        PivotUtil.invokeActionMethod(
            this.parent, events.actionComplete, events.columnPageSizeChanged,
            { pagingInfo: { columnPageSize: newColumnPageSize } }
        );
    }

    private rowPageSizeChange(args: ChangeEventArgs): void {
        const newRowPageSize: number = Number(args.value);
        if (PivotUtil.invokeActionMethod(this.parent, events.actionBegin, events.changeRowPageSize)) {
            return;
        }
        this.parent.pageSettings.rowPageSize = newRowPageSize;
        PivotUtil.invokeActionMethod(
            this.parent, events.actionComplete, events.rowPageSizeChanged,
            { pagingInfo: { rowPageSize: newRowPageSize } }
        );
    }

    private updatePageSettings(args: MouseEventArgs, pivotInstance?: PivotView): void {
        const targetId: string = (args.target as HTMLElement).id;
        let actionType: string = '';
        let currentPage: number = 0;
        let pageAxis: string = '';
        const currentPivotInstance: PivotView = !isNullOrUndefined(pivotInstance) ? pivotInstance : this.parent;
        switch (targetId) {
        case this.parent.element.id + '_row_firstIcon':
            actionType = events.rowPageNavigation;
            currentPage = 1;
            pageAxis = 'row';
            break;
        case this.parent.element.id + '_row_prevIcon':
            actionType = events.rowPageNavigation;
            currentPage = this.parent.pageSettings.currentRowPage > 1
                ? this.parent.pageSettings.currentRowPage - 1 : this.parent.pageSettings.currentRowPage;
            pageAxis = 'row';
            break;
        case this.parent.element.id + '_row_nextIcon':
            actionType = events.rowPageNavigation;
            currentPage = this.parent.pageSettings.currentRowPage < this.getEngine().rowPageCount
                ? this.parent.pageSettings.currentRowPage + 1 : this.parent.pageSettings.currentRowPage;
            pageAxis = 'row';
            break;
        case this.parent.element.id + '_row_lastIcon':
            actionType = events.rowPageNavigation;
            currentPage = this.getEngine().rowPageCount;
            pageAxis = 'row';
            break;
        case this.parent.element.id + '_column_firstIcon':
            actionType = events.columnPageNavigation;
            currentPage = 1;
            pageAxis = 'column';
            break;
        case this.parent.element.id + '_column_prevIcon':
            actionType = events.columnPageNavigation;
            currentPage = this.parent.pageSettings.currentColumnPage > 1
                ? this.parent.pageSettings.currentColumnPage - 1 : this.parent.pageSettings.currentColumnPage;
            pageAxis = 'column';
            break;
        case this.parent.element.id + '_column_nextIcon':
            actionType = events.columnPageNavigation;
            currentPage = this.parent.pageSettings.currentColumnPage
                < this.getEngine().columnPageCount ? this.parent.pageSettings.currentColumnPage + 1
                : this.parent.pageSettings.currentColumnPage;
            pageAxis = 'column';
            break;
        case this.parent.element.id + '_column_lastIcon':
            actionType = events.columnPageNavigation;
            currentPage = this.getEngine().columnPageCount;
            pageAxis = 'column';
            break;
        }
        if (actionType) {
            if (PivotUtil.invokeActionMethod(currentPivotInstance, events.actionBegin, actionType)) {
                return;
            }
            if (pageAxis === 'row') {
                this.parent.pageSettings.currentRowPage = currentPage;
            } else if (pageAxis === 'column') {
                this.parent.pageSettings.currentColumnPage = currentPage;
            }
            PivotUtil.invokeActionMethod(
                currentPivotInstance, events.actionComplete, pageAxis === 'row' ? events.rowPageNavigated : events.columnPageNavigated,
                { pagingInfo: pageAxis === 'row' ? { currentRowPage: currentPage } : { currentColumnPage: currentPage } }
            );
        }
    }

    private createPagerContainer(): string {
        const tableWidth: number = (this.parent.grid ? this.parent.getGridWidthAsNumber() : this.parent.getWidthAsNumber());
        const pagerOptions: PagerSettingsModel = this.parent.pagerSettings;
        let rowMainDiv: HTMLElement;
        let columnMainDiv: HTMLElement;
        if (pagerOptions.showRowPager) {
            rowMainDiv = this.createPagerItems('row', pagerOptions, tableWidth);
        }
        if (pagerOptions.showColumnPager) {
            columnMainDiv = this.createPagerItems('column', pagerOptions, tableWidth);
        }
        const mainDivPagerSettings: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + 'mainDiv',
            className: (cls.GRID_PAGER_DIV + ' ' + ((!pagerOptions.showRowPager || !pagerOptions.showColumnPager) ? cls.GRID_PAGER_SINGLE_DIV : '') + ' ' + (pagerOptions.isInversed ? cls.INVERSE : ''))
        });
        const vertiSeparator: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + 'vertical' + '_separator',
            className: (this.parent.isAdaptive || tableWidth < 650) ? cls.PIVOT_H_SEPARATOR : cls.PIVOT_V_SEPARATOR
        });
        if (pagerOptions.isInversed && pagerOptions.showColumnPager && pagerOptions.showRowPager) {
            mainDivPagerSettings.append(columnMainDiv, vertiSeparator, rowMainDiv);
        } else if (pagerOptions.showColumnPager && pagerOptions.showRowPager) {
            mainDivPagerSettings.append(rowMainDiv, vertiSeparator, columnMainDiv);
        } else if (pagerOptions.showRowPager && !pagerOptions.showColumnPager) {
            mainDivPagerSettings.append(rowMainDiv);
        } else if (!pagerOptions.showRowPager && pagerOptions.showColumnPager) {
            mainDivPagerSettings.append(columnMainDiv);
        }
        return mainDivPagerSettings.outerHTML;
    }

    private createPagerItems(axis: string, pagerOptions: PagerSettingsModel, tableWidth: number): HTMLElement {
        const isSinglePagerEnabled: boolean = (!pagerOptions.showRowPager || !pagerOptions.showColumnPager);
        const pagerAxisMainDiv: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_mainDiv',
            className: (axis === 'row' ? (cls.PIVOT_ROW_PAGER_DIV + ' ' + (!pagerOptions.showRowPageSize ? cls.PAGE_SIZE_DISABLE : '')) : (cls.PIVOT_COLUMN_PAGER_DIV + ' ' + (!pagerOptions.showColumnPageSize ? cls.PAGE_SIZE_DISABLE : ''))),
            attrs: {
                role: 'region',
                'aria-label': (axis === 'row' ? this.parent.localeObj.getConstant('rowPage') + ' Page Navigation' : this.parent.localeObj.getConstant('columnPage') + ' Page Navigation')
            }
        });
        const pagerIconContainer: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_pagerSettings',
            className: (axis === 'row' ? cls.PIVOT_ROW_PAGER_SETTINGS : cls.PIVOT_COLUMN_PAGER_SETTINGS)
        });

        if (this.parent.pagerSettings.showColumnPager && this.parent.pagerSettings.showRowPager) {
            pagerIconContainer.classList.add(cls.PIVOT_BOTH_PAGER_SETTINGS);
        }
        const isFirstDisable: boolean = (axis === 'column' && this.parent.pageSettings.currentColumnPage === 1) || (axis === 'row' && this.parent.pageSettings.currentRowPage === 1);
        const isLastDisable: boolean = (axis === 'column' && this.parent.pageSettings.currentColumnPage === this.getEngine().columnPageCount) || (axis === 'row' && this.parent.pageSettings.currentRowPage === this.getEngine().rowPageCount);
        const navIconContainer: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_NavContainer',
            attrs: {
                class: cls.PIVOT_PAGER_NAV_CONTAINER + ' ' + cls.PIVOT_PAGER_CONTAINER
            }
        });
        const pageInfoContainer: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_PageInfoContainer',
            attrs: {
                class: cls.PIVOT_PAGER_INFO_CONTAINER + ' ' + cls.PIVOT_PAGER_CONTAINER
            }
        });
        const firstIcon: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_firstIcon',
            attrs: {
                class: cls.PIVOT_FIRST_ICON_DEFAULT + (isFirstDisable ? (' ' + cls.DISABLE_FIRST_PAGE + ' ' + cls.ICON_DISABLE) : ' ' + cls.PIVOT_FIRST_ICON_ENABLE),
                title: this.parent.localeObj.getConstant('goToFirstPage'),
                'aria-label': this.parent.localeObj.getConstant('goToFirstPage'),
                'aria-disabled': (isFirstDisable ? 'true' : 'false'),
                tabindex: (isFirstDisable ? '-1' : '0'),
                role: 'button'
            }
        });
        const prevIcon: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_prevIcon',
            attrs: {
                class: cls.PIVOT_PREV_ICON_DEFAULT + (isFirstDisable ? (' ' + cls.DISABLE_PREV_PAGE + ' ' + cls.ICON_DISABLE) : ' ' + cls.PIVOT_PREV_ICON_ENABLE),
                title: this.parent.localeObj.getConstant('goToPreviousPage'),
                'aria-label': this.parent.localeObj.getConstant('goToPreviousPage'),
                'aria-disabled': (isFirstDisable ? 'true' : 'false'),
                tabindex: (isFirstDisable ? '-1' : '0'),
                role: 'button'
            }
        });
        const pagerString: HTMLElement = createElement('span', {
            id: this.parent.element.id + '_' + axis + '_pagerString',
            className: axis === 'row' ? cls.PIVOT_ROW_PAGER_STRING : cls.PIVOT_COLUMN_PAGER_STRING
        });
        pagerString.innerText = axis === 'row' ? this.parent.localeObj.getConstant('rowPage') : this.parent.localeObj.getConstant('columnPage');
        const pagerTextBoxDiv: HTMLElement = createElement('input', {
            id: this.parent.element.id + '_' + axis + '_textbox',
            className: axis === 'row' ? cls.PIVOT_ROW_DROPDOWN : cls.PIVOT_COLUMN_DROPDOWN,
            attrs: {
                'placeholder': '1'
            }
        });
        const mainOfStringDiv: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_of_string_mainDiv',
            className: axis === 'row' ? cls.PIVOT_ROW_OF_STRING_MAINDIV : cls.PIVOT_COLUMN_OF_STRING_MAINDIV
        });
        const ofString: HTMLElement = createElement('span', {
            id: this.parent.element.id + '_' + axis + '_ofString',
            className: axis === 'row' ? cls.PIVOT_ROW_OF_STRING : cls.PIVOT_COLUMN_OF_STRING
        });
        ofString.innerText = this.parent.localeObj.getConstant('of') + ' ';
        const pagerNumber: HTMLElement = createElement('span', {
            id: this.parent.element.id + '_' + axis + '_pagerNumber',
            className: axis === 'row' ? cls.PIVOT_ROW_PAGER_NUMBER : cls.PIVOT_COLUMN_PAGER_NUMBER
        });
        pagerNumber.innerText = (axis === 'row' ? this.getEngine().rowPageCount : this.getEngine().columnPageCount).toString();
        const nextIcon: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_nextIcon',
            attrs: {
                class: cls.PIVOT_NEXT_ICON_DEFAULT + (isLastDisable ? (' ' + cls.DISABLE_NEXT_PAGE + ' ' + cls.ICON_DISABLE) : ' ' + cls.PIVOT_NEXT_ICON_ENABLE),
                title: this.parent.localeObj.getConstant('goToNextPage'),
                'aria-label': this.parent.localeObj.getConstant('goToNextPage'),
                'aria-disabled': (isLastDisable ? 'true' : 'false'),
                tabindex: (isLastDisable ? '-1' : '0'),
                role: 'button'
            }
        });
        const lastIcon: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_lastIcon',
            attrs: {
                class: cls.PIVOT_LAST_ICON_DEFAULT + (isLastDisable ? (' ' + cls.DISABLE_LAST_PAGE + ' ' + cls.ICON_DISABLE) : ' ' + cls.PIVOT_LAST_ICON_ENABLE),
                title: this.parent.localeObj.getConstant('goToLastPage'),
                'aria-label': this.parent.localeObj.getConstant('goToLastPage'),
                'aria-disabled': (isLastDisable ? 'true' : 'false'),
                tabindex: (isLastDisable ? '-1' : '0'),
                role: 'button'
            }
        });
        const pageSize: HTMLElement = createElement('span', {
            id: this.parent.element.id + '_' + axis + '_size',
            className: axis === 'row' ? cls.PIVOT_ROW_SIZE : cls.PIVOT_COLUMN_SIZE
        });
        pageSize.innerText = axis === 'row' ? this.parent.localeObj.getConstant('rowPerPage') : this.parent.localeObj.getConstant('columnPerPage');
        const pageSizeDropDownMainDiv: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_size_list_maindiv',
            className: cls.PIVOT_PAGE_SIZE_LIST_MAINDIV + ' ' + cls.PIVOT_PAGER_CONTAINER
        });
        const pageSizeDropDown: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_size_list',
            className: axis === 'row' ? cls.PIVOT_ROW_SIZE_LIST : cls.PIVOT_COLUMN_SIZE_LIST
        });
        const pagerStringContainer: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_text_div',
            className: cls.PIVOT_TEXT_DIV
        });
        const pagerElementContainer: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_' + axis + '_text_div_1',
            className: cls.PIVOT_TEXT_DIV_1
        });
        pageSizeDropDownMainDiv.append(pageSizeDropDown);
        if (pagerOptions.enableCompactView || tableWidth < 400) {
            navIconContainer.append(prevIcon, nextIcon);
            pagerIconContainer.append(navIconContainer);
        } else {
            mainOfStringDiv.append(ofString, pagerNumber);
            navIconContainer.append(firstIcon, prevIcon, nextIcon, lastIcon);
            pageInfoContainer.append(pagerTextBoxDiv, mainOfStringDiv);
            pagerIconContainer.append(navIconContainer, pageInfoContainer);
        }
        if ((axis === 'row' && pagerOptions.showRowPager) || (axis === 'column' && pagerOptions.showColumnPager)) {
            if (((axis === 'column' && !pagerOptions.showRowPager) || (axis === 'row' && !pagerOptions.showColumnPager)) && (isSinglePagerEnabled)) {
                pagerElementContainer.append(pageSize, pageSizeDropDownMainDiv);
            }
            if ((!pagerOptions.showColumnPager || !pagerOptions.showRowPager) && (isSinglePagerEnabled)) {
                if (axis === 'row') {
                    if (pagerOptions.showRowPageSize) {
                        pagerAxisMainDiv.append(pagerIconContainer, pagerString, pagerElementContainer);
                    } else {
                        pagerAxisMainDiv.append(pagerIconContainer, pagerString);
                    }
                }
                if (axis === 'column') {
                    if (pagerOptions.showColumnPageSize) {
                        pagerAxisMainDiv.append(pagerIconContainer, pagerString, pagerElementContainer);
                    } else {
                        pagerAxisMainDiv.append(pagerIconContainer, pagerString);
                    }
                }
            } else {
                if ((axis === 'row' && pagerOptions.showRowPageSize) || (axis === 'column' && pagerOptions.showColumnPageSize)) {
                    if (!pagerOptions.enableCompactView && tableWidth > 400) {
                        pagerStringContainer.append(pagerString, pageSize);
                        pagerElementContainer.append(pagerIconContainer, pageSizeDropDownMainDiv);
                    } else {
                        pagerStringContainer.append(pagerString, pagerIconContainer);
                        pagerElementContainer.append(pageSize, pageSizeDropDownMainDiv);
                    }
                } else if ((axis === 'row' && !pagerOptions.showRowPageSize) || (axis === 'column' && !pagerOptions.showColumnPageSize)) {
                    pagerStringContainer.append(pagerString);
                    pagerElementContainer.append(pagerIconContainer);
                }
                pagerAxisMainDiv.append(pagerStringContainer, pagerElementContainer);
            }
        }
        return pagerAxisMainDiv;
    }

    /**
     * Clean up all UI components
     *
     * @returns {void}
     * @private
     */
    private cleanupUIComponents(): void {
        if (this.uiComponents && this.uiComponents.length > 0) {
            for (let i: number = 0; i < this.uiComponents.length; i++) {
                const component: DropDownList | NumericTextBox = this.uiComponents[i as number].instance;
                if (component && typeof component.destroy === 'function') {
                    component.destroy();
                }
            }
            this.uiComponents = [];
        }
    }

    /**
     * To destroy the pager.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        this.removeEventListener();
        this.unWireEvent();
        this.cleanupUIComponents();
        if (this.parent.pagerModule) {
            const selectors: string[] = [
                '#' + this.parent.element.id + '_column_textbox',
                '#' + this.parent.element.id + '_row_textbox',
                '#' + this.parent.element.id + '_column_size_list',
                '#' + this.parent.element.id + '_row_size_list'
            ];
            for (const selector of selectors) {
                const element: HTMLElement = select(selector, this.parent.element);
                if (element) {
                    const instance: NumericTextBox | DropDownList = getInstance(
                        element, (selector.includes('textbox') ? NumericTextBox : DropDownList)
                    ) as NumericTextBox | DropDownList;
                    if (instance && typeof instance.destroy === 'function') {
                        instance.destroy();
                    }
                }
            }
            if (this.pager) {
                this.pager.destroy();
            }
            this.pager = null;
        }
    }
}
