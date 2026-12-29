import { ColorPicker as ColorPickerComponent, OpenEventArgs, BeforeOpenCloseEventArgs } from '@syncfusion/ej2-inputs';
import { ColorPickerEventArgs, ModeSwitchEventArgs, PaletteTileEventArgs } from '@syncfusion/ej2-inputs';
import { addClass, L10n } from '@syncfusion/ej2-base';
import { Spreadsheet } from '../base/index';
import { spreadsheetDestroyed, fontColor, fillColor, beforeRibbonCreate, locale, focus, editOperation, getUpdateUsingRaf, refreshShapePaneUI } from '../common/index';
import { setCellFormat, SetCellFormatArgs } from '../../workbook/common/index';
/**
 * `Color Picker` module is used to handle ColorPicker functionality.
 *
 * @hidden
 */
export class ColorPicker {
    private parent: Spreadsheet;
    private fontColorPicker: ColorPickerComponent;
    private filColorPicker: ColorPickerComponent;
    private shapeFillColorPicker: ColorPickerComponent;
    private shapeOutlineColorPicker: ColorPickerComponent;
    constructor(parent: Spreadsheet) {
        this.parent = parent;
        this.addEventListener();
    }
    private render(): void {
        const id: string = this.parent.element.id;
        let input: HTMLInputElement = this.parent.createElement('input', { attrs: { 'type': 'color' } }) as HTMLInputElement;
        const tileRenderHandler: (args: PaletteTileEventArgs) => void = (args: PaletteTileEventArgs): void => {
            args.element.tabIndex = -1;
        };
        this.fontColorPicker = new ColorPickerComponent({
            value: '#000000ff',
            mode: 'Palette',
            showButtons: false,
            presetColors: fontColor,
            enableOpacity: false,
            enableRtl: this.parent.enableRtl,
            locale: this.parent.locale,
            cssClass: 'e-spreadsheet-color-popup',
            beforeTileRender: tileRenderHandler,
            beforeClose: (args: BeforeOpenCloseEventArgs): void => this.beforeCloseHandler(this.fontColorPicker, args),
            open: this.openHandler.bind(this),
            beforeModeSwitch: (args: ModeSwitchEventArgs): void => this.beforeModeSwitch(this.fontColorPicker, args),
            change: (args: ColorPickerEventArgs): void => {
                const color: string = this.fontColorPicker.getValue(args.currentValue.rgba);
                if (this.parent.isEdit || this.parent.isShapeTextEdit) {
                    this.parent.notify(editOperation, { action: 'richTextFormat', color: color });
                    this.updateSelectedColor(color, this.fontColorPicker.element, 'TextColor');
                } else {
                    const eventArgs: SetCellFormatArgs = { style: { color: color }, onActionUpdate: true };
                    const selectedShape: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape');
                    if (selectedShape) {
                        this.parent.notify('applyShapeTextStyle', { style: { color: color } });
                        this.parent.notify(refreshShapePaneUI, {});
                    } else {
                        this.parent.notify(setCellFormat, eventArgs);
                    }
                    if (eventArgs.cancel) {
                        this.fontColorPicker.setProperties({ 'value': this.fontColorPicker.getValue(args.previousValue.rgba, 'HEXA') }, true);
                    } else {
                        this.updateSelectedColor(eventArgs.style.color, this.fontColorPicker.element, 'TextColor');
                    }
                }
            },
            created: (): void => this.updateSelectedColor('#000000', this.fontColorPicker.element, 'TextColor', true)
        });
        this.fontColorPicker.createElement = this.parent.createElement;
        this.parent.element.appendChild(input);
        this.fontColorPicker.appendTo(input);
        input.parentElement.id = `${id}_font_color_picker`;
        addClass([input.nextElementSibling.getElementsByClassName('e-selected-color')[0]], ['e-icons', 'e-font-color']);
        input = this.parent.createElement('input', { attrs: { 'type': 'color' } }) as HTMLInputElement;
        this.filColorPicker = new ColorPickerComponent({
            value: '#ffff00ff',
            mode: 'Palette',
            presetColors: fillColor,
            showButtons: false,
            enableOpacity: false,
            enableRtl: this.parent.enableRtl,
            locale: this.parent.locale,
            cssClass: 'e-spreadsheet-color-popup',
            open: this.openHandler.bind(this),
            beforeTileRender: tileRenderHandler,
            beforeClose: (args: BeforeOpenCloseEventArgs): void => this.beforeCloseHandler(this.filColorPicker, args),
            beforeModeSwitch: (args: ModeSwitchEventArgs): void => this.beforeModeSwitch(this.filColorPicker, args),
            change: (args: ColorPickerEventArgs): void => {
                const color: string = this.filColorPicker.getValue(args.currentValue.rgba);
                const eventArgs: SetCellFormatArgs = { style: { backgroundColor: color }, onActionUpdate: true };
                const selectedShape: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape');
                if (selectedShape) {
                    this.parent.notify('applyShapeFillColor', { color: color });
                    this.parent.notify(refreshShapePaneUI, {});
                    this.updateSelectedColor( color, this.filColorPicker.element, 'FillColor');
                } else {
                    this.parent.notify(setCellFormat, eventArgs);
                }
                if (eventArgs.cancel) {
                    this.filColorPicker.setProperties({ 'value': this.filColorPicker.getValue(args.previousValue.rgba, 'HEXA') }, true);
                } else {
                    this.updateSelectedColor(eventArgs.style.backgroundColor, this.filColorPicker.element, 'FillColor');
                }
            },
            created: (): void => this.updateSelectedColor('#ffff00', this.filColorPicker.element, 'FillColor', true)
        });
        this.filColorPicker.createElement = this.parent.createElement;
        this.parent.element.appendChild(input);
        this.filColorPicker.appendTo(input);
        input.parentElement.id = `${id}_fill_color_picker`;
        addClass([input.nextElementSibling.getElementsByClassName('e-selected-color')[0]], ['e-icons', 'e-fill-color']);
    }
    private updateSelectedColor(color: string, ele: HTMLElement, name: string, isCreated?: boolean): void {
        const localeText: string = this.parent.serviceLocator.getService<L10n>(locale).getConstant(name);
        if (isCreated) {
            ele.parentElement.querySelector('.e-dropdown-btn').setAttribute('aria-label', localeText);
        } else {
            focus(this.parent.element);
        }
        const primaryBtn: HTMLElement = ele.parentElement.querySelector('.e-split-colorpicker');
        primaryBtn.setAttribute('aria-label', `${localeText} ${color}`);
        (primaryBtn.firstElementChild as HTMLElement).style.borderBottomColor = color;
    }
    private openHandler(args: OpenEventArgs): void {
        (args.element.querySelector('.e-mode-switch-btn') as HTMLElement).title =
            (this.parent.serviceLocator.getService(locale) as L10n).getConstant('MoreColors');
    }
    private beforeCloseHandler(inst: ColorPickerComponent, args?: BeforeOpenCloseEventArgs): void {
        if (!inst.modeSwitcher) { inst.setProperties({ modeSwitcher: true }, true); }
        if (inst.showButtons) { inst.setProperties({ showButtons: false }, true); }
        if (args && args.event && (args.event as MouseEvent).type === 'keydown' &&
            (args.event as KeyboardEvent).key === 'Tab') {
            focus(inst.element.parentElement.querySelector('.e-split-colorpicker'));
        } else {
            getUpdateUsingRaf((): void => {
                if (this.parent && !this.parent.isEdit) {
                    focus(this.parent.element);
                }
            });
        }
    }
    private beforeModeSwitch(inst: ColorPickerComponent, args: ModeSwitchEventArgs): void {
        const l10n: L10n = this.parent.serviceLocator.getService(locale);
        if (args.mode === 'Picker') {
            inst.showButtons = true; inst.dataBind();
            (args.element.querySelector('.e-apply') as HTMLElement).title = l10n.getConstant('Apply');
            (args.element.querySelector('.e-cancel') as HTMLElement).title = l10n.getConstant('Cancel');
            (args.element.querySelector('.e-mode-switch-btn') as HTMLElement).title = l10n.getConstant('StandardColors');
        } else {
            inst.showButtons = false; inst.dataBind();
            (args.element.querySelector('.e-mode-switch-btn') as HTMLElement).title = l10n.getConstant('MoreColors');
        }
    }

