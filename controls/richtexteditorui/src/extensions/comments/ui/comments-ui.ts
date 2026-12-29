/**
 * Comments UI.
 *
 * Owns the comment views of one editor (sidebar, popup, gutter indicators and
 * the resolved-highlight stylesheet) and routes user actions between them,
 * following section 11 of the comment proposal:
 *
 * - Sidebar open: clicking a highlight or an indicator focuses the card and
 *   opens its reply box; adding a comment shows the composer as the last card in the sidebar.
 * - Sidebar closed: clicking a highlight or an indicator opens the popup with
 *   the thread cards; adding a comment opens the popup with only the composer.
 *
 * All views render from the module's view model, so they cannot disagree.
 */

import { EventHandler, L10n, addClass, createElement, detach, isNullOrUndefined, removeClass } from '@syncfusion/ej2-base';
import { CommentUser } from '@syncfusion/ej2-headless-editor';
import { SidebarPanel, SidebarPanelElements } from '../../../common/interface';
import * as events from '../../../common/constant';
import { CommentBody } from '../../../controller/interface';
import { RichTextEditorUI } from '../../../richtexteditor-ui/richtexteditor-ui';
import { CommentFilterState, CommentThreadView } from '../interface';
import { CommentInput } from '../input/comment-input';
import { CommentCardContext, CommentCardState, createAvatar } from './comment-card';
import { CommentsSidebar } from './comments-sidebar';
import { CommentPopup } from './comment-popup';
import { CommentGutter, GutterBlock } from './comment-gutter';
import { CommentHighlightStyles, threadDomId } from './highlight-styles';
import * as cls from '../classes';

/** Minimal ProseMirror node. */
interface PMNodeLike {
    isText?: boolean;
    isTextblock: boolean;
    isAtom?: boolean;
    isLeaf?: boolean;
    content: { size: number };
    nodeSize: number;
    type: { name: string };
}

/** Minimal resolved position. */
interface PMResolvedLike {
    depth: number;
    parent: PMNodeLike;
    before(depth?: number): number;
}

/** Minimal ProseMirror selection. */
interface PMSelectionLike {
    from: number;
    to: number;
    empty: boolean;
    $from: PMResolvedLike;
    toJSON(): Object;
    constructor: Function;
}

/** Minimal ProseMirror view. */
interface PMViewLike {
    state: {
        doc: { content: { size: number }; resolve(pos: number): PMResolvedLike; nodeAt(pos: number): PMNodeLike | null };
        selection: PMSelectionLike;
        tr: { setSelection(sel: Object): { scrollIntoView(): Object } };
    };
    dom: HTMLElement;
    dispatch(tr: Object): void;
    focus(): void;
    posAtDOM(node: Node, offset: number): number;
    nodeDOM(pos: number): Node | null;
    coordsAtPos(pos: number, side?: number): { left: number; right: number; top: number; bottom: number };
}

/**
 * Members of the comments module the UI uses. Declared here so the UI does not
 * import the module class.
 *
 * @hidden
 */
export interface CommentsUIModule {
    parent: RichTextEditorUI;
    viewModel: {
        filter: CommentFilterState;
        getFiltered(): CommentThreadView[];
        get(id: string): CommentThreadView | null;
        getByBlock(pos: number): CommentThreadView[];
        getOpenCountsByBlock(): Map<number, number>;
        getResolvedIds(): string[];
        getActiveThreadId(): string | null;
        ensureStatusVisible(status: string): boolean;
    };
    isSidebarOpen: boolean;
    syncStatus: string;
    syncError: string;
    canModify(): boolean;
    isOwnMessage(authorId: string): boolean;
    getCurrentUser(): CommentUser | null;
    addThread(content: CommentBody): void;
    reply(threadId: string, content: CommentBody): void;
    editMessage(threadId: string, messageId: string, content: CommentBody): void;
    deleteMessage(threadId: string, messageId: string): void;
    resolve(threadId: string): void;
    reopen(threadId: string): void;
    selectThread(threadId: string, setSelection: boolean): void;
    unselectThread(): void;
    onSidebarPanelShow(): void;
    onSidebarPanelHide(): void;
    getView(): PMViewLike | null;
}

