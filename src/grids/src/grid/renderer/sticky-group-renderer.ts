import { EventHandler, closest, createElement, remove, setStyleAttribute } from '@syncfusion/ej2-base';
import { IGrid } from '../base/interface';
import { Column } from '../models/column';
import { Row } from '../models/row';
import { RowRenderer } from './row-renderer';
import { ServiceLocator } from '../services/service-locator';
import { DomVirtualContentRenderer } from './dom-virtual-content-renderer';
import * as literals from '../base/string-literals';

// eslint-disable-next-line valid-jsdoc, jsdoc/require-param
/**
 * Renders the sticky group caption overlay.
 * The active group chain is resolved from the row model (`parentUid`), not from caption row elements,
 * so it keeps working after the original caption row has been recycled or removed from the DOM.
 *
 * @hidden
 */
export class StickyGroupRenderer {
    private parent: IGrid;
    private locator: ServiceLocator;
    private toggle: (icon: Element) => void;
    private getVisibleRows: () => Row<Column>[];
    private overlay: HTMLElement;
    private items: { uid: string, element: HTMLElement, row: Row<Column> }[] = [];
    private signature: string = '';
    private scroller: HTMLElement;
    private rowCache: Map<string, Row<Column>> = new Map<string, Row<Column>>();
    private captionHeight: number = 0;
    private pendingUid: string = '';
    private scrollHandler: Function = (): void => {
        this.refresh();
    };
    private stopHandler: Function = (e: Event): void => {
        e.stopPropagation();
    };
    // Prevents the focus from moving into the aria-hidden overlay when the icon is pressed.
    private mouseDownHandler: Function = (e: Event): void => {
        e.stopPropagation();
        e.preventDefault();
    };
    private clickHandler: Function = (e: MouseEvent): void => {
        e.stopPropagation();
        e.preventDefault();
        const target: Element = e.target as Element;
        const row: Element = closest(target, 'tr.e-sticky-group');
        if (row && closest(target, '.e-recordplusexpand, .e-recordpluscollapse')) {
            this.toggleCaption(row.getAttribute('data-sticky-uid'));
        }
    };

    constructor(
        parent: IGrid, locator: ServiceLocator, toggle: (icon: Element) => void, getVisibleRows: () => Row<Column>[]) {
        this.parent = parent;
        this.locator = locator;
        this.toggle = toggle;
        this.getVisibleRows = getVisibleRows;
    }

    /**
     * Called when the rendered rows change. Row lookups are rebuilt lazily.
     *
     * @returns {void}
     */
    public contentChanged(): void {
        this.rowCache.clear();
        this.refresh();
        this.runPending();
    }

    /**
     * Recomputes the pinned group captions for the current scroll position.
     *
     * @returns {void}
     */
    public refresh(): void {
        const gObj: IGrid = this.parent;
        if (gObj.isDestroyed || !gObj.element) {
            return;
        }
        const content: HTMLElement = gObj.getContent() as HTMLElement;
        const scroller: HTMLElement = content && content.querySelector('.' + literals.content) as HTMLElement;
        if (!scroller || !gObj.getContentTable()) {
            return;
        }
        if (!gObj.groupSettings.enableSticky || !gObj.groupSettings.columns.length) {
            this.disable();
            return;
        }
        this.wire(scroller);
        const rows: HTMLElement[] = this.getRenderedRows();
        const viewTop: number = scroller.getBoundingClientRect().top + scroller.clientTop;
        const probe: { chain: Row<Column>[], index: number } = this.isLoading() ? null : this.resolveChain(rows, viewTop);
        if (!probe) {
            return;
        }
        this.render(probe.chain, content, scroller);
        this.position(probe, rows, viewTop, scroller);
    }

