// CodeBlock UI: language selector and copy button.
import { detach, createElement, EmitType } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { DropDownButton } from '@syncfusion/ej2-splitbuttons';
import { NodeViewConstructor } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import {
    CodeBlockLanguage,
    CodeBlockLanguageChangeEventArgs,
    codeBlockList
} from '../../richtexteditor-ui/model/code-block-settings';
import { CodeBlockCopyCommand } from '../../controller/interface';
import { CodeBlockSettingsModel } from '../../richtexteditor-ui/model/code-block-settings-model';
import * as classes from '../../base/classes';

/**
 * Manages code block headers and cleanup.
 *
 * @hidden
 */
export class CodeBlockModule {

    /** Host editor instance. */
    public parent: RichTextEditorUI;
    /**
     * Current code block settings.
     * Settings are refreshed on updates, and each NodeView
     * manages its own cleanup through a bound destroy callback.
     */
    private settings: CodeBlockSettingsModel;
    /** Plain object snapshot used to skip redundant re-configurations. */
    private settingsHash: string;

    constructor(parent?: RichTextEditorUI) {
        this.parent = parent;
        this.settings = this.resolveSettings();
        this.settingsHash = '';
        this.refreshSettingsHash();
    }

    // Resolves code block settings and applies defaults.
    private resolveSettings(): CodeBlockSettingsModel {
        const provided: CodeBlockSettingsModel | undefined = this.parent.codeBlockSettings;
        const defaultLang: string = (provided && provided.defaultLanguage);
        const hasConfiguredLanguages: boolean = !!(provided
            && Array.isArray(provided.languages)
            && provided.languages.length > 0);
        const languages: CodeBlockLanguage[] = hasConfiguredLanguages
            ? (provided.languages as CodeBlockLanguage[]).slice()
            : codeBlockList.slice();
        return {
            defaultLanguage: defaultLang,
            languages: languages,
            languageChange: provided && provided.languageChange
        };
    }

    // Re-reads settings and updates the local snapshot if they changed.
    public refreshSettings(): void {
        const next: CodeBlockSettingsModel = this.resolveSettings();
        const hash: string = this.computeSettingsHash(next);
        this.settings = next;
        this.settingsHash = hash;
    }

    private refreshSettingsHash(): void {
        this.settingsHash = this.computeSettingsHash(this.settings);
    }

    private computeSettingsHash(model: CodeBlockSettingsModel): string {
        const languages: string = (model.languages)
            .map((l: CodeBlockLanguage): string => `${l.language}:${l.label}`).join('|');
        return `${model.defaultLanguage}::${languages}`;
    }

    // Creates the code block header NodeView.
    private createNodeView(attrs: Record<string, unknown>): {
        dom: HTMLElement;
        contentDOM: HTMLElement | null;
        destroy: () => void;
    } {
        const header: HTMLElement = createElement('div', {
            className: classes.CLS_CODEBLOCK_HEADER,
            attrs: {
                contenteditable: 'false',
                'data-rte-codeblock-header': 'true'
            }
        });
        // Create a code block instance.
        const inst: CodeBlockInstance = {
            wrapper: header,           // the header IS the descriptor.dom
            header: header,
            dropDown: null,
            copyButton: null as unknown as Button,
            getPlainText: (): string => {
                // Resolve text via the headless-owned `<code>` element once mounted
                const out: HTMLElement | null = header.parentElement;
                const inner: HTMLElement | null = out.querySelector('code');
                return inner.textContent || '';
            },
            currentLanguage: this.resolveLanguageFromAttrs(attrs)
        };

        this.buildHeaderControls(inst);

        return {
            dom: header,
            contentDOM: null,
            // Bound directly to the instance.
            destroy: this.teardownInstance.bind(this, inst) as () => void
        };
    }

