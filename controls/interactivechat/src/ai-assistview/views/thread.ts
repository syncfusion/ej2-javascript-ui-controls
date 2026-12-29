/**
 * Thread views (docs/ai-assistview/03-views.md §2): Thread.Root, Viewport, Messages, Welcome, Suggestion,
 * ScrollToLatest, DateSeparator, LoadingSkeleton and Footer. Owns message-action delegation for its messages.
 */
import { Context } from './context';
import { Menu, MenuItem, Floating } from './menu';
import { ComposerView } from './composer';
import { userMessage, assistantMessage, MessageUiState, FeedbackDraft } from './message';
import { h, icon, button, clear, setChildren, isTouch, reducedMotion } from '../dom/util';
import { ScrollController, Indicator } from '../dom/scroll-controller';
import {
    RuntimeState, ThreadState, MessageNode, StarterPrompt, Segment, Source, ToolPart, Attachment,
    MessagePart, Part, QuestionPart, PlanPart, PlanItem, UiPart, UiField, DiffPart,
    PermissionMode, FilePart
} from '../core/types';
import { activePath, siblingsOf, messageText, segmentsText } from '../core/thread';
import { dayKey, longDate, greetingPeriod, resolveSource, menuStamp, previewKind } from '../core/format';
import { isSafeUrl } from '../core/security';
import { downloadUrl } from './overlays';
import { ApprovalDecision, ApprovalDetails } from '../core/transport';
import { QuestionDraft, PlanDraft, planCard, checkpointRow } from './agentic';

interface Rendered {
    node: MessageNode;
    el: HTMLElement;
    sig: string;
}

interface CheckpointPreview {
    later: number;
    hasCode: boolean;
    files: { path: string; added?: number; removed?: number }[];
    tooOld: number;
    composerChanged?: boolean;
    optionsAvailable?: boolean;
}

/**
 * File part matching a generated-file card.
 *
 * @param {MessageNode} n - Message.
 * @param {HTMLElement} card - `.e-assist-file` element.
 * @returns {FilePart} Part, or null.
 */
function filePartFromCard(n: MessageNode, card: HTMLElement): FilePart {
    if (!card || !n) {
        return null;
    }
    const name: string = card.getAttribute('data-file-name') || (card.querySelector('.e-assist-file-text b') || { textContent: '' }).textContent;
    const files: FilePart[] = (n.parts || []).filter((p: MessagePart): boolean => p.type === 'file') as FilePart[];
    for (let i: number = 0; i < files.length; i++) {
        if (files[i as number].name === name) {
            return files[i as number];
        }
    }
    return null;
}

export class ThreadView {
    public readonly element: HTMLElement;
    public composer: ComposerView;
    public scroll: ScrollController;
    private ctx: Context;
    private menu: Menu;
    private viewport: HTMLElement;
    private messagesEl: HTMLElement;
    private spacer: HTMLElement;
    private latestBtn: HTMLElement;
    private suggestionsEl: HTMLElement;
    private suggestionsHeaderEl: HTMLElement = null;
    private disclaimerRow: HTMLElement;
    private disclaimerEl: HTMLElement;
    private modeBtn: HTMLElement;
    private modeName: HTMLElement;
    private footer: HTMLElement;
    private footerSlot: HTMLElement;
    /** Pending frame that waits for a `footerTemplate` selector's element to be mounted. */
    private footerFrame: number = 0;
    /** Frames waited so far for the `footerTemplate` selector; reset once it renders. */
    private footerWaits: number = 0;
    private heading: HTMLElement;
    private rendered: { [id: string]: Rendered } = {};
    private ui: MessageUiState = { open: {}, editing: null, feedbackOpen: null, copied: null, drafts: {}, forms: {}, templates: {} };
    private argsTimers: { [id: string]: number } = {};
    /** Sticky plan progress above the prompt input. */
    private planDock: HTMLElement;
    private planCardEl: HTMLElement;
    private planDockSig: string = '';
    /** "Branched from" banners by thread id. */
    private forkBanners: { [threadId: string]: HTMLElement } = {};
    private uiVersion: number = 0;
    private lastThread: ThreadState = null;
    private lastRunning: boolean = false;
    private lastEmpty: boolean = null;
    private lastSpeaking: string = null;
    /** Phase and pending input of the last rendered run. */
    private lastWait: string = '';
    /** Run-anywhere flag and selected model of the last render. */
    private lastEnv: string = '';
    /** Pending branch of the last render, so the banner appears without another state change. */
    private lastPending: string = '';
    private quoteBtn: Floating;
    private hoverTimer: number = 0;
    private unsubs: (() => void)[] = [];
    private selHandler: () => void;
    private pointerUp: () => void;
    /** Alt+Q quotes the selected answer text (keyboard alternative to the floating button). */
    private quoteKey: (e: KeyboardEvent) => void;
    /** True while the pointer is pressed in the messages (a selection is being made). */
    private selecting: boolean = false;
    private selTimer: number = 0;
    /** Text of the finished selection, captured when the Quote button is shown. */
    private quoteText: string = '';
    /** Id of the answer the selection was made in. */
    private quoteSource: string = null;
    private highlightTimer: number = 0;
    private copyTimer: number = 0;
    private starterSig: string = '';
    /** View-options signature, so a header change refreshes starters without a runtime state change. */
    private viewSig: string = '';
    private rewindHost: HTMLElement;
    private rewindSelectedId: string = '';
    private rewindScope: 'both' | 'code' | 'chat' = 'both';
    private rewindPreviews: { [id: string]: CheckpointPreview } = {};
    private rewindLoading: boolean = false;
    private rewindBusy: boolean = false;
    private rewindError: string = '';
    private rewindCurrentId: string = '';
    private rewindCodeCurrentId: string = '';
    private rewindConfirmComposer: boolean = false;
    private rewindPointsSig: string = '';
    private rewindSnapshotSig: string = '';
    private rewindPreviewToken: number = 0;
    private rewindOpener: HTMLElement = null;

    /** Conversation this view shows. Unset views follow the focused conversation. */
    public threadId: string = null;

