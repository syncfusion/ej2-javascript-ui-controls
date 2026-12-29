/**
 * Track Changes module.
 *
 * Connects the Headless Track Changes extension to the Rich Text Editor. It
 * receives the Headless events, keeps the view model current, raises the
 * `trackChangesSettings` events, renders the Changes panel in the shared
 * sidebar and sends every change through `EditorController.process`, so each
 * change raises `beforeCommandExecute` and `commandExecuted`. It stores no change state:
 * the Headless Editor owns tracking, ids, positions and resolution.
 */

import { L10n, createElement, detach, formatUnit, isNullOrUndefined } from '@syncfusion/ej2-base';
import { Switch } from '@syncfusion/ej2-buttons';
import {
    ChangeOperation, CollaborationAwareness, TrackChangesStorage, TrackingChangeRecordedPayload, TrackingConflictPayload,
    TrackingResolutionResult
} from '@syncfusion/ej2-headless-editor';
import * as events from '../../common/constant';
import { SidebarPanel, SidebarPanelElements } from '../../common/interface';
import { EditorCommandName } from '../../controller/interface';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { TrackChangesSettingsModel } from '../../richtexteditor-ui/model/track-changes-settings-model';
import {
    TrackChangeAction, TrackChangeRecordedEventArgs, TrackChangeResolvedEventArgs, TrackChangeResolvingEventArgs,
    TrackChangesResolveHandler, TrackedChangeView, TrackedChangesFilter
} from './interface';
import { AuthorResolver } from './view-model/author-resolver';
import { TrackChangesViewModel, TrackChangesViewModelHost } from './view-model/track-changes-view-model';
import { TrackChangesPanel, TrackChangesPanelHost } from './ui/track-changes-panel';
import { ChangeCardState } from './ui/change-card';
import { TrackChangesStyles } from './ui/tc-styles';
import * as cls from './classes';

/**
 * Id of the Changes panel in the editor sidebar.
 *
 * @hidden
 */
export const TRACK_CHANGES_PANEL_ID: string = 'trackChanges';

/** Time after which a resolution that got no answer stops showing as pending. */
const PENDING_TIMEOUT: number = 3000;

/**
 * Checks whether a headless operation has a position. It has one when it has a numeric range,
 * or a numeric node position for an attribute change.
 *
 * @param {ChangeOperation} op - Headless operation.
 * @returns {boolean} `true` when the operation can be matched against a selection.
 */
function hasPosition(op: TrackedChangeView['operation']): boolean {
    const range: { from?: unknown; to?: unknown } | undefined = (op as { range?: { from?: unknown; to?: unknown } }).range;
    if (range && typeof range.from === 'number' && typeof range.to === 'number') {
        return true;
    }
    return op.type === 'attribute' && typeof (op as { nodePos?: unknown }).nodePos === 'number';
}

/** Headless editor members used by the module. */
interface HeadlessEditorLike {
    storage: { trackChanges?: TrackChangesStorage };
    integration: {
        getState(): { doc: { nodeAt(pos: number): { type: { name: string } } | null }; selection: { head: number } };
        getView(): { domAtPos(pos: number): { node: Node }; focus(): void } | null;
    };
    commands: { setSelection(payload: { from: number; to: number }): boolean };
    getSelection(): { from: number; to: number; empty: boolean };
    on(event: string, fn: (...args: unknown[]) => void): void;
    off(event: string, fn: (...args: unknown[]) => void): void;
    isDestroyed?: boolean;
}

/** Toolbar renderer members used to find the `TrackChanges` item. */
interface ToolbarRendererLike {
    getItemElement(id: string): HTMLElement | null;
}

/** Toolbar module members used to reach the renderer. */
interface ToolbarLike {
    mainToolbar?: { getRenderer(): ToolbarRendererLike | null };
}

/** Collaboration settings members used for presence. */
interface PresenceSettings {
    awareness?: CollaborationAwareness;
}

/** Model change payload. */
interface ModelChange {
    newProp?: {
        readOnly?: boolean; enabled?: boolean; locale?: string; enableRtl?: boolean;
        trackChangesSettings?: TrackChangesSettingsModel; mentionSettings?: Object; collaborationSettings?: Object;
    };
}

/**
 * Track Changes module. Created by `trackChangesExtension` once `EditorCore`
 * exists and assigned to `editor.trackChangesModule`.
 *
 * @hidden
 */
