/**
 * Comment thread card.
 *
 * Renders one thread as in the Figma "Comments" frames: the quote (sidebar)
 * or the block context, the first message, the replies joined by a vertical
 * Stepper connector, Hide/View replies, the reply box at the end of an open
 * thread, and the inline edit box. Every input is a `CommentInput`.
 * The card never changes comment state; it calls the context callbacks.
 */

import { Browser, EventHandler, L10n, addClass, createElement, detach, removeClass } from '@syncfusion/ej2-base';
import { DropDownButton, ItemModel, MenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { Button } from '@syncfusion/ej2-buttons';
import { Stepper, StepModel } from '@syncfusion/ej2-navigations';
import { CommentAuthor, CommentMessage, CommentUser } from '@syncfusion/ej2-headless-editor';
import { CommentBody } from '../../../controller/interface';
import { CommentRelativeTime, CommentThreadView } from '../interface';
import { getRelativeTime } from '../view-model/comments-view-model';
import { CommentInput } from '../input/comment-input';
import { renderCommentContent } from '../input/comment-content';
import * as cls from '../classes';

/**
 * Per-thread UI state kept by the comments module across re-renders.
 *
 * @hidden
 */
export interface CommentCardState {
    /** Message being edited, or `null`. */
    editingMessageId: string | null;
    /** Replies are collapsed. */
    collapsed: boolean;
    /** Reply typed but not submitted, kept across re-renders of the card. */
    replyDraft: CommentBody | null;
}

/**
 * Services and callbacks the card uses.
 *
 * @hidden
 */
export interface CommentCardContext {
    l10n: L10n;
    enableRtl: boolean;
    lang: string;
    menuViewport?: HTMLElement;
    canModify(): boolean;
    isOwnMessage(authorId: string): boolean;
    getCurrentUser(): CommentUser | null;
    getState(threadId: string): CommentCardState;
    onSelect(threadId: string): void;
    onReply(threadId: string, content: CommentBody): void;
    onEdit(threadId: string, messageId: string, content: CommentBody): void;
    onDelete(threadId: string, messageId: string): void;
    onResolve(threadId: string): void;
    onReopen(threadId: string): void;
    onStateChange(threadId: string): void;
}

/** Block node type to locale key for the block context label. */
const BLOCK_LABEL_KEYS: { [type: string]: string } = {
    paragraph: 'paragraph',
    heading: 'commentBlockHeading',
    image: 'image',
    table: 'table',
    codeBlock: 'codeBlock',
    blockquote: 'blockquote',
    horizontalRule: 'horizontalline',
    callout: 'callout',
    listItem: 'commentBlockListItem',
    taskItem: 'checklist'
};

/**
 * Formats a relative time with the editor locale.
 *
 * @param {L10n} l10n - Locale service.
 * @param {string} iso - ISO timestamp.
 * @returns {string} Localized relative time.
 * @hidden
 */
export function formatRelativeTime(l10n: L10n, iso: string): string {
    const time: CommentRelativeTime = getRelativeTime(iso, new Date());
    switch (time.unit) {
    case 'now':
        return l10n.getConstant('commentJustNow');
    case 'minutes':
        return l10n.getConstant('commentMinutesAgo').replace('{0}', time.value.toString());
    case 'hours':
        return l10n.getConstant('commentHoursAgo').replace('{0}', time.value.toString());
    case 'days':
        return l10n.getConstant('commentDaysAgo').replace('{0}', time.value.toString());
    default:
        return iso ? new Date(iso).toLocaleDateString() : '';
    }
}

/**
 * Builds an avatar: the author picture, or the initials on the author color.
 *
 * @param {CommentAuthor} author - Author or user.
 * @returns {HTMLElement} Avatar element.
 * @hidden
 */
export function createAvatar(author: CommentAuthor | CommentUser | null): HTMLElement {
    const avatar: HTMLElement = createElement('span', { className: cls.CLS_COMMENT_AVATAR, attrs: { 'aria-hidden': 'true' } });
    if (!author) {
        return avatar;
    }
    if (author.avatarUrl) {
        const img: HTMLImageElement = createElement('img', { attrs: { src: author.avatarUrl, alt: '' } }) as HTMLImageElement;
        avatar.appendChild(img);
    } else {
        const parts: string[] = (author.name || '?').trim().split(/\s+/);
        avatar.textContent = (parts[0].charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : '')).toUpperCase();
        if (author.color) {
            avatar.style.backgroundColor = author.color;
        }
    }
    return avatar;
}

