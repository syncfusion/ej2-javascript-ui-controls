import { createElement, isNullOrUndefined, L10n } from '@syncfusion/ej2-base';
import { ChangeEventArgs as NumericChangeEventArgs, ColorPicker, ColorPickerEventArgs, NumericTextBox } from '@syncfusion/ej2-inputs';
import { DropDownButton, MenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorDialog, EditorDialogModel, withEditorDialogEvents } from '../../base/renderer/editor-dialog';
import { CLS_EDITOR_ELEMENTS } from '../../base/classes';
import { BorderStyleButton } from './border-style';
import { ToolbarRenderer } from '../../base/renderer/toolbar-renderer';

/**
 * Attribute map sent to the headless `setCellAttributes` command.
 *
 * @hidden
 */
export type CellPropertiesPayload = Record<string, string | null>;

/** The controls of a Width or Height field and its selected unit. */
interface SizeControl {
    text: NumericTextBox;
    button: DropDownButton;
    unit: string;
}

/** A size split into its number and unit. */
interface SizeValue {
    value: number | null;
    unit: string;
}

type Locator = (key: string, fallback: string) => string;

const SIZE_UNITS: { text: string; value: string }[] = [
    { text: 'Pixel', value: 'px' },
    { text: 'Percent', value: '%' },
    { text: 'Auto', value: 'auto' }
];
const HORIZONTAL_ALIGNS: { value: string; icon: string; key: string; text: string }[] = [
    { value: 'left', icon: 'e-align-left', key: 'alignLeft', text: 'Left' },
    { value: 'center', icon: 'e-align-center', key: 'alignCenter', text: 'Center' },
    { value: 'right', icon: 'e-align-right', key: 'alignRight', text: 'Right' },
    { value: 'justify', icon: 'e-justify', key: 'alignJustify', text: 'Justify' }
];
const VERTICAL_ALIGNS: { value: string; icon: string; key: string; text: string }[] = [
    { value: 'top', icon: 'e-align-top', key: 'cellPropsAlignTop', text: 'Align Top' },
    { value: 'middle', icon: 'e-align-middle', key: 'cellPropsAlignMiddle', text: 'Align Middle' },
    { value: 'bottom', icon: 'e-align-bottom', key: 'cellPropsAlignBottom', text: 'Align Bottom' }
];

/**
 * Returns the value shared by every cell for the attribute, or `undefined` when the values differ.
 * A missing value is read as `null`.
 *
 * @param {Object[]} cells - Attributes of the selected cells.
 * @param {string} name - Attribute name.
 * @returns {string | null | undefined} The common value, or `undefined` when mixed.
 * @hidden
 */
export function getCommonValue(cells: Record<string, unknown>[], name: string): string | null | undefined {
    let common: string | null | undefined;
    for (let i: number = 0; i < cells.length; i++) {
        // why: `name` is an internal attribute name, never user input
        // eslint-disable-next-line security/detect-object-injection
        const raw: unknown = cells[i][name];
        const current: string | null = isNullOrUndefined(raw) || raw === '' ? null : String(raw);
        if (i === 0) {
            common = current;
        } else if (common !== current) {
            return undefined;
        }
    }
    return common;
}

/**
 * Converts a CSS color (hex or `rgb()` / `rgba()`) to hex so the color picker can show it.
 *
 * @param {string | null | undefined} color - The CSS color.
 * @returns {string} The hex color, or an empty string when there is none.
 * @hidden
 */
export function toHexColor(color: string | null | undefined): string {
    if (!color) {
        return '';
    }
    const match: RegExpMatchArray | null = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (!match) {
        return color;
    }
    let hex: string = '#';
    for (let i: number = 1; i <= 3; i++) {
        hex += ('0' + parseInt(match[i as number], 10).toString(16)).slice(-2);
    }
    return hex;
}

/**
 * Splits a CSS size such as `20px`, `50%` or `auto` into number and unit.
 *
 * @param {string | null | undefined} size - The CSS size; `undefined` means mixed values.
 * @returns {SizeValue} The split value. Mixed gives an empty number, no size gives 0 px.
 * @hidden
 */
export function parseSize(size: string | null | undefined): SizeValue {
    if (size === undefined) {
        return { value: null, unit: 'px' };
    }
    if (size === null) {
        return { value: 0, unit: 'px' };
    }
    if (size.toLowerCase() === 'auto') {
        return { value: null, unit: 'auto' };
    }
    const parsed: number = parseFloat(size);
    const unit: string = size.indexOf('%') !== -1 ? '%' : 'px';
    return { value: isNaN(parsed) ? 0 : parsed, unit: unit };
}