interface SidebarStateChangedArgs {
    isOpen: boolean;
    panelId: string | null;
}

/** Block under the pointer or the caret. */
interface BlockHit {
    pos: number;
    element: HTMLElement;
    isEmpty: boolean;
}

/** Selectors of the elements that can be commented as a block. */
const BLOCK_SELECTOR: string = 'p, h1, h2, h3, h4, h5, h6, pre, img, hr';

/**
 * Comments UI.
 *
 * @hidden
 */
export class CommentsUI {
    private module: CommentsUIModule;
    private parent: RichTextEditorUI;
    private l10n: L10n;
    private sidebar: CommentsSidebar;
    private sidebarPanel: SidebarPanel;
    private isSidebarPanelRequested: boolean = false;
    private popup: CommentPopup;
    private gutter: CommentGutter;
    private highlights: CommentHighlightStyles;
    private sidebarComposer: CommentInput;
    private sidebarComposerCard: HTMLElement = null;
    private states: Map<string, CommentCardState> = new Map<string, CommentCardState>();
    private cardContext: CommentCardContext;
    private pendingSelection: Object = null;
    private composerRange: { from: number; to: number } | null = null;
    private selectionAnchor: HTMLElement | null = null;
    private newThreadRange: { from: number; to: number } | null = null;
    private selectingFromUI: boolean = false;
    private focusAfterCreate: boolean = false;
    private isDestroyed: boolean = false;
    private wasCommentsPanelOpen: boolean = false;

    constructor(module: CommentsUIModule) {
        this.module = module;
        this.parent = module.parent;
        this.l10n = this.parent.serviceLocator.getService<L10n>('rteLocale');
        this.cardContext = this.createCardContext();
        this.sidebarPanel = {
            id: 'comments',
            text: this.l10n.getConstant('comments'),
            iconCss: 'e-icons e-comment-show',
            render: (elements: SidebarPanelElements): void => this.renderSidebar(elements),
            onShow: (): void => this.module.onSidebarPanelShow(),
            onHide: (): void => this.onSidebarPanelHide(),
            destroy: (): void => this.destroySidebar()
        };
        this.parent.on(events.sidebarStateChanged, this.onSidebarStateChanged, this);
        const root: HTMLElement = this.parent.rootElement;
        this.highlights = new CommentHighlightStyles(this.parent.element);
        root.classList.add('e-rte-comments-enabled');
        const container: HTMLElement = this.getContentContainer();
        if (container && this.parent.inputElement) {
            this.gutter = new CommentGutter(container, this.parent.inputElement, {
                l10n: this.l10n,
                getCountedBlocks: (): GutterBlock[] => this.getCountedBlocks(),
                findBlock: (target: HTMLElement): BlockHit | null => this.findBlock(target),
                getCaretBlock: (): BlockHit | null => this.getCaretBlock(),
                getActiveBlockPos: (): number => this.getActiveBlockPos(),
                canModify: (): boolean => this.module.canModify(),
                isDisabled: (): boolean => this.parent.enabled === false,
                onIndicatorClick: (pos: number, indicator: HTMLElement): void => this.onIndicatorClick(pos, indicator)
            });
        }
        this.refresh('init');
    }

    // ── Refresh ─────────────────────────────────────────────────────────

