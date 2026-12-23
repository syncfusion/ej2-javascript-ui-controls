/* eslint-disable @typescript-eslint/no-explicit-any */

import { createElement, L10n } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { FormSchema, splitSchema, UnifiedSchema } from '@syncfusion/ej2-form-renderer';
import { isDefaultFormSchema } from '../../context/default-form-schema';
import { validateSplitSchemas, ValidationResult } from '../../import/schema-import-utils';

/**
 * @private
 */
export interface JsonViewerOwners {
    buttons?: any[];
    docListeners?: Array<{ target: EventTarget; event: string; handler: EventListener; opts?: AddEventListenerOptions | boolean; }>;
}

/**
 * @private
 */
export interface JsonViewerOptions {
    formSchema: FormSchema;
    l10n?: L10n;
    force?: boolean;
    copySchema?: () => void;
    applySchema?: (jsonText: string) => void;
    resetSchema?: () => void;
}

// eslint-disable-next-line valid-jsdoc
/**
 * @private
 */
export class JsonViewer {
    private host: HTMLElement;
    private l10n: L10n | undefined;
    private options: JsonViewerOptions;
    private owners: JsonViewerOwners | null;
    private buttonInstance: Button | null;
    private buttonHost: HTMLElement | null;
    private textAreaHost: HTMLElement | null;
    private editorContainer: HTMLElement | null;
    private hasEditorChanges: boolean;
    private container: HTMLElement | null;
    private lastSchemaJson: string | null;
    private docListeners: Array<{ target: EventTarget; event: string; handler: EventListener; opts?: AddEventListenerOptions | boolean; }>;

    // eslint-disable-next-line jsdoc/require-param, valid-jsdoc
    /**
     * @private
     */
    constructor(host: HTMLElement, options: JsonViewerOptions, owners?: JsonViewerOwners) {
        this.host = host;
        this.options = options;
        this.l10n = options && options.l10n ? options.l10n : undefined;
        this.owners = owners || null;
        this.container = null;
        this.buttonInstance = null;
        this.buttonHost = null;
        this.textAreaHost = null;
        this.editorContainer = null;
        this.hasEditorChanges = false;
        this.lastSchemaJson = null;
        this.docListeners = [];
        this.render(options);
    }

    // eslint-disable-next-line jsdoc/require-param, valid-jsdoc
    /**
     * @private
     */
    public render(options: JsonViewerOptions): void {
        this.options = options;
        this.l10n = options && options.l10n ? options.l10n : this.l10n;
        const safe: FormSchema | null = options && options.formSchema ? options.formSchema : null;
        const isEmpty: boolean = isDefaultFormSchema(safe);
        const splitData: UnifiedSchema | null = safe ? splitSchema(safe as any) : null;
        const jsonText: string = isEmpty || !splitData
            ? '{}'
            : JSON.stringify(splitData, null, 2);

        const schemaChanged: boolean = this.lastSchemaJson !== jsonText;
        if (this.hasEditorChanges && !options.force) {
            return;
        }
        if (!this.container || options.force || schemaChanged) {
            this.buildInnerDom(jsonText, isEmpty);
            this.lastSchemaJson = jsonText;
            return;
        }
        this.lastSchemaJson = jsonText;
    }

    // eslint-disable-next-line jsdoc/require-param, valid-jsdoc
    /**
     * @private
     */
    public refresh(schema: FormSchema): void {
        this.render({
            formSchema: schema,
            l10n: this.l10n,
            copySchema: this.options.copySchema,
            applySchema: this.options.applySchema
        });
    }

    // eslint-disable-next-line valid-jsdoc
    /**
     * @private
     */
    public destroy(): void {
        if (this.buttonInstance) {
            try {
                this.buttonInstance.destroy();
            } catch (e) {
                /* ignore */
            }
            if (this.owners && this.owners.buttons) {
                const idx: number = this.owners.buttons.indexOf(this.buttonInstance);
                if (idx >= 0) {
                    this.owners.buttons.splice(idx, 1);
                }
            }
            this.buttonInstance = null;
        }
        for (let i: number = this.docListeners.length - 1; i >= 0; i--) {
            const entry: { target: EventTarget; event: string; handler: EventListener; opts?: AddEventListenerOptions | boolean; } =
            this.docListeners[i as number];
            try {
                if (entry.opts !== undefined) {
                    entry.target.removeEventListener(entry.event, entry.handler, entry.opts);
                } else {
                    entry.target.removeEventListener(entry.event, entry.handler);
                }
            } catch (e) {
                /* ignore */
            }
        }
        this.docListeners = [];
        this.buttonHost = null;
        this.textAreaHost = null;
        this.editorContainer = null;
        const toRemove: HTMLElement | null = this.container;
        this.container = null;
        this.lastSchemaJson = null;
        if (this.host && this.host.firstChild) {
            if (toRemove && toRemove.parentNode === this.host) {
                this.host.removeChild(toRemove);
            } else {
                // Fallback: walk for any leftover
                // split-view-container under host.
                const leftovers: NodeListOf<Element> = this.host.querySelectorAll('.split-view-container');
                for (let i: number = leftovers.length - 1; i >= 0; i--) {
                    const node: Node = leftovers[i as number];
                    if (node.parentNode) {
                        node.parentNode.removeChild(node);
                    }
                }
            }
        }
    }

