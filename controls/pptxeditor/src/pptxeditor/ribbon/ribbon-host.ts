/**
 * Ribbon host contract and internal constants.
 *
 * @module @syncfusion/ej2-pptxeditor/ribbon/ribbon-host
 */

import { FormatProps, ParagraphProps } from '../editing/commands/format-commands';
import { FormatState } from '../editing/formatting/format-state';
import { SelectionFontState } from '../semantic/semantic-clipboard';
import { RibbonLayoutMode } from './types';

/**
 * Host contract implemented by {@link PptxEditor}.
 * Keeps File/Home actions on the editor so the ribbon and other chrome share one path.
 * @private
 */
export interface RibbonHost {
    /** Whether the shell is rendered right-to-left. */
    readonly enableRtl?: boolean;
    /** Editor root element. */
    readonly element: HTMLElement;
    /** Current EJ2 locale used for ribbon text. */
    readonly locale?: string;
    /** Explicit presentation file name, if set. */
    fileName: string | undefined;
    /** Document path or URL. */
    documentPath: string | undefined;
    /** In-memory PPTX content, if set. */
    documentContent: ArrayBuffer | undefined;
    /** When false, download controls are disabled. */
    enableDownload: boolean;
    /** When false, print controls are disabled. */
    enablePrint: boolean;
    /** When false, Home Copy is disabled. Default true. */
    enableCopy: boolean;
    /** When true, Home Undo is enabled. Default false until history exists. */
    canUndo: boolean;
    /** When true, Home Redo is enabled. Default false until history exists. */
    canRedo: boolean;
    /** Current zoom percentage (10–400). */
    zoom: number;
    /** Public ribbon layout property. */
    ribbonLayout: RibbonLayoutMode | string;
    /**
     * Downloads the presentation; a file extension (`pptx`, `potx`, `pptm`, `potm`) exports it converted to that format.
     */
    download(format?: string): void;
    /** Opens the print workflow. */
    print(): void;
    /** Opens a presentation from a local File (device picker). */
    openFromFile(file: File): void;
    /** Opens a presentation from a URL string. */
    openFromUrl(url: string): void;
    /** Copies the selected slide text to the clipboard (no-op without a selection). */
    copySelection(): void;
    /**
     * Whether slide text is currently selected. Optional; when absent Home Copy
     * stays enabled. When `false`, Home Copy is disabled (PowerPoint behaviour).
     */
    hasSlideTextSelection?: boolean;
    /**
     * Character formatting of the selected slide text, aggregated like PowerPoint's
     * Font group, or `undefined` when no text is selected. Optional.
     */
    getSelectionFontState?(): SelectionFontState | undefined;
    /** Undo last editor history action (MVP may announce unavailable). */
    undo(): void;
    /** Redo last undone editor history action. */
    redo(): void;
    /** Opens Find entry (MVP prompt; full search deferred). */
    openFind(): void;
    /** When true, slideshow start buttons are enabled. Default true when presentation loaded. */
    canStartSlideShow?: boolean;
    /** Starts slideshow playback from slide 1. */
    startSlideShowFromBeginning(): void;
    /** Starts slideshow playback from current slide index. */
    startSlideShowFromCurrent(): void;
    /** Exits slideshow playback and returns to normal viewing. */
    exitSlideShow(): void;
    /** Sets zoom percentage (clamped to 10–400). */
    setZoom(percent: number): void;
    /** Increases zoom by one step. */
    zoomIn(): void;
    /** Decreases zoom by one step. */
    zoomOut(): void;
    /** Fit whole slide in the view area (MVP entry; layout deferred). */
    fitToWindow(): void;
    /** Fit slide width in the view area (MVP entry; layout deferred). */
    fitWidth(): void;
    /** Sets zoom to 100%. */
    zoomTo100(): void;
    /** Enters default reading / normal view mode. */
    setReadingView(): void;
    /** Opens presenter view entry (MVP deferred). */
    startPresenterView(): void;
    /** Toggles fullscreen on the editor root. */
    toggleFullscreen(): void;
    /** Returns whether the editor root is fullscreen. */
    isFullscreen(): boolean;
    /** Exits fullscreen when the editor is the fullscreen element. */
    exitFullscreen(): void;
    /** Opens the Keyboard Shortcuts help dialog. */
    openKeyboardShortcuts(): void;
    /** Opens the About PowerPoint Editor dialog (version and license). */
    openAbout(): void;
    /** Opens the Zoom dialog (fit options, presets and a custom percentage). */
    openZoomDialog?(): void;
    /** Whether the Notes Pane is currently shown. */
    notesPaneVisible?: boolean;
    /** Toggles the Notes Pane. */
    toggleNotesPane?(): void;
    /**
     * Whether the left thumbnail panel is expanded.
     * Optional until thumbnail chrome is mounted; View Show uses this when present.
     */
    isThumbnailPanelVisible?(): boolean;
    /**
     * Expands or collapses the left thumbnail panel (chevron / View → Show).
     * Optional until thumbnail chrome is mounted.
     */
    setThumbnailPanelVisible?(visible: boolean): void;
    /** Optional status announce via the editor live region. */
    announce?(message: string): void;
    /**
     * Whether the injectable ThumbnailView module is attached.
     * Optional; assumed `true` when absent (non-editor hosts). When `false`,
     * View → Show → Thumbnails is disabled because the feature cannot mount.
     */
    hasThumbnailModule?: boolean;
    /**
     * Whether the injectable Magnification module is attached.
     * Optional; assumed `true` when absent (non-editor hosts). When `false`,
     * View → Zoom controls are disabled because zoom is inert.
     */
    hasMagnificationModule?: boolean;
    /** Whether the slide is currently in fit-to-window mode (optional; defaults to true). */
    isFitToWindowActive?: boolean;
    /**
     * Whether the injectable SlideShow module is attached.
     * Optional; assumed `true` when absent (non-editor hosts). When `false`,
     * Slide Show tab start buttons are disabled.
     */
    hasSlideShowModule?: boolean;
    /**
     * Whether the injectable Print module is available.
     * File → Print is included only when this and `enablePrint` are `true`.
     * When `false` or absent, the Print command is omitted.
     */
    hasPrintModule?: boolean;
    /**
     * Whether the injectable Editor module is attached and editing is enabled. The ribbon has the same tabs, groups
     * and commands either way; when this is not `true` the editing commands are shown disabled (read-only mode).
     */
    hasEditingModule?: boolean;
    /** Whether a slide is shown that can receive new shapes (Insert → Shapes is disabled otherwise). */
    canInsertShapes?: boolean;
    /** Starts placing a new text box: the next press-and-drag (or click) on the slide creates it. */
    insertTextBox?(): void;
    /** Starts placing a preset shape (id from the preset list). */
    insertShape?(presetId: string): void;
    /** Creates a new, blank presentation (one Title slide) and shows it in place of the current one (File → New). */
    newPresentation?(): void;
    /** Adds a new slide after the current one with the given layout id (the default layout when omitted). */
    newSlide?(layoutId?: string): void;
    /** Inserts a table of the given size on the current slide. */
    insertTable?(rows: number, columns: number): void;
    /** Opens the file picker and inserts the chosen image as a picture. */
    pickPicture?(): void;
    /** Applies character formatting to the selection (editing). */
    applyFont?(props: FormatProps): void;
    /** Applies paragraph formatting to the selection (editing). */
    applyParagraphFormat?(props: ParagraphProps): Promise<boolean>;
    /** Formatting of the selection, `mixed` where it differs (editing). */
    getFormatState?(): FormatState | undefined;
    /** Whether the editing selection can be copied or cut (text range or object). */
    canCopyEditing?: boolean;
    /** Whether the editing selection can be cut (not limited by `enableCopy`). */
    canCutEditing?: boolean;
    /** Cuts the editing selection to the clipboard. */
    cutSelection?(): void;
    /** Pastes from the system clipboard into the editing selection. */
    pasteFromClipboard?(): void;
}

/**
 * Placeholder text for Info fields not yet wired to OOXML metadata.
 * @private
 */
export const RIBBON_INFO_PLACEHOLDER: string = '—';
