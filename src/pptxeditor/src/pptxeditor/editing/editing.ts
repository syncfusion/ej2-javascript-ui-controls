/**
 * Injectable Editor feature module for the EJ2 PowerPoint Editor.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * ```typescript
 * import { PptxEditor, Editor } from '@syncfusion/ej2-pptxeditor';
 *
 * PptxEditor.Inject(Editor);
 * const editor = new PptxEditor({ enableEditor: true }, '#editor');
 * ```
 *
 * The module exists only while {@link PptxEditor.enableEditor} is true. It owns
 * the editor-scope resources (overlay, input proxy, listeners) in one
 * {@link DisposableStore}; when the property turns false the EJ2 `ModuleLoader`
 * destroys the module, which ends any active edit and releases that scope.
 * While the module does not exist, no overlay, hit surface or input proxy
 * exists either.
 */

import { Presentation, Slide } from '@syncfusion/ej2-pptx';
import { PptxEditor } from '../pptxeditor';
import { DocumentHost } from './document-host';
import { TableOp } from './commands/table-commands';
import { TextEditController, TextEditHost } from './text-edit-controller';
import { HitIndex } from './interaction/hit-index';
import { InteractionLayer } from './interaction/interaction-layer';
import { NotesEditHost, NotesEditor, NotesSelection } from './notes/notes-editor';
import { DisposableStore, IDisposable } from './lifecycle/disposable-store';

/** Delay after the last edit before the thumbnail strip is refreshed. */
const THUMBNAIL_DEBOUNCE_MS: number = 400;

/**
 * Injectable module that owns the editing scope.
 *
 * @constructor
 * @private
 */
export class Editor {
    /** Editor host. */
    private readonly parent: PptxEditor;

    /** Editor-scope resources, released by {@link destroy}. */
    private readonly scope: DisposableStore;

    /** Overlay over the slide content; created once the main slide exists. */
    private interaction: InteractionLayer | null = null;

    /** Slides edited since the last thumbnail refresh. */
    private staleSlides: number[] = [];

    /** Shapes edited per slide since the last thumbnail refresh. */
    private staleShapes: { [slide: number]: string[] } = {};

    /** Pending debounced thumbnail refresh. */
    private thumbnailTimer: IDisposable | null = null;

    /** Text editing session over the overlay. */
    private controller: TextEditController | null = null;

    /** Editor of the notes pane; exists while the pane is built. */
    private notesEditor: NotesEditor | null = null;

    /** Hit index fed by the slide renderer; lives as long as the editing scope. */
    private readonly hitIndex: HitIndex = new HitIndex();

    /**
     * Creates the Editor module instance.
     *
     * @param {PptxEditor} parent - Editor instance injecting the feature
     */
    public constructor(parent: PptxEditor) {
        this.parent = parent;
        this.scope = new DisposableStore('editor');
        this.scope.addCallback((): void => {
            if (this.notesEditor) {
                this.notesEditor.dispose();
                this.notesEditor = null;
            }
            this.parent.setSlideTextLayoutObserver(null);
            this.hitIndex.clear();
        });
        this.mountInteraction();
    }

    /**
     * Module name used by the EJ2 `ModuleLoader` for matching and validation.
     *
     * @returns {string} Module name `'editor'`
     */
    public getModuleName(): string {
        return 'editor';
    }

    /**
     * Whether editing is currently active on the host editor.
     *
     * @returns {boolean} True while the module is alive and `enableEditor` is true
     * @private
     */
    public isEnabled(): boolean {
        return !this.scope.isDisposed && this.parent.enableEditor;
    }