/**
 * One thread card.
 *
 * @hidden
 */
export class CommentCard {
    public element: HTMLElement;
    public view: CommentThreadView;
    private context: CommentCardContext;
    private showQuote: boolean;
    private selected: boolean = false;
    private renderKey: string = '';
    private inputs: CommentInput[] = [];
    private menus: DropDownButton[] = [];
    private detachReplyListener: () => void = null;
    private buttons: Button[] = [];
    private stepper: Stepper;

    /**
     * @param {CommentThreadView} view - Thread to render.
     * @param {CommentCardContext} context - Services and callbacks.
     * @param {boolean} showQuote - Shows the commented text (sidebar) or not (popup).
     */
    constructor(view: CommentThreadView, context: CommentCardContext, showQuote: boolean) {
        this.view = view;
        this.context = context;
        this.showQuote = showQuote;
        this.element = createElement('div', {
            className: 'e-card ' + cls.CLS_COMMENT_CARD,
            attrs: { role: 'group', tabindex: '0', 'data-thread-id': view.id }
        });
        if (Browser.isDevice) {
            addClass([this.element], 'e-bigger');
        }
        EventHandler.add(this.element, 'click', this.onClick, this);
        EventHandler.add(this.element, 'keydown', this.onCardKeyDown, this);
        this.render();
    }

    /**
     * Updates the card. Re-renders only when the thread, the permissions or the
     * UI state changed, so a box being typed in keeps its content.
     *
     * @param {CommentThreadView} view - New thread state.
     * @param {boolean} force - Re-renders even if nothing changed.
     * @returns {void}
     */
    public update(view: CommentThreadView, force?: boolean): void {
        this.view = view;
        if (force || this.computeKey() !== this.renderKey) {
            this.render();
        }
    }

    /**
     * Applies or clears the Selected state.
     *
     * @param {boolean} selected - Selected flag.
     * @returns {void}
     */
    public setSelected(selected: boolean): void {
        this.selected = selected;
        if (selected) {
            addClass([this.element], cls.CLS_COMMENT_CARD_SELECTED);
            this.element.setAttribute('aria-current', 'true');
        } else {
            removeClass([this.element], cls.CLS_COMMENT_CARD_SELECTED);
            this.element.removeAttribute('aria-current');
        }
    }

    /**
     * Focuses the open reply or edit box.
     *
     * @returns {void}
     */
    public focusFirstInput(): void {
        const input: CommentInput = this.inputs.length ? this.inputs[0] : null;
        if (input) {
            input.focus();
        }
    }

