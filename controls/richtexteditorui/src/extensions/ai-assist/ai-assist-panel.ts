/**
 * AI Chat panel of the editor sidebar.
 *
 * The panel is built from the AI AssistView primitives over one `Runtime`:
 * * Chat - `ThreadView`: the conversation and the prompt input with its `+` menu of files, skills and connectors.
 * * History - `AIHistoryView`: a `ListView` of the conversations grouped by day, with search, open, rename,
 *   delete and Clear all.
 * * Skills & connectors - `ConnectorsView` of the AI AssistView.
 *
 * In the chat view the header actions of the sidebar hold New chat, History and Skills & connectors;
 * the other views show Back and their title in the header instead. Attached files are
 * uploaded and removed by the provider (`upload` and `removeUpload` of the transport).
 */

import { L10n, addClass, createElement, detach, removeClass } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import {
    ComposerState, Config, Connector, ConnectorsView, LocalPersistence, MessageNode, PersistenceAdapter,
    Runtime, Skill, StandaloneContext, StarterPrompt, ThreadView, Transport, ViewOptions,
    createAgentContext, mountAgentView
} from '@syncfusion/ej2-interactive-chat';
import { AIPromptContextType, AIPromptSendEventArgs, SidebarPanelElements } from '../../common/interface';
import * as events from '../../common/constant';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { AIAssistSettingsModel, AIAttachmentSettingsModel } from '../../richtexteditor-ui/model/ai-assist-settings-model';
import * as cls from './classes';
import { EditorSelectionInfo, readDocument, readSelection, segmentsToText, skillOf, wrapTransport } from './editor-context';
import { AIHistoryView } from './history-view';

/** View of the panel.
 *
 * @hidden
 */
export type AIPanelView = 'chat' | 'history' | 'connectors';

/** Options of one prompt sent through the panel.
 *
 * @hidden
 */
export interface AIPromptOptions {
    /** Editor content sent with the prompt. */
    context?: AIPromptContextType;
    /** Quick action that sends the prompt. */
    quickAction?: string;
    /** Skill applied to the prompt. */
    skill?: string;
}

/** Host of the panel: the AI Assist module.
 *
 * @hidden
 */
export interface AIPanelHost {
    /** Editor that owns the panel. */
    readonly parent: RichTextEditorUI;
    /**
     * Inserts a response into the editor.
     *
     * @param {string} messageId - Response id.
     * @param {string} action - `Insert` or `Replace`.
     * @returns {void}
     */
    insertResponse(messageId: string, action: 'Insert' | 'Replace'): void;
    /**
     * Called for every runtime event.
     *
     * @param {string} name - Event name.
     * @param {Object} payload - Event payload.
     * @returns {void}
     */
    onRuntimeEvent(name: string, payload: { [key: string]: unknown }): void;
}

/**
 * Response used when no provider is set.
 *
 * @hidden
 */
export const NO_PROVIDER: Transport = {
    start: (request: Object, handlers: { onEvent: Function; onError: Function; onClose: Function }): { abort: () => void } => {
        handlers.onError({ code: 'no_provider', message: 'aiAssistSettings.provider is not set.', retryable: false });
        handlers.onClose();
        return { abort: (): void => undefined };
    },
    cancel: (): void => undefined,
    approve: (): void => undefined
} as unknown as Transport;

/**
 * The AI Chat panel of one editor.
 *
 * @hidden
 */