export class TrackChangesModule {
    public parent: RichTextEditorUI;
    /** Pending change snapshots. */
    public viewModel: TrackChangesViewModel;
    /** Author display data. */
    public authors: AuthorResolver;
    /** Whether the Changes panel is the visible sidebar panel. */
    public isPanelOpen: boolean = false;
    private l10n: L10n;
    private panel: TrackChangesPanel | null = null;
    private sidebarPanel: SidebarPanel;
    private isPanelRequested: boolean = false;
    private styles: TrackChangesStyles | null = null;
    private liveRegion: HTMLElement | null = null;
    private toggleSwitch: Switch | null = null;
    private frame: number = 0;
    private isDestroyed: boolean = false;
    /** Ids sent for resolution from this editor and not answered yet. */
    private pending: { [id: string]: number } = {};
    /** Ids whose last resolution was refused, with the reason. */
    private conflicts: { [id: string]: string } = {};
    /** Ids refused by `canResolve` in the current request; reported in the next `changeResolved`. */
    private refusals: { id: string; reason: string }[] = [];
    private awareness: CollaborationAwareness | null = null;
    private viewModelHost: TrackChangesViewModelHost;
    private panelHost: TrackChangesPanelHost | null = null;
    /** The Track Changes menu list, used to keep the selected items up to date. */
    private openMenu: HTMLElement | null = null;
    /** True after a document or model change, until the cached views are rebuilt. */
    private viewsStale: boolean = false;

    /**
     * Subscribed to the editor's `documentChanged`. Refreshes the panel for local, peer, undo and redo changes.
     *
     * @returns {void}
     */
    private readonly onDocumentChanged: () => void = (): void => {
        this.viewsStale = true;
        this.scheduleRefresh();
    };

    /**
     * Updates the selected items of the open menu when the selection changes.
     * Skipped while the cached views are stale. The next frame refresh updates the menu.
     *
     * @returns {void}
     */
    private readonly onSelectionChanged: () => void = (): void => {
        if (!this.viewsStale) {
            this.refreshOpenMenu();
        }
    };

    /**
     * Subscribed to the Headless `trackingConflict`. Shows the conflict on the card.
     *
     * @param {unknown} payload - Conflict payload.
     * @returns {void}
     */
    private readonly onConflict: (payload: unknown) => void = (payload: unknown): void => {
        const value: TrackingConflictPayload = payload as TrackingConflictPayload;
        if (this.isDestroyed || !value || !value.changeId) {
            return;
        }
        this.conflicts[value.changeId] = value.reason || 'conflict';
        delete this.pending[value.changeId];
        this.announce(this.l10n.getConstant('tcConflict'));
        this.scheduleRefresh();
    };

    /**
     * Subscribed to the awareness `change`. Re-resolves author names, avatars and colours.
     *
     * @returns {void}
     */
    private readonly onPresenceChange: () => void = (): void => {
        this.authors.invalidate();
        this.scheduleRefresh();
    };

    constructor(parent: RichTextEditorUI) {
        this.parent = parent;
        this.l10n = parent.serviceLocator.getService<L10n>('rteLocale');
        this.authors = new AuthorResolver(parent);
        this.viewModelHost = {
            l10n: this.l10n,
            authors: this.authors,
            getOperations: (): ChangeOperation[] => {
                const storage: TrackChangesStorage | null = this.getStorage();
                return storage ? storage.getTrackedChanges() : [];
            },
            getDoc: (): { nodeAt(pos: number): { type: { name: string } } | null } | null => {
                const editor: HeadlessEditorLike | null = this.getEditor();
                return editor ? editor.integration.getState().doc : null;
            },
            canModify: (): boolean => this.canModify(),
            getCanResolve: (): TrackChangesResolveHandler | null => {
                const settings: TrackChangesSettingsModel = this.parent.trackChangesSettings;
                return settings && typeof settings.canResolve === 'function' ? settings.canResolve : null;
            }
        };
        this.viewModel = new TrackChangesViewModel(this.viewModelHost);
        this.sidebarPanel = {
            id: TRACK_CHANGES_PANEL_ID,
            text: this.panelTitle(0),
            iconCss: 'e-icons e-changes-track',
            render: (elements: SidebarPanelElements): void => this.renderPanel(elements),
            onShow: (): void => this.onPanelShow(),
            onHide: (): void => this.onPanelHide(),
            destroy: (): void => this.destroyPanel()
        };
        parent.rootElement.classList.add(cls.CLS_TC_ENABLED);
        this.addEventListener();
        this.viewModel.refresh();
        this.updateToolbarState();
    }

    // ── Headless callbacks (set by trackChangesExtension) ───────────────

    /**
     * Handles a local edit recorded by the Headless Editor: raises `changeRecorded`.
     *
     * @param {TrackingChangeRecordedPayload} payload - Headless payload.
     * @returns {void}
     */
    public onRecorded(payload: TrackingChangeRecordedPayload): void {
        if (this.isDestroyed || !payload) {
            return;
        }
        const args: TrackChangeRecordedEventArgs = {
            changes: this.viewModel.toViews(payload.operations || []),
            author: payload.author || ''
        };
        this.raise('changeRecorded', args);
        this.scheduleRefresh();
    }

