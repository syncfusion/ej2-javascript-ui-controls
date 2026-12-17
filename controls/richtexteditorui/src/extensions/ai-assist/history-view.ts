/**
 * History view of the AI Chat panel: a `ListView` of the conversations grouped by day, with
 * search, open, rename, delete and Clear all.
 */

import { L10n, createElement } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { Runtime, ThreadSummary } from '@syncfusion/ej2-interactive-chat';
import { ListView } from '@syncfusion/ej2-lists';
import { Dialog } from '@syncfusion/ej2-popups';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import * as cls from './classes';

/**
 * Item of the History `ListView`.
 *
 * @hidden
 */
export interface AIHistoryItem {
    /** Conversation id. */
    id: string;
    /** Conversation title. */
    text: string;
    /** Day group: Today, Yesterday, Previous 7 days or Older. */
    group: string;
    /** Time and number of messages. */
    meta: string;
    /** Whether the conversation is the current chat. */
    active: boolean;
}

/**
 * Host of the History view: the AI Chat panel.
 *
 * @hidden
 */
export interface AIHistoryHost {
    /** Editor that owns the panel. */
    readonly editor: RichTextEditorUI;
    /** Runtime of the panel. */
    readonly runtime: Runtime;
    /** Locale strings. */
    readonly l10n: L10n;
    /** Whether the conversations are kept by the default browser storage. */
    readonly isBrowserStorage: boolean;
    /**
     * Opens a conversation in the chat view.
     *
     * @param {string} id - Conversation id.
     * @returns {void}
     */
    openThread(id: string): void;
}

const DAY: number = 86400000;

/**
 * Escapes text for HTML.
 *
 * @param {string} text - Text.
 * @returns {string} Escaped text.
 * @hidden
 */