export class AIAssistPanel {
    /** Runtime that holds the conversations and talks to the provider. */
    public runtime: Runtime;
    /** Services of the primitives. */
    public ctx: StandaloneContext;
    /** Conversation and prompt input. */
    public thread: ThreadView;
    /** History view. */
    public historyView: AIHistoryView;
    /** Skills & connectors view, with the Add custom connector and skill forms. */
    /** Skills & connectors view of the AI AssistView, created the first time it is shown. */
    public connectorsView: ConnectorsView | null = null;
    /** Visible view. */
    public view: AIPanelView = 'chat';
    /** Selection of the editor when the last prompt was sent. Insert and Replace use it. */
    public lastSelection: EditorSelectionInfo | null = null;
    /** Text of the last prompt. */
    public lastPrompt: string = '';
    /** Root of the panel. */
    public element: HTMLElement;
    public ready: Promise<void>;
    /** Editor that owns the panel. */
    public editor: RichTextEditorUI;
    /** Locale strings. */
    public l10n: L10n;
    private host: AIPanelHost;
    private elements: SidebarPanelElements;
    private chatView: HTMLElement;
    private connectorsHost: HTMLElement;
    private chatActions: HTMLElement;
    private subHeader: HTMLElement;
    private subTitle: HTMLElement;
    private buttons: { [name: string]: Button } = {};
    private buttonKeys: { [name: string]: string } = {};
    private strings: { [key: string]: string } = {};
    private unsubs: (() => void)[] = [];
    private pendingDocument: string = '';
    private nextOptions: AIPromptOptions | null = null;
    private originalSend: () => void;
    private isDestroyed: boolean = false;
    private selectedText: string = '';
    private savedSelectionRange: Range | null = null;
    /**
     * @param {AIPanelHost} host - AI Assist module.
     * @param {SidebarPanelElements} elements - Sidebar slots of the panel.
     */
    constructor(host: AIPanelHost, elements: SidebarPanelElements) {
        this.host = host;
        this.editor = host.parent;
        this.l10n = this.editor.localeObj;
        this.elements = elements;
        this.render();
    }

    private get settings(): AIAssistSettingsModel {
        return this.editor.aiAssistSettings;
    }

    /**
     * Whether the conversations are kept by the default browser storage.
     *
     * @returns {boolean} True without `persistenceAdapter` or with an `LocalPersistence`.
     */
    public get isBrowserStorage(): boolean {
        const adapter: PersistenceAdapter = this.settings.persistenceAdapter;
        return !adapter || adapter instanceof LocalPersistence;
    }

