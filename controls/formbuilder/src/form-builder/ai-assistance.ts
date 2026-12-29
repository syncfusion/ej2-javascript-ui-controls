import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { AIAssistView } from '@syncfusion/ej2-interactive-chat';
import { Dialog } from '@syncfusion/ej2-popups';
import { AIAssistantPromptRequestArgs } from './model/base';
import { AIAssistantSettingsModel } from './model/base-model';


/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Module which supports the AI Assistance functionality in Form Builder.
 */
export class AIAssistance {
    // eslint-disable-next-line jsdoc/require-returns, valid-jsdoc
    /**
     * @private
     */
    protected getModuleName(): string {
        return 'AIAssistance';
    }

    /**
     * Called by Component.destroy for every injected module.
     * The dialog host is owned and destroyed by FormBuilder.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        // Intentionally empty. AiAssistantHost.destroy runs from FormBuilder.destroy.
    }
}

/** @private */
export interface AiAssistantHostOwner {
    element: HTMLElement;
    aiAssistantSettings: AIAssistantSettingsModel;
    locale: string;
    enableRtl: boolean;
    currentMode: string;
    previewPane: { getFormRenderer(): any; setDataModel(dataModel: any): boolean } | null;
    isFormPreviewOpen(): boolean;
    getCurrentSchema(): any;
    trigger(eventName: string, args: any): void;
}

/** @private */
export class AiAssistantHost {
    /** @private */
    public dialog: Dialog | null;
    /** @private */
    public assistView: AIAssistView | null;
    private owner: AiAssistantHostOwner;
    private defaultWidth: string = '440px';
    private defaultHeight: string = '60vh';

    constructor(owner: AiAssistantHostOwner) {
        this.owner = owner;
        this.dialog = null;
        this.assistView = null;
    }

    public isOpen(): boolean {
        return !!this.dialog && !!this.dialog.visible;
    }

    public toggle(): void {
        if (this.owner.aiAssistantSettings == null) {
            return;
        }
        if (!this.dialog) {
            this.create();
        }
        const container: HTMLElement | null = document.getElementById('ai-assistant-container');
        if (this.isOpen()) {
            if (container) {
                container.style.display = 'none';
            }
            this.dialog.hide();
        } else {
            if (container) {
                container.style.display = 'block';
            }
            this.dialog.show();
        }
    }

    public updateSettings(): void {
        if (!this.assistView || this.owner.aiAssistantSettings == null) {
            return;
        }
        this.applySettings();
        this.assistView.dataBind();
    }

    public addPromptResponse(
        outputResponse: string | Object,
        isFinalUpdate?: boolean
    ): void {
        if (!this.assistView) {
            return;
        }
        this.assistView.addPromptResponse(outputResponse, isFinalUpdate);
    }

    public destroy(): void {
        if (this.assistView) {
            this.assistView.destroy();
            this.assistView = null;
        }
        if (this.dialog) {
            this.dialog.destroy();
            this.dialog = null;
        }
    }

    private create(): void {
        const hostContainer: HTMLElement = document.createElement('div');
        hostContainer.id = 'ai-assistant-container';
        hostContainer.classList.add('e-ai-assistant-container');
        hostContainer.style.cssText = 'position: absolute; top:0px; left: 0px; height: 100%; width: 100%; min-width: 350px';
        const hostElement: HTMLElement = document.createElement('div');
        hostElement.classList.add('e-ai-assistant-host');
        hostContainer.appendChild(hostElement);
        this.owner.element.appendChild(hostContainer);
        const content: HTMLElement = document.createElement('div');
        const settings: Record<string, unknown> = this.mapAssistantSettings(this.owner.aiAssistantSettings);
        this.assistView = new AIAssistView(settings as any);
        this.assistView.appendTo(content);
        this.assistView.promptRequest = this.handlePromptRequest.bind(this);

        this.dialog = new Dialog({
            content: content,
            target: hostContainer,
            isModal: true,
            closeOnEscape: true,
            visible: false,
            width: this.defaultWidth,
            height: this.defaultHeight,
            zIndex: 100000,
            close: () => {
                const containerHide: HTMLElement | null = document.getElementById('ai-assistant-container');
                if (containerHide) {
                    containerHide.style.display = 'none';
                }
                (this.owner as any).refreshAiAssistantToolbar();
            }
        });
        this.dialog.appendTo(hostElement);
        this.assistView.dataBind();
    }