    /**
     * Removes the overlay and listeners.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.disable();
        this.rowCache.clear();
    }

    private disable(): void {
        if (this.scroller) {
            EventHandler.remove(this.scroller, 'scroll', this.scrollHandler);
            this.scroller = null;
        }
        if (this.overlay) {
            remove(this.overlay);
            this.overlay = null;
        }
        this.items = [];
        this.signature = '';
        this.pendingUid = '';
    }

    private wire(scroller: HTMLElement): void {
        if (this.scroller === scroller) {
            return;
        }
        if (this.scroller) {
            EventHandler.remove(this.scroller, 'scroll', this.scrollHandler);
        }
        EventHandler.add(scroller, 'scroll', this.scrollHandler, this);
        this.scroller = scroller;
    }

    private getRenderedRows(): HTMLElement[] {
        const tbody: Element = this.parent.getContentTable().querySelector(literals.tbody);
        const rows: HTMLElement[] = tbody ? [].slice.call(tbody.children) : [];
        return rows.filter((tr: HTMLElement) => tr.style.display !== 'none' && !tr.classList.contains('e-hide')
            && tr.hasAttribute('data-uid'));
    }

    private lookup(uid: string): Row<Column> {
        let row: Row<Column> = this.rowCache.get(uid);
        if (!row) {
            row = this.parent.getRowObjectFromUID(uid);
            if (row) {
                this.rowCache.set(uid, row);
            }
        }
        return row;
    }

    private ancestorsOf(row: Row<Column>): Row<Column>[] {
        const chain: Row<Column>[] = [];
        const max: number = this.parent.groupSettings.columns.length;
        let uid: string = row.parentUid;
        while (uid && chain.length < max) {
            const caption: Row<Column> = this.lookup(uid);
            if (!caption || !caption.isCaptionRow) {
                break;
            }
            chain.unshift(caption);
            uid = caption.parentUid;
        }
        return chain;
    }

    private indexAt(rows: HTMLElement[], line: number): number {
        let low: number = 0;
        let high: number = rows.length - 1;
        let found: number = -1;
        while (low <= high) {
            const mid: number = (low + high) >> 1;
            if (rows[parseInt(mid.toString(), 10)].getBoundingClientRect().bottom > line) {
                found = mid;
                high = mid - 1;
            } else {
                low = mid + 1;
            }
        }
        return found;
    }

    private estimateHeight(rows: HTMLElement[]): number {
        if (this.captionHeight) {
            return this.captionHeight;
        }
        const caption: HTMLElement = rows.filter((tr: HTMLElement) => tr.classList.contains(literals.groupCaptionRow))[0];
        return (caption && caption.offsetHeight) || this.parent.getRowHeight() || 1;
    }

    /**
     * A caption sticks once it has moved above the bottom edge of the captions already pinned,
     * so the chain is grown level by level and each step probes the row below the current stack.
     *
     * @param {HTMLElement[]} rows - rendered content rows
     * @param {number} viewTop - top of the scroll viewport
     * @returns {Object} the chain and the index of the row that produced it
     */
    private resolveChain(rows: HTMLElement[], viewTop: number): { chain: Row<Column>[], index: number } {
        if (!rows.length) {
            return null;
        }
        let chain: Row<Column>[] = [];
        let index: number = -1;
        const height: number = this.estimateHeight(rows);
        for (let depth: number = 0; depth <= this.parent.groupSettings.columns.length; depth++) {
            const line: number = viewTop + chain.length * height;
            const at: number = this.indexAt(rows, line);
            const element: HTMLElement = at > -1 ? rows[parseInt(at.toString(), 10)] : null;
            const row: Row<Column> = element ? this.lookup(element.getAttribute('data-uid')) : null;
            if (!row) {
                if (depth === 0) {
                    return null;
                }
                break;
            }
            const next: Row<Column>[] = this.ancestorsOf(row);
            // A caption that has started to leave the top is pinned right away, so it never jumps when the real row goes.
            if (row.isCaptionRow && row.isExpand && element.getBoundingClientRect().top < line - 0.5) {
                next.push(row);
            }
            const grows: boolean = next.length > chain.length &&
                chain.every((caption: Row<Column>, i: number) => next[parseInt(i.toString(), 10)].uid === caption.uid);
            if (depth === 0 || grows) {
                chain = next;
                index = at;
            }
            if (!chain.length || (depth > 0 && !grows)) {
                break;
            }
        }
        return { chain: chain, index: index };
    }

    private isLoading(): boolean {
        return !!this.parent.element.querySelector('.e-masked-table, .e-masked-row');
    }

    private createOverlay(content: HTMLElement): void {
        if (this.overlay && this.overlay.parentNode === content) {
            return;
        }
        if (this.overlay) {
            remove(this.overlay);
        }
        if (getComputedStyle(content).position === 'static') {
            content.style.position = 'relative';
        }
        this.overlay = createElement('div', { className: 'e-sticky-group-overlay', attrs: { 'aria-hidden': 'true' } });
        setStyleAttribute(this.overlay, { position: 'absolute', overflow: 'hidden', zIndex: '2', pointerEvents: 'none' });
        ['click', 'dblclick', 'touchend', 'mousedown'].forEach((type: string) => {
            EventHandler.add(this.overlay, type, type === 'click' ? this.clickHandler : type === 'mousedown' ? this.mouseDownHandler : this.stopHandler, this);
        });
        content.appendChild(this.overlay);
    }

