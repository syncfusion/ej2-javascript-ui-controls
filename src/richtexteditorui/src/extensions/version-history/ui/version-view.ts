/**
 * Read-only version view.
 *
 * Replaces the toolbar with a top bar (Back to edit, Restore, change counter with
 * previous and next) and shows the selected version's HTML with its changes
 * highlighted. The live editor stays mounted, hidden and inert, so it keeps
 * receiving collaborative updates.
 */
import { L10n, createElement, detach } from '@syncfusion/ej2-base';
import { Tooltip, TooltipEventArgs } from '@syncfusion/ej2-popups';
import * as cls from '../classes';

/**
 * Module members the view uses.
 *
 * @hidden
 */
export interface VersionViewHost {
    /** Localized strings. */
    l10n: L10n;
    /** Right-to-left layout. */
    enableRtl: boolean;
    /** Leaves the view. */
    onBack(): void;
    /** Restores the shown version. */
    onRestore(): void;
    /** Opens the History panel. */
    onOpenHistory(): void;
}

/**
 * What the view shows.
 *
 * @hidden
 */
export interface VersionViewContent {
    /** Version id. */
    id: string;
    /** Title read by screen readers. */
    title: string;
    /** Sanitized HTML. Changes carry `data-vh-change`. */
    html: string;
    /** Tooltip text of every change. */
    tooltip: string;
    /** Whether Restore is enabled. */
    canRestore: boolean;
    /** Notice shown instead of the content (schema mismatch, unavailable). */
    notice?: string;
}

/**
 * @hidden
 */
export class VersionViewer {
    /** View root. */
    public readonly element: HTMLElement;
    private host: VersionViewHost;
    private root: HTMLElement;
    private hidden: HTMLElement[];
    private content: HTMLElement;
    private notice: HTMLElement;
    private counter: HTMLElement;
    private prev: HTMLButtonElement;
    private next: HTMLButtonElement;
    private restore: HTMLButtonElement;
    private back: HTMLButtonElement;
    private history: HTMLButtonElement;
    private historyGroup: HTMLElement;
    private tooltip: Tooltip;
    private changeIds: string[] = [];
    private active: number = -1;
    private shownId: string | null = null;

    /**
     * @param {HTMLElement} root - Editor container. The view is appended to it.
     * @param {HTMLElement[]} hidden - Elements hidden and made inert while the view is shown.
     * @param {VersionViewHost} host - Module callbacks.
     */
    constructor(root: HTMLElement, hidden: HTMLElement[], host: VersionViewHost) {
        this.host = host;
        this.root = root;
        this.hidden = hidden;
        const l10n: L10n = host.l10n;
        this.element = createElement('div', { className: cls.CLS_VH_VIEW });
        const bar: HTMLElement = createElement('div', {
            className: cls.CLS_VH_TOPBAR, attrs: { role: 'toolbar', 'aria-label': l10n.getConstant('versionHistory') }
        });
        this.back = this.button('e-vh-back', 'e-icons e-arrow-left', l10n.getConstant('versionBackToEdit'), true);
        this.restore = this.button('e-vh-restore', 'e-icons e-reset', l10n.getConstant('versionRestore'), true);
        const left: HTMLElement = createElement('div', { className: 'e-vh-topbar-left' });
        left.appendChild(this.back);
        left.appendChild(createElement('span', { className: 'e-vh-divider', attrs: { 'aria-hidden': 'true' } }));
        left.appendChild(this.restore);
        // Shown only while the History panel is closed, so the user can get back to the list of versions.
        this.history = this.button('e-vh-open-history', 'e-icons e-history', l10n.getConstant('versionOpenHistory'), true);
        this.historyGroup = createElement('span', { className: 'e-vh-history-group' });
        this.historyGroup.appendChild(createElement('span', { className: 'e-vh-divider', attrs: { 'aria-hidden': 'true' } }));
        this.historyGroup.appendChild(this.history);
        left.appendChild(this.historyGroup);
        const right: HTMLElement = createElement('div', { className: 'e-vh-topbar-right' });
        this.counter = createElement('span', { className: cls.CLS_VH_COUNTER, attrs: { 'aria-live': 'polite' } });
        this.prev = this.button('e-vh-prev', 'e-icons e-chevron-up', l10n.getConstant('versionPrevChange'), false);
        this.next = this.button('e-vh-next', 'e-icons e-chevron-down', l10n.getConstant('versionNextChange'), false);
        right.appendChild(this.counter);
        right.appendChild(this.prev);
        right.appendChild(this.next);
        bar.appendChild(left);
        bar.appendChild(right);
        this.notice = createElement('div', { className: cls.CLS_VH_NOTICE, attrs: { role: 'status' } });
        this.content = createElement('div', {
            className: cls.CLS_VH_VIEW_CONTENT + ' e-content e-headless-editor',
            attrs: { 'aria-readonly': 'true', role: 'document', tabindex: '0' }
        });
        this.element.appendChild(bar);
        this.element.appendChild(this.notice);
        this.element.appendChild(this.content);
        this.element.style.display = 'none';
        root.appendChild(this.element);
        this.back.addEventListener('click', this.onBackClick);
        this.restore.addEventListener('click', this.onRestoreClick);
        this.history.addEventListener('click', this.onHistoryClick);
        this.prev.addEventListener('click', this.onPrevClick);
        this.next.addEventListener('click', this.onNextClick);
        this.element.addEventListener('keydown', this.onKeyDown);
        this.tooltip = new Tooltip({
            target: '[data-vh-change]',
            cssClass: cls.CLS_VH_TOOLTIP,
            enableRtl: host.enableRtl,
            beforeRender: (args: TooltipEventArgs): void => {
                this.tooltip.content = (args.target as HTMLElement).getAttribute('data-vh-tooltip') || '';
            }
        });
        this.tooltip.appendTo(this.content);
    }