    private handleCopyClick = (): void => {
        if (this.options.copySchema) {
            this.options.copySchema();
        }
    };

    private handleSchemaEdit(value: string): void {
        const trimmedValue: string = value.trim();
        if (!trimmedValue || trimmedValue === 'null' || /^\{\s*\}$/.test(trimmedValue)) {
            this.hasEditorChanges = false;
            if (this.options.resetSchema) {
                this.options.resetSchema();
            }
            return;
        }
        this.hasEditorChanges = true;
        const result: ValidationResult = validateSplitSchemas(value);
        if (result.valid && this.options.applySchema) {
            this.options.applySchema(value);
        }
    }

    private buildInnerDom(jsonText: string, isEmpty: boolean): void {
        if (this.buttonInstance) {
            try {
                this.buttonInstance.destroy();
            } catch (e) {
                /* ignore */
            }
            this.buttonInstance = null;
        }
        this.buttonHost = null;
        this.textAreaHost = null;
        this.editorContainer = null;
        this.hasEditorChanges = false;
        this.container = null;
        if (this.host) {
            const leftovers: NodeListOf<Element> = this.host.querySelectorAll('.split-view-container');
            for (let i: number = leftovers.length - 1; i >= 0; i--) {
                const node: Node = leftovers[i as number];
                if (node.parentNode) {
                    node.parentNode.removeChild(node);
                }
            }
        }
        const container: HTMLElement = createElement('div', {
            className: 'split-view-container'
        });
        const panels: HTMLElement = createElement('div', {
            className: 'split-panels'
        });
        const panel: HTMLElement = createElement('div', {
            className: 'split-panel full-width',
            attrs: { 'aria-labelledby': 'combined-schema-heading' }
        });
        const header: HTMLElement = createElement('div', {
            className: 'json-header'
        });
        const title: HTMLElement = createElement('span', {
            className: 'json-title'
        });
        const titleText: string = this.l10n
            ? (this.l10n.getConstant('combinedSchema') || 'Schema')
            : 'Schema';
        title.textContent = titleText;
        header.appendChild(title);
        if (!isEmpty) {
            const copyText: string = this.l10n
                ? (this.l10n.getConstant('copy') || 'Copy')
                : 'Copy';
            const copyAria: string = copyText;
            const copyHost: HTMLElement = createElement('button', {
                attrs: {
                    'type': 'button',
                    'aria-label': copyAria
                }
            });
            copyHost.textContent = copyText;
            header.appendChild(copyHost);
            this.buttonHost = copyHost;

            const buttonOptions: any = {
                iconCss: 'e-icons e-copy',
                content: copyText
            };
            const button: Button = new Button(buttonOptions);
            button.appendTo(copyHost);
            button.element.onclick = this.handleCopyClick.bind(this);
            this.buttonInstance = button;
            if (this.owners && this.owners.buttons) {
                this.owners.buttons.push(button);
            }
        }

        panel.appendChild(header);

        const editor: HTMLTextAreaElement = document.createElement('textarea');
        editor.className = 'json-content json-editor';
        editor.setAttribute('aria-label', 'Schema editor');
        editor.setAttribute('spellcheck', 'false');
        editor.value = jsonText;
        editor.addEventListener('input', () => this.handleSchemaEdit(editor.value));
        const editorContainer: HTMLElement = createElement('div', {
            className: 'json-editor-container'
        });
        editorContainer.appendChild(editor);
        panel.appendChild(editorContainer);

        panels.appendChild(panel);
        container.appendChild(panels);
        this.host.appendChild(container);

        this.container = container;
        this.textAreaHost = editor;
        this.editorContainer = editorContainer;
    }
}

export default JsonViewer;