    /**
     * Re-renders the views.
     *
     * @param {string} reason - Engine action, `document`, `sync`, `sidebar`, `model` or `init`.
     * @param {string} threadId - Thread the change is about.
     * @returns {void}
     * @hidden
     */
    public refresh(reason: string, threadId?: string): void {
        if (this.isDestroyed) {
            return;
        }
        this.highlights.update(this.module.viewModel.getResolvedIds());
        if (reason === 'model') {
            this.refreshPermissions();
            this.sidebarPanel.text = this.l10n.getConstant('comments');
        }
        if (reason === 'sidebar') {
            this.onSidebarToggled();
        }
        if (this.sidebar && this.module.isSidebarOpen) {
            this.sidebar.renderThreads(this.module.viewModel.getFiltered(), this.module.viewModel.getActiveThreadId());
            this.sidebar.setSyncStatus(this.module.syncStatus, this.module.syncError);
        }
        if (this.popup) {
            this.popup.refresh((id: string): CommentThreadView | null => this.module.viewModel.get(id));
        }
        if (this.gutter) {
            this.gutter.schedule();
        }
        if (reason === 'threadSelected' && threadId) {
            if (this.selectingFromUI) {
                this.selectingFromUI = false;
            } else {
                this.onThreadActivatedFromContent(threadId);
            }
        }
        if (reason === 'threadCreated' && threadId && this.focusAfterCreate) {
            this.focusAfterCreate = false;
            this.module.selectThread(threadId, false);
            if (this.module.isSidebarOpen && this.sidebar) {
                this.scrollSidebarToCard(threadId);
            }
            this.newThreadRange = null;
        }
    }

    /**
     * Handles caret moves for the touch indicator.
     *
     * @returns {void}
     * @hidden
     */
    public onCaretMove(): void {
        if (this.gutter) {
            this.gutter.onCaretMove();
        }
    }

    /**
     * Repositions the floating views after a scroll or resize.
     *
     * @returns {void}
     * @hidden
     */
    public reposition(): void {
        if (this.gutter) {
            this.gutter.schedule();
        }
        if (this.selectionAnchor && this.selectionAnchor.isConnected) {
            this.placeSelectionAnchor(this.selectionAnchor);
        }
        if (this.popup) {
            this.popup.reposition();
        }
    }

    // ── Entry points ────────────────────────────────────────────────────

    /**
     * Opens the new-comment composer for the current selection, or for a whole block.
     * Used by the toolbar, the shortcut and the gutter indicator.
     *
     * @param {number} blockPos - Block to comment as a whole. Omit to use the current selection.
     * @param {HTMLElement} anchor - Indicator the popup is placed against.
     * @returns {boolean} `true` when the composer opened.
     * @hidden
     */
    public openComposer(blockPos?: number, anchor?: HTMLElement): boolean {
        const view: PMViewLike | null = this.module.getView();
        if (!view || !this.module.canModify()) {
            return false;
        }
        if (!isNullOrUndefined(blockPos)) {
            if (!this.selectBlock(view, blockPos)) {
                return false;
            }
        }
        const selection: PMSelectionLike = view.state.selection;
        if (selection.empty) {
            return false;
        }
        this.pendingSelection = selection.toJSON();
        const startBlock: BlockHit | null = this.blockAtPos(view, isNullOrUndefined(blockPos) ? selection.from : blockPos);
        const composer: CommentInput = new CommentInput({
            l10n: this.l10n,
            placeholder: this.l10n.getConstant('commentPlaceholder'),
            mode: 'confirm',
            avatar: createAvatar(this.module.getCurrentUser()),
            enableRtl: this.parent.enableRtl,
            lang: this.getLang(),
            cssClass: 'e-rte-comment-composer',
            cancelLabel: this.l10n.getConstant('commentCancel'),
            submitLabel: this.l10n.getConstant('commentPost'),
            onSubmit: (content: CommentBody): void => {
                this.submitNewThread(content);
            },
            onEnterSubmit: (): void => {
                if (this.parent.quickToolbarModule) {
                    this.parent.quickToolbarModule.suppressNextEnterKeyUp();
                }
            },
            onCancel: (): void => {
                this.closeComposer();
            }
        });
        if (this.module.isSidebarOpen && this.sidebar) {
            this.closeComposer();
            this.sidebarComposer = composer;
            this.sidebarComposerCard = createElement('div', { className: 'e-card ' + cls.CLS_COMMENT_CARD + ' ' + cls.CLS_COMMENT_SIDEBAR_COMPOSER + ' e-rte-comment-composer-card' });
            this.sidebarComposerCard.appendChild(composer.element);
            this.sidebar.showComposerCard(this.sidebarComposerCard);
            this.sidebar.renderThreads(this.module.viewModel.getFiltered(), this.module.viewModel.getActiveThreadId());
            this.scrollSidebarToCard(null);
            EventHandler.add(document, 'mousedown', this.onComposerOutsideDown, this);
            composer.focus();
        } else {
            const target: HTMLElement = this.createSelectionAnchor(selection.from, selection.to) || anchor || (startBlock && this.gutter
                ? this.gutter.ensureIndicator(startBlock.pos, startBlock.element) : null) || (startBlock ? startBlock.element : view.dom);
            this.ensurePopup().showComposer(composer, target);
            if (this.parent.quickToolbarModule) {
                this.parent.quickToolbarModule.hideQuickToolbars(true);
            }
        }
        return true;
    }

