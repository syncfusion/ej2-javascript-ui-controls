/**
 * table-freeze-plugin.ts — Freezes table Header Rows at the top of the
 * scrollable container with push-off behaviour.
 *
 * Header rows are identified using `tableRow.isHeader`. Their cells are
 * animated using the Web Animations API, allowing subsequent header rows
 * and the table's bottom edge to push them out of view.
 *
 * Animations are updated when table geometry changes. Browsers supporting
 * `ScrollTimeline` handle scroll updates natively; other browsers use a
 * requestAnimationFrame-based fallback.
 *
 * Internal to the table extension; ProseMirror types remain behind pm-guard.
 */
import {
    PMPlugin,
    PMPluginKey,
    PMEditorView,
    PMEditorState,
    PMTransaction,
    PMNode,
    PMDecoration,
    PMDecorationSet
} from '../../../pm/pm-guard';
import { FROZEN_ROW_CLASS } from '../table-constants';
import { effectiveFreezeRowMode, FreezeRowMode } from '../commands/set-freeze-row-mode';

/** @hidden */
export const TABLE_FREEZE_PLUGIN_KEY: PMPluginKey = new PMPluginKey('tableFreeze');

/** A table that owns Header Rows. */
interface HeaderTable {
    /** Document position of the table node. */
    pos: number;
    /** Identity of the logical table; it survives document edits that move the table. */
    id: number;
    /** Indexes of the Header Rows within the table, in document order. */
    headerIndexes: number[];
}

/** Plugin state: the tables with Header Rows and the decorations marking those rows. */
interface FreezeState {
    tables: HeaderTable[];
    decorations: PMDecorationSet;
}

/**
 * One scroll-driven shift: the cells of `row` move down by `distance` while the
 * scroll offset goes from `start` to `start + distance`, and hold either side of it.
 */
interface ShiftSegment {
    row: HTMLTableRowElement;
    /** Index of the row in `table.rows`. */
    index: number;
    start: number;
    distance: number;
}

/** An element (header cell or overlay) with the animation that drives it. */
interface FrozenCell {
    cell: HTMLElement;
    animation: Animation;
    scroller: HTMLElement | null;
    start: number;
    distance: number;
}

/** The scroll-driven shift of one Header Row, shared by its cells and the overlays that follow it. */
interface RowShift {
    scroller: HTMLElement | null;
    start: number;
    distance: number;
}

/** Starts the animation that applies a shift to an element. */
type ShiftAnimator = (element: HTMLElement, scroller: HTMLElement | null, shift: RowShift) => FrozenCell;

/**
 * The shifts of one table's Header Rows, and the overlay elements (row-number
 * labels, the row gripper) that must move with them. An overlay gets an animation
 * with the very same timeline, start and distance as the header cell, so both are
 * advanced by the browser in the same step instead of the overlay being repositioned
 * from JavaScript a frame after the scroll.
 */
class FreezeRegistry {
    private shifts: Map<number, RowShift> = new Map();
    private readonly followers: Map<HTMLElement, { row: number; frozen: FrozenCell | null }> = new Map();
    private readonly animate: ShiftAnimator;

    constructor(animate: ShiftAnimator) {
        this.animate = animate;
    }

    setShifts(shifts: Map<number, RowShift>): void {
        this.shifts = shifts;
        this.followers.forEach((follower: { row: number; frozen: FrozenCell | null }, element: HTMLElement): void => {
            if (element.isConnected) {
                this.apply(element, follower);
            } else {
                this.unfollow(element);
            }
        });
    }

    hasShifts(): boolean {
        return this.shifts.size > 0;
    }

    hasShift(row: number): boolean {
        return this.shifts.has(row);
    }

    shiftRows(): number[] {
        return Array.from(this.shifts.keys());
    }

    follow(element: HTMLElement, row: number): boolean {
        let follower: { row: number; frozen: FrozenCell | null } | undefined = this.followers.get(element);
        if (!follower) {
            follower = { row, frozen: null };
            this.followers.set(element, follower);
        }
        follower.row = row;
        this.apply(element, follower);
        return this.shifts.has(row);
    }