    /**
     * Handles a finished accept or discard, local or from a peer: raises `changeResolved`.
     *
     * @param {TrackingResolutionResult} payload - Headless result.
     * @returns {void}
     */
    public onResolved(payload: TrackingResolutionResult): void {
        if (this.isDestroyed || !payload) {
            return;
        }
        const resolved: string[] = (payload.resolvedChangeIds || []).slice();
        const failures: { id: string; reason: string }[] = (payload.failures || []).map(
            (f: { changeId: string; reason: string }): { id: string; reason: string } => ({ id: f.changeId, reason: f.reason }));
        let isInteracted: boolean = false;
        const touched: string[] = resolved.concat(failures.map((f: { id: string }): string => f.id));
        for (let i: number = 0; i < touched.length; i++) {
            const id: string = touched[i as number];
            if (Object.prototype.hasOwnProperty.call(this.pending, id)) {
                isInteracted = true;
                clearTimeout(this.pending[id as string]);
                delete this.pending[id as string];
            }
        }
        for (let i: number = 0; i < resolved.length; i++) {
            delete this.conflicts[resolved[i as number]];
        }
        for (let i: number = 0; i < failures.length; i++) {
            this.conflicts[failures[i as number].id] = failures[i as number].reason;
        }
        const refusals: { id: string; reason: string }[] = isInteracted ? this.takeRefusals() : [];
        const args: TrackChangeResolvedEventArgs = {
            action: payload.action,
            resolvedIds: resolved,
            failures: failures.concat(refusals),
            droppedIds: (payload.droppedChangeIds || []).slice(),
            isInteracted: isInteracted
        };
        this.raise('changeResolved', args);
        if (resolved.length) {
            this.announce(this.l10n.getConstant(payload.action === 'accept' ? 'tcAccepted' : 'tcDiscarded'));
        }
        this.scheduleRefresh();
    }

    // ── Mode ────────────────────────────────────────────────────────────

    /**
     * Whether tracking is on.
     *
     * @returns {boolean} `true` when edits are recorded.
     */
    public isEnabled(): boolean {
        const storage: TrackChangesStorage | null = this.getStorage();
        return !!(storage && storage.enabled);
    }

    /**
     * Turns tracking on or off through `EditorController.process`. Not an undo step.
     *
     * @param {boolean} enable - Target state.
     * @param {boolean} isInteracted - `true` when the user started the action.
     * @returns {void}
     */
    public setEnabled(enable: boolean, isInteracted?: boolean): void {
        if (this.isDestroyed || this.isEnabled() === !!enable) {
            return;
        }
        this.execute(enable ? 'enableTrackChanges' : 'disableTrackChanges', undefined, !!isInteracted);
        this.afterModeChange();
    }

    /**
     * Turns tracking on when it is off, and off when it is on.
     *
     * @param {boolean} isInteracted - `true` when the user started the action.
     * @returns {void}
     */
    public toggle(isInteracted?: boolean): void {
        this.setEnabled(!this.isEnabled(), isInteracted);
    }

    private afterModeChange(): void {
        const enabled: boolean = this.isEnabled();
        this.updateToolbarState();
        this.announce(this.l10n.getConstant(enabled ? 'tcTrackingOn' : 'tcTrackingOff'));
    }

    // ── Queries ─────────────────────────────────────────────────────────

    /**
     * Returns fresh snapshots of the pending changes, optionally filtered.
     *
     * @param {TrackedChangesFilter} filter - Optional filter.
     * @returns {TrackedChangeView[]} Pending changes in document order.
     */
    public getChanges(filter?: TrackedChangesFilter): TrackedChangeView[] {
        return this.viewModel.query(filter);
    }

    /**
     * Whether the local user can change the document: the editor is enabled and not read-only.
     *
     * @returns {boolean} `true` when changes are allowed.
     */
    public canModify(): boolean {
        return this.parent.enabled !== false && !this.parent.readOnly;
    }

    // ── Accept / discard ────────────────────────────────────────────────

    /**
     * Accepts or discards the listed changes in one step. Ids that are not pending are ignored.
     *
     * @param {TrackChangeAction} action - `accept` or `reject`.
     * @param {string[]} ids - Change ids.
     * @param {boolean} isInteracted - `true` when the user started the action.
     * @returns {void}
     */
    public resolve(action: TrackChangeAction, ids: string[], isInteracted?: boolean): void {
        if (this.isDestroyed || !this.canModify() || !Array.isArray(ids) || !ids.length) {
            return;
        }
        const wanted: { [id: string]: boolean } = {};
        for (let i: number = 0; i < ids.length; i++) {
            if (typeof ids[i as number] === 'string') {
                wanted[ids[i as number]] = true;
            }
        }
        const views: TrackedChangeView[] = this.viewModel.refresh().filter((view: TrackedChangeView): boolean => wanted[view.id] === true);
        if (!views.length) {
            return;
        }
        this.run(action, views, false, !!isInteracted);
    }