    /**
     * Creates the interaction overlay when the slide content host exists. Idempotent.
     *
     * @returns {void}
     * @private
     */
    public mountInteraction(): void {
        if (this.scope.isDisposed) {
            return;
        }
        const content: HTMLElement | null = this.parent.getSlideContentHost();
        if (this.interaction && content && this.interaction.isMountedIn(content)) {
            return;
        }
        // The shell can be rebuilt (locale or layout refresh), leaving the overlay on a detached host.
        if (this.interaction) {
            this.interaction.dispose();
            this.interaction = null;
            this.controller = null;
        }
        if (content) {
            this.parent.setSlideTextLayoutObserver(this.hitIndex);
            this.interaction = new InteractionLayer(content, (): number => this.parent.getSlideDisplayScale(), this.scope);
            this.controller = new TextEditController(
                this.createHostAdapter(), this.interaction, this.hitIndex, this.interaction.getScope());
            this.controller.onHistoryChange = (): void => this.parent.onEditingHistoryChanged();
            this.controller.selection.onChange((): void => {
                // Selecting something on the slide ends the caret in the notes (one place takes the formatting at a time).
                if (this.notesEditor && this.controller && this.controller.selection.value.kind !== 'none') {
                    this.notesEditor.clearSelection();
                }
                this.parent.onEditingSelectionChanged();
            });
            // A paste with nothing focused inside the editor (no selection yet) still lands on the slide.
            const controller: TextEditController = this.controller;
            const root: HTMLElement = this.parent.element;
            const onPaste: (event: Event) => void = (event: Event): void => {
                const target: Element | null = event.target as Element | null;
                if (controller.selection.value.kind === 'none' && target && root.contains(target) && !/^(INPUT|TEXTAREA)$/.test(target.tagName)) {
                    controller.onPaste(event as ClipboardEvent);
                }
            };
            root.addEventListener('paste', onPaste);
            this.interaction.getScope().addCallback((): void => root.removeEventListener('paste', onPaste));
        }
    }

    /**
     * The interaction overlay, or null until the slide content host exists.
     *
     * @returns {InteractionLayer | null} The overlay
     * @private
     */
    public getInteraction(): InteractionLayer | null {
        return this.interaction;
    }

    /**
     * The main slide was painted: the prompts of its empty placeholders are drawn for it.
     *
     * @returns {void}
     * @private
     */
    public onSlidePainted(): void {
        if (this.controller) {
            this.controller.slidePainted();
        }
    }

    /**
     * The slide shown changed (or a document was loaded): selections belong to the old slide, so clear them.
     *
     * @returns {void}
     * @private
     */
    public onSlideChanged(): void {
        if (this.notesEditor) {
            this.notesEditor.clearSelection();
        }
        if (this.controller) {
            this.controller.reset();
        }
    }

    /**
     * Whether the editing session wants keyboard input (something is selected).
     *
     * @returns {boolean} True while keys belong to editing and not to slide navigation
     * @private
     */
    public isCapturingKeys(): boolean {
        return this.controller !== null && this.controller.isCapturingKeys;
    }

    /**
     * Starts placing a preset shape (Insert or Home → Shapes).
     *
     * @param {string} presetId - Preset id from the preset list
     * @returns {void}
     * @private
     */
    public beginInsertShape(presetId: string): void {
        if (this.controller && this.isEnabled()) {
            this.controller.beginInsertShape(presetId);
        }
    }

    /**
     * Starts placing a text box (Insert → Shapes → Text Box).
     *
     * @returns {void}
     * @private
     */
    public beginInsertTextBox(): void {
        if (this.controller && this.isEnabled()) {
            this.controller.beginInsertTextBox();
        }
    }

    /**
     * Inserts a table on the current slide (Insert → Table).
     *
     * @param {number} rows - Row count
     * @param {number} columns - Column count
     * @returns {Promise.<boolean>} True when a table was added
     * @private
     */
    public insertTable(rows: number, columns: number): Promise<boolean> {
        if (this.controller && this.isEnabled()) {
            return this.controller.insertTable(rows, columns);
        }
        return Promise.resolve(false);
    }

    /**
     * Inserts or deletes a row or column of the table holding the caret (or the selected table), as one undo step.
     *
     * @param {string} operation - `insertRowAbove`, `insertRowBelow`, `insertColumnLeft`, `insertColumnRight`, `deleteRow`, `deleteColumn`
     * @returns {Promise.<boolean>} True when applied
     * @private
     */
    public changeTable(operation: TableOp): Promise<boolean> {
        if (this.controller && this.isEnabled()) {
            return this.controller.changeTable(operation);
        }
        return Promise.resolve(false);
    }

    /**
     * Adds a slide with a layout after the current one (New Slide).
     *
     * @param {string} layoutId - One of the nine layout ids
     * @returns {Promise.<boolean>} True when a slide was added
     * @private
     */
    public newSlide(layoutId: string): Promise<boolean> {
        return this.controller && this.isEnabled() ? this.controller.addSlide(layoutId) : Promise.resolve(false);
    }

    /**
     * Deletes a slide (Delete on a thumbnail). The last slide cannot be deleted.
     *
     * @param {number} index - Zero-based slide index
     * @returns {Promise.<boolean>} True when deleted
     * @private
     */
    public deleteSlide(index: number): Promise<boolean> {
        return this.controller && this.isEnabled() ? this.controller.deleteSlide(index) : Promise.resolve(false);
    }