    unfollow(element: HTMLElement): void {
        const follower: { row: number; frozen: FrozenCell | null } | undefined = this.followers.get(element);
        if (follower && follower.frozen) {
            follower.frozen.animation.cancel();
        }
        this.followers.delete(element);
    }

    cells(): FrozenCell[] {
        const cells: FrozenCell[] = [];
        this.followers.forEach((follower: { row: number; frozen: FrozenCell | null }): void => {
            if (follower.frozen) {
                cells.push(follower.frozen);
            }
        });
        return cells;
    }

    clear(): void {
        this.followers.forEach((follower: { row: number; frozen: FrozenCell | null }): void => {
            if (follower.frozen) {
                follower.frozen.animation.cancel();
            }
        });
        this.followers.clear();
        this.shifts.clear();
    }

    /**
     * Gives the element the animation of its row. A replacement is started before the
     * old animation is cancelled, so the element never falls back to its layout position.
     *
     * @param {HTMLElement} element - The following element.
     * @param {Object} follower - Its registration.
     * @returns {void}
     */
    private apply(element: HTMLElement, follower: { row: number; frozen: FrozenCell | null }): void {
        const shift: RowShift | undefined = this.shifts.get(follower.row);
        const old: FrozenCell | null = follower.frozen;
        if (!shift) {
            if (old) {
                old.animation.cancel();
                follower.frozen = null;
            }
            return;
        }
        if (old && old.scroller === shift.scroller &&
            Math.abs(old.start - shift.start) < GEOMETRY_TOLERANCE &&
            Math.abs(old.distance - shift.distance) < GEOMETRY_TOLERANCE) {
            return;
        }
        const fresh: FrozenCell = this.animate(element, shift.scroller, shift);
        follower.frozen = fresh;
        if (old) {
            // Like the header cells (see reconcile), the replaced animation goes at once, so the label and its
            // header never leave the old position in different frames.
            old.animation.cancel();
        }
    }
}

/** One tracked table. */
interface TrackedTable {
    /** Identity of the logical table this entry follows. */
    id: number;
    table: HTMLTableElement;
    cells: FrozenCell[];
    registry: FreezeRegistry;
}

/** The registry of every table that currently has a freeze view. */
const registries: WeakMap<HTMLTableElement, FreezeRegistry> = new WeakMap();
/** Which registry an overlay element currently follows. */
const followerRegistries: WeakMap<HTMLElement, FreezeRegistry> = new WeakMap();

/**
 * Makes an overlay element move exactly like the Header Row `rowIndex` of `table`.
 * The element must be positioned at the row's layout position (the `<tr>`'s own
 * rectangle, which a frozen row keeps); the shift is added by the animation.
 * Does nothing when the table has no frozen rows.
 *
 * @param {HTMLElement} element - Overlay element, for example a row-number label.
 * @param {HTMLTableElement} table - Table the row belongs to.
 * @param {number} rowIndex - Index of the row in `table.rows`.
 * @returns {boolean} True when the row currently moves, so the element's own visibility clipping must not use its layout position.
 * @hidden
 */
export function followFrozenRow(element: HTMLElement, table: HTMLTableElement, rowIndex: number): boolean {
    const registry: FreezeRegistry | undefined = registries.get(table);
    const previous: FreezeRegistry | undefined = followerRegistries.get(element);
    if (previous && previous !== registry) {
        previous.unfollow(element);
        followerRegistries.delete(element);
    }
    if (!registry) {
        return false;
    }
    followerRegistries.set(element, registry);
    return registry.follow(element, rowIndex);
}

/**
 * Stops an overlay element following a Header Row.
 *
 * @param {HTMLElement} element - Overlay element.
 * @returns {void}
 * @hidden
 */
export function unfollowFrozenRow(element: HTMLElement): void {
    const registry: FreezeRegistry | undefined = followerRegistries.get(element);
    if (registry) {
        registry.unfollow(element);
        followerRegistries.delete(element);
    }
}