    /**
     * Accepts or discards every pending change in one step. Changes refused by
     * `canResolve` stay pending and are reported in `changeResolved`.
     *
     * @param {TrackChangeAction} action - `accept` or `reject`.
     * @param {boolean} isInteracted - `true` when the user started the action.
     * @returns {void}
     */
    public resolveAll(action: TrackChangeAction, isInteracted?: boolean): void {
        if (this.isDestroyed || !this.canModify()) {
            return;
        }
        const views: TrackedChangeView[] = this.viewModel.refresh();
        if (!views.length) {
            return;
        }
        this.run(action, views, true, !!isInteracted);
    }

    /**
     * Accepts or discards the pending changes that overlap the selection, in one step.
     *
     * @param {TrackChangeAction} action - `accept` or `reject`.
     * @param {boolean} isInteracted - `true` when the user started the action.
     * @returns {void}
     */
    public resolveSelected(action: TrackChangeAction, isInteracted?: boolean): void {
        if (this.isDestroyed || !this.canModify()) {
            return;
        }
        this.viewModel.refresh();
        const ids: string[] = this.selectedViews().map((view: TrackedChangeView): string => view.id);
        this.resolve(action, ids, isInteracted);
    }

    /**
     * Returns the pending changes that overlap the selection, from the cached views.
     * A range matches when it overlaps the selection. A zero-width change matches when it is inside
     * the selection, including the edges. A change without a position never matches.
     *
     * @returns {TrackedChangeView[]} Matching views.
     */
    private selectedViews(): TrackedChangeView[] {
        const editor: HeadlessEditorLike | null = this.getEditor();
        if (!editor) {
            return [];
        }
        const selection: { from: number; to: number; empty: boolean } = editor.getSelection();
        if (selection.empty || selection.from >= selection.to) {
            return [];
        }
        return this.viewModel.getAll().filter((view: TrackedChangeView): boolean => {
            if (!hasPosition(view.operation)) {
                return false;
            }
            if (view.from < view.to) {
                return view.from < selection.to && view.to > selection.from;
            }
            return selection.from <= view.from && view.from <= selection.to;
        });
    }

    /**
     * Updates the selected items of the open menu, if the menu is still on the page.
     *
     * @returns {void}
     */
    private refreshOpenMenu(): void {
        if (this.openMenu && this.openMenu.isConnected) {
            this.applySelectedItems(this.openMenu);
        }
    }

    /**
     * Sets the state of the two selected items. An item is enabled when the editor can change the document
     * and the selection has a change it can accept or discard.
     *
     * @param {HTMLElement} popup - Menu list element.
     * @returns {void}
     */
    private applySelectedItems(popup: HTMLElement): void {
        const editable: boolean = this.canModify();
        const views: TrackedChangeView[] = this.selectedViews();
        this.setMenuItemEnabled(popup, 'AcceptSelectedChanges', editable && views.some((view: TrackedChangeView): boolean => view.canAccept));
        this.setMenuItemEnabled(popup, 'DiscardSelectedChanges', editable && views.some((view: TrackedChangeView): boolean => view.canReject));
    }

    private setMenuItemEnabled(popup: HTMLElement, id: string, enabled: boolean): void {
        const item: HTMLElement | null = this.findMenuItem(popup, id);
        if (item) {
            item.classList.toggle('e-disabled', !enabled);
            item.setAttribute('aria-disabled', String(!enabled));
        }
    }

    private run(action: TrackChangeAction, views: TrackedChangeView[], all: boolean, isInteracted: boolean): void {
        const allowed: TrackedChangeView[] = [];
        const refused: { id: string; reason: string }[] = [];
        for (let i: number = 0; i < views.length; i++) {
            const view: TrackedChangeView = views[i as number];
            if (action === 'accept' ? view.canAccept : view.canReject) {
                allowed.push(view);
            } else {
                refused.push({ id: view.id, reason: 'refused' });
            }
        }
        if (!allowed.length) {
            this.raise('changeResolved', {
                action: action, resolvedIds: [], failures: refused, droppedIds: [], isInteracted: isInteracted
            } as TrackChangeResolvedEventArgs);
            return;
        }
        const ids: string[] = allowed.map((view: TrackedChangeView): string => view.id);
        const resolving: TrackChangeResolvingEventArgs = {
            ids: ids, all: all, action: action, changes: allowed, isInteracted: isInteracted, cancel: false
        };
        this.raise('changeResolving', resolving);
        if (resolving.cancel) {
            return;
        }
        this.refusals = refused;
        for (let i: number = 0; i < ids.length; i++) {
            this.markPending(ids[i as number]);
        }
        const useAll: boolean = all && !refused.length;
        const command: EditorCommandName = useAll
            ? (action === 'accept' ? 'acceptAllTrackedChanges' : 'rejectAllTrackedChanges')
            : (action === 'accept' ? 'acceptTrackedChanges' : 'rejectTrackedChanges');
        this.execute(command, useAll ? undefined : { ids: ids }, isInteracted);
        if (!this.isCollaborative()) {
            // Without collaboration the result is synchronous: anything still marked got no answer (for example a
            // cancelled beforeCommandExecute), so it is not pending any more.
            for (let i: number = 0; i < ids.length; i++) {
                this.clearPending(ids[i as number]);
            }
            this.refusals = [];
        }
        this.scheduleRefresh();
    }

