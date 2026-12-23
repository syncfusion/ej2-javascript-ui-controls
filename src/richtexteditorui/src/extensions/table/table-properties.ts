import { L10n, isNullOrUndefined } from '@syncfusion/ej2-base';
import { ColorPicker, NumericTextBox, ColorPickerEventArgs } from '@syncfusion/ej2-inputs';
import { BorderStyleButton } from './border-style';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { BackgroundColorModel } from '../../richtexteditor-ui/model/color-picker-settings-model';
import { DEFAULT_BGCOLOR_PRESETS } from '../../richtexteditor-ui/model/color-picker.types';
import { CLS_EDITOR_ELEMENTS } from '../../base/classes';
import { TablePropertiesPayload } from '../../common/table-payload';
import { EditorDialog, EditorDialogModel, withEditorDialogEvents } from '../../base/renderer/editor-dialog';

const DEFAULT_BORDER_WIDTH: number = 0;

/**
 * Owns the Table Properties dialog: reads the current values of the selected
 * table, renders the fields and sends the edited values as one command.
 *
 * @hidden
 */
export class TablePropertiesDialog {
    private parent: RichTextEditorUI;
    private locale: L10n;
    private dialog: EditorDialog | null = null;
    private table: HTMLTableElement | null = null;
    private widthBox: NumericTextBox | null = null;
    private paddingBox: NumericTextBox | null = null;
    private spacingBox: NumericTextBox | null = null;
    private borderWidthBox: NumericTextBox | null = null;
    private borderStyleList: BorderStyleButton | null = null;
    private backgroundPicker: ColorPicker | null = null;
    private borderColorPicker: ColorPicker | null = null;
    private backgroundColor: string = '';
    private borderColor: string = '';
    private original: { [key: string]: number | string | null } = {};

    constructor(parent: RichTextEditorUI, locale: L10n) {
        this.parent = parent;
        this.locale = locale;
    }

    /**
     * Whether the dialog is currently rendered.
     *
     * @returns {boolean} `true` while the dialog exists.
     * @hidden
     */
    public isOpen(): boolean {
        return !isNullOrUndefined(this.dialog);
    }