/**
 * Whether any Header Row of the table currently moves with the scroll.
 *
 * @param {HTMLTableElement} table - Table to ask about.
 * @returns {boolean} True when the table has a frozen Header Row.
 * @hidden
 */
export function tableHasFrozenRows(table: HTMLTableElement): boolean {
    const registry: FreezeRegistry | undefined = registries.get(table);
    return !!registry && registry.hasShifts();
}

/**
 * Whether the row currently moves with the scroll (a Header Row with room to travel).
 *
 * @param {HTMLTableElement} table - Table the row belongs to.
 * @param {number} rowIndex - Index of the row in `table.rows`.
 * @returns {boolean} True when the row has a shift.
 * @hidden
 */
export function hasFrozenShift(table: HTMLTableElement, rowIndex: number): boolean {
    const registry: FreezeRegistry | undefined = registries.get(table);
    return !!registry && registry.hasShift(rowIndex);
}

/** Rows within this many pixels of each other count as aligned (collapsed borders shift edges by half a pixel). */
const COVER_TOLERANCE: number = 0.5;

/**
 * Where the browser paints a frozen Header Row: the `<tr>` keeps its layout rectangle, so the
 * rectangle is moved by the offset the row's cells are currently displaced by.
 *
 * @param {HTMLTableElement} table - Table the row belongs to.
 * @param {number} rowIndex - Index of the row in `table.rows`.
 * @returns {Object | null} Painted top and bottom in viewport coordinates, or null when the row does not move.
 * @hidden
 */
export function frozenRowRect(table: HTMLTableElement, rowIndex: number): { top: number; bottom: number } | null {
    if (!hasFrozenShift(table, rowIndex)) {
        return null;
    }
    const row: HTMLTableRowElement | undefined = table.rows[rowIndex as number];
    const cell: HTMLTableCellElement | undefined = row ? row.cells[0] : undefined;
    if (!row || !cell) {
        return null;
    }
    const rowRect: DOMRect = row.getBoundingClientRect();
    const offset: number = cell.getBoundingClientRect().top - rowRect.top;
    return { top: rowRect.top + offset, bottom: rowRect.bottom + offset };
}

/**
 * Whether a data row lies entirely behind a Header Row that has been displaced over it, so the
 * row, and anything that points at it (its number, its gripper), is not visible. A row that is
 * only partly covered is still visible and is not reported.
 *
 * @param {HTMLTableElement} table - Table the row belongs to.
 * @param {number} rowIndex - Index of the row in `table.rows`.
 * @returns {boolean} True when a displaced Header Row hides the whole row.
 * @hidden
 */
export function isRowCoveredByFrozenHeader(table: HTMLTableElement, rowIndex: number): boolean {
    const registry: FreezeRegistry | undefined = registries.get(table);
    const row: HTMLTableRowElement | undefined = table.rows[rowIndex as number];
    if (!registry || !row) {
        return false;
    }
    const rect: DOMRect = row.getBoundingClientRect();
    for (const headerIndex of registry.shiftRows()) {
        const header: HTMLTableRowElement | undefined = table.rows[headerIndex as number];
        const painted: { top: number; bottom: number } | null = headerIndex < rowIndex ? frozenRowRect(table, headerIndex) : null;
        if (!header || !painted || painted.top - header.getBoundingClientRect().top < COVER_TOLERANCE) {
            continue;
        }
        if (rect.top >= painted.top - COVER_TOLERANCE && rect.bottom <= painted.bottom + COVER_TOLERANCE) {
            return true;
        }
    }
    return false;
}

/** The scroll timeline of the Web Animations spec; absent from older browsers and from the TS DOM typings. */
type ScrollTimelineConstructor = new (options: { source: Element | null }) => AnimationTimeline;

const SCROLLABLE_OVERFLOW: RegExp = /auto|scroll|overlay/;

/** Geometry within this many pixels is treated as unchanged. */
const GEOMETRY_TOLERANCE: number = 0.01;

