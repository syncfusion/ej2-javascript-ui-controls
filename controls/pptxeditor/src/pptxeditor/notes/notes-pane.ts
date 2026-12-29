/**
 * Notes Pane: read-only speaker-notes pane below the slide canvas.
 *
 * @module @syncfusion/ej2-pptxeditor/notes/notes-pane
 *
 * Owns visibility (hidden / expanded / collapsed), layout mounting and the
 * public `editor.notes` API. Content retrieval lives in {@link NotesModel},
 * painting in {@link NotesRenderer}, notifications in {@link NotesEvents}.
 * Presenter View is independent and is never touched by this module.
 */

import { L10n } from '@syncfusion/ej2-base';
import { isKeyDownHandled } from '../base/keyboard';
import { NotesEvents, NotesEventName } from './notes-events';
import { NotesLoadResult, NotesLoader, NotesModel, NotesSnapshot, notesToPlainText } from './notes-model';
import { NotesPaneState } from './notes-public';
import { NotesRenderer } from './notes-renderer';
import { createL10n, formatLocale } from '../localization/localization';

/**
 * Notes Pane API exposed as `editor.notes`. Applications use the editor's
 * `showNotes()` and `hideNotes()` methods instead.
 *
 * @internal
 * @private
 */
export interface NotesPaneModule {
    /** Shows the pane (expanded). */
    show(): void;
    /** Hides the pane. */
    hide(): void;
    /** Toggles pane visibility. */
    toggle(): void;
    /** Returns true while the pane is expanded or collapsed. */
    isVisible(): boolean;
    /**
     * Returns the plain-text notes of the active slide as currently loaded.
     * Empty when the pane has not loaded them yet; use `loadCurrentSlideNotes()` to force a load.
     */
    getCurrentSlideNotes(): string;
}

/**
 * Host contract implemented by `PptxEditor`.
 *
 * @internal
 * @private
 */
export interface NotesPaneHost {
    /** Editor root element. */
    readonly element: HTMLElement;
    /** Current EJ2 locale. */
    readonly locale: string;
    /** 0-based active slide index. */
    readonly slideIndex: number;
    /** Number of slides. */
    readonly slideCount: number;
    /** Loads notes for one slide; resolves `undefined` when unavailable. */
    requestSlideNotes: NotesLoader;
    /** Raises a component event. */
    raiseNotesEvent(name: NotesEventName, args: object): void;
    /** Called after visibility/state changes so chrome (status bar) can refresh. */
    onNotesPaneStateChanged(): void;
    /** Announces a status message. */
    announce(message: string): void;
    /** The pane was built (pane and body given) or removed (both null): the editing module attaches or detaches here. */
    onNotesDom?(pane: HTMLElement | null, body: HTMLElement | null): void;
    /** The notes were painted again (the editing module redraws its caret). */
    onNotesPainted?(): void;
    /** True while the notes can be edited (the placeholder then invites a click instead of saying there are none). */
    readonly notesEditable?: boolean;
}

const PANE_CLASS: string = 'ej2-pptx-notes-pane';

/** Smallest height of the notes pane (header plus a line or two of text). */
const MIN_PANE_HEIGHT_PX: number = 64;

/** Height always left to the slide above the pane. */
const MIN_SLIDE_AREA_PX: number = 160;

/** Pixels one arrow key press on the resize handle moves the pane edge. */
const KEY_RESIZE_STEP_PX: number = 16;

/**
 * Notes Pane controller.
 *
 * @internal
 * @private
 */
export class NotesPane implements NotesPaneModule {
    private readonly host: NotesPaneHost;
    private readonly model: NotesModel = new NotesModel();
    private readonly renderer: NotesRenderer = new NotesRenderer();
    private readonly events: NotesEvents;
    /** @returns {L10n} Localization for the host's current locale (re-resolved so locale changes apply). */
    private get l10n(): L10n {
        return createL10n(this.host.locale);
    }
    private paneEl: HTMLElement | null = null;
    private bodyEl: HTMLElement | null = null;
    private lastSlideIndex: number;
    private keepScroll: boolean = false;
    /** Height the user dragged the pane to; kept while the pane is hidden and shown again. */
    private userHeight: number | undefined;
    private resizer: HTMLElement | null = null;
    private resizing: { pointerId: number; startY: number; startHeight: number } | null = null;

    private readonly onKeyDown: (e: KeyboardEvent) => void;