    private markPending(id: string): void {
        this.clearPending(id);
        delete this.conflicts[id as string];
        this.pending[id as string] = window.setTimeout((): void => {
            delete this.pending[id as string];
            this.scheduleRefresh();
        }, PENDING_TIMEOUT);
    }

    private clearPending(id: string): void {
        if (Object.prototype.hasOwnProperty.call(this.pending, id)) {
            clearTimeout(this.pending[id as string]);
            delete this.pending[id as string];
        }
    }

    private takeRefusals(): { id: string; reason: string }[] {
        const refusals: { id: string; reason: string }[] = this.refusals;
        this.refusals = [];
        return refusals;
    }

    private isCollaborative(): boolean {
        const settings: { fragment?: unknown } = (this.parent.collaborationSettings || {}) as { fragment?: unknown };
        return !!settings.fragment;
    }

    // ── Navigation ──────────────────────────────────────────────────────

    /**
     * Moves the editor selection to a change, scrolls it into view and marks its card selected.
     * A change that no longer exists refreshes the panel.
     *
     * @param {string} id - Change id.
     * @returns {boolean} `true` when the change was found.
     */
    public navigate(id: string): boolean {
        const editor: HeadlessEditorLike | null = this.getEditor();
        const storage: TrackChangesStorage | null = this.getStorage();
        const op: ChangeOperation | undefined = storage ? storage.getTrackedChange(id) : undefined;
        if (!editor || !op) {
            this.scheduleRefresh();
            return false;
        }
        const pos: number = op.type === 'attribute' ? op.nodePos + 1 : (op.range ? op.range.from : 0);
        const candidates: number[] = [pos, pos + 1];
        for (let i: number = 0; i < candidates.length; i++) {
            try {
                if (editor.commands.setSelection({ from: candidates[i as number], to: candidates[i as number] })) {
                    break;
                }
            } catch (e) {
                // Try the next position: a block boundary is not a valid text position.
            }
        }
        this.parent.baseEditorCore.focusEditorView();
        this.scrollTo(editor, pos);
        this.setActive(id, false);
        return true;
    }

    private scrollTo(editor: HeadlessEditorLike, pos: number): void {
        try {
            const view: { domAtPos(pos: number): { node: Node } } | null = editor.integration.getView();
            const target: Node | null = view ? view.domAtPos(pos).node : null;
            const element: HTMLElement | null = target ? (target.nodeType === 1 ? target as HTMLElement : target.parentElement) : null;
            if (element && typeof element.scrollIntoView === 'function') {
                element.scrollIntoView({ block: 'nearest' });
            }
        } catch (e) {
            // Scrolling is best effort.
        }
    }

    private setActive(id: string | null, reveal: boolean): void {
        if (!this.viewModel.setActiveId(id)) {
            return;
        }
        if (this.styles) {
            this.styles.setActive(this.viewModel.getActiveId());
        }
        this.renderPanel();
        if (reveal && this.panel && this.viewModel.getActiveId()) {
            this.panel.reveal(this.viewModel.getActiveId());
        }
    }

    private onCaretMove(): void {
        if (this.isDestroyed || !this.isPanelOpen) {
            return;
        }
        const editor: HeadlessEditorLike | null = this.getEditor();
        if (!editor) {
            return;
        }
        const head: number = editor.integration.getState().selection.head;
        this.viewModel.refresh();
        const view: TrackedChangeView | null = this.viewModel.findAt(head);
        this.setActive(view ? view.id : null, true);
    }

    // ── Panel ───────────────────────────────────────────────────────────

    /**
     * Opens the Changes panel in the editor sidebar.
     *
     * @returns {void}
     */
    public showPanel(): void {
        if (this.isDestroyed) {
            return;
        }
        this.ensureStyles();
        this.isPanelRequested = true;
        this.refreshNow();
        this.parent.notify(events.sidebarPanelRequest, { action: 'open', panel: this.sidebarPanel });
    }

    /**
     * Closes the Changes panel.
     *
     * @returns {void}
     */
    public hidePanel(): void {
        if (this.isDestroyed || !this.isPanelRequested) {
            return;
        }
        this.parent.notify(events.sidebarPanelRequest, { action: 'close', panelId: TRACK_CHANGES_PANEL_ID });
    }