    public createShapeColorPickers(args: { id: string }): void {
        if (!args || !args.id) {
            return;
        }
        const id: string = args.id;
        let input: HTMLInputElement = this.parent.createElement('input', { attrs: { 'type': 'color' } }) as HTMLInputElement;
        const tileRenderHandler: (args: PaletteTileEventArgs) => void = (args: PaletteTileEventArgs): void => {
            args.element.tabIndex = -1;
        };
        this.shapeFillColorPicker = new ColorPickerComponent({
            value: '#ffffffff',
            mode: 'Palette',
            presetColors: fillColor,
            showButtons: false,
            enableOpacity: true,
            enableRtl: this.parent.enableRtl,
            locale: this.parent.locale,
            cssClass: 'e-spreadsheet-color-popup e-shape-fill-color-popup',
            beforeTileRender: tileRenderHandler,
            beforeClose: (): void => this.beforeCloseHandler(this.shapeFillColorPicker),
            open: this.openHandler.bind(this),
            beforeModeSwitch: (args: ModeSwitchEventArgs): void => this.beforeModeSwitch(this.shapeFillColorPicker, args),
            change: (args: ColorPickerEventArgs): void => {
                const color: string = this.shapeFillColorPicker.getValue(args.currentValue.rgba);
                this.parent.notify('applyShapeFillColor', { color: color });
                this.parent.notify(refreshShapePaneUI, {});
                this.updateSelectedColor(color, this.shapeFillColorPicker.element, 'ShapeFill');
            },
            created: (): void => {
                const localeText: string = this.parent.serviceLocator.getService<L10n>(locale).getConstant('ShapeFill');
                const primaryBtn: HTMLElement = this.shapeFillColorPicker.element.parentElement.querySelector('.e-split-colorpicker');
                primaryBtn.setAttribute('aria-label', `${localeText} #ffffff`);
                (primaryBtn.firstElementChild as HTMLElement).style.borderBottomColor = '#ffffff';
                this.updateSelectedColor('#ffffff', this.shapeFillColorPicker.element, 'ShapeFill', true);
            }
        });
        this.shapeFillColorPicker.createElement = this.parent.createElement;
        this.parent.element.appendChild(input);
        this.shapeFillColorPicker.appendTo(input);
        input.parentElement.id = `${id}_shape_fill_color_picker`;
        addClass([input.nextElementSibling.getElementsByClassName('e-selected-color')[0]], ['e-icons', 'e-shape-fill-color']);
        input = this.parent.createElement('input', { attrs: { 'type': 'color' } }) as HTMLInputElement;
        this.shapeOutlineColorPicker = new ColorPickerComponent({
            value: '#000000ff',
            mode: 'Palette',
            presetColors: fillColor,
            showButtons: false,
            enableOpacity: true,
            enableRtl: this.parent.enableRtl,
            locale: this.parent.locale,
            cssClass: 'e-spreadsheet-color-popup e-shape-outline-color-popup',
            beforeTileRender: tileRenderHandler,
            beforeClose: (): void => this.beforeCloseHandler(this.shapeOutlineColorPicker),
            open: this.openHandler.bind(this),
            beforeModeSwitch: (args: ModeSwitchEventArgs): void => this.beforeModeSwitch(this.shapeOutlineColorPicker, args),
            change: (args: ColorPickerEventArgs): void => {
                const color: string = this.shapeOutlineColorPicker.getValue(args.currentValue.rgba);
                this.parent.notify('applyShapeOutlineStyle', { color: color });
                this.parent.notify(refreshShapePaneUI, {});
                this.updateSelectedColor(color, this.shapeOutlineColorPicker.element, 'ShapeOutline');
            },
            created: (): void => {
                const localeText: string = this.parent.serviceLocator.getService<L10n>(locale).getConstant('ShapeOutline');
                const primaryBtn: HTMLElement = this.shapeOutlineColorPicker.element.parentElement.querySelector('.e-split-colorpicker');
                primaryBtn.setAttribute('aria-label', `${localeText} #000000`);
                (primaryBtn.firstElementChild as HTMLElement).style.borderBottomColor = '#000000';
                this.updateSelectedColor('#000000', this.shapeOutlineColorPicker.element, 'ShapeOutline', true);
            }
        });
        this.shapeOutlineColorPicker.createElement = this.parent.createElement;
        this.parent.element.appendChild(input);
        this.shapeOutlineColorPicker.appendTo(input);
        input.parentElement.id = `${id}_shape_outline_color_picker`;
        addClass([input.nextElementSibling.getElementsByClassName('e-selected-color')[0]], ['e-icons', 'e-shape-outline-color']);
    }