    constructor(ctx: Context, menu: Menu) {
        this.ctx = ctx;
        this.menu = menu;
        const t: Context['t'] = ctx.t;
        this.messagesEl = h('div', 'e-assist-thread-messages');
        this.spacer = h('div', 'e-assist-thread-spacer');
        this.viewport = h('div', 'e-assist-thread-viewport', { role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions', tabindex: '0' },
                          [h('div', 'e-assist-thread-column', null, [this.messagesEl, this.spacer])]);
        this.latestBtn = h('button', 'e-assist-scroll-latest', { type: 'button', hidden: true, 'data-assist-tip-pos': 'top' });
        this.composer = new ComposerView(ctx, menu);
        this.composer.ownerThread = (): string => this.threadId;
        this.composer.onRewind = (id: string): void => this.openRewind(id);
        this.suggestionsEl = h('div', 'e-assist-suggestions', { hidden: true, role: 'group', 'aria-label': ctx.t('suggestions.starters') });
        this.disclaimerEl = h('p', 'e-assist-disclaimer');
        this.modeBtn = this.composer.permissionModeButton;
        this.modeName = this.modeBtn.querySelector('.e-assist-permission-mode-name') as HTMLElement;
        this.disclaimerRow = h('div', 'e-assist-disclaimer-row', null, [this.disclaimerEl]);
        this.planDock = h('div', 'e-assist-plan-dock', { hidden: true, role: 'status', 'aria-label': t('plan.dock') });
        this.planCardEl = h('div', 'e-assist-footer-plan', { hidden: true });
        this.footerSlot = this.composerSlot();
        this.footer = h('div', 'e-assist-thread-footer', null, [h('div', 'e-assist-thread-footer-inner', null, [
            this.latestBtn, this.planCardEl, this.planDock, this.composer.bannerElement, this.footerSlot,
            this.suggestionsEl, this.disclaimerRow
        ])]);
        this.heading = h('h2', 'e-assist-sr-only', { tabindex: '-1' }, [t('a11y.thread')]);
        this.element = h('section', 'e-assist-thread', { 'aria-label': t('a11y.thread') }, [this.heading, this.viewport, this.footer]);
        // A real button (Enter and Space activate it) that also answers Alt+Q while a selection is offered.
        this.quoteBtn = new Floating(ctx.portal, 'e-assist-btn e-assist-quote-btn e-assist-pop', { 'data-size': 'sm', type: 'button',
            'aria-keyshortcuts': 'Alt+Q' }, 'button');
        this.quoteBtn.element.appendChild(icon('quote', 'sm'));
        this.quoteBtn.element.appendChild(document.createTextNode(t('composer.quoteInReply')));
        this.scroll = new ScrollController({
            viewport: this.viewport, spacer: this.spacer,
            findMessage: (id: string): HTMLElement => this.rendered[id as string] ? this.rendered[id as string].el : null,
            lastAssistant: (): HTMLElement => {
                const list: NodeListOf<Element> = this.messagesEl.querySelectorAll('.e-assist-message[data-role="assistant"]');
                return list.length ? list[list.length - 1] as HTMLElement : null;
            },
            isRunning: (): boolean => this.isRunningHere(),
            hasMessages: (): boolean => !!this.messagesEl.querySelector('.e-assist-message'),
            onIndicator: (s: Indicator): void => this.renderLatest(s),
            enabled: (): boolean => this.scrollButtonEnabled()
        }, this.messagesEl);
        this.bind();
        this.update(ctx.runtime.getState(), true);
    }

    private scrollButtonEnabled(): boolean {
        return this.ctx.scrollToBottomEnabled ? this.ctx.scrollToBottomEnabled() : this.ctx.view().enableScrollToBottom !== false;
    }

    /**
     * Applies an approval decision from a shortcut or the destructive-tool dialog.
     * A destructive tool is not approved unless `fromDialog` is true.
     *
     * @param {string} toolCallId - Tool call id.
     * @param {string} decision - allow_once, always_allow, or deny.
     * @param {boolean} fromDialog - True when the destructive dialog sent the decision.
     * @returns {boolean} True when a decision was applied.
     */
    public decideApproval(toolCallId: string, decision: string, fromDialog?: boolean): boolean {
        const messageNode: MessageNode = this.messageWithTool(toolCallId);
        const part: ToolPart = messageNode ? findTool(messageNode.parts, toolCallId) : null;
        if (!part || part.status !== 'awaiting') {
            return false;
        }
        if (part.destructive && decision !== 'deny' && !fromDialog) {
            return false;
        }
        const details: ApprovalDetails = {};
        if (decision !== 'deny' && this.ui.forms['args:' + toolCallId]) {
            const text: string = this.ui.drafts['args:' + toolCallId] !== undefined ? String(this.ui.drafts['args:' + toolCallId]) : null;
            if (text !== null) {
                try {
                    details.args = JSON.parse(text);
                } catch (err) {
                    this.ctx.toast(this.ctx.t('tool.argsInvalid'), 'err');
                    return false;
                }
            }
        }
        this.forgetForms(['args:' + toolCallId, 'deny:' + toolCallId]);
        this.ctx.runtime.thread.approve(toolCallId, decision as ApprovalDecision, details);
        this.focusNextDecision(messageNode.id, [toolCallId]);
        return true;
    }

    /**
     * Focuses the pending inline approval, or Deny when a destructive dialog is open.
     *
     * @param {string} toolCallId - Optional tool call id.
     * @returns {boolean} True when focus moved.
     */
    public focusApproval(toolCallId?: string): boolean {
        const id: string = toolCallId || '';
        const deny: HTMLElement = this.element.querySelector(id ?
            '[data-assist-action="approve"][data-decision="deny"][data-id="' + id + '"]' :
            '[data-assist-action="approve"][data-decision="deny"]') as HTMLElement;
        if (deny) {
            deny.focus();
            return true;
        }
        const plan: HTMLElement = this.element.querySelector('[data-assist-action="plan-approve"]') as HTMLElement;
        if (plan) {
            plan.focus();
            return true;
        }
        return false;
    }

    private hasDestructiveApproval(n: MessageNode): boolean {
        return !!(n && n.parts && n.parts.some((p: MessagePart): boolean =>
            p.type === 'tool' && (p as ToolPart).status === 'awaiting' && !!(p as ToolPart).destructive));
    }

    private messageWithTool(toolCallId: string): MessageNode {
        const runtimeState: RuntimeState = this.ctx.runtime.paneState(this.threadId || this.ctx.runtime.getState().activeThreadId);
        const thread: { messages: { [id: string]: MessageNode } } = runtimeState.threads[runtimeState.activeThreadId];
        if (!thread) {
            return null;
        }
        const ids: string[] = Object.keys(thread.messages);
        for (let index: number = 0; index < ids.length; index++) {
            const messageNode: MessageNode = thread.messages[ids[index as number]];
            if (findTool(messageNode.parts, toolCallId)) {
                return messageNode;
            }
        }
        return null;
    }

    private isRunningHere(): boolean {
        const activeId: string = this.ctx.runtime.getState().activeThreadId;
        const runtimeState: RuntimeState = this.ctx.runtime.paneState(this.threadId || activeId);
        return !!runtimeState.run && runtimeState.run.threadId === runtimeState.activeThreadId;
    }

    // ------------------------------------------------------------- events

    private bind(): void {
        const rt: Context['runtime'] = this.ctx.runtime;
        this.element.addEventListener('focusin', (): void => this.focusThisPane());
        this.messagesEl.addEventListener('click', (e: MouseEvent): void => this.onClick(e));
        this.messagesEl.addEventListener('submit', (e: Event): void => this.onSubmit(e));
        this.messagesEl.addEventListener('keydown', (e: KeyboardEvent): void => this.onKeydown(e));
        this.messagesEl.addEventListener('input', (e: Event): void => this.captureDraft(e.target as HTMLElement));
        this.messagesEl.addEventListener('change', (e: Event): void => this.captureDraft(e.target as HTMLElement));
        this.planDock.addEventListener('click', (e: Event): void => {
            if ((e.target as HTMLElement).closest('[data-assist-action="show-plan"]')) {
                this.revealPlan();
            }
        });
        this.planCardEl.addEventListener('click', (e: MouseEvent): void => this.onClick(e));
        this.planCardEl.addEventListener('input', (e: Event): void => this.captureDraft(e.target as HTMLElement));
        this.planCardEl.addEventListener('change', (e: Event): void => this.captureDraft(e.target as HTMLElement));
        this.planCardEl.addEventListener('keydown', (e: KeyboardEvent): void => this.onKeydown(e));
        this.messagesEl.addEventListener('mouseover', (e: MouseEvent): void => this.onHover(e, true));
        this.messagesEl.addEventListener('mouseout', (e: MouseEvent): void => this.onHover(e, false));
        this.messagesEl.addEventListener('focusin', (e: FocusEvent): void => this.onHover(e as {} as MouseEvent, true));
        this.messagesEl.addEventListener('focusout', (e: FocusEvent): void => this.onHover(e as {} as MouseEvent, false));
        this.suggestionsEl.addEventListener('click', (e: Event): void => {
            const element2: HTMLElement = (e.target as HTMLElement).closest('[data-index]') as HTMLElement;
            if (element2 && element2.parentNode === this.suggestionsEl) {
                this.sendStarter(this.starters()[+element2.getAttribute('data-index')]);
            }
        });
        this.suggestionsEl.addEventListener('keydown', (e: KeyboardEvent): void => {
            if (e.key !== 'Enter' || e.shiftKey) {
                return;
            }
            const element3: HTMLElement = (e.target as HTMLElement).closest('[data-index]') as HTMLElement;
            if (element3 && element3.parentNode === this.suggestionsEl && element3.tagName !== 'BUTTON') {
                e.preventDefault();
                this.sendStarter(this.starters()[+element3.getAttribute('data-index')]);
            }
        });
        this.latestBtn.addEventListener('click', (): void => {
            if (!this.scrollButtonEnabled()) {
                return;
            }
            rt.emit('scrollToLatest', { from: this.scroll.indicator });
            this.scroll.jump();
        });
        this.modeBtn.addEventListener('click', (): void => this.openPermissionModes());
        this.viewport.addEventListener('scroll', (): void => {
            this.ctx.hideCitation();
            this.ctx.hideStat();
        }, { passive: true } as AddEventListenerOptions);
        this.quoteBtn.element.addEventListener('mousedown', (e: Event): void => e.preventDefault());
        this.quoteBtn.element.addEventListener('click', (): void => this.quoteSelection());
        this.quoteBtn.element.addEventListener('keydown', (e: KeyboardEvent): void => {
            if (e.key === 'Escape') {
                e.preventDefault();
                // The button had focus; it goes to the prompt input instead of the page.
                this.quoteBtn.close();
                this.focusComposer();
            }
        });
        this.quoteKey = (e: KeyboardEvent): void => {
            if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'q' || e.key === 'Q' || e.code === 'KeyQ') && this.quoteBtn.isOpen && this.quoteText) {
                e.preventDefault();
                this.quoteSelection();
            }
        };
        document.addEventListener('keydown', this.quoteKey);
        // The Quote button appears when a selection is finished (pointer released or keyboard selection settled),
        // not on every change while dragging.
        this.messagesEl.addEventListener('mousedown', (): void => {
            this.selecting = true;
            this.quoteBtn.close();
        });
        this.pointerUp = (): void => {
            if (this.selecting) {
                this.selecting = false;
                setTimeout((): void => this.onSelection(), 0);
            }
        };
        document.addEventListener('mouseup', this.pointerUp);
        this.selHandler = (): void => {
            if (this.selecting) {
                return;
            }
            clearTimeout(this.selTimer);
            this.selTimer = window.setTimeout((): void => this.onSelection(), 200);
        };
        document.addEventListener('selectionchange', this.selHandler);
        this.unsubs.push(rt.on('revealQuote', (n: string, p: { messageId?: string; text?: string; threadId?: string }): void => {
            if (this.eventMatchesPane(p.threadId)) {
                this.revealQuote(p.messageId, p.text);
            }
        }));
        this.unsubs.push(rt.on('anchor', (n: string, p: { messageId?: string; threadId?: string }): void => {
            if (!this.eventMatchesPane(p.threadId)) {
                return;
            }
            this.flushRender();
            this.scroll.anchor(String(p.messageId));
        }));
        const finished: (n: string, p: { threadId?: string }) => void = (_name: string, p: { threadId?: string }): void => {
            if (!this.eventMatchesPane(p.threadId)) {
                return;
            }
            this.flushRender();
            this.scroll.runFinished();
        };
        this.unsubs.push(rt.on('runComplete', finished));
        this.unsubs.push(rt.on('runCancelled', finished));
        this.unsubs.push(rt.on('runError', (name: string, p: { threadId?: string }): void => {
            if (this.eventMatchesPane(p.threadId)) {
                setTimeout((): void => finished(name, p), 0);
            }
        }));
    }

    private eventMatchesPane(threadId?: string): boolean {
        const id: string = this.threadId || this.ctx.runtime.getState().activeThreadId;
        return !threadId || threadId === id;
    }

    /**
     * Raises `itemClicked` for a built-in button that was configured as a toolbar item (it carries the item id).
     *
     * @param {HTMLElement} b - Action button.
     * @param {MessageNode} n - Message.
     * @param {Event} e - Click.
     * @returns {void}
     */
    private raiseConfiguredClick(b: HTMLElement, n: MessageNode, e: Event): boolean {
        const id: string = b && (b.getAttribute('data-assist-custom') || b.getAttribute('data-assist-action'));
        if (!id) {
            return true;
        }
        return this.ctx.customItemClick(n.role, id, n, e) !== false;
    }

    private messageOf(el: HTMLElement): MessageNode {
        const art: HTMLElement = el.closest('.e-assist-message') as HTMLElement;
        if (!art) {
            return null;
        }
        const state: RuntimeState = this.ctx.runtime.getState();
        const threadState: ThreadState = state.threads[this.threadId || state.activeThreadId];
        return threadState ? threadState.messages[art.getAttribute('data-id')] || null : null;
    }

    private bump(): void {
        this.uiVersion++;
        this.update(this.ctx.runtime.getState(), true);
    }

    private onClick(e: MouseEvent): void {
        this.focusThisPane();
        const target: HTMLElement = e.target as HTMLElement;
        const link: HTMLAnchorElement = target.closest('a[href]') as HTMLAnchorElement;
        if (link && this.messagesEl.contains(link)) {
            e.preventDefault();
            this.ctx.openLink(link.getAttribute('href'));
            return;
        }
        const custom: HTMLElement = target.closest('[data-assist-custom]') as HTMLElement;
        if (custom && !custom.hasAttribute('data-assist-action')) {
            const messageNode: MessageNode = this.messageOf(custom);
            if (messageNode) {
                this.ctx.customItemClick(messageNode.role, custom.getAttribute('data-assist-custom'), messageNode, e);
            }
            return;
        }
        const b: HTMLElement = target.closest('[data-assist-action]') as HTMLElement;
        const citation: HTMLElement = target.closest('.e-assist-citation') as HTMLElement;
        const rt: Context['runtime'] = this.ctx.runtime;
        const n: MessageNode = this.messageOf(b || citation || target) || this.footerPlanMessage(b);
        if (citation && n) {
            this.ctx.hideCitation();
            this.ctx.openSources(n, +citation.getAttribute('data-assist-source-index'));
            return;
        }
        const attachmentElement: HTMLElement = target.closest('.e-assist-attachment') as HTMLElement;
        if (attachmentElement && n && !target.closest('button')) {
            const attachment: Attachment = (n.attachedFiles || []).filter((item: Attachment): boolean =>
                item.localId === attachmentElement.getAttribute('data-id'))[0];
            if (attachment && this.ctx.attachmentClick) {
                this.ctx.attachmentClick(attachment, e);
            }
            return;
        }
        if (!b) {
            return;
        }
        const action: string = b.getAttribute('data-assist-action');
        if (this.blockAction(b, action)) {
            return;
        }
        if (action === 'cancel-fork') {
            if (this.ctx.cancelFork) {
                this.ctx.cancelFork();
            } else {
                rt.threads.cancelFork();
            }
            return;
        }
        if (action === 'goto-fork-source') {
            const src: string = b.getAttribute('data-thread');
            if (rt.getState().threads[src as string]) {
                rt.threads.switchTo(src);
                rt.thread.showMessage(b.getAttribute('data-id'));
            } else {
                this.ctx.toast(this.ctx.t('toast.sourceMissing'));
            }
            return;
        }
        if (this.rewindAction(b, action)) {
            return;
        }
        if (!n) {
            return;
        }
        if (this.agenticAction(b, action, n)) {
            return;
        }
        const t: Context['t'] = this.ctx.t;
        switch (action) {
        case 'copy':
            if (!this.raiseConfiguredClick(b, n, e)) {
                break;
            }
            this.ctx.copy(messageText(n)).then((ok: boolean): void => {
                if (ok) {
                    // Only the copied message (and one shown as copied before) renders again.
                    const before: string = this.ui.copied;
                    this.ui.copied = n.id;
                    this.invalidate(before && before !== n.id ? [before, n.id] : [n.id]);
                    clearTimeout(this.copyTimer);
                    this.copyTimer = window.setTimeout((): void => {
                        const shown: string = this.ui.copied;
                        this.ui.copied = null;
                        if (shown) {
                            this.invalidate([shown]);
                        }
                    }, 1600);
                    rt.emit('copy', { target: 'message', role: n.role });
                }
            });
            break;
        case 'edit':
            if (this.raiseConfiguredClick(b, n, e)) {
                this.startEdit(n.id);
            }
            break;
        case 'edit-cancel': this.cancelEdit(n.id); break;
        case 'branch': {
            const state: RuntimeState = rt.getState();
            const thread: ThreadState = state.threads[this.threadId || state.activeThreadId];
            const sib: string[] = siblingsOf(thread, n);
            const itemIndex: number = sib.indexOf(n.id) + Number(b.getAttribute('data-dir'));
            if (rt.isRunning()) {
                this.ctx.toast(t('toast.stopToSwitchBranch'));
                return;
            }
            rt.thread.selectBranch(n.id, itemIndex);
            this.flushRender();
            const shown: string = sib[itemIndex as number];
            const r: Rendered = this.rendered[shown as string];
            const btn: HTMLElement = r ? r.el.querySelector('[data-assist-action="branch"][data-dir="' + b.getAttribute('data-dir') + '"]') as HTMLElement : null;
            if (btn && !(btn as HTMLButtonElement).disabled) {
                btn.focus();
            } else if (r) {
                const other: HTMLElement = r.el.querySelector('[data-assist-action="branch"]:not([disabled])') as HTMLElement;
                if (other) {
                    other.focus();
                }
            }
            break;
        }
        case 'reload':
            if (this.raiseConfiguredClick(b, n, e)) {
                rt.thread.reload(n.id);
            }
            break;
        case 'retry': rt.thread.retry(n.id); break;
        case 'continue': rt.thread.continue(n.id); break;
        case 'resend': rt.thread.resend(n.id); break;
        case 'speak':
            if (this.raiseConfiguredClick(b, n, e)) {
                this.ctx.speak(n);
            }
            break;
        case 'feedback-positive':
            if (!this.raiseConfiguredClick(b, n, e)) {
                break;
            }
            // Any open feedback form closes (also one on another answer).
            this.closeFeedback();
            rt.thread.setFeedback(n.id, n.feedback === 'positive' ? null : 'positive');
            if (n.feedback !== 'positive') {
                this.ctx.toast(t('feedback.thanks'), 'ok');
            }
            break;
        case 'feedback-negative':
            if (!this.raiseConfiguredClick(b, n, e)) {
                break;
            }
            if (n.feedback === 'negative') {
                this.closeFeedback();
                rt.thread.setFeedback(n.id, null);
            } else if (this.ui.feedbackOpen === n.id) {
                // A second click closes the form without rating.
                this.closeFeedback();
            } else {
                const prev: string = this.ui.feedbackOpen;
                this.ui.feedbackOpen = n.id;
                // Only the answer that opens the form and the one whose form closes are rendered again.
                this.invalidate(prev ? [prev, n.id] : [n.id]);
                const chip: HTMLElement = this.rendered[n.id] ? this.rendered[n.id].el.querySelector('.e-assist-feedback .e-assist-chip') as HTMLElement : null;
                if (chip) {
                    chip.focus();
                }
            }
            break;
        case 'feedback-reason': {
            const draft: FeedbackDraft = this.feedbackDraft(n.id);
            const reason: string = b.getAttribute('data-reason');
            const on: boolean = draft.reasons.indexOf(reason) < 0;
            draft.reasons = on ? draft.reasons.concat([reason]) : draft.reasons.filter((r: string): boolean => r !== reason);
            b.setAttribute('aria-pressed', String(on));
            break;
        }
        case 'feedback-cancel': this.closeFeedback(); this.focusAction(n.id, 'feedback-negative'); break;
        case 'toggle-part': {
            const key: string = b.getAttribute('data-key');
            const cur: boolean = b.getAttribute('aria-expanded') === 'true';
            this.ui.open[key as string] = !cur;
            this.scroll.pauseFollow();
            // Toggled in place: a re-render would rebuild the message and the follow scroll would jump to the bottom.
            if (!this.togglePart(b, !cur)) {
                this.bump();
            }
            const again: HTMLElement = this.planCardEl.querySelector('[data-assist-action="toggle-part"][data-key="' + key + '"]') as HTMLElement;
            if (again) {
                again.focus();
            }
            break;
        }
        case 'approve': {
            const decision: ApprovalDecision = b.getAttribute('data-decision') as ApprovalDecision;
            const id: string = b.getAttribute('data-id');
            const part: ToolPart = findTool(n.parts, id);
            const details: ApprovalDetails = {};
            if (decision !== 'deny' && this.ui.forms['args:' + id]) {
                const text: string = this.ui.drafts['args:' + id] !== undefined ? String(this.ui.drafts['args:' + id]) : null;
                if (text !== null) {
                    try {
                        details.args = JSON.parse(text);
                    } catch (err) {
                        this.ctx.toast(t('tool.argsInvalid'), 'err');
                        return;
                    }
                }
            }
            if (decision === 'deny' && this.ui.drafts['deny:' + id]) {
                details.reason = String(this.ui.drafts['deny:' + id]);
            }
            this.forgetForms(['args:' + id, 'deny:' + id]);
            rt.thread.approve(id, decision, details);
            this.focusNextDecision(n.id, [id]);
            if (decision === 'always_allow' && part) {
                const child: { name: string } = rt.connector(part.server) || { name: part.server };
                this.ctx.toast(t('tool.alwaysAllowToast', { connector: child.name, tool: part.tool }), 'ok');
            }
            break;
        }
        case 'sources': this.ctx.openSources(n); break;
        case 'open-image': {
            const img: HTMLImageElement = b.querySelector('img');
            if (img) {
                this.ctx.openImage(img.src, img.alt);
            }
            break;
        }
        case 'open-file':
        case 'preview-file': {
            if (b.getAttribute('data-assist-action') === 'download' || (e && (e.target as HTMLElement).closest('[data-assist-action="download"]'))) {
                break;
            }
            const card: HTMLElement = (b.classList.contains('e-assist-file') ? b : b.closest('.e-assist-file')) as HTMLElement;
            const part: FilePart = filePartFromCard(n, card);
            if (!part) {
                this.ctx.toast(t('file.expired'));
                break;
            }
            const kind: string = previewKind(part.name, part.mimeType);
            if (kind === 'browser') {
                const link: string = part.url || '';
                if (!link || !isSafeUrl(link)) {
                    this.ctx.toast(t('file.expired'));
                } else {
                    this.ctx.openLink(link);
                }
                break;
            }
            if (part.url) {
                if (b && typeof b.focus === 'function') {
                    b.focus();
                }
                this.ctx.openFilePreview(part);
            } else {
                this.ctx.toast(t('file.expired'));
            }
            break;
        }
        case 'download': {
            const url: string = b.getAttribute('data-url');
            const name: string = b.getAttribute('data-name') || '';
            if (!url) {
                this.ctx.toast(t('file.expired'));
            } else if (/^https?:/i.test(url)) {
                this.ctx.openLink(url);
                rt.emit('fileDownload', { name: name });
            } else {
                downloadUrl(url, name);
                rt.emit('fileDownload', { name: name });
            }
            break;
        }
        case 'follow-up':
            rt.thread.append(b.getAttribute('data-text'), { tools: rt.getState().composer.tools });
            break;
        case 'details': this.ctx.showStat(b, 'usage', n.id, true); break;
        default: break;
        }
    }

    /**
     * Actions of approvals, questions, plans, generated interfaces, diffs, checkpoints and branches.
     *
     * @param {HTMLElement} b - Clicked action element.
     * @param {string} action - Value of `data-assist-action`.
     * @param {MessageNode} n - Message of the element.
     * @returns {boolean} True when the action was handled here.
     */
    private agenticAction(b: HTMLElement, action: string, n: MessageNode): boolean {
        const rt: Context['runtime'] = this.ctx.runtime;
        const t: Context['t'] = this.ctx.t;
        const id: string = b.getAttribute('data-id');
        switch (action) {
        case 'edit-args': {
            // Edit arguments opens the editor; its Cancel (same action) closes it and drops the edit.
            const open: boolean = !this.ui.forms['args:' + id];
            this.toggleForm('args:' + id, open);
            this.focusIn(n.id, open ? '[data-assist-draft="args:' + id + '"]' : '[data-assist-action="edit-args"][data-id="' + id + '"]');
            return true;
        }
        case 'deny-open': this.toggleForm('deny:' + id, true); this.focusIn(n.id, '[data-assist-draft="deny:' + id + '"]'); return true;
        case 'deny-cancel': this.toggleForm('deny:' + id, false); this.focusIn(n.id, '[data-assist-action="deny-open"][data-id="' + id + '"]'); return true;
        case 'approve-all': {
            const decision: ApprovalDecision = b.getAttribute('data-decision') as ApprovalDecision;
            if (decision !== 'deny' && (b.hasAttribute('disabled') || this.hasDestructiveApproval(n))) {
                return true;
            }
            rt.thread.approveAll(decision);
            this.focusComposer();
            return true;
        }
        case 'action-decide': rt.thread.decideAction(id, b.getAttribute('data-allow') === 'true'); this.focusNextDecision(n.id, [id]); return true;
        case 'question-option': {
            const q: QuestionPart = findPart(n.parts, (p: MessagePart): boolean => p.type === 'question' && (p as QuestionPart).questionId === id) as QuestionPart;
            if (!q) {
                return true;
            }
            const opt: string = b.getAttribute('data-option');
            const d: QuestionDraft = this.questionDraft(id);
            if (!q.multiSelect) {
                if (!q.allowText) {
                    rt.thread.answer(id, { selected: [opt] });
                    this.focusComposer();
                    return true;
                }
                d.selected = d.selected[0] === opt ? [] : [opt];
            } else {
                d.selected = d.selected.indexOf(opt) > -1 ? d.selected.filter((x: string): boolean => x !== opt) : d.selected.concat([opt]);
            }
            this.bump();
            this.focusIn(n.id, '[data-assist-action="question-option"][data-option="' + opt + '"]');
            return true;
        }
        case 'question-submit': {
            const data: QuestionDraft = this.questionDraft(id);
            if (data.selected.length || (data.text || '').trim()) {
                rt.thread.answer(id, { selected: data.selected, text: (data.text || '').trim() || undefined });
                delete this.ui.drafts['q:' + id];
                this.focusComposer();
            }
            return true;
        }
        case 'question-skip': rt.thread.answer(id, null); delete this.ui.drafts['q:' + id]; this.focusComposer(); return true;
        case 'plan-approve': {
            const mode: string = b.getAttribute('data-mode');
            rt.thread.decidePlan(id, mode === 'auto' || mode === 'manual' ? { approved: true, mode: mode } : { approved: true });
            this.focusComposer();
            return true;
        }
        case 'plan-edit': {
            const open: boolean = !this.ui.forms['plan:' + id];
            if (open) {
                const plan: PlanPart = this.planOf(n, id);
                this.ui.drafts['plan:' + id] = { items: plan ? plan.items.map((it: PlanItem): string => it.text) : [], feedback: '' } as PlanDraft;
            }
            this.toggleForm('plan:' + id, open);
            this.focusPlan(n.id, open ? '.e-assist-plan-edit input' : '[data-assist-action="plan-edit"]');
            return true;
        }
        case 'plan-add-step': {
            const data2: PlanDraft = this.ui.drafts['plan:' + id] as PlanDraft;
            if (data2) {
                data2.items.push('');
                this.bump();
                this.focusPlan(n.id, '.e-assist-plan-edit li:last-child input');
            }
            return true;
        }
        case 'plan-remove-step': {
            const d: PlanDraft = this.ui.drafts['plan:' + id] as PlanDraft;
            if (d) {
                const at: number = +b.getAttribute('data-index');
                d.items.splice(at, 1);
                this.bump();
                // The step that moved into its place, else the new last step, else Add step.
                this.focusPlan(n.id, d.items.length ? '.e-assist-plan-edit li:nth-child(' + (Math.min(at, d.items.length - 1) + 1) + ') input' :
                    '[data-assist-action="plan-add-step"]');
            }
            return true;
        }
        case 'plan-save': {
            const data3: PlanDraft = this.ui.drafts['plan:' + id] as PlanDraft;
            const plan: PlanPart = this.planOf(n, id);
            if (data3 && plan) {
                // Blank steps are dropped; a step keeps its id when its text is unchanged (each id once); new steps get unused ids.
                const used: { [id: string]: boolean } = {};
                let next: number = 0;
                const items: PlanItem[] = data3.items.map((x: string): string => String(x || '').trim()).filter((x: string): boolean => !!x)
                    .map((text: string): PlanItem => {
                        const same: PlanItem = plan.items.filter((it: PlanItem): boolean => !used[it.id] && it.text === text)[0];
                        let itemId: string = same ? same.id : null;
                        while (!itemId ||
                            (!same && (used[itemId as string] || plan.items.some((it: PlanItem): boolean => it.id === itemId)))) {
                            itemId = 'u' + (++next);
                        }
                        used[itemId as string] = true;
                        return { id: itemId, text: text, status: 'pending' };
                    });
                this.forgetForms(['plan:' + id]);
                rt.thread.decidePlan(id, { approved: true, items: items, feedback: data3.feedback || undefined });
                this.focusComposer();
            }
            return true;
        }
        case 'plan-reject': {
            const open: boolean = !this.ui.forms['planReject:' + id];
            this.toggleForm('planReject:' + id, open);
            this.focusPlan(n.id, open ? '[data-assist-draft="planReject:' + id + '"]' : '[data-assist-action="plan-reject"][data-id="' + id + '"]');
            return true;
        }
        case 'plan-reject-confirm': {
            const feedback: string = this.ui.drafts['planReject:' + id] ? String(this.ui.drafts['planReject:' + id]) : undefined;
            this.forgetForms(['planReject:' + id]);
            rt.thread.decidePlan(id, { approved: false, feedback: feedback });
            this.focusComposer();
            return true;
        }
        case 'ui-action': {
            const uiId: string = b.getAttribute('data-ui') || (b.closest('[data-ui]') ? b.closest('[data-ui]').getAttribute('data-ui') : '');
            this.submitUi(n, uiId, b.getAttribute('data-action'));
            return true;
        }
        case 'diff-mode': {
            const key: string = b.getAttribute('data-key');
            this.ui.open[key + ':split'] = b.getAttribute('data-mode') === 'split';
            this.bump();
            return true;
        }
        case 'diff-expand': {
            // The "hidden lines" button goes away: focus moves to the expanded diff.
            const key: string = b.getAttribute('data-key');
            this.ui.open[key + ':all'] = true;
            this.bump();
            this.focusIn(n.id, '.e-assist-diff-body[data-key="' + key + '"]');
            this.scroll.contentChanged();
            return true;
        }
        case 'diff-copy': {
            const box: HTMLElement = b.closest('.e-assist-diff') as HTMLElement;
            const diffId: string = box ? box.getAttribute('data-id') : null;
            const card: HTMLElement = b.closest('[data-tool-call-id]') as HTMLElement;
            let after: string = null;
            if (diffId) {
                const d: DiffPart = findPart(n.parts, (p: MessagePart): boolean => p.type === 'diff' && (p as DiffPart).diffId === diffId) as DiffPart;
                after = d ? d.after : null;
            } else if (card) {
                const tp: ToolPart = findTool(n.parts, card.getAttribute('data-tool-call-id'));
                after = tp && tp.result ? tp.result.after as string : null;
            }
            if (after !== null && after !== undefined) {
                this.ctx.copy(after, t('code.copied')).then((ok: boolean): void => {
                    if (ok) {
                        rt.emit('copy', { target: 'diff' });
                    }
                });
            }
            return true;
        }
        case 'diff-accept':
        case 'diff-reject': rt.thread.decideDiff(n.id, id, action === 'diff-accept'); this.focusComposer(); return true;
        case 'checkpoint-restore': {
            this.openCheckpointFromMarker(n, id, b);
            return true;
        }
        case 'fork': this.ctx.fork(n.id); return true;
        case 'message-menu': this.messageMenu(b, n); return true;
        case 'show-branches': this.ctx.openBranches(); return true;
        default: return false;
        }
    }

    private restoreSelectedCheckpoint(confirmComposer?: boolean): void {
        const selected: { id: string; snapshotId: string } = this.checkpointPoints()
            .filter((point: { id: string; snapshotId: string }): boolean => point.id === this.rewindSelectedId)[0];
        const preview: CheckpointPreview = this.rewindPreviews[this.rewindSelectedId as string];
        const hasCode: boolean = preview ? preview.hasCode : !!(selected && selected.snapshotId);
        if (!selected || selected.id === this.rewindCurrentId || this.rewindBusy ||
            (this.rewindScope !== 'chat' && !hasCode)) {
            return;
        }
        const scope: 'both' | 'code' | 'chat' = this.rewindScope === 'both' && !hasCode ? 'chat' : this.rewindScope;
        this.rewindBusy = true;
        this.rewindError = '';
        this.renderRewindPanel();
        this.ctx.runtime.thread.rewind(selected.id, scope, confirmComposer).then((result: {
            ok: boolean; confirmRequired?: boolean; optionsUnavailable?: boolean
        }): void => {
            this.rewindBusy = false;
            if (result.confirmRequired) {
                this.rewindConfirmComposer = true;
                this.renderRewindPanel();
                this.focusRewindAction('[data-assist-action="rewind-confirm-composer"]');
                return;
            }
            if (!result.ok) {
                this.rewindConfirmComposer = false;
                this.rewindError = this.ctx.t(result.optionsUnavailable ? 'rewind.optionsUnavailable' : 'rewind.restoreFailed');
                this.renderRewindPanel();
                return;
            }
            this.rewindConfirmComposer = false;
            if (scope === 'code') {
                this.rewindCodeCurrentId = selected.id;
            } else {
                this.rewindCodeCurrentId = '';
            }
            this.openRewind('');
        }, (): void => {
            this.rewindBusy = false;
            this.rewindConfirmComposer = false;
            this.rewindError = this.ctx.t('rewind.restoreFailed');
            this.renderRewindPanel();
        });
    }

    /** Focus to apply when the element appears (`focusIn` before the render that creates it). */
    private focusRequest: { messageId: string; selector: string } = null;

    /**
     * Message that owns the plan mounted above the footer.
     *
     * @param {HTMLElement} el - Clicked element.
     * @returns {MessageNode} Message, or null.
     */
    private footerPlanMessage(el: HTMLElement): MessageNode {
        if (!el || !this.planCardEl.contains(el)) {
            return null;
        }
        const found: { message: MessageNode; plan: PlanPart; index: number } = this.latestPlan(this.ctx.runtime.getState());
        return found ? found.message : null;
    }

    /**
     * Focuses a control on the footer plan card, then in the message if the card is still there.
     *
     * @param {string} messageId - Message id.
     * @param {string} selector - Element selector.
     * @returns {void}
     */
    private focusPlan(messageId: string, selector: string): void {
        const element: HTMLElement = this.planCardEl.querySelector(selector) as HTMLElement;
        if (element) {
            element.focus();
            return;
        }
        this.focusIn(messageId, selector);
    }

    private planOf(n: MessageNode, planId: string): PlanPart {
        return findPart(n.parts, (p: MessagePart): boolean => p.type === 'plan' && (p as PlanPart).planId === planId) as PlanPart;
    }

    private questionDraft(id: string): QuestionDraft {
        const key: string = 'q:' + id;
        const data: QuestionDraft = (this.ui.drafts[key as string] as QuestionDraft) || { selected: [], text: '' };
        this.ui.drafts[key as string] = data;
        return data;
    }

    private toggleForm(key: string, open: boolean): void {
        this.ui.forms[key as string] = open;
        if (!open) {
            delete this.ui.drafts[key as string];
        }
        this.bump();
        this.scroll.contentChanged();
    }

    private forgetForms(keys: string[]): void {
        for (const key2 of keys) {
            delete this.ui.forms[key2 as string];
            delete this.ui.drafts[key2 as string];
        }
    }

    /**
     * Focuses an element of a message after a re-render.
     *
     * @param {string} messageId - Message id.
     * @param {string} selector - Element selector.
     * @returns {void}
     */
    /**
     * Opens or closes a disclosure without rebuilding the message, so the viewport stays where it is.
     *
     * @param {HTMLElement} trigger - The disclosure trigger that was clicked.
     * @param {boolean} open - Whether the disclosure should be open.
     * @returns {boolean} True when the body was toggled in place.
     */
    private togglePart(trigger: HTMLElement, open: boolean): boolean {
        const root: HTMLElement = trigger.parentElement;
        const body: HTMLElement = root ? root.querySelector(':scope > .e-assist-activity-body, :scope > .e-assist-reasoning-content, :scope > .e-assist-tool-body') as HTMLElement : null;
        if (!root || !body) {
            return false;
        }
        const id: string = body.id || ('e-assist-part-' + String(trigger.getAttribute('data-key') || '').replace(/[^\w-]/g, '-'));
        if (!body.id) {
            body.id = id;
        }
        trigger.setAttribute('aria-expanded', String(open));
        if (open) {
            trigger.setAttribute('aria-controls', id);
            body.removeAttribute('hidden');
        } else {
            trigger.removeAttribute('aria-controls');
            body.setAttribute('hidden', '');
        }
        root.setAttribute('data-open', open ? 'true' : '');
        if (!open) {
            root.removeAttribute('data-open');
        }
        return true;
    }

    private focusIn(messageId: string, selector: string): void {
        const result: Rendered = this.rendered[messageId as string];
        const element: HTMLElement = result ? result.el.querySelector(selector) as HTMLElement : null;
        if (element) {
            element.focus();
            this.focusRequest = null;
        } else {
            // The element appears with the next render (runtime state changes render later).
            this.focusRequest = { messageId: messageId, selector: selector };
        }
    }

    /**
     * After an approval decision removed the focused box: focuses the first button of the next approval of the message, or the
     * prompt input when none is left.
     *
     * @param {string} messageId - Message id.
     * @param {string[]} decided - Ids just decided (their boxes are still rendered until the next frame).
     * @returns {void}
     */
    private focusNextDecision(messageId: string, decided: string[]): void {
        const result2: Rendered = this.rendered[messageId as string];
        const next: HTMLElement = result2 ? (Array.prototype.slice.call(result2.el.querySelectorAll(
            '[data-assist-action="approve"]:not([data-decision="deny"]), [data-assist-action="action-decide"][data-allow="true"]')) as HTMLElement[])
            .filter((el: HTMLElement): boolean => decided.indexOf(el.getAttribute('data-id')) < 0 && !(el as HTMLButtonElement).disabled)[0] : null;
        if (next) {
            this.focusIn(messageId, '[data-assist-action="' + next.getAttribute('data-assist-action') + '"][data-id="' + next.getAttribute('data-id') + '"]');
        } else {
            this.focusComposer();
        }
    }

    /**
     * Moves focus to the prompt input after a decision removed the focused control (Submit, Skip, Approve, Accept, …).
     *
     * @returns {void}
     */
    private focusComposer(): void {
        this.focusRequest = null;
        if (!isTouch()) {
            this.composer.focus();
        }
    }

    /**
     * Selector of the focused control inside the messages, so the same control gets focus back after a re-render.
     *
     * @returns {string} Selector, or null when focus is elsewhere.
     */
    private focusedSelector(): string {
        const a: HTMLElement = document.activeElement as HTMLElement;
        if (!a || !this.messagesEl.contains(a)) {
            return null;
        }
        const names: string[] = ['data-assist-action', 'data-assist-draft', 'data-id', 'data-option', 'data-decision', 'data-mode', 'data-key',
            'data-index', 'data-field', 'data-dir', 'data-action', 'data-ui', 'data-reason'];
        const parts: string[] = [];
        for (const count of names) {
            const text: string = a.getAttribute(count);
            if (text !== null) {
                parts.push('[' + count + '="' + text.replace(/["\\]/g, '\\$&') + '"]');
            }
        }
        if (!parts.length) {
            return null;
        }
        const msg: Element = a.closest('.e-assist-message[data-id]');
        return (msg ? '.e-assist-message[data-id="' + msg.getAttribute('data-id') + '"] ' : '') + a.tagName.toLowerCase() + parts.join('');
    }

    /**
     * After a render: applies a pending focus request, otherwise gives focus back to the control that had it.
     *
     * @param {string} before - Selector of the control focused before the render.
     * @returns {void}
     */
    private restoreFocus(before: string): void {
        const req: { messageId: string; selector: string } = this.focusRequest;
        if (req) {
            const result: Rendered = this.rendered[req.messageId];
            const el: HTMLElement = result ? result.el.querySelector(req.selector) as HTMLElement : null;
            if (el) {
                this.focusRequest = null;
                if (document.activeElement !== el) {
                    el.focus({ preventScroll: true } as FocusOptions);
                }
                return;
            }
        }
        const element: Element = document.activeElement;
        if (before && (!element || element === document.body || !document.body.contains(element))) {
            const el: HTMLElement = this.messagesEl.querySelector(before) as HTMLElement;
            if (el) {
                el.focus({ preventScroll: true } as FocusOptions);
            }
        }
    }

    /**
     * Keeps unsent input of interactive parts (`data-assist-draft`) so re-renders never lose it.
     *
     * @param {HTMLElement} el - Input, textarea or select that changed.
     * @returns {void}
     */
    private captureDraft(el: HTMLElement): void {
        const key: string = el && el.getAttribute ? el.getAttribute('data-assist-draft') : null;
        if (!key) {
            return;
        }
        const input: HTMLInputElement = el as HTMLInputElement;
        const field: string = el.getAttribute('data-field');
        const drafts: { [key: string]: unknown } = this.ui.drafts;
        if (/^feedback:/.test(key)) {
            this.feedbackDraft(key.slice(9)).comment = input.value;
        } else if (/^q:/.test(key)) {
            const data: QuestionDraft = this.questionDraft(key.slice(2));
            data.text = input.value;
            const card: Element = el.closest('.e-assist-question');
            const submit: HTMLButtonElement = card ? card.querySelector('[data-assist-action="question-submit"]') as HTMLButtonElement : null;
            if (submit) {
                submit.disabled = !data.selected.length && !data.text.trim();
            }
        } else if (/^plan:/.test(key)) {
            const data2: PlanDraft = drafts[key as string] as PlanDraft;
            if (data2 && field === 'item') {
                data2.items[+el.getAttribute('data-index')] = input.value;
            } else if (data2 && field === 'feedback') {
                data2.feedback = input.value;
            }
        } else if (/^ui:/.test(key)) {
            const values: { [id: string]: unknown } = (drafts[key as string] as { [id: string]: unknown }) || {};
            if (input.type === 'checkbox' && el.closest('.e-assist-field-choices')) {
                const boxes: HTMLInputElement[] = Array.prototype.slice.call(el.closest('fieldset').querySelectorAll('input[type="checkbox"]'));
                values[field as string] = boxes.filter((x: HTMLInputElement): boolean => x.checked)
                    .map((x: HTMLInputElement): string => x.value);
            } else if (input.type === 'checkbox') {
                values[field as string] = input.checked;
            } else if (input.type === 'radio') {
                if (input.checked) {
                    values[field as string] = input.value;
                }
            } else if (input.type === 'number') {
                values[field as string] = input.value === '' ? null : +input.value;
            } else {
                values[field as string] = input.value;
            }
            drafts[key as string] = values;
        } else {
            drafts[key as string] = input.value;
            if (/^args:/.test(key)) {
                this.announceArgs(el, key.slice(5), input.value);
            }
        }
    }

    /**
     * Updates the argument editor status after typing settles. Invalid JSON is assertive; a change is polite.
     *
     * @param {HTMLElement} el - Argument textarea.
     * @param {string} id - Tool call id.
     * @param {string} text - Current draft.
     * @returns {void}
     */
    private announceArgs(el: HTMLElement, id: string, text: string): void {
        const status: HTMLElement = el.parentElement ? el.parentElement.querySelector('[data-assist-args-status]') as HTMLElement : null;
        if (!status) {
            return;
        }
        const timers: { [id: string]: number } = this.argsTimers || (this.argsTimers = {});
        if (timers[id as string]) {
            window.clearTimeout(timers[id as string]);
        }
        timers[id as string] = window.setTimeout((): void => {
            let valid: boolean = true;
            try {
                JSON.parse(text);
            } catch (err) {
                valid = false;
            }
            el.setAttribute('aria-invalid', valid ? 'false' : 'true');
            status.setAttribute('role', valid ? 'status' : 'alert');
            status.textContent = valid ? this.ctx.t('tool.argsChanged') : this.ctx.t('tool.argsInvalid');
        }, 400);
    }

    /**
     * Submits a generated card or form: checks required fields, then sends the choice.
     *
     * @param {MessageNode} n - Message.
     * @param {string} uiId - Interface id.
     * @param {string} actionId - Chosen action (empty: the first one).
     * @returns {void}
     */
    private submitUi(n: MessageNode, uiId: string, actionId: string): void {
        const userNode: UiPart = findPart(n.parts, (p: MessagePart): boolean => p.type === 'ui' && (p as UiPart).uiId === uiId) as UiPart;
        if (!userNode) {
            return;
        }
        const spec: UiPart['spec'] = userNode.spec || { type: 'card' };
        const actions: { id: string; url?: string }[] = spec.actions && spec.actions.length ? spec.actions : [{ id: 'submit' }];
        const action: { id: string; url?: string } = actions.filter((a: { id: string }): boolean => a.id === actionId)[0] || actions[0];
        const values: { [id: string]: unknown } = {};
        for (const flag of spec.fields || []) {
            values[flag.id] = flag.value;
        }
        Object.assign(values, userNode.values || {}, (this.ui.drafts['ui:' + uiId] as {}) || {});
        if (!action.url) {
            const missing: UiField = (spec.fields || []).filter((flag: UiField): boolean => flag.required &&
                (values[flag.id] === undefined || values[flag.id] === null || values[flag.id] === '' || values[flag.id] === false ||
                 (Array.isArray(values[flag.id]) && !(values[flag.id] as unknown[]).length)))[0];
            if (missing) {
                const label: string = String(missing.label || missing.id).replace(/\s*\((optional|required)\)\s*$/i, '');
                this.ctx.toast(this.ctx.t('ui.required', { field: label }), 'err');
                this.focusIn(n.id, '[data-assist-draft="ui:' + uiId + '"][data-field="' + missing.id + '"]');
                return;
            }
        }
        // Links open through the runtime (after `uiAction`, once). Typed values are kept until the choice is accepted.
        if (this.ctx.runtime.thread.submitUi(n.id, uiId, action.id, values) && !action.url) {
            delete this.ui.drafts['ui:' + uiId];
            this.focusComposer();
        }
    }

    /**
     * Scrolls to the plan shown in the plan dock and expands it.
     *
     * @returns {void}
     */
    private revealPlan(): void {
        const state: RuntimeState = this.ctx.runtime.getState();
        const found: { message: MessageNode; plan: PlanPart; index: number } =
            this.latestPlan(this.ctx.runtime.paneState(this.threadId || state.activeThreadId));
        if (!found) {
            return;
        }
        this.ui.open[found.message.id + ':' + found.index] = true;
        this.bump();
        const r: Rendered = this.rendered[found.message.id];
        const el: HTMLElement = r ? r.el.querySelector('.e-assist-plan[data-id="' + found.plan.planId + '"]') as HTMLElement : null;
        if (el) {
            el.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
            const header: HTMLElement = el.querySelector('.e-assist-plan-header');
            if (header) {
                header.focus({ preventScroll: true } as FocusOptions);
            }
        }
    }

    /**
     * Latest plan on the active path, when it belongs to the last response.
     *
     * @param {RuntimeState} state - Runtime state.
     * @returns {Object} Message, plan and part index, or null.
     */
    private latestPlan(state: RuntimeState): { message: MessageNode; plan: PlanPart; index: number } {
        const path: MessageNode[] = activePath(state.threads[state.activeThreadId]);
        for (let index2: number = path.length - 1; index2 >= 0; index2--) {
            const messageNode: MessageNode = path[index2 as number];
            if (messageNode.role !== 'assistant') {
                continue;
            }
            for (let index3: number = (messageNode.parts || []).length - 1; index3 >= 0; index3--) {
                if (messageNode.parts[index3 as number].type === 'plan') {
                    return { message: messageNode, plan: messageNode.parts[index3 as number] as PlanPart, index: index3 };
                }
            }
            return null;
        }
        return null;
    }

    /**
     * The plan of the last response, mounted above the footer in every mode.
     *
     * @param {RuntimeState} state - Runtime state.
     * @returns {void}
     */
    private renderPlanDock(state: RuntimeState): void {
        const found: { message: MessageNode; plan: PlanPart; index: number } =
            this.ctx.view().showPlanProgress !== false ? this.latestPlan(state) : null;
        const show: boolean = !!found && found.plan.items.length > 0;
        const key: string = found ? found.message.id + ':' + found.index : '';
        const sig: string = show ? JSON.stringify([found.plan, this.ui.open[key as string], this.ui.forms, this.ui.drafts, found.message.status]) : '';
        if (sig === this.planDockSig) {
            return;
        }
        this.planDockSig = sig;
        this.planCardEl.hidden = !show;
        this.planDock.hidden = true;
        if (!show) {
            setChildren(this.planCardEl, []);
            return;
        }
        const running: boolean = found.message.status === 'running';
        setChildren(this.planCardEl, [planCard(this.ctx, found.plan, key, this.ui, this.waits(found.message, found.plan.planId), running)]);
    }

    /**
     * Handles checkpoint history and rewind dialog actions, which are outside message nodes.
     *
     * @param {HTMLElement} b - Clicked action element.
     * @param {string} action - Action name.
     * @returns {boolean} Whether the action was handled.
     */
    private rewindAction(b: HTMLElement, action: string): boolean {
        const id: string = b.getAttribute('data-id') || '';
        switch (action) {
        case 'rewind-open': this.openRewind(id); return true;
        case 'rewind-close': this.openRewind(''); return true;
        case 'rewind-select':
            this.rewindSelectedId = id;
            this.rewindError = '';
            this.rewindConfirmComposer = false;
            this.renderRewindPanel();
            this.focusRewindAction('.e-assist-checkpoint-row[aria-checked="true"]');
            return true;
        case 'rewind-scope':
            this.rewindScope = b.getAttribute('data-scope') as 'both' | 'code' | 'chat';
            this.rewindError = '';
            this.rewindConfirmComposer = false;
            this.renderRewindPanel();
            this.focusRewindAction('.e-assist-rewind-scope[aria-checked="true"]');
            return true;
        case 'rewind-restore': this.restoreSelectedCheckpoint(); return true;
        case 'rewind-confirm-composer': this.restoreSelectedCheckpoint(true); return true;
        case 'rewind-cancel-composer':
            this.rewindConfirmComposer = false;
            this.renderRewindPanel();
            this.focusRewindAction('.e-assist-rewind-confirm');
            return true;
        default: return false;
        }
    }

    private checkpointPoints(): { id: string; text: string; snapshotId: string; noCode: boolean; createdAt: number }[] {
        return this.ctx.view().showCheckpoints === true ? this.ctx.runtime.thread.checkpoints() || [] : [];
    }

    private syncCheckpointIndex(points: { id: string; snapshotId: string }[]): void {
        const threadId: string = this.threadId || this.ctx.runtime.getState().activeThreadId;
        const pointSig: string = threadId + ':' + points.map((point: { id: string }): string => point.id).join('|');
        const snapshotSig: string = points.map((point: { id: string; snapshotId: string }): string => point.id + ':' + point.snapshotId).join('|');
        if (pointSig !== this.rewindPointsSig) {
            this.rewindPointsSig = pointSig;
            this.rewindCurrentId = points.length ? points[points.length - 1].id : '';
            this.rewindCodeCurrentId = '';
        }
        if (snapshotSig !== this.rewindSnapshotSig) {
            this.rewindSnapshotSig = snapshotSig;
            this.rewindPreviews = {};
            this.rewindCodeCurrentId = '';
        }
        if (this.rewindCodeCurrentId && !points.some((point: { id: string }): boolean => point.id === this.rewindCodeCurrentId)) {
            this.rewindCodeCurrentId = '';
        }
    }

    /**
     * Opens checkpoint history for a prompt, or closes it when the id is empty.
     *
     * @param {string} messageId - Prompt id.
     * @returns {void}
     */
    private openRewind(messageId: string): void {
        const host: HTMLElement = this.rewindHost || this.mountRewind();
        if (!messageId) {
            if (this.rewindBusy || host.hidden) {
                return;
            }
            host.hidden = true;
            setChildren(host, []);
            if (this.rewindOpener && document.body.contains(this.rewindOpener)) {
                this.rewindOpener.focus();
            } else {
                this.composer.focus();
            }
            this.rewindOpener = null;
            return;
        }
        if (this.ctx.view().showCheckpoints !== true) {
            return;
        }
        const points: { id: string; text: string; snapshotId: string; noCode: boolean; createdAt: number }[] = this.checkpointPoints();
        if (!points.length) {
            return;
        }
        this.syncCheckpointIndex(points);
        const point: { id: string; snapshotId: string } = points.filter((p: { id: string }): boolean => p.id === messageId)[0] ||
            points[points.length - 1];
        if (host.hidden) {
            this.rewindScope = point.snapshotId ? 'both' : 'chat';
            this.rewindError = '';
            this.rewindBusy = false;
            this.rewindConfirmComposer = false;
            if (!this.rewindOpener) {
                this.rewindOpener = document.activeElement as HTMLElement;
            }
        }
        this.rewindSelectedId = point.id;
        host.hidden = false;
        this.renderRewindPanel(points);
        this.loadCheckpointPreviews(points);
        this.focusRewindAction('.e-assist-checkpoint-row[aria-checked="true"]');
    }

    private openCheckpointFromMarker(message: MessageNode, checkpointId: string, opener: HTMLElement): void {
        const points: { id: string; snapshotId: string }[] = this.checkpointPoints();
        const point: { id: string } = points.filter((p: { snapshotId: string }): boolean => p.snapshotId === checkpointId)[0];
        let target: string = point ? point.id : '';
        if (!target) {
            const path: MessageNode[] = this.ctx.runtime.path(this.threadId || this.ctx.runtime.getState().activeThreadId);
            const at: number = path.map((n: MessageNode): string => n.id).indexOf(message.id);
            for (let index: number = at - 1; index >= 0; index--) {
                if (path[index as number].role === 'user') {
                    target = path[index as number].id;
                    break;
                }
            }
        }
        if (target) {
            this.rewindOpener = opener;
            this.openRewind(target);
        }
    }

    private loadCheckpointPreviews(points: { id: string; text: string; snapshotId: string; noCode: boolean; createdAt: number }[]): void {
        const missing: { id: string }[] = points.filter((point: { id: string; text: string; snapshotId: string;
            noCode: boolean; createdAt: number }): boolean =>
            !Object.prototype.hasOwnProperty.call(this.rewindPreviews, point.id));
        if (!missing.length) {
            return;
        }
        const token: number = ++this.rewindPreviewToken;
        this.rewindLoading = true;
        this.renderRewindPanel(points);
        Promise.all(missing.map((point: { id: string }): Promise<CheckpointPreview> =>
            this.ctx.runtime.thread.rewind(point.id, 'preview'))).then((previews: CheckpointPreview[]): void => {
            if (token !== this.rewindPreviewToken || this.rewindHost.hidden) {
                return;
            }
            missing.forEach((point: { id: string }, i: number): void => {
                this.rewindPreviews[point.id as string] = previews[i as number];
            });
            this.rewindLoading = false;
            this.renderRewindPanel();
        }, (): void => {
            if (token !== this.rewindPreviewToken || this.rewindHost.hidden) {
                return;
            }
            this.rewindLoading = false;
            this.rewindError = this.ctx.t('rewind.fileDetailsUnavailable');
            this.renderRewindPanel();
        });
    }

    private renderRewindPanel(points?: { id: string; text: string; snapshotId: string; noCode: boolean; createdAt: number }[]): void {
        if (!this.rewindHost || this.rewindHost.hidden) {
            return;
        }
        const list: { id: string; text: string; snapshotId: string; noCode: boolean; createdAt: number }[] =
            points || this.checkpointPoints();
        this.syncCheckpointIndex(list);
        if (!list.some((point: { id: string }): boolean => point.id === this.rewindSelectedId)) {
            this.rewindSelectedId = list.length ? list[list.length - 1].id : '';
        }
        const selected: { id: string; text: string; snapshotId: string; noCode: boolean; createdAt: number } =
            list.filter((point: { id: string }): boolean => point.id === this.rewindSelectedId)[0];
        if (!selected) {
            setChildren(this.rewindHost, [h('section', 'e-assist-rewind-dialog', {
                role: 'dialog', 'aria-modal': 'true', 'aria-label': this.ctx.t('rewind.title')
            }, [h('p', null, null, [this.ctx.t('rewind.noFiles')])])]);
            return;
        }
        const preview: CheckpointPreview = this.rewindPreviews[selected.id as string];
        const hasCode: boolean = preview ? preview.hasCode : !!selected.snapshotId;
        const fileCount: (point: { id: string; snapshotId: string }) => number =
            (point: { id: string; snapshotId: string }): number => {
                const shown: CheckpointPreview = this.rewindPreviews[point.id as string];
                return shown ? shown.files.length : point.snapshotId ? -1 : 0;
            };
        const rows: HTMLElement[] = list.map((point: { id: string; text: string; snapshotId: string; noCode: boolean; createdAt: number }):
        HTMLElement => {
            const selectedRow: boolean = point.id === this.rewindSelectedId;
            const codeRow: boolean = point.id === this.rewindCodeCurrentId;
            return checkpointRow(this.ctx, point, point.id === this.rewindCurrentId, selectedRow, fileCount(point), codeRow);
        });
        const listEl: HTMLElement = h('div', 'e-assist-rewind-list', { role: 'radiogroup', 'aria-label': this.ctx.t('rewind.title') }, rows);
        const fileItems: HTMLElement[] = [];
        if (preview && preview.files.length) {
            preview.files.forEach((file: { path: string; added?: number; removed?: number }): void => {
                const fileName: string = file.path.split(/[\\/]/).pop() || file.path;
                const changes: HTMLElement[] = [];
                if (file.added) {
                    changes.push(h('span', 'e-assist-rewind-file-added', null, [this.ctx.t('rewind.addedLines', { count: file.added })]));
                }
                if (file.removed) {
                    const removed: string = this.ctx.t('rewind.removedLines', { count: file.removed });
                    changes.push(h('span', 'e-assist-rewind-file-removed', null, [removed]));
                }
                fileItems.push(h('li', 'e-assist-rewind-file', null, [
                    h('span', 'e-assist-rewind-file-lines', null, changes),
                    h('code', null, { title: file.path }, [fileName])
                ]));
            });
        }
        const changePreview: HTMLElement = h('div', 'e-assist-rewind-files', { 'aria-live': 'polite' }, [
            preview && preview.files.length ? h('ul', null, null, fileItems) :
                h('p', 'e-assist-rewind-empty-files', null, [
                    preview ? this.ctx.t('rewind.noChanges') : this.ctx.t('rewind.loading')
                ])
        ]);
        const scopes: { id: 'both' | 'code' | 'chat'; label: string; disabled: boolean }[] = [
            { id: 'both', label: this.ctx.t('rewind.scopeBoth'), disabled: !hasCode },
            { id: 'code', label: this.ctx.t('rewind.scopeCode'), disabled: !hasCode },
            { id: 'chat', label: this.ctx.t('rewind.scopeChat'), disabled: false }
        ];
        const scopeItems: HTMLElement[] = scopes.map((scope: {
            id: 'both' | 'code' | 'chat'; label: string; disabled: boolean
        }): HTMLElement =>
            h('button', 'e-assist-rewind-scope' + (this.rewindScope === scope.id ? ' e-assist-rewind-scope-selected' : ''), {
                type: 'button', role: 'radio', 'data-assist-action': 'rewind-scope', 'data-scope': scope.id,
                'aria-checked': String(this.rewindScope === scope.id), disabled: scope.disabled,
                tabindex: this.rewindScope === scope.id ? '0' : '-1'
            }, [h('span', 'e-assist-rewind-scope-radio', { 'aria-hidden': 'true' }), scope.label]));
        const current: boolean = selected.id === this.rewindCurrentId;
        const restoreDisabled: boolean = this.rewindBusy || current || !selected ||
            (this.rewindScope !== 'chat' && !hasCode);
        const header: HTMLElement = h('div', 'e-assist-rewind-header', null, [
            h('h2', null, null, [this.ctx.t('rewind.title')]),
            h('button', 'e-assist-rewind-close e-assist-rewind-close-icon', {
                type: 'button', 'data-assist-action': 'rewind-close', 'aria-label': this.ctx.t('rewind.close'),
                title: this.ctx.t('rewind.close'), disabled: this.rewindBusy
            }, [icon('close', 'sm')])
        ]);
        const details: HTMLElement = h('div', 'e-assist-rewind-details', null, [
            h('p', 'e-assist-rewind-kicker', null, [this.ctx.t('rewind.selected')]),
            h('h3', 'e-assist-rewind-selected-title', null, [selected.text]),
            selected.id === this.rewindCodeCurrentId ? h('p', 'e-assist-checkpoint-code-current', {
                'aria-label': this.ctx.t('rewind.codeCurrent')
            }, [this.ctx.t('rewind.codeCurrent')]) : null,
            h('p', 'e-assist-rewind-later', null, [preview ? this.ctx.t('rewind.laterCheckpoints', { count: preview.later }) :
                this.ctx.t('rewind.loading')]),
            changePreview,
            h('fieldset', 'e-assist-rewind-scopes', { 'aria-label': this.ctx.t('rewind.scope'), disabled: this.rewindBusy }, [
                h('legend', null, null, [this.ctx.t('rewind.scope')]),
                h('div', null, { role: 'radiogroup', 'aria-label': this.ctx.t('rewind.scope') }, scopeItems)
            ]),
            this.rewindConfirmComposer ? h('p', 'e-assist-rewind-error', { role: 'alert' }, [this.ctx.t('rewind.restoreSetupWarning')]) :
                h('p', 'e-assist-rewind-error', { role: 'alert', hidden: !this.rewindError }, [this.rewindError]),
            h('div', 'e-assist-rewind-actions', null, [
                this.rewindConfirmComposer ?
                    h('button', 'e-assist-rewind-confirm', {
                        type: 'button', 'data-assist-action': 'rewind-confirm-composer',
                        disabled: this.rewindBusy, 'aria-busy': String(this.rewindBusy)
                    }, [this.rewindBusy ? this.ctx.t('rewind.loading') : this.ctx.t('rewind.continueRestore')]) :
                    h('button', 'e-assist-rewind-confirm', {
                        type: 'button', 'data-assist-action': 'rewind-restore',
                        disabled: restoreDisabled, 'aria-busy': String(this.rewindBusy)
                    }, [this.rewindBusy ? this.ctx.t('rewind.loading') : this.ctx.t('rewind.confirm')]),
                this.rewindConfirmComposer ?
                    h('button', 'e-assist-rewind-close-secondary', {
                        type: 'button', 'data-assist-action': 'rewind-cancel-composer', disabled: this.rewindBusy
                    }, [this.ctx.t('rewind.keepComposer')]) :
                    h('button', 'e-assist-rewind-close-secondary', {
                        type: 'button', 'data-assist-action': 'rewind-close', disabled: this.rewindBusy
                    }, [this.ctx.t('rewind.close')])
            ])
        ]);
        this.rewindHost.setAttribute('aria-busy', String(this.rewindBusy || this.rewindLoading));
        setChildren(this.rewindHost, [h('section', 'e-assist-rewind-dialog', {
            role: 'dialog', 'aria-modal': 'true', 'aria-label': this.ctx.t('rewind.title')
        }, [header, h('div', 'e-assist-rewind-content', null, [listEl, details])])]);
    }

    private focusRewindAction(selector: string): void {
        const action: HTMLElement = this.rewindHost ? this.rewindHost.querySelector(selector) as HTMLElement : null;
        if (action) {
            action.focus();
        }
    }

    private rewindKeydown(e: KeyboardEvent): void {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            this.openRewind('');
            return;
        }
        const radio: HTMLElement = (e.target as HTMLElement).closest('[role="radio"]') as HTMLElement;
        if (radio && (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft')) {
            const group: HTMLElement = radio.parentElement;
            const options: HTMLElement[] = [].slice.call(group.querySelectorAll('[role="radio"]:not([disabled])'));
            const at: number = options.indexOf(radio);
            const delta: number = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
            const next: HTMLElement = options[(at + delta + options.length) % options.length];
            if (next) {
                e.preventDefault();
                this.rewindAction(next, next.getAttribute('data-assist-action'));
                this.focusRewindAction(next.getAttribute('data-scope') ?
                    '[data-assist-action="rewind-scope"][data-scope="' + next.getAttribute('data-scope') + '"]' :
                    '.e-assist-checkpoint-row[aria-checked="true"]');
            }
            return;
        }
        if (e.key === 'Tab') {
            const focusable: HTMLElement[] = [].slice.call(this.rewindHost.querySelectorAll(
                'button:not([disabled]), textarea:not([disabled])'));
            if (!focusable.length) {
                return;
            }
            const first: HTMLElement = focusable[0];
            const last: HTMLElement = focusable[focusable.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    }

    /**
     * Mounts the modal checkpoint history host once.
     *
     * @returns {HTMLElement} Host.
     */
    private mountRewind(): HTMLElement {
        const host: HTMLElement = h('div', 'e-assist-rewind', { hidden: true });
        host.addEventListener('click', (e: MouseEvent): void => {
            if (e.target === host) {
                this.openRewind('');
            } else {
                this.onClick(e);
            }
        });
        host.addEventListener('keydown', (e: KeyboardEvent): void => this.rewindKeydown(e));
        this.element.appendChild(host);
        this.rewindHost = host;
        return host;
    }

    /**
     * Whether the running response waits for this plan.
     *
     * @param {MessageNode} n - Message.
     * @param {string} id - Plan id.
     * @returns {boolean} True while the run waits.
     */
    private waits(n: MessageNode, id: string): boolean {
        const run: RuntimeState['run'] = this.ctx.runtime.getState().run;
        return !!run && run.messageId === n.id && (run.pendingInputId === id || (run.pendingInputs || []).indexOf(id) > -1);
    }

    /**
     * "Branched from" banner of a forked conversation.
     *
     * @param {ThreadState} t - Thread.
     * @returns {HTMLElement} Banner, or null.
     */
    private forkBanner(t: ThreadState): HTMLElement {
        if (!t.forkedFrom) {
            return null;
        }
        if (!this.forkBanners[t.id]) {
            const title: HTMLButtonElement = h('button', 'e-assist-branch-link', {
                type: 'button', 'data-assist-action': 'goto-fork-source',
                'data-thread': t.forkedFrom.threadId, 'data-id': t.forkedFrom.messageId
            }, [t.forkedFrom.title]);
            this.forkBanners[t.id] = this.branchRule(title);
        }
        return this.forkBanners[t.id];
    }

    /**
     * Banner shown under the message a branch was started from, before the new conversation exists.
     *
     * @param {string} title - Source conversation title.
     * @returns {HTMLElement} Banner.
     */
    private pendingForkBanner(title: string): HTMLElement {
        return this.branchRule(h('button', 'e-assist-branch-link', {
            type: 'button', 'data-assist-action': 'cancel-fork'
        }, [title]));
    }

    /**
     * ChatGPT-style branch divider: a line, the branch mark, "Continued from", the source title, and a line.
     *
     * @param {HTMLElement} title - Source title. A button once the fork exists, otherwise plain text.
     * @returns {HTMLElement} Banner.
     */
    private branchRule(title: HTMLElement): HTMLElement {
        return h('div', 'e-assist-branch', { role: 'note' }, [
            icon('branch', 'sm'),
            h('span', 'e-assist-branch-label', null, [this.ctx.t('branch.continued')]),
            title
        ]);
    }

    /**
     * Message menu: a timestamp and Branch in new chat.
     *
     * @param {HTMLElement} anchor - More button.
     * @param {MessageNode} n - Message.
     * @returns {void}
     */
    private messageMenu(anchor: HTMLElement, n: MessageNode): void {
        const items: MenuItem[] = [{
            id: 'fork', label: this.ctx.t('branch.newChat'), icon: 'e-polyline',
            section: menuStamp(n.createdAt, this.ctx.now(), this.ctx.locale, {
                today: this.ctx.t('date.today'), yesterday: this.ctx.t('date.yesterday')
            })
        }];
        this.menu.open(anchor, {
            items: items, align: 'end', place: 'bottom', rtl: this.ctx.rtl(),
            onSelect: (): void => {
                if (!this.ctx.beginFork(n.id)) {
                    this.ctx.fork(n.id);
                }
            }
        });
    }

    /**
     * Code-block and diagram actions inside Markdown.
     *
     * @param {HTMLElement} b - Clicked action element.
     * @param {string} action - Value of `data-assist-action`.
     * @returns {boolean} True when the action was handled here.
     */
    private blockAction(b: HTMLElement, action: string): boolean {
        const rt: Context['runtime'] = this.ctx.runtime;
        const t: Context['t'] = this.ctx.t;
        if (action === 'copy-code') {
            const code: HTMLElement = (b.closest('.e-assist-code') as HTMLElement).querySelector('code');
            this.ctx.copy(code ? code.textContent : '').then((ok: boolean): void => {
                if (ok) {
                    flashCopied(b, t('code.copied'));
                    this.ctx.announce(t('code.copied'));
                    // Raised only when the clipboard write succeeded.
                    rt.emit('copy', { target: 'code' });
                }
            });
            return true;
        }
        if (action === 'open-canvas') {
            const block: HTMLElement = b.closest('.e-assist-code') as HTMLElement;
            const code: HTMLElement = block.querySelector('code');
            this.ctx.openCanvas({ title: block.getAttribute('data-assist-language') || 'text', language: block.getAttribute('data-assist-language') || '', code: code.textContent });
            return true;
        }
        const card: HTMLElement = b.closest('.e-assist-diagram') as HTMLElement;
        if (action === 'goto-quote') {
            const messageNode: MessageNode = this.messageOf(b);
            this.revealQuote(b.getAttribute('data-source'), messageNode ? messageNode.quote : b.textContent);
            return true;
        }
        if (card && action === 'diagram-tab') {
            this.ctx.hydrator.setTab(card, b.getAttribute('data-tab') as 'diagram' | 'code');
            return true;
        }
        if (card && action === 'diagram-canvas') {
            const id: string = card.getAttribute('data-assist-diagram-id');
            this.ctx.openCanvas({ title: 'Diagram', diagramId: id, code: this.ctx.hydrator.sources[id as string] || '' });
            return true;
        }
        if (card && action === 'diagram-copy') {
            const id: string = card.getAttribute('data-assist-diagram-id');
            this.ctx.copy(this.ctx.hydrator.sources[id as string] || '', t('diagram.copySource')).then((ok: boolean): void => {
                if (ok) {
                    rt.emit('copy', { target: 'diagram' });
                }
            });
            return true;
        }
        return false;
    }

    private onSubmit(e: Event): void {
        this.focusThisPane();
        const form: HTMLElement = e.target as HTMLElement;
        const kind: string = form.getAttribute('data-assist-form');
        if (!kind) {
            return;
        }
        e.preventDefault();
        const messageNode2: MessageNode = this.messageOf(form);
        if (!messageNode2) {
            return;
        }
        if (kind === 'ui') {
            // Enter in a generated form chooses its first action.
            const first: HTMLElement = form.querySelector('[data-assist-action="ui-action"]:not([disabled])');
            if (first) {
                this.submitUi(messageNode2, form.getAttribute('data-ui'), first.getAttribute('data-action'));
            }
        } else if (kind === 'edit') {
            this.saveEdit(messageNode2, (form.querySelector('textarea') as HTMLTextAreaElement).value);
        } else if (kind === 'feedback') {
            // Stable reason ids in display order (the `feedback` event adds their labels).
            const reasons: string[] = Array.prototype.slice.call(form.querySelectorAll('[data-reason][aria-pressed="true"]'))
                .map((x: HTMLElement): string => x.getAttribute('data-reason'));
            const comment: string = (form.querySelector('textarea') as HTMLTextAreaElement).value;
            this.ui.feedbackOpen = null;
            delete this.ui.drafts['feedback:' + messageNode2.id];
            this.ctx.runtime.thread.setFeedback(messageNode2.id, 'negative', reasons, comment);
            // The form goes away with the re-render: focus returns to the thumbs-down button that opened it.
            this.focusAction(messageNode2.id, 'feedback-negative');
            this.ctx.toast(this.ctx.t('feedback.thanks'), 'ok');
        }
    }

    private onKeydown(e: KeyboardEvent): void {
        if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
            const card: HTMLElement = (e.target as HTMLElement).closest ? (e.target as HTMLElement).closest('.e-assist-tool-approval') as HTMLElement : null;
            const key: string = e.key.toLowerCase();
            if (card && (key === 'a' || key === 'e' || key === 'd')) {
                const sel: string = key === 'a' ? '[data-decision="allow_once"]' : key === 'e' ? '[data-assist-action="edit-args"]' : '[data-decision="deny"]';
                const btn: HTMLElement = card.querySelector(sel) as HTMLElement;
                if (btn) {
                    e.preventDefault();
                    btn.click();
                }
            }
        }
        this.focusThisPane();
        const ta: HTMLTextAreaElement = e.target as HTMLTextAreaElement;
        if (ta.getAttribute && ta.getAttribute('data-assist-submit') === 'question-submit' && e.key === 'Enter' &&
            !(e as KeyboardEvent & { isComposing?: boolean }).isComposing) {
            e.preventDefault();
            const messageNode: MessageNode = this.messageOf(ta);
            if (messageNode) {
                this.agenticAction(ta, 'question-submit', messageNode);
            }
            return;
        }
        if (!ta.matches || !ta.matches('.e-assist-message-editor textarea')) {
            return;
        }
        const messageNode3: MessageNode = this.messageOf(ta);
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            this.cancelEdit(messageNode3.id);
        } else if (e.key === 'Enter' && !e.shiftKey && !(e as KeyboardEvent & { isComposing?: boolean }).isComposing) {
            e.preventDefault();
            this.saveEdit(messageNode3, ta.value);
        }
    }

    private onHover(e: MouseEvent, enter: boolean): void {
        const target: HTMLElement = e.target as HTMLElement;
        if (!target || !target.closest) {
            return;
        }
        const cite: HTMLElement = target.closest('.e-assist-citation') as HTMLElement;
        const chip: HTMLElement = target.closest('.e-assist-response-details') as HTMLElement;
        clearTimeout(this.hoverTimer);
        if (cite) {
            if (enter) {
                const messageNode4: MessageNode = this.messageOf(cite);
                const idx: number = +cite.getAttribute('data-assist-source-index');
                const src: Source = messageNode4 ? resolveSource(messageNode4.sources, idx) : null;
                if (src) {
                    this.hoverTimer = window.setTimeout((): void => this.ctx.showCitation(cite, src), 140);
                }
            } else {
                this.ctx.hideCitation();
            }
        } else if (chip && !isTouch()) {
            if (enter && chip.hasAttribute('data-assist-refocus')) {
                // Focus came back from the popover closed with Escape: it stays closed.
                return;
            }
            if (enter) {
                const n: MessageNode = this.messageOf(chip);
                this.hoverTimer = window.setTimeout((): void => this.ctx.showStat(chip, 'usage', n ? n.id : null, false), 160);
            } else {
                this.ctx.hideStat();
            }
        }
    }

    /**
     * Assistant answer body that contains a node, or null.
     *
     * @param {Node} node - Node inside the messages.
     * @returns {Element} Containing `.e-assist-message-body` of an assistant message, or null.
     */
    private answerBody(node: Node): Element {
        const el: Element = node && (node.nodeType === 1 ? node as Element : node.parentElement);
        const body: Element = el && el.closest('.e-assist-message[data-role="assistant"] .e-assist-message-body');
        return body && this.messagesEl.contains(body) ? body : null;
    }

    /**
     * Text of a range without interface text (buttons, code block headers, citation chips, tool cards).
     *
     * @param {Range} range - Selected range.
     * @returns {string} Trimmed text with table cells joined by ` | ` and blocks separated by newlines.
     */
    private quotableText(range: Range): string {
        const box: HTMLElement = h('div');
        box.appendChild(range.cloneContents());
        const ui: Element[] = Array.prototype.slice.call(box.querySelectorAll('button, .e-assist-code-header, .e-assist-diagram-header, ' +
            '.e-assist-tool, .e-assist-reasoning, .e-assist-action-bar, .e-assist-sources-btn, .e-assist-icon'));
        for (const count of ui) {
            if (count.parentNode) {
                count.parentNode.removeChild(count);
            }
        }
        const cells: Element[] = Array.prototype.slice.call(box.querySelectorAll('td, th'));
        for (const child of cells) {
            if (child.nextElementSibling) {
                child.appendChild(document.createTextNode(' | '));
            }
        }
        const blocks: Element[] = Array.prototype.slice.call(box.querySelectorAll('p, li, pre, h1, h2, h3, h4, h5, h6, tr, blockquote'));
        for (const entry of blocks) {
            entry.appendChild(document.createTextNode('\n'));
        }
        return (box.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    }

    /**
     * Scrolls to the answer a quote was taken from and highlights the quoted text (CSS Custom Highlight API, or the
     * selection where it is not supported).
     *
     * @param {string} messageId - Answer id.
     * @param {string} text - Quoted text.
     * @returns {void}
     */
    public revealQuote(messageId: string, text: string): void {
        const r: Rendered = messageId ? this.rendered[messageId as string] : null;
        const body: Element = r ? r.el.querySelector('.e-assist-message-body') : null;
        if (!body) {
            this.ctx.toast(this.ctx.t('message.quoteSourceMissing'));
            return;
        }
        const range: Range = findText(body, text || '');
        const target: Element = range ?
            (range.startContainer.nodeType === 1 ? range.startContainer as Element : range.startContainer.parentElement) : r.el;
        target.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
        r.el.setAttribute('data-quote-target', 'true');
        const css: { highlights?: { set: (n: string, h: unknown) => void; delete: (n: string) => void } } =
            (window as unknown as { CSS: {} }).CSS || {};
        const HighlightCtor: new (r: Range) => unknown = (window as unknown as { Highlight: new (r: Range) => unknown }).Highlight;
        if (range && css.highlights && HighlightCtor) {
            css.highlights.set('e-assist-quote', new HighlightCtor(range));
        } else if (range) {
            const sel: Selection = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
        }
        clearTimeout(this.highlightTimer);
        this.highlightTimer = window.setTimeout((): void => {
            r.el.removeAttribute('data-quote-target');
            if (css.highlights) {
                css.highlights.delete('e-assist-quote');
            }
        }, 4000);
    }

    private onSelection(): void {
        const sel: Selection = window.getSelection();
        if (!sel || !sel.rangeCount || sel.isCollapsed || !this.answerBody(sel.anchorNode) || !this.answerBody(sel.focusNode)) {
            this.quoteBtn.close();
            return;
        }
        // A selection that runs into another answer is clipped to the answer where it starts (the quote's source).
        const range: Range = sel.getRangeAt(0).cloneRange();
        const startBody: Element = this.answerBody(range.startContainer) || this.answerBody(sel.anchorNode);
        if (startBody && !startBody.contains(range.endContainer)) {
            range.setEnd(startBody, startBody.childNodes.length);
        }
        const text: string = this.quotableText(range);
        if (text.length < 3) {
            this.quoteBtn.close();
            return;
        }
        this.quoteText = text;
        const art: Element = startBody ? startBody.closest('.e-assist-message') : null;
        this.quoteSource = art ? art.getAttribute('data-id') : null;
        const rect: ClientRect = sel.getRangeAt(0).getBoundingClientRect();
        const anchor: HTMLElement = this.selectionAnchor();
        anchor.style.left = rect.left + 'px';
        anchor.style.top = rect.top + 'px';
        anchor.style.width = rect.width + 'px';
        anchor.style.height = rect.height + 'px';
        this.quoteBtn.open(anchor, { place: 'top', align: 'center', gap: 8, zIndex: 72, rtl: this.ctx.rtl() });
    }

    private selAnchor: HTMLElement;

    /**
     * Quotes the selected answer text in the prompt input (Quote in reply button, Enter/Space on it, or Alt+Q).
     *
     * @returns {void}
     */
    private quoteSelection(): void {
        const text: string = this.quoteText;
        this.quoteBtn.close();
        if (text) {
            this.ctx.runtime.composer.setQuote(text, this.quoteSource);
            window.getSelection().removeAllRanges();
            this.quoteText = '';
            this.composer.focus();
        }
    }

    private selectionAnchor(): HTMLElement {
        if (!this.selAnchor) {
            this.selAnchor = h('span', 'e-assist-selection-anchor', { 'aria-hidden': 'true' });
            this.ctx.portal.appendChild(this.selAnchor);
        }
        return this.selAnchor;
    }

    private focusAction(id: string, action: string): void {
        const result: Rendered = this.rendered[id as string];
        const element: HTMLElement = result ? result.el.querySelector('[data-assist-action="' + action + '"]') as HTMLElement : null;
        if (element) {
            element.focus();
        } else {
            this.composer.focus();
        }
    }

    /**
     * Opens the inline editor for a user message (AV-CONV-04).
     *
     * @param {string} id - Message id.
     * @returns {void}
     */
    public startEdit(id: string): void {
        if (this.ctx.runtime.isRunning()) {
            this.ctx.toast(this.ctx.t('toast.stopToEdit'));
            return;
        }
        const prev: string = this.ui.editing;
        if (prev && prev !== id) {
            // One editor at a time: the other prompt's unsent edit is dropped.
            delete this.ui.drafts['edit:' + prev];
        }
        this.ui.editing = id;
        this.invalidate(prev && prev !== id ? [prev, id] : [id]);
        const result2: Rendered = this.rendered[id as string];
        const textArea: HTMLTextAreaElement = result2 ? result2.el.querySelector('textarea') : null;
        if (textArea) {
            textArea.focus();
            textArea.setSelectionRange(textArea.value.length, textArea.value.length);
            textArea.style.height = textArea.scrollHeight + 'px';
        }
    }

    /**
     * Closes the prompt editor without sending and drops the edited text.
     *
     * @param {string} id - Message id.
     * @returns {void}
     */
    private cancelEdit(id: string): void {
        this.ui.editing = null;
        delete this.ui.drafts['edit:' + id];
        this.invalidate([id]);
        this.focusAction(id, 'edit');
    }

    private saveEdit(n: MessageNode, value: string): void {
        const val: string = (value || '').trim();
        if (!val) {
            return;
        }
        // A changed prompt that could not be sent (sensitive data to remove, a response running) keeps the editor open.
        if (!this.ctx.runtime.thread.edit(n.id, val) && val !== segmentsText(n.segments || [], true).trim()) {
            return;
        }
        this.ui.editing = null;
        delete this.ui.drafts['edit:' + n.id];
        this.invalidate([n.id]);
    }

    /**
     * Feedback form draft of an answer (pressed reasons and comment), created when missing.
     *
     * @param {string} id - Message id.
     * @returns {FeedbackDraft} Draft.
     */
    private feedbackDraft(id: string): FeedbackDraft {
        const key: string = 'feedback:' + id;
        const data: FeedbackDraft = (this.ui.drafts[key as string] as FeedbackDraft) || { reasons: [], comment: '' };
        this.ui.drafts[key as string] = data;
        return data;
    }

    /**
     * Closes the open feedback form (on any answer) and drops its draft.
     *
     * @returns {void}
     */
    private closeFeedback(): void {
        const open: string = this.ui.feedbackOpen;
        if (open) {
            this.ui.feedbackOpen = null;
            delete this.ui.drafts['feedback:' + open];
            this.invalidate([open]);
        }
    }

    /**
     * Renders the given messages again (their view state changed); other messages keep their elements.
     *
     * @param {string[]} ids - Message ids.
     * @returns {void}
     */
    private invalidate(ids: string[]): void {
        for (const id of ids) {
            if (this.rendered[id as string]) {
                this.rendered[id as string].sig = '';
            }
        }
        this.update(this.ctx.runtime.getState(), true);
    }

    // ------------------------------------------------------------ starters

    private starters(): StarterPrompt[] {
        const list: StarterPrompt[] = this.ctx.runtime.starterPrompts();
        return list.slice(0, this.ctx.view().compact ? 3 : 5);
    }

    private sendStarter(s: StarterPrompt): void {
        if (!s) {
            return;
        }
        this.focusThisPane();
        const segs: Segment[] = s.segments && s.segments.length ? s.segments : null;
        this.ctx.runtime.thread.append(segs || s.prompt || s.label, {
            tools: (s.tools || []).concat(this.ctx.runtime.paneState(
                this.threadId || this.ctx.runtime.getState().activeThreadId).composer.tools)
        });
    }

    private focusThisPane(): void {
        if (this.threadId) {
            this.ctx.runtime.focusPane(this.threadId);
        }
    }

    // ------------------------------------------------------------- render

    private renderLatest(s: Indicator): void {
        const t: Context['t'] = this.ctx.t;
        const b: HTMLElement = this.latestBtn;
        b.hidden = s === 'hidden';
        b.setAttribute('data-state', s);
        setChildren(b, [s === 'generating' ? h('span', 'e-assist-scroll-latest-ring', { 'aria-hidden': 'true' }) : null, icon('arrow-down', 'sm')]);
        const label: string = s === 'generating' ? t('scroll.generating') : s === 'new' ? t('scroll.new') : t('scroll.idle');
        b.setAttribute('aria-label', label);
        b.setAttribute('data-assist-tip', s === 'generating' ? t('scroll.generatingTip') : s === 'new' ? t('scroll.newTip') : t('scroll.idle'));
        if (s !== 'hidden') {
            this.ctx.runtime.emit('scrollIndicator', { state: s });
        }
        if (s === 'new' && !this.viewport.contains(document.activeElement)) {
            this.ctx.announce(t('a11y.newResponseBelow'));
        }
    }

    private welcome(): HTMLElement {
        const t: Context['t'] = this.ctx.t;
        const value: ReturnType<Context['view']> = this.ctx.view();
        const element: HTMLElement = h('div', 'e-assist-welcome');
        if (this.ctx.renderTemplate('bannerTemplate', {}, element)) {
            return element;
        }
        const period: string = greetingPeriod(new Date().getHours());
        const heading: string = value.compact ? t('welcome.compact') : !value.userName || period === 'afternoon' ? t('welcome.anonymous') :
            t('welcome.' + period, { name: value.userName });
        element.appendChild(h('h2', 'e-assist-welcome-heading', null, [heading]));
        const hint: string = t('welcome.hint', { at: '\u0001', slash: '\u0002' });
        const parentElement: HTMLElement = h('p', 'e-assist-welcome-hint');
        // eslint-disable-next-line no-control-regex -- SOH and STX mark the keys this view inserted
        const parts: string[] = hint.split(/(\u0001|\u0002)/);
        for (const part of parts) {
            if (part === '\u0001') {
                parentElement.appendChild(h('kbd', 'e-assist-kbd', null, ['@']));
            } else if (part === '\u0002') {
                parentElement.appendChild(h('kbd', 'e-assist-kbd', null, ['/']));
            } else if (part) {
                parentElement.appendChild(document.createTextNode(part));
            }
        }
        if ((this.ctx.runtime.getState().config.connectors || []).length || (this.ctx.runtime.getState().config.skills || []).length) {
            element.appendChild(parentElement);
        }
        return element;
    }

    /**
     * Inserts the suggestions heading only when suggestions are shown and the heading is a non-empty string.
     * Otherwise the element is removed, not hidden.
     *
     * @param {string} header - Trimmed heading, or '' when it must not be shown.
     * @returns {void}
     */
    private syncSuggestionsHeader(header: string): void {
        if (!header) {
            if (this.suggestionsHeaderEl) {
                this.suggestionsHeaderEl.parentNode.removeChild(this.suggestionsHeaderEl);
                this.suggestionsHeaderEl = null;
            }
            return;
        }
        if (!this.suggestionsHeaderEl) {
            this.suggestionsHeaderEl = h('div', 'e-assist-suggestion-header');
            this.suggestionsEl.parentNode.insertBefore(this.suggestionsHeaderEl, this.suggestionsEl);
        }
        this.suggestionsHeaderEl.textContent = header;
    }

    /**
     * Renders one starter. With `promptSuggestionItemTemplate`, the template is the whole item
     * (context `{ index, promptSuggestion }`), not content inside a button, so the host designs the item.
     * Choosing it still sends that starter.
     *
     * @param {StarterPrompt} s - Starter.
     * @param {number} i - Index in the visible list.
     * @returns {HTMLElement} Item.
     */
    private starterButton(s: StarterPrompt, i: number): HTMLElement {
        const value2: ReturnType<Context['view']> = this.ctx.view();
        if (value2.suggestionItemTemplate) {
            const item: HTMLElement = h('div', 'e-assist-suggestion e-suggestion-item-template', { 'data-index': i });
            if (this.ctx.renderTemplate('promptSuggestionItemTemplate', { index: i, promptSuggestion: s.label }, item)) {
                return item;
            }
        }
        const button: HTMLElement = h('button', 'e-assist-suggestion', { type: 'button', 'data-index': i });
        setChildren(button, [s.icon ? icon(s.icon, 'sm') : null, s.label]);
        return button;
    }

    /**
     * The prompt footer: the built-in composer, or `footerTemplate` in its place.
     *
     * @returns {HTMLElement} Composer or template host.
     */
    private composerSlot(): HTMLElement {
        if (!this.ctx.view().footerTemplate) {
            return this.composer.element;
        }
        const host: HTMLElement = h('div', 'e-assist-footer-template');
        if (!this.ctx.renderTemplate('footerTemplate', {}, host)) {
            this.awaitFooter();
            return this.composer.element;
        }
        this.footerWaits = 0;
        return host;
    }

    /**
     * Checks a `#id` footer selector on each frame, for a few frames, until its element is mounted.
     *
     * @returns {void}
     */
    private awaitFooter(): void {
        if (!this.ctx.view().footerSelector || this.footerFrame || this.footerWaits >= 10) {
            return;
        }
        this.footerWaits++;
        this.footerFrame = window.requestAnimationFrame((): void => {
            this.footerFrame = 0;
            this.refreshFooter();
        });
    }

    /**
     * Renders the prompt footer again, in place: used when a `footerTemplate` selector finds its element after creation.
     *
     * @returns {void}
     */
    private refreshFooter(): void {
        const next: HTMLElement = this.composerSlot();
        this.footerSlot.parentNode.replaceChild(next, this.footerSlot);
        this.footerSlot = next;
    }

    private renderStarters(empty: boolean): void {
        const list: StarterPrompt[] = empty ? this.starters() : [];
        const header: string = list.length ? (this.ctx.view().suggestionsHeader || '') : '';
        const value: ReturnType<Context['view']> = this.ctx.view();
        // Icons, the header and the template count too: same labels with another template render again.
        const sig: string = empty + ':' + header + ':' + (value.suggestionItemTemplate ? '1' : '0') + ':' +
            (value.suggestionTemplateStamp || '') + ':' +
            list.map((s: StarterPrompt): string => (s.icon || '') + ' ' + s.label).join('|');
        if (sig === this.starterSig) {
            return;
        }
        this.starterSig = sig;
        this.suggestionsEl.hidden = !list.length;
        this.syncSuggestionsHeader(header);
        setChildren(this.suggestionsEl, list.map((s: StarterPrompt, i: number): HTMLElement => this.starterButton(s, i)));
    }

    private flushRender(): void {
        this.ctx.runtime.flush();
        this.update(this.ctx.runtime.getState(), false);
    }

    /**
     * Opens the Permission mode popup menu from the composer-bar button.
     *
     * @returns {void}
     */
    private openPermissionModes(): void {
        const rt: Context['runtime'] = this.ctx.runtime;
        const t: Context['t'] = this.ctx.t;
        const current: PermissionMode = rt.getPermissionMode();
        const modes: PermissionMode[] = ['manual', 'auto', 'bypass'];
        const items: MenuItem[] = [{ section: t('permission.mode') }];
        for (const mode of modes) {
            items.push({
                id: mode, label: t('permission.' + mode), description: t('permission.' + mode + 'Description'),
                role: 'menuitemradio', checked: mode === current
            });
        }
        this.menu.open(this.modeBtn, {
            items: items, place: 'top', align: 'end', minWidth: 280, rtl: this.ctx.rtl(),
            label: t('permission.mode'),
            onSelect: (it: MenuItem): void => {
                if (rt.setPermissionMode(it.id as PermissionMode)) {
                    this.ctx.toast(t('permission.changed', { mode: t('permission.' + it.id) }), 'ok');
                    this.syncFooter(this.ctx.view());
                }
            }
        });
    }

    private syncFooter(v: ReturnType<Context['view']>): void {
        this.disclaimerEl.textContent = v.disclaimer || this.ctx.t('app.disclaimer', { assistant: v.assistantName });
        this.disclaimerEl.hidden = !v.showDisclaimer;
        if (v.enablePermissionMode) {
            const mode: PermissionMode = this.ctx.runtime.getPermissionMode();
            const label: string = this.ctx.t('permission.' + mode);
            this.modeName.textContent = label;
            this.modeBtn.setAttribute('aria-label', this.ctx.t('permission.mode') + ': ' + label);
            this.modeBtn.hidden = false;
            const slot: HTMLElement = this.composer.element.querySelector('.e-assist-permission-slot') as HTMLElement;
            if (slot && this.modeBtn.parentElement !== slot) {
                slot.appendChild(this.modeBtn);
            }
        } else if (this.modeBtn.parentElement) {
            this.modeBtn.parentElement.removeChild(this.modeBtn);
        }
        this.disclaimerRow.hidden = !v.showDisclaimer;
    }

    /**
     * Re-renders from state.
     *
     * @param {RuntimeState} state - Runtime state.
     * @param {boolean} force - Re-render even when thread, run and speaking state are unchanged.
     * @returns {void}
     */
    public update(state: RuntimeState, force?: boolean): void {
        // A pane view reads its own conversation, so an open split shows each chat independently.
        if (this.threadId) {
            state = this.ctx.runtime.paneState(this.threadId);
        }
        const threadState: ThreadState = state.threads[state.activeThreadId];
        if (!threadState) {
            return;
        }
        const running: boolean = !!state.run && state.run.threadId === state.activeThreadId;
        const switched: boolean = !!this.lastThread && this.lastThread.id !== threadState.id;
        this.composer.update(state, force);
        this.syncFooter(this.ctx.view());
        const waitSig: string = state.run ? state.run.phase + ':' + (state.run.pendingInputId || '') : '';
        // A run anywhere (the Edit buttons wait for it) and the selected model (the Regenerate tooltip) change message controls.
        const envSig: string = (state.run ? 'run' : '') + ':' + state.model;
        const view: ReturnType<Context['view']> = this.ctx.view();
        const viewSig: string = (view.suggestionsHeader || '') + ':' + (view.suggestionItemTemplate ? '1' : '0') + ':' +
            (view.suggestionTemplateStamp || '');
        const pending: string = state.pendingFork && state.pendingFork.threadId === threadState.id ?
            state.pendingFork.messageId + ':' + state.pendingFork.title : '';
        if (!force && threadState === this.lastThread && running === this.lastRunning && state.speakingId === this.lastSpeaking &&
            waitSig === this.lastWait && envSig === this.lastEnv && pending === this.lastPending && viewSig === this.viewSig) {
            return;
        }
        this.viewSig = viewSig;
        this.lastThread = threadState;
        this.lastRunning = running;
        this.lastSpeaking = state.speakingId;
        this.lastWait = waitSig;
        this.lastEnv = envSig;
        this.lastPending = pending;
        const path: MessageNode[] = activePath(threadState);
        const empty: boolean = !path.length;
        const focused: string = this.focusedSelector();
        this.element.setAttribute('data-empty', empty ? 'true' : 'false');
        this.element.setAttribute('data-running', running ? 'true' : 'false');
        this.element.setAttribute('data-temporary', threadState.temporary ? 'true' : 'false');
        this.viewport.setAttribute('aria-busy', running ? 'true' : 'false');
        const value: ReturnType<Context['view']> = this.ctx.view();
        this.syncFooter(value);
        this.renderStarters(empty);
        this.renderPlanDock(state);
        if (empty) {
            if (this.lastEmpty !== true || force || switched) {
                this.rendered = {};
                setChildren(this.messagesEl, [this.welcome()]);
            }
            this.lastEmpty = true;
            this.scroll.updateIndicator();
            return;
        }
        if (this.lastEmpty !== false) {
            clear(this.messagesEl);
            this.rendered = {};
        }
        this.lastEmpty = false;
        let lastAssistant: MessageNode = null;
        for (let index2: number = path.length - 1; index2 >= 0; index2--) {
            if (path[index2 as number].role === 'assistant') {
                lastAssistant = path[index2 as number];
                break;
            }
        }
        const lastNode: MessageNode = path[path.length - 1];
        const keep: { [id: string]: Rendered } = {};
        const children: Node[] = [];
        const pendingFork: { messageId: string; title: string } = state.pendingFork && state.pendingFork.threadId === threadState.id ?
            state.pendingFork : null;
        let lastDay: string = '';
        const now: number = Date.now();
        for (const count2 of path) {
            if (count2.role === 'user') {
                const key: string = dayKey(count2.createdAt, now);
                const label: string = key ? this.ctx.t('date.' + key) : longDate(count2.createdAt, this.ctx.locale);
                if (label !== lastDay) {
                    children.push(h('div', 'e-assist-date-sep', { role: 'separator' }, [label]));
                    lastDay = label;
                }
            }
            // The empty parent of a prompt-less host answer is a path anchor, not a prompt the user typed.
            if (count2.role === 'user' && (count2 as MessageNode & { promptless?: boolean }).promptless) {
                continue;
            }
            const isLast: boolean = count2 === lastAssistant || (count2.role === 'user' && count2 === lastNode);
            const siblingList: string[] = siblingsOf(threadState, count2);
            const entry: { index: number; count: number } = { index: siblingList.indexOf(count2.id), count: siblingList.length };
            // What the run waits for changes which controls of its message are active (questions, plans, forms, approvals).
            const waits: string = state.run && state.run.messageId === count2.id ?
                state.run.phase + ':' + (state.run.pendingInputId || '') + ':' + (state.run.pendingApprovals || []).join(',') : '';
            // The answer text is part of the signature: `addPromptResponse` replaces it on the same message object, and the
            // previous element must not be kept while that text changes (streaming).
            const sig: string = [this.uiVersion, isLast, running, entry.index, entry.count, state.speakingId === count2.id, waits, envSig,
                count2.role === 'assistant' ? messageText(count2) : segmentsText(count2.segments || [], true)].join('|');
            const prev: Rendered = this.rendered[count2.id];
            let element: HTMLElement;
            if (prev && prev.node === count2 && prev.sig === sig) {
                element = prev.el;
            } else {
                const options: { thread: ThreadState; isLast: boolean; running: boolean; ui: MessageUiState; threadId: string } =
                    { thread: threadState, isLast: isLast, running: running, ui: this.ui, threadId: threadState.id };
                element = count2.role === 'user' ? userMessage(this.ctx, count2, options) : assistantMessage(this.ctx, count2, options);
            }
            keep[count2.id] = { node: count2, el: element, sig: sig };
            children.push(element);
            const forkId: string = threadState.forkedFrom && (threadState.forkedFrom.localMessageId || threadState.forkedFrom.messageId);
            if (forkId && count2.id === forkId) {
                const point: HTMLElement = this.forkBanner(threadState);
                if (point) {
                    children.push(point);
                }
            } else if (pendingFork && count2.id === pendingFork.messageId) {
                children.push(this.pendingForkBanner(pendingFork.title));
            }
        }
        this.rendered = keep;
        // Template output is kept only for the messages on screen.
        for (const id of Object.keys(this.ui.templates || {})) {
            if (!keep[id as string]) {
                delete this.ui.templates[id as string];
            }
        }
        // Reconcile children in order without rebuilding unchanged nodes.
        let cursor: Node = this.messagesEl.firstChild;
        for (const child of children) {
            if (child === cursor) {
                cursor = cursor.nextSibling;
            } else if (!cursor || cursor.parentNode === this.messagesEl) {
                this.messagesEl.insertBefore(child, cursor);
            } else {
                this.messagesEl.appendChild(child);
            }
        }
        while (cursor) {
            const next: Node = cursor.nextSibling;
            this.messagesEl.removeChild(cursor);
            cursor = next;
        }
        // Same control as before the render (synchronously, so an explicit focus move is not overridden later).
        this.restoreFocus(focused);
        if (switched) {
            this.scroll.reset();
            if (!isTouch()) {
                this.composer.focus();
            }
        } else {
            this.scroll.contentChanged();
        }
    }

    /**
     * Shows the loading skeleton (AV-LOAD-02).
     *
     * @returns {void}
     */
    public showSkeleton(): void {
        this.lastEmpty = null;
        this.rendered = {};
        this.element.setAttribute('data-empty', 'false');
        const line: (w: string) => HTMLElement = (w: string): HTMLElement => h('span', null, { 'data-w': w });
        setChildren(this.messagesEl, [h('div', 'e-assist-thread-skel', { 'aria-hidden': 'true' }, [
            h('span', 'e-assist-thread-skel-bubble'), h('div', 'e-assist-skel', null, [line('94'), line('82'), line('60')]),
            h('span', 'e-assist-thread-skel-bubble', { 'data-w': '30' }), h('div', 'e-assist-skel', null, [line('88'), line('70')])
        ])]);
        this.latestBtn.hidden = true;
        this.ctx.announce(this.ctx.t('a11y.loadingConversation'));
    }

    /**
     * Forces a full re-render (property changes).
     *
     * @returns {void}
     */
    public refresh(): void {
        this.uiVersion++;
        // Templates may have changed: they run again.
        this.ui.templates = {};
        this.starterSig = '';
        this.lastEmpty = null;
        this.update(this.ctx.runtime.getState(), true);
    }

    /**
     * Re-renders diagrams for a new theme.
     *
     * @returns {void}
     */
    public retheme(): void {
        this.ctx.hydrator.retheme(this.messagesEl);
    }

    /**
     * Focuses the thread heading (focus target after switches on touch).
     *
     * @returns {void}
     */
    public focusHeading(): void {
        this.heading.focus();
    }

    /**
     * Scroll element (hit-testing for drag and drop).
     *
     * @returns {HTMLElement} Viewport element.
     */
    public get viewportElement(): HTMLElement {
        return this.viewport;
    }

    public destroy(): void {
        for (const userNode of this.unsubs) {
            userNode();
        }
        document.removeEventListener('selectionchange', this.selHandler);
        document.removeEventListener('mouseup', this.pointerUp);
        document.removeEventListener('keydown', this.quoteKey);
        clearTimeout(this.selTimer);
        clearTimeout(this.hoverTimer);
        clearTimeout(this.copyTimer);
        if (this.footerFrame) {
            window.cancelAnimationFrame(this.footerFrame);
            this.footerFrame = 0;
        }
        this.scroll.destroy();
        this.composer.destroy();
        this.quoteBtn.destroy();
        if (this.selAnchor && this.selAnchor.parentNode) {
            this.selAnchor.parentNode.removeChild(this.selAnchor);
        }
    }
}

/**
 * First part matching `test`, also inside agent runs.
 *
 * @param {MessagePart[]} parts - Parts.
 * @param {Function} test - Matcher.
 * @returns {MessagePart} The part, or null.
 */
function findPart(parts: MessagePart[], test: (p: MessagePart) => boolean): MessagePart {
    for (const part of parts || []) {
        if (test(part)) {
            return part;
        }
        if (part.type === 'agent') {
            const hit: MessagePart = findPart((part as Part).parts, test);
            if (hit) {
                return hit;
            }
        }
    }
    return null;
}

/**
 * Tool call by id, also inside agent runs.
 *
 * @param {MessagePart[]} parts - Parts.
 * @param {string} toolCallId - Tool call id.
 * @returns {ToolPart} The tool call, or null.
 */
function findTool(parts: MessagePart[], toolCallId: string): ToolPart {
    return findPart(parts, (p: MessagePart): boolean => p.type === 'tool' && (p as ToolPart).toolCallId === toolCallId) as ToolPart;
}

/**
 * Replaces a button's content with a check and a label for 1.6 s, then restores the original content.
 *
 * @param {HTMLElement} b - Button.
 * @param {string} label - Text shown next to the check.
 * @returns {void}
 */
function flashCopied(b: HTMLElement, label: string): void {
    const holder: HTMLElement & { _html?: Node[]; _t?: number } = b as HTMLElement & { _html?: Node[]; _t?: number };
    if (holder._t) {
        clearTimeout(holder._t);
    }
    if (!holder._html) {
        holder._html = Array.prototype.slice.call(b.childNodes);
    }
    setChildren(b, [icon('check', 'sm'), label]);
    holder._t = window.setTimeout((): void => {
        setChildren(b, holder._html);
        holder._html = null;
        holder._t = 0;
    }, 1600);
}


/**
 * Finds quoted text inside an element, ignoring whitespace, table separators and interface text (buttons, code headers).
 *
 * @param {Element} root - Element to search.
 * @param {string} quote - Quoted text.
 * @returns {Range} Range of the text, or null.
 */
function findText(root: Element, quote: string): Range {
    const skip: string = 'button, .e-assist-code-header, .e-assist-diagram-header, .e-assist-tool, .e-assist-reasoning, .e-assist-action-bar';
    const nodes: Text[] = [];
    const walker: TreeWalker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let count: Node = walker.nextNode();
    while (count) {
        if (!(count.parentElement && count.parentElement.closest(skip))) {
            nodes.push(count as Text);
        }
        count = walker.nextNode();
    }
    // Compact text (no whitespace, no '|') with a map back to [node, offset].
    let hay: string = '';
    const map: [number, number][] = [];
    nodes.forEach((tn: Text, i: number): void => {
        const text: string = tn.data;
        for (let index: number = 0; index < text.length; index++) {
            if (!/[\s|]/.test(text[index as number])) {
                hay += text[index as number];
                map.push([i, index]);
            }
        }
    });
    const needle: string = quote.replace(/[\s|]/g, '');
    const at: number = needle ? hay.indexOf(needle) : -1;
    if (at < 0) {
        return null;
    }
    const start: [number, number] = map[at as number];
    const end: [number, number] = map[at + needle.length - 1];
    const range: Range = document.createRange();
    range.setStart(nodes[start[0]], start[1]);
    range.setEnd(nodes[end[0]], end[1] + 1);
    return range;
}