    private renderPanel(elements?: SidebarPanelElements): void {
        if (elements && !this.panel && !this.isDestroyed) {
            this.panelHost = {
                l10n: this.l10n,
                locale: this.parent.locale,
                enableRtl: !!this.parent.enableRtl,
                editorElement: this.parent.element,
                onAccept: (id: string): void => this.resolve('accept', [id], true),
                onReject: (id: string): void => this.resolve('reject', [id], true),
                onSelect: (id: string): void => {
                    this.navigate(id);
                },
                onHover: (id: string | null): void => {
                    this.ensureStyles();
                    this.styles.setHover(id);
                },
                canResolveAll: (): boolean => this.canModify() && this.viewModel.getAll().some(
                    (view: TrackedChangeView): boolean => view.canAccept || view.canReject),
                onAcceptAll: (): void => this.resolveAll('accept', true),
                onRejectAll: (): void => this.resolveAll('reject', true),
                onEscape: (): void => this.parent.focusIn()
            };
            this.panel = new TrackChangesPanel(elements, this.panelHost);
        }
        if (this.panel) {
            this.panel.renderChanges(this.viewModel.getAll(), (view: TrackedChangeView): ChangeCardState => ({
                selected: view.id === this.viewModel.getActiveId(),
                pending: Object.prototype.hasOwnProperty.call(this.pending, view.id),
                conflict: this.conflicts[view.id] || ''
            }));
        }
    }

    private onPanelShow(): void {
        this.isPanelOpen = true;
        this.refreshNow();
    }

    private onPanelHide(): void {
        this.isPanelOpen = false;
        if (this.styles) {
            this.styles.setHover(null);
        }
    }

    private destroyPanel(): void {
        if (this.panel) {
            this.panel.destroy();
            this.panel = null;
        }
        this.isPanelOpen = false;
    }

    private panelTitle(count: number): string {
        return this.l10n.getConstant('changesPanelTitle').replace('{0}', String(count));
    }

    // ── Refresh ─────────────────────────────────────────────────────────

    /**
     * Schedules one refresh per animation frame.
     *
     * @returns {void}
     * @hidden
     */
    public scheduleRefresh(): void {
        if (this.isDestroyed || this.frame) {
            return;
        }
        this.frame = window.requestAnimationFrame((): void => {
            this.frame = 0;
            this.refreshNow();
        });
    }

    /**
     * Re-reads the pending changes and updates the panel, the title and the toolbar.
     *
     * @returns {void}
     * @hidden
     */
    public refreshNow(): void {
        if (this.isDestroyed) {
            return;
        }
        if (this.frame) {
            window.cancelAnimationFrame(this.frame);
            this.frame = 0;
        }
        const views: TrackedChangeView[] = this.viewModel.refresh();
        // The cached views are current from here on; the open menu is refreshed from them at the end.
        this.viewsStale = false;
        const live: { [id: string]: boolean } = {};
        for (let i: number = 0; i < views.length; i++) {
            live[views[i as number].id] = true;
        }
        const conflictIds: string[] = Object.keys(this.conflicts);
        for (let i: number = 0; i < conflictIds.length; i++) {
            if (!live[conflictIds[i as number]]) {
                delete this.conflicts[conflictIds[i as number]];
            }
        }
        if (this.styles) {
            this.styles.setActive(this.viewModel.getActiveId());
        }
        const title: string = this.panelTitle(views.length);
        if (this.sidebarPanel.text !== title) {
            this.sidebarPanel.text = title;
            if (this.isPanelRequested) {
                this.parent.notify(events.sidebarPanelRequest, { action: 'update', panelId: TRACK_CHANGES_PANEL_ID });
            }
        }
        this.renderPanel();
        this.updateToolbarState();
        this.refreshOpenMenu();
    }

    // ── Toolbar ─────────────────────────────────────────────────────────

    private getToolbarItem(): HTMLElement | null {
        const toolbar: ToolbarLike = this.parent.toolbarModule as unknown as ToolbarLike;
        const renderer: ToolbarRendererLike | null = toolbar && toolbar.mainToolbar ? toolbar.mainToolbar.getRenderer() : null;
        return renderer ? renderer.getItemElement('TrackChanges') : null;
    }

    private updateToolbarState(): void {
        const item: HTMLElement | null = this.getToolbarItem();
        if (!item) {
            return;
        }
        const enabled: boolean = this.isEnabled();
        const button: HTMLElement = item.querySelector('button') as HTMLElement;
        button.classList.toggle('e-active', enabled);
        button.classList.toggle(cls.CLS_TC_ACTIVE, enabled);
    }

    /**
     * Decorates the `TrackChanges` menu when it opens: the switch shows the
     * tracking state, and items that cannot run are disabled.
     *
     * @param {object} args - Dropdown payload.
     * @param {string} args.kind - Toolbar item name.
     * @param {HTMLElement} args.popup - Menu list element.
     * @returns {void}
     */
    private onToolbarDropdownOpen(args: { kind?: string; popup?: HTMLElement }): void {
        if (!args || args.kind !== 'TrackChanges' || !args.popup) {
            return;
        }
        const popup: HTMLElement = args.popup;
        const editable: boolean = this.canModify();
        const hasChanges: boolean = this.viewModel.refresh().length > 0;
        const toggle: HTMLElement | null = this.findMenuItem(popup, 'TrackChangesToggle');
        if (toggle) {
            const enabled: boolean = this.isEnabled();
            toggle.setAttribute('role', 'menuitemcheckbox');
            toggle.setAttribute('aria-checked', String(enabled));
            toggle.classList.toggle('e-disabled', !editable);
            toggle.setAttribute('aria-disabled', String(!editable));
            this.renderSwitch(toggle, enabled, editable);
        }
        const bulk: string[] = ['AcceptAllChanges', 'DiscardAllChanges'];
        for (let i: number = 0; i < bulk.length; i++) {
            const item: HTMLElement | null = this.findMenuItem(popup, bulk[i as number]);
            if (item) {
                const disabled: boolean = !editable || !hasChanges;
                item.classList.toggle('e-disabled', disabled);
                item.setAttribute('aria-disabled', String(disabled));
            }
        }
        this.openMenu = popup;
        this.applySelectedItems(popup);
    }

