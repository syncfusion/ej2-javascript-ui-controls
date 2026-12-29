import { createElement, L10n } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';

/** @private */
export interface CanvasOptionsEditorOptions {
    host: HTMLElement;
    options: string[];
    l10n: L10n;
    enableRtl?: boolean;
    onChange: (options: string[]) => void;
}

/** @private */
export class CanvasOptionsEditor {
    private static readonly visibleOptionCount: number = 8;
    private host: HTMLElement;
    private options: string[];
    private l10n: L10n;
    private enableRtl: boolean;
    private onChange: (options: string[]) => void;
    private buttons: Button[];
    private destroyed: boolean;
    private hasPendingChanges: boolean;
    private expanded: boolean;

    constructor(options: CanvasOptionsEditorOptions) {
        this.host = options.host;
        this.options = options.options.slice();
        this.l10n = options.l10n;
        this.enableRtl = !!options.enableRtl;
        this.onChange = options.onChange;
        this.buttons = [];
        this.destroyed = false;
        this.hasPendingChanges = false;
        this.expanded = false;
        this.render();
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public setOptions(options: string[]): void {
        if (this.destroyed) {
            return;
        }
        this.options = options.slice();
        this.render();
    }

    // eslint-disable-next-line valid-jsdoc
    /** @private */
    public destroy(): void {
        if (this.destroyed) {
            return;
        }
        this.destroyed = true;
        this.destroyButtons();
        this.host.innerHTML = '';
    }

    private render(): void {
        this.destroyButtons();
        this.host.innerHTML = '';
        this.host.className = 'canvas-options-editor';
        this.host.setAttribute('dir', this.enableRtl ? 'rtl' : 'ltr');

        const optionList: HTMLElement = createElement('div', {
            className: 'canvas-option-list'
        });

        for (let index: number = 0; index < this.options.length; index++) {
            const row: HTMLElement = createElement('div', {
                className: 'canvas-option-row'
            });

            const label: HTMLElement = createElement('span', {
                className: 'canvas-option-label',
                attrs: {
                    contenteditable: 'plaintext-only',
                    role: 'textbox',
                    'aria-label': (this.l10n.getConstant('option') || 'Option') + ' ' + (index + 1),
                    spellcheck: 'false'
                }
            });
            label.textContent = this.options[index as number];
            label.onfocus = (): void => {
                label.classList.add('is-editing');
            };
            label.onblur = (event: FocusEvent): void => {
                label.classList.remove('is-editing');
                const updatedLabel: string = (label.textContent || '').replace(/\u00a0/g, ' ').trim();
                if (updatedLabel !== this.options[index as number]) {
                    this.options[index as number] = updatedLabel;
                    this.hasPendingChanges = true;
                }
                const nextTarget: HTMLElement | null = event.relatedTarget as HTMLElement | null;
                if (this.hasPendingChanges && !(nextTarget && this.host.contains(nextTarget))) {
                    window.setTimeout((): void => {
                        if (!this.destroyed && this.hasPendingChanges) {
                            this.hasPendingChanges = false;
                            this.onChange(this.options.slice());
                        }
                    });
                }
            };
            label.onkeydown = (event: KeyboardEvent): void => {
                event.stopPropagation();
                if (event.key === 'Enter') {
                    event.preventDefault();
                    label.blur();
                } else if (event.key === 'Escape') {
                    event.preventDefault();
                    label.textContent = this.options[index as number];
                    label.blur();
                }
            };
            const removeLabel: string = 'Remove';
            this.appendIconButton(
                row,
                'e-minus',
                removeLabel,
                'canvas-option-button canvas-option-remove-button e-warning e-outline',
                (): void => {
                    const updated: string[] = this.options.slice();
                    updated.splice(index, 1);
                    this.onChange(updated);
                }
            );
            row.appendChild(label);
            optionList.appendChild(row);
        }

        this.host.appendChild(optionList);
        const addLabel: string = 'Add';
        const addRow: HTMLElement = createElement('div', {
            className: 'canvas-option-add-row'
        });
        this.host.appendChild(addRow);
        this.appendIconButton(
            addRow,
            'e-plus',
            addLabel,
            'canvas-option-button canvas-option-add-button e-success e-outline',
            (): void => {
                const updated: string[] = this.options.slice();
                let nextIndex: number = updated.length + 1;
                let newOption: string = 'Option ' + nextIndex;
                while (updated.indexOf(newOption) !== -1) {
                    nextIndex++;
                    newOption = 'Option ' + nextIndex;
                }
                updated.push(newOption);
                this.onChange(updated);
            }
        );

        const hasMoreOptions: boolean = this.options.length > CanvasOptionsEditor.visibleOptionCount;
        this.expanded = hasMoreOptions && this.expanded;
        if (hasMoreOptions) {
            optionList.classList.toggle('is-expanded', this.expanded);
            const showMoreLabel: string = this.l10n.getConstant('showMore') || 'Show more';
            const showLessLabel: string = this.l10n.getConstant('showLess') || 'Show less';
            let toggleButton: Button;
            // eslint-disable-next-line prefer-const
            toggleButton = this.appendTextButton(
                addRow,
                this.expanded ? showLessLabel : showMoreLabel,
                'canvas-option-toggle e-flat',
                (): void => {
                    this.expanded = !this.expanded;
                    optionList.classList.toggle('is-expanded', this.expanded);
                    toggleButton.content = this.expanded ? showLessLabel : showMoreLabel;
                    toggleButton.dataBind();
                    toggleButton.element.setAttribute('aria-expanded', String(this.expanded));
                }
            );
            toggleButton.element.setAttribute('aria-expanded', String(this.expanded));
        }
    }

    private appendIconButton(
        parent: HTMLElement,
        icon: string,
        label: string,
        buttonClass: string,
        onClick: () => void
    ): void {
        const element: HTMLButtonElement = createElement('button', {
            attrs: {
                type: 'button',
                title: label,
                'aria-label': label
            }
        }) as HTMLButtonElement;
        parent.appendChild(element);
        const button: Button = new Button({
            enableRtl: this.enableRtl,
            cssClass: 'e-small e-flat e-icon-btn ' + buttonClass,
            iconCss: 'e-icons ' + icon
        });
        button.appendTo(element);
        button.element.onclick = onClick;
        this.buttons.push(button);
    }

    private appendTextButton(
        parent: HTMLElement,
        label: string,
        buttonClass: string,
        onClick: () => void
    ): Button {
        const element: HTMLButtonElement = createElement('button', {
            attrs: {
                type: 'button',
                'aria-expanded': 'false'
            }
        }) as HTMLButtonElement;
        parent.appendChild(element);
        const button: Button = new Button({
            enableRtl: this.enableRtl,
            content: label,
            cssClass: 'e-small e-flat ' + buttonClass
        });
        button.appendTo(element);
        button.element.onclick = onClick;
        this.buttons.push(button);
        return button;
    }

    private destroyButtons(): void {
        for (let i: number = 0; i < this.buttons.length; i++) {
            this.buttons[i as number].element.onclick = null;
            this.buttons[i as number].destroy();
        }
        this.buttons = [];
    }
}