/**
 * Cell Properties dialog. Reads the values of the selected cells, lets the user edit them
 * and sends only the edited attributes to the editor when Update is clicked.
 *
 * @hidden
 */
export class CellPropertiesDialog {
    /**
     * The open dialog, or `null` when closed.
     *
     * @hidden
     */
    public dialog: EditorDialog | null = null;
    private changed: { [key: string]: boolean } = {};
    private cleared: { [key: string]: boolean } = {};
    private cells: Record<string, unknown>[] = [];
    private sizes: { [key: string]: SizeControl } = {};
    private numbers: { [key: string]: NumericTextBox } = {};
    private pickers: { [key: string]: ColorPicker } = {};
    private styleList: BorderStyleButton | null = null;
    private readonly renderer: ToolbarRenderer;
    private alignments: { [key: string]: string | null } = { align: null, verticalAlign: null };
    private readonly parent: RichTextEditorUI;
    private readonly locale: L10n;

    constructor(parent: RichTextEditorUI, locale: L10n) {
        this.parent = parent;
        this.locale = locale;
        this.renderer = new ToolbarRenderer(parent);
    }

    /**
     * Opens the dialog for the given cells.
     *
     * @param {Object[]} cells - Attributes of the selected cells.
     * @returns {void}
     * @hidden
     */
    public open(cells: Record<string, unknown>[]): void {
        this.close();
        this.cells = cells;
        this.changed = {};
        this.cleared = {};
        this.alignments = { align: null, verticalAlign: null };
        const id: string = this.parent.element.id + '_cellProperties';
        const isTesting: boolean = !!(this.parent.element.dataset && this.parent.element.dataset.rteUnitTesting === 'true');
        const model: EditorDialogModel = {
            source: 'Table',
            header: this.text('tableCellProperties', 'Cell Properties'),
            content: this.buildContent(),
            width: '390px',
            cssClass: 'e-rte-ui-cell-properties-dialog',
            animationSettings: isTesting ? { effect: 'None', duration: 0 } : { effect: 'None' },
            buttons: [
                {
                    buttonModel: { content: this.text('dialogUpdate', 'Update'), isPrimary: true, cssClass: 'e-flat e-cell-properties-update' },
                    click: (): void => {
                        this.update();
                        this.close();
                    }
                },
                {
                    buttonModel: { content: this.text('dialogCancel', 'Cancel'), cssClass: 'e-flat e-cell-properties-cancel' },
                    click: (): void => this.close()
                }
            ],
            beforeDialogClose: (): void => {
                this.releaseControls();
                this.dialog = null;
            }
        };
        const target: HTMLElement = this.parent.getDialogOverlayOptions().isModal ? document.body : this.parent.getDialogTarget();
        this.dialog = new EditorDialog(this.parent, id, target, withEditorDialogEvents(this.parent, model));
        this.initControls();
        this.dialog.show();
        this.dialog.dialog.element.style.maxHeight = 'none';
    }

    /**
     * Closes the dialog without applying anything.
     *
     * @returns {void}
     * @hidden
     */
    public close(): void {
        if (this.dialog) {
            this.dialog.hide();
        }
    }

    /**
     * Destroys the dialog and its controls.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        this.releaseControls();
        if (this.dialog) {
            this.dialog.destroy();
            this.dialog = null;
        }
    }

    /**
     * Builds the payload with the edited attributes only.
     *
     * @returns {CellPropertiesPayload} Attribute map for `setCellAttributes`.
     * @hidden
     */
    public getPayload(): CellPropertiesPayload {
        const payload: CellPropertiesPayload = {};
        const sizeKeys: string[] = ['width', 'height'];
        for (const key of sizeKeys) {
            if (this.changed[key as string]) {
                const size: string | undefined = this.buildSize(key);
                if (size !== undefined) {
                    payload[key as string] = size;
                }
            }
        }
        if (this.changed['padding']) {
            const padding: number | null = this.numbers['padding'].value;
            payload['padding'] = padding === null ? null : padding + 'px';
        }
        if (this.changed['borderWidth']) {
            const borderWidth: number | null = this.numbers['borderWidth'].value;
            payload['borderWidth'] = borderWidth === null ? null : borderWidth + 'px';
        }
        if (this.changed['borderStyle']) {
            payload['borderStyle'] = this.styleList.value;
        }
        for (const key of ['backgroundColor', 'borderColor']) {
            if (this.changed[key as string]) {
                payload[key as string] = this.pickers[key as string].value || null;
            }
        }
        for (const key of ['align', 'verticalAlign']) {
            if (this.changed[key as string]) {
                payload[key as string] = this.alignments[key as string];
            }
        }
        return payload;
    }

