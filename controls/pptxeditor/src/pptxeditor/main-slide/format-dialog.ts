/**
 * Font and Paragraph dialogs opened from the slide context menu.
 *
 * @module @syncfusion/ej2-pptxeditor/main-slide/format-dialog
 *
 * Both dialogs only expose what the Home tab already offers (the same font list, size steps, colours, alignment and
 * list level commands) and apply it through the same host calls, as one step per choice when OK is pressed.
 */

import { createElement } from '@syncfusion/ej2-base';
import { Dialog } from '@syncfusion/ej2-popups';
import { Button } from '@syncfusion/ej2-buttons';
import { ComboBox, ChangeEventArgs } from '@syncfusion/ej2-dropdowns';
import { ColorPicker } from '@syncfusion/ej2-inputs';
import { localize } from '../localization/localization';
import { ColorProp, FormatProps, ParagraphProps } from '../editing/commands/format-commands';
import { FormatState } from '../editing/formatting/format-state';
import { DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE, HOME_FONT_FAMILIES, HOME_FONT_SIZES } from '../ribbon/home-tab';
import { fontColorPickerSettings, nextFontSize } from '../ribbon/format-groups';

/** Host contract for the Font and Paragraph dialogs. @private */
export interface FormatDialogHost {
    /** Editor root; the dialog is rendered inside it. */
    readonly element: HTMLElement;
    /** Current EJ2 locale used for dialog text. */
    readonly locale?: string;
    /** Whether the shell is rendered right-to-left. */
    readonly enableRtl?: boolean;
    /** Formatting of the selection. */
    getFormatState(): FormatState | undefined;
    /** Applies character formatting. */
    applyFont(props: FormatProps): void;
    /** Applies paragraph formatting. */
    applyParagraphFormat(props: ParagraphProps): Promise<boolean>;
}

/** Which dialog a {@link FormatDialog} shows. @private */
export type FormatDialogKind = 'font' | 'paragraph';

/** Highest list level a paragraph can be indented to from the dialog. */
const MAX_INDENT_LEVEL: number = 8;

const ALIGNMENTS: Array<[string, string, string]> = [
    ['l', 'AlignLeftTooltip', 'e-icons e-align-left'], ['ctr', 'AlignCenterTooltip', 'e-icons e-align-center'],
    ['r', 'AlignRightTooltip', 'e-icons e-align-right']
];

/**
 * Modal Font or Paragraph dialog controller.
 *
 * @private
 */
export class FormatDialog {
    private readonly host: FormatDialogHost;
    private readonly kind: FormatDialogKind;
    private dialog: Dialog | null = null;
    private hostEl: HTMLElement | null = null;
    private widgets: Array<{ destroy(): void; isDestroyed?: boolean }> = [];
    private family: ComboBox | null = null;
    private size: ComboBox | null = null;
    private color: ColorPicker | null = null;
    private pendingFont: FormatProps = {};
    private syncingSize: boolean = false;
    private pendingAlign: string | undefined;
    private pendingLevel: number = 0;
    private startLevel: number = 0;
    private levelLabel: HTMLElement | null = null;
    private alignButtons: Array<[string, HTMLElement]> = [];

    /**
     * @param {FormatDialogHost} host - Editor host
     * @param {FormatDialogKind} kind - Dialog to show
     */
    public constructor(host: FormatDialogHost, kind: FormatDialogKind) {
        this.host = host;
        this.kind = kind;
    }