    /**
     * Id of the shown version.
     *
     * @returns {string | null} Id, or null when the view is hidden.
     */
    public getShownId(): string | null {
        return this.shownId;
    }

    /**
     * Number of changes shown.
     *
     * @returns {number} Count.
     */
    public getChangeCount(): number {
        return this.changeIds.length;
    }

    /**
     * Index of the active change, or -1.
     *
     * @returns {number} Index.
     */
    public getActiveIndex(): number {
        return this.active;
    }

    /**
     * Shows a version.
     *
     * @param {VersionViewContent} value - What to show.
     * @returns {void}
     */
    public show(value: VersionViewContent): void {
        this.shownId = value.id;
        this.content.innerHTML = value.notice ? '' : value.html;
        this.content.setAttribute('aria-label', value.title);
        this.notice.textContent = value.notice || '';
        this.notice.style.display = value.notice ? '' : 'none';
        this.restore.disabled = !value.canRestore || !!value.notice;
        const spans: NodeListOf<HTMLElement> = this.content.querySelectorAll('[data-vh-change]');
        this.changeIds = [];
        for (let i: number = 0; i < spans.length; i++) {
            const id: string = spans[i as number].getAttribute('data-vh-change');
            spans[i as number].setAttribute('data-vh-tooltip', value.tooltip);
            if (this.changeIds.indexOf(id) === -1) {
                this.changeIds.push(id);
            }
        }
        this.root.classList.add(cls.CLS_VH_VIEWING);
        for (let i: number = 0; i < this.hidden.length; i++) {
            this.hidden[i as number].setAttribute('inert', '');
            this.hidden[i as number].setAttribute('aria-hidden', 'true');
        }
        this.element.style.display = '';
        this.activate(this.changeIds.length ? 0 : -1);
    }

    /**
     * Shows "Open version history" only while the History panel is closed.
     *
     * @param {boolean} open - Whether the History panel is open.
     * @returns {void}
     * @hidden
     */
    public setHistoryOpen(open: boolean): void {
        this.historyGroup.style.display = open ? 'none' : '';
    }

    /**
     * Enables or disables Restore.
     *
     * @param {boolean} enabled - Whether the shown version can be restored.
     * @returns {void}
     * @hidden
     */
    public setCanRestore(enabled: boolean): void {
        this.restore.disabled = !enabled || this.notice.style.display !== 'none';
    }

    /**
     * Moves to the next (`1`) or previous (`-1`) change.
     *
     * @param {number} step - Direction.
     * @returns {void}
     */
    public move(step: number): void {
        if (!this.changeIds.length) {
            return;
        }
        const count: number = this.changeIds.length;
        this.activate((this.active + step + count) % count);
    }