    private update(): void {
        const payload: CellPropertiesPayload = this.getPayload();
        if (Object.keys(payload).length > 0) {
            this.parent.editorController.process(this.parent, 'tableCellProperties', undefined, payload, { source: 'dialog' });
        }
    }

    private buildSize(key: string): string | undefined {
        const entry: SizeControl = this.sizes[key as string];
        const unit: string = entry.unit;
        if (unit === 'auto') {
            return 'auto';
        }
        const value: number | null = entry.text.value;
        if (value === null) {
            // An emptied box clears the size; a unit change on a mixed box has nothing to apply.
            return this.cleared[key as string] ? null : undefined;
        }
        return value + unit;
    }

    private text(key: string, fallback: string): string {
        const fromLocale: string = this.locale.getConstant(key);
        return fromLocale || fallback;
    }

    private column(name: string, label: string, field: HTMLElement, extraClass: string = ''): HTMLElement {
        const column: HTMLElement = createElement('div', { className: 'e-rte-ui-cell-col e-rte-ui-cell-' + name + ' ' + extraClass });
        column.appendChild(createElement('div', { className: 'e-rte-ui-label', innerHTML: label }));
        column.appendChild(field);
        return column;
    }

    private rowOf(className: string, ...columns: HTMLElement[]): HTMLElement {
        const row: HTMLElement = createElement('div', { className: 'e-rte-ui-cell-row ' + className });
        for (const column of columns) {
            row.appendChild(column);
        }
        return row;
    }

    private inputField(name: string): HTMLElement {
        return createElement('input', { id: this.parent.element.id + '_cp_' + name, attrs: { type: 'text', 'data-role': 'none' } });
    }

    private buttonField(name: string): HTMLElement {
        return createElement('button', { id: this.parent.element.id + '_cp_' + name, attrs: { type: 'button' } });
    }

    private fieldOf(...inputs: HTMLElement[]): HTMLElement {
        const field: HTMLElement = createElement('div', { className: 'e-rte-ui-field' });
        for (const input of inputs) {
            field.appendChild(input);
        }
        return field;
    }

    private sizeColumn(name: string, label: string): HTMLElement {
        const unit: HTMLElement = createElement('div', { className: 'e-rte-ui-cell-unit' });
        unit.appendChild(createElement('button', { id: this.parent.element.id + '_cp_' + name + 'Unit', attrs: { type: 'button' } }));
        const field: HTMLElement = this.fieldOf(this.inputField(name), unit);
        field.classList.add('e-rte-ui-field-flex');
        return this.column(name, label, field);
    }

    private buildContent(): HTMLElement {
        const text: Locator = this.text.bind(this);
        const root: HTMLElement = createElement('div', { className: 'e-rte-ui-cell-properties' });
        root.appendChild(this.rowOf('', this.sizeColumn('width', text('cellPropsWidth', 'Width')),
                                    this.sizeColumn('height', text('cellPropsHeight', 'Height'))));
        root.appendChild(this.rowOf('e-rte-ui-cell-element',
                                    this.column('padding', text('cellPropsPadding', 'Cell Padding'), this.fieldOf(this.inputField('padding'))),
                                    this.column('backgroundColor', text('cellPropsBackground', 'Background Color'),
                                                this.fieldOf(this.inputField('backgroundColor')))));
        const aligns: HTMLElement = this.rowOf('e-rte-ui-cell-align-container',
                                               this.alignColumn('align', text('cellPropsHorizontalAlign', 'Horizontal Align'), HORIZONTAL_ALIGNS),
                                               this.alignColumn('verticalAlign', text('cellPropsVerticalAlign', 'Vertical Align'), VERTICAL_ALIGNS));
        root.appendChild(aligns);
        const border: HTMLElement = createElement('div', { className: 'e-rte-ui-cell-border e-rte-ui-cell-element' });
        border.appendChild(createElement('div', { className: 'e-rte-ui-label e-rte-ui-cell-border-label', innerHTML: text('cellPropsBorder', 'Border') }));
        border.appendChild(this.rowOf('e-rte-ui-cell-borderfields',
                                      this.column('borderWidth', text('cellPropsBorderWidth', 'Width'), this.fieldOf(this.inputField('borderWidth'))),
                                      this.column('borderStyle', text('cellPropsBorderStyle', 'Style'), this.fieldOf(this.buttonField('borderStyle'))),
                                      this.column('borderColor', text('cellPropsBorderColor', 'Color'), this.fieldOf(this.inputField('borderColor')))));
        root.appendChild(border);
        return root;
    }