    /**
     * Opens the dialog (replacing any open instance).
     *
     * @returns {void}
     */
    public open(): void {
        this.destroy();
        const locale: string | undefined = this.host.locale;
        const hostEl: HTMLElement = createElement('div', { className: 'ej2-pptx-format-dialog-host' });
        this.host.element.appendChild(hostEl);
        this.hostEl = hostEl;
        this.pendingFont = {};
        this.pendingAlign = undefined;
        const state: FormatState | undefined = this.host.getFormatState();
        const level: number = state && typeof state.indentLevel === 'number' ? state.indentLevel : 0;
        this.startLevel = level;
        this.pendingLevel = level;
        const dialog: Dialog = new Dialog({
            header: localize(locale, this.kind === 'font' ? 'FontGroup' : 'ParagraphGroup'),
            content: this.kind === 'font' ? this.buildFontContent(state) : this.buildParagraphContent(state),
            isModal: true,
            showCloseIcon: true,
            closeOnEscape: true,
            width: '400px',
            enableRtl: !!this.host.enableRtl,
            cssClass: 'ej2-pptx-format-dialog ej2-pptx-format-dialog--' + this.kind,
            target: this.host.element,
            buttons: [
                {
                    click: (): void => { this.destroy(); },
                    buttonModel: { content: localize(locale, 'Cancel') }
                },
                {
                    click: (): void => { void this.commit(); },
                    buttonModel: { content: localize(locale, 'Ok'), isPrimary: true }
                }
            ],
            close: (): void => { this.destroy(); }
        });
        dialog.appendTo(hostEl);
        this.dialog = dialog;
        dialog.show();
    }

    /**
     * Whether the dialog is currently open.
     *
     * @returns {boolean} True when open
     */
    public isOpen(): boolean {
        return this.dialog !== null;
    }

    /**
     * Applies the choices made and closes the dialog.
     *
     * @returns {Promise.<void>} Resolves when applied
     */
    public async commit(): Promise<void> {
        const font: FormatProps = this.pendingFont;
        const align: string | undefined = this.pendingAlign;
        const steps: number = this.pendingLevel - this.startLevel;
        this.destroy();
        if (Object.keys(font).length > 0) {
            this.host.applyFont(font);
        }
        if (align !== undefined) {
            await this.host.applyParagraphFormat({ align });
        }
        for (let i: number = 0; i < Math.abs(steps); i++) {
            await this.host.applyParagraphFormat({ indent: steps > 0 ? 1 : -1 });
        }
    }