    /**
     * Hides the view and gives the editor back.
     *
     * @returns {void}
     */
    public hide(): void {
        this.shownId = null;
        this.changeIds = [];
        this.active = -1;
        this.content.innerHTML = '';
        this.element.style.display = 'none';
        this.root.classList.remove(cls.CLS_VH_VIEWING);
        for (let i: number = 0; i < this.hidden.length; i++) {
            this.hidden[i as number].removeAttribute('inert');
            this.hidden[i as number].removeAttribute('aria-hidden');
        }
    }

    /**
     * Focuses the top bar's first button.
     *
     * @returns {void}
     */
    public focus(): void {
        this.back.focus();
    }

    /**
     * Releases the view.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.hide();
        this.back.removeEventListener('click', this.onBackClick);
        this.restore.removeEventListener('click', this.onRestoreClick);
        this.history.removeEventListener('click', this.onHistoryClick);
        this.prev.removeEventListener('click', this.onPrevClick);
        this.next.removeEventListener('click', this.onNextClick);
        this.element.removeEventListener('keydown', this.onKeyDown);
        this.tooltip.destroy();
        detach(this.element);
    }

    private activate(index: number): void {
        const previous: NodeListOf<HTMLElement> = this.content.querySelectorAll('.' + cls.CLS_VH_ACTIVE_CHANGE);
        for (let i: number = 0; i < previous.length; i++) {
            previous[i as number].classList.remove(cls.CLS_VH_ACTIVE_CHANGE);
        }
        this.active = index;
        const count: number = this.changeIds.length;
        this.counter.textContent = count ? this.host.l10n.getConstant('versionChangeCounter')
            .replace('{0}', String(index + 1)).replace('{1}', String(count)) : '';
        this.counter.style.display = count ? '' : 'none';
        this.prev.disabled = count < 2;
        this.next.disabled = count < 2;
        if (index < 0) {
            return;
        }
        const spans: NodeListOf<HTMLElement> = this.content.querySelectorAll('[data-vh-change="' + this.changeIds[index as number] + '"]');
        for (let i: number = 0; i < spans.length; i++) {
            spans[i as number].classList.add(cls.CLS_VH_ACTIVE_CHANGE);
        }
        if (spans.length && typeof spans[0].scrollIntoView === 'function') {
            spans[0].scrollIntoView({ block: 'nearest' });
        }
    }

    private button(className: string, icon: string, label: string, withText: boolean): HTMLButtonElement {
        const button: HTMLButtonElement = createElement('button', {
            className: 'e-btn e-flat e-small ' + className,
            attrs: { type: 'button', 'aria-label': label, title: label }
        }) as HTMLButtonElement;
        button.appendChild(createElement('span', { className: icon + ' e-btn-icon', attrs: { 'aria-hidden': 'true' } }));
        if (withText) {
            const text: HTMLElement = createElement('span', { className: 'e-vh-btn-text' });
            text.textContent = label;
            button.appendChild(text);
        }
        return button;
    }

    /**
     * Handles keyboard navigation.
     *
     * @param {KeyboardEvent} e - Event.
     * @returns {void}
     */
    private readonly onKeyDown: (e: KeyboardEvent) => void = (e: KeyboardEvent): void => {
        if (e.key === 'Escape') {
            e.preventDefault();
            this.host.onBack();
        } else if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            this.move(e.key === 'ArrowDown' ? 1 : -1);
        }
    };

    /**
     * Returns to the live editor.
     *
     * @returns {void}
     */
    private readonly onBackClick: () => void = (): void => {
        this.host.onBack();
    };

    /**
     * Restores the shown version.
     *
     * @returns {void}
     */
    private readonly onRestoreClick: () => void = (): void => {
        this.host.onRestore();
    };

    /**
     * Opens the History panel.
     *
     * @returns {void}
     */
    private readonly onHistoryClick: () => void = (): void => {
        this.host.onOpenHistory();
    };

    /**
     * Moves to the previous change.
     *
     * @returns {void}
     */
    private readonly onPrevClick: () => void = (): void => {
        this.move(-1);
    };

    /**
     * Moves to the next change.
     *
     * @returns {void}
     */
    private readonly onNextClick: () => void = (): void => {
        this.move(1);
    };
}