    private render(): void {
        addClass([this.elements.content], cls.CLS_AI_CONTENT);
        this.element = createElement('div', { className: cls.CLS_AI_PANEL });
        this.elements.content.appendChild(this.element);
        this.runtime = new Runtime({
            transport: wrapTransport(this.settings.provider || NO_PROVIDER, (): string => this.takeDocument()),
            persistence: this.settings.persistenceAdapter || this.defaultPersistence(),
            config: this.hostConfig(),
            locale: this.editor.locale
        });
        if (this.settings.selectedModel) {
            this.runtime.model.set(this.settings.selectedModel);
        }
        this.updateStrings();
        this.ctx = createAgentContext({
            runtime: this.runtime,
            root: this.element,
            view: this.viewOptions(),
            locale: this.editor.locale,
            enableRtl: !!this.editor.enableRtl,
            strings: this.strings,
            services: {
                customItems: (role: 'user' | 'assistant'): { id: string; iconCss: string; tooltip: string; cssClass: string }[] =>
                    role === 'assistant' ? [
                        { id: cls.ITEM_INSERT, iconCss: 'e-icons e-plus', tooltip: this.l10n.getConstant('aiInsert'), cssClass: cls.CLS_AI_INSERT_BTN },
                        { id: cls.ITEM_REPLACE, iconCss: 'e-icons e-swap-arrow', tooltip: this.l10n.getConstant('aiReplace'), cssClass: cls.CLS_AI_REPLACE_BTN },
                        { id: cls.ITEM_COPY, iconCss: 'e-icons e-assist-copy', tooltip: this.l10n.getConstant('aiCopy'), cssClass: cls.CLS_AI_COPY_BTN },
                        { id: cls.ITEM_REGENERATE, iconCss: 'e-icons e-assist-regenerate', tooltip: this.l10n.getConstant('aiRegenerate'), cssClass: cls.CLS_AI_REGENERATE_BTN },
                        { id: cls.ITEM_SPEAK, iconCss: 'e-icons e-assist-audio', tooltip: this.l10n.getConstant('aiReadAloud'), cssClass: cls.CLS_AI_SPEAK_BTN }
                    ] : [],
                canShowView: (view: string): boolean => view === 'connectors',
                setView: (view: string): void => {
                    if (view === 'connectors') {
                        this.setView('connectors');
                    }
                },
                speak: (message: MessageNode): void => this.speak(message),
                renderTemplate: (name: string, data: Object, target: HTMLElement): boolean => this.renderWelcome(name, target),
                customItemClick: (role: 'user' | 'assistant', id: string, message: MessageNode): boolean => {
                    if (id !== cls.ITEM_INSERT && id !== cls.ITEM_REPLACE) {
                        return true;
                    }
                    this.host.insertResponse(message.id, id === cls.ITEM_REPLACE ? 'Replace' : 'Insert');
                    return true;
                }
            }
        });
        this.chatView = createElement('div', { className: cls.CLS_AI_VIEW + ' ' + cls.CLS_AI_CHAT_VIEW });
        this.thread = mountAgentView(this.ctx, new ThreadView(this.ctx, this.ctx.menu));
        this.addManageItem();
        this.syncPortal();
        this.chatView.appendChild(this.thread.element);
        this.editor.on(events.documentMouseUp, this.handleEditorSelection, this);
        this.editor.on(events.editorKeyup, this.handleEditorSelection, this);
        this.element.appendChild(this.chatView);
        this.historyView = new AIHistoryView(this);
        this.element.appendChild(this.historyView.element);
        this.connectorsHost = createElement('div', { className: cls.CLS_AI_VIEW + ' ' + cls.CLS_AI_CONNECTORS + ' ' + cls.CLS_HIDDEN });
        this.element.appendChild(this.connectorsHost);
        this.originalSend = this.runtime.composer.send;
        this.runtime.composer.send = (): void => this.send();
        this.unsubs.push(this.runtime.on('*', (name: string, payload: { [key: string]: unknown }): void => {
            this.host.onRuntimeEvent(name, payload);
            if (this.view === 'history' && name.indexOf('thread') === 0) {
                this.historyView.refresh();
            }
        }));
        this.renderActions();
        this.ready = this.runtime.init().then((): void => {
            if (this.isDestroyed) {
                return;
            }
            if (this.runtime.thread.messages().length > 0) {
                this.runtime.threads.create();
            }
            if (this.view === 'history') {
                this.historyView.refresh();
            }
        });
    }

    private defaultPersistence(): PersistenceAdapter {
        return new LocalPersistence('rte-' + this.editor.element.id);
    }

    private handleEditorSelection(args?: { originalEvent?: MouseEvent | KeyboardEvent }): void {
        const event: MouseEvent | KeyboardEvent | undefined = args && args.originalEvent;
        const contentElement: HTMLElement | null =
            this.editor.element.querySelector<HTMLElement>('.e-rte-ui-content-container.e-headless-editor');
        if (!contentElement) {
            return;
        }

        if (event && (!event.target || !contentElement.contains(event.target as Node))) {
            return;
        }
        const selection: Selection | null = window.getSelection();
        if (!selection || selection.rangeCount === 0) {
            return;
        }
        const range: Range = selection.getRangeAt(0);
        if (
            !contentElement.contains(range.startContainer) ||
            !contentElement.contains(range.endContainer)
        ) {
            return;
        }
        this.lastSelection = readSelection(this.editor);
        this.savedSelectionRange = range.cloneRange();
        if (selection.isCollapsed) {
            this.selectedText = '';
            this.updateSelectionAttachment('');
            return;
        }
        const text: string = range.toString().trim();
        if (!text) {
            this.selectedText = '';
            this.updateSelectionAttachment('');
            return;
        }
        this.selectedText = text;
        this.updateSelectionAttachment(text);
    }