    private findMenuItem(popup: HTMLElement, id: string): HTMLElement | null {
        const items: NodeListOf<HTMLElement> = popup.querySelectorAll('li');
        for (let i: number = 0; i < items.length; i++) {
            if (items[i as number].id === id) {
                return items[i as number];
            }
        }
        return null;
    }

    private renderSwitch(item: HTMLElement, checked: boolean, editable: boolean): void {
        if (this.toggleSwitch && !item.contains(this.toggleSwitch.element)) {
            this.toggleSwitch.destroy();
            this.toggleSwitch = null;
        }
        if (!this.toggleSwitch) {
            const host: HTMLElement = createElement('span', { className: cls.CLS_TC_SWITCH, attrs: { 'aria-hidden': 'true' } });
            const input: HTMLElement = createElement('input', { attrs: { type: 'checkbox', tabindex: '-1' } });
            host.appendChild(input);
            item.appendChild(host);
            // The menu item handles the click; the switch only shows the state.
            this.toggleSwitch = new Switch({ checked: checked, disabled: !editable, cssClass: 'e-small' });
            this.toggleSwitch.appendTo(input);
        } else {
            this.toggleSwitch.checked = checked;
            this.toggleSwitch.disabled = !editable;
            this.toggleSwitch.dataBind();
        }
    }

    private onToolbarAction(e: { command?: string }): void {
        if (!e || this.isDestroyed) {
            return;
        }
        switch (e.command) {
        case 'trackChanges':
            this.toggle(true);
            break;
        case 'acceptAllTrackedChanges':
            this.resolveAll('accept', true);
            break;
        case 'rejectAllTrackedChanges':
            this.resolveAll('reject', true);
            break;
        case 'acceptSelectedTrackedChanges':
            this.resolveSelected('accept', true);
            break;
        case 'rejectSelectedTrackedChanges':
            this.resolveSelected('reject', true);
            break;
        case 'viewTrackedChanges':
            if (this.isPanelOpen) {
                this.hidePanel();
            } else {
                this.showPanel();
            }
            break;
        }
    }

    private onEditorKeyDown(e: { originalEvent?: KeyboardEvent; action?: string }): void {
        if (e && e.action === 'track-changes') {
            if (e.originalEvent) {
                e.originalEvent.preventDefault();
            }
            this.toggle(true);
        }
    }

    // ── Settings ────────────────────────────────────────────────────────

    private onModelChanged(e: ModelChange): void {
        if (!e || !e.newProp || this.isDestroyed) {
            return;
        }
        const props: ModelChange['newProp'] = e.newProp;
        const settings: TrackChangesSettingsModel = props.trackChangesSettings;
        if (!isNullOrUndefined(props.readOnly) || !isNullOrUndefined(props.enabled)) {
            // canModify() changed, so the cached canAccept and canReject values are out of date.
            this.viewsStale = true;
            this.scheduleRefresh();
        }
        if (!isNullOrUndefined(props.mentionSettings) || !isNullOrUndefined(props.collaborationSettings) ||
            (settings && !isNullOrUndefined(settings.user))) {
            this.authors.invalidate();
            this.bindPresence();
        }
        if (!isNullOrUndefined(props.locale)) {
            this.l10n = this.parent.serviceLocator.getService<L10n>('rteLocale');
            this.viewModelHost.l10n = this.l10n;
            if (this.panelHost) {
                this.panelHost.l10n = this.l10n;
                this.panelHost.locale = this.parent.locale;
            }
            this.sidebarPanel.text = '';
        }
        if (settings || !isNullOrUndefined(props.readOnly) || !isNullOrUndefined(props.enabled) || !isNullOrUndefined(props.locale) ||
            !isNullOrUndefined(props.mentionSettings) || !isNullOrUndefined(props.collaborationSettings)) {
            this.refreshNow();
        }
    }

    // ── Lifecycle ───────────────────────────────────────────────────────