/**
 * Finds the nearest ancestor that scrolls vertically, `null` for the viewport.
 *
 * @param {HTMLElement} start - Element to start from.
 * @returns {HTMLElement | null} The scroll container.
 */
function findScroller(start: HTMLElement | null): HTMLElement | null {
    let current: HTMLElement | null = start;
    while (current && current !== current.ownerDocument.body && current !== current.ownerDocument.documentElement) {
        // The table wrapper only scrolls horizontally; its computed overflow-y is `auto` as a side effect.
        if (!current.classList.contains('tableWrapper') && SCROLLABLE_OVERFLOW.test(getComputedStyle(current).overflowY)) {
            return current;
        }
        current = current.parentElement;
    }
    return null;
}

/** Source of table identities. */
let nextTableId: number = 1;

/**
 * Collects the tables that own Header Rows and the decorations marking those rows.
 *
 * @param {PMNode} doc - The document.
 * @param {FreezeRowMode} defaultMode - Mode of tables without their own `freezeRowMode`.
 * @param {Map} knownIds - Identities of the tables that survived the edit, by their new position.
 * @returns {FreezeState} The freeze state for the document.
 */
function collect(doc: PMNode, defaultMode: FreezeRowMode, knownIds: Map<number, number> = new Map()): FreezeState {
    const tables: HeaderTable[] = [];
    const decorations: PMDecoration[] = [];
    doc.descendants((node: PMNode, pos: number): boolean => {
        if (node.type.name !== 'table') {
            return true;
        }
        if (effectiveFreezeRowMode(node, defaultMode) !== 'pushOff') {
            // Not frozen: nothing to track or decorate, and nested tables are still visited.
            return true;
        }
        const headerIndexes: number[] = [];
        let rowPos: number = pos + 1;
        node.forEach((row: PMNode, _offset: number, index: number): void => {
            if (row.attrs['isHeader'] === true) {
                headerIndexes.push(index);
                decorations.push(PMDecoration.node(rowPos, rowPos + row.nodeSize, { class: FROZEN_ROW_CLASS }));
            }
            rowPos += row.nodeSize;
        });
        if (headerIndexes.length > 0) {
            const known: number | undefined = knownIds.get(pos);
            tables.push({ pos, id: known === undefined ? nextTableId++ : known, headerIndexes });
        }
        return true;
    });
    return { tables, decorations: PMDecorationSet.create(doc, decorations) };
}

/**
 * Creates the header freeze plugin.
 *
 * @param {FreezeRowMode} defaultMode - Mode of tables that have no `freezeRowMode` attribute of their own.
 * @returns {PMPlugin} The configured ProseMirror plugin.
 * @hidden
 */
export function createTableFreezePlugin(defaultMode: FreezeRowMode = 'pushOff'): PMPlugin {
    return new PMPlugin({
        key: TABLE_FREEZE_PLUGIN_KEY,
        state: {
            init(_: unknown, state: PMEditorState): FreezeState {
                return collect(state.doc, defaultMode);
            },
            apply(tr: PMTransaction, current: FreezeState, _oldState: PMEditorState, newState: PMEditorState): FreezeState {
                if (!tr.docChanged) {
                    return current;
                }
                // A table keeps its identity when the edit maps its position to a surviving table, so an
                // insertion, deletion or reorder of other tables never hands its registry to a stranger.
                const knownIds: Map<number, number> = new Map();
                current.tables.forEach((table: HeaderTable): void => {
                    const mapped: { pos: number; deletedAfter: boolean } = tr.mapping.mapResult(table.pos, 1);
                    if (!mapped.deletedAfter) {
                        knownIds.set(mapped.pos, table.id);
                    }
                });
                return collect(newState.doc, defaultMode, knownIds);
            }
        },
        props: {
            decorations(state: PMEditorState): PMDecorationSet {
                return (TABLE_FREEZE_PLUGIN_KEY.getState(state) as FreezeState).decorations;
            }
        },
        view(view: PMEditorView): { update: (v: PMEditorView, prev: PMEditorState) => void; destroy: () => void } {
            return new TableFreezeView(view);
        }
    });
}