    private updateSelectionAttachment(text: string): void {
        const attachments: HTMLElement | null =
            this.thread.element.querySelector('.e-assist-composer-attachments');
        if (!attachments) {
            return;
        }
        let preview: HTMLElement | null =
            attachments.querySelector('.e-rte-ai-selection-attachment');
        const selectedText: string = text.trim();
        if (!selectedText) {
            preview?.remove();
            if (!attachments.children.length) {
                attachments.hidden = true;
            }
            return;
        }
        // Create the selection chip once.
        if (!preview) {
            preview = document.createElement('div');
            preview.className = 'e-rte-ai-selection-attachment';
            const icon: HTMLElement = document.createElement('span');
            icon.className = 'e-icons e-font-size e-rte-ai-selection-attachment-icon';
            icon.setAttribute('aria-hidden', 'true');
            const previewText: HTMLElement = document.createElement('span');
            previewText.className = 'e-rte-ai-selection-attachment-text';
            const removeButton: HTMLButtonElement = document.createElement('button');
            removeButton.className = 'e-rte-ai-selection-attachment-remove';
            removeButton.type = 'button';
            const closeIcon: HTMLElement = document.createElement('span');
            closeIcon.className = 'e-icons e-close';
            closeIcon.setAttribute('aria-hidden', 'true');
            removeButton.appendChild(closeIcon);
            removeButton.addEventListener('click', (): void => {
                this.lastSelection = null;
                this.selectedText = '';
                preview?.remove();

                if (!attachments.children.length) {
                    attachments.hidden = true;
                }
            });
            preview.append(icon, previewText, removeButton);
            attachments.appendChild(preview);
        }
        // Show only the first few words in the composer.
        const words: string[] = selectedText.split(/\s+/);
        const previewContent: string = words.length > 8
            ? `${words.slice(0, 8).join(' ')}…`
            : selectedText;
        const previewText: HTMLElement | null =
            preview.querySelector('.e-rte-ai-selection-attachment-text');

        if (previewText) {
            previewText.textContent = previewContent;
            previewText.setAttribute('title', selectedText);
        }
        attachments.hidden = false;
    }
    /**
     * Configuration of the runtime from `aiAssistSettings`.
     *
     * @returns {Config} Host configuration.
     */
    private hostConfig(): Config {
        const s: AIAssistSettingsModel = this.settings;
        const att: AIAttachmentSettingsModel = s.attachmentSettings;
        const config: Config = {
            assistant: { name: this.l10n.getConstant('aiChat') },
            models: (s.models || []).slice(),
            connectors: (s.connectors || []).slice() as Connector[],
            skills: (s.skills || []).slice() as Skill[],
            starterPrompts: this.starterPrompts(),
            attachedFiles: { maxBytes: att.maxFileSize, maxFiles: att.maximumCount }
        };
        if (att.allowedFileTypes) {
            config.attachedFiles.allowedExtensions = att.allowedFileTypes.split(',')
                .map((x: string): string => x.trim()).filter((x: string): boolean => !!x);
        }
        if (s.selectedModel) {
            config.defaultModel = s.selectedModel;
        }
        return config;
    }

    /**
     * Suggestions shown above the prompt input of a new chat: `promptSuggestions`, or the built-in
     * suggestions with their icons.
     *
     * @returns {StarterPrompt[]} Suggestions.
     */
    private starterPrompts(): StarterPrompt[] {
        const configured: string[] = this.settings.promptSuggestions;
        if (configured !== null && configured !== undefined) {
            const icons: string[] = [ 'e-align-left', 'e-edit', 'e-circle-check'];
            return configured.map((text: string, index: number): StarterPrompt => ({label: text, prompt: text, icon: icons[index as number] || 'e-ai-chat'}));
        }
        return [['aiSuggestSummarize', 'e-align-left'], ['aiSuggestTranslate', 'e-translate'], ['aiSuggestAnalyze', 'e-search'],
            ['aiSuggestTasks', 'e-circle-check']].map((p: string[]): StarterPrompt => {
            const text: string = this.l10n.getConstant(p[0]);
            return { label: text, prompt: text, icon: p[1] };
        });
    }

    /**
     * Texts of the AI AssistView primitives that the editor words differently.
     *
     * @returns {void}
     */
    private updateStrings(): void {
        this.strings['composer.manageConnectors'] = this.l10n.getConstant('aiManageSkillsConnectors');
        this.strings['welcome.compact'] = this.l10n.getConstant('aiWelcome');
    }

