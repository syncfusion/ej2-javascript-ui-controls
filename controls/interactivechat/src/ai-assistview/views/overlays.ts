/**
 * Overlay views (docs/ai-assistview/03-views.md §7): Toaster (EJ2 Toast), tooltips (EJ2 Tooltip),
 * dialogs (EJ2 Dialog), drawers (EJ2 Sidebar), popovers and hover card (EJ2 Popup via Floating), live regions.
 */
import { Toast } from '@syncfusion/ej2-notifications';
import { Tooltip, Dialog, TooltipEventArgs, Position } from '@syncfusion/ej2-popups';
import { Sidebar } from '@syncfusion/ej2-navigations';
import { Context, ToastAction, CanvasRequest } from './context';
import { SplitButton, ItemModel } from '@syncfusion/ej2-splitbuttons';
import { Floating } from './menu';
import { siteInitial } from './parts';
import { h, icon, iconButton, button, setChildren, isMac, zoomBar, FocusScope, copyText, Child } from '../dom/util';
import { highlightLines, renderMarkdownBlocks } from '../core/markdown';
import { hostOf, isSafeUrl, needsConfirmation } from '../core/security';
import { formatDuration, formatTokens, shortTime, sourceDomain, sourceNumber, uid, previewKind, fileKindLabel, fileExt, displayName } from '../core/format';
import { MessageNode, Source, ThreadSummary, BranchInfo, ConversationUsage, BudgetOptions, FilePart } from '../core/types';
import { ContextUsage } from '../core/usage';
import { costOf, formatAgentCost, BudgetCheck } from '../core/budget';

const IMAGE_EXT: { [mime: string]: string } = {
    'png': 'png', 'jpeg': 'jpg', 'jpg': 'jpg', 'gif': 'gif', 'webp': 'webp', 'svg+xml': 'svg', 'bmp': 'bmp', 'avif': 'avif'
};

/**
 * Short download name with a real extension. The prompt is shown as the image description, not saved as the file name.
 *
 * @param {string} src - Image source (data URI, blob, or URL).
 * @returns {string} File name such as `image.png`.
 */
