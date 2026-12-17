import { createElement, L10n } from '@syncfusion/ej2-base';
import { TextArea } from '@syncfusion/ej2-inputs';
import { ButtonPropsModel, Dialog } from '@syncfusion/ej2-popups';
import { FormSchema } from '@syncfusion/ej2-form-renderer';
import { defaultFormSchema } from '../../context/default-form-schema';
import { importSplitSchemas } from '../../import/schema-import-utils';

/** @private */
export interface ImportSchemaDialogOptions {
    element: HTMLElement;
    enableRtl?: boolean;
    enableFileUpload?: boolean;
    l10n?: L10n;
    onImport: (schema: FormSchema) => void;
}

/** @private */
export class ImportSchemaDialog {
    private element: HTMLElement;
    private enableRtl: boolean;
    private enableFileUpload: boolean;
    private l10n: L10n | undefined;
    private onImport: (schema: FormSchema) => void;
    private dialog: Dialog | null;
    private textArea: TextArea | null;
    private fileInput: HTMLInputElement | null;
    private fileReader: FileReader | null;
    private dialogHost: HTMLElement | null;
    private errorElement: HTMLElement | null;
    private destroyed: boolean;

    constructor(options: ImportSchemaDialogOptions) {
        this.element = options.element;
        this.enableRtl = !!options.enableRtl;
        this.enableFileUpload = !!options.enableFileUpload;
        this.l10n = options.l10n;
        this.onImport = options.onImport;
        this.dialog = null;
        this.textArea = null;
        this.fileInput = null;
        this.fileReader = null;
        this.dialogHost = null;
        this.errorElement = null;
        this.destroyed = false;
    }

    public open(): void {
        if (this.destroyed) { return; }
        if (!this.dialog) {
            this.createDialog();
        }
        if (this.textArea) {
            this.textArea.value = '';
        }
        if (this.fileInput) {
            this.fileInput.value = '';
        }
        this.clearError();
        if (this.dialog) {
            this.dialog.show();
        }
    }

    public close(): void {
        if (this.dialog) {
            this.dialog.hide();
        }
    }

    public destroy(): void {
        if (this.destroyed) { return; }
        this.destroyed = true;
        if (this.textArea) {
            this.textArea.destroy();
            this.textArea = null;
        }
        if (this.fileReader) {
            const fileReader: FileReader = this.fileReader;
            this.fileReader = null;
            if (fileReader.readyState === FileReader.LOADING) {
                fileReader.abort();
            }
        }
        if (this.fileInput) {
            this.fileInput.onchange = null;
            this.fileInput = null;
        }
        if (this.dialog) {
            this.dialog.destroy();
            this.dialog = null;
        }
        if (this.dialogHost && this.dialogHost.parentElement) {
            this.dialogHost.parentElement.removeChild(this.dialogHost);
        }
        this.dialogHost = null;
        this.errorElement = null;
    }

    private createDialog(): void {
        const content: HTMLElement = createElement('div', {
            className: 'import-schema-dialog-content'
        });

        if (this.enableFileUpload) {
            this.fileInput = createElement('input', {
                attrs: {
                    'type': 'file',
                    'accept': '.json,application/json'
                }
            }) as HTMLInputElement;
            this.fileInput.hidden = true;
            this.fileInput.onchange = () => this.handleFileSelection();
            content.appendChild(this.fileInput);
        }

        const textAreaHost: HTMLElement = createElement('div', {
            className: 'import-schema-textarea-host'
        });

        const textAreaElement: HTMLTextAreaElement = createElement('textarea') as HTMLTextAreaElement;
        textAreaHost.appendChild(textAreaElement);
        content.appendChild(textAreaHost);

        this.errorElement = createElement('div', {
            className: 'import-schema-error',
            attrs: { 'role': 'alert', 'aria-live': 'assertive' }
        });
        content.appendChild(this.errorElement);

        this.textArea = new TextArea({
            enableRtl: this.enableRtl,
            placeholder: this.getLocaleText('importJsonSchemaPlaceholder', 'Paste or enter a JSON schema'),
            resizeMode: 'None',
            cssClass: 'import-schema-textarea',
            htmlAttributes: {
                'aria-label': this.getLocaleText('importJsonSchemaTextAreaAria', 'JSON schema')
            },
            input: () => this.clearError()
        });
        this.textArea.appendTo(textAreaElement);

        this.dialogHost = createElement('div', {
            className: 'import-schema-dialog-host'
        });
        document.body.appendChild(this.dialogHost);

        const dialogButtons: ButtonPropsModel[] = [];
        if (this.enableFileUpload) {
            dialogButtons.push({
                click: () => {
                    if (this.fileInput) {
                        this.fileInput.click();
                    }
                },
                buttonModel: {
                    content: this.getLocaleText('uploadJson', 'Upload JSON'),
                    cssClass: 'e-outline import-schema-upload-button',
                    iconCss: 'e-icons e-upload-1',
                    iconPosition: 'Left'
                }
            });
        }
        dialogButtons.push(
            {
                click: () => this.close(),
                buttonModel: {
                    content: this.getLocaleText('cancel', 'Cancel'),
                    cssClass: 'e-flat'
                }
            },
            {
                click: () => this.handleImport(),
                buttonModel: {
                    content: this.getLocaleText('import', 'Import'),
                    isPrimary: true,
                    cssClass: 'e-primary'
                }
            }
        );

        this.dialog = new Dialog({
            header: this.getLocaleText('importJsonSchema', 'Import JSON Schema'),
            showCloseIcon: true,
            closeOnEscape: true,
            enableRtl: this.enableRtl,
            isModal: true,
            width: '640px',
            height: '65vh',
            target: this.element,
            content: content,
            buttons: dialogButtons,
            close: () => this.clearError()
        });
        this.dialog.appendTo(this.dialogHost);
        const uploadButton: HTMLElement | null = this.dialog.element.querySelector('.import-schema-upload-button');
        if (uploadButton) {
            uploadButton.style.cssFloat = 'left';
        }
    }