    private destroyShapeColorPickers(): void {
        if (this.shapeFillColorPicker) {
            this.shapeFillColorPicker.destroy();
            this.shapeFillColorPicker = null;
        }
        if (this.shapeOutlineColorPicker) {
            this.shapeOutlineColorPicker.destroy();
            this.shapeOutlineColorPicker = null;
        }
    }

    private destroy(): void {
        if (this.parent) {
            this.removeEventListener();
            if (this.fontColorPicker) { this.fontColorPicker.destroy(); } this.fontColorPicker = null;
            if (this.filColorPicker) { this.filColorPicker.destroy(); } this.filColorPicker = null;
            if (this.shapeFillColorPicker) { this.shapeFillColorPicker.destroy(); } this.shapeFillColorPicker = null;
            if (this.shapeOutlineColorPicker) { this.shapeOutlineColorPicker.destroy(); } this.shapeOutlineColorPicker = null;
            this.parent = null;
        }
    }

    private addEventListener(): void {
        this.parent.on(beforeRibbonCreate, this.render, this);
        this.parent.on('destroyRibbonComponents', this.destroy, this);
        this.parent.on(spreadsheetDestroyed, this.destroy, this);
        this.parent.on('createShapeColorPickers', this.createShapeColorPickers, this);
        this.parent.on('destroyShapeColorPickers', this.destroyShapeColorPickers, this);
    }
    private removeEventListener(): void {
        if (!this.parent.isDestroyed) {
            this.parent.off(beforeRibbonCreate, this.render);
            this.parent.off('destroyRibbonComponents', this.destroy);
            this.parent.off(spreadsheetDestroyed, this.destroy);
            this.parent.off('createShapeColorPickers');
            this.parent.off('destroyShapeColorPickers', this.destroyShapeColorPickers);
        }
    }
}