    private addEventListener(): void {
        const editor: HeadlessEditorLike = this.getEditor();
        editor.on('documentChanged', this.onDocumentChanged);
        editor.on('trackingConflict', this.onConflict);
        this.bindPresence();
        this.parent.on(events.modelChanged, this.onModelChanged, this);
        this.parent.on(events.destroy, this.destroy, this);
        this.parent.on(events.editorKeydown, this.onEditorKeyDown, this);
        this.parent.on(events.editorKeyup, this.onCaretMove, this);
        this.parent.on(events.editorMouseup, this.onCaretMove, this);
        this.parent.on(events.trackChangesToolbarAction, this.onToolbarAction, this);
        this.parent.on(events.toolbarDropdownOpen, this.onToolbarDropdownOpen, this);
        // Public event: raised through trigger(), so it is subscribed through addEventListener (the modelObserver).
        this.parent.addEventListener('selectionChanged', this.onSelectionChanged);
    }

    private removeEventListener(): void {
        const editor: HeadlessEditorLike | null = this.getEditor();
        if (editor) {
            editor.off('documentChanged', this.onDocumentChanged);
            editor.off('trackingConflict', this.onConflict);
        }
        this.unbindPresence();
        this.parent.off(events.modelChanged, this.onModelChanged);
        this.parent.off(events.destroy, this.destroy);
        this.parent.off(events.editorKeydown, this.onEditorKeyDown);
        this.parent.off(events.editorKeyup, this.onCaretMove);
        this.parent.off(events.editorMouseup, this.onCaretMove);
        this.parent.off(events.trackChangesToolbarAction, this.onToolbarAction);
        this.parent.off(events.toolbarDropdownOpen, this.onToolbarDropdownOpen);
        this.parent.removeEventListener('selectionChanged', this.onSelectionChanged);
    }

    private bindPresence(): void {
        const settings: PresenceSettings = (this.parent.collaborationSettings || {}) as PresenceSettings;
        const awareness: CollaborationAwareness | null = settings.awareness || null;
        if (awareness === this.awareness) {
            return;
        }
        this.unbindPresence();
        if (awareness && typeof awareness.on === 'function') {
            awareness.on('change', this.onPresenceChange);
            this.awareness = awareness;
        }
    }

    private unbindPresence(): void {
        if (this.awareness && typeof this.awareness.off === 'function') {
            this.awareness.off('change', this.onPresenceChange);
        }
        this.awareness = null;
    }

    private ensureStyles(): void {
        if (!this.styles) {
            this.styles = new TrackChangesStyles(this.parent.element);
        }
    }

    private announce(message: string): void {
        if (!this.liveRegion) {
            this.liveRegion = createElement('div', {
                className: cls.CLS_TC_LIVE,
                attrs: { 'aria-live': 'polite', role: 'status' }
            });
            this.liveRegion.style.cssText = 'position:absolute;width:' + formatUnit(1) + ';height:' + formatUnit(1) +
                ';overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;';
            this.parent.rootElement.appendChild(this.liveRegion);
        }
        this.liveRegion.textContent = message;
    }

    private raise(name: 'changeRecorded' | 'changeResolving' | 'changeResolved', args: Object): void {
        const handler: Function = (this.parent.trackChangesSettings as unknown as { [key: string]: Function })[name as string];
        if (typeof handler === 'function') {
            handler.call(this.parent, args);
        }
    }

    private execute(command: EditorCommandName, value: Object, isInteracted: boolean): void {
        this.parent.editorController.process(this.parent, command, undefined, value, { source: isInteracted ? 'sidebar' : 'api' });
    }

    private getEditor(): HeadlessEditorLike | null {
        const core: { editor?: HeadlessEditorLike } | null = this.parent.baseEditorCore as unknown as { editor?: HeadlessEditorLike };
        return core && core.editor && !core.editor.isDestroyed ? core.editor : null;
    }

    private getStorage(): TrackChangesStorage | null {
        const editor: HeadlessEditorLike | null = this.getEditor();
        return editor ? editor.storage.trackChanges : null;
    }

    /**
     * Removes the listeners, the panel, the stylesheet and clears the module slot.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.removeEventListener();
        if (this.frame) {
            window.cancelAnimationFrame(this.frame);
            this.frame = 0;
        }
        const ids: string[] = Object.keys(this.pending);
        for (let i: number = 0; i < ids.length; i++) {
            clearTimeout(this.pending[ids[i as number]]);
        }
        this.pending = {};
        if (this.isPanelRequested) {
            this.parent.notify(events.sidebarPanelRequest, { action: 'remove', panelId: TRACK_CHANGES_PANEL_ID });
            this.isPanelRequested = false;
        }
        this.destroyPanel();
        if (this.toggleSwitch) {
            this.toggleSwitch.destroy();
            this.toggleSwitch = null;
        }
        if (this.styles) {
            this.styles.destroy();
            this.styles = null;
        }
        if (this.liveRegion) {
            detach(this.liveRegion);
            this.liveRegion = null;
        }
        this.parent.rootElement.classList.remove(cls.CLS_TC_ENABLED);
        this.viewModel.destroy();
        this.openMenu = null;
        this.isDestroyed = true;
        if (this.parent.trackChangesModule === this) {
            this.parent.trackChangesModule = null;
        }
    }
}
