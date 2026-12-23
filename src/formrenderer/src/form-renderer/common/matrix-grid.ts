import { RadioButton, CheckBox, Switch } from '@syncfusion/ej2-buttons';
import { DropDownList, MultiSelect, CheckBoxSelection } from '@syncfusion/ej2-dropdowns';
import { TextBox, NumericTextBox, Rating, ColorPicker } from '@syncfusion/ej2-inputs';
import { DatePicker, TimePicker } from '@syncfusion/ej2-calendars';
import { Message } from '@syncfusion/ej2-notifications';
import { createElement, isNullOrUndefined } from '@syncfusion/ej2-base';

import { FormNode, MatrixRow, MatrixInputType } from '../form-renderer/types/form-schema';

/**
 * The answer map of a matrix — keyed by row name.
 *
 * @private
 */
export type MatrixValue = Record<string, string | string[] | number | boolean>;
/**
 * Options for the `MatrixGrid` engine.
 *
 * @private
 */
export interface MatrixGridOptions {
    component: FormNode;
    formState?: any;
    value?: any;
    onChange?: (value: MatrixValue) => void;
    locale: string;
    components?: FormNode[];
    enableRtl?: boolean;
    target?: HTMLElement;
    ref?: any;
}

/**
 * The matrix engine — a Syncfusion Grid whose cells render the control chosen
 * by `inputType`. Each choice in `matrixOptions` becomes a Grid column and each
 * entry in `matrixRows` becomes a Grid row. The answers live in a map keyed by
 * row name.
 *
 * @private
 */
export class MatrixGrid {
    private component: FormNode;
    private formState: any | undefined;
    private onChangeCb: ((value: MatrixValue) => void) | undefined;
    private locale: string;
    private components: FormNode[] | undefined;
    private enableRtl: boolean | undefined;
    private target: HTMLElement | undefined;
    private ref: any;

    private rows: MatrixRow[];
    private options: string[];
    private choiceOptions: string[];
    private inputType: MatrixInputType;
    private grid: HTMLTableElement | null = null;
    private wrapper: HTMLDivElement | null = null;
    private gridHost: HTMLDivElement | null = null;
    private message: Message | null = null;
    /** The controls created per cell, so a re-render can replace the old one. */
    private cellInstances: Map<string, any> = new Map<string, any>();
    /** The answers, keyed by row name. */
    private answers: Map<string, string | string[] | number | boolean> = new Map<string, string | string[] | number | boolean>();

    constructor(options: MatrixGridOptions) {
        this.component = options.component;
        this.formState = options.formState;
        this.onChangeCb = options.onChange;
        this.locale = options.locale;
        this.components = options.components;
        this.enableRtl = options.enableRtl;
        this.target = options.target;
        this.ref = options.ref;
        this.rows = Array.isArray(this.component.matrixRows) && this.component.matrixRows.length > 0
            ? this.component.matrixRows.filter((row: MatrixRow) => !!row && !!row.name)
            : [{ name: 'row1', label: 'Row 1' }];
        this.options = Array.isArray(this.component.matrixOptions) && this.component.matrixOptions.length > 0
            ? this.component.matrixOptions.filter((option: string) => typeof option === 'string' && option.length > 0)
            : ['Column 1'];
        this.choiceOptions = Array.isArray(this.component.matrixChoiceOptions) && this.component.matrixChoiceOptions.length > 0
            ? this.component.matrixChoiceOptions.filter((option: string) => typeof option === 'string' && option.length > 0)
            : ['Option 1'];
        const inputType: string = String(this.component.inputType || 'radio');
        this.inputType = (inputType.toLowerCase() === 'colorpicker' ? 'colorPicker' : inputType) as MatrixInputType;
        this.readValue();
    }