    /**
     * @param {NotesPaneHost} host - Editor host
     */
    public constructor(host: NotesPaneHost) {
        this.host = host;
        this.lastSlideIndex = host.slideIndex;
        this.onKeyDown = this.handleKeyDown.bind(this);
        this.events = new NotesEvents((name: NotesEventName, args: object): void => {
            host.raiseNotesEvent(name, { sender: host, ...args });
        });
    }

    /** @returns {NotesPaneState} Current pane state */
    public getState(): NotesPaneState {
        return this.model.getState();
    }

    /** @returns {string} Localized accessible label for the status-bar Notes button */
    public getButtonLabel(): string {
        return this.l10n.getConstant('Notes');
    }

    /** @returns {void} Shows the pane expanded. */
    public show(): void {
        this.setState('expanded');
    }

    /** @returns {void} Hides the pane. */
    public hide(): void {
        this.setState('hidden');
    }

    /** @returns {void} Toggles the pane between hidden and expanded. */
    public toggle(): void {
        if (this.model.isVisible()) {
            this.hide();
        } else {
            this.show();
        }
    }

    /** @returns {boolean} True when expanded or collapsed */
    public isVisible(): boolean {
        return this.model.isVisible();
    }

    /** @returns {string} Plain-text notes of the active slide (empty until loaded) */
    public getCurrentSlideNotes(): string {
        return this.model.isLoaded(this.host.slideIndex) ? this.model.getText() : '';
    }

    /**
     * Loads (if needed) and returns the active slide's plain-text notes.
     *
     * @returns {Promise<string>} Notes text, empty when none
     */
    public loadCurrentSlideNotes(): Promise<string> {
        const index: number = this.host.slideIndex;
        if (this.model.isLoaded(index)) {
            return Promise.resolve(this.model.getText());
        }
        return this.refreshNotes(index).then((): string => this.getCurrentSlideNotes());
    }

    /**
     * Paints the notes of the active slide again from the document (after an edit or an undo), keeping the scroll position.
     *
     * @returns {Promise<void>} Resolves when painted
     */
    public reloadCurrent(): Promise<void> {
        const index: number = this.host.slideIndex;
        this.model.reset();
        this.keepScroll = true;
        return this.refreshNotes(index).then((): void => {
            this.keepScroll = false;
        });
    }

    /**
     * Called by the host when the active slide changes. Raises
     * `currentSlideChanged` and refreshes notes only while the pane is visible.
     *
     * @param {number} newIndex - New 0-based slide index
     * @returns {void}
     */
    public onSlideChanged(newIndex: number): void {
        if (newIndex === this.lastSlideIndex) {
            return;
        }
        const previousIndex: number = this.lastSlideIndex;
        this.lastSlideIndex = newIndex;
        this.updateTitle();
        this.events.slideChanged({ previousIndex, newIndex, slideCount: this.host.slideCount });
        if (this.model.isVisible()) {
            void this.refreshNotes(newIndex);
        }
    }

    /**
     * Called by the host when a new presentation was loaded or closed.
     *
     * @returns {void}
     */
    public onDocumentChanged(): void {
        this.model.reset();
        this.lastSlideIndex = this.host.slideIndex;
        this.updateTitle();
        if (this.model.isVisible()) {
            void this.refreshNotes(this.host.slideIndex);
        } else if (this.bodyEl) {
            this.renderer.render(this.bodyEl, undefined, this.emptyText());
        }
    }

    /**
     * Removes the pane DOM and drops state.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.model.reset();
        this.model.setState('hidden');
        this.removeDom();
    }

    /**
     * Re-applies localized text after the host locale changed.
     *
     * @returns {void}
     */
    public refreshLocale(): void {
        if (!this.paneEl) {
            return;
        }
        this.updateTitle();
        this.applyState();
        this.renderer.invalidate();
        this.paint();
    }

    /**
     * Updates the header text to "Notes · Slide N" (1-based).
     *
     * @returns {void}
     */
    private updateTitle(): void {
        // PowerPoint shows no heading above the notes; the slide number stays available to assistive technology as the label of the
        // notes text (the notes editor replaces it with its own label while the notes can be edited).
        if (this.bodyEl && !(this.paneEl && this.paneEl.classList.contains(PANE_CLASS + '--editable'))) {
            this.bodyEl.setAttribute('aria-label', formatLocale(this.l10n.getConstant('NotesTitle'), this.host.slideIndex + 1));
        }
    }