    /**
     * Moves a slide (drag and drop or Ctrl+Shift+Arrow on the thumbnails).
     *
     * @param {number} from - Zero-based index now
     * @param {number} to - Zero-based index after the move
     * @returns {Promise.<boolean>} True when moved
     * @private
     */
    public moveSlide(from: number, to: number): Promise<boolean> {
        return this.controller && this.isEnabled() ? this.controller.moveSlide(from, to) : Promise.resolve(false);
    }

    /**
     * The notes pane built or removed its DOM: the notes editor attaches to it or lets go.
     *
     * @param {HTMLElement | null} pane - Pane root, null when removed
     * @param {HTMLElement | null} body - Pane body, null when removed
     * @returns {void}
     * @private
     */
    public onNotesDom(pane: HTMLElement | null, body: HTMLElement | null): void {
        if (!pane || !body) {
            if (this.notesEditor) {
                this.notesEditor.detach();
            }
            return;
        }
        if (!this.isEnabled() || !this.controller) {
            return;
        }
        if (!this.notesEditor) {
            this.notesEditor = new NotesEditor(this.createNotesHost());
        }
        this.notesEditor.attach(pane, body);
    }

    /**
     * The notes pane painted again: the caret is drawn over the new text.
     *
     * @returns {void}
     * @private
     */
    public onNotesPainted(): void {
        if (this.notesEditor) {
            this.notesEditor.restore();
        }
    }

    /**
     * @returns {NotesEditHost} Adapter that gives the notes editor its editor services
     */
    private createNotesHost(): NotesEditHost {
        return {
            currentSlideId: (): Promise<string | undefined> => this.createHostAdapter().getCurrentSlideId(),
            editNotes: (slideId: string, para: number, offset: number, args: Parameters<NotesEditHost['editNotes']>[3],
                        before: NotesSelection, after: NotesSelection, kind: string): Promise<boolean> =>
                this.controller ? this.controller.editNotes(slideId, para, offset, args, before, after, kind) : Promise.resolve(false),
            undo: (): Promise<void> => this.controller ? this.controller.undo() : Promise.resolve(),
            redo: (): Promise<void> => this.controller ? this.controller.redo() : Promise.resolve(),
            reloadNotes: (): Promise<void> => this.parent.reloadNotes(),
            selectionChanged: (): void => {
                if (this.controller) {
                    this.controller.notesSelectionChanged();
                }
            },
            toggleFormat: (letter: string): void => {
                if (this.controller) {
                    this.controller.toggleCharacterFormat(letter);
                }
            },
            activated: (): void => {
                if (this.controller && this.controller.selection.value.kind !== 'none') {
                    this.controller.selection.clear();
                }
            },
            announce: (message: string): void => this.parent.announce(message),
            localize: (key: string): string => this.parent.getLocalizedText(key),
            openFontDialog: (): void => this.parent.openFontDialog(),
            openParagraphDialog: (): void => this.parent.openParagraphDialog(),
            locale: (): string | undefined => this.parent.locale,
            isRtl: (): boolean => !!this.parent.enableRtl,
            isTextSelectionEnabled: (): boolean => this.parent.enableTextSelection !== false,
            isCopyEnabled: (): boolean => this.parent.enableCopy !== false
        };
    }

    /**
     * `enableTextSelection` turned off: any text or notes range collapses to a caret (the shape stays selected).
     *
     * @returns {void}
     * @private
     */
    public collapseTextRanges(): void {
        if (this.controller) {
            this.controller.collapseTextSelection();
        }
        if (this.notesEditor) {
            this.notesEditor.collapseSelection();
        }
    }

    /**
     * The text editing session, or null until the overlay exists.
     *
     * @returns {TextEditController | null} The session
     * @private
     */
    public getController(): TextEditController | null {
        return this.controller;
    }

    /**
     * Shows the slide with the given id (undo can restore a selection on another slide).
     *
     * @param {string} slideId - Slide part name
     * @returns {Promise.<void>} Resolves when the slide is painted
     */
    private async showSlide(slideId: string): Promise<void> {
        const host: DocumentHost | null = this.parent.getDocumentHost();
        if (!host) {
            return;
        }
        const index: number = await host.query((presentation: Presentation): number => {
            for (let i: number = 0; i < presentation.slides.length; i++) {
                if (presentation.slides[i].partName === slideId) {
                    return i;
                }
            }
            return -1;
        });
        if (index >= 0 && index !== this.parent.slideIndex) {
            this.parent.goToSlide(index);
            await this.parent.renderCurrentSlide();
        }
    }