    /**
     * Opens the sidebar view after the module state changed.
     *
     * @returns {void}
     */
    private onSidebarToggled(): void {
        if (this.module.isSidebarOpen) {
            const active: string | null = this.module.viewModel.getActiveThreadId();
            if (this.popup) {
                this.popup.hide();
            }
            if (this.sidebar) {
                this.sidebar.setFilter(this.module.viewModel.filter);
                this.sidebar.renderThreads(this.module.viewModel.getFiltered(), active);
                if (active) {
                    this.sidebar.scrollToCard(active);
                }
            }
        } else {
            this.closeComposer();
        }
        if (this.gutter) {
            this.gutter.schedule();
        }
    }

    // ── Activation ──────────────────────────────────────────────────────

    private onThreadActivatedFromContent(threadId: string): void {
        const view: CommentThreadView | null = this.module.viewModel.get(threadId);
        if (!view) {
            return;
        }
        if (this.module.isSidebarOpen) {
            this.focusCardInSidebar(view);
        } else {
            this.showThreadsInPopup([view]);
        }
    }

    private onIndicatorClick(pos: number, indicator: HTMLElement): void {
        const views: CommentThreadView[] = this.module.viewModel.getByBlock(pos)
            .filter((view: CommentThreadView): boolean => view.status === 'open');
        if (!views.length) {
            this.openComposer(pos, indicator);
            return;
        }
        this.selectFromUI(views[0].id, false);
        if (this.module.isSidebarOpen) {
            this.focusCardInSidebar(views[0]);
        } else {
            this.ensurePopup().showThreads(views, indicator);
        }
    }

    private focusCardInSidebar(view: CommentThreadView): void {
        const sidebar: CommentsSidebar = this.sidebar;
        if (!sidebar) {
            return;
        }
        if (this.module.viewModel.ensureStatusVisible(view.status)) {
            sidebar.setFilter(this.module.viewModel.filter);
        }
        sidebar.renderThreads(this.module.viewModel.getFiltered(), view.id);
        sidebar.scrollToCard(view.id);
    }