    /**
     * Reads the current answers from the form state (or the seeded defaults).
     *
     * @returns {void}
     */
    private readValue(): void {
        const stored: any = this.formState
            ? this.formState.values[this.component.id]
            : (this as any)._value;
        if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
            this.copyInto(stored as Record<string, any>);
            return;
        }
        if (this.component.defaultValue && typeof this.component.defaultValue === 'object'
            && !Array.isArray(this.component.defaultValue)) {
            this.copyInto(this.component.defaultValue as Record<string, any>);
        }
        this.rows.forEach((row: MatrixRow) => {
            if (!this.answers.has(row.name) && row.defaultValue !== undefined) {
                this.answers.set(row.name, row.defaultValue);
            }
        });
    }

    /**
     * Copies every own key of a source object into the answers.
     *
     * @param {Record<string, any>} source - The source object.
     * @returns {void}
     */
    private copyInto(source: Record<string, any>): void {
        const keys: string[] = Object.keys(source);
        for (let i: number = 0; i < keys.length; i++) {
            const key: string = keys[i as number];
            const row: MatrixRow | undefined = this.rows.find((item: MatrixRow) => item.name === key)
                || this.rows.find((item: MatrixRow) => item.label === key);
            this.answers.set(row ? row.name : key, source[key as string]);
        }
    }

    /**
     * Returns the answers as a plain object, for the wire and the form state.
     *
     * @returns {MatrixValue} The answer map keyed by row label.
     */
    private toValue(): MatrixValue {
        const value: MatrixValue = {};
        this.answers.forEach((answer: string | string[] | number | boolean, key: string) => {
            const row: MatrixRow | undefined = this.rows.find((item: MatrixRow) => item.name === key);
            const outputKey: string = row && row.label ? row.label : key;
            (value as Record<string, string | string[] | number | boolean>)[outputKey as string] = answer;
        });
        return value;
    }
    /**
     * Whether the given input type produces an array answer.
     *
     * @returns {boolean} `true` when the cell holds multiple selections.
     */
    public get isMulti(): boolean {
        return this.inputType === 'checkbox' || this.inputType === 'multiselect';
    }

    /**
     * Builds the Grid row data from the matrix rows.
     *
     * @returns {Record<string, any>[]} The Grid rows.
     */
    private buildRows(): Record<string, any>[] {
        return this.rows.map((row: MatrixRow, index: number) => {
            const answer: any = this.answers.get(row.name);
            const data: Record<string, any> = {
                Id: `row_${index}`,
                Name: row.name,
                Label: row.label,
                Value: answer === undefined ? null : answer
            };
            this.options.forEach((option: string, optionIndex: number) => {
                data[`__matrixOption_${optionIndex}`] = answer === option ? option : '';
            });
            return data;
        });
    }

    /**
     * Builds the Grid columns — the row label plus one column per choice.
     *
     * @returns {GridColumnModel[]} The Grid columns.
     */
    private buildColumns(): any[] {
        const columns: any[] = [{
            field: 'Label',
            headerText: this.component.label || '',
            type: 'string',
            width: '180px',
            allowEditing: false,
            allowSorting: false
        } as any];

        this.options.forEach((option: string, optionIndex: number) => {
            columns.push({
                field: `__matrixOption_${optionIndex}`,
                headerText: option,
                type: 'string',
                width: '140px',
                allowEditing: false,
                allowSorting: false,
                template: (data: any): any => {
                    return this.renderCell(data, option);
                }
            } as any);
        });
        return columns;
    }

    /**
     * Writes the answer for a row and notifies the host.
     *
     * @param {string} rowName - The row key.
     * @param {any} value - The new answer; `undefined` clears the row.
     * @returns {void}
     */
    private writeAnswer(rowName: string, value: any): void {
        if (value === null || value === undefined || (Array.isArray(value) && value.length === 0)) {
            this.answers.delete(rowName);
        } else {
            this.answers.set(rowName, value);
        }
        const next: MatrixValue = this.toValue();
        if (this.formState) {
            this.formState.values[this.component.id] = next;
        }
        if (this.onChangeCb) {
            this.onChangeCb(next);
        }
    }

    /**
     * Reads the current answer of a row.
     *
     * @param {string} rowName - The row key.
     * @returns {any} The current answer.
     */
    private readAnswer(rowName: string): any {
        return this.answers.get(rowName);
    }

    /**
     * Destroys the control previously created for a cell, if any.
     *
     * @param {string} key - The cell key.
     * @returns {void}
     */
    private disposeCell(key: string): void {
        const previous: any = this.cellInstances.get(key);
        if (previous) {
            try {
                if (typeof previous.destroy === 'function') {
                    previous.destroy();
                }
            } catch (e) { /* ignore */ }
            this.cellInstances.delete(key);
        }
    }

    /**
     * Renders the control for one cell.
     *
     * @param {any} data - The Grid row data.
     * @param {string} option - The choice rendered in this cell.
     * @returns {HTMLElement} The cell host element.
     */
    private renderCell(data: any, option: string): HTMLElement {
        const host: HTMLDivElement = createElement('div', {
            className: 'e-form-renderer-matrix-cell'
        }) as HTMLDivElement;
        const controlElement: HTMLInputElement = createElement('input') as HTMLInputElement;
        controlElement.type = this.inputType === 'radio' ? 'radio'
            : this.inputType === 'checkbox' || this.inputType === 'switch' ? 'checkbox' : 'text';
        host.appendChild(controlElement);
        const rowName: string = data && data.Name ? data.Name : '';
        const key: string = `${rowName}::${option}`;

        // The Grid re-runs the template when it refreshes a cell — drop the
        // control built for the previous run so it does not leak.
        this.disposeCell(key);

        const disabled: boolean = !!this.component.disabled;
        const readOnly: boolean = !!this.component.readOnly;
        const placeholder: string = this.component.placeholder || '';

        let control: any;
        switch (this.inputType) {
        case 'radio': {
            control = new RadioButton({
                name: `matrix-${this.component.id}-${rowName}`,
                value: option,
                checked: this.readAnswer(rowName) === option,
                disabled: disabled,
                change: (args: any): void => {
                    if (args && args.value === option) {
                        this.writeAnswer(rowName, option);
                    }
                }
            });
            break;
        }
        case 'checkbox': {
            control = new CheckBox({
                checked: Array.isArray(this.readAnswer(rowName)) &&
                    (this.readAnswer(rowName) as string[]).indexOf(option) !== -1,
                disabled: disabled,
                change: (args: any): void => {
                    const current: string[] = Array.isArray(this.readAnswer(rowName))
                        ? (this.readAnswer(rowName) as string[]).slice() : [];
                    const next: string[] = args && args.checked
                        ? (current.indexOf(option) === -1 ? [...current, option] : current)
                        : current.filter((item: string) => item !== option);
                    this.writeAnswer(rowName, next);
                }
            });
            break;
        }
        case 'multiselect': {
            control = new MultiSelect({
                dataSource: this.choiceOptions,
                value: Array.isArray(this.readAnswer(rowName)) ? (this.readAnswer(rowName) as string[]) : [],
                mode: 'CheckBox',
                allowCustomValue: false,
                enabled: !disabled,
                readonly: readOnly,
                placeholder: placeholder,
                change: (args: any): void => {
                    this.writeAnswer(rowName, args && Array.isArray(args.value) ? args.value : []);
                }
            });
            MultiSelect.Inject(CheckBoxSelection);
            break;
        }
        case 'dropdown': {
            control = new DropDownList({
                dataSource: this.choiceOptions,
                value: typeof this.readAnswer(rowName) === 'string' ? (this.readAnswer(rowName) as string) : null,
                placeholder: placeholder,
                enabled: !disabled,
                change: (args: any): void => {
                    this.writeAnswer(rowName, args ? args.value : null);
                }
            });
            break;
        }
        case 'number': {
            control = new NumericTextBox({
                value: typeof this.readAnswer(rowName) === 'number' ? (this.readAnswer(rowName) as number) : null,
                enabled: !disabled,
                readonly: readOnly,
                change: (args: any): void => {
                    this.writeAnswer(rowName, args ? args.value : null);
                }
            });
            break;
        }
        case 'rating': {
            control = new Rating({
                value: typeof this.readAnswer(rowName) === 'number' ? (this.readAnswer(rowName) as number) : 0,
                disabled: disabled,
                readOnly: readOnly,
                valueChanged: (args: any): void => {
                    this.writeAnswer(rowName, args ? args.value : null);
                }
            });
            break;
        }
        case 'date': {
            control = new DatePicker({
                value: this.readAnswer(rowName) instanceof Date ? this.readAnswer(rowName) : null,
                enabled: !disabled,
                readonly: readOnly,
                change: (args: any): void => {
                    this.writeAnswer(rowName, args ? args.value : null);
                }
            });
            break;
        }
        case 'time': {
            control = new TimePicker({
                value: this.readAnswer(rowName) instanceof Date ? this.readAnswer(rowName) : null,
                enabled: !disabled,
                readonly: readOnly,
                change: (args: any): void => {
                    this.writeAnswer(rowName, args ? args.value : null);
                }
            });
            break;
        }
        case 'switch': {
            control = new Switch({
                checked: this.readAnswer(rowName) === true,
                disabled: disabled,
                change: (args: any): void => {
                    this.writeAnswer(rowName, !!(args && args.checked));
                }
            });
            break;
        }
        case 'colorPicker': {
            const answer: any = this.readAnswer(rowName);
            control = new ColorPicker({
                value: typeof answer === 'string' && answer ? answer : '#ffffff',
                disabled: disabled,
                change: (args: any): void => {
                    this.writeAnswer(rowName, args ? args.value : null);
                }
            });
            break;
        }
        case 'text':
        default: {
            control = new TextBox({
                value: typeof this.readAnswer(rowName) === 'string' ? (this.readAnswer(rowName) as string) : '',
                enabled: !disabled,
                readonly: readOnly,
                change: (args: any): void => {
                    this.writeAnswer(rowName, args ? args.value : '');
                }
            });
            break;
        }
        }

        control.appendTo(controlElement);
        this.cellInstances.set(key, control);
        return host;
    }

    /**
     * Builds the matrix and appends it to the target.
     *
     * @param {HTMLElement} [target] - The host element to append the matrix to.
     * @returns {HTMLElement} The wrapper element.
     */
    public render(target?: HTMLElement): HTMLElement {
        const host: HTMLElement = target || this.target;

        if (this.rows.length === 0) {
            const messageHost: HTMLDivElement = createElement('div') as HTMLDivElement;
            host.appendChild(messageHost);
            this.message = new Message({
                severity: 'Warning',
                content: 'Add at least one row to configure the matrix'
            });
            this.message.appendTo(messageHost);
            this.wrapper = messageHost;
            this.setRef(this.wrapper);
            return this.wrapper;
        }

        const disabledClass: string = this.component.disabled ? ' e-disabled' : '';
        const normalizedSize: string = String(this.component.size || 'Default').toLowerCase();
        const sizeClass: string = normalizedSize === 'small' ? ' e-small'
            : normalizedSize === 'bigger' ? ' e-bigger' : '';
        const columnWidthValue: string = typeof this.component.columnWidth === 'string' && this.component.columnWidth.trim()
            ? this.component.columnWidth.trim()
            : '140px';
        const rowLabelWidth: string = '140px';
        const numericColumnWidth: number = parseInt(columnWidthValue, 10);
        const minimumTableWidth: number = 140 + (isNaN(numericColumnWidth) ? 140 * this.options.length :
            numericColumnWidth * this.options.length);
        const wrapper: HTMLDivElement = createElement('div', {
            className: `e-control e-grid e-lib${disabledClass}${sizeClass} e-gridhover e-responsive e-form-renderer-matrix${this.component.hideBorders !== false ? ' matrix-hide-borders' : ''} ${this.component.cssClass || ''}`.trim()
        }) as HTMLDivElement;
        wrapper.setAttribute('role', 'grid');
        wrapper.setAttribute('aria-colcount', String(this.options.length + 1));
        wrapper.setAttribute('aria-rowcount', String(this.rows.length + 1));
        wrapper.style.width = typeof this.component.width === 'number'
            ? `${this.component.width}px`
            : (this.component.width || '100%');
        wrapper.style.height = typeof this.component.height === 'number'
            ? `${this.component.height}px`
            : (this.component.height || 'auto');
        wrapper.style.overflowX = 'auto';
        const heightValue: string | number = this.component.height || 'auto';
        wrapper.style.overflowY = String(heightValue).toLowerCase() !== 'auto' ? 'auto' : 'visible';

        const table: HTMLTableElement = document.createElement('table');
        table.className = 'e-table e-form-renderer-matrix-table';
        table.setAttribute('role', 'presentation');
        table.style.width = minimumTableWidth > 140 ? `${minimumTableWidth}px` : '100%';
        table.style.minWidth = '100%';
        table.style.borderCollapse = 'separate';
        table.style.borderSpacing = '0.25px';
        table.style.tableLayout = 'fixed';

        const colGroup: HTMLTableColElement = document.createElement('colgroup');
        const rowLabelColumn: HTMLElement = document.createElement('col');
        rowLabelColumn.style.width = rowLabelWidth;
        colGroup.appendChild(rowLabelColumn);
        this.options.forEach(() => {
            const column: HTMLElement = document.createElement('col');
            column.style.width = columnWidthValue;
            colGroup.appendChild(column);
        });
        table.appendChild(colGroup);

        const head: HTMLTableSectionElement = document.createElement('thead');
        head.setAttribute('role', 'rowgroup');
        const headerRow: HTMLTableRowElement = document.createElement('tr');
        headerRow.className = 'e-columnheader';
        headerRow.setAttribute('role', 'row');
        const labelHeader: HTMLTableCellElement = document.createElement('th');
        labelHeader.className = 'e-headercell';
        labelHeader.setAttribute('role', 'columnheader');
        labelHeader.style.width = rowLabelWidth;
        headerRow.appendChild(labelHeader);
        this.options.forEach((option: string, columnIndex: number) => {
            const optionHeader: HTMLTableCellElement = document.createElement('th');
            optionHeader.className = `e-headercell e-defaultcursor${columnIndex === this.options.length - 1 ? ' e-lastcell' : ''}`;
            optionHeader.setAttribute('role', 'columnheader');
            optionHeader.style.width = columnWidthValue;
            const headerContainer: HTMLDivElement = createElement('div', { className: 'e-headercelldiv' }) as HTMLDivElement;
            const headerText: HTMLSpanElement = createElement('span', { className: 'e-headertext' }) as HTMLSpanElement;
            headerText.textContent = option;
            headerContainer.appendChild(headerText);
            optionHeader.appendChild(headerContainer);
            headerRow.appendChild(optionHeader);
        });
        head.appendChild(headerRow);
        table.appendChild(head);

        const body: HTMLTableSectionElement = document.createElement('tbody');
        body.setAttribute('role', 'rowgroup');
        this.rows.forEach((row: MatrixRow, rowIndex: number) => {
            const matrixRow: HTMLTableRowElement = document.createElement('tr');
            matrixRow.className = `e-row${rowIndex % 2 ? ' e-altrow' : ''}`;
            matrixRow.setAttribute('role', 'row');
            const labelCell: HTMLTableCellElement = document.createElement('td');
            labelCell.className = 'e-rowcell';
            labelCell.setAttribute('role', 'gridcell');
            labelCell.style.width = rowLabelWidth;
            labelCell.textContent = row.label || row.name;
            matrixRow.appendChild(labelCell);
            this.options.forEach((option: string) => {
                const optionCell: HTMLTableCellElement = document.createElement('td');
                optionCell.className = 'e-rowcell';
                optionCell.setAttribute('role', 'gridcell');
                optionCell.style.width = columnWidthValue;
                optionCell.appendChild(this.renderCell({ Name: row.name }, option));
                matrixRow.appendChild(optionCell);
            });
            body.appendChild(matrixRow);
        });
        table.appendChild(body);
        wrapper.appendChild(table);
        host.appendChild(wrapper);
        this.wrapper = wrapper;
        this.gridHost = wrapper;
        this.setRef(this.wrapper);

        return wrapper;
    }

    /**
     * Sets the reference tracked by the host.
     *
     * @param {any} instance - The instance to track.
     * @returns {void}
     */
    private setRef(instance: any): void {
        if (typeof this.ref === 'function') {
            this.ref(instance);
        } else if (this.ref) {
            this.ref.current = instance;
        }
    }

    /**
     * Seeds the initial answer into the form state.
     *
     * @returns {void}
     */
    public applyInitialValue(): void {
        if (this.formState && isNullOrUndefined(this.formState.values[this.component.id])) {
            this.formState.values[this.component.id] = this.toValue();
        }
    }

    /**
     * Returns the Grid instance.
     *
     * @returns {Grid} The Grid instance.
     */
    public getGrid(): HTMLTableElement | null {
        return this.grid;
    }

    /**
     * Destroys the matrix and every control it created.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.cellInstances.forEach((instance: any) => {
            try {
                if (instance && typeof instance.destroy === 'function') {
                    instance.destroy();
                }
            } catch (e) { /* ignore */ }
        });
        this.cellInstances.clear();
        if (this.message) {
            try {
                this.message.destroy();
            } catch (e) { /* ignore */ }
            this.message = null;
        }
        this.grid = null;
        this.wrapper = null;
        this.gridHost = null;
    }
}