    private handleKeyDown(e: KeyboardEvent): void {
        if (isKeyDownHandled(e, this.host)) {
            return;
        }
        if (e.key === 'Escape' && this.model.isVisible()) {
            e.stopPropagation();
            this.hide();
            this.focusNotesButton();
        }
    }

    private setState(state: NotesPaneState): void {
        const previous: NotesPaneState = this.model.getState();
        if (previous === state) {
            return;
        }
        this.model.setState(state);
        if (state === 'hidden') {
            this.removeDom();
        } else {
            this.ensureDom();
            this.applyState();
            if (previous === 'hidden') {
                void this.refreshNotes(this.host.slideIndex);
            }
        }
        this.host.onNotesPaneStateChanged();
        if (previous === 'hidden' || state === 'hidden') {
            const args: { slideIndex: number; state: NotesPaneState } = { slideIndex: this.host.slideIndex, state };
            if (state === 'hidden') {
                this.events.paneClosed(args);
            } else {
                this.events.paneOpened(args);
            }
            this.host.announce(this.l10n.getConstant(state === 'hidden' ? 'NotesHidden' : 'NotesShown'));
        }
    }

    private refreshNotes(index: number): Promise<void> {
        if (this.model.isLoaded(index)) {
            this.paint();
            return Promise.resolve();
        }
        const loader: NotesLoader = (slideIndex: number): Promise<NotesSnapshot | undefined> =>
            this.host.requestSlideNotes(slideIndex).catch((error: Error): never => {
                console.warn('[PptxEditor] Failed to load notes for slide ' + String(slideIndex + 1) + ':', error);
                throw error;
            });
        return this.model.load(index, loader).then((result: NotesLoadResult | null): void => {
            if (!result) {
                // Failed or superseded load: never leave the body blank for the active slide.
                if (index === this.host.slideIndex) {
                    this.paint();
                }
                return;
            }
            if (result.index !== this.host.slideIndex) {
                return;
            }
            this.paint();
            const notes: string = notesToPlainText(result.snapshot);
            this.events.notesChanged({ slideIndex: result.index, notes, hasNotes: notes !== '' });
        });
    }

    private paint(): void {
        if (this.bodyEl) {
            const snapshot: NotesSnapshot | undefined = this.model.isLoaded(this.host.slideIndex)
                ? this.model.getSnapshot() : undefined;
            try {
                this.renderer.render(this.bodyEl, snapshot, this.emptyText());
            } catch (error) {
                console.warn('[PptxEditor] Failed to render notes:', error);
                this.bodyEl.textContent = notesToPlainText(snapshot) || this.emptyText();
            }
            if (!this.keepScroll) {
                this.bodyEl.scrollTop = 0;
            }
            if (this.host.onNotesPainted) {
                this.host.onNotesPainted();
            }
        }
    }

    private ensureDom(): void {
        if (this.paneEl && this.paneEl.parentNode) {
            return;
        }
        const area: HTMLElement | null = this.host.element.querySelector('.ej2-pptx-slide-area');
        if (!area) {
            return;
        }
        const id: string = 'ej2-pptx-notes-' + String(Math.floor(Math.random() * 1e9));
        const pane: HTMLElement = document.createElement('div');
        pane.className = PANE_CLASS;
        pane.id = id;
        pane.setAttribute('role', 'region');
        pane.setAttribute('aria-label', 'Notes pane');

        const body: HTMLElement = document.createElement('div');
        body.className = PANE_CLASS + '__body';
        body.id = id + '-body';
        body.tabIndex = 0;
        body.setAttribute('role', 'document');
        body.setAttribute('aria-readonly', 'true');

        pane.appendChild(this.createResizer(pane));
        pane.appendChild(body);
        area.appendChild(pane);
        pane.addEventListener('keydown', this.onKeyDown);
        this.paneEl = pane;
        this.bodyEl = body;
        this.updateTitle();
        this.renderer.invalidate();
        if (this.host.onNotesDom) {
            this.host.onNotesDom(pane, body);
        }
    }

    private applyState(): void {
        if (!this.paneEl) {
            return;
        }
        const expanded: boolean = this.model.getState() === 'expanded';
        this.paneEl.classList.toggle(PANE_CLASS + '--expanded', expanded);
        this.paneEl.classList.toggle(PANE_CLASS + '--collapsed', !expanded);
        if (expanded && this.userHeight !== undefined) {
            this.setHeight(this.paneEl, this.userHeight);
        } else if (!expanded) {
            this.paneEl.style.height = '';
            this.paneEl.style.maxHeight = '';
        }
        if (this.bodyEl) {
            this.bodyEl.hidden = !expanded;
        }
    }

