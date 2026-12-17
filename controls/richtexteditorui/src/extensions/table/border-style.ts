import { DropDownButton, MenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { CLS_DROPDOWN_POPUP, CLS_EDITOR_ELEMENTS } from '../../base/classes';

/** The border styles offered by the Table Properties and Cell Properties dialogs. */
const BORDER_STYLES: string[] = ['none', 'solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset', 'hidden'];

/**
 * Options for {@link createBorderStyleButton}.
 *
 * @hidden
 */
export interface BorderStyleButtonOptions {
    /** The style shown on open; `null` or an unknown value shows the placeholder. */
    value: string | null;
    /** The text shown while no style is selected. */
    placeholder: string;
    /** Looks up the display text of a style. */
    textOf: (style: string) => string;
    /** Raised when the user picks a style. */
    change?: (style: string) => void;
}

/**
 * A DropDownButton that picks a border style. It is built like the toolbar dropdowns,
 * so keyboard handling, popup and theme styling come from the same component.
 *
 * @hidden
 */
export class BorderStyleButton {
    /** The underlying DropDownButton. */
    public button: DropDownButton;
    private current: string | null;
    private readonly options: BorderStyleButtonOptions;

    constructor(parent: RichTextEditorUI, element: HTMLElement, options: BorderStyleButtonOptions) {
        this.options = options;
        this.current = BORDER_STYLES.indexOf(options.value) !== -1 ? options.value : null;
        this.button = new DropDownButton({
            items: BORDER_STYLES.map((style: string): { text: string } => ({ text: options.textOf(style) })),
            content: this.content(),
            enableRtl: parent.enableRtl,
            cssClass: CLS_DROPDOWN_POPUP + ' ' + CLS_EDITOR_ELEMENTS + ' e-rte-ui-border-style-dropdown ' + parent.getCssClass(),
            beforeItemRender: (args: MenuEventArgs): void => {
                if (this.current && args.item.text === options.textOf(this.current)) {
                    args.element.classList.add('e-active');
                }
            },
            select: (args: MenuEventArgs): void => {
                const picked: string = BORDER_STYLES.filter((style: string): boolean => options.textOf(style) === args.item.text)[0];
                this.setValue(picked);
                if (options.change) {
                    options.change(picked);
                }
            }
        });
        this.button.appendTo(element);
    }

    /**
     * The selected style, or `null` while the placeholder is shown.
     *
     * @returns {string | null} The selected style.
     * @hidden
     */
    public get value(): string | null {
        return this.current;
    }

    /**
     * Selects a style and updates the button text.
     *
     * @param {string} style - The style to show.
     * @returns {void}
     * @hidden
     */
    public setValue(style: string): void {
        this.current = style;
        this.button.content = this.content();
        this.button.dataBind();
    }

    /**
     * Destroys the button.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        if (this.button && !this.button.isDestroyed) {
            this.button.destroy();
        }
    }

    private content(): string {
        const text: string = this.current ? this.options.textOf(this.current) : this.options.placeholder;
        return '<span class="e-rte-ui-dropdown-btn-text-wrapper"><span class="e-rte-ui-dropdown-btn-text">' + text + '</span></span>';
    }
}