    /**
     * Destroys the card and its controls.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.clearControls();
        EventHandler.remove(this.element, 'click', this.onClick);
        EventHandler.remove(this.element, 'keydown', this.onCardKeyDown);
        if (this.element.parentNode) {
            detach(this.element);
        }
    }

    // ── Render ────────────────────────────────────────────────

    private computeKey(): string {
        const view: CommentThreadView = this.view;
        const state: CommentCardState = this.context.getState(view.id);
        const messages: string[] = (view.root ? [view.root] : []).concat(view.replies).map((m: CommentMessage): string =>
            m.id + ':' + (m.updatedAt || m.createdAt));
        return [view.status, view.kind, view.blockType, view.quote, view.isOrphaned, messages.join(','),
            state.editingMessageId, state.collapsed, this.context.canModify()].join('|');
    }

    private render(): void {
        this.clearControls();
        const view: CommentThreadView = this.view;
        const l10n: L10n = this.context.l10n;
        this.renderKey = this.computeKey();
        if (view.status === 'resolved') {
            addClass([this.element], cls.CLS_COMMENT_CARD_RESOLVED);
        } else {
            removeClass([this.element], cls.CLS_COMMENT_CARD_RESOLVED);
        }
        this.element.setAttribute('aria-label', (view.root ? view.root.author.name + ': ' : '') + (view.quote || ''));
        this.setSelected(this.selected);
        this.renderContext();
        if (view.status === 'resolved') {
            this.element.appendChild(createElement('div', {
                className: cls.CLS_COMMENT_RESOLVED_BADGE,
                innerHTML: '<span class="e-icons e-comment-resolve"></span>'
            }));
            (this.element.lastChild as HTMLElement).appendChild(document.createTextNode(l10n.getConstant('commentResolvedLabel')));
        }
        if (view.root) {
            this.element.appendChild(this.renderMessage(view.root, true));
        }
        this.renderReplies();
        if (this.context.canModify() && view.status === 'open' && view.root) {
            this.renderReplyBox();
        }
    }

    private renderContext(): void {
        const view: CommentThreadView = this.view;
        const l10n: L10n = this.context.l10n;
        if (view.kind === 'block' && view.blockType !== 'paragraph' && view.blockType !== 'heading') {
            const context: HTMLElement = createElement('div', { className: cls.CLS_COMMENT_BLOCK_CONTEXT });
            const key: string = BLOCK_LABEL_KEYS[view.blockType];
            const label: string = key ? l10n.getConstant(key) : (view.blockType || '');
            context.appendChild(createElement('span', { className: 'e-rte-comment-block-type' }));
            (context.lastChild as HTMLElement).textContent = label;
            if (view.quote && view.blockType !== 'image' && view.blockType !== 'table') {
                const snippet: HTMLElement = createElement('span', { className: 'e-rte-comment-block-snippet' });
                snippet.textContent = view.quote;
                context.appendChild(snippet);
            }
            this.element.appendChild(context);
        } else if (this.showQuote && view.quote) {
            const quote: HTMLElement = createElement('div', { className: cls.CLS_COMMENT_QUOTE });
            quote.textContent = view.quote;
            this.element.appendChild(quote);
        }
        if (view.isOrphaned) {
            const note: HTMLElement = createElement('div', { className: 'e-rte-comment-orphaned' });
            note.textContent = l10n.getConstant('commentOrphaned');
            this.element.appendChild(note);
        }
    }

    private renderMessage(message: CommentMessage, isRoot: boolean): HTMLElement {
        const context: CommentCardContext = this.context;
        const l10n: L10n = context.l10n;
        const state: CommentCardState = context.getState(this.view.id);
        const own: boolean = context.isOwnMessage(message.author.id);
        const canModify: boolean = context.canModify();
        const element: HTMLElement = createElement('div', {
            className: cls.CLS_COMMENT_MESSAGE + (isRoot ? ' e-rte-comment-root' : ''),
            attrs: { 'data-message-id': message.id }
        });
        const header: HTMLElement = createElement('div', { className: cls.CLS_COMMENT_MESSAGE_HEADER });
        header.appendChild(createAvatar(message.author));
        const author: HTMLElement = createElement('span', { className: cls.CLS_COMMENT_AUTHOR });
        author.textContent = message.author.name;
        header.appendChild(author);
        const time: HTMLElement = createElement('span', {
            className: cls.CLS_COMMENT_TIME,
            attrs: { 'data-comment-date': new Date(message.createdAt).toLocaleString() }
        });
        time.textContent = formatRelativeTime(l10n, message.createdAt);
        header.appendChild(time);
        if (message.updatedAt && message.updatedAt !== message.createdAt) {
            const edited: HTMLElement = createElement('span', { className: 'e-rte-comment-edited' });
            edited.textContent = '(' + l10n.getConstant('commentEdited') + ')';
            header.appendChild(edited);
        }
        if (canModify) {
            header.appendChild(this.renderMenu(message, isRoot, own));
        }
        element.appendChild(header);
        if (state.editingMessageId === message.id && own && canModify) {
            const input: CommentInput = new CommentInput({
                l10n: l10n,
                placeholder: l10n.getConstant('commentPlaceholder'),
                mode: 'confirm',
                value: message.content as CommentBody,
                autoFocus: true,
                enableRtl: context.enableRtl,
                lang: context.lang,
                cssClass: 'e-rte-comment-edit-input',
                onSubmit: (content: CommentBody): void => {
                    state.editingMessageId = null;
                    context.onEdit(this.view.id, message.id, content);
                    this.render();
                },
                onCancel: (): void => {
                    state.editingMessageId = null;
                    this.render();
                    this.element.focus();
                }
            });
            this.inputs.push(input);
            element.appendChild(input.element);
        } else {
            const body: HTMLElement = createElement('div', { className: cls.CLS_COMMENT_BODY });
            renderCommentContent(body, message.content as CommentBody);
            element.appendChild(body);
        }
        return element;
    }

    /**
     * Renders the reply box at the end of an open thread. Its Cancel and Reply buttons show while it has focus.
     *
     * @returns {void}
     */
    private renderReplyBox(): void {
        const l10n: L10n = this.context.l10n;
        const state: CommentCardState = this.context.getState(this.view.id);
        const reply: CommentInput = new CommentInput({
            l10n: l10n,
            placeholder: l10n.getConstant('replyPlaceholder'),
            mode: 'confirm',
            value: state.replyDraft,
            enableRtl: this.context.enableRtl,
            lang: this.context.lang,
            cssClass: 'e-rte-comment-reply-input',
            cancelLabel: l10n.getConstant('commentCancel'),
            submitLabel: l10n.getConstant('commentReply'),
            onChange: (): void => {
                state.replyDraft = reply.isEmpty() ? null : reply.getContent();
            },
            onSubmit: (content: CommentBody): void => {
                state.replyDraft = null;
                state.collapsed = false;
                this.context.onReply(this.view.id, content);
                this.render();
            },
            onCancel: (): void => {
                state.replyDraft = null;
                reply.clear();
                detach(actions);
                this.element.focus();
            },
            onEscape: (): void => {
                state.replyDraft = null;
                reply.clear();
                detach(actions);
                this.element.focus();
            }
        });
        const actions: HTMLElement = this.bindReplyActions(reply);
        this.inputs.push(reply);
        this.element.appendChild(reply.element);
    }