    private removeDom(): void {
        if (this.paneEl && this.host.onNotesDom) {
            this.host.onNotesDom(null, null);
        }
        if (this.paneEl) {
            this.paneEl.removeEventListener('keydown', this.onKeyDown);
            if (this.paneEl.parentNode) {
                this.paneEl.parentNode.removeChild(this.paneEl);
            }
        }
        this.paneEl = this.bodyEl = this.resizer = null;
        this.resizing = null;
    }

    /**
     * The text shown when a slide has no notes: an invitation to click while the notes can be edited, a statement otherwise.
     *
     * @returns {string} Localized text
     */
    private emptyText(): string {
        return this.l10n.getConstant(this.host.notesEditable === true ? 'NotesPlaceholder' : 'NoNotes');
    }

    /**
     * Builds the handle on the top edge of the pane: drag it (mouse, touch, pen) or use Up / Down to change the pane height. The slide
     * above shrinks or grows with it because the pane is a flex sibling of the slide viewport.
     *
     * @param {HTMLElement} pane - Pane root
     * @returns {HTMLElement} The handle
     */
    private createResizer(pane: HTMLElement): HTMLElement {
        const handle: HTMLElement = document.createElement('div');
        handle.className = PANE_CLASS + '__resizer';
        handle.setAttribute('role', 'separator');
        handle.setAttribute('aria-orientation', 'horizontal');
        handle.setAttribute('aria-label', this.l10n.getConstant('NotesResize'));
        handle.tabIndex = 0;
        handle.addEventListener('pointerdown', (event: PointerEvent): void => {
            if (event.pointerType === 'mouse' && event.button !== 0) {
                return;
            }
            this.resizing = { pointerId: event.pointerId, startY: event.clientY, startHeight: pane.getBoundingClientRect().height };
            try {
                handle.setPointerCapture(event.pointerId);
            } catch (error) {
                // capture is an aid only; the pointer events still reach the handle without it
            }
            event.preventDefault();
        });
        handle.addEventListener('pointermove', (event: PointerEvent): void => {
            const drag: { pointerId: number; startY: number; startHeight: number } | null = this.resizing;
            if (drag && drag.pointerId === event.pointerId) {
                this.setHeight(pane, drag.startHeight + (drag.startY - event.clientY));
            }
        });
        const end: (event: PointerEvent) => void = (event: PointerEvent): void => {
            if (this.resizing && this.resizing.pointerId === event.pointerId) {
                this.resizing = null;
            }
        };
        handle.addEventListener('pointerup', end);
        handle.addEventListener('pointercancel', end);
        handle.addEventListener('keydown', (event: KeyboardEvent): void => {
            const current: number = pane.getBoundingClientRect().height;
            const delta: number = event.key === 'ArrowUp' ? KEY_RESIZE_STEP_PX : event.key === 'ArrowDown' ? -KEY_RESIZE_STEP_PX : 0;
            if (delta !== 0) {
                event.preventDefault();
                event.stopPropagation();
                this.setHeight(pane, current + delta);
            }
        });
        this.resizer = handle;
        return handle;
    }

    /**
     * Sets the pane height within its limits (never less than a line of notes, never so tall that the slide has no room).
     *
     * @param {HTMLElement} pane - Pane root
     * @param {number} wanted - Wanted height in pixels
     * @returns {void}
     */
    private setHeight(pane: HTMLElement, wanted: number): void {
        const area: HTMLElement | null = pane.parentElement;
        const room: number = area ? area.getBoundingClientRect().height - MIN_SLIDE_AREA_PX : wanted;
        const height: number = Math.round(Math.max(MIN_PANE_HEIGHT_PX, Math.min(wanted, Math.max(MIN_PANE_HEIGHT_PX, room))));
        this.userHeight = height;
        pane.style.height = height + 'px';
        pane.style.maxHeight = 'none';
        if (this.resizer) {
            this.resizer.setAttribute('aria-valuenow', String(height));
            this.resizer.setAttribute('aria-valuemin', String(MIN_PANE_HEIGHT_PX));
        }
    }


    private focusNotesButton(): void {
        const button: HTMLElement | null = this.host.element.querySelector('.ej2-pptx-status-bar__notes');
        if (button) {
            button.focus();
        }
    }
}