    private handleImport(): void {
        const text: string = this.textArea ? String(this.textArea.value || '').trim() : '';
        const invalidMessage: string = this.getLocaleText('importJsonSchemaInvalid', 'Invalid JSON');
        if (!text) {
            this.showError(invalidMessage);
            return;
        }

        let mergedSchema: FormSchema;
        try {
            const parsed: unknown = JSON.parse(text);
            if (parsed === null || Array.isArray(parsed)) {
                this.showError(invalidMessage);
                return;
            }
            mergedSchema = importSplitSchemas(text, defaultFormSchema());
        } catch (error) {
            this.showError(invalidMessage);
            return;
        }

        this.onImport(mergedSchema);
        this.close();
    }

    private handleFileSelection(): void {
        const file: File | null = this.fileInput && this.fileInput.files && this.fileInput.files.length
            ? this.fileInput.files[0]
            : null;
        if (!file) {
            return;
        }
        if (this.fileInput) {
            this.fileInput.value = '';
        }
        if (this.fileReader) {
            const previousReader: FileReader = this.fileReader;
            this.fileReader = null;
            if (previousReader.readyState === FileReader.LOADING) {
                previousReader.abort();
            }
        }

        const reader: FileReader = new FileReader();
        this.fileReader = reader;
        reader.onload = () => {
            if (this.fileReader !== reader) {
                return;
            }
            this.fileReader = null;
            if (typeof reader.result !== 'string') {
                this.showFileReadError();
                return;
            }
            if (this.textArea) {
                this.textArea.value = reader.result;
            }
            this.clearError();
        };
        reader.onerror = () => {
            if (this.fileReader === reader) {
                this.fileReader = null;
                this.showFileReadError();
            }
        };
        try {
            reader.readAsText(file);
        } catch {
            this.fileReader = null;
            this.showFileReadError();
        }
    }

    private showFileReadError(): void {
        this.showError(this.getLocaleText(
            'importJsonSchemaFileReadError',
            'Unable to read the selected file. Please try another file.'
        ));
    }

    private showError(message: string): void {
        if (this.errorElement) {
            this.errorElement.textContent = message;
            const textAreaElement: HTMLTextAreaElement | null = this.textArea
                ? this.textArea.element
                : null;
            if (textAreaElement) {
                textAreaElement.setAttribute('aria-invalid', 'true');
                if (textAreaElement.parentElement) {
                    textAreaElement.parentElement.classList.add('e-error');
                }
            }
        }
    }

    private clearError(): void {
        if (this.errorElement) {
            this.errorElement.textContent = '';
            const textAreaElement: HTMLTextAreaElement | null = this.textArea
                ? this.textArea.element
                : null;
            if (textAreaElement) {
                textAreaElement.removeAttribute('aria-invalid');
                if (textAreaElement.parentElement) {
                    textAreaElement.parentElement.classList.remove('e-error');
                }
            }
        }
    }

    private getLocaleText(key: string, fallback: string): string {
        return this.l10n ? (this.l10n.getConstant(key) || fallback) : fallback;
    }
}