    // Builds the language selector and copy button.
    private buildHeaderControls(inst: CodeBlockInstance): void {
        // dropdown or read-only label
        const languages: CodeBlockLanguage[] = this.settings.languages;
        const ddHost: HTMLElement = createElement('button', {
            attrs: {
                type: 'button',
                'aria-label': 'Code block language'
            }
        });
        inst.header.appendChild(ddHost);
        const dd: DropDownButton = new DropDownButton({
            items: languages.map((lang: CodeBlockLanguage) => ({
                text: lang.label,
                id: lang.language
            })),
            cssClass: classes.CLS_DROPDOWN_BTN + ' e-rte-ui-codeblock-dropdown e-flat',
            content: this.findLabel(languages, inst.currentLanguage),
            enableRtl: this.parent.enableRtl,
            select: (e: { item: { id?: string; text?: string } }) => {
                this.applyLanguageChange(inst, e.item.id, true);
                if (inst.dropDown) {
                    const labelText: string = this.findLabel(this.settings.languages, inst.currentLanguage);
                    inst.dropDown.content = labelText;
                    inst.dropDown.dataBind();
                }
            }
        });
        dd.appendTo(ddHost);
        inst.dropDown = dd;

        // copy button
        const copyHost: HTMLElement = createElement('button', {
            attrs: {
                type: 'button',
                'aria-label': 'Copy code'
            }
        });
        inst.header.appendChild(copyHost);
        const copyButton: Button = new Button({
            iconCss: 'e-icons e-copy',
            cssClass: 'e-flat',
            content: 'Copy',
            enableRtl: this.parent.enableRtl
        });
        copyButton.appendTo(copyHost);
        inst.copyClickHandler = (): void => {
            this.dispatchCopy();
        };
        copyButton.element.addEventListener('click', inst.copyClickHandler);
        inst.copyButton = copyButton;
    }

    // Dispatches the code block copy command.
    private dispatchCopy(): void {
        const payload: CodeBlockCopyCommand = {};
        this.parent.editorController.process(this.parent, 'codeBlockCopy', undefined, payload, { source: 'dialog' });
    }

    // Applies a code block language change.
    private applyLanguageChange(inst: CodeBlockInstance, language: string, isInteracted: boolean): void {
        if (inst.currentLanguage === language) {
            return;
        }
        const previousLanguage: string = inst.currentLanguage;
        const code: string = inst.getPlainText();
        // Update the local language state
        inst.currentLanguage = language;
        this.parent.editorController.process(this.parent, 'codeBlockLanguage', undefined, { language: language },
                                             { source: isInteracted ? 'dialog' : 'api' });
        this.raiseLanguageChange(language, previousLanguage, code, inst, isInteracted);
    }

    // Raises the language change event.
    private raiseLanguageChange(
        language: string,
        previousLanguage: string,
        code: string,
        inst: CodeBlockInstance,
        isInteracted: boolean
    ): void {
        const cb: ((args: CodeBlockLanguageChangeEventArgs) => void) | EmitType<CodeBlockLanguageChangeEventArgs> | undefined
            = this.settings.languageChange;
        if (!cb) {
            return;
        }
        const args: CodeBlockLanguageChangeEventArgs = {
            language: language,
            previousLanguage: previousLanguage,
            code: code,
            codeBlock: inst.wrapper,
            isInteracted: isInteracted
        };
        (cb as EmitType<CodeBlockLanguageChangeEventArgs>)(args);
    }

    private findLabel(languages: CodeBlockLanguage[], language: string): string {
        const found: CodeBlockLanguage | undefined = languages.find(
            (l: CodeBlockLanguage): boolean => l.language === language
        );
        return found ? found.label : (language);
    }

    private resolveLanguageFromAttrs(attrs: Record<string, unknown>): string {
        const languageAttr: string = attrs['language'] as string;
        return languageAttr;
    }

    // Destroys the code block UI elements.
    private teardownInstance(inst: CodeBlockInstance): void {
        if (inst.dropDown) {
            inst.dropDown.destroy();
            inst.dropDown = null;
        }
        if (inst.copyButton) {
            inst.copyButton.element.removeEventListener('click', inst.copyClickHandler);
            inst.copyClickHandler = undefined;
            inst.copyButton.destroy();
            inst.copyButton = null as unknown as Button;
        }
        if (inst.header && inst.header.parentNode) {
            detach(inst.header);
        }
    }

    // Returns code block NodeView factories.
    public getNodeViewFactories(): Record<string, NodeViewConstructor> {
        return { codeBlock: this.createNodeView.bind(this)};
    }

    /**
     * Removes code block headers created by this module.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        if (!this.parent || !this.parent.inputElement) {
            return;
        }
        const headers: NodeListOf<HTMLElement> = this.parent.inputElement.querySelectorAll('[data-rte-codeblock-header]');
        for (let i: number = 0; i < headers.length; i++) {
            detach(headers[parseInt(i.toString(), 10)]);
        }
    }
}

// UI state for a code block, keyed by instance identity in the Map.
interface CodeBlockInstance {
    /** Outer wrapper element kept on the NodeView. */
    wrapper: HTMLElement;
    /** Header container with the dropdown + copy button. */
    header: HTMLElement;
    /** The dropdown button — null when languages list is empty. */
    dropDown: DropDownButton | null;
    /** The copy button — always present. */
    copyButton: Button;
    /** Resolver to recover the block's plain text on demand. */
    getPlainText: () => string;
    /** Mirrors the current language locally to spot user-driven changes. */
    currentLanguage: string;
    copyClickHandler?: EventListener;
}