    /**
     * Welcome of a new chat: the assistant mark and "How can I help you?".
     *
     * @param {string} name - Template name.
     * @param {HTMLElement} target - Element to render into.
     * @returns {boolean} True when the template was rendered.
     */
    private renderWelcome(name: string, target: HTMLElement): boolean {
        if (name !== 'bannerTemplate') {
            return false;
        }
        const mark: HTMLElement = createElement('span', { className: cls.CLS_AI_WELCOME_MARK, attrs: { 'aria-hidden': 'true' } });
        mark.appendChild(createElement('span', { className: 'e-icons e-ai-chat' }));
        const heading: HTMLElement = createElement('h2', { className: cls.CLS_AI_WELCOME_TEXT });
        heading.textContent = this.l10n.getConstant('aiWelcome');
        target.classList.add(cls.CLS_AI_WELCOME);
        target.appendChild(mark);
        target.appendChild(heading);
        return true;
    }

    /**
     * Puts "Manage skills & connectors" at the end of the prompt `+` menu, after a separator, also when
     * no connector is listed (the AI AssistView offers it only below the connectors).
     *
     * @returns {void}
     */
    private addManageItem(): void {
        const composer: { plusItems?: () => { id?: string; separator?: boolean }[] } =
            this.thread.composer as unknown as { plusItems?: () => { id?: string; separator?: boolean }[] };
        if (typeof composer.plusItems !== 'function') {
            return;
        }
        const original: () => { id?: string; separator?: boolean }[] = composer.plusItems;
        composer.plusItems = (): { id?: string; separator?: boolean; label?: string; icon?: string }[] => {
            const items: { id?: string; separator?: boolean; label?: string; icon?: string }[] = original.call(composer)
                .filter((it: { id?: string }): boolean => it.id !== 'manage');
            if (items.length) {
                items.push({ separator: true });
            }
            items.push({ id: 'manage', label: this.ctx.t('composer.manageConnectors'), icon: 'e-advance-filter' });
            return items;
        };
    }

    /**
     * Keeps the menus, popups and toasts of the panel above the sidebar, which can float or overlay
     * the editor at `sidebarSettings.zIndex`.
     *
     * @returns {void}
     */
    public syncPortal(): void {
        const zIndex: number = parseInt(String(this.editor.sidebarSettings.zIndex), 10);
        this.ctx.portal.style.zIndex = String((isNaN(zIndex) ? 1000 : zIndex) + 10);
    }