    private alignColumn(name: string, label: string, items: { value: string; icon: string; key: string; text: string }[]): HTMLElement {
        const group: HTMLElement = createElement('div', {
            className: 'e-rte-ui-field e-btn-group e-rte-ui-cell-btn-group',
            attrs: { role: 'group', 'aria-label': label }
        });
        for (const item of items) {
            const title: string = this.text(item.key, item.text);
            const button: HTMLElement = createElement('button', {
                className: 'e-btn e-icon-btn e-outline e-secondary e-rte-ui-cell-align-btn',
                attrs: { type: 'button', 'data-value': item.value, title: title, 'aria-label': title, 'aria-pressed': 'false' }
            });
            button.appendChild(createElement('span', { className: 'e-menu-icon e-icons ' + item.icon }));
            group.appendChild(button);
        }
        return this.column(name, label, group);
    }

    private initControls(): void {
        const root: HTMLElement = this.dialog.dialog.element;
        const cssClass: string = (this.parent.getCssClass() + ' ' + CLS_EDITOR_ELEMENTS).trim();
        const mixed: string = this.text('cellPropsMixed', 'Mixed Values');
        for (const name of ['width', 'height']) {
            this.initSize(root, name, cssClass, mixed);
        }
        this.initNumber(root, 'padding', cssClass, mixed);
        this.initNumber(root, 'borderWidth', cssClass, mixed);
        this.initStyle(root);
        this.initColor(root, 'backgroundColor');
        this.initColor(root, 'borderColor');
        this.initAlign(root, 'align');
        this.initAlign(root, 'verticalAlign');
    }

    private find(root: HTMLElement, name: string): HTMLInputElement {
        return root.querySelector('#' + this.parent.element.id + '_cp_' + name) as HTMLInputElement;
    }

    private createNumeric(element: HTMLInputElement, value: number | null, mixed: string, cssClass: string, format: string,
                          max?: number, step?: number, width?: string): NumericTextBox {
        const numeric: NumericTextBox = new NumericTextBox({
            format: format,
            min: 0,
            max: max,
            step: step,
            width: width,
            value: value,
            placeholder: mixed,
            floatLabelType: 'Never',
            enableRtl: this.parent.enableRtl,
            locale: this.parent.locale,
            cssClass: cssClass
        });
        numeric.appendTo(element);
        return numeric;
    }

    private unitText(unit: string): string {
        const item: { text: string; value: string } = SIZE_UNITS.filter((u: { text: string; value: string }) => u.value === unit)[0];
        return unit === 'auto' ? this.text('cellPropsAuto', item.text) : item.text;
    }

    private unitContent(unit: string): string {
        return '<span class="e-rte-ui-dropdown-btn-content-text">' + unit + '</span>';
    }

    private initSize(root: HTMLElement, name: string, cssClass: string, mixed: string): void {
        const size: SizeValue = parseSize(getCommonValue(this.cells, name));
        const text: NumericTextBox = this.createNumeric(this.find(root, name), size.value, mixed, cssClass, '###', undefined, undefined, '');
        const entry: SizeControl = { text: text, button: null, unit: size.unit };
        const button: DropDownButton = new DropDownButton({
            items: SIZE_UNITS.map((unit: { text: string; value: string }) => ({ text: this.unitText(unit.value) })),
            content: this.unitContent(size.unit),
            enableRtl: this.parent.enableRtl,
            cssClass: 'e-rte-ui-edit-cell-dropdown ' + cssClass,
            beforeItemRender: (args: MenuEventArgs): void => {
                if (args.item.text === this.unitText(entry.unit)) {
                    args.element.classList.add('e-active');
                }
            },
            select: (args: MenuEventArgs): void => {
                const picked: { text: string; value: string } = SIZE_UNITS.filter(
                    (unit: { text: string; value: string }) => this.unitText(unit.value) === args.item.text
                )[0];
                entry.unit = picked.value;
                button.content = this.unitContent(picked.value);
                button.element.title = args.item.text;
                this.changed[name as string] = true;
                text.enabled = picked.value !== 'auto';
            }
        });
        button.appendTo(this.find(root, name + 'Unit'));
        button.element.title = this.unitText(size.unit);
        entry.button = button;
        text.enabled = size.unit !== 'auto';
        text.change = (args: NumericChangeEventArgs): void => {
            this.changed[name as string] = true;
            this.cleared[name as string] = isNullOrUndefined(args.value);
        };
        this.sizes[name as string] = entry;
    }