export function escapeHtml(text: string): string {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * The History view.
 *
 * @hidden
 */
export class AIHistoryView {
    /** Root element. */
    public element: HTMLElement;
    /** ListView of the conversations. */
    public list: ListView;
    /** Search input. */
    public search: HTMLInputElement;
    /** Confirmation of Clear all, created the first time it is needed. */
    public confirm: Dialog | null = null;
    /** Id of the conversation being renamed. */
    public renaming: string = '';
    private host: AIHistoryHost;
    private empty: HTMLElement;
    private clearButton: Button;

    /**
     * @param {AIHistoryHost} host - AI Chat panel.
     */
    constructor(host: AIHistoryHost) {
        this.host = host;
        this.render();
    }

    private get l10n(): L10n {
        return this.host.l10n;
    }

    private render(): void {
        const t: (key: string) => string = (key: string): string => this.l10n.getConstant(key);
        this.element = createElement('div', { className: cls.CLS_AI_VIEW + ' ' + cls.CLS_AI_HISTORY + ' ' + cls.CLS_HIDDEN });
        const search: HTMLElement = createElement('div', { className: cls.CLS_AI_HISTORY_SEARCH });
        const group: HTMLElement = createElement('div', { className: 'e-input-group' });
        group.appendChild(createElement('span', { className: 'e-input-group-icon e-icons e-search', attrs: { 'aria-hidden': 'true' } }));
        this.search = createElement('input', {
            className: 'e-input', attrs: { type: 'search', placeholder: t('aiHistorySearch'), 'aria-label': t('aiHistorySearch') }
        }) as HTMLInputElement;
        this.search.addEventListener('input', (): void => this.refresh());
        group.appendChild(this.search);
        search.appendChild(group);
        const listHost: HTMLElement = createElement('div', { className: cls.CLS_AI_HISTORY_LIST });
        listHost.addEventListener('click', (e: MouseEvent): void => this.onClick(e));
        listHost.addEventListener('keydown', (e: KeyboardEvent): void => this.onKeyDown(e));
        this.empty = createElement('p', { className: cls.CLS_AI_HISTORY_EMPTY + ' ' + cls.CLS_HIDDEN });
        const body: HTMLElement = createElement('div', { className: cls.CLS_AI_HISTORY_BODY });
        body.appendChild(listHost);
        body.appendChild(this.empty);
        const footer: HTMLElement = createElement('div', { className: cls.CLS_AI_VIEW_FOOTER });
        const note: HTMLElement = createElement('span', { className: cls.CLS_AI_HISTORY_NOTE });
        note.textContent = this.host.isBrowserStorage ? t('aiSavedInBrowser') : '';
        const clear: HTMLElement = createElement('button', { attrs: { type: 'button' } });
        footer.appendChild(note);
        footer.appendChild(clear);
        this.element.appendChild(search);
        this.element.appendChild(body);
        this.element.appendChild(footer);
        this.clearButton = new Button({
            content: t('aiClearAll'), cssClass: 'e-small ' + cls.CLS_AI_DANGER_BTN, enableRtl: !!this.host.editor.enableRtl
        });
        this.clearButton.appendTo(clear);
        clear.addEventListener('click', (): void => this.openConfirm());
        this.list = new ListView({
            dataSource: [],
            fields: { id: 'id', text: 'text', groupBy: 'group' },
            template: this.template(),
            cssClass: cls.CLS_AI_HISTORY_LISTVIEW,
            enableRtl: !!this.host.editor.enableRtl,
            locale: this.host.editor.locale
        });
        this.list.appendTo(listHost);
    }

    /**
     * Item template: chat icon, title and meta, and the Rename and Delete buttons.
     *
     * @returns {Function} Template.
     */
    private template(): (data: AIHistoryItem) => string {
        const rename: string = this.l10n.getConstant('aiRenameChat');
        const del: string = this.l10n.getConstant('aiDeleteChat');
        const action: (name: string, label: string, icon: string, title: string) => string =
            (name: string, label: string, icon: string, title: string): string =>
                '<button type="button" class="' + name + ' e-btn e-flat e-icon-btn" tabindex="-1" title="' + escapeHtml(label) +
                '" aria-label="' + escapeHtml(label + ': ' + title) + '"><span class="e-btn-icon e-icons ' + icon + '"></span></button>';
        return (data: AIHistoryItem): string =>
            '<div class="' + cls.CLS_AI_HISTORY_ITEM + (data.active ? ' ' + cls.CLS_ACTIVE : '') + '">' +
            '<span class="' + cls.CLS_AI_HISTORY_ITEM_ICON + ' e-icons e-comment-show" aria-hidden="true"></span>' +
            '<span class="' + cls.CLS_AI_HISTORY_ITEM_TEXT + '">' +
            '<span class="' + cls.CLS_AI_HISTORY_ITEM_TITLE + '">' + escapeHtml(data.text) + '</span>' +
            '<span class="' + cls.CLS_AI_HISTORY_ITEM_META + '">' + escapeHtml(data.meta) + '</span></span>' +
            action(cls.CLS_AI_HISTORY_RENAME, rename, 'e-edit', data.text) +
            action(cls.CLS_AI_HISTORY_DELETE, del, 'e-trash', data.text) + '</div>';
    }

    /**
     * Shows the view: clears the search and lists the conversations.
     *
     * @returns {void}
     */
    public show(): void {
        this.search.value = '';
        this.refresh();
        this.search.focus();
    }

    /**
     * Lists the conversations, newest first, grouped as Today, Yesterday, Previous 7 days and Older.
     *
     * @returns {void}
     */
    public refresh(): void {
        const rt: Runtime = this.host.runtime;
        const query: string = this.search.value.trim();
        const saved: ThreadSummary[] = rt.threads.list()
            .filter((t: ThreadSummary): boolean => !t.archived && this.hasMessages(t.id));
        const items: ThreadSummary[] = query ?
            rt.threads.search(query).map((r: { thread: ThreadSummary }): ThreadSummary => r.thread) : saved;
        const active: string = rt.getState().activeThreadId;
        const data: AIHistoryItem[] = items.slice()
            .sort((a: ThreadSummary, b: ThreadSummary): number => (b.updatedAt || 0) - (a.updatedAt || 0))
            .map((t: ThreadSummary): AIHistoryItem => ({
                id: t.id, text: rt.threadTitle(t.id), group: this.groupOf(t.updatedAt), meta: this.metaOf(t), active: t.id === active
            }));
        const toggle: (el: HTMLElement, hidden: boolean) => void = (el: HTMLElement, hidden: boolean): void => {
            el.classList.toggle(cls.CLS_HIDDEN, hidden);
        };
        this.empty.textContent = data.length ? '' : this.l10n.getConstant(query ? 'aiHistoryNoMatch' : 'aiHistoryEmpty');
        toggle(this.empty, !!data.length);
        toggle(this.list.element, !data.length);
        this.clearButton.disabled = !saved.length;
        this.clearButton.dataBind();
        this.renaming = '';
        this.list.dataSource = data as unknown as { [key: string]: Object }[];
        this.list.dataBind();
    }

    private hasMessages(threadId: string): boolean {
        const thread: { rootIds?: string[]; loaded?: boolean } = this.host.runtime.getState().threads[threadId as string];
        return !thread || thread.loaded === false || !!(thread.rootIds && thread.rootIds.length);
    }

    /**
     * Day group of a time.
     *
     * @param {number} time - Time in milliseconds.
     * @returns {string} Group label.
     */
    public groupOf(time: number): string {
        const today: number = this.startOfToday();
        const key: string = time >= today ? 'aiToday' : time >= today - DAY ? 'aiYesterday' :
            time >= today - 7 * DAY ? 'aiPrevious7Days' : 'aiOlder';
        return this.l10n.getConstant(key);
    }

    private startOfToday(): number {
        const start: Date = new Date();
        start.setHours(0, 0, 0, 0);
        return start.getTime();
    }

    /**
     * Meta line of a conversation: the time for today's conversations, and the number of messages.
     *
     * @param {ThreadSummary} t - Conversation.
     * @returns {string} Meta text.
     */
    public metaOf(t: ThreadSummary): string {
        const parts: string[] = [];
        if (t.updatedAt && t.updatedAt >= this.startOfToday()) {
            parts.push(new Date(t.updatedAt).toLocaleTimeString(this.host.editor.locale || undefined, { hour: 'numeric', minute: '2-digit' }));
        }
        const thread: { messages?: { [id: string]: unknown }; loaded?: boolean } = this.host.runtime.getState().threads[t.id];
        if (thread && thread.loaded !== false && thread.messages) {
            const count: number = Object.keys(thread.messages).length;
            parts.push(count === 1 ? this.l10n.getConstant('aiMessageCountOne') :
                this.l10n.getConstant('aiMessageCount').replace('{0}', String(count)));
        }
        return parts.join(' · ');
    }

    private itemOf(target: Element): Element {
        return target.closest('.e-list-item:not(.e-list-group-item)');
    }

    private onClick(e: MouseEvent): void {
        const target: Element = e.target as Element;
        const item: Element = this.itemOf(target);
        if (!item || target.closest('.' + cls.CLS_AI_HISTORY_RENAME_INPUT)) {
            return;
        }
        const id: string = item.getAttribute('data-uid');
        if (target.closest('.' + cls.CLS_AI_HISTORY_DELETE)) {
            this.remove(id);
        } else if (target.closest('.' + cls.CLS_AI_HISTORY_RENAME)) {
            this.startRename(id);
        } else {
            this.host.openThread(id);
        }
    }

    private onKeyDown(e: KeyboardEvent): void {
        if ((e.target as Element).closest('.' + cls.CLS_AI_HISTORY_RENAME_INPUT)) {
            return;
        }
        const item: Element = this.list.element.querySelector('.e-list-item.e-focused:not(.e-list-group-item)');
        if (!item) {
            return;
        }
        const id: string = item.getAttribute('data-uid');
        if (e.key === 'Enter') {
            e.preventDefault();
            this.host.openThread(id);
        } else if (e.key === 'Delete') {
            e.preventDefault();
            this.remove(id);
        } else if (e.key === 'F2') {
            e.preventDefault();
            this.startRename(id);
        }
    }

    private remove(id: string): void {
        this.host.runtime.threads.delete(id);
        this.refresh();
        this.list.element.focus();
    }

    /**
     * Replaces the title of a conversation with an input. Enter or leaving the input saves the
     * name, Escape cancels.
     *
     * @param {string} id - Conversation id.
     * @returns {void}
     */
    public startRename(id: string): void {
        const item: Element = this.list.element.querySelector('.e-list-item[data-uid="' + id + '"]');
        const title: HTMLElement = item ? item.querySelector('.' + cls.CLS_AI_HISTORY_ITEM_TITLE) : null;
        if (!title) {
            return;
        }
        this.renaming = id;
        const input: HTMLInputElement = createElement('input', {
            className: 'e-input ' + cls.CLS_AI_HISTORY_RENAME_INPUT,
            attrs: { type: 'text', 'aria-label': this.l10n.getConstant('aiRenameChat') }
        }) as HTMLInputElement;
        input.value = this.host.runtime.threadTitle(id);
        let done: boolean = false;
        const finish: (save: boolean) => void = (save: boolean): void => {
            if (done) {
                return;
            }
            done = true;
            if (save && input.value.trim()) {
                this.host.runtime.threads.rename(id, input.value.trim());
            }
            this.refresh();
            this.list.element.focus();
        };
        input.addEventListener('keydown', (e: KeyboardEvent): void => {
            e.stopPropagation();
            if (e.key === 'Enter') {
                e.preventDefault();
                finish(true);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                finish(false);
            }
        });
        input.addEventListener('blur', (): void => finish(true));
        title.textContent = '';
        title.appendChild(input);
        input.focus();
        input.select();
    }

    /**
     * Asks before deleting every conversation.
     *
     * @returns {void}
     */
    public openConfirm(): void {
        const t: (key: string) => string = (key: string): string => this.l10n.getConstant(key);
        if (!this.confirm) {
            const host: HTMLElement = createElement('div', { className: cls.CLS_AI_CONFIRM });
            this.element.appendChild(host);
            this.confirm = new Dialog({
                header: t('aiClearAllTitle'),
                content: t('aiClearAllContent'),
                isModal: true,
                visible: false,
                width: '300px',
                target: this.host.editor.element,
                showCloseIcon: false,
                closeOnEscape: true,
                enableRtl: !!this.host.editor.enableRtl,
                buttons: [
                    { buttonModel: { content: t('aiCancel') }, click: (): void => this.confirm.hide() },
                    {
                        buttonModel: { content: t('aiClearAll'), isPrimary: true, cssClass: cls.CLS_AI_DANGER_BTN },
                        click: (): void => this.clearAll()
                    }
                ]
            });
            this.confirm.appendTo(host);
        }
        this.confirm.show();
    }

    /**
     * Deletes every conversation.
     *
     * @returns {void}
     */
    public clearAll(): void {
        this.host.runtime.threads.deleteAll();
        if (this.confirm) {
            this.confirm.hide();
        }
        this.refresh();
    }

    /**
     * Updates the texts after a locale change.
     *
     * @returns {void}
     */
    public updateLocale(): void {
        const t: (key: string) => string = (key: string): string => this.l10n.getConstant(key);
        this.search.placeholder = t('aiHistorySearch');
        this.search.setAttribute('aria-label', t('aiHistorySearch'));
        this.clearButton.content = t('aiClearAll');
        this.clearButton.dataBind();
        (this.element.querySelector('.' + cls.CLS_AI_HISTORY_NOTE) as HTMLElement).textContent =
            this.host.isBrowserStorage ? t('aiSavedInBrowser') : '';
        this.list.template = this.template();
        if (this.confirm) {
            this.confirm.destroy();
            this.confirm = null;
        }
        this.refresh();
    }

    /**
     * Destroys the components of the view.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.confirm) {
            this.confirm.destroy();
            this.confirm = null;
        }
        this.clearButton.destroy();
        this.list.destroy();
    }
}