    /**
     * Opens the dialog for the given table.
     *
     * @param {HTMLTableElement} table - The table whose properties are edited.
     * @returns {void}
     * @hidden
     */
    public open(table: HTMLTableElement): void {
        if (this.dialog) {
            this.close();
        }
        this.table = table;
        const id: string = this.parent.element.id + '_TableProperties';
        const dialogModel: EditorDialogModel = {
            source: 'TableProperties',
            header: this.label('tableProperties'),
            content: this.buildContent(id),
            width: '390px',
            cssClass: 'e-rte-ui-table-properties-dialog',
            animationSettings: this.parent.element.dataset && this.parent.element.dataset.rteUnitTesting === 'true'
                ? { effect: 'None', duration: 0 } : { effect: 'None' },
            beforeDialogClose: (args: { cancel?: boolean }): void => {
                if (!args.cancel) {
                    this.dialog = null;
                    this.destroyControls();
                }
            },
            buttons: [
                {
                    click: (): void => this.update(),
                    buttonModel: { content: this.label('dialogUpdate'), cssClass: 'e-flat e-update-table', isPrimary: true }
                },
                {
                    click: (): void => this.close(),
                    buttonModel: { content: this.label('dialogCancel'), cssClass: 'e-flat e-cancel' }
                }
            ]
        };
        const target: HTMLElement = this.parent.getDialogOverlayOptions().isModal ? document.body : this.parent.getDialogTarget();
        this.dialog = new EditorDialog(this.parent, id, target, withEditorDialogEvents(this.parent, dialogModel));
        this.renderControls(id);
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
            const dialog: EditorDialog = this.dialog;
            this.dialog = null;
            dialog.hide();
            dialog.destroy();
            this.destroyControls();
        }
    }

    /**
     * Releases the dialog and its controls.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        this.close();
        this.table = null;
    }

    private label(key: string): string {
        return this.locale.getConstant(key);
    }

    private field(labelKey: string, controlId: string, cssClass: string, inputType: string = 'text'): string {
        const text: string = this.label(labelKey);
        const control: string = inputType === 'button'
            ? '<button type="button" id="' + controlId + '"></button>'
            : '<input type="' + inputType + '" data-role="none" id="' + controlId + '" />';
        return '<div class="e-rte-ui-table-prop-item ' + cssClass + '"><div class="e-rte-ui-table-prop-label"><label>' + text +
            '</label></div><div class="e-rte-ui-table-prop-field" title="' + text + '">' + control + '</div></div>';
    }

    private buildContent(id: string): string {
        return '<div class="e-rte-ui-table-prop-content">' +
            '<div class="e-rte-ui-table-prop-row">' +
                this.field('tableWidth', id + '_width', 'e-rte-ui-table-prop-width') +
                this.field('tableBackgroundColor', id + '_bgcolor', 'e-rte-ui-table-prop-bgcolor', 'color') +
            '</div>' +
            '<div class="e-rte-ui-table-prop-row">' +
                this.field('cellPadding', id + '_padding', 'e-rte-ui-table-prop-padding') +
                this.field('cellSpacing', id + '_spacing', 'e-rte-ui-table-prop-spacing') +
            '</div>' +
            '<div class="e-rte-ui-table-prop-border">' +
                '<div class="e-rte-ui-table-prop-border-label"><label>' + this.label('tableBorderLabel') + '</label></div>' +
                '<div class="e-rte-ui-table-prop-row">' +
                    this.field('tableBorderWidth', id + '_borderwidth', 'e-rte-ui-table-prop-borderwidth') +
                    this.field('tableBorderStyle', id + '_borderstyle', 'e-rte-ui-table-prop-borderstyle', 'button') +
                    this.field('tableBorderColor', id + '_bordercolor', 'e-rte-ui-table-prop-bordercolor', 'color') +
                '</div>' +
            '</div>' +
        '</div>';
    }

    private renderControls(id: string): void {
        const table: HTMLTableElement = this.table;
        const common: { enableRtl: boolean; locale: string; cssClass: string } = {
            enableRtl: this.parent.enableRtl,
            locale: this.parent.locale,
            cssClass: this.parent.getCssClass()
        };
        const width: number = this.parsePixels(table.style.width);

        this.widthBox = new NumericTextBox({
            ...common, format: '### px', min: 0, step: 1,
            value: width !== null ? width : Math.round(table.getBoundingClientRect().width)
        });
        this.widthBox.appendTo('#' + id + '_width');

        const spacing: number = this.parsePixels(table.style.borderSpacing);
        this.spacingBox = new NumericTextBox({ ...common, format: '### px', min: 0, step: 1, value: spacing !== null ? spacing : 0 });
        this.spacingBox.appendTo('#' + id + '_spacing');

        const padding: number | null = this.readCellPadding();
        this.paddingBox = new NumericTextBox({
            ...common, format: '### px', min: 0, step: 1, value: padding,
            placeholder: padding === null ? this.label('mixedValues') : undefined
        });
        this.paddingBox.appendTo('#' + id + '_padding');

        const borderWidth: number | null = this.parsePixels(table.style.borderWidth);
        this.borderWidthBox = new NumericTextBox({
            ...common, format: '##.# px', min: 0, max: 10, step: 0.5,
            value: borderWidth !== null ? borderWidth : DEFAULT_BORDER_WIDTH
        });
        this.borderWidthBox.appendTo('#' + id + '_borderwidth');

        this.borderStyleList = new BorderStyleButton(this.parent, document.getElementById(id + '_borderstyle'), {
            value: table.style.borderStyle,
            placeholder: this.label('tableSelectStyle'),
            textOf: (style: string): string => style.charAt(0).toUpperCase() + style.slice(1)
        });

        this.backgroundColor = table.style.backgroundColor;
        this.backgroundPicker = this.createPicker(id + '_bgcolor', this.backgroundColor, (value: string): void => {
            this.backgroundColor = value;
        });
        this.borderColor = table.style.borderColor;
        this.borderColorPicker = this.createPicker(id + '_bordercolor', this.borderColor, (value: string): void => {
            this.borderColor = value;
        });
        this.captureOriginals();
    }

    private createPicker(inputId: string, color: string, onChange: (value: string) => void): ColorPicker {
        // Same configuration as the Background Color toolbar picker.
        const config: BackgroundColorModel = this.parent.backgroundColor || {};
        const picker: ColorPicker = new ColorPicker({
            mode: config.mode,
            columns: config.columns,
            presetColors: config.preset ? config.preset : DEFAULT_BGCOLOR_PRESETS,
            showRecentColors: config.showRecentColors,
            modeSwitcher: config.modeSwitcher,
            showButtons: false,
            noColor: true,
            value: this.toHex(color),
            enableRtl: this.parent.enableRtl,
            cssClass: 'e-rte-ui-dropdown e-rte-ui-dropdown-popup e-rte-ui-background-colorpicker ' + CLS_EDITOR_ELEMENTS +
                ' ' + this.parent.getCssClass(),
            change: (args: ColorPickerEventArgs): void => onChange(args.currentValue.hex || '')
        });
        picker.appendTo('#' + inputId);
        return picker;
    }

    private toHex(color: string): string {
        if (!color) {
            return '';
        }
        const probe: HTMLElement = document.createElement('span');
        probe.style.color = color;
        const channels: RegExpMatchArray | null = probe.style.color.match(/\d+/g);
        if (!channels) {
            return '';
        }
        return '#' + channels.slice(0, 3).map((channel: string): string => ('0' + parseInt(channel, 10).toString(16)).slice(-2)).join('');
    }

    private parsePixels(value: string): number | null {
        const parsed: number = parseFloat(value);
        return isNaN(parsed) ? null : parsed;
    }

    private cells(): HTMLElement[] {
        return Array.prototype.slice.call(this.table.querySelectorAll('td,th')) as HTMLElement[];
    }

    // The shared padding of every cell, or null when the cells differ.
    private readCellPadding(): number | null {
        const values: string[] = this.distinctPaddings();
        if (values.length === 1) {
            return values[0] === '' ? 0 : this.parsePixels(values[0]);
        }
        return null;
    }

    private distinctPaddings(): string[] {
        const values: string[] = [];
        this.cells().forEach((cell: HTMLElement): void => {
            if (values.indexOf(cell.style.padding) === -1) {
                values.push(cell.style.padding);
            }
        });
        return values;
    }

    // Stores the values the dialog opened with, so Update can send only what the user changed.
    private captureOriginals(): void {
        this.original = {
            width: this.widthBox.value,
            spacing: this.spacingBox.value,
            padding: this.paddingBox.value,
            borderWidth: this.borderWidthBox.value,
            borderStyle: this.borderStyleList.value,
            backgroundColor: this.backgroundColor,
            borderColor: this.borderColor
        };
    }

    private update(): void {
        const attributes: { [key: string]: string | null } = {};
        const original: { [key: string]: number | string | null } = this.original;
        const changedPixels: (key: string, box: NumericTextBox, attribute: string) => void =
            (key: string, box: NumericTextBox, attribute: string): void => {
                if (!isNullOrUndefined(box.value) && box.value !== original[key as string]) {
                    attributes[attribute as string] = box.value + 'px';
                }
            };
        changedPixels('width', this.widthBox, 'width');
        changedPixels('spacing', this.spacingBox, 'cellSpacing');
        changedPixels('padding', this.paddingBox, 'cellPadding');
        changedPixels('borderWidth', this.borderWidthBox, 'borderWidth');
        const borderStyle: string = this.borderStyleList.value;
        if (borderStyle && borderStyle !== original.borderStyle) {
            attributes.borderStyle = borderStyle;
        }
        // An empty colour is the picker's no-color choice: null clears the attribute.
        if (this.backgroundColor !== original.backgroundColor) {
            attributes.backgroundColor = this.backgroundColor || null;
        }
        if (this.borderColor !== original.borderColor) {
            attributes.borderColor = this.borderColor || null;
        }
        const payload: TablePropertiesPayload = { attributes: attributes };
        if (attributes.cellPadding) {
            payload.paddingSteps = this.distinctPaddings().filter((value: string): boolean => value !== '');
        }
        const hasChanges: boolean = Object.keys(attributes).length > 0;
        this.close();
        if (hasChanges) {
            this.parent.editorController.process(this.parent, 'setTableProperties', undefined, payload, { source: 'dialog' });
        }
    }

    private destroyControls(): void {
        [this.widthBox, this.paddingBox, this.spacingBox, this.borderWidthBox, this.borderStyleList,
            this.backgroundPicker, this.borderColorPicker].forEach((control: { destroy: () => void; isDestroyed?: boolean }): void => {
            if (control && !control.isDestroyed) {
                control.destroy();
            }
        });
        this.widthBox = this.paddingBox = this.spacingBox = this.borderWidthBox = null;
        this.borderStyleList = null;
        this.backgroundPicker = this.borderColorPicker = null;
        this.original = {};
    }
}