    private initNumber(root: HTMLElement, name: string, cssClass: string, mixed: string): void {
        const common: string | null | undefined = getCommonValue(this.cells, name);
        const parsed: number = common ? parseFloat(common) : 0;
        const value: number | null = common === undefined ? null : (isNaN(parsed) ? 0 : parsed);
        const isBorder: boolean = name === 'borderWidth';
        const numeric: NumericTextBox = isBorder
            ? this.createNumeric(this.find(root, name), value, mixed, cssClass, '##.# px', 10, 0.5)
            : this.createNumeric(this.find(root, name), value, mixed, cssClass, '### px');
        numeric.change = (): void => {
            this.changed[name as string] = true;
        };
        this.numbers[name as string] = numeric;
    }

    private initStyle(root: HTMLElement): void {
        const common: string | null | undefined = getCommonValue(this.cells, 'borderStyle');
        this.styleList = new BorderStyleButton(this.parent, this.find(root, 'borderStyle'), {
            value: common || null,
            placeholder: this.text('cellPropsSelectStyle', 'Select'),
            textOf: (style: string): string => this.text('borderStyle' + style.charAt(0).toUpperCase() + style.slice(1),
                                                         style.charAt(0).toUpperCase() + style.slice(1)),
            change: (): void => {
                this.changed['borderStyle'] = true;
            }
        });
    }

    private initColor(root: HTMLElement, name: string): void {
        const common: string | null | undefined = getCommonValue(this.cells, name);
        const picker: ColorPicker = this.renderer.createColorPicker(this.find(root, name), 'BackgroundColor', {
            value: toHexColor(common),
            change: (args: ColorPickerEventArgs): void => {
                this.changed[name as string] = true;
                // "No color" arrives as an empty value; getPayload turns it into a cleared attribute.
                picker.value = args.currentValue.hex ? args.currentValue.rgba : '';
            }
        });
        this.pickers[name as string] = picker;
    }

    private initAlign(root: HTMLElement, name: string): void {
        const group: HTMLElement = root.querySelector('.e-rte-ui-cell-' + name + ' .e-btn-group') as HTMLElement;
        const common: string | null | undefined = getCommonValue(this.cells, name);
        this.alignments[name as string] = common || null;
        const buttons: NodeListOf<HTMLElement> = group.querySelectorAll('button');
        const select: (button: HTMLElement) => void = (button: HTMLElement): void => {
            for (let i: number = 0; i < buttons.length; i++) {
                const active: boolean = buttons[i as number] === button;
                buttons[i as number].classList.toggle('e-active', active);
                buttons[i as number].setAttribute('aria-pressed', String(active));
            }
        };
        for (let i: number = 0; i < buttons.length; i++) {
            const button: HTMLElement = buttons[i as number];
            if (common && button.getAttribute('data-value') === common) {
                select(button);
            }
            button.addEventListener('click', (): void => {
                select(button);
                this.alignments[name as string] = button.getAttribute('data-value');
                this.changed[name as string] = true;
            });
        }
    }

    private releaseControls(): void {
        const controls: { destroy: () => void }[] = [];
        for (const key of Object.keys(this.sizes)) {
            controls.push(this.sizes[key as string].text, this.sizes[key as string].button);
        }
        for (const key of Object.keys(this.numbers)) {
            controls.push(this.numbers[key as string]);
        }
        for (const key of Object.keys(this.pickers)) {
            controls.push(this.pickers[key as string]);
        }
        if (this.styleList) {
            controls.push(this.styleList);
        }
        for (const control of controls) {
            control.destroy();
        }
        this.sizes = {};
        this.numbers = {};
        this.pickers = {};
        this.styleList = null;
    }
}