    private render(chain: Row<Column>[], content: HTMLElement, scroller: HTMLElement): void {
        const table: HTMLElement = this.parent.getContentTable() as HTMLElement;
        const colgroup: Element = table.querySelector('colgroup');
        const signature: string = chain.map((row: Row<Column>) => row.uid + (row.isExpand ? '+' : '-')).join(',') + '|' +
            (colgroup ? colgroup.outerHTML : '') + '|' + table.offsetWidth;
        if (!chain.length) {
            if (this.overlay) {
                this.overlay.style.display = 'none';
                this.overlay.innerHTML = '';
            }
            this.items = [];
            this.signature = '';
            return;
        }
        this.createOverlay(content);
        setStyleAttribute(this.overlay, {
            display: '', top: (scroller.offsetTop + scroller.clientTop) + 'px',
            left: (scroller.offsetLeft + scroller.clientLeft) + 'px', width: scroller.clientWidth + 'px'
        });
        if (signature === this.signature) {
            return;
        }
        this.signature = signature;
        this.overlay.innerHTML = '';
        const renderer: RowRenderer<Column> = new RowRenderer<Column>(this.locator, null, this.parent);
        const columns: Column[] = this.parent.getColumns() as Column[];
        this.items = chain.map((row: Row<Column>, level: number) => {
            const tr: HTMLElement = renderer.render(row, columns) as HTMLElement;
            tr.removeAttribute('data-uid');
            tr.setAttribute('data-sticky-uid', row.uid);
            tr.classList.add('e-sticky-group');
            tr.style.display = '';
            this.removeFocusTargets(tr);
            const holder: HTMLElement = createElement('table', { className: table.className, attrs: { role: 'presentation' } });
            holder.style.cssText = table.style.cssText;
            holder.style.width = table.offsetWidth + 'px';
            if (colgroup) {
                holder.appendChild(colgroup.cloneNode(true));
            }
            holder.appendChild(createElement('tbody')).appendChild(tr);
            const element: HTMLElement = createElement('div', { className: 'e-sticky-group-item' });
            setStyleAttribute(element, {
                position: 'relative', pointerEvents: 'auto', zIndex: (chain.length - level).toString(),
                backgroundColor: this.getBackground(scroller)
            });
            element.appendChild(holder);
            this.overlay.appendChild(element);
            return { uid: row.uid, element: element, row: row };
        });
        this.captionHeight = this.items[0].element.offsetHeight || this.captionHeight;
    }

    private removeFocusTargets(tr: HTMLElement): void {
        const focusable: HTMLElement[] = [].slice.call(tr.querySelectorAll('[href], [tabindex]'));
        focusable.forEach((el: HTMLElement) => {
            el.removeAttribute('href');
            el.removeAttribute('tabindex');
        });
    }

    private getBackground(scroller: HTMLElement): string {
        const color: string = getComputedStyle(scroller).backgroundColor;
        return !color || color === 'transparent' || color === 'rgba(0, 0, 0, 0)' ? '#fff' : color;
    }