/**
 * Plugin view: keeps one scroll-linked animation per Header Row cell.
 */
class TableFreezeView {
    private tracked: TrackedTable[] = [];
    private timelines: Map<Element, AnimationTimeline> = new Map();
    private frame: number = 0;
    private observer: ResizeObserver | null = null;
    private readonly onResize: () => void;
    private readonly onScroll: (event: Event) => void;
    private readonly scrollTimeline: ScrollTimelineConstructor | undefined;

    private view: PMEditorView;

    constructor(view: PMEditorView) {
        this.view = view;
        const doc: Document = view.dom.ownerDocument;
        const win: Window | null = doc.defaultView;
        this.scrollTimeline = win ? (win as unknown as { ScrollTimeline?: ScrollTimelineConstructor }).ScrollTimeline : undefined;
        this.onResize = (): void => this.sync();
        this.onScroll = (event: Event): void => {
            const target: EventTarget | null = event.target;
            if (target instanceof Node && target !== this.view.dom.ownerDocument && !target.contains(this.view.dom)) {
                return;
            }
            this.scheduleSeek();
        };
        if (typeof ResizeObserver !== 'undefined') {
            this.observer = new ResizeObserver((): void => this.onResize());
            // Content above a table (an image that finishes loading) moves it without resizing it.
            this.observer.observe(view.dom);
        }
        if (win) {
            win.addEventListener('resize', this.onResize);
        }
        if (!this.scrollTimeline) {
            // Scroll events do not bubble; capturing on the document sees every scroll container.
            doc.addEventListener('scroll', this.onScroll, { capture: true, passive: true });
        }
        this.sync();
    }

    update(view: PMEditorView, prevState: PMEditorState): void {
        this.view = view;
        // ProseMirror also redraws a table without a document change (an overlay tagging the
        // element, a decoration), which leaves the animations on detached cells.
        if (prevState.doc !== view.state.doc || this.tracked.some((entry: TrackedTable): boolean => !entry.table.isConnected)) {
            this.sync();
        }
    }

    destroy(): void {
        const doc: Document = this.view.dom.ownerDocument;
        doc.removeEventListener('scroll', this.onScroll, true);
        if (doc.defaultView) {
            doc.defaultView.removeEventListener('resize', this.onResize);
        }
        if (this.observer) {
            this.observer.disconnect();
        }
        if (this.frame) {
            cancelAnimationFrame(this.frame);
        }
        this.tracked.forEach((entry: TrackedTable): void => this.release(entry));
        this.tracked = [];
        this.timelines.clear();
    }

    /**
     * Brings the animations in line with the current document and layout.
     *
     * @returns {void}
     */
    private sync(): void {
        if (!this.view.dom.isConnected) {
            return;
        }
        const previous: Map<HTMLTableElement, TrackedTable> = new Map();
        this.tracked.forEach((entry: TrackedTable): void => { previous.set(entry.table, entry); });
        const next: TrackedTable[] = [];
        for (const info of (TABLE_FREEZE_PLUGIN_KEY.getState(this.view.state) as FreezeState).tables) {
            const table: HTMLTableElement | null = this.resolve(info.pos);
            if (!table) {
                continue;
            }
            let entry: TrackedTable | undefined = previous.get(table);
            if (entry) {
                previous.delete(table);
                entry.id = info.id;
            } else {
                // ProseMirror may replace a table's element (no table node view, content reload). The overlays
                // that follow its header rows (row-number labels, the row gripper) outlive that, so the new
                // element inherits the registry of the table that held the same place in the document.
                const registry: FreezeRegistry = this.inheritRegistry(previous, info.id) || new FreezeRegistry(
                    (element: HTMLElement, scroller: HTMLElement | null, shift: RowShift): FrozenCell =>
                        this.animate(element, scroller, shift)
                );
                registries.set(table, registry);
                entry = { id: info.id, table, cells: [], registry };
                if (this.observer) {
                    this.observer.observe(table);
                }
            }
            this.reconcile(entry, info.headerIndexes);
            next.push(entry);
        }
        previous.forEach((entry: TrackedTable): void => this.release(entry));
        this.tracked = next;
    }

