/**
 * AI Assist module: the AI Chat sidebar panel, the `AIAssist` toolbar item, the `AIQuickActions`
 * dropdown and the AI events of the editor.
 */

import { L10n, addClass, removeClass } from '@syncfusion/ej2-base';
import {
    AIQuickAction, AIResponseErrorEventArgs, SidebarPanel, SidebarPanelElements
} from '../../common/interface';
import * as events from '../../common/constant';
import { WorkflowResult } from '../../controller/command-pipeline';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { ToolbarRenderer } from '../../base/renderer/toolbar-renderer';
import { AIAssistPanel, AIPanelHost, AIPromptOptions } from './ai-assist-panel';
import { AIQuickActionsHost, AIQuickActionsMenu } from './quick-actions';
import { AI_PANEL_ID, CLS_ACTIVE } from './classes';
import { EditorSelectionInfo, insertHtml, markdownToHtml, readSelection } from './editor-context';

/**
 * AI Assist feature of one editor. Created by `aiAssistExtension`.
 *
 * @hidden
 */
export class AIAssistModule implements AIPanelHost, AIQuickActionsHost {
    /** Editor that owns the feature. */
    public readonly parent: RichTextEditorUI;
    /** AI Chat panel, created the first time the sidebar shows it. */
    public panel: AIAssistPanel | null = null;
    /** Quick actions dropdown. */
    public quickActions: AIQuickActionsMenu;
    /** Whether the AI Chat panel is visible. */
    public isOpen: boolean = false;
    /** Sidebar panel registered with the editor. */
    public readonly sidebarPanel: SidebarPanel;
    private l10n: L10n;
    private isDestroyed: boolean = false;
    private pendingAction: ((panel: AIAssistPanel) => void) | null = null;

    /**
     * @param {RichTextEditorUI} editor - Editor that owns the feature.
     */
    constructor(editor: RichTextEditorUI) {
        this.parent = editor;
        this.parent.editorController.getPipeline().registerHandler('insertAIContent', {
            run: (value: unknown): WorkflowResult => {
                this.applyInsert(value as { content: string; mode: 'Insert' | 'Replace' });
                return { documentChanged: !!(value as { content: string }).content };
            }
        });
        this.l10n = editor.localeObj;
        this.sidebarPanel = {
            id: AI_PANEL_ID,
            text: this.l10n.getConstant('aiChat'),
            iconCss: 'e-icons e-ai-chat',
            render: (elements: SidebarPanelElements): void => {
                this.panel = new AIAssistPanel(this, elements);
            },
            onShow: (): void => {
                if (this.panel) {
                    this.panel.syncPortal();
                }
                this.setOpen(true);
                const action: ((panel: AIAssistPanel) => void) | null = this.pendingAction;
                this.pendingAction = null;
                if (action) {
                    this.PanelReady(action);
                }
            },
            onHide: (): void => this.setOpen(false),
            destroy: (): void => this.destroyPanel()
        };
        editor.on(events.aiAssistToolbarAction, this.onToolbarAction, this);
        this.quickActions = new AIQuickActionsMenu(this);
    }

    /**
     * Opens the AI Chat sidebar.
     *
     * @returns {void}
     * @hidden
     */
    public show(): void {
        this.parent.notify(events.sidebarPanelRequest, { action: 'open', panel: this.sidebarPanel });
    }

    /**
     * Closes the AI Chat sidebar.
     *
     * @returns {void}
     * @hidden
     */
    public hide(): void {
        this.parent.notify(events.sidebarPanelRequest, { action: 'close', panelId: AI_PANEL_ID });
    }

    /**
     * Opens or closes the AI Chat sidebar.
     *
     * @returns {void}
     * @hidden
     */
    public toggle(): void {
        if (this.isOpen) {
            this.hide();
        } else {
            this.show();
        }
    }

    /**
     * Opens the AI Chat sidebar and sends a prompt.
     *
     * @param {string} prompt - Prompt text.
     * @param {AIPromptOptions} options - Context, quick action and skill.
     * @returns {void}
     * @hidden
     */
    public executePrompt(prompt: string, options?: AIPromptOptions): void {
        if (!prompt && !(options && options.skill)) {
            return;
        }
        this.show();
        this.PanelReady((panel: AIAssistPanel): void => panel.sendPrompt(prompt, options));
    }

    private PanelReady(callback: (panel: AIAssistPanel) => void): void {
        if (this.panel && this.isOpen) {
            this.panel.ready.then((): void => {
                if (!this.isDestroyed && this.panel && this.isOpen) {
                    callback(this.panel);
                }
            });
        } else {
            this.pendingAction = callback;
        }
    }