    /**
     * Reads a response aloud with the speech synthesis of the browser; a second click stops it.
     *
     * @param {MessageNode} message - Response.
     * @returns {void}
     */
    public speak(message: MessageNode): void {
        const synth: SpeechSynthesis = window.speechSynthesis;
        if (!synth) {
            this.ctx.toast(this.ctx.t('toast.readAloudUnavailable'));
            return;
        }
        synth.cancel();
        if (this.runtime.getState().speakingId === message.id) {
            this.runtime.setSpeaking(null);
            return;
        }
        const text: string = this.responseText(message.id).replace(/[ \t]*\[\d+\]/g, '').replace(/```[\s\S]*?```/g, ' ')
            .replace(/[#*>`|_$\\[\]]/g, ' ').slice(0, 3000);
        const utterance: SpeechSynthesisUtterance = new SpeechSynthesisUtterance(text);
        utterance.lang = this.editor.locale || 'en-US';
        utterance.onend = utterance.onerror = (): void => {
            if (!this.isDestroyed && this.runtime.getState().speakingId === message.id) {
                this.runtime.setSpeaking(null);
            }
        };
        this.runtime.setSpeaking(message.id);
        synth.speak(utterance);
    }

    private viewOptions(): Partial<ViewOptions> {
        const s: AIAssistSettingsModel = this.settings;
        return {
            layout: 'Embedded',
            assistantName: this.l10n.getConstant('aiChat'),
            showSidebar: false,
            showHeader: false,
            showExportMenu: false,
            showTemporaryChat: false,
            showContextUsage: false,
            showResponseDetails: false,
            allowBranching: false,
            enableDictation: !!s.enableSpeechToText,
            enableAttachments: s.attachmentSettings.enable !== false,
            allowCustomConnectors: !!s.allowCustomConnectors,
            placeholder: s.promptPlaceholder || this.l10n.getConstant('aiPromptPlaceholder'),
            disclaimer: s.disclaimerContent || this.l10n.getConstant('aiDisclaimer'),
            dictationLang: this.editor.locale,
            compact: true
        };
    }

    private renderActions(): void {
        this.chatActions = createElement('div', { className: cls.CLS_AI_CHAT_ACTIONS });
        this.elements.actions.appendChild(this.chatActions);
        this.addAction(this.chatActions, 'newChat', 'e-icons e-add-notes', 'aiNewChat', (): void => this.newChat());
        if (this.settings.enableHistory !== false) {
            this.addAction(this.chatActions, 'history', 'e-icons e-history', 'aiHistory', (): void => this.toggleView('history'));
        }
        this.addAction(this.chatActions, 'connectors', 'e-icons e-plug', 'aiSkillsConnectors', (): void => this.toggleView('connectors'));
        this.subHeader = createElement('div', { className: cls.CLS_AI_SUBHEADER + ' ' + cls.CLS_HIDDEN });
        this.elements.actions.appendChild(this.subHeader);
        this.addAction(this.subHeader, 'back', 'e-icons e-arrow-left', 'aiBack', (): void => this.back());
        this.subTitle = createElement('h2', { className: cls.CLS_AI_SUBTITLE });
        this.subHeader.appendChild(this.subTitle);
        this.addAction(this.subHeader, 'historyNewChat', 'e-icons e-add-notes', 'aiNewChat', (): void => this.newChat());
    }

    private addAction(parent: HTMLElement, name: string, iconCss: string, key: string, click: () => void): void {
        const label: string = this.l10n.getConstant(key);
        const el: HTMLButtonElement = createElement('button', {
            className: cls.CLS_AI_ACTION_BTN, attrs: { type: 'button', 'aria-label': label, title: label, 'data-ai-action': name }
        }) as HTMLButtonElement;
        parent.appendChild(el);
        const button: Button = new Button({ iconCss: iconCss, cssClass: 'e-flat e-icon-btn', enableRtl: !!this.editor.enableRtl });
        button.appendTo(el);
        el.addEventListener('click', click);
        this.buttons[name as string] = button;
        this.buttonKeys[name as string] = key;
    }

    /**
     * Updates the texts of the panel after a locale change.
     *
     * @returns {void}
     */
    public updateLocale(): void {
        if (this.isDestroyed) {
            return;
        }
        this.l10n = this.editor.localeObj;
        this.updateStrings();
        Object.keys(this.buttons).forEach((name: string): void => {
            const label: string = this.l10n.getConstant(this.buttonKeys[name as string]);
            this.buttons[name as string].element.setAttribute('aria-label', label);
            this.buttons[name as string].element.setAttribute('title', label);
        });
        this.historyView.updateLocale();
        this.updateHeader();
    }

    private toggleView(view: AIPanelView): void {
        this.setView(this.view === view ? 'chat' : view);
    }

    private back(): void {
        this.setView('chat');
    }

    /**
     * Shows a view of the panel.
     *
     * @param {AIPanelView} view - View to show.
     * @returns {void}
     */
    public setView(view: AIPanelView): void {
        if (view === 'history' && this.settings.enableHistory === false) {
            view = 'chat';
        }
        this.view = view;
        this.toggleHidden(this.chatView, view !== 'chat');
        this.toggleHidden(this.historyView.element, view !== 'history');
        this.toggleHidden(this.connectorsHost, view !== 'connectors');
        if (view === 'history') {
            this.historyView.show();
        } else if (view === 'connectors') {
            this.renderConnectors();
        } else {
            this.thread.composer.focus();
        }
        this.updateHeader();
    }

    /**
     * Shows Skills & connectors of the AI AssistView. Its own title is hidden by the styles: the
     * sidebar header shows it, with Back.
     *
     * @returns {void}
     */
    private renderConnectors(): void {
        if (!this.connectorsView) {
            this.connectorsView = new ConnectorsView(this.ctx, (skill: Skill): void => this.trySkill(skill));
            this.connectorsHost.appendChild(this.connectorsView.element);
            this.unsubs.push(this.runtime.subscribe((): void => {
                if (this.connectorsView && this.view === 'connectors') {
                    this.connectorsView.update(this.runtime.getState());
                }
            }));
        }
        this.connectorsView.render();
    }

    /**
     * "Try it" on a skill: a new chat with the skill and its sample prompt in the prompt input.
     *
     * @param {Skill} skill - Skill.
     * @returns {void}
     */
    private trySkill(skill: Skill): void {
        this.runtime.threads.create();
        this.runtime.composer.setSegments([{ type: 'mention', kind: 'skill', id: skill.id, label: skill.name },
            { type: 'text', text: ' ' + (skill.sample || '') }]);
        this.runtime.emit('composerSet', {});
        this.setView('chat');
    }

    /**
     * Opens a conversation in the chat view.
     *
     * @param {string} id - Conversation id.
     * @returns {void}
     */
    public openThread(id: string): void {
        this.runtime.threads.switchTo(id);
        this.setView('chat');
    }

    private toggleHidden(el: HTMLElement, hidden: boolean): void {
        if (hidden) {
            addClass([el], cls.CLS_HIDDEN);
        } else {
            removeClass([el], cls.CLS_HIDDEN);
        }
    }

    /**
     * Chat view: New chat, History and Skills & connectors. Other views: Back, the title of the view
     * and, in History, New chat; the sidebar title and display mode are hidden by the styles.
     *
     * @returns {void}
     */
    private updateHeader(): void {
        const sub: boolean = this.view !== 'chat';
        this.toggleHidden(this.chatActions, sub);
        this.toggleHidden(this.subHeader, !sub);
        this.toggleHidden(this.buttons['historyNewChat'].element, this.view !== 'history');
        this.subTitle.textContent = this.view === 'history' ? this.l10n.getConstant('aiHistory') :
            this.view === 'connectors' ? this.l10n.getConstant('aiSkillsConnectors') : '';
        ['history', 'connectors'].forEach((name: string): void => {
            const button: Button = this.buttons[name as string];
            if (button) {
                button.element.setAttribute('aria-pressed', this.view === name ? 'true' : 'false');
            }
        });
    }

    private newChat(): void {
        this.runtime.threads.create();
        this.setView('chat');
    }

    // ------------------------------------------------------------------ prompts

    /**
     * Sends a prompt: writes it into the prompt input and sends it like the Send button.
     *
     * @param {string} prompt - Prompt text.
     * @param {AIPromptOptions} options - Context, quick action and skill.
     * @returns {void}
     */
    public sendPrompt(prompt: string, options?: AIPromptOptions): void {
        this.setView('chat');
        const skill: Skill = options && options.skill ?
            (this.settings.skills || []).filter((s: Skill): boolean => s.id === options.skill)[0] : null;
        if (skill) {
            this.runtime.composer.setSegments([{ type: 'mention', kind: 'skill', id: skill.id, label: skill.name },
                { type: 'text', text: ' ' + (prompt || '') }]);
        } else {
            this.runtime.composer.setText(prompt || '');
        }
        this.runtime.emit('composerSet', {});
        this.nextOptions = options || {};
        this.runtime.composer.send();
    }

    /**
     * Focuses the prompt input of the chat view.
     *
     * @returns {void}
     */
    public focusPrompt(): void {
        this.setView('chat');
    }

    /**
     * Sends the prompt input after `beforeAIPromptSend`. The selection is attached as the quote of the
     * prompt (it shows in the prompt bubble); the document is added to the request by the transport.
     *
     * @returns {void}
     */
    private send(): void {
        const options: AIPromptOptions = this.nextOptions || {};
        this.nextOptions = null;
        const composer: ComposerState = this.runtime.getState().composer;
        const selection: EditorSelectionInfo = this.lastSelection || readSelection(this.editor);
        const selectedText: string = this.selectedText.trim() || selection.text.trim();
        let type: AIPromptContextType = options.context || 'Auto';
        if (type === 'Auto') {
            type = selectedText ? 'Selection' : 'Document';
        }
        const args: AIPromptSendEventArgs = {
            prompt: segmentsToText(composer.segments),
            context: {
                type: type as 'Selection' | 'Document' | 'None',
                content: type === 'Selection'
                    ? selectedText
                    : type === 'Document'
                        ? readDocument(this.editor)
                        : ''
            },
            skill: skillOf(composer.segments),
            connectors: this.runtime.getState().config.connectors
                .filter((c: Connector): boolean => c.enabled !== false).map((c: Connector): string => c.id),
            quickAction: options.quickAction || '',
            cancel: false
        };
        this.editor.trigger('beforeAIPromptSend', args, (e: AIPromptSendEventArgs): void => {
            if (e.cancel || this.isDestroyed) {
                return;
            }
            this.lastSelection = selection;
            this.lastPrompt = e.prompt;
            this.pendingDocument = '';
            if (e.context && e.context.type === 'Selection' && e.context.content) {
                this.runtime.composer.setQuote(e.context.content);
            } else if (e.context && e.context.type === 'Document' && e.context.content) {
                this.pendingDocument = e.context.content;
            }
            this.originalSend.call(this.runtime.composer);
            this.selectedText = '';
            this.updateSelectionAttachment('');
        });
    }

    private takeDocument(): string {
        const doc: string = this.pendingDocument;
        this.pendingDocument = '';
        return doc;
    }

    /**
     * Markdown text of a response.
     *
     * @param {string} messageId - Response id.
     * @returns {string} Text, or an empty string.
     */
    public responseText(messageId: string): string {
        const found: { id: string; content: string }[] = this.runtime.thread.messages()
            .filter((m: { id: string }): boolean => m.id === messageId);
        return found.length ? found[0].content : '';
    }

    /**
     * Applies changed `aiAssistSettings`.
     *
     * @returns {void}
     */
    public applySettings(): void {
        this.runtime.update(this.hostConfig());
        this.runtime.setOptions({
            transport: wrapTransport(this.settings.provider || NO_PROVIDER, (): string => this.takeDocument())
        });
        if (this.settings.selectedModel) {
            this.runtime.model.set(this.settings.selectedModel);
        }
        Object.assign(this.ctx.view(), this.viewOptions());
        const history: Button = this.buttons['history'];
        if (this.settings.enableHistory === false && history) {
            history.destroy();
            detach(history.element);
            delete this.buttons['history'];
            if (this.view === 'history') {
                this.setView('chat');
            }
        } else if (this.settings.enableHistory !== false && !history) {
            this.elements.actions.innerHTML = '';
            Object.keys(this.buttons).forEach((k: string): void => this.buttons[k as string].destroy());
            this.buttons = {};
            this.renderActions();
        }
        this.updateHeader();
        this.thread.update(this.runtime.getState(), true);
    }

    /**
     * Removes the panel, the runtime and the primitives.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.isDestroyed = true;
        this.unsubs.forEach((u: () => void): void => u());
        this.unsubs = [];
        Object.keys(this.buttons).forEach((k: string): void => this.buttons[k as string].destroy());
        this.buttons = {};
        if (this.connectorsView) {
            this.connectorsView.destroy();
        }
        this.historyView.destroy();
        this.thread.destroy();
        this.editor.off(events.documentMouseUp, this.handleEditorSelection);
        this.editor.off(events.editorKeyup, this.handleEditorSelection);
        this.ctx.destroy();
        this.runtime.dispose();
        detach(this.element);
        removeClass([this.elements.content], cls.CLS_AI_CONTENT);
        this.elements.actions.innerHTML = '';
    }
}