    /**
     * Refreshes the thumbnails of the edited slides shortly after the last edit, so typing does not repaint on every key.
     *
     * @param {number} slideIndex - Slide that was edited
     * @param {string} shapeId - Shape that was edited
     * @returns {void}
     */
    private scheduleThumbnailRefresh(slideIndex: number, shapeId?: string): void {
        const edited: string[] = this.staleShapes[slideIndex] || (this.staleShapes[slideIndex] = []);
        if (shapeId !== undefined && edited.indexOf(shapeId) < 0) {
            edited.push(shapeId);
        }
        if (this.staleSlides.indexOf(slideIndex) < 0) {
            this.staleSlides.push(slideIndex);
        }
        if (this.thumbnailTimer) {
            this.thumbnailTimer.dispose();
        }
        this.thumbnailTimer = this.scope.timeout((): void => {
            this.thumbnailTimer = null;
            const stale: number[] = this.staleSlides;
            const shapes: { [slide: number]: string[] } = this.staleShapes;
            this.staleSlides = [];
            this.staleShapes = {};
            stale.forEach((index: number): void => {
                void this.parent.refreshThumbnail(index, shapes[index] || []);
            });
        }, THUMBNAIL_DEBOUNCE_MS);
    }

    /**
     * @returns {TextEditHost} Adapter that gives the session its editor services
     */
    private createHostAdapter(): TextEditHost {
        return {
            getDocumentHost: (): DocumentHost | null => this.parent.getDocumentHost(),
            getCurrentSlideId: (): Promise<string | undefined> => {
                const host: DocumentHost | null = this.parent.getDocumentHost();
                const index: number = this.parent.slideIndex;
                return host ? host.query((presentation: Presentation): string | undefined => {
                    const slide: Slide | undefined = presentation.slides[index];
                    return slide ? slide.partName : undefined;
                }) : Promise.resolve(undefined);
            },
            renderCurrentSlide: (): Promise<void> => this.parent.renderCurrentSlide(),
            renderEditedShape: (shapeId: string): Promise<void> => this.parent.renderEditedShape(shapeId),
            renderEditedTable: (shapeId: string): Promise<void> => this.parent.renderEditedTable(shapeId),
            showSlide: (slideId: string): Promise<void> => this.showSlide(slideId),
            getScale: (): number => this.parent.getSlideDisplayScale(),
            isTextSelectionEnabled: (): boolean => this.parent.enableTextSelection !== false,
            isCopyEnabled: (): boolean => this.parent.enableCopy !== false,
            requestThumbnailRefresh: (shapeId?: string): void => this.scheduleThumbnailRefresh(this.parent.slideIndex, shapeId),
            getSlideSize: (): { width: number; height: number } => ({ width: this.parent.slideWidthPt, height: this.parent.slideHeightPt }),
            formatStateChanged: (): void => this.parent.onEditingFormatChanged(),
            announce: (message: string): void => this.parent.announce(message),
            localize: (key: string, ...args: string[]): string => this.parent.getLocalizedText(key, ...args),
            getNotesSelection: (): NotesSelection | undefined => this.notesEditor ? this.notesEditor.currentSelection : undefined,
            getNotesParagraphText: (para: number): string => this.notesEditor ? this.notesEditor.paragraphText(para) : '',
            structureChanged: (focusPartName?: string): Promise<void> => this.parent.afterStructureChange(focusPartName),
            notesChanged: async (selection?: NotesSelection): Promise<void> => {
                await this.parent.reloadNotes();
                if (this.notesEditor) {
                    this.notesEditor.restore(selection);
                }
            }
        };
    }

    /**
     * Hit index of the painted slide: shape and text positions from layout data.
     *
     * @returns {HitIndex} The index
     * @private
     */
    public getHitIndex(): HitIndex {
        return this.hitIndex;
    }

    /**
     * Editor-scope resource store. Components created by later editing tasks
     * register their listeners, timers and child scopes here.
     *
     * @returns {DisposableStore} The editor scope
     * @private
     */
    public getScope(): DisposableStore {
        return this.scope;
    }

    /**
     * Ends any active edit and releases the editing scope. Idempotent; called
     * by `ModuleLoader.clean()` on refresh, on runtime disable and on destroy.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.scope.dispose();
    }
}