    /**
     * Takes over the registry of the replaced table that is the same logical table as the new one,
     * so its followers keep their animations.
     *
     * @param {Map} previous - Entries whose element was not found again, by element.
     * @param {number} id - Identity of the new table.
     * @returns {FreezeRegistry | null} The registry to reuse, or null.
     */
    private inheritRegistry(previous: Map<HTMLTableElement, TrackedTable>, id: number): FreezeRegistry | null {
        let old: TrackedTable | undefined;
        previous.forEach((entry: TrackedTable): void => {
            if (old === undefined && entry.id === id) {
                old = entry;
            }
        });
        if (old === undefined) {
            return null;
        }
        const matched: TrackedTable = old;
        const registry: FreezeRegistry = matched.registry;
        matched.registry = new FreezeRegistry((): FrozenCell => { throw new Error('released'); });
        return registry;
    }

    /**
     * Resolves the live `<table>` of a document position. ProseMirror may replace the
     * element (content reload, node view re-creation), so it is looked up on every sync.
     *
     * @param {number} pos - Document position of the table node.
     * @returns {HTMLTableElement | null} The rendered table, or null when it is not rendered.
     */
    private resolve(pos: number): HTMLTableElement | null {
        const dom: Node | null = this.view.nodeDOM(pos);
        return dom instanceof HTMLElement
            ? (dom.tagName === 'TABLE' ? dom as HTMLTableElement : dom.querySelector('table'))
            : null;
    }

    /**
     * Measures a table and replaces only the animations whose cell, scroll container,
     * start or distance changed. The scroll container is looked up again every time:
     * its overflow or height can be applied after the table first renders.
     *
     * @param {TrackedTable} entry - Tracked table.
     * @param {number[]} headerIndexes - Indexes of its Header Rows.
     * @returns {void}
     */
    private reconcile(entry: TrackedTable, headerIndexes: number[]): void {
        const scroller: HTMLElement | null = findScroller(entry.table.parentElement);
        if (scroller && this.observer) {
            this.observer.observe(scroller);
        }
        const existing: Map<HTMLElement, FrozenCell> = new Map();
        entry.cells.forEach((frozen: FrozenCell): void => { existing.set(frozen.cell, frozen); });
        const kept: FrozenCell[] = [];
        const shifts: Map<number, RowShift> = new Map();
        for (const segment of this.measure(entry.table, scroller, headerIndexes)) {
            shifts.set(segment.index, { scroller, start: segment.start, distance: segment.distance });
            for (let i: number = 0; i < segment.row.cells.length; i++) {
                const cell: HTMLTableCellElement = segment.row.cells[i as number];
                const old: FrozenCell | undefined = existing.get(cell);
                if (old && old.scroller === scroller &&
                    Math.abs(old.start - segment.start) < GEOMETRY_TOLERANCE &&
                    Math.abs(old.distance - segment.distance) < GEOMETRY_TOLERANCE) {
                    kept.push(old);
                    existing.delete(cell);
                } else {
                    kept.push(this.animate(cell, scroller, segment));
                }
            }
        }
        existing.forEach((frozen: FrozenCell): void => frozen.animation.cancel());
        entry.cells = kept;
        entry.registry.setShifts(shifts);
    }