    private renderMenu(message: CommentMessage, isRoot: boolean, own: boolean): HTMLElement {
        const l10n: L10n = this.context.l10n;
        const items: ItemModel[] = [];
        if (own) {
            items.push({ id: 'edit', text: l10n.getConstant('commentEdit'), iconCss: 'e-icons e-edit' });
        }
        if (this.view.status === 'open') {
            items.push({ id: 'resolve', text: l10n.getConstant('commentResolve'), iconCss: 'e-icons e-comment-resolve' });
        } else {
            items.push({ id: 'reopen', text: l10n.getConstant('commentReopen'), iconCss: 'e-icons e-comment-reopen' });
        }
        if (own) {
            items.push({ separator: true });
            items.push({ id: 'delete', text: l10n.getConstant('commentDelete'), iconCss: 'e-icons e-trash' });
        }
        const button: HTMLButtonElement = createElement('button', {
            className: cls.CLS_COMMENT_MENU,
            attrs: { type: 'button', 'aria-label': l10n.getConstant('commentMoreOptions'), title: l10n.getConstant('commentMoreOptions') }
        }) as HTMLButtonElement;
        const menu: DropDownButton = new DropDownButton({
            items: items,
            iconCss: 'e-icons e-more-horizontal-1',
            cssClass: 'e-caret-hide e-flat e-rte-comment-menu-popup e-rte-ui-dropdown-popup e-rte-ui-elements',
            enableRtl: this.context.enableRtl,
            select: (args: MenuEventArgs): void => {
                this.onMenuSelect(args.item.id, message, isRoot);
            }
        });
        menu.appendTo(button);
        if (this.context.menuViewport) {
            menu.dropDown.viewPortElement = this.context.menuViewport;
        }
        EventHandler.add(button, 'click', (e: MouseEvent): void => {
            e.stopPropagation();
        }, this);
        this.menus.push(menu);
        return button;
    }

    private onMenuSelect(id: string, message: CommentMessage, isRoot: boolean): void {
        const state: CommentCardState = this.context.getState(this.view.id);
        switch (id) {
        case 'edit':
            state.editingMessageId = message.id;
            this.render();
            this.focusFirstInput();
            break;
        case 'resolve':
            this.context.onResolve(this.view.id);
            break;
        case 'reopen':
            this.context.onReopen(this.view.id);
            break;
        case 'delete':
            this.context.onDelete(this.view.id, isRoot && this.view.root ? this.view.root.id : message.id);
            break;
        }
    }

    private renderReplies(): void {
        const view: CommentThreadView = this.view;
        if (!view.replies.length) {
            return;
        }
        const l10n: L10n = this.context.l10n;
        const state: CommentCardState = this.context.getState(view.id);
        if (!state.collapsed) {
            const container: HTMLElement = createElement('nav', {
                className: cls.CLS_COMMENT_REPLIES,
                attrs: { 'aria-label': l10n.getConstant('commentReplies') }
            });
            this.element.appendChild(container);
            const messages: HTMLElement[] = view.replies.map((reply: CommentMessage): HTMLElement => this.renderMessage(reply, false));
            this.renderStepper(container, messages);
        }
        const toggle: HTMLButtonElement = createElement('button', {
            className: cls.CLS_COMMENT_TOGGLE_REPLIES,
            attrs: { type: 'button', 'aria-expanded': state.collapsed ? 'false' : 'true' }
        }) as HTMLButtonElement;
        const control: Button = new Button({
            content: l10n.getConstant(state.collapsed ? 'commentViewReplies' : 'commentHideReplies'),
            iconCss: 'e-icons ' + (state.collapsed ? 'e-chevron-down' : 'e-chevron-up'),
            cssClass: 'e-flat e-small'
        });
        control.appendTo(toggle);
        this.buttons.push(control);
        EventHandler.add(toggle, 'click', (e: MouseEvent): void => {
            e.stopPropagation();
            state.collapsed = !state.collapsed;
            this.render();
            this.context.onStateChange(view.id);
        }, this);
        this.element.appendChild(toggle);
    }