function imageDownloadName(src: string): string {
    const data: RegExpMatchArray = /^data:image\/([a-z0-9.+-]+)/i.exec(src || '');
    if (data) {
        const mime: string = data[1].toLowerCase();
        const known: string = Object.prototype.hasOwnProperty.call(IMAGE_EXT, mime) ? IMAGE_EXT[mime as string] : '';
        return 'image.' + (known || (mime.indexOf('+') < 0 && mime.length <= 5 ? mime : 'png'));
    }
    const path: string = (src || '').split(/[?#]/)[0];
    const file: string = path.slice(path.lastIndexOf('/') + 1);
    const dot: number = file.lastIndexOf('.');
    if (dot > 0 && dot < file.length - 1 && file.length - dot <= 6 && /^[a-z0-9]+$/i.test(file.slice(dot + 1))) {
        return 'image.' + file.slice(dot + 1).toLowerCase();
    }
    return 'image.png';
}

/**
 * First sentence of the image description, kept short enough for the viewer heading.
 *
 * @param {string} alt - Image description.
 * @param {string} fallback - Heading used when the description is empty.
 * @returns {string} Heading of at most 100 characters.
 */
function imageHeading(alt: string, fallback: string): string {
    const text: string = (alt || '').replace(/\s+/g, ' ').trim();
    if (!text) {
        return fallback;
    }
    const sentence: string = text.split(/(?<=[.!?])\s/)[0];
    const line: string = sentence.length <= 100 ? sentence : text;
    if (line.length <= 100) {
        return line;
    }
    const cut: string = line.slice(0, 99).replace(/\s+\S*$/, '').trim();
    return (cut || line.slice(0, 99).trim()) + '…';
}

/**
 * Opens a print document that contains only the preview content, so Save as PDF does not print the chat page.
 *
 * @param {string} title - Document title.
 * @param {string} html - Preview markup.
 * @returns {void}
 */
export function printPreviewHtml(title: string, html: string): void {
    const frame: HTMLIFrameElement = h('iframe', 'e-assist-print-frame', {
        title: title || 'Print', 'aria-hidden': 'true'
    }) as HTMLIFrameElement;
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;height:600px;border:0';
    document.body.appendChild(frame);
    const doc: Document = frame.contentDocument;
    if (!doc) {
        document.body.removeChild(frame);
        return;
    }
    const safeTitle: string = (title || 'Preview').replace(/[<>&]/g, '');
    doc.open();
    doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + safeTitle + '</title>' +
        '<style>body{margin:24px;font:16px/1.5 sans-serif;color:#111}pre,code{font-family:monospace;white-space:pre-wrap}</style></head><body>' +
        (html || '') + '</body></html>');
    doc.close();
    const win: Window = frame.contentWindow;
    const done: () => void = (): void => {
        if (frame.parentNode) {
            frame.parentNode.removeChild(frame);
        }
    };
    if (!win) {
        done();
        return;
    }
    win.addEventListener('afterprint', done);
    win.focus();
    win.print();
    // Headless Chrome does not fire afterprint, so the hidden frame must not stay in the page.
    done();
}

/**
 * Saves a blob or data URL under the given file name.
 *
 * @param {string} url - File URL.
 * @param {string} name - Download name.
 * @returns {void}
 */
export function downloadUrl(url: string, name: string): void {
    if (!url || !/^blob:/i.test(url) && !/^data:/i.test(url)) {
        return;
    }
    const fileName: string = (name || 'download').replace(/[\\/:*?"<>|]+/g, '_');
    const a: HTMLAnchorElement = h('a', null, { href: url, download: fileName });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

/**
 * Loads a text file into a preview element.
 *
 * @param {string} url - File URL.
 * @param {HTMLElement} target - Element that receives the text.
 * @param {string} failed - Message when the file cannot be read.
 * @returns {void}
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function loadTextPreview(url: string, target: HTMLElement, failed: string): void {
    if (/^data:/.test(url)) {
        const comma: number = url.indexOf(',');
        try {
            target.textContent = decodeURIComponent(url.slice(comma + 1));
        } catch (err) {
            target.textContent = failed;
        }
        return;
    }
    const req: XMLHttpRequest = new XMLHttpRequest();
    req.open('GET', url, true);
    req.onload = (): void => {
        target.textContent = req.status >= 200 && req.status < 300 ? req.responseText : failed;
    };
    req.onerror = (): void => { target.textContent = failed; };
    req.send();
}

/** Live regions `e-assist-sr-status` and `e-assist-sr-alert` (source spec, parts reference §6.4). */
export class Announcer {
    private status: HTMLElement;
    private alert: HTMLElement;
    private last: { text: string; at: number } = { text: '', at: 0 };

    constructor(root: HTMLElement) {
        this.status = h('div', 'e-assist-sr-status e-assist-sr-only', { role: 'status', 'aria-live': 'polite' });
        this.alert = h('div', 'e-assist-sr-alert e-assist-sr-only', { role: 'alert' });
        root.appendChild(this.status);
        root.appendChild(this.alert);
    }

    public say(text: string, alert?: boolean): void {
        const now: number = Date.now();
        if (text === this.last.text && now - this.last.at < 1000) {
            return;
        }
        this.last = { text: text, at: now };
        const element: HTMLElement = alert ? this.alert : this.status;
        element.textContent = '';
        setTimeout((): void => { element.textContent = text; }, 30);
    }
}

/** Toast stack (EJ2 Toast, components.md §1.13). */
export class Toaster {
    private toast: Toast;
    private host: HTMLElement;
    private announcer: Announcer;

    private decorate: (el: HTMLElement) => void;

    constructor(portal: HTMLElement, announcer: Announcer, decorate: (el: HTMLElement) => void) {
        this.announcer = announcer;
        this.decorate = decorate;
        this.host = h('div', 'e-assist-toaster');
        portal.appendChild(this.host);
        const phone: boolean = window.matchMedia && window.matchMedia('(max-width: 640px)').matches;
        this.toast = new Toast({
            position: { X: 'Center', Y: phone ? 'Top' : 'Bottom' }, cssClass: 'e-assist-toast e-assist-root', showCloseButton: false, showProgressBar: false,
            newestOnTop: false, timeOut: 2800, extendedTimeout: 1000, width: 'auto', target: document.body,
            animation: { show: { effect: 'FadeIn', duration: 180, easing: 'ease' }, hide: { effect: 'FadeOut', duration: 120, easing: 'ease' } },
            beforeOpen: (args: { element: HTMLElement }): void => {
                this.decorate(args.element);
                // The Announcer speaks every toast once (status, or alert for errors); the toast element itself is not a
                // live region, or screen readers would read it twice.
                args.element.removeAttribute('role');
                args.element.removeAttribute('aria-live');
            }
        });
        this.toast.appendTo(this.host);
    }

    public show(message: string, kind?: 'ok' | 'err' | '', action?: ToastAction): void {
        const content: HTMLElement = h('div', 'e-assist-toast-content', null, [
            kind === 'ok' ? icon('check', 'sm', 'e-assist-toast-ok') : kind === 'err' ? icon('alert', 'sm', 'e-assist-toast-err') : null,
            h('span', null, null, [message])
        ]);
        if (action) {
            const element2: HTMLElement = h('button', 'e-assist-toast-action', { type: 'button' }, [action.label]);
            element2.addEventListener('click', (): void => {
                action.run();
                const element: Element = element2.closest('.e-toast');
                if (element) {
                    this.toast.hide(element as HTMLElement);
                }
            });
            content.appendChild(element2);
        }
        const existing: NodeListOf<Element> = this.host.querySelectorAll('.e-toast');
        if (existing.length >= 3) {
            this.toast.hide(existing[0] as HTMLElement);
        }
        this.toast.show({ content: content, timeOut: action ? 6000 : 2800 });
        this.announcer.say(message, kind === 'err');
    }

    public destroy(): void {
        this.toast.destroy();
        if (this.host.parentNode) {
            this.host.parentNode.removeChild(this.host);
        }
    }
}

/**
 * Text with every occurrence of a query wrapped in `mark` (case-insensitive). Built from text nodes, never HTML.
 *
 * @param {string} text - Text.
 * @param {string} query - Searched text.
 * @returns {Node[]} Text and `mark` nodes.
 */
function markMatch(text: string, query: string): Node[] {
    const out: Node[] = [];
    const lower: string = (text || '').toLowerCase();
    const text2: string = (query || '').toLowerCase();
    let from: number = 0;
    let at: number = text2 ? lower.indexOf(text2) : -1;
    while (at > -1) {
        if (at > from) {
            out.push(document.createTextNode(text.slice(from, at)));
        }
        out.push(h('mark', 'e-assist-search-match', null, [text.slice(at, at + text2.length)]));
        from = at + text2.length;
        at = lower.indexOf(text2, from);
    }
    if (from < (text || '').length) {
        out.push(document.createTextNode(text.slice(from)));
    }
    return out;
}

/**
 * One EJ2 Tooltip for every `[data-assist-tip]` inside a container (components.md §1.3).
 *
 * @param {HTMLElement} container - Element whose `[data-assist-tip]` descendants get tooltips.
 * @param {Function} decorate - Adds the theme classes to the tooltip element.
 * @returns {Tooltip} Tooltip instance.
 */
export function createTooltips(container: HTMLElement, decorate: (el: HTMLElement) => void): Tooltip {
    const tip: Tooltip = new Tooltip({
        target: '[data-assist-tip]', openDelay: 400, closeDelay: 0, showTipPointer: false, cssClass: 'e-assist-tooltip e-assist-root', position: 'BottomCenter',
        beforeOpen: (args: TooltipEventArgs): void => decorate(args.element as HTMLElement),
        offsetY: 6, opensOn: 'Hover Focus', windowCollision: true, animation: { open: { effect: 'FadeIn', duration: 120 }, close: { effect: 'FadeOut', duration: 80 } },
        beforeRender: (args: TooltipEventArgs): void => {
            const t: HTMLElement = args.target as HTMLElement;
            const text: string = t.getAttribute('data-assist-tip');
            if (!text || (window.matchMedia && window.matchMedia('(hover: none)').matches)) {
                args.cancel = true;
                return;
            }
            tip.content = text;
            const pos: string = t.getAttribute('data-assist-tip-pos');
            tip.position = (pos === 'top' ? 'TopCenter' : pos || 'BottomCenter') as Position;
        }
    });
    tip.appendTo(container);
    return tip;
}

interface DialogParts {
    dialog: Dialog;
    tips?: Tooltip;
    element: HTMLElement;
    opener: HTMLElement;
}

/** Dialogs: Search, ExternalLink, Shortcuts, Lightbox, ConfirmDeleteAll (EJ2 Dialog). */
export class Dialogs {
    private ctx: Context;
    private dialogs: { [name: string]: DialogParts } = {};
    private searchResults: HTMLElement;
    private searchInput: HTMLInputElement;
    private searchItems: { id: string }[] = [];
    private searchIndex: number = 0;
    private onNewChat: () => void;

    constructor(ctx: Context, onNewChat: () => void) {
        this.ctx = ctx;
        this.onNewChat = onNewChat;
    }

    private header(title: string | HTMLElement, extra?: HTMLElement[]): HTMLElement {
        const close: HTMLElement = iconButton('close', this.ctx.t('a11y.close'), { 'data-assist-action': 'close-dialog' }, 'e-assist-icon-sm');
        const head: HTMLElement = h('div', 'e-assist-dialog-header', null, [typeof title === 'string' ? h('h2', null, null, [title]) : title]);
        for (const x of extra || []) {
            head.appendChild(x);
        }
        head.appendChild(close);
        return head;
    }

    private create(name: string, content: HTMLElement, width: string, cls?: string): DialogParts {
        const host: HTMLElement = h('div', null, { 'data-dialog': name });
        this.ctx.portal.appendChild(host);
        content.addEventListener('click', (e: Event): void => {
            if ((e.target as HTMLElement).closest('[data-assist-action="close-dialog"]')) {
                this.close(name);
            }
        });
        const parts: DialogParts = { dialog: null, element: host, opener: null };
        parts.dialog = new Dialog({
            content: content, isModal: true, visible: false, width: width, target: name === 'search' ? this.ctx.root : document.body, showCloseIcon: false,
            cssClass: 'e-assist-dialog e-assist-root' + (cls ? ' ' + cls : ''), animationSettings: { effect: 'None' }, closeOnEscape: true,
            position: { X: 'center', Y: 'center' }, enableRtl: this.ctx.rtl(),
            overlayClick: (): void => this.close(name),
            close: (): void => {
                const op: HTMLElement = parts.opener;
                parts.opener = null;
                if (op && document.body.contains(op)) {
                    op.focus();
                }
            }
        });
        parts.dialog.appendTo(host);
        if (name === 'lightbox') {
            parts.tips = createTooltips(host, (el: HTMLElement): void => this.ctx.decorate(el));
        }
        this.dialogs[name as string] = parts;
        this.name(parts, name);
        return parts;
    }

    /**
     * Names the dialog after its title (`aria-labelledby` the header `h2`; the search dialog has no title and is named
     * "Search chats") and describes it by its message, instead of the EJ2 default description (the whole content).
     *
     * @param {DialogParts} d - Dialog.
     * @param {string} name - Dialog name.
     * @returns {void}
     */
    private name(d: DialogParts, name: string): void {
        const el: HTMLElement = d.dialog.element;
        const title: HTMLElement = el.querySelector('.e-assist-dialog-header h2');
        if (title && name !== 'search') {
            title.id = title.id || 'e-assist-dlg-' + uid();
            el.setAttribute('aria-labelledby', title.id);
            el.removeAttribute('aria-label');
        } else {
            el.setAttribute('aria-label', this.ctx.t('app.searchChats'));
            el.removeAttribute('aria-labelledby');
        }
        const desc: HTMLElement = el.querySelector('.e-assist-confirm-text, .e-assist-link-body > p');
        if (desc) {
            desc.id = desc.id || 'e-assist-dlg-' + uid();
            el.setAttribute('aria-describedby', desc.id);
        } else {
            el.removeAttribute('aria-describedby');
        }
    }

    private open(name: string, build: () => DialogParts, focus?: HTMLElement): void {
        const data: DialogParts = this.dialogs[name as string] || build();
        data.opener = document.activeElement as HTMLElement;
        this.ctx.decorate(data.dialog.element);
        data.dialog.show();
        this.name(data, name);
        const overlay: Element = data.dialog.element.parentElement && data.dialog.element.parentElement.querySelector('.e-dlg-overlay');
        if (overlay) {
            overlay.classList.add('e-assist-overlay');
        }
        const target: HTMLElement = focus || data.element.querySelector('button, input, a[href]');
        if (target) {
            setTimeout((): void => target.focus(), 0);
        }
    }

    public isOpen(name: string): boolean {
        const d: DialogParts = this.dialogs[name as string];
        return !!(d && d.dialog && d.dialog.element && !d.dialog.element.hidden && d.dialog.element.offsetParent !== null);
    }

    public close(name: string): void {
        const data2: DialogParts = this.dialogs[name as string];
        if (data2 && data2.dialog.visible) {
            data2.dialog.hide();
        }
    }

    /**
     * Closes any open dialog.
     *
     * @returns {boolean} True when one was open.
     */
    public closeAny(): boolean {
        for (const key of Object.keys(this.dialogs)) {
            if (this.dialogs[key as string].dialog.visible) {
                this.close(key);
                return true;
            }
        }
        return false;
    }

    // -------------------------------------------------------------- search

    public openSearch(): void {
        const t: Context['t'] = this.ctx.t;
        this.open('search', (): DialogParts => {
            // Combobox pattern: focus stays in the input, the active result is announced through aria-activedescendant.
            const listId: string = 'e-assist-search-' + uid();
            this.searchInput = h('input', 'e-assist-dialog-search', {
                placeholder: t('search.placeholder'), 'aria-label': t('app.searchChats'), autocomplete: 'off',
                role: 'combobox', 'aria-expanded': 'true', 'aria-autocomplete': 'list', 'aria-controls': listId
            });
            this.searchResults = h('div', 'e-assist-dialog-body e-assist-search-results', { role: 'listbox', id: listId, 'aria-label': t('search.results') });
            const content: HTMLElement = h('div', 'e-assist-dialog-content', null, [
                this.header(h('span', 'e-assist-dialog-search-icon', null, [icon('search')]), [this.searchInput]),
                this.searchResults
            ]);
            this.searchInput.addEventListener('input', (): void => this.renderSearch());
            this.searchInput.addEventListener('keydown', (e: KeyboardEvent): void => {
                const index: number = this.searchItems.length;
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    this.searchIndex = (this.searchIndex + (e.key === 'ArrowDown' ? 1 : -1) + index) % index;
                    this.markSearch();
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    this.pickSearch(this.searchIndex);
                }
            });
            this.searchResults.addEventListener('click', (e: Event): void => {
                const element2: HTMLElement = (e.target as HTMLElement).closest('[data-index]') as HTMLElement;
                if (element2) {
                    this.pickSearch(+element2.getAttribute('data-index'));
                }
            });
            return this.create('search', content, 'min(560px, calc(100vw - 32px))', 'e-assist-dialog-search-wrap');
        }, null);
        this.searchInput.value = '';
        this.renderSearch();
        setTimeout((): void => this.searchInput.focus(), 0);
    }

    private renderSearch(): void {
        const t: Context['t'] = this.ctx.t;
        const text: string = this.searchInput.value;
        const hits: { thread: ThreadSummary; snippet: string }[] = this.ctx.runtime.threads.search(text).slice(0, 30);
        this.searchItems = [{ id: 'new' }].concat(hits.map((x: { thread: ThreadSummary }): { id: string } => ({ id: x.thread.id })));
        this.searchIndex = 0;
        const rows: HTMLElement[] = [h('button', 'e-assist-menu-item', { type: 'button', role: 'option', 'data-index': 0 },
                                       [h('span', 'e-assist-menu-icon', null, [icon('new-chat', 'sm')]), h('span', 'e-assist-menu-text', null, [t('app.newChat')])])];
        hits.forEach((x: { thread: ThreadSummary; snippet: string }, i: number): void => {
            const sub: Node[] = text.trim() ? markMatch(x.snippet, text.trim()) :
                [document.createTextNode(new Date(x.thread.updatedAt).toLocaleDateString(this.ctx.locale || undefined, { day: 'numeric', month: 'short' }))];
            rows.push(h('button', 'e-assist-menu-item', { type: 'button', role: 'option', 'data-index': i + 1 }, [
                h('span', 'e-assist-menu-icon', null, [icon(x.thread.archived ? 'archive' : 'chat', 'sm')]),
                h('span', 'e-assist-menu-text', null, [x.thread.title, h('small', null, null, sub)])
            ]));
        });
        if (!hits.length && text.trim()) {
            rows.push(h('p', 'e-assist-search-empty', null, [t('search.noResults', { query: text.trim() })]));
        }
        setChildren(this.searchResults, rows);
        this.markSearch();
    }

    private markSearch(): void {
        const rows: HTMLElement[] = Array.prototype.slice.call(this.searchResults.querySelectorAll('[data-index]'));
        this.searchInput.removeAttribute('aria-activedescendant');
        rows.forEach((r: HTMLElement, i: number): void => {
            r.id = this.searchResults.id + '-' + i;
            r.setAttribute('tabindex', '-1');
            r.setAttribute('data-active', i === this.searchIndex ? 'true' : 'false');
            r.setAttribute('aria-selected', String(i === this.searchIndex));
            if (i === this.searchIndex) {
                this.searchInput.setAttribute('aria-activedescendant', r.id);
            }
            if (i === this.searchIndex && r.scrollIntoView) {
                r.scrollIntoView({ block: 'nearest' });
            }
        });
    }

    private pickSearch(i: number): void {
        const it: { id: string } = this.searchItems[i as number];
        if (!it) {
            return;
        }
        this.close('search');
        if (it.id === 'new') {
            this.onNewChat();
        } else {
            this.ctx.setView('chat');
            this.ctx.runtime.threads.switchTo(it.id);
        }
    }

    // ------------------------------------------------------------ branches

    private branchList: HTMLElement;

    /**
     * Lists every branch of the open conversation (last prompt, start of the answer, length); picking one shows it.
     *
     * @returns {void}
     */
    public openBranches(): void {
        const t: Context['t'] = this.ctx.t;
        this.open('branches', (): DialogParts => {
            this.branchList = h('div', 'e-assist-dialog-body e-assist-branch-list', { role: 'listbox', 'aria-label': t('branch.dialogTitle') });
            this.branchList.addEventListener('click', (e: Event): void => {
                const element: HTMLElement = (e.target as HTMLElement).closest('[data-leaf]') as HTMLElement;
                if (element) {
                    this.close('branches');
                    this.ctx.setView('chat');
                    this.ctx.runtime.thread.showMessage(element.getAttribute('data-leaf'));
                }
            });
            const content: HTMLElement = h('div', 'e-assist-dialog-content', null, [this.header(t('branch.dialogTitle')), this.branchList]);
            return this.create('branches', content, 'min(560px, calc(100vw - 32px))');
        }, null);
        const list: BranchInfo[] = this.ctx.runtime.thread.branches()
            .sort((a: BranchInfo, b: BranchInfo): number => b.updatedAt - a.updatedAt);
        setChildren(this.branchList, list.length > 1 ? list.map((br: BranchInfo): HTMLElement =>
            h('button', 'e-assist-menu-item e-assist-branch-item', { type: 'button', role: 'option', 'data-leaf': br.leafId, 'aria-selected': String(br.active),
                'data-active': br.active ? 'true' : null }, [
                h('span', 'e-assist-menu-icon', null, [icon(br.active ? 'circle-check' : 'branch', 'sm')]),
                h('span', 'e-assist-menu-text', null, [br.prompt || '…', h('small', null, null, [br.preview])]),
                h('span', 'e-assist-menu-end', null, [br.active ? t('branch.current') : t('branch.messages', { count: br.length })])
            ])) : [h('p', 'e-assist-search-empty', null, [t('branch.empty')])]);
        const current: HTMLElement = this.branchList.querySelector('[data-active="true"]');
        if (current) {
            setTimeout((): void => current.focus(), 0);
        }
        this.ctx.runtime.emit('branchesOpened', { count: list.length });
    }

    // ------------------------------------------------------- external link

    public openLink(url: string): void {
        const t: Context['t'] = this.ctx.t;
        if (!isSafeUrl(url)) {
            this.ctx.toast(t('link.blocked'), 'err');
            return;
        }
        const value: ReturnType<Context['view']> = this.ctx.view();
        if (!needsConfirmation(url, value.confirmExternalLinks, value.trustedDomains)) {
            // Opened without the dialog (trusted host or confirmation off): reported like a confirmed link.
            window.open(url, '_blank', 'noopener,noreferrer');
            this.ctx.runtime.emit('externalLink', { host: hostOf(url), direct: true });
            this.ctx.runtime.emit('audit', { type: 'link.opened', host: hostOf(url), direct: true });
            return;
        }
        let urlBox: HTMLElement;
        let go: HTMLAnchorElement;
        this.open('link', (): DialogParts => {
            urlBox = h('div', 'e-assist-link-url');
            go = h('a', 'e-assist-btn', { 'data-variant': 'primary', 'data-size': 'sm', target: '_blank', rel: 'noopener noreferrer' },
                   [t('link.open'), icon('external-link', 'sm')]);
            go.addEventListener('click', (): void => {
                this.ctx.runtime.emit('externalLink', { host: hostOf(go.href), direct: false });
                this.ctx.runtime.emit('audit', { type: 'link.opened', host: hostOf(go.href), direct: false });
                setTimeout((): void => this.close('link'), 50);
            });
            const content: HTMLElement = h('div', 'e-assist-dialog-content', null, [
                this.header(t('link.title')),
                h('div', 'e-assist-link-body', null, [h('p', null, null, [t('link.body', { app: t('link.thisApp') })]), urlBox,
                    h('p', 'e-assist-link-warning', { role: 'alert', hidden: true }),
                    h('div', 'e-assist-row', null, [button(t('link.cancel'), 'ghost', 'sm', null, { 'data-assist-action': 'close-dialog' }), go])])
            ]);
            return this.create('link', content, 'min(560px, calc(100vw - 32px))');
        });
        const data: DialogParts = this.dialogs.link;
        urlBox = data.element.querySelector('.e-assist-link-url');
        go = data.element.querySelector('a.e-assist-btn');
        const warn: HTMLElement = data.element.querySelector('.e-assist-link-warning');
        // Scheme, user-info, host, port and the rest. Only the host is bold: a "user@" part is not the site the link
        // opens and is shown apart, with a warning, so an address like https://bank.example@evil.example is not misread.
        // eslint-disable-next-line security/detect-unsafe-regex -- runs on one URL
        const match: RegExpExecArray = /^(https?:)\/\/(?:([^@/?#]*)@)?(\[[^\]/?#]*\]|[^:/?#]*)([^/?#]*)(.*)$/i.exec(url.trim());
        const userInfo: string = match && match[2] ? match[2] : '';
        setChildren(urlBox, match ? [match[1] + '//', userInfo ? h('span', 'e-assist-link-userinfo', null, [userInfo + '@']) : null,
            h('b', null, null, [match[3]]), match[4], match[5]] : [url]);
        if (warn) {
            warn.textContent = userInfo ? t('link.userInfoWarning', { userInfo: userInfo, host: hostOf(url) }) : '';
            warn.hidden = !userInfo;
        }
        go.href = url;
    }

    // ----------------------------------------------------------- shortcuts

    /**
     * Modal approval for a host-flagged destructive tool. Initial focus is Deny.
     * Escape and the overlay close the dialog without a decision.
     *
     * @param {string} toolCallId - Tool call id.
     * @param {string} tool - Tool name.
     * @param {string} connector - Connector name.
     * @param {Function} onDecide - Applies the decision.
     * @returns {void}
     */
    public openApproval(toolCallId: string, tool: string, connector: string, onDecide: (decision: string) => void): void {
        const t: Context['t'] = this.ctx.t;
        const assistant: string = this.ctx.view().assistantName;
        this.close('approval');
        delete this.dialogs.approval;
        const deny: HTMLElement = button(t('tool.deny'), 'danger', 'sm', null, { 'data-decision': 'deny' });
        const content: HTMLElement = h('div', 'e-assist-dialog-content', null, [
            this.header(t('a11y.approvalInterrupt', { kind: t('a11y.kind.tool'), name: tool })),
            h('p', 'e-assist-confirm-text', null, [t('tool.approvalPrompt', { assistant: assistant, tool: tool, connector: connector })]),
            h('div', 'e-assist-row', null, [
                button(t('tool.allowOnce'), 'primary', 'sm', null, { 'data-decision': 'allow_once' }),
                button(t('tool.alwaysAllow'), 'outline', 'sm', null, { 'data-decision': 'always_allow' }),
                deny
            ])
        ]);
        content.addEventListener('click', (e: Event): void => {
            const element2: HTMLElement = (e.target as HTMLElement).closest('[data-decision]') as HTMLElement;
            if (!element2) {
                return;
            }
            const decision: string = element2.getAttribute('data-decision');
            this.close('approval');
            onDecide(decision);
        });
        this.open('approval', (): DialogParts => this.create('approval', content, 'min(480px, calc(100vw - 32px))'), deny);
    }

    public openShortcuts(): void {
        const t: Context['t'] = this.ctx.t;
        const mod: string = isMac() ? '⌘' : 'Ctrl';
        this.open('shortcuts', (): DialogParts => {
            const rows: [string, string[]][] = [
                ['shortcuts.newChat', [mod, 'Shift', 'O']], ['shortcuts.search', [mod, 'K']], ['shortcuts.toggleSidebar', [mod, 'Shift', 'S']],
                ['shortcuts.focusComposer', ['Shift', 'Esc']], ['shortcuts.copyLast', [mod, 'Shift', 'C']], ['shortcuts.stop', ['Esc']],
                ['shortcuts.mention', ['@']], ['shortcuts.skill', ['/']], ['shortcuts.recallPrompt', ['↑', '↓']], ['shortcuts.jumpLatest', [mod, '↓']],
                ['shortcuts.newLine', ['Shift', 'Enter']], ['shortcuts.quote', [isMac() ? '⌥' : 'Alt', 'Q']], ['shortcuts.showShortcuts', ['?']],
                ['shortcuts.allowOnce', ['A']], ['shortcuts.alwaysAllow', ['Shift', 'A']], ['shortcuts.deny', ['D']],
                ['shortcuts.editArgs', ['E']], ['shortcuts.goToApproval', [mod, 'Shift', 'A']]
            ];
            const content: HTMLElement = h('div', 'e-assist-dialog-content', null, [
                this.header(t('app.keyboardShortcuts')),
                h('ul', 'e-assist-keys', null, rows.map((r: [string, string[]]): HTMLElement => h('li', null, null, [
                    h('span', null, null, [t(r[0])]), h('span', null, null, r[1].map((k: string): HTMLElement => h('kbd', 'e-assist-kbd', null, [k])))
                ])))
            ]);
            return this.create('shortcuts', content, 'min(560px, calc(100vw - 32px))');
        });
    }

    // ------------------------------------------------------------ lightbox

    public openImage(src: string, alt: string): void {
        const t: Context['t'] = this.ctx.t;
        this.open('lightbox', (): DialogParts => {
            const dl: HTMLElement = iconButton('download', t('image.download'), { 'data-assist-action': 'image-download' }, 'e-assist-icon-sm');
            const content: HTMLElement = h('div', 'e-assist-dialog-content', null, [
                this.header(imageHeading(alt, t('image.untitled')), [dl]),
                h('div', 'e-assist-lightbox-body', null, [h('img', null, { alt: '' })])
            ]);
            dl.addEventListener('click', (): void => {
                const img: HTMLImageElement = content.querySelector('img');
                const item: HTMLAnchorElement = h('a', null, { href: img.src, download: imageDownloadName(img.src) });
                document.body.appendChild(item);
                item.click();
                document.body.removeChild(item);
            });
            return this.create('lightbox', content, 'min(880px, calc(100vw - 32px))', 'e-assist-lightbox');
        });
        const data: DialogParts = this.dialogs.lightbox;
        const img: HTMLImageElement = data.element.querySelector('.e-assist-lightbox-body img');
        img.src = src;
        img.alt = alt || t('image.untitled');
        const title: HTMLElement = data.element.querySelector('.e-assist-dialog-header h2');
        title.textContent = imageHeading(alt, t('image.untitled'));
        title.setAttribute('title', alt && alt.trim() ? alt.trim() : '');
        this.ctx.runtime.emit('imageOpened', {});
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    public openFilePreview(_file: FilePart): void {
        return;
    }

    // ---------------------------------------------------- confirm delete all

    public confirmDeleteAll(onConfirm: () => void): void {
        const t: Context['t'] = this.ctx.t;
        const count: number = this.ctx.runtime.threads.list().length;
        this.open('delete-all', (): DialogParts => {
            const ok: HTMLElement = button(t('threadList.delete'), 'danger', 'sm', 'trash', { 'data-assist-action': 'confirm' });
            const content: HTMLElement = h('div', 'e-assist-dialog-content', null, [
                this.header(t('app.deleteAllChats')),
                h('div', 'e-assist-link-body', null, [h('p', 'e-assist-confirm-text'),
                    h('div', 'e-assist-row', null, [button(t('message.cancel'), 'ghost', 'sm', null, { 'data-assist-action': 'close-dialog' }), ok])])
            ]);
            ok.addEventListener('click', (): void => {
                this.close('delete-all');
                (this.dialogs['delete-all'] as DialogParts & { confirm?: () => void }).confirm();
            });
            return this.create('delete-all', content, 'min(480px, calc(100vw - 32px))');
        });
        const data2: DialogParts & { confirm?: () => void } = this.dialogs['delete-all'];
        data2.confirm = onConfirm;
        data2.element.querySelector('.e-assist-confirm-text').textContent = t('app.deleteAllChatsConfirm', { count: count });
    }

    public destroy(): void {
        for (const key of Object.keys(this.dialogs)) {
            const data3: DialogParts = this.dialogs[key as string];
            if (data3.tips) {
                data3.tips.destroy();
            }
            data3.dialog.destroy();
            if (data3.element.parentNode) {
                data3.element.parentNode.removeChild(data3.element);
            }
        }
        this.dialogs = {};
    }
}

interface CanvasDrawer {
    sidebar: Sidebar; el: HTMLElement; body: HTMLElement; title: HTMLElement; wrap: HTMLElement; code: string; opener: HTMLElement;
    scope: FocusScope;
    /** What the canvas shows (`copy` event target). */
    kind?: 'code' | 'diagram';
}

/** Side drawers: Sources panel and Canvas (EJ2 Sidebar, position end, type Over). */
export class Drawers {
    /** Scrim fade time (ms); matches --e-assist-motion-duration. */
    public static FADE_MS: number = 260;

    private ctx: Context;
    private sources: { sidebar: Sidebar; el: HTMLElement; list: HTMLElement; opener: HTMLElement; scope: FocusScope };
    private canvas: CanvasDrawer;
    private preview: {
        sidebar: Sidebar; el: HTMLElement; body: HTMLElement; title: HTMLElement; dismiss: HTMLElement;
        main: HTMLElement; opener: HTMLElement; scale: number; split: HTMLElement;
        snapshot: { el: HTMLElement; css: string; className: string; parent: HTMLElement; next: Node }[];
        composerWidth: string;
    };
    private previewReq: XMLHttpRequest = null;
    private previewToken: number = 0;
    private copyTimer: number = 0;
    private previewScroll: number = 0;
    private previewScroller: HTMLElement = null;

    private scrim: HTMLElement;
    private scrimTimer: number = 0;

    constructor(ctx: Context) {
        this.ctx = ctx;
        this.scrim = h('div', 'e-assist-scrim e-assist-panel-scrim', { hidden: true });
        this.scrim.addEventListener('click', (): void => { this.closeAll(); });
    }

    private make(cls: string, label: string, wide: boolean, title: HTMLElement, extra: HTMLElement[],
                 body: HTMLElement): { sidebar: Sidebar; el: HTMLElement; scope: FocusScope } {
        const close: HTMLElement = iconButton('close', this.ctx.t('a11y.close'), { 'data-assist-action': 'close-drawer' }, 'e-assist-icon-sm');
        const head: HTMLElement = h('div', 'e-assist-drawer-header', null, [title]);
        for (const x of extra) {
            head.appendChild(x);
        }
        head.appendChild(close);
        // A modal panel while open (scrim, focus kept inside, the rest of the control inert), named by its title.
        title.id = title.id || 'e-assist-drawer-' + uid();
        const el: HTMLElement = h('aside', 'e-assist-drawer ' + cls, { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': title.id,
            'aria-label': label, 'data-size': wide ? 'wide' : null }, [head, body]);
        // Panels open inside the control (not over the whole page): the EJ2 Sidebar is targeted at the control.
        const host: HTMLElement = this.ctx.panelHost();
        if (this.scrim.parentNode !== host) {
            host.appendChild(this.scrim);
        }
        host.appendChild(el);
        const scope: FocusScope = new FocusScope(el, (): HTMLElement[] => Array.prototype.slice.call(host.children)
            .filter((c: HTMLElement): boolean => c !== this.scrim && !c.classList.contains('e-assist-drawer') && !c.classList.contains('e-assist-sr-only')));
        const sidebar: Sidebar = new Sidebar({
            type: 'Over', position: this.ctx.rtl() ? 'Left' : 'Right', isOpen: false, showBackdrop: false, closeOnDocumentClick: false, target: host,
            width: wide ? 'min(760px, 100%)' : 'min(400px, 100%)', enableGestures: false, zIndex: 45, enableRtl: this.ctx.rtl(),
            close: (): void => {
                this.setScrim(false);
                scope.release(false);
                setTimeout((): void => this.restoreFocus(), 0);
            },
            open: (): void => { this.setScrim(true); }
        });
        sidebar.appendTo(el);
        el.classList.add('e-assist-drawer');
        close.addEventListener('click', (): void => sidebar.hide());
        return { sidebar: sidebar, el: el, scope: scope };
    }

    /**
     * Fades the panel scrim in or out with the panel (it is hidden once the fade has finished).
     *
     * @param {boolean} open - True to show it.
     * @returns {void}
     */
    private setScrim(open: boolean): void {
        clearTimeout(this.scrimTimer);
        if (open) {
            this.scrim.hidden = false;
            // Commit the transparent state first, so the opacity change is animated.
            void this.scrim.offsetWidth;
            this.scrim.setAttribute('data-open', 'true');
            return;
        }
        this.scrim.removeAttribute('data-open');
        this.scrimTimer = window.setTimeout((): void => {
            if (!this.scrim.hasAttribute('data-open')) {
                this.scrim.hidden = true;
            }
        }, Drawers.FADE_MS);
    }

    private restorePreviewFocus(): void {
        if (!this.preview || !this.preview.opener) {
            return;
        }
        const op: HTMLElement = this.preview.opener;
        if (document.body.contains(op)) {
            op.focus();
            const active: Element = document.activeElement;
            if (active !== op && !op.contains(active)) {
                const inner: HTMLElement = op.querySelector('button, [tabindex]') as HTMLElement;
                if (inner) { inner.focus(); }
            }
        }
    }

    private restoreFocus(): void {
        for (const data of [this.sources, this.canvas]) {
            if (data && data.opener && !data.sidebar.isOpen) {
                const op: HTMLElement = data.opener;
                data.opener = null;
                if (document.body.contains(op)) {
                    op.focus();
                }
            }
        }
    }

    /**
     * Opens the Sources panel (AV-RICH-05).
     *
     * @param {MessageNode} message - Message whose sources are listed.
     * @param {number} highlightIndex - 1-based index of the source to highlight and scroll to.
     * @returns {void}
     */
    public openSources(message: MessageNode, highlightIndex?: number): void {
        const t: Context['t'] = this.ctx.t;
        // Each source keeps its citation number (its `index`, else its position), so the list matches the chips in the text.
        const list: { s: Source; num: number }[] = [];
        (message.sources || []).forEach((s: Source, i: number): void => {
            if (s) {
                list.push({ s: s, num: sourceNumber(s, i) });
            }
        });
        if (!list.length) {
            return;
        }
        if (!this.sources) {
            const ol: HTMLElement = h('ol', 'e-assist-source-list');
            const parts: { sidebar: Sidebar; el: HTMLElement; scope: FocusScope } = this.make(
                'e-assist-sources-panel', t('sources.title'), false, h('h2', null, null, [t('sources.title')]), [],
                h('div', 'e-assist-drawer-body', null, [ol]));
            ol.addEventListener('click', (e: Event): void => {
                const anchorElement: HTMLAnchorElement = (e.target as HTMLElement).closest('a[href]') as HTMLAnchorElement;
                if (anchorElement) {
                    e.preventDefault();
                    this.ctx.openLink(anchorElement.getAttribute('href'));
                }
            });
            this.sources = { sidebar: parts.sidebar, el: parts.el, list: ol, opener: null, scope: parts.scope };
        }
        this.closeAll();
        setChildren(this.sources.list, list.map((x: { s: Source; num: number }): HTMLElement => {
            const s: Source = x.s;
            const domain: string = sourceDomain(s);
            return h('li', null, { 'data-highlight': highlightIndex === x.num ? 'true' : null, id: 'e-assist-src-' + x.num, value: String(x.num) }, [
                h('span', 'e-assist-source-num', null, [String(x.num)]),
                h('span', 'e-assist-source-text', null, [
                    h('span', 'e-assist-source-domain', null, [siteInitial(domain), domain]),
                    isSafeUrl(s.url) ? h('a', null, { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, [s.title]) : h('b', null, null, [s.title]),
                    s.snippet ? h('p', null, null, [s.snippet]) : null
                ])
            ]);
        }));
        this.sources.opener = document.activeElement as HTMLElement;
        this.sources.sidebar.show();
        this.sources.scope.activate(this.sources.opener);
        const focus: HTMLElement = this.sources.el.querySelector('[data-assist-action="close-drawer"]');
        setTimeout((): void => {
            // The panel is still sliding in: focus and scroll without moving the control, or the browser scrolls the
            // control to reveal the button and the panel jumps to its end position mid-slide.
            if (focus) {
                focus.focus({ preventScroll: true });
            }
            const hl: HTMLElement = highlightIndex ? this.sources.el.querySelector('#e-assist-src-' + highlightIndex) : null;
            const body: HTMLElement = this.sources.el.querySelector('.e-assist-drawer-body');
            if (hl && body) {
                const host: ClientRect = hl.getBoundingClientRect();
                const entry: ClientRect = body.getBoundingClientRect();
                if (host.top < entry.top || host.bottom > entry.bottom) {
                    body.scrollTop += host.top - entry.top - 8;
                }
            }
        }, 60);
        this.ctx.runtime.emit('sourcesOpened', { count: list.length });
    }

    /**
     * Opens the canvas (AV-RICH-02).
     *
     * @param {CanvasRequest} req - Code or diagram to show.
     * @returns {void}
     */
    public openCanvas(req: CanvasRequest): void {
        const t: Context['t'] = this.ctx.t;
        if (!this.canvas) {
            const title: HTMLElement = h('h2');
            const wrap: HTMLElement = iconButton('wrap-lines', t('canvas.wrapLines'), { 'data-assist-action': 'wrap', 'aria-pressed': 'false' }, 'e-assist-icon-sm');
            const copy: HTMLElement = iconButton('copy', t('code.copy'), { 'data-assist-action': 'canvas-copy' }, 'e-assist-icon-sm');
            const body: HTMLElement = h('div', 'e-assist-drawer-body e-assist-canvas-body');
            const parts: { sidebar: Sidebar; el: HTMLElement; scope: FocusScope } = this.make(
                'e-assist-canvas', t('canvas.diagramTitle'), true, title, [wrap, copy], body);
            this.canvas = {
                sidebar: parts.sidebar, el: parts.el, body: body, title: title, wrap: wrap, code: '', opener: null, scope: parts.scope
            };
            wrap.addEventListener('click', (): void => {
                const on: boolean = wrap.getAttribute('aria-pressed') !== 'true';
                wrap.setAttribute('aria-pressed', String(on));
                const pre: HTMLElement = body.querySelector('.e-assist-canvas-code');
                if (pre) {
                    pre.setAttribute('data-wrap', String(on));
                }
            });
            copy.addEventListener('click', (): void => {
                const kind: string = this.canvas.kind || 'code';
                this.ctx.copy(this.canvas.code, t('code.copied')).then((ok: boolean): void => {
                    if (ok) {
                        this.ctx.runtime.emit('copy', { target: kind });
                    }
                });
            });
        }
        this.closeAll();
        const c: CanvasDrawer = this.canvas;
        c.code = req.code || '';
        c.kind = req.diagramId ? 'diagram' : 'code';
        c.title.textContent = req.diagramId ? t('canvas.diagramTitle') : t('canvas.title', { language: req.language || req.title || 'text' });
        // The panel is named after what it shows (the diagram, or the code and its language).
        c.el.setAttribute('aria-label', c.title.textContent);
        const children: HTMLElement[] = [];
        if (req.diagramId) {
            const svg: string = this.ctx.hydrator.svgOf(req.diagramId);
            if (svg) {
                const svgContainer: HTMLElement = h('div', 'e-assist-diagram-svg', { role: 'img', 'aria-label': t('diagram.alt', { summary: (req.code || '').split('\n')[0] }) });
                svgContainer.innerHTML = svg;
                const stage: HTMLElement = h('div', 'e-assist-canvas-diagram', { tabindex: '0', 'aria-label': t('canvas.diagramTitle') }, [svgContainer]);
                children.push(zoomBar(t, stage, svgContainer), stage);
            }
            children.push(h('h3', 'e-assist-canvas-source-label', null, [t('canvas.source')]));
        }
        if (req.code) {
            const pre: HTMLElement = h('pre', 'e-assist-canvas-code', { 'data-wrap': c.wrap.getAttribute('aria-pressed') });
            const lang: string = req.diagramId ? '' : (req.language || '');
            // Highlighted as a whole, so comments and strings that span lines keep their color on every line.
            highlightLines(req.code, lang).forEach((line: string, i: number): void => {
                const ln: HTMLElement = h('span', 'e-assist-canvas-line', { 'data-n': String(i + 1) });
                ln.innerHTML = line.replace(/<[^>]*>/g, '') ? line : ' ';
                pre.appendChild(ln);
            });
            children.push(pre);
        }
        setChildren(c.body, children);
        c.opener = document.activeElement as HTMLElement;
        c.sidebar.show();
        c.scope.activate(c.opener);
        // Focus moves into the panel (Close), as in the Sources panel; closing returns it to the opener.
        const close: HTMLElement = c.el.querySelector('[data-assist-action="close-drawer"]');
        if (close) {
            close.focus({ preventScroll: true } as FocusOptions);
        }
        this.ctx.runtime.emit('canvasOpened', { kind: req.diagramId ? 'diagram' : 'code', lines: (req.code || '').split('\n').length });
    }

    /**
     * Closes any open drawer.
     *
     * @returns {boolean} True when one was open.
     */
    public closeAll(): boolean {
        let closed: boolean = false;
        for (const data of [this.sources, this.canvas]) {
            if (data && data.sidebar.isOpen) {
                data.sidebar.hide();
                closed = true;
            }
        }
        if (this.preview && this.preview.el && this.preview.el.isConnected) {
            this.closePreview();
            closed = true;
        }
        this.setScrim(false);
        return closed;
    }

    /**
     * Opens a generated file in a Push sidebar beside the thread. Not an overlay and not a Dialog.
     *
     * @param {FilePart} file - File part.
     * @returns {void}
     */
    public openFilePreview(file: FilePart): void {
        const t: Context['t'] = this.ctx.t;
        const kind: string = previewKind(file && file.name, file && file.mimeType);
        const label: { kind: string; ext: string } = fileKindLabel(file && file.name, file && file.mimeType);
        const url: string = file && file.url ? file.url : '';
        const safe: boolean = !!url && (isSafeUrl(url) || /^blob:/i.test(url) || /^data:/i.test(url));
        if (!this.preview) {
            const title: HTMLElement = h('h2', 'e-assist-file-preview-title');
            const actions: HTMLElement = h('div', 'e-assist-file-preview-actions');
            const body: HTMLElement = h('div', 'e-assist-file-preview-body');
            const dismiss: HTMLElement = iconButton('close', t('file.close'), { 'data-assist-action': 'preview-dismiss' }, 'e-assist-icon-sm');
            actions.appendChild(dismiss);
            const head: HTMLElement = h('div', 'e-assist-file-preview-head', null, [title, actions]);
            const el: HTMLElement = h('aside', 'e-assist-file-preview-pane', {
                role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'e-assist-file-preview-title'
            }, [head, body]);
            title.id = 'e-assist-file-preview-title';
            const panel: HTMLElement = this.ctx.panelHost();
            const thread: HTMLElement = (panel.querySelector('.e-assist-thread') || this.ctx.root.querySelector('.e-assist-thread')) as HTMLElement;
            // Split the thread so the preview sits beside both the messages and the composer.
            const target: HTMLElement = thread || this.ctx.root;
            const snapshot: { el: HTMLElement; css: string; className: string; parent: HTMLElement; next: Node }[] = [];
            const remember: (node: HTMLElement) => void = (node: HTMLElement): void => {
                if (node && node !== el && !snapshot.some((s: { el: HTMLElement }): boolean => s.el === node)) {
                    snapshot.push({
                        el: node, css: node.style.cssText, className: node.className,
                        parent: node.parentElement, next: node.nextSibling
                    });
                }
            };
            const shell: HTMLElement = target.closest('.e-assist-main') as HTMLElement || target.parentElement;
            const header: HTMLElement = (shell && shell.querySelector(':scope > .e-assist-header')) as HTMLElement;
            const content: HTMLElement = (shell && shell.querySelector(':scope > .e-assist-content')) as HTMLElement;
            const columnHost: HTMLElement = header && content ? shell : target;
            if (columnHost) {
                remember(columnHost);
            }
            remember(target);
            Array.prototype.forEach.call(target.children, remember);
            remember(header);
            remember(content);
            remember(target.querySelector('.e-assist-thread-column'));
            remember(target.querySelector('.e-assist-thread-viewport'));
            remember(target.querySelector('.e-assist-thread-footer'));
            const columnNode: HTMLElement = target.querySelector('.e-assist-thread-column') as HTMLElement;
            if (columnNode) {
                Array.prototype.forEach.call(columnNode.children, remember);
            }
            let pushed: HTMLElement = columnHost.querySelector(':scope > .e-assist-preview-main') as HTMLElement;
            if (!pushed) {
                pushed = h('div', 'e-assist-preview-main');
                const pieces: HTMLElement[] = header && content ? [header, content] : [
                    header,
                    (target.querySelector('.e-assist-thread-column') || target.querySelector('.e-assist-thread-viewport')) as HTMLElement,
                    target.querySelector('.e-assist-thread-footer') as HTMLElement
                ].filter((node: HTMLElement): boolean => !!node);
                const columnPiece: HTMLElement = target.querySelector('.e-assist-thread-column') as HTMLElement;
                const viewPiece: HTMLElement = target.querySelector('.e-assist-thread-viewport') as HTMLElement;
                const columnMissing: boolean = pieces.indexOf(columnPiece) < 0;
                const columnOutside: boolean = !pieces.some((node: HTMLElement): boolean => node.contains(columnPiece));
                if (columnPiece && columnMissing && columnOutside) {
                    pieces.push(columnPiece);
                }
                if (viewPiece && pieces.indexOf(viewPiece) < 0 && !pieces.some((node: HTMLElement): boolean => node.contains(viewPiece))) {
                    pieces.push(viewPiece);
                }
                if (pieces.length) {
                    const first: HTMLElement = pieces[0];
                    if (first.parentNode === columnHost) {
                        columnHost.insertBefore(pushed, first);
                    } else {
                        columnHost.appendChild(pushed);
                    }
                    pieces.forEach((node: HTMLElement): void => { pushed.appendChild(node); });
                    pushed.style.display = 'flex';
                    pushed.style.flexDirection = 'column';
                    pushed.style.minHeight = '0';
                    pushed.style.height = '100%';
                    const foot: HTMLElement = pushed.querySelector('.e-assist-thread-footer') as HTMLElement;
                    if (foot) {
                        foot.style.marginTop = 'auto';
                    }
                    Array.prototype.forEach.call(columnHost.querySelectorAll(':scope > .e-assist-thread'), (node: HTMLElement): void => {
                        if (!node.querySelector('.e-assist-thread-viewport, .e-assist-thread-footer')) {
                            node.hidden = true;
                        }
                    });
                } else {
                    while (target.firstChild) {
                        pushed.appendChild(target.firstChild);
                    }
                    target.appendChild(pushed);
                }
            }
            columnHost.classList.add('e-assist-preview-split');
            columnHost.appendChild(el);
            dismiss.addEventListener('click', (): void => this.closePreview());
            this.preview = {
                sidebar: null, el: el, body: body, title: title, dismiss: dismiss, main: pushed,
                opener: null, scale: 1, split: columnHost, snapshot: snapshot, composerWidth: ''
            };
        }
        this.clearCopyFeedback();
        this.abortPreviewLoad();
        const oldBar: HTMLElement = this.preview.el.querySelector('.e-assist-file-preview-zoom');
        if (oldBar && oldBar.parentNode) {
            oldBar.parentNode.removeChild(oldBar);
        }
        this.preview.scale = 1;
        this.preview.opener = document.activeElement as HTMLElement;
        const scroller: HTMLElement = this.scrollingAncestor(this.preview.main);
        this.previewScroller = scroller;
        this.previewScroll = scroller ? scroller.scrollTop : 0;
        const pane: HTMLElement = this.preview.el;
        const target: HTMLElement = this.preview.split;
        pane.style.display = 'flex';
        pane.style.flex = '1 1 280px';
        pane.style.width = 'min(760px, 46%)';
        pane.style.maxWidth = '46%';
        pane.style.minWidth = '0';
        pane.style.boxSizing = 'border-box';
        pane.style.position = 'relative';
        pane.style.height = '';
        pane.style.maxHeight = '100%';
        pane.style.alignSelf = 'stretch';
        pane.style.minHeight = '0';
        pane.style.overflow = 'hidden';
        if (target) {
            const saved: { el: HTMLElement; css: string } = (this.preview.snapshot || []).filter(
                (item: { el: HTMLElement }): boolean => item.el === target)[0];
            target.style.display = 'flex';
            target.style.flexDirection = 'row';
            target.style.flexWrap = 'nowrap';
            target.style.alignItems = 'stretch';
            target.style.width = '';
            target.style.maxWidth = '';
            target.style.overflow = '';
            target.style.minWidth = '0';
            target.style.minHeight = '0';
            target.style.overflow = 'hidden';
            if (saved) {
                saved.css = target.style.cssText.replace(/(?:^|;)\s*overflow:[^;]*/g, '');
            }
        }
        if (this.preview.main) {
            this.preview.main.style.flex = '1 1 auto';
            this.preview.main.style.minWidth = '0';
            this.preview.main.style.minHeight = '0';
            this.preview.main.style.overflow = 'hidden';
            const column: HTMLElement = this.preview.main.querySelector('.e-assist-thread-column') as HTMLElement;
            const viewport: HTMLElement = this.preview.main.querySelector('.e-assist-thread-viewport') as HTMLElement;
            const footer: HTMLElement = this.preview.main.querySelector('.e-assist-thread-footer') as HTMLElement;
            [column, viewport, footer].forEach((node: HTMLElement): void => {
                if (node) {
                    node.style.minWidth = '0';
                    node.style.maxWidth = '100%';
                }
            });
            this.preview.main.style.display = 'flex';
            this.preview.main.style.flexDirection = 'column';
            this.preview.main.style.overflow = 'hidden';
        }
        pane.setAttribute('data-side', this.ctx.rtl() ? 'start' : 'end');
        // direction:rtl already starts the row on the right, so the pane stays
        // after the column in both directions and lands on the physical end.
        if (this.preview.main.nextElementSibling !== pane) {
            target.appendChild(pane);
        }
        pane.hidden = false;
        const lockWidth: () => void = (): void => {
            if (!this.preview || this.preview.el !== pane || !target) {
                return;
            }
            const expandBtn: HTMLElement = pane.querySelector('[data-assist-action="preview-expand"]');
            if (expandBtn && expandBtn.getAttribute('aria-pressed') === 'true') {
                return;
            }
            const wide: number = target.getBoundingClientRect().width;
            const px: number = wide ? Math.min(760, Math.floor(wide * 0.46)) : 0;
            if (!px) {
                return;
            }
            pane.style.flex = '0 0 ' + px + 'px';
            pane.style.width = px + 'px';
            pane.style.maxWidth = px + 'px';
            pane.setAttribute('data-preview-width', String(px));
        };
        requestAnimationFrame(lockWidth);
        const shown: string = file && file.name ? displayName(file.name) : t('file.preview');
        this.preview.title.textContent = shown + ' · ' + label.ext;
        this.preview.title.title = file && file.name ? file.name : shown;
        this.fillPreview(file, kind, url, safe, label.ext);
        this.preview.el.hidden = false;
        if (scroller) {
            scroller.scrollTop = this.previewScroll;
            requestAnimationFrame((): void => {
                if (this.previewScroller) {
                    this.previewScroller.scrollTop = this.previewScroll;
                }
            });
        }
        this.ctx.runtime.emit('filePreviewOpened', { name: file && file.name, kind: kind });
    }

    private scrollingAncestor(el: HTMLElement): HTMLElement {
        let node: HTMLElement = el ? el.parentElement : null;
        while (node) {
            if (node.scrollHeight > node.clientHeight + 1) {
                return node;
            }
            node = node.parentElement;
        }
        return null;
    }

    private dismissPreview(): void {
        if (this.previewReq) {
            this.abortPreviewLoad();
            return;
        }
        if (this.preview) {
            this.closePreview();
        }
    }

    private closePreview(): void {
        if (!this.preview) {
            return;
        }
        this.clearCopyFeedback();
        const target: HTMLElement = this.preview.split;
        const main: HTMLElement = this.preview.main;
        const pane: HTMLElement = this.preview.el;
        if (pane.parentNode) {
            pane.parentNode.removeChild(pane);
        }
        const holder: HTMLElement = document.createElement('div');
        holder.appendChild(pane);
        const snapshot: { el: HTMLElement; css: string; className: string; parent: HTMLElement; next: Node }[] =
            this.preview.snapshot || [];
        const moved: { el: HTMLElement; css: string; className: string; parent: HTMLElement; next: Node }[] =
            snapshot.filter((item: { el: HTMLElement; parent: HTMLElement }): boolean =>
                !!item.el && item.el !== main && item.el !== pane && !pane.contains(item.el) &&
                ((!!main && main.contains(item.el)) || (!!item.parent && item.parent.contains(item.el))));

        for (let i: number = moved.length - 1; i >= 0; i--) {
            const item: { el: HTMLElement; css: string; className: string; parent: HTMLElement; next: Node } = moved[i as number];
            if (item.parent && item.parent.isConnected && item.parent !== main) {
                const next: Node = item.next;
                if (next && next.parentNode === item.parent) {
                    item.parent.insertBefore(item.el, next);
                } else {
                    item.parent.appendChild(item.el);
                }
            }
            item.el.style.cssText = item.css;
            item.el.className = item.className;
            item.el.hidden = false;
        }
        snapshot.forEach((item: { el: HTMLElement; css: string; className: string }): void => {
            if (item.el && item.el !== main && item.el.isConnected && item.el.classList.contains('e-assist-preview-split')) {
                item.el.classList.remove('e-assist-preview-split');
                item.el.style.cssText = item.css;
            }
        });
        if (main && main.parentNode) {
            main.parentNode.removeChild(main);
        }
        if (target) {
            target.classList.remove('e-assist-preview-split');
        }
        if (this.previewScroller) {
            this.previewScroller.scrollTop = this.previewScroll;
        }
        this.restorePreviewFocus();
        this.preview = null;
    }

    private abortPreviewLoad(): void {
        this.previewToken++;
        if (this.previewReq) {
            const req: XMLHttpRequest = this.previewReq;
            this.previewReq = null;
            req.abort();
        }
        if (this.preview) {
            this.preview.dismiss.setAttribute('aria-label', this.ctx.t('file.close'));
        }
    }

    private fillPreview(file: FilePart, kind: string, url: string, safe: boolean, ext: string): void {
        const t: Context['t'] = this.ctx.t;
        const body: HTMLElement = this.preview.body;
        const token: number = this.previewToken;
        while (body.firstChild) {
            body.removeChild(body.firstChild);
        }
        body.setAttribute('data-kind', kind);
        const note: () => void = (): void => {
            body.appendChild(h('p', 'e-assist-file-preview-note', null, [t(safe ? 'file.previewUnsupported' : 'file.previewFailed')]));
        };
        if (!safe) {
            note();
            return;
        }
        if (kind === 'docx') {
            this.addZoom(body, false);
            note();
            return;
        }
        if (kind === 'xlsx' || kind === 'file') {
            note();
            return;
        }
        if (kind === 'pdf') {
            this.addZoom(body, true);
            const frame: HTMLElement = h('iframe', 'e-assist-file-preview-frame', { src: url, title: file.name || '' });
            body.appendChild(frame);
            return;
        }
        if (kind === 'image') {
            this.addZoom(body, false);
            const img: HTMLImageElement = h('img', 'e-assist-file-preview-image', { alt: file.name || '' }) as HTMLImageElement;
            img.addEventListener('load', (): void => {
                if (Object.is(token, this.previewToken)) {
                    this.setZoomEnabled(true);
                }
            });
            img.addEventListener('error', (): void => {
                if (Object.is(token, this.previewToken)) {
                    this.setZoomEnabled(false);
                }
            });
            body.appendChild(img);
            if (fileExt(file.name) === 'svg') {
                this.loadBytes(url, token, (text: string): void => {
                    const blob: Blob = new Blob([stripSvg(text)], { type: 'image/svg+xml' });
                    img.src = URL.createObjectURL(blob);
                });
            } else {
                img.src = url;
            }
            return;
        }
        if (kind === 'html') {
            const frame: HTMLIFrameElement = h('iframe', 'e-assist-file-preview-frame', {
                title: file.name || '', sandbox: ''
            }) as HTMLIFrameElement;
            const code: HTMLElement = h('div', 'e-assist-file-preview-code');
            code.hidden = true;
            body.appendChild(frame);
            body.appendChild(code);
            let source: string = '';
            this.loadBytes(url, token, (text: string): void => {
                source = text;
                frame.srcdoc = this.htmlPreviewDoc(text);
                code.innerHTML = this.codeLines(text);
            });
            this.addCopy(file, ext, (): string => source, true, true);
            return;
        }
        const pre: HTMLElement = h('div', 'e-assist-file-preview e-assist-file-preview-text');
        const code: HTMLElement = h('div', 'e-assist-file-preview-code');
        const extName: string = fileExt(file.name);
        const numbered: boolean = extName === 'txt' || extName === 'json' || extName === 'xml';
        if (numbered) {
            pre.classList.add('e-assist-file-preview-numbered');
        }
        code.hidden = true;
        body.appendChild(pre);
        body.appendChild(code);
        let source: string = '';
        this.loadBytes(url, token, (text: string): void => {
            source = text;
            code.innerHTML = this.codeLines(text);
            if (kind === 'markdown') {
                pre.classList.add('e-assist-markdown');
                pre.innerHTML = renderMarkdownBlocks(text, { t: t });
            } else if (extName === 'csv') {
                pre.classList.remove('e-assist-file-preview-code');
                pre.classList.remove('e-assist-file-preview-numbered');
                pre.innerHTML = this.csvTable(text);
            } else if (numbered) {
                pre.innerHTML = this.codeLines(extName === 'json' ? this.prettyJson(text) : text);
            } else {
                pre.textContent = text;
            }
        });
        const switchable: boolean = kind === 'markdown' || kind === 'html' || extName === 'csv';
        this.addCopy(file, ext, (): string => source, true, switchable);
    }

    private addCopy(file: FilePart, ext: string, text: () => string, printable: boolean, switchable?: boolean): void {
        const t: Context['t'] = this.ctx.t;
        const host: HTMLElement = h('button', 'e-assist-file-copy');
        const actions: HTMLElement = this.preview.el.querySelector('.e-assist-file-preview-actions');
        while (actions.firstChild) {
            actions.removeChild(actions.firstChild);
        }
        const items: ItemModel[] = [
            { text: t('file.downloadAs', { ext: ext }), id: 'download' }
        ];
        if (printable) {
            items.push({ text: t('file.printPdf'), id: 'print' });
        }
        if (switchable) {
            const previewTab: HTMLElement = iconButton('eye', t('file.preview'), {
                'data-assist-action': 'preview-tab', role: 'tab', 'aria-selected': 'true', title: t('file.preview'), tabindex: '0'
            }, 'e-assist-icon-sm e-assist-file-mode e-assist-file-mode-active');
            const codeTab: HTMLElement = iconButton('code', t('file.code'), {
                'data-assist-action': 'code-tab', role: 'tab', 'aria-selected': 'false', title: t('file.code'), tabindex: '-1'
            }, 'e-assist-icon-sm e-assist-file-mode');
            const move: (next: HTMLElement) => void = (next: HTMLElement): void => {
                previewTab.tabIndex = next === previewTab ? 0 : -1;
                codeTab.tabIndex = next === codeTab ? 0 : -1;
                next.focus();
            };
            const tabs: HTMLElement = h('div', 'e-assist-file-preview-tabs', { role: 'tablist' }, [previewTab, codeTab]);
            const onTabKey: (e: KeyboardEvent) => void = (e: KeyboardEvent): void => {
                const forward: boolean = e.key === 'ArrowRight' || e.key === 'ArrowDown';
                const back: boolean = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
                if (!forward && !back) {
                    return;
                }
                e.preventDefault();
                const next: HTMLElement = (e.currentTarget === previewTab) === forward ? codeTab : previewTab;
                move(next);
                next.click();
            };
            previewTab.addEventListener('keydown', onTabKey);
            codeTab.addEventListener('keydown', onTabKey);
            const head: HTMLElement = this.preview.el.querySelector('.e-assist-file-preview-head');
            const staleTabs: HTMLElement = head.querySelector('.e-assist-file-preview-tabs');
            if (staleTabs && staleTabs.parentNode) {
                staleTabs.parentNode.removeChild(staleTabs);
            }
            head.insertBefore(tabs, head.firstChild);
            const show: (code: boolean) => void = (code: boolean): void => {
                if (!this.preview) {
                    return;
                }
                const body: HTMLElement = this.preview.body;
                const rendered: HTMLElement = body.querySelector('.e-assist-file-preview-text, .e-assist-file-preview-table, .e-assist-file-preview-frame');
                const source: HTMLElement = body.querySelector('.e-assist-file-preview-code');
                if (!rendered || !source) {
                    return;
                }
                rendered.hidden = code;
                source.hidden = !code;
                previewTab.setAttribute('aria-selected', code ? 'false' : 'true');
                codeTab.setAttribute('aria-selected', code ? 'true' : 'false');
                previewTab.classList.toggle('e-assist-file-mode-active', !code);
                codeTab.classList.toggle('e-assist-file-mode-active', code);
            };
            previewTab.addEventListener('click', (): void => show(false));
            codeTab.addEventListener('click', (): void => show(true));
        } else {
            const staleTabs: HTMLElement = this.preview.el.querySelector('.e-assist-file-preview-tabs');
            if (staleTabs && staleTabs.parentNode) {
                staleTabs.parentNode.removeChild(staleTabs);
            }
        }
        const expand: HTMLElement = iconButton('expand', t('file.expand'), { 'data-assist-action': 'preview-expand' }, 'e-assist-icon-sm');
        expand.addEventListener('click', (): void => {
            if (!this.preview) {
                return;
            }
            const wide: boolean = expand.getAttribute('aria-pressed') === 'true';
            const main: HTMLElement = this.preview.main;
            const split: HTMLElement = this.preview.split;
            if (wide) {
                const back: number = parseFloat(this.preview.el.getAttribute('data-preview-width') || '') || 0;
                this.preview.el.style.width = back ? back + 'px' : 'min(760px, 46%)';
                this.preview.el.style.maxWidth = back ? back + 'px' : '46%';
                this.preview.el.style.flex = back ? '0 0 ' + back + 'px' : '1 1 280px';
                if (main) {
                    main.hidden = false;
                    main.style.display = '';
                }
                if (split) {
                    split.style.width = '';
                    split.style.maxWidth = '';
                }
            } else {
                this.preview.el.style.width = '100%';
                this.preview.el.style.maxWidth = '100%';
                this.preview.el.style.flex = '1 1 100%';
                if (main) {
                    main.hidden = true;
                    main.style.display = 'none';
                }
            }
            expand.setAttribute('aria-pressed', wide ? 'false' : 'true');
            const label: string = wide ? t('file.expand') : t('file.collapse');
            const glyph: HTMLElement = expand.querySelector('.e-assist-icon');
            if (glyph) {
                glyph.className = 'e-icons e-assist-icon ' + (wide ? 'e-assist-full-screen' : 'e-assist-exit-full-screen');
                glyph.setAttribute('data-assist-icon', wide ? 'expand' : 'collapse');
            }
            expand.setAttribute('aria-label', label);
            expand.setAttribute('data-assist-tip', label);
            expand.setAttribute('title', label);
        });
        actions.appendChild(host);
        actions.appendChild(expand);
        if (this.preview.dismiss.parentElement !== actions) {
            actions.appendChild(this.preview.dismiss);
        }
        const split: SplitButton = new SplitButton({
            content: t('file.copy'),
            items: items,
            select: (args: { item: ItemModel }): void => {
                if (args.item.id === 'print') {
                    if (!this.preview) {
                        return;
                    }
                    const body: HTMLElement = this.preview.body;
                    const rendered: HTMLElement = body.querySelector('.e-assist-file-preview-text');
                    const source: HTMLElement = body.querySelector('.e-assist-file-preview-code');
                    const showingCode: boolean = !!(source && !source.hidden);
                    const html: string = showingCode
                        ? '<pre>' + (source.textContent || '').replace(/[<>&]/g, (c: string): string =>
                            c === '<' ? '\u003c' : c === '>' ? '\u003e' : '\u0026amp;') + '</pre>'
                        : (rendered ? rendered.innerHTML : '');
                    printPreviewHtml(file.name || '', html);
                    return;
                }
                downloadUrl(file.url, file.name);
            }
        });
        split.appendTo(host);
        host.addEventListener('click', (ev: MouseEvent): void => {
            if ((ev.target as HTMLElement).closest('.e-caret')) {
                return;
            }
            const value: string = text();
            copyText(value).then((ok: boolean): void => {
                if (!ok || !this.preview) {
                    return;
                }
                const label: HTMLElement = host.querySelector('.e-btn-content, .e-btn') as HTMLElement || host;
                const btn: HTMLElement = host.querySelector('.e-split-btn') as HTMLElement || host;
                this.clearCopyFeedback();
                btn.classList.add('e-assist-file-copied');
                const previous: string = label.textContent;
                label.textContent = t('file.copied');
                this.copyTimer = setTimeout((): void => {
                    label.textContent = previous || t('file.copy');
                    btn.classList.remove('e-assist-file-copied');
                    this.copyTimer = 0;
                }, 2000);
            }).catch((): void => undefined);
        });
    }

    private clearCopyFeedback(): void {
        if (this.copyTimer) {
            clearTimeout(this.copyTimer);
            this.copyTimer = 0;
        }
    }

    private addZoom(body: HTMLElement, enabled: boolean): void {
        const t: Context['t'] = this.ctx.t;
        const out: HTMLElement = iconButton('zoom-out', t('file.zoomOut'), { 'data-assist-action': 'zoom-out' }, 'e-assist-icon-sm');
        const inn: HTMLElement = iconButton('zoom-in', t('file.zoomIn'), { 'data-assist-action': 'zoom-in' }, 'e-assist-icon-sm');
        if (!enabled) {
            out.setAttribute('disabled', 'true');
            inn.setAttribute('disabled', 'true');
        }
        const bar: HTMLElement = h('div', 'e-assist-file-preview-zoom', null, [out, inn]);
        const actions: HTMLElement = this.preview.el.querySelector('.e-assist-file-preview-actions');
        actions.insertBefore(bar, actions.firstChild);
        const step: (dir: number) => void = (dir: number): void => {
            const next: number = Math.round((this.preview.scale + dir * 0.1) * 10) / 10;
            this.preview.scale = Math.min(3, Math.max(0.5, next));
            const target: HTMLElement = body.querySelector('iframe, img') as HTMLElement;
            if (target) {
                target.style.transform = 'scale(' + this.preview.scale + ')';
            }
        };
        out.addEventListener('click', (): void => step(-1));
        inn.addEventListener('click', (): void => step(1));
    }

    private setZoomEnabled(enabled: boolean): void {
        const bar: HTMLElement = this.preview.el.querySelector('.e-assist-file-preview-zoom');
        if (!bar) {
            return;
        }
        const buttons: NodeListOf<HTMLButtonElement> = bar.querySelectorAll('[data-assist-action="zoom-out"], [data-assist-action="zoom-in"]');
        for (let i: number = 0; i < buttons.length; i++) {
            if (enabled) {
                buttons[i as number].removeAttribute('disabled');
            } else {
                buttons[i as number].setAttribute('disabled', 'true');
            }
        }
    }

    /**
     * Renders HTML inside the sandboxed iframe with the preview theme. Scripts are removed.
     *
     * @param {string} text - Original HTML.
     * @returns {string} srcdoc.
     */
    private htmlPreviewDoc(text: string): string {
        const raw: string = String(text || '').replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
        const body: string = /<body[\s>]/i.test(raw) ? raw.replace(/<body([^>]*)>/i, '<body$1>' + this.htmlPreviewStyle()) : this.htmlPreviewStyle() + raw;
        return /<html[\s>]/i.test(body) ? body : '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>' + body + '</body></html>';
    }

    /**
     * Base styles so rendered HTML follows the preview theme instead of a blank white page.
     *
     * @returns {string} Style element.
     */
    private htmlPreviewStyle(): string {
        const pane: HTMLElement = this.preview && this.preview.el;
        const cs: CSSStyleDeclaration = pane ? getComputedStyle(pane) : null;
        const bg: string = (cs && cs.backgroundColor) || 'Canvas';
        const fg: string = (cs && cs.color) || 'CanvasText';
        const font: string = (cs && cs.fontFamily) || 'sans-serif';
        return '<style>html,body{margin:0;background:' + bg + ';color:' + fg + ';font:15px/1.5 ' + font + '}' +
            'body{padding:16px 18px;box-sizing:border-box}h1,h2,h3,h4{margin:1em 0 .4em;line-height:1.25}' +
            'p,ul,ol{margin:.5em 0}ul,ol{padding-inline-start:1.4em}table{border-collapse:collapse;width:100%}' +
            'th,td{border-bottom:1px solid rgba(127,127,127,.35);padding:8px 12px;text-align:start;vertical-align:top}' +
            'code,pre{font-family:ui-monospace,monospace}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>';
    }

    private prettyJson(text: string): string {
        try {
            return JSON.stringify(JSON.parse(text), null, 2);
        } catch (e) {
            return text;
        }
    }

    private codeLines(text: string): string {
        const lines: string[] = String(text || '').replace(/\r\n/g, '\n').split('\n');
        return lines.map((line: string, i: number): string =>
            '<div class="e-assist-file-preview-line"><span class="e-assist-file-preview-ln" aria-hidden="true">' + (i + 1) +
            '</span><code>' + (line ? line.replace(/[&<>]/g, (c: string): string => c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;') : ' ') +
            '</code></div>').join('');
    }

    private csvRows(text: string): string[][] {
        const src: string = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        const rows: string[][] = [];
        let row: string[] = [];
        let cell: string = '';
        let quoted: boolean = false;
        for (let i: number = 0; i < src.length; i++) {
            const c: string = src.charAt(i);
            if (quoted) {
                if (c === '"') {
                    if (src.charAt(i + 1) === '"') {
                        cell += '"';
                        i++;
                    } else {
                        quoted = false;
                    }
                } else {
                    cell += c;
                }
            } else if (c === '"') {
                quoted = true;
            } else if (c === ',') {
                row.push(cell);
                cell = '';
            } else if (c === '\n') {
                row.push(cell);
                rows.push(row);
                row = [];
                cell = '';
            } else {
                cell += c;
            }
        }
        if (cell.length || row.length) {
            row.push(cell);
            rows.push(row);
        }
        return rows.filter((r: string[]): boolean => r.some((c: string): boolean => c.length > 0));
    }

    private csvTable(text: string): string {
        const rows: string[][] = this.csvRows(text);
        if (!rows.length) {
            return '';
        }
        const esc: (s: string) => string = (s: string): string =>
            s.replace(/[&<>]/g, (c: string): string => c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;');
        const head: string = '<tr>' + rows[0].map((c: string): string => '<th>' + esc(c) + '</th>').join('') + '</tr>';
        const body: string = rows.slice(1).map((r: string[]): string =>
            '<tr>' + r.map((c: string): string => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('');
        return '<table class="e-assist-file-preview-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>';
    }

    private loadBytes(url: string, token: number, done: (text: string) => void, raw: boolean = false): void {
        const failed: string = this.ctx.t('file.previewFailed');
        this.preview.dismiss.setAttribute('aria-label', this.ctx.t('file.cancel'));
        if (/^data:/i.test(url)) {
            const comma: number = url.indexOf(',');
            try {
                const text: string = decodeURIComponent(url.slice(comma + 1));
                done(raw ? URL.createObjectURL(new Blob([text], { type: 'text/html' })) : text);
            } catch (err) {
                this.preview.body.appendChild(h('p', 'e-assist-file-preview-note', null, [failed]));
            }
            this.preview.dismiss.setAttribute('aria-label', this.ctx.t('file.close'));
            return;
        }
        const req: XMLHttpRequest = new XMLHttpRequest();
        this.previewReq = req;
        req.open('GET', url, true);
        if (raw) {
            req.responseType = 'blob';
        }
        req.onload = (): void => {
            if (!Object.is(token, this.previewToken)) {
                return;
            }
            this.previewReq = null;
            this.preview.dismiss.setAttribute('aria-label', this.ctx.t('file.close'));
            if (req.status >= 200 && req.status < 300) {
                if (raw && req.response) {
                    done(URL.createObjectURL(req.response as Blob));
                } else {
                    done(req.responseText);
                }
            }
        };
        req.onerror = req.onabort = (): void => {
            if (!Object.is(token, this.previewToken)) {
                return;
            }
            this.previewReq = null;
            this.preview.dismiss.setAttribute('aria-label', this.ctx.t('file.close'));
        };
        req.send();
    }

    public destroy(): void {
        this.clearCopyFeedback();
        clearTimeout(this.scrimTimer);
        if (this.scrim.parentNode) {
            this.scrim.parentNode.removeChild(this.scrim);
        }
        for (const data2 of [this.sources, this.canvas]) {
            if (data2) {
                data2.sidebar.destroy();
                if (data2.el.parentNode) {
                    data2.el.parentNode.removeChild(data2.el);
                }
            }
        }
        if (this.preview) {
            if (this.preview.el.parentNode) {
                this.preview.el.parentNode.removeChild(this.preview.el);
            }
            if (this.preview.main && this.preview.main.parentNode) {
                const target: HTMLElement = this.preview.main.parentNode as HTMLElement;
                while (this.preview.main.firstChild) {
                    const child: Node = this.preview.main.firstChild;
                    if (this.preview.main.parentNode === target) {
                        target.insertBefore(child, this.preview.main);
                    } else {
                        target.appendChild(child);
                    }
                }
                target.removeChild(this.preview.main);
                target.classList.remove('e-assist-preview-split');
                target.style.marginLeft = '';
                target.style.marginRight = '';
            }
            this.preview = null;
        }
    }
}

/**
 * Removes script, embedded documents, event handlers, and unsafe links from SVG text.
 *
 * @param {string} text - SVG source.
 * @returns {string} SVG safe to render as an image.
 */
export function stripSvg(text: string): string {
    const doc: Document = new DOMParser().parseFromString(text || '', 'image/svg+xml');
    const root: Element = doc.documentElement;
    if (!root || root.nodeName === 'parsererror') {
        return '';
    }
    const drop: string[] = ['script', 'foreignObject', 'iframe', 'embed', 'object'];
    for (let i: number = 0; i < drop.length; i++) {
        const found: Element[] = Array.prototype.slice.call(root.getElementsByTagName(drop[i as number]));
        for (let j: number = 0; j < found.length; j++) {
            if (found[j as number].parentNode) {
                found[j as number].parentNode.removeChild(found[j as number]);
            }
        }
    }
    const all: Element[] = Array.prototype.slice.call(root.querySelectorAll('*'));
    all.unshift(root);
    for (let i: number = 0; i < all.length; i++) {
        const el: Element = all[i as number];
        const names: string[] = [];
        for (let a: number = 0; a < el.attributes.length; a++) {
            names.push(el.attributes[a as number].name);
        }
        for (let a: number = 0; a < names.length; a++) {
            const name: string = names[a as number];
            const value: string = el.getAttribute(name) || '';
            if (/^on/i.test(name)) {
                el.removeAttribute(name);
            } else if (/href$/i.test(name) && !/^(https?:|blob:|data:|#)/i.test(value.trim())) {
                el.removeAttribute(name);
            }
        }
    }
    return new XMLSerializer().serializeToString(root);
}

/** Response details and context usage popovers (components.md §5.14) and the citation hover card (§5.13). */
export class Popovers {
    private ctx: Context;
    private stat: Floating;
    private card: Floating;
    private pinned: boolean = false;
    private hideTimer: number = 0;
    private iconResetTimer: number = 0;
    private contextUsage: () => ContextUsage;

    constructor(ctx: Context, contextUsage: () => ContextUsage) {
        this.ctx = ctx;
        this.contextUsage = contextUsage;
        this.stat = new Floating(ctx.portal, 'e-assist-popover e-assist-pop', { role: 'dialog' });
        this.card = new Floating(ctx.portal, 'e-assist-hover-card e-assist-pop');
        const keep: () => void = (): void => clearTimeout(this.hideTimer);
        this.stat.element.addEventListener('mouseenter', keep);
        this.card.element.addEventListener('mouseenter', keep);
        this.stat.element.addEventListener('mouseleave', (): void => this.hideStat());
        this.card.element.addEventListener('mouseleave', (): void => this.hideCitation());
        this.card.element.addEventListener('click', (e: Event): void => {
            const anchorElement: HTMLAnchorElement = (e.target as HTMLElement).closest('a[href]') as HTMLAnchorElement;
            if (anchorElement) {
                e.preventDefault();
                // The chip reports the card closed.
                if (this.card.anchor) {
                    this.card.anchor.setAttribute('aria-expanded', 'false');
                }
                this.card.close();
                this.ctx.openLink(anchorElement.getAttribute('href'));
            }
        });
    }

    private row(label: string, value: string): HTMLElement {
        return h('div', null, null, [h('span', null, null, [label]), h('b', null, null, [value])]);
    }

    private num(n: number, estimated: boolean): string {
        let text: string;
        try {
            text = new Intl.NumberFormat(this.ctx.locale || undefined).format(n);
        } catch (e) {
            text = String(n);
        }
        return (estimated ? '≈' : '') + text;
    }

    private usageContent(messageId: string): HTMLElement[] {
        const t: Context['t'] = this.ctx.t;
        const n: MessageNode = this.ctx.runtime.activeThread().messages[messageId as string];
        // Seeded and host answers may carry only timing or only usage: the rows that are known are shown.
        if (!n || (!n.timing && !n.usage)) {
            return [];
        }
        const u: MessageNode['usage'] = n.usage;
        const tm: MessageNode['timing'] = n.timing;
        const est: boolean = !!u && !!u.estimated;
        const m: { name: string; apiId?: string } = this.ctx.runtime.modelInfo(n.model || '');
        const rows1: HTMLElement[] = [];
        if (tm) {
            rows1.push(this.row(t('details.duration'), formatDuration(tm.durationMs, this.ctx)), this.row(t('details.firstToken'), formatDuration(tm.ttftMs, this.ctx)));
            if (u) {
                const speed: number = Math.round(u.outputTokens / (Math.max(1, tm.streamMs || (tm.durationMs - tm.ttftMs)) / 1000));
                rows1.push(this.row(t('details.speed'), t('details.speedValue', { value: this.num(speed, est) })));
            }
            if (tm.waitMs) {
                // Time the response waited for the user's decisions (not part of the duration).
                rows1.push(this.row(t('details.waitingForYou'), formatDuration(tm.waitMs, this.ctx)));
            }
        }
        const rows2: HTMLElement[] = [];
        if (u) {
            rows2.push(this.row(t('details.inputTokens'), this.num(u.inputTokens, est)), this.row(t('details.cachedInput'), this.num(u.cachedInputTokens, est)),
                       this.row(t('details.outputTokens'), this.num(u.outputTokens, est)));
            if (u.reasoningTokens) {
                rows2.push(this.row(t('details.reasoningTokens'), this.num(u.reasoningTokens, est)));
            }
            if (u.toolCalls) {
                rows2.push(this.row(t('details.toolCalls'), String(u.toolCalls)));
            }
            const cost: number = costOf(u, this.ctx.runtime.modelInfo(n.model || ''));
            if (cost !== null) {
                const entry: BudgetOptions = this.ctx.runtime.getState().config.budget || {};
                rows2.push(this.row(t('details.cost'), (est ? '≈' : '') + formatAgentCost(cost, entry.currency, this.ctx)));
            }
        }
        return [
            h('div', 'e-assist-popover-header', null, [h('span', null, null, [t('details.title')]), m.name ? h('span', 'e-assist-popover-badge', null, [m.name]) : null]),
            rows1.length ? h('div', 'e-assist-popover-rows', null, rows1) : null,
            rows2.length ? h('div', 'e-assist-popover-rows', null, rows2) : null,
            h('div', 'e-assist-popover-footer', null, [h('span', 'e-assist-mono', null, [m.apiId || m.name]), h('span', null, null, [shortTime(n.createdAt, this.ctx.locale)])])
        ];
    }

    private contextContent(): HTMLElement[] {
        const t: Context['t'] = this.ctx.t;
        const c: ContextUsage = this.contextUsage();
        if (!c) {
            // No composer reports usage (a standalone context without a mounted ComposerView).
            return [];
        }
        const pct: number = c.percent;
        const bar: HTMLElement = h('div', 'e-assist-popover-bar', { 'data-level': c.level, role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100',
            'aria-valuenow': String(Math.round(pct)), 'aria-label': t('context.full', { percent: Math.round(pct) }) }, [h('i')]);
        (bar.firstChild as HTMLElement).style.width = Math.max(c.used ? 1 : 0, Math.min(100, pct)).toFixed(1) + '%';
        // Estimated counts carry "≈"; the cached input is part of the input, not added to it.
        const approx: (v: number, est: boolean) => string = (v: number, est: boolean): string => (est ? '≈' : '') + formatTokens(v, this.ctx);
        const serverEst: boolean = !!c.usageEstimated;
        const rows: HTMLElement[] = [this.row(t('context.input'), approx(c.input, serverEst)), this.row(t('context.cachedOf'), approx(c.cached, serverEst)),
            this.row(t('context.output'), approx(c.output, serverEst))];
        if (c.draft) {
            rows.push(this.row(t('context.draft'), approx(c.draft, true)));
        }
        // Conversation totals and limits (BudgetSettings / ModelInfo.pricing).
        const b: BudgetOptions = this.ctx.runtime.getState().config.budget;
        const total: ConversationUsage = this.ctx.runtime.conversationUsage();
        const limit: BudgetCheck = this.ctx.runtime.budgetStatus();
        const costRows: HTMLElement[] = [];
        if (b && (b.maxConversationTokens || b.maxResponseTokens)) {
            costRows.push(this.row(t('context.conversationTokens'), formatTokens(total.totalTokens, this.ctx) +
                (b.maxConversationTokens ? ' / ' + formatTokens(b.maxConversationTokens, this.ctx) : '')));
        }
        if (total.cost !== null && (total.cost > 0 || (b && (b.maxConversationCost || b.maxResponseCost)))) {
            costRows.push(this.row(t('context.conversationCost'), formatAgentCost(total.cost, b && b.currency, this.ctx) +
                (b && b.maxConversationCost ? ' / ' + formatAgentCost(b.maxConversationCost, b.currency, this.ctx) : '')));
        }
        if (b && (b.maxResponseTokens || b.maxResponseCost)) {
            // The limit of each response (the conversation rows above show their own limits).
            const parts: string[] = [];
            if (b.maxResponseTokens) {
                parts.push(t('budget.tokens', { value: formatTokens(b.maxResponseTokens, this.ctx) }));
            }
            if (b.maxResponseCost) {
                parts.push(formatAgentCost(b.maxResponseCost, b.currency, this.ctx));
            }
            costRows.push(this.row(t('context.budget'), parts.join(' · ')));
        }
        if (costRows.length) {
            rows.push(...costRows);
        }
        if (limit && limit.level !== 'ok') {
            rows.push(h('div', 'e-assist-popover-note', { 'data-level': limit.level }, [t(limit.level === 'exceeded' ? 'banner.budgetExceeded' : 'banner.budgetWarn', {
                used: limit.kind === 'cost' ? formatAgentCost(limit.used, b.currency, this.ctx) : formatTokens(limit.used, this.ctx),
                limit: limit.kind === 'cost' ? formatAgentCost(limit.limit, b.currency, this.ctx) : t('budget.tokens', { value: formatTokens(limit.limit, this.ctx) })
            })]));
        }
        return [
            h('div', 'e-assist-popover-header', null, [h('span', null, null, [pct < 1 && c.used ? t('context.fullBelowOne') : t('context.full', { percent: Math.round(pct) })]),
                h('span', 'e-assist-mono', null, [t(c.estimated ? 'context.labelEstimated' : 'context.label', { used: formatTokens(c.used, this.ctx), max: formatTokens(c.max, this.ctx) })])]),
            bar,
            h('div', 'e-assist-popover-rows', null, rows),
            c.level !== 'normal' ? h('div', 'e-assist-popover-note', null, [t(c.level === 'full' ? 'context.noteFull' : 'context.noteWarn')]) : null,
            h('div', 'e-assist-popover-footer', null, [h('span', null, null, [c.model]), h('span', null, null, [t('context.size', { max: formatTokens(c.max, this.ctx) })])])
        ].filter((x: HTMLElement): boolean => !!x);
    }

    /**
     * Shows a detail popover; `pin` keeps it open until Esc or an outside click.
     *
     * @param {HTMLElement} anchor - Element the popover is anchored to.
     * @param {string} kind - `usage` (response details) or `context` (context usage).
     * @param {string} messageId - Message whose usage is shown (`usage` only).
     * @param {boolean} pin - Keep open until Esc or an outside click.
     * @returns {void}
     */
    public showStat(anchor: HTMLElement, kind: 'usage' | 'context', messageId: string, pin: boolean): void {
        clearTimeout(this.hideTimer);
        if (pin && this.pinned && this.stat.anchor === anchor) {
            this.hideStat(true);
            return;
        }
        const content: HTMLElement[] = kind === 'usage' ? this.usageContent(messageId) : this.contextContent();
        if (!content.length) {
            return;
        }
        if (this.stat.anchor && this.stat.anchor !== anchor) {
            this.stat.anchor.setAttribute('aria-expanded', 'false');
        }
        setChildren(this.stat.element, content);
        this.stat.element.setAttribute('data-popover', kind === 'usage' ? 'response-details' : 'context-usage');
        this.stat.element.setAttribute('aria-label', this.ctx.t(kind === 'usage' ? 'details.title' : 'context.title'));
        this.stat.open(anchor, { place: 'top', align: kind === 'context' ? 'end' : 'start', gap: 8, zIndex: 76, rtl: this.ctx.rtl() });
        anchor.setAttribute('aria-expanded', 'true');
        this.pinned = this.pinned && this.stat.anchor === anchor || pin;
        if (pin) {
            this.ctx.runtime.emit('detailsOpened', { kind: kind });
        }
    }

    /**
     * Hides the detail popover (unless pinned and not forced).
     *
     * @param {boolean} force - Close at once, even when pinned.
     * @returns {void}
     */
    public hideStat(force?: boolean): void {
        if (this.pinned && !force) {
            return;
        }
        clearTimeout(this.hideTimer);
        const close: () => void = (): void => {
            if (this.stat.anchor) {
                this.stat.anchor.setAttribute('aria-expanded', 'false');
            }
            this.stat.close();
            this.pinned = false;
        };
        if (force) {
            close();
        } else {
            this.hideTimer = window.setTimeout(close, 180);
        }
    }

    /**
     * Anchor of the open popover.
     *
     * @returns {HTMLElement} Anchor, or null when closed.
     */
    public get statAnchor(): HTMLElement {
        return this.stat.isOpen ? this.stat.anchor : null;
    }

    /**
     * True when a click target is inside a popover.
     *
     * @param {Node} node - Click target.
     * @returns {boolean} True when inside the detail popover or the hover card.
     */
    public contains(node: Node): boolean {
        return this.stat.element.contains(node) || this.card.element.contains(node);
    }

    /**
     * Shows the citation hover card.
     *
     * @param {HTMLElement} anchor - Citation chip.
     * @param {Source} s - Source shown in the card.
     * @returns {void}
     */
    public showCitation(anchor: HTMLElement, s: Source): void {
        clearTimeout(this.hideTimer);
        const copyButton: HTMLButtonElement = iconButton('copy', 'Copy link', { 'data-assist-action': 'citation-copy' });
        copyButton.addEventListener('click', (e: Event): void => {
            e.stopPropagation();
            copyText(s.url).then((ok: boolean): void => {
                if (ok) {
                    // Replace the copy icon with check icon
                    const iconEl: HTMLElement = copyButton.querySelector('[data-assist-icon]') as HTMLElement;
                    if (iconEl && iconEl.parentNode) {
                        iconEl.parentNode.replaceChild(icon('check', 'sm'), iconEl);
                    }
                    clearTimeout(this.iconResetTimer);
                    this.iconResetTimer = window.setTimeout((): void => {
                        // Replace the check icon back to copy icon
                        const currentIcon: HTMLElement = copyButton.querySelector('[data-assist-icon]') as HTMLElement;
                        if (currentIcon && currentIcon.parentNode) {
                            currentIcon.parentNode.replaceChild(icon('copy', 'sm'), currentIcon);
                        }
                    }, 1000);
                }
            });
        });
        const contentElements: Child[] = [
            h('div', 'e-assist-hover-card-domain', null, [siteInitial(sourceDomain(s)), sourceDomain(s), copyButton]),
            isSafeUrl(s.url) ? h('a', null, { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, [s.title]) : h('b', null, null, [s.title]),
            s.snippet ? h('p', null, null, [s.snippet]) : null
        ];
        setChildren(this.card.element, contentElements);
        this.card.open(anchor, { place: 'bottom', align: 'start', gap: 8, zIndex: 75, rtl: this.ctx.rtl() });
        anchor.setAttribute('aria-expanded', 'true');
    }

    /**
     * Hides the hover card after the grace period.
     *
     * @returns {void}
     */
    public hideCitation(): void {
        clearTimeout(this.hideTimer);
        this.hideTimer = window.setTimeout((): void => {
            if (this.card.anchor) {
                this.card.anchor.setAttribute('aria-expanded', 'false');
            }
            this.card.close();
        }, 200);
    }

    public destroy(): void {
        clearTimeout(this.hideTimer);
        clearTimeout(this.iconResetTimer);
        this.stat.destroy();
        this.card.destroy();
    }
}


/**
 * Full-window drop overlay (components.md §6.8).
 *
 * @param {Context} ctx - Context.
 * @param {number} maxFiles - Attachment count limit shown in the hint.
 * @param {string} maxSize - Formatted size limit shown in the hint.
 * @returns {HTMLElement} Overlay element (hidden), appended to the portal.
 */
export function dropOverlay(ctx: Context, maxFiles: number, maxSize: string): HTMLElement {
    const t: Context['t'] = ctx.t;
    const el: HTMLElement = h('div', 'e-assist-drop', { hidden: true }, [h('div', null, null, [icon('attach', 'lg'), t('composer.dropTitle'),
        h('small', null, null, [t('composer.dropLimits', { maxFiles: maxFiles, maxSize: maxSize })])])]);
    ctx.portal.appendChild(el);
    return el;
}