    private mapAssistantSettings(settings: AIAssistantSettingsModel): Record<string, unknown> {
        const mapped: Record<string, unknown> = {};
        if (!isNullOrUndefined(settings.bannerTemplate)) {
            mapped.bannerTemplate = settings.bannerTemplate;
        }
        if (!isNullOrUndefined(settings.headerToolbarSettings)) {
            mapped.toolbarSettings = settings.headerToolbarSettings;
        } else {
            mapped.toolbarSettings = {
                items: [{ iconCss: 'e-icons e-close', align: 'Right' }],
                itemClicked: (args: any) => {
                    if (args.item && args.item.iconCss === 'e-icons e-close' && this.dialog) {
                        this.dialog.hide();
                        const containerHide: HTMLElement | null = document.getElementById('ai-assistant-container');
                        if (containerHide) {
                            containerHide.style.display = 'none';
                        }
                    }
                }
            };
        }
        if (!isNullOrUndefined(settings.placeholder)) {
            mapped.promptPlaceholder = settings.placeholder;
        }
        if (!isNullOrUndefined(settings.promptToolbarSettings)) {
            mapped.promptToolbarSettings = settings.promptToolbarSettings;
        }
        if (!isNullOrUndefined(settings.prompts)) {
            mapped.prompts = settings.prompts;
        }
        if (!isNullOrUndefined(settings.responseToolbarSettings)) {
            mapped.responseToolbarSettings = settings.responseToolbarSettings;
        }
        if (!isNullOrUndefined(settings.promptSuggestions)) {
            mapped.promptSuggestions = settings.promptSuggestions;
        }
        if (!isNullOrUndefined(settings.stopRespondingClick)) {
            mapped.stopRespondingClick = settings.stopRespondingClick;
        }
        mapped.layout = 'Embedded';
        mapped.colorScheme = 'System';
        mapped.conversationStorage = 'Memory';
        mapped.enableRtl = this.owner.enableRtl;
        mapped.locale = this.owner.locale;
        mapped.width = '100%';
        mapped.height = '100%';
        mapped.enableStreaming = false;
        return mapped;
    }

    private applySettings(): void {
        if (!this.assistView) {
            return;
        }
        const mapped: Record<string, unknown> = this.mapAssistantSettings(this.owner.aiAssistantSettings || {});
        const view: any = this.assistView;
        if (Object.prototype.hasOwnProperty.call(mapped, 'bannerTemplate')) {
            view.bannerTemplate = mapped.bannerTemplate;
        }
        if (Object.prototype.hasOwnProperty.call(mapped, 'toolbarSettings')) {
            view.toolbarSettings = mapped.toolbarSettings;
        }
        if (Object.prototype.hasOwnProperty.call(mapped, 'promptPlaceholder')) {
            view.promptPlaceholder = mapped.promptPlaceholder;
        }
        if (Object.prototype.hasOwnProperty.call(mapped, 'promptToolbarSettings')) {
            view.promptToolbarSettings = mapped.promptToolbarSettings;
        }
        if (Object.prototype.hasOwnProperty.call(mapped, 'prompts')) {
            view.prompts = mapped.prompts;
        }
        if (Object.prototype.hasOwnProperty.call(mapped, 'responseToolbarSettings')) {
            view.responseToolbarSettings = mapped.responseToolbarSettings;
        }
        if (Object.prototype.hasOwnProperty.call(mapped, 'promptSuggestions')) {
            view.promptSuggestions = mapped.promptSuggestions;
        }
        view.enableRtl = mapped.enableRtl;
        view.locale = mapped.locale;
        view.width = mapped.width;
        view.height = mapped.height;
    }

    private handlePromptRequest(args: any): void {
        const promptArgs: AIAssistantPromptRequestArgs = {
            request: args.request,
            source: this.owner.isFormPreviewOpen() ? 'preview' : 'build',
            prompt: args.prompt
        } as AIAssistantPromptRequestArgs;
        this.owner.trigger('aiAssistantPromptRequest', promptArgs);
    }
}