    private showThreadsInPopup(views: CommentThreadView[]): void {
        const view: CommentThreadView = views[0];
        if (!this.newThreadRange && this.popup && this.popup.isOpen() && !this.popup.isComposer &&
            this.popup.threadIds.length === views.length && this.popup.threadIds.indexOf(view.id) !== -1) {
            // The thread is already open: keep it where it is, e.g. while the reply box is used.
            return;
        }
        let anchor: HTMLElement = null;
        const segments: ReadonlyArray<{ kind: string; from?: number; to?: number }> =
            (view.anchor ? view.anchor.segments : []) as unknown as ReadonlyArray<{ kind: string; from?: number; to?: number }>;
        if (!this.newThreadRange && segments.length && segments[0].kind === 'inline') {
            // Open below the commented text, as when the comment was created.
            anchor = this.createSelectionAnchor(segments[0].from, segments[segments.length - 1].to);
        }
        if (this.newThreadRange) {
            // A thread just created from the composer stays where the composer was, below the selected text.
            this.composerRange = this.newThreadRange;
            anchor = this.createSelectionAnchor(this.newThreadRange.from, this.newThreadRange.to);
            this.newThreadRange = null;
        }
        if (!anchor && this.gutter && view.blockPos >= 0) {
            const element: HTMLElement = this.blockElement(view.blockPos);
            anchor = element ? this.gutter.ensureIndicator(view.blockPos, element) : null;
        }
        if (!anchor) {
            anchor = this.parent.inputElement.querySelector('[aria-describedby="' + threadDomId(view.id) + '"]') as HTMLElement ||
                this.parent.inputElement.querySelector('[data-comment-thread="' + view.id.replace(/"/g, '') + '"]') as HTMLElement;
        }
        if (!anchor) {
            return;
        }
        this.ensurePopup().showThreads(views, anchor);
    }

    // ── New thread ──────────────────────────────────────────────────────

    private submitNewThread(content: CommentBody): void {
        const view: PMViewLike | null = this.module.getView();
        if (view && this.pendingSelection) {
            const SelectionBase: { fromJSON(doc: Object, json: Object): Object } = this.selectionBase(view);
            try {
                view.dispatch(view.state.tr.setSelection(SelectionBase.fromJSON(view.state.doc, this.pendingSelection)));
            } catch (e) {
                // The selection no longer exists; the current selection is used.
            }
        }
        this.focusAfterCreate = true;
        this.newThreadRange = this.module.isSidebarOpen ? null : this.composerRange;
        this.module.addThread(content);
        this.newThreadRange = null;
        this.pendingSelection = null;
        this.closeComposer();
    }

    /**
     * Scrolls the sidebar to a thread's card, with its top at the top of the sidebar. Without a thread id it
     * scrolls to the bottom, where the composer card is. Only the card scrolled to keeps the end-of-list spacing.
     *
     * @param {string | null} threadId - Thread to show, or `null` for the composer at the bottom.
     * @returns {void}
     */
    private scrollSidebarToCard(threadId: string | null): void {
        if (!this.sidebar) {
            return;
        }
        const root: HTMLElement = this.sidebar.element;
        const cards: NodeListOf<HTMLElement> = root.querySelectorAll('.' + cls.CLS_COMMENT_CARD);
        const card: HTMLElement = threadId
            ? root.querySelector('[data-thread-id="' + threadId + '"]') as HTMLElement
            : (cards.length ? cards[cards.length - 1] : null);
        const scroller: HTMLElement = card ? card.closest('.e-rte-ui-sidebar-content') as HTMLElement : null;
        if (!scroller) {
            return;
        }
        const marked: NodeListOf<HTMLElement> = root.querySelectorAll('.' + cls.CLS_COMMENT_CARD_SCROLL_END);
        for (let i: number = 0; i < marked.length; i++) {
            removeClass([marked[i as number]], cls.CLS_COMMENT_CARD_SCROLL_END);
        }
        addClass([card], cls.CLS_COMMENT_CARD_SCROLL_END);
        if (threadId) {
            scroller.scrollTop += card.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
        } else {
            scroller.scrollTop = scroller.scrollHeight;
        }
    }

    /**
     * Creates the invisible element that marks the selected text on the page. The
     * composer popup is placed against it, so it opens just below the selection.
     *
     * @param {number} from - Selection start.
     * @param {number} to - Selection end.
     * @returns {HTMLElement | null} Anchor, or `null` when the selection has no screen position.
     */
    private createSelectionAnchor(from: number, to: number): HTMLElement | null {
        const element: HTMLElement = createElement('div', {
            className: cls.CLS_COMMENT_SELECTION_ANCHOR,
            attrs: { 'aria-hidden': 'true' }
        });
        element.style.cssText = 'position: absolute; pointer-events: none; visibility: hidden;';
        document.body.appendChild(element);
        this.composerRange = { from: from, to: to };
        if (!this.placeSelectionAnchor(element)) {
            detach(element);
            this.composerRange = null;
            return null;
        }
        this.selectionAnchor = element;
        return element;
    }

    private placeSelectionAnchor(element: HTMLElement): boolean {
        const view: PMViewLike | null = this.module.getView();
        if (!view || !this.composerRange) {
            return false;
        }
        try {
            const size: number = view.state.doc.content.size;
            const start: { left: number; right: number; top: number; bottom: number } =
                view.coordsAtPos(Math.min(this.composerRange.from, size));
            const end: { left: number; right: number; top: number; bottom: number } =
                view.coordsAtPos(Math.min(this.composerRange.to, size), -1);
            const left: number = Math.min(start.left, end.left);
            element.style.left = (left + window.pageXOffset) + 'px';
            element.style.top = (start.top + window.pageYOffset) + 'px';
            element.style.width = Math.max(Math.max(start.right, end.right) - left, 1) + 'px';
            element.style.height = Math.max(end.bottom - start.top, 1) + 'px';
            return true;
        } catch (e) {
            return false;
        }
    }

    private closeComposer(): void {
        if (!this.popup || this.popup.isComposer || !this.popup.isOpen()) {
            // Keep the anchor when the popup already shows the new thread against it.
            this.composerRange = null;
            this.selectionAnchor = null;
        }
        if (this.sidebarComposer) {
            this.sidebarComposer.destroy();
            this.sidebarComposer = null;
        }
        if (this.sidebarComposerCard) {
            EventHandler.remove(document, 'mousedown', this.onComposerOutsideDown);
            detach(this.sidebarComposerCard);
            this.sidebarComposerCard = null;
            if (this.sidebar) {
                this.sidebar.renderThreads(this.module.viewModel.getFiltered(), this.module.viewModel.getActiveThreadId());
            }
        }
        if (this.popup && this.popup.isComposer) {
            this.popup.hide();
        }
    }

    /**
     * Removes the sidebar composer on a click outside it, but only while it is empty.
     *
     * @param {MouseEvent} e - Mouse down event.
     * @returns {void}
     */
    private readonly onComposerOutsideDown: (e: MouseEvent) => void = (e: MouseEvent): void => {
        if (this.sidebarComposerCard && !this.sidebarComposerCard.contains(e.target as Node) && this.sidebarComposer.isEmpty()) {
            this.closeComposer();
        }
    };

    // ── Selection helpers ───────────────────────────────────────────────

    private selectionBase(view: PMViewLike): { fromJSON(doc: Object, json: Object): Object } {
        // `TextSelection` extends `Selection`; `Selection.fromJSON` builds text and node selections.
        return Object.getPrototypeOf(view.state.selection.constructor) as { fromJSON(doc: Object, json: Object): Object };
    }

    private selectBlock(view: PMViewLike, pos: number): boolean {
        try {
            const node: PMNodeLike | null = view.state.doc.nodeAt(pos);
            if (!node || (node.isTextblock && node.content.size === 0)) {
                return false;
            }
            const SelectionBase: { fromJSON(doc: Object, json: Object): Object } = this.selectionBase(view);
            const json: Object = node.isTextblock ? { type: 'text', anchor: pos + 1, head: pos + 1 + node.content.size } :
                { type: 'node', anchor: pos };
            view.dispatch(view.state.tr.setSelection(SelectionBase.fromJSON(view.state.doc, json)));
            return true;
        } catch (e) {
            return false;
        }
    }

    private blockAtPos(view: PMViewLike, pos: number): BlockHit | null {
        try {
            const node: PMNodeLike | null = view.state.doc.nodeAt(pos);
            if (node && !node.isText && !node.isTextblock && (node.isAtom || node.isLeaf)) {
                const element: HTMLElement = view.nodeDOM(pos) as HTMLElement;
                return element && element.nodeType === 1 ? { pos: pos, element: element, isEmpty: false } : null;
            }
            const $pos: PMResolvedLike = view.state.doc.resolve(pos);
            if (!$pos.parent.isTextblock || $pos.depth < 1) {
                return node && node.isTextblock ? this.hit(view, pos, node) : null;
            }
            const blockPos: number = $pos.before($pos.depth);
            return this.hit(view, blockPos, $pos.parent);
        } catch (e) {
            return null;
        }
    }

    private hit(view: PMViewLike, pos: number, node: PMNodeLike): BlockHit | null {
        const element: HTMLElement = view.nodeDOM(pos) as HTMLElement;
        if (!element || element.nodeType !== 1) {
            return null;
        }
        return { pos: pos, element: element, isEmpty: node.isTextblock && node.content.size === 0 };
    }

    private findBlock(target: HTMLElement): BlockHit | null {
        const view: PMViewLike | null = this.module.getView();
        if (!view || !target || !target.closest) {
            return null;
        }
        const element: HTMLElement = target.closest(BLOCK_SELECTOR) as HTMLElement;
        if (!element || !view.dom.contains(element)) {
            return null;
        }
        try {
            const pos: number = view.posAtDOM(element, 0);
            const node: PMNodeLike | null = view.state.doc.nodeAt(pos);
            if (node && !node.isText && !node.isTextblock && (node.isAtom || node.isLeaf)) {
                return { pos: pos, element: element, isEmpty: false };
            }
            return this.blockAtPos(view, pos);
        } catch (e) {
            return null;
        }
    }

    private getCaretBlock(): BlockHit | null {
        const view: PMViewLike | null = this.module.getView();
        return view ? this.blockAtPos(view, view.state.selection.from) : null;
    }

    private blockElement(pos: number): HTMLElement | null {
        const view: PMViewLike | null = this.module.getView();
        if (!view) {
            return null;
        }
        try {
            const element: Node = view.nodeDOM(pos);
            return element && element.nodeType === 1 ? element as HTMLElement : null;
        } catch (e) {
            return null;
        }
    }

    private getCountedBlocks(): GutterBlock[] {
        const blocks: GutterBlock[] = [];
        this.module.viewModel.getOpenCountsByBlock().forEach((count: number, pos: number): void => {
            const element: HTMLElement | null = this.blockElement(pos);
            if (element) {
                blocks.push({ pos: pos, element: element, count: count });
            }
        });
        return blocks;
    }

    private getActiveBlockPos(): number {
        const id: string | null = this.module.viewModel.getActiveThreadId();
        const view: CommentThreadView | null = id ? this.module.viewModel.get(id) : null;
        return view ? view.blockPos : -1;
    }

    // ── Views ───────────────────────────────────────────────────────────

    private renderSidebar(elements: SidebarPanelElements): void {
        if (this.sidebar || this.isDestroyed) {
            return;
        }
        this.sidebar = new CommentsSidebar(elements, {
            l10n: this.l10n,
            enableRtl: this.parent.enableRtl,
            cardContext: this.cardContext,
            onFilterChange: (filter: CommentFilterState): void => {
                this.module.viewModel.filter = filter;
                if (this.sidebar) {
                    this.sidebar.renderThreads(this.module.viewModel.getFiltered(), this.module.viewModel.getActiveThreadId());
                }
            }
        });
    }

    private destroySidebar(): void {
        if (this.sidebar) {
            this.sidebar.destroy();
            this.sidebar = null;
        }
    }

    private onSidebarPanelHide(): void {
        this.wasCommentsPanelOpen = this.module.isSidebarOpen;
        this.module.onSidebarPanelHide();
    }

    /**
     * Requests the shared sidebar to show Comments.
     *
     * @returns {void}
     * @hidden
     */
    public openSidebar(): void {
        if (this.isDestroyed) {
            return;
        }
        this.isSidebarPanelRequested = true;
        this.parent.notify(events.sidebarPanelRequest, { action: 'open', panel: this.sidebarPanel });
    }

    /**
     * Requests the shared sidebar to close Comments.
     *
     * @returns {void}
     * @hidden
     */
    public closeSidebar(): void {
        if (this.isDestroyed || !this.isSidebarPanelRequested) {
            return;
        }
        this.parent.notify(events.sidebarPanelRequest, { action: 'close', panelId: this.sidebarPanel.id });
    }

    private removeSidebarPanel(): void {
        if (!this.isSidebarPanelRequested) {
            return;
        }
        this.parent.notify(events.sidebarPanelRequest, { action: 'remove', panelId: this.sidebarPanel.id });
        this.isSidebarPanelRequested = false;
    }

    private onSidebarStateChanged(args: SidebarStateChangedArgs): void {
        if (this.isDestroyed || !args) {
            return;
        }
        if (args.isOpen) {
            this.wasCommentsPanelOpen = false;
            return;
        }
        if (!this.wasCommentsPanelOpen) {
            return;
        }
        this.wasCommentsPanelOpen = false;
        const active: string | null = this.module.viewModel.getActiveThreadId();
        const view: CommentThreadView | null = active ? this.module.viewModel.get(active) : null;
        if (view) {
            this.showThreadsInPopup([view]);
        }
    }

    private ensurePopup(): CommentPopup {
        if (!this.popup) {
            this.popup = new CommentPopup({
                l10n: this.l10n,
                enableRtl: this.parent.enableRtl,
                zIndex: 1003,
                cardContext: this.cardContext,
                onClose: (): void => {
                    const wasThreads: boolean = this.popup.threadIds.length > 0;
                    this.popup.hide();
                    this.pendingSelection = null;
                    if (wasThreads) {
                        this.module.unselectThread();
                    }
                }
            });
        }
        return this.popup;
    }

    private refreshPermissions(): void {
        if (!this.module.canModify()) {
            this.closeComposer();
        }
        if (this.sidebar) {
            this.sidebar.refreshCards();
        }
        if (this.popup) {
            this.popup.refreshCards();
        }
    }

    private getContentContainer(): HTMLElement {
        const input: HTMLElement = this.parent.inputElement;
        const container: HTMLElement = input ? input.closest('.e-rte-ui-content-container') as HTMLElement : null;
        return container || (input ? input.parentElement : null);
    }

    private getLang(): string {
        const locale: string = this.parent.locale;
        return locale && locale !== 'en' ? locale : 'en-US';
    }

    private getState(threadId: string): CommentCardState {
        let state: CommentCardState = this.states.get(threadId);
        if (!state) {
            state = { editingMessageId: null, collapsed: false, replyDraft: null };
            this.states.set(threadId, state);
        }
        return state;
    }

    private createCardContext(): CommentCardContext {
        return {
            l10n: this.l10n,
            enableRtl: this.parent.enableRtl,
            lang: this.getLang(),
            menuViewport: this.parent.element,
            canModify: (): boolean => this.module.canModify(),
            isOwnMessage: (authorId: string): boolean => this.module.isOwnMessage(authorId),
            getCurrentUser: (): CommentUser | null => this.module.getCurrentUser(),
            getState: (threadId: string): CommentCardState => this.getState(threadId),
            onSelect: (threadId: string): void => {
                this.selectFromUI(threadId, true);
                this.scrollAnchorIntoView(threadId);
            },
            onReply: (threadId: string, content: CommentBody): void => this.module.reply(threadId, content),
            onEdit: (threadId: string, messageId: string, content: CommentBody): void =>
                this.module.editMessage(threadId, messageId, content),
            onDelete: (threadId: string, messageId: string): void => this.module.deleteMessage(threadId, messageId),
            onResolve: (threadId: string): void => this.module.resolve(threadId),
            onReopen: (threadId: string): void => this.module.reopen(threadId),
            onStateChange: (): void => {
                if (this.popup) {
                    this.popup.reposition();
                }
            }
        };
    }

    private selectFromUI(threadId: string, setSelection: boolean): void {
        // The engine raises `threadSelected` only when the active thread changes.
        if (this.module.viewModel.getActiveThreadId() !== threadId) {
            this.selectingFromUI = true;
        }
        this.module.selectThread(threadId, setSelection);
    }

    private scrollAnchorIntoView(threadId: string): void {
        const anchor: HTMLElement = this.parent.inputElement.querySelector(
            '[aria-describedby="' + threadDomId(threadId) + '"], [data-comment-threads~="' + threadId.replace(/"/g, '') + '"]') as HTMLElement;
        if (anchor && anchor.scrollIntoView) {
            anchor.scrollIntoView({ block: 'center' });
        }
    }

    /**
     * Destroys every view.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.isDestroyed = true;
        this.parent.off(events.sidebarStateChanged, this.onSidebarStateChanged);
        this.removeSidebarPanel();
        this.closeComposer();
        if (this.popup) {
            this.popup.destroy();
            this.popup = null;
        }
        this.destroySidebar();
        if (this.gutter) {
            this.gutter.destroy();
            this.gutter = null;
        }
        if (this.highlights) {
            this.highlights.destroy();
            this.highlights = null;
        }
        if (this.parent.rootElement) {
            this.parent.rootElement.classList.remove('e-rte-comments-enabled');
        }
        this.states.clear();
    }
}