    /**
     * Renders the replies as a read-only vertical Stepper: each step is one
     * reply, and the Stepper connector draws the line that joins them.
     * Falls back to a plain list with a CSS connector if the Stepper cannot render.
     *
     * @param {HTMLElement} container - Container.
     * @param {HTMLElement[]} messages - Rendered replies.
     * @returns {void}
     */
    private renderStepper(container: HTMLElement, messages: HTMLElement[]): void {
        const steps: StepModel[] = messages.map((): StepModel => ({ cssClass: cls.CLS_COMMENT_REPLY_STEP }));
        try {
            this.stepper = new Stepper({
                steps: steps,
                orientation: 'Vertical',
                readOnly: true,
                linear: false,
                activeStep: messages.length - 1,
                enableRtl: this.context.enableRtl,
                cssClass: 'e-rte-comment-stepper',
                template: (): string => '<div class="e-rte-comment-step-host"></div>'
            });
            this.stepper.appendTo(container);
            const hosts: NodeListOf<HTMLElement> = container.querySelectorAll('.e-rte-comment-step-host');
            if (hosts.length !== messages.length) {
                throw new Error('Stepper template hosts not rendered');
            }
            for (let i: number = 0; i < hosts.length; i++) {
                hosts[i as number].appendChild(messages[i as number]);
            }
        } catch (e) {
            // A Stepper that failed before rendering has no element to destroy.
            if (this.stepper && this.stepper.element) {
                this.stepper.destroy();
            }
            this.stepper = null;
            container.innerHTML = '';
            addClass([container], 'e-rte-comment-replies-plain');
            for (let i: number = 0; i < messages.length; i++) {
                const step: HTMLElement = createElement('div', { className: cls.CLS_COMMENT_REPLY_STEP });
                step.appendChild(messages[i as number]);
                container.appendChild(step);
            }
        }
    }

    // ── Events ──────────────────────────────────────────────────────────

    private onClick(e: MouseEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        if (target.closest('button, input, a, .' + cls.CLS_COMMENT_INPUT + ', .e-dropdown-popup')) {
            return;
        }
        this.context.onSelect(this.view.id);
    }

    private onCardKeyDown(e: KeyboardEvent): void {
        if (e.target === this.element && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            this.context.onSelect(this.view.id);
        }
    }

    /**
     * Shows the reply Cancel and Reply buttons while the reply box has focus, and hides them
     * on a click outside the box while it is empty. Text keeps them shown.
     *
     * @param {CommentInput} reply - Reply box.
     * @returns {HTMLElement} Its action buttons.
     */
    private bindReplyActions(reply: CommentInput): HTMLElement {
        const actions: HTMLElement = reply.element.querySelector('.' + cls.CLS_COMMENT_INPUT_ACTIONS);
        const onOutsideDown: (e: MouseEvent) => void = (e: MouseEvent): void => {
            if (!reply.element.contains(e.target as Node) && reply.isEmpty()) {
                detach(actions);
            }
        };
        detach(actions);
        EventHandler.add(reply.element, 'focusin', (): void => {
            if (!actions.parentNode) {
                reply.element.appendChild(actions);
            }
        }, this);
        document.addEventListener('mousedown', onOutsideDown);
        this.detachReplyListener = (): void => {
            document.removeEventListener('mousedown', onOutsideDown);
        };
        return actions;
    }

    private clearControls(): void {
        if (this.detachReplyListener) {
            this.detachReplyListener();
            this.detachReplyListener = null;
        }
        for (let i: number = 0; i < this.inputs.length; i++) {
            this.inputs[i as number].destroy();
        }
        this.inputs = [];
        for (let i: number = 0; i < this.menus.length; i++) {
            this.menus[i as number].destroy();
        }
        this.menus = [];
        for (let i: number = 0; i < this.buttons.length; i++) {
            this.buttons[i as number].destroy();
        }
        this.buttons = [];
        if (this.stepper) {
            this.stepper.destroy();
            this.stepper = null;
        }
        this.element.innerHTML = '';
    }
}