    /**
     * Runs a quick action: sends its prompt, or opens AI Chat with the prompt input focused when it has none.
     *
     * @param {AIQuickAction} action - Chosen action.
     * @returns {void}
     * @hidden
     */
    public runQuickAction(action: AIQuickAction): void {
        if (action.prompt || action.skill) {
            this.executePrompt(action.prompt || '', { context: action.context, quickAction: action.id || '', skill: action.skill });
            return;
        }
        this.show();
        if (this.panel && this.isOpen) {
            this.panel.focusPrompt();
        }
    }

    /**
     * Inserts a response into the editor through the `insertAIContent` command. `Replace` replaces the text that
     * was selected when the prompt was sent (or the current selection); `Insert` adds the content after it.
     *
     * @param {string} messageId - Response id.
     * @param {string} action - `Insert` or `Replace`.
     * @returns {void}
     * @hidden
     */
    public insertResponse(messageId: string, action: 'Insert' | 'Replace'): void {
        if (!this.panel || this.parent.readOnly || this.parent.enabled === false) {
            return;
        }
        const text: string = this.panel.responseText(messageId);
        if (!text) {
            return;
        }
        this.parent.editorController.run(this.parent, {
            command: 'insertAIContent',
            value: { content: markdownToHtml(text), mode: action, messageId: messageId },
            source: 'sidebar'
        });
    }

    private applyInsert(value: { content: string; mode: 'Insert' | 'Replace' }): void {
        if (!value.content) {
            return;
        }
        const current: EditorSelectionInfo = readSelection(this.parent);
        const range: EditorSelectionInfo = current.text ? current : (this.panel.lastSelection || current);
        if (value.mode === 'Replace' && range.from !== range.to) {
            insertHtml(this.parent, value.content, { from: range.from, to: range.to });
        } else {
            insertHtml(this.parent, value.content, range.to);
        }
    }

    /**
     * Raises the editor event for runtime errors.
     *
     * @param {string} name - Runtime event.
     * @param {Object} payload - Event payload.
     * @returns {void}
     * @hidden
     */
    public onRuntimeEvent(name: string, payload: { [key: string]: unknown }): void {
        const p: { [key: string]: unknown } = payload || {};
        const messageId: string = String(p.messageId || '');
        if (name === 'runError') {
            const args: AIResponseErrorEventArgs = {
                messageId: messageId,
                prompt: this.panel ? this.panel.lastPrompt : '',
                error: String(p.message || ''),
                code: String(p.code || '')
            };
            this.parent.trigger('aiResponseError', args);
        }
    }

    /**
     * Applies changed `aiAssistSettings`.
     *
     * @returns {void}
     * @hidden
     */
    public refreshSettings(): void {
        if (this.panel) {
            this.panel.applySettings();
        }
        this.quickActions.refresh();
    }

    /**
     * Removes the panel, the dropdown menu and the listeners.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.isDestroyed = true;
        this.parent.off(events.aiAssistToolbarAction, this.onToolbarAction);
        this.quickActions.destroy();
        this.parent.notify(events.sidebarPanelRequest, { action: 'remove', panelId: AI_PANEL_ID });
        this.destroyPanel();
    }

    private destroyPanel(): void {
        if (this.panel) {
            this.panel.destroy();
            this.panel = null;
        }
        this.setOpen(false);
    }

    private setOpen(isOpen: boolean): void {
        this.isOpen = isOpen;
        const item: HTMLElement | null = this.toolbarItem();
        if (item) {
            if (isOpen) {
                addClass([item], CLS_ACTIVE);
            } else {
                removeClass([item], CLS_ACTIVE);
            }
            const button: HTMLElement | null = item.querySelector('button');
            if (button) {
                button.setAttribute('aria-pressed', isOpen ? 'true' : 'false');
            }
        }
    }

    private toolbarItem(): HTMLElement | null {
        const toolbar: { mainToolbar?: { getRenderer(): ToolbarRenderer | null } } =
            this.parent.toolbarModule as unknown as { mainToolbar?: { getRenderer(): ToolbarRenderer | null } };
        const renderer: ToolbarRenderer | null = toolbar && toolbar.mainToolbar ? toolbar.mainToolbar.getRenderer() : null;
        return renderer ? renderer.getItemElement('AIAssist') : null;
    }

    private onToolbarAction(): void {
        this.toggle();
    }

    /**
     * Applies a changed locale to the panel title.
     *
     * @returns {void}
     * @hidden
     */
    public updateLocale(): void {
        this.l10n = this.parent.localeObj;
        this.sidebarPanel.text = this.l10n.getConstant('aiChat');
        if (this.panel) {
            this.panel.updateLocale();
        }
    }

    /**
     * Attaches the quick actions menu to the toolbar dropdown after the toolbar items change.
     *
     * @returns {void}
     * @hidden
     */
    public refreshToolbar(): void {
        this.quickActions.attach();
        this.setOpen(this.isOpen);
    }
}
