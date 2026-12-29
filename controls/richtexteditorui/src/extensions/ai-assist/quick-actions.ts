/**
 * AI quick actions dropdown: the `AIQuickActions` toolbar item is a DropDownButton whose popup
 * holds a vertical Menu with the actions of `aiAssistSettings.quickActions`. Choosing an action
 * sends its prompt with the editor content and shows the response in the AI Chat sidebar.
 */

import { L10n, addClass, closest, createElement, detach } from '@syncfusion/ej2-base';
import { Menu, MenuEventArgs, MenuItemModel } from '@syncfusion/ej2-navigations';
import { BeforeOpenCloseMenuEventArgs, DropDownButton, OpenCloseMenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { AIQuickAction } from '../../common/interface';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { ToolbarRenderer } from '../../base/renderer/toolbar-renderer';
import * as events from '../../common/constant';
import { CLS_AI_QUICK_MENU, CLS_AI_QUICK_POPUP, CLS_MENU_POPUP } from './classes';
import { readSelection } from './editor-context';

/** Toolbar item id of the dropdown. */
const ITEM_ID: string = 'AIQuickActions';

/** Host of the quick actions: the AI Assist module.
 *
 * @hidden
 */
export interface AIQuickActionsHost {
    /** Editor that owns the dropdown. */
    readonly parent: RichTextEditorUI;
    /**
     * Runs an action: sends its prompt, or opens AI Chat when it has none.
     *
     * @param {AIQuickAction} action - Chosen action.
     * @returns {void}
     */
    runQuickAction(action: AIQuickAction): void;
}

/**
 * Default quick actions, with localized text.
 *
 * @param {L10n} l10n - Editor locale.
 * @returns {AIQuickAction[]} Actions.
 * @hidden
 */
export function defaultQuickActions(l10n: L10n): AIQuickAction[] {
    const t: (key: string) => string = (key: string): string => l10n.getConstant(key);
    const tone: (id: string, key: string) => AIQuickAction = (id: string, key: string): AIQuickAction => ({
        id: id, text: t(key), context: 'Auto', prompt: 'Rewrite the text in a ' + t(key).toLowerCase() + ' tone. Keep the meaning.'
    });
    const language: (id: string, key: string) => AIQuickAction = (id: string, key: string): AIQuickAction => ({
        id: id, text: t(key), context: 'Auto', prompt: 'Translate the text to ' + t(key) + '. Keep the formatting.'
    });
    return [
        { id: 'askAI', text: t('aiAskAI'), iconCss: 'e-icons e-ai-chat' },
        {
            id: 'chatCommands', text: t('aiChatCommands'), iconCss: 'e-icons e-comment-add', items: [
                { id: 'summarize', text: t('aiSummarize'), context: 'Auto', prompt: 'Summarize the text in a few sentences.' },
                { id: 'explain', text: t('aiExplain'), context: 'Auto', prompt: 'Explain the text in simple words.' },
                { id: 'actionItems', text: t('aiActionItems'), context: 'Auto', prompt: 'List the action items in the text.' },
                { id: 'suggestTitle', text: t('aiSuggestTitle'), context: 'Auto', prompt: 'Suggest a short title for the text.' }
            ]
        },
        { separator: true },
        { id: 'improveWriting', text: t('aiImproveWriting'), iconCss: 'e-icons e-edit-notes', context: 'Auto',
            prompt: 'Improve the writing. Keep the meaning and the formatting.' },
        { id: 'continueWriting', text: t('aiContinueWriting'), iconCss: 'e-icons e-elaborate', context: 'Auto',
            prompt: 'Continue writing from where the text ends, in the same style.' },
        { id: 'fixGrammar', text: t('aiFixGrammar'), iconCss: 'e-icons e-grammar-check', context: 'Auto',
            prompt: 'Fix grammar and spelling only. Do not change the wording otherwise.' },
        { separator: true },
        {
            id: 'adjustLength', text: t('aiAdjustLength'), iconCss: 'e-icons e-length', items: [
                { id: 'makeShorter', text: t('aiMakeShorter'), context: 'Auto', prompt: 'Make the text shorter. Keep the key points.' },
                { id: 'makeLonger', text: t('aiMakeLonger'), context: 'Auto', prompt: 'Make the text longer with more detail.' }
            ]
        },
        {
            id: 'changeTone', text: t('aiChangeTone'), iconCss: 'e-icons e-rephrase', items: [
                tone('toneProfessional', 'aiToneProfessional'), tone('toneCasual', 'aiToneCasual'),
                tone('toneFriendly', 'aiToneFriendly'), tone('toneConfident', 'aiToneConfident')
            ]
        },
        { separator: true },
        {
            id: 'translate', text: t('aiTranslate'), iconCss: 'e-icons e-translate', items: [
                language('translateEnglish', 'aiLanguageEnglish'), language('translateFrench', 'aiLanguageFrench'),
                language('translateGerman', 'aiLanguageGerman'), language('translateSpanish', 'aiLanguageSpanish'),
                language('translateJapanese', 'aiLanguageJapanese'), language('translateHindi', 'aiLanguageHindi')
            ]
        }
    ];
}

/**
 * The quick actions dropdown of one editor.
 *
 * @hidden
 */
export class AIQuickActionsMenu {
    /** Menu inside the dropdown popup. */
    public menu: Menu | null = null;
    /** Toolbar DropDownButton the menu is attached to. */
    public dropDown: DropDownButton | null = null;
    private host: AIQuickActionsHost;
    private menuHost: HTMLElement | null = null;
    private actions: { [id: string]: AIQuickAction } = {};
    private selectionOnly: string[] = [];
    private seq: number = 0;

    /**
     * @param {AIQuickActionsHost} host - AI Assist module.
     */
    constructor(host: AIQuickActionsHost) {
        this.host = host;
        this.host.parent.on(events.toolbarDropdownOpen, this.onDropdownOpen, this);
        this.attach();
    }

    /**
     * Attaches the menu to the toolbar dropdown when the toolbar shows the item. Called again
     * after the toolbar is rendered again (for example when its items change).
     *
     * @returns {void}
     */
    public attach(): void {
        const dropDown: DropDownButton | null = this.findDropDown();
        if (!dropDown || dropDown === this.dropDown) {
            return;
        }
        this.detachMenu();
        this.dropDown = dropDown;
        this.menuHost = createElement('div', { className: CLS_AI_QUICK_MENU });
        const ul: HTMLElement = createElement('ul');
        this.menuHost.appendChild(ul);
        this.menu = new Menu({
            orientation: 'Vertical',
            cssClass: CLS_AI_QUICK_MENU,
            items: this.buildItems(),
            enableRtl: !!this.host.parent.enableRtl,
            select: (args: MenuEventArgs): void => this.onSelect(args)
        });
        this.menu.appendTo(ul);
        dropDown.setProperties({ target: this.menuHost, cssClass: dropDown.cssClass + ' ' + CLS_AI_QUICK_POPUP });
        dropDown.addEventListener('beforeOpen', this.onBeforeOpen);
        dropDown.addEventListener('beforeClose', this.onBeforeClose);
        dropDown.addEventListener('open', this.onOpen);
    }

    /**
     * Rebuilds the menu items from `aiAssistSettings.quickActions`.
     *
     * @returns {void}
     */
    public refresh(): void {
        this.attach();
        if (this.menu) {
            this.menu.setProperties({ items: this.buildItems() });
        }
    }

    /**
     * Removes the menu and the listeners.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.host.parent.off(events.toolbarDropdownOpen, this.onDropdownOpen);
        this.detachMenu();
    }

    private findDropDown(): DropDownButton | null {
        const editor: RichTextEditorUI = this.host.parent;
        const toolbar: { mainToolbar?: { getRenderer(): ToolbarRenderer | null } } | null =
            editor.toolbarModule as unknown as { mainToolbar?: { getRenderer(): ToolbarRenderer | null } };
        const renderer: ToolbarRenderer | null = toolbar && toolbar.mainToolbar ? toolbar.mainToolbar.getRenderer() : null;
        return renderer ? renderer.getDropDown(ITEM_ID) : null;
    }

    private detachMenu(): void {
        if (this.dropDown && !this.dropDown.isDestroyed) {
            this.dropDown.removeEventListener('beforeOpen', this.onBeforeOpen);
            this.dropDown.removeEventListener('beforeClose', this.onBeforeClose);
            this.dropDown.removeEventListener('open', this.onOpen);
        }
        if (this.menu && !this.menu.isDestroyed) {
            this.menu.destroy();
        }
        if (this.menuHost) {
            detach(this.menuHost);
        }
        this.menu = null;
        this.menuHost = null;
        this.dropDown = null;
    }

    private buildItems(): MenuItemModel[] {
        this.actions = {};
        this.selectionOnly = [];
        this.seq = 0;
        const configured: AIQuickAction[] = this.host.parent.aiAssistSettings.quickActions;
        const list: AIQuickAction[] = configured === null || configured === undefined ?
            defaultQuickActions(this.host.parent.localeObj) : configured;
        return this.toMenuItems(list);
    }

    private toMenuItems(list: AIQuickAction[]): MenuItemModel[] {
        return list.map((action: AIQuickAction): MenuItemModel => {
            if (action.separator) {
                return { separator: true };
            }
            const id: string = this.host.parent.element.id + '_ai_' + (action.id || 'action' + (++this.seq));
            this.actions[id as string] = action;
            if (action.context === 'Selection' && !(action.items && action.items.length)) {
                this.selectionOnly.push(id);
            }
            const item: MenuItemModel = { id: id, text: action.text || '', iconCss: action.iconCss || '' };
            if (action.items && action.items.length) {
                item.items = this.toMenuItems(action.items);
            }
            return item;
        });
    }

    private onSelect(args: MenuEventArgs): void {
        const item: MenuItemModel = args.item;
        if (!item || (item.items && item.items.length)) {
            return;
        }
        const action: AIQuickAction = this.actions[item.id as string];
        if (this.dropDown && this.isOpen()) {
            this.dropDown.toggle();
        }
        if (action) {
            this.host.runQuickAction(action);
        }
    }

    private isOpen(): boolean {
        const popup: HTMLElement | null = this.menuHost ? closest(this.menuHost, '.e-popup') as HTMLElement : null;
        return !!popup && popup.classList.contains('e-popup-open');
    }

    /**
     * Enables the selection-only items when the editor has a selection.
     *
     * @returns {void}
     */
    private onBeforeOpen = (): void => {
        if (this.menu && this.selectionOnly.length) {
            const hasSelection: boolean = !!readSelection(this.host.parent).text;
            this.menu.enableItems(this.selectionOnly, hasSelection, true);
        }
    };

    /**
     * Focuses the first enabled item when the popup opens.
     *
     * @returns {void}
     */
    private onOpen = (): void => {
        const first: HTMLElement | null = this.menuHost ? this.menuHost.querySelector('.e-menu-item:not(.e-disabled)') as HTMLElement : null;
        if (first) {
            first.focus();
        }
    };

    /**
     * Keeps the dropdown open while the user works in a submenu: the Menu shows submenus in
     * popups outside the dropdown popup, which the dropdown would read as an outside click.
     *
     * @param {BeforeOpenCloseMenuEventArgs} args - Close arguments.
     * @returns {void}
     */
    private onBeforeClose = (args: BeforeOpenCloseMenuEventArgs | OpenCloseMenuEventArgs): void => {
        const e: Event = (args as BeforeOpenCloseMenuEventArgs).event;
        if (!e || e.type === 'keydown') {
            return;
        }
        const target: Element = ((e as FocusEvent).relatedTarget || e.target) as Element;
        if (target && target.nodeType === 1 && (closest(target, '.' + CLS_MENU_POPUP) || closest(target, '.' + CLS_AI_QUICK_MENU))) {
            (args as BeforeOpenCloseMenuEventArgs).cancel = true;
        }
    };

    private onDropdownOpen(e: { kind?: string }): void {
        if (e && e.kind === ITEM_ID) {
            this.attach();
        }
    }
}