    /**
     * Measures the scroll offsets at which each Header Row freezes and is pushed out.
     * Rects are read once per row, so every value comes from the same layout pass.
     *
     * @param {HTMLTableElement} table - Rendered table.
     * @param {HTMLElement | null} scroller - Its scroll container, null for the viewport.
     * @param {number[]} headerIndexes - Indexes of its Header Rows.
     * @returns {ShiftSegment[]} The shifts, skipping rows that the next Header Row follows directly.
     */
    private measure(table: HTMLTableElement, scroller: HTMLElement | null, headerIndexes: number[]): ShiftSegment[] {
        const rows: HTMLCollectionOf<HTMLTableRowElement> = table.rows;
        const bottom: number = table.getBoundingClientRect().bottom;
        const boundary: number = scroller ? scroller.getBoundingClientRect().top + scroller.clientTop : 0;
        const offset: number = this.scrollOffset(scroller);
        const segments: ShiftSegment[] = [];
        headerIndexes.forEach((rowIndex: number, i: number): void => {
            const row: HTMLTableRowElement | undefined = rows[rowIndex as number];
            if (!row) {
                return;
            }
            const rect: DOMRect = row.getBoundingClientRect();
            const next: HTMLTableRowElement | undefined = rows[headerIndexes[i + 1] as number];
            // The next Header Row, or else the bottom edge of the table, pushes this one out.
            const limit: number = next ? next.getBoundingClientRect().top : bottom;
            const distance: number = limit - rect.top - rect.height;
            if (distance > GEOMETRY_TOLERANCE) {
                segments.push({ row, index: rowIndex, start: rect.top - boundary + offset, distance });
            }
        });
        return segments;
    }

    /**
     * Starts the scroll-linked animation of one header cell.
     *
     * @param {HTMLElement} cell - Header cell, or an overlay that follows its row.
     * @param {HTMLElement | null} scroller - Scroll container, null for the viewport.
     * @param {Object} segment - Start and distance of the shift to apply.
     * @returns {FrozenCell} The cell with its animation.
     */
    private animate(cell: HTMLElement, scroller: HTMLElement | null, segment: { start: number; distance: number }): FrozenCell {
        const keyframes: Keyframe[] = [{ transform: 'translateY(0px)' }, { transform: 'translateY(' + segment.distance + 'px)' }];
        let animation: Animation;
        if (this.scrollTimeline) {
            animation = cell.animate(keyframes, {
                timeline: this.timelineFor(scroller),
                rangeStart: segment.start + 'px',
                rangeEnd: (segment.start + segment.distance) + 'px',
                fill: 'both',
                easing: 'linear'
            } as KeyframeAnimationOptions);
        } else {
            // One millisecond per pixel, so the current time is the distance shifted.
            animation = cell.animate(keyframes, { duration: segment.distance, fill: 'both', easing: 'linear' });
            animation.pause();
            animation.currentTime = this.progress(scroller, segment.start, segment.distance);
        }
        return { cell, animation, scroller, start: segment.start, distance: segment.distance };
    }

    private timelineFor(scroller: HTMLElement | null): AnimationTimeline {
        const source: Element = scroller || (this.view.dom.ownerDocument.scrollingElement as Element);
        let timeline: AnimationTimeline | undefined = this.timelines.get(source);
        if (!timeline) {
            timeline = new (this.scrollTimeline as ScrollTimelineConstructor)({ source });
            this.timelines.set(source, timeline);
        }
        return timeline;
    }

    private scrollOffset(scroller: HTMLElement | null): number {
        return scroller ? scroller.scrollTop : this.view.dom.ownerDocument.defaultView?.pageYOffset || 0;
    }

    private progress(scroller: HTMLElement | null, start: number, distance: number): number {
        return Math.min(Math.max(this.scrollOffset(scroller) - start, 0), distance);
    }

    /**
     * Fallback without `ScrollTimeline`: seeks the paused animations once per frame.
     *
     * @returns {void}
     */
    private scheduleSeek(): void {
        if (this.frame) {
            return;
        }
        this.frame = requestAnimationFrame((): void => {
            this.frame = 0;
            this.tracked.forEach((entry: TrackedTable): void => {
                entry.cells.concat(entry.registry.cells()).forEach((frozen: FrozenCell): void => {
                    frozen.animation.currentTime = this.progress(frozen.scroller, frozen.start, frozen.distance);
                });
            });
        });
    }

    private release(entry: TrackedTable): void {
        entry.cells.forEach((frozen: FrozenCell): void => frozen.animation.cancel());
        entry.cells = [];
        entry.registry.clear();
        registries.delete(entry.table);
        if (this.observer) {
            this.observer.unobserve(entry.table);
        }
    }
}