    /**
     * Destroys the dialog and its controls.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.widgets.forEach((widget: { destroy(): void; isDestroyed?: boolean }): void => {
            if (!widget.isDestroyed) {
                widget.destroy();
            }
        });
        this.widgets = [];
        this.family = null;
        this.size = null;
        this.color = null;
        this.levelLabel = null;
        this.alignButtons = [];
        const dialog: Dialog | null = this.dialog;
        this.dialog = null;
        if (dialog) {
            try {
                dialog.hide();
                dialog.destroy();
            } catch {
                // Already closed / torn down.
            }
        }
        if (this.hostEl && this.hostEl.parentElement) {
            this.hostEl.parentElement.removeChild(this.hostEl);
        }
        this.hostEl = null;
    }

    private row(parent: HTMLElement, label: string): HTMLElement {
        const row: HTMLElement = createElement('div', { className: 'ej2-pptx-format-dialog__row' });
        row.style.cssText = 'display:flex;align-items:center;gap:8px;margin:8px 0;';
        const text: HTMLElement = createElement('span', { className: 'ej2-pptx-format-dialog__label', innerHTML: '' });
        text.textContent = label;
        text.style.cssText = 'min-width:96px;';
        row.appendChild(text);
        parent.appendChild(row);
        return row;
    }

    private button(parent: HTMLElement, text: string, label: string, onClick: () => void, toggle: boolean = false): HTMLElement {
        const element: HTMLButtonElement = document.createElement('button');
        element.className = 'ej2-pptx-format-dialog__button';
        element.setAttribute('type', 'button');
        element.setAttribute('aria-label', label);
        element.setAttribute('title', label);
        if (toggle) {
            element.setAttribute('aria-pressed', 'false');
        }
        parent.appendChild(element);
        const widget: Button = new Button({ content: text }, element);
        element.addEventListener('click', onClick);
        this.widgets.push(widget);
        return element;
    }

    private buildCombo(parent: HTMLElement, data: string[], value: string, label: string, width: string,
                       onChange: (value: string) => void): ComboBox {
        const input: HTMLInputElement = createElement('input') as HTMLInputElement;
        parent.appendChild(input);
        const combo: ComboBox = new ComboBox({
            dataSource: data,
            value,
            width,
            allowCustom: true,
            showClearButton: false,
            popupHeight: '220px',
            enableRtl: !!this.host.enableRtl,
            htmlAttributes: { 'aria-label': label },
            change: (args: ChangeEventArgs): void => {
                if (args && args.value !== null && args.value !== undefined && String(args.value).length > 0) {
                    onChange(String(args.value));
                }
            }
        });
        combo.appendTo(input);
        this.widgets.push(combo);
        return combo;
    }

    private setPressed(element: HTMLElement, on: boolean): void {
        element.setAttribute('aria-pressed', on ? 'true' : 'false');
        element.classList.toggle('e-active', on);
    }

    private buildAlignment(parent: HTMLElement, current: string | undefined): void {
        const locale: string | undefined = this.host.locale;
        this.alignButtons = [];
        ALIGNMENTS.forEach((entry: [string, string, string]): void => {
            const label: string = localize(locale, entry[1]);
            const element: HTMLElement = this.button(parent, '', label, (): void => {
                this.pendingAlign = entry[0];
                this.alignButtons.forEach((b: [string, HTMLElement]): void => this.setPressed(b[1], b[0] === entry[0]));
            }, true);
            const icon: HTMLElement = createElement('span', { className: entry[2] });
            icon.setAttribute('aria-hidden', 'true');
            element.insertBefore(icon, element.firstChild);
            this.setPressed(element, current === entry[0]);
            this.alignButtons.push([entry[0], element]);
        });
    }

    private buildFontContent(state: FormatState | undefined): HTMLElement {
        const locale: string | undefined = this.host.locale;
        const root: HTMLElement = createElement('div', { className: 'ej2-pptx-format-dialog__body' });
        const name: string = state && typeof state.fontName === 'string' && state.fontName !== 'mixed' ? state.fontName : DEFAULT_FONT_FAMILY;
        const sizeText: string = state && typeof state.fontSize === 'number' ? String(state.fontSize) : DEFAULT_FONT_SIZE;
        const families: string[] = HOME_FONT_FAMILIES.indexOf(name) >= 0 ? HOME_FONT_FAMILIES : [name].concat(HOME_FONT_FAMILIES);
        const sizes: string[] = HOME_FONT_SIZES.indexOf(sizeText) >= 0 ? HOME_FONT_SIZES : HOME_FONT_SIZES.concat([sizeText]);

        this.family = this.buildCombo(this.row(root, localize(locale, 'FontFamilyLabel')), families, name,
                                      localize(locale, 'FontFamilyLabel'), '220px',
                                      (value: string): void => { this.pendingFont.fontName = value; });

        const sizeRow: HTMLElement = this.row(root, localize(locale, 'FontSizeLabel'));
        const setSize: (value: number) => void = (value: number): void => {
            this.pendingFont.fontSize = value;
            delete this.pendingFont.fontSizeStep;
            if (this.size) {
                const text: string = String(value);
                if (sizes.indexOf(text) < 0) {
                    sizes.push(text);
                    this.size.dataSource = sizes.slice();
                    this.size.dataBind();
                }
                this.size.value = text;
                this.size.dataBind();
            }
        };
        this.size = this.buildCombo(sizeRow, sizes, sizeText, localize(locale, 'FontSizeLabel'), '80px', (value: string): void => {
            const parsed: number = parseFloat(value);
            if (!this.syncingSize && isFinite(parsed) && parsed >= 1 && parsed <= 4000) {
                this.pendingFont.fontSize = parsed;
                delete this.pendingFont.fontSizeStep;
            }
        });
        const current: () => number | undefined = (): number | undefined => {
            const parsed: number = this.size && this.size.value !== null ? parseFloat(String(this.size.value)) : NaN;
            return isFinite(parsed) ? parsed : undefined;
        };
        const step: (direction: number) => void = (direction: number): void => {
            if (this.pendingFont.fontSize !== undefined) {
                setSize(nextFontSize(current(), direction));
                return;
            }
            // Untouched size: each run steps from its own size when applied; the box shows the step from the size shown.
            this.pendingFont.fontSizeStep = (this.pendingFont.fontSizeStep || 0) + direction;
            if (this.size) {
                this.syncingSize = true;
                this.size.value = String(nextFontSize(current(), direction));
                this.size.dataBind();
                this.syncingSize = false;
            }
        };
        this.button(sizeRow, '', localize(locale, 'FontGrowTooltip'), (): void => step(1))
            .insertAdjacentHTML('afterbegin', '<span class="e-icons e-increase-fontsize" aria-hidden="true"></span>');
        this.button(sizeRow, '', localize(locale, 'FontShrinkTooltip'), (): void => step(-1))
            .insertAdjacentHTML('afterbegin', '<span class="e-icons e-decrease-fontsize" aria-hidden="true"></span>');

        const styleRow: HTMLElement = this.row(root, '');
        const toggles: Array<[string, string, boolean, (on: boolean) => void]> = [
            ['B', 'Bold', !!state && state.bold === true, (on: boolean): void => { this.pendingFont.bold = on; }],
            ['I', 'Italic', !!state && state.italic === true, (on: boolean): void => { this.pendingFont.italic = on; }],
            ['U', 'Underline', !!state && state.underline === true, (on: boolean): void => { this.pendingFont.underline = on ? 'sng' : 'none'; }]
        ];
        toggles.forEach((entry: [string, string, boolean, (on: boolean) => void]): void => {
            let on: boolean = entry[2];
            const element: HTMLElement = this.button(styleRow, entry[0], localize(locale, entry[1]), (): void => {
                on = !on;
                this.setPressed(element, on);
                entry[3](on);
            }, true);
            this.setPressed(element, on);
        });

        const colorInput: HTMLInputElement = createElement('input') as HTMLInputElement;
        this.row(root, localize(locale, 'FontColorTooltip')).appendChild(colorInput);
        const picker: ColorPicker = new ColorPicker({
            ...fontColorPickerSettings(locale, (color: ColorProp): void => { this.pendingFont.color = color; }),
            ...(state && typeof state.color === 'string' && /^#[0-9a-f]{6}$/i.test(state.color) ? { value: state.color } : {}),
            cssClass: 'ej2-pptx-format-dialog__color',
            created: (): void => { /* the standard picker button shows the selected colour box, not the ribbon's Font Color icon */ },
            enableRtl: !!this.host.enableRtl
        });
        picker.appendTo(colorInput);
        this.color = picker;
        this.widgets.push(picker);

        return root;
    }

    private buildParagraphContent(state: FormatState | undefined): HTMLElement {
        const locale: string | undefined = this.host.locale;
        const root: HTMLElement = createElement('div', { className: 'ej2-pptx-format-dialog__body' });
        this.buildAlignment(this.row(root, localize(locale, 'ParagraphAlignment')),
                            state && typeof state.align === 'string' && state.align !== 'mixed' ? state.align : undefined);

        const indentRow: HTMLElement = this.row(root, localize(locale, 'ParagraphIndentation'));
        const label: HTMLElement = createElement('span', { className: 'ej2-pptx-format-dialog__level' });
        label.setAttribute('aria-live', 'polite');
        this.levelLabel = label;
        const paint: () => void = (): void => { label.textContent = String(this.pendingLevel); };
        this.button(indentRow, '', localize(locale, 'IndentDecreaseTooltip'), (): void => {
            this.pendingLevel = Math.max(0, this.pendingLevel - 1);
            paint();
        }).insertAdjacentHTML('afterbegin', '<span class="e-icons e-decrease-indent" aria-hidden="true"></span>');
        indentRow.appendChild(label);
        this.button(indentRow, '', localize(locale, 'IndentIncreaseTooltip'), (): void => {
            this.pendingLevel = Math.min(MAX_INDENT_LEVEL, this.pendingLevel + 1);
            paint();
        }).insertAdjacentHTML('afterbegin', '<span class="e-icons e-increase-indent" aria-hidden="true"></span>');
        paint();
        return root;
    }
}