    /**
     * Pushes each pinned caption up as the next caption of the same or an outer level arrives.
     * The next caption is read from the rendered rows, which is sufficient because the end of a group
     * is only close to the top of the viewport when its neighbouring rows are rendered.
     *
     * @param {Object} probe - the resolved chain and the index of the row that produced it
     * @param {Row<Column>[]} probe.chain - the pinned captions, outermost first
     * @param {number} probe.index - index of the first row below the pinned captions
     * @param {HTMLElement[]} rows - rendered content rows
     * @param {number} viewTop - top of the scroll viewport
     * @param {HTMLElement} scroller - scroll container
     * @returns {void}
     */
    private position(probe: { chain: Row<Column>[], index: number }, rows: HTMLElement[], viewTop: number, scroller: HTMLElement): void {
        const chain: Row<Column>[] = probe.chain;
        if (!chain.length) {
            return;
        }
        const bounds: number[] = chain.map(() => Infinity);
        const visible: number = Math.ceil(scroller.clientHeight / Math.max(this.captionHeight, 1)) + 2;
        const end: number = Math.min(rows.length, Math.max(probe.index, 0) + visible);
        let open: number = chain.length;
        for (let i: number = Math.max(probe.index, 0); i < end && open; i++) {
            const tr: HTMLElement = rows[parseInt(i.toString(), 10)];
            const caption: Row<Column> = tr.classList.contains(literals.groupCaptionRow) ?
                this.lookup(tr.getAttribute('data-uid')) : null;
            if (!caption) {
                continue;
            }
            const top: number = tr.getBoundingClientRect().top - viewTop;
            chain.forEach((row: Row<Column>, k: number) => {
                if (bounds[parseInt(k.toString(), 10)] === Infinity && caption.indent <= row.indent && caption.uid !== row.uid) {
                    bounds[parseInt(k.toString(), 10)] = top;
                    open--;
                }
            });
        }
        const total: number = this.items.reduce((sum: number, item: { element: HTMLElement }) => sum + item.element.offsetHeight, 0);
        this.items.forEach((item: { element: HTMLElement }, k: number) => {
            const bound: number = bounds[parseInt(k.toString(), 10)];
            // Levels ended by the same caption leave together; a nearer inner boundary only moves the inner levels.
            const push: number = bound === Infinity ? 0 : Math.min(0, bound - total);
            item.element.style.transform = push ? 'translateY(' + push + 'px)' : '';
            (item.element.firstElementChild as HTMLElement).style.transform =
                'translateX(' + (-scroller.scrollLeft) + 'px)';
        });
        this.overlay.style.height = total + 'px';
    }

    private findRowElement(uid: string): HTMLElement {
        const tbody: Element = this.parent.getContentTable().querySelector(literals.tbody);
        const rows: HTMLElement[] = tbody ? [].slice.call(tbody.children) : [];
        return rows.filter((tr: HTMLElement) => tr.getAttribute('data-uid') === uid)[0];
    }

    private toggleCaption(uid: string): void {
        const real: HTMLElement = this.findRowElement(uid);
        if (real) {
            this.toggleRow(real, uid);
        } else if (this.parent.isRowDomVirtualization()) {
            const row: Row<Column> = this.lookup(uid);
            const index: number = row ? this.getVisibleRows().indexOf(row) : -1;
            if (index > -1) {
                this.pendingUid = uid;
                this.scroller.scrollTop = (this.parent.contentModule as DomVirtualContentRenderer).getRowTopOffset(index)
                    - this.getItemOffset(uid);
            }
        } else {
            this.toggleFromOverlay(uid);
        }
    }

    /**
     * The original caption row is not rendered (block virtualization), so the pinned caption is toggled directly.
     * The group module reads the caption from the row model through the uid of the row that holds the icon.
     *
     * @param {string} uid - uid of the caption row
     * @returns {void}
     */
    private toggleFromOverlay(uid: string): void {
        const item: { uid: string, element: HTMLElement } = this.items.filter((entry: { uid: string }) => entry.uid === uid)[0];
        const tr: HTMLElement = item && item.element.querySelector('tr') as HTMLElement;
        const icon: Element = tr && tr.querySelector('.e-recordplusexpand, .e-recordpluscollapse');
        if (!icon) {
            return;
        }
        tr.setAttribute('data-uid', uid);
        try {
            this.toggle(icon);
        } finally {
            tr.removeAttribute('data-uid');
        }
    }

    private getItemOffset(uid: string): number {
        let offset: number = 0;
        for (const item of this.items) {
            if (item.uid === uid) {
                break;
            }
            offset += item.element.offsetHeight;
        }
        return offset;
    }

    private toggleRow(real: HTMLElement, uid: string): void {
        const viewTop: number = this.scroller.getBoundingClientRect().top + this.scroller.clientTop;
        this.scroller.scrollTop += real.getBoundingClientRect().top - viewTop - this.getItemOffset(uid);
        const icon: Element = real.querySelector('.e-recordplusexpand, .e-recordpluscollapse');
        if (icon) {
            this.toggle(icon);
        }
    }

    private runPending(): void {
        const uid: string = this.pendingUid;
        this.pendingUid = '';
        const real: HTMLElement = uid && this.findRowElement(uid);
        if (real) {
            this.toggleRow(real, uid);
        }
    }
}
