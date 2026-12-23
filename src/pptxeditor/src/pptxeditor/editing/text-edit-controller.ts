/**
 * Text editing session: pointer, keyboard and input-proxy handling for one slide
 * (plan sections 2.2 and 4.2).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * - Pointer input is captured by the hit surface and resolved from layout data.
 * - Text is typed into a hidden textarea (the input proxy) that follows the caret;
 *   characters come from `beforeinput`/`input`/composition events, never from `keydown`.
 * - Every change is a `text.edit` command run through the command runner, so each
 *   action is one atomic, undoable history step. Actions run one at a time in order.
 * - After a change the slide is repainted from the edited model and the caret is
 *   drawn from the fresh layout.
 */

import { Presentation, Shape, Slide, TextBoxLayout } from '@syncfusion/ej2-pptx';
import { CommandRunner } from './commands/command-runner';
import { CommandResult, JsonValue } from './commands/command-types';
import { History, HistoryStep } from './commands/history';
import {
    addPictureHandler, addPresetHandler, addTextBoxHandler, autofitHandler, createAddPictureCommand, createAddPresetCommand,
    createAddTextBoxCommand, createAutofitCommand, createReplacePictureCommand, replacePictureHandler,
    createDeleteShapeCommand, createLineEndsCommand, createPasteCommand, createShapeTransformCommand, deleteShapeHandler,
    exportFragments, lastShapeIds, lineEndsHandler, pasteHandler, readBox, shapeTransformHandler, topmostShapeId, writeBox
} from './commands/shape-commands';
import { dragBounds, findPreset, insertedWithoutFill, ShapePreset } from './shapes/preset-list';
import { connectorPreviewPath, PreviewPath, presetPreviewShape } from './shapes/preset-preview';
import {
    createNotesParagraphFormatCommand, createNotesTextFormatCommand, createParagraphFormatCommand, createTextFormatCommand,
    FormatProps, FormatRange, paragraphFormatHandler, ParagraphProps, textFormatHandler
} from './commands/format-commands';
import { FormatState, readCellFormatState, readFormatState, readNotesFormatState } from './formatting/format-state';
import { PreparedImage, pictureSizeOnSlide, prepareImage } from './images/image-import';
import {
    addTableHandler, cellEditHandler, createAddTableCommand, createCellEditCommand, createRowHeightCommand,
    createTableStructureCommand, readTableFacts, rowHeightHandler, tableStructureHandler, TableFacts, TableOp
} from './commands/table-commands';
import {
    caretClientRect, CaretBox, CellPoint, CellRef, cellAtPoint, findCell, nextWordStart, paragraphLength, paragraphsOf, cellParagraphText,
    pointInCell, previousWordStart, rangeClientRects, RectBox, wordAt
} from './tables/table-dom';
import { createTextEditCommand, TextEditArgs, textEditHandler } from './commands/text-commands';
import {
    addSlideHandler, createAddSlideCommand, createDeleteSlideCommand, createMoveSlideCommand, deleteSlideHandler, moveSlideHandler
} from './commands/slide-commands';
import { createNotesEditCommand, notesEditHandler } from './commands/notes-commands';
import { slideIndexOf } from './commands/structural';
import { NotesEditArgs, NotesSelection } from './notes/notes-editor';
import { resolveWordAtCaret, WordRange } from './formatting/word-at-caret';
import { steppedSize } from './formatting/font-steps';
import { DocumentHost } from './document-host';
import {
    CLIPBOARD_MIME, CLIPBOARD_VERSION, ClipboardPayload, encodePayload, payloadToHtml, PastedContent, readPasted, textPayload
} from './clipboard/clipboard-payload';
import { FIT_STEPS, fits, needsHeightChange, nearestStep } from './autofit';
import { findShape } from './commands/shape-commands';
import { emptyLineTop, HitIndex, lineEndPoints, ShapeBounds, ShapeHit } from './interaction/hit-index';
import { InteractionLayer, SlidePoint } from './interaction/interaction-layer';
import { SelectionUi } from './interaction/selection-ui';
import { DisposableStore, IDisposable } from './lifecycle/disposable-store';
import { Selection, SelectionState, TextPosition, TextSelection } from './selection-state';
import { CaretMove, CaretPosition, moveCaret, nextWordOffset, paragraphCount, paragraphText, previousWordOffset } from './text-navigation';
import { caretRectAt } from './text-hit-test';
import { orderPositions } from './text-selection-geometry';

/** Row height of a new table in points (0.4 in: one 18 pt line plus the default cell margins). */
const TABLE_ROW_PT: number = 28.8;
/** Blink period of the cell caret, as for the text caret. */
const CELL_BLINK_MS: number = 530;
/** A painted row this much taller than its stored height is stored taller, in points. */
const ROW_GROW_TOLERANCE_PT: number = 0.5;
/** Presses closer together than this in time and distance count as a double or triple click. */
const MULTI_CLICK_MS: number = 500;
const MULTI_CLICK_PX: number = 5;
/** Edits closer together than this, continuing at the caret, share one undo step. */
const COALESCE_MS: number = 1000;
/** Step of repeated pastes of the same copy on one slide, in points. */
const PASTE_OFFSET_PT: number = 12;
/** CSS pixels per point. */
const PX_PER_POINT: number = 96 / 72;
/** Width of the border zone that starts a move, in screen pixels. */
const MOVE_BORDER_PX: number = 6;
/** Upper bound of the border zone, in points. */
const MOVE_BORDER_MAX_PT: number = 4;
/** How far inside the box edge a press still grabs the border, in points. */
const MOVE_INNER_PT: number = 0.5;
/** Pointer travel before a press becomes a move, in points. */
const MOVE_THRESHOLD_PT: number = 2;
/** Arrow-key nudge distance in points; Ctrl uses the fine step. */
const NUDGE_PT: number = 6;
const NUDGE_FINE_PT: number = 0.75;

/**
 * @param {string} shapeId - Shape id
 * @returns {string} Selector for the slide's own elements of a shape (layout and master shapes reuse ids)
 */
function slideShapeSelector(shapeId: string): string {
    return '[data-shape-id="' + shapeId + '"]:not([data-source="master"]):not([data-source="layout"])';
}

interface ResizeRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

interface ResizeGesture {
    readonly slideId: string;
    readonly shapeId: string;
    readonly handle: string;
    readonly startX: number;
    readonly startY: number;
    /** Direct box when the gesture began; undefined until the document answers. */
    orig: ResizeRect | undefined;
    current: ResizeRect | undefined;
    /** Box the painted outline currently has before any preview scale; moves when the slide is repainted mid-drag. */
    outlineBase: ResizeRect | undefined;
    active: boolean;
    painting: boolean;
}

/** Handle hit size in screen pixels (mouse and touch). */
const HANDLE_HIT_PX: number = 7;
const HANDLE_HIT_TOUCH_PX: number = 22;
/** Upper bound of the mouse handle hit zone, in points. */
const HANDLE_HIT_MAX_PT: number = 6;
/** Smallest box a resize can make, in points. */
const MIN_RESIZE_PT: number = 8;
const RESIZE_CURSORS: { [handle: string]: string } = {
    'line-start': 'crosshair', 'line-end': 'crosshair', nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize'
};

/** A format waiting for the next typed text at a caret. */
interface PendingFormat {
    readonly slideId: string;
    readonly shapeId: string;
    readonly para: number;
    readonly offset: number;
    readonly props: FormatProps;
    /** Table cell the caret is in, when the format waits there. */
    readonly cell?: { readonly row: number; readonly column: number };
}

/** One empty placeholder with the style its prompt is drawn in (plain data read from the document). */
interface PromptRow {
    readonly id: string;
    readonly text: string;
    readonly align: string;
    readonly color: string;
    readonly fontName: string | undefined;
    readonly sizePt: number;
    readonly bold: boolean;
    readonly italic: boolean;
    /** Bullet glyph when the first paragraph is bulleted. */
    readonly bullet: string | undefined;
    readonly firstLineIndent: number;
    readonly leftIndent: number;
    readonly isBulleted: boolean;
}

/**
 * Reads how the prompt of an empty placeholder is styled (the style its text will have).
 *
 * @param {Slide} slide - Slide of the placeholder
 * @param {Shape} shape - Empty placeholder
 * @param {string} text - Prompt text
 * @returns {PromptRow} Prompt and its style
 */
function readPromptRow(slide: Slide, shape: Shape, text: string): PromptRow {
    const paragraph: ReturnType<Slide['resolveParagraphFormat']> = slide.resolveParagraphFormat(shape, 0);
    let color: string = '#000000';
    let fontName: string | undefined;
    let sizePt: number = 0;
    let bold: boolean = false;
    let italic: boolean = false;
    try {
        const body: Shape['textBody'] = shape.textBody;
        if (body) {
            const effective: ReturnType<Slide['resolveTextFormatting']> = slide.resolveTextFormatting(shape, body.getTextSpan(0, 0, 0, 0));
            color = effective.color !== 'mixed' && effective.color.rgb ? effective.color.rgb : color;
            fontName = typeof effective.fontName === 'string' && effective.fontName !== 'mixed' ? effective.fontName : undefined;
            sizePt = typeof effective.fontSize === 'number' ? effective.fontSize : 0;
            bold = effective.bold === true;
            italic = effective.italic === true;
        }
    } catch (error) {
        // the prompt then keeps the defaults above
    }
    const bullet: string | undefined = paragraph.isBulleted ?
        (paragraph.bullet.kind === 'character' && paragraph.bullet.character ? paragraph.bullet.character : '\u2022') : undefined;
    return {
        id: shape.id, text, align: paragraph.horizontalAlignment, color, fontName, sizePt, bold, italic, bullet,
        firstLineIndent: paragraph.firstLineIndent, leftIndent: paragraph.leftIndent, isBulleted: paragraph.isBulleted
    };
}

/**
 * The pointer while a shape or text box is placed: a thin black plus (+) with a white halo so it also shows on dark fills, as in
 * PowerPoint. Falls back to the system cross where custom cursors are not supported.
 */
const INSERT_CURSOR: string = 'url("data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="25" height="25" viewBox="0 0 25 25">' +
    '<path d="M12.5 1v23M1 12.5h23" stroke="#fff" stroke-width="3" fill="none"/>' +
    '<path d="M12.5 2v21M2 12.5h21" stroke="#000" stroke-width="1" fill="none"/></svg>') + '") 12 12, crosshair';

/** What a format or paragraph command applies to. */
interface FormatTarget {
    /** True when the target is the notes of the slide (there is no shape then). */
    readonly notes?: boolean;
    readonly slideId: string;
    readonly shapeId: string;
    readonly range: FormatRange | null;
    readonly first: number;
    readonly last: number;
    readonly caret: TextPosition | undefined;
    /** The word a collapsed caret is inside (the character commands and the state then use it instead of the caret). */
    readonly word?: FormatRange;
    /** Table cell the range is in (the shape is then the table). */
    readonly cell?: { readonly row: number; readonly column: number };
}

/** The caret inside a table cell (plain data). */
interface CellCaret {
    readonly slideId: string;
    readonly shapeId: string;
    readonly row: number;
    readonly column: number;
    /** Focus end of the selection (where the caret is). */
    readonly para: number;
    /** Focus offset. */
    readonly offset: number;
    /** Where the selection started; equal to the focus for a plain caret. */
    readonly anchorPara: number;
    /** Anchor offset. */
    readonly anchorOffset: number;
}

/** A selected range inside a cell, ordered. */
interface CellRange {
    readonly start: CellPoint;
    readonly end: CellPoint;
    readonly collapsed: boolean;
}

interface LastCellEdit {
    readonly kind: string;
    readonly key: string;
    readonly at: number;
    readonly depth: number;
    readonly para: number;
    readonly offset: number;
}

/**
 * @param {CellCaret} caret - A cell caret
 * @returns {string} Identity of its cell
 */
function cellKey(caret: CellCaret): string {
    return caret.slideId + '|' + caret.shapeId + '|' + caret.row + '|' + caret.column;
}

interface LastNotesEdit {
    readonly kind: string;
    readonly slideId: string;
    readonly at: number;
    readonly depth: number;
    readonly para: number;
    readonly offset: number;
}

interface LastEdit {
    readonly kind: string;
    readonly shapeId: string;
    readonly slideId: string;
    readonly at: number;
    readonly end: TextPosition;
    readonly depth: number;
}

interface LineDrag {
    readonly slideId: string;
    readonly shapeId: string;
    readonly which: 'start' | 'end';
    /** The end that stays put. */
    readonly fixed: number[];
    current: number[];
    active: boolean;
    preview: HTMLElement | undefined;
}

interface InsertGesture {
    readonly startX: number;
    readonly startY: number;
    x: number;
    y: number;
    width: number;
    height: number;
    endX: number;
    endY: number;
    active: boolean;
    preview: HTMLElement | undefined;
}

/** Size of a shape (or length of a line) made by a plain click, in points. */
const CLICK_SHAPE_PT: number = 100;
/** Size of a text box made by a plain click, in points (about one line of 18 pt text). */
const CLICK_BOX_WIDTH_PT: number = 180;
const CLICK_BOX_HEIGHT_PT: number = 36;
/** Pointer travel before a press becomes a drawn box, in points. */
const DRAW_THRESHOLD_PT: number = 4;
/** Smallest drawn box side, in points. */
const MIN_BOX_PT: number = 12;

interface MoveGesture {
    readonly slideId: string;
    readonly shapeId: string;
    readonly startX: number;
    readonly startY: number;
    dx: number;
    dy: number;
    active: boolean;
    /** The press began on an already selected shape, so releasing without moving puts the caret there. */
    readonly clickThrough: boolean;
}

/**
 * What the controller needs from the editor.
 *
 * @private
 */
export interface TextEditHost {
    /**
     * Editable document, or null while none is loaded or editing was off at load.
     *
     * @returns {DocumentHost | null} The host
     */
    getDocumentHost(): DocumentHost | null;

    /**
     * Part name of the slide currently shown.
     *
     * @returns {Promise.<string | undefined>} Slide id
     */
    getCurrentSlideId(): Promise<string | undefined>;

    /**
     * Repaints the current slide from the document.
     *
     * @returns {Promise.<void>} Resolves when painted
     */
    renderCurrentSlide(): Promise<void>;

    /**
     * Repaints only one edited shape of the current slide.
     *
     * @param {string} shapeId - Shape id
     * @returns {Promise.<void>} Resolves when painted
     */
    renderEditedShape(shapeId: string): Promise<void>;
    renderEditedTable(shapeId: string): Promise<void>;

    /**
     * Shows the slide with the given id.
     *
     * @param {string} slideId - Slide part name
     * @returns {Promise.<void>} Resolves when the slide is painted
     */
    showSlide(slideId: string): Promise<void>;

    /**
     * Current display scale.
     *
     * @returns {number} Scale
     */
    getScale(): number;

    /**
     * Live value of the host's `enableTextSelection`; text ranges are only created while it is not false.
     *
     * @returns {boolean} True when text may be selected
     */
    isTextSelectionEnabled?(): boolean;

    /**
     * Live value of the host's `enableCopy`; Copy does nothing while it is false (Cut is unaffected).
     *
     * @returns {boolean} True when Copy is allowed
     */
    isCopyEnabled?(): boolean;

    /**
     * The document changed: refresh slide thumbnails (debounced by the host).
     *
     * @param {string} shapeId - Shape that changed, when known
     * @returns {void}
     */
    requestThumbnailRefresh(shapeId?: string): void;

    /**
     * Slide size in points (optional: absent in tests, which then get a 960 x 540 slide).
     *
     * @returns {{ width: number; height: number }} Size
     */
    getSlideSize?(): { width: number; height: number };

    /**
     * The slide list changed (a slide was added, deleted or moved, or such a step was undone or redone): rebuild the slide strip and show a slide.
     *
     * @param {string} focusPartName - Part name of the slide to show
     * @returns {Promise.<void>} Resolves when the strip and the main slide are up to date
     */
    structureChanged?(focusPartName?: string): Promise<void>;

    /**
     * The notes of a slide changed through an edit, an undo or a redo: paint the notes pane again and place the caret.
     *
     * @param {NotesSelection | undefined} selection - Caret to restore, when the step names one
     * @returns {Promise.<void>} Resolves when painted
     */
    notesChanged?(selection?: NotesSelection): Promise<void>;

    /**
     * The selection (or caret) in the notes pane, when one is active; character and paragraph formatting then apply to it.
     *
     * @returns {NotesSelection | undefined} The notes selection
     */
    getNotesSelection?(): NotesSelection | undefined;

    /**
     * The painted text of a notes paragraph (used to find the word at the caret).
     *
     * @param {number} para - Paragraph index
     * @returns {string} The text, empty when there is no such paragraph
     */
    getNotesParagraphText?(para: number): string;

    /**
     * The formatting state of the selection changed (optional: absent in tests).
     *
     * @returns {void}
     */
    formatStateChanged?(): void;

    /**
     * Says something through the editor's live region (optional: absent in tests).
     *
     * @param {string} message - Text to announce
     * @returns {void}
     */
    announce?(message: string): void;

    /**
     * Localized text for a key (optional: absent in tests, which then get the key's English default).
     *
     * @param {string} key - Localization key
     * @param {Array.<string>} args - Placeholder values
     * @returns {string} Text
     */
    localize?(key: string, ...args: string[]): string;
}

/**
 * The text editing session of one interaction layer.
 *
 * @private
 */
export class TextEditController implements IDisposable {
    /** Current selection. */
    public readonly selection: SelectionState = new SelectionState();

    private readonly host: TextEditHost;
    private readonly layer: InteractionLayer;
    private readonly hitIndex: HitIndex;
    private readonly scope: DisposableStore;
    private readonly ui: SelectionUi;
    private readonly proxy: HTMLTextAreaElement;
    private slideId: string | undefined;
    private runtimeHost: DocumentHost | null = null;
    private runner: CommandRunner | null = null;
    private history: History | null = null;
    private queue: Promise<void> = Promise.resolve();
    private composing: boolean = false;
    private dragging: boolean = false;
    private moving: MoveGesture | undefined;
    private pressOpen: boolean = false;
    private pendingFormat: PendingFormat | undefined;
    /** Fill of the shape being placed (the theme's first accent colour; the Office blue until it is read). */
    private insertFill: string = '#4472C4';
    private formatCache: FormatState | undefined;
    private formatTimer: IDisposable | undefined;
    private batchOpen: boolean = false;
    private batchFirst: boolean = false;
    private docId: string = 'doc-' + Math.random().toString(36).slice(2);
    private lastEdit: LastEdit | undefined;
    private lastNotesEdit: LastNotesEdit | undefined;
    private lastPress: { at: number; x: number; y: number; count: number } | undefined;
    private clicks: number = 1;
    private cellCaret: CellCaret | null = null;
    private lastCellEdit: LastCellEdit | undefined;
    private cellCaretElement: HTMLElement | null = null;
    private cellRectElements: HTMLElement[] = [];
    private cellBlink: IDisposable | null = null;
    private cellDrag: { shapeId: string; row: number; column: number } | undefined;
    private fragmentKey: string = '';
    private fragmentCopy: { fragments: string[]; text: string } | undefined;
    private pasteRun: { key: string; count: number; slideId: string } | undefined;
    /** Text boxes made in this session, by slide id: PowerPoint removes one that is left empty. */
    private readonly madeBoxes: { [slideId: string]: string[] } = {};
    private placedAtDepth: { [shapeId: string]: number } = {};
    private lastShape: { slideId: string; shapeId: string } | undefined;
    private resizing: ResizeGesture | undefined;
    private draggingLine: LineDrag | undefined;
    private announcedKey: string = 'none';
    private mirror: HTMLElement | undefined;
    private prompts: HTMLElement | undefined;
    private promptTimer: IDisposable | undefined;
    private mirrorTimer: IDisposable | undefined;
    private shapeLabel: string = '';
    private inserting: InsertGesture | undefined;
    private insertPreset: ShapePreset | undefined;
    private insertArmed: boolean = false;
    /** Called after the undo/redo availability may have changed. */
    public onHistoryChange: (() => void) | undefined;
    private xHint: number | undefined;
    private commandCounter: number = 0;

    /**
     * Creates the session and starts listening.
     *
     * @param {TextEditHost} host - Editor services
     * @param {InteractionLayer} layer - Overlay to listen on and draw into
     * @param {HitIndex} hitIndex - Hit index with the painted layouts
     * @param {DisposableStore} parentScope - Scope that owns the session
     */
    public constructor(host: TextEditHost, layer: InteractionLayer, hitIndex: HitIndex, parentScope: DisposableStore) {
        this.host = host;
        this.layer = layer;
        this.hitIndex = hitIndex;
        this.scope = parentScope.createChild('text-edit');
        this.ui = new SelectionUi(layer, hitIndex, (): number => host.getScale(), this.scope);
        this.proxy = this.createProxy();
        this.scope.addCallback((): void => {
            if (this.proxy.parentNode) {
                this.proxy.parentNode.removeChild(this.proxy);
            }
        });
        this.attach();
    }

    /**
     * Whether a selection exists, so keyboard input belongs to editing and not to slide navigation.
     *
     * @returns {boolean} True while something is selected
     */
    public get isCapturingKeys(): boolean {
        return this.selection.value.kind !== 'none';
    }

    /**
     * Whether undo is possible.
     *
     * @returns {boolean} Undo availability
     */
    public get canUndo(): boolean {
        return !!this.liveHistory() && !!this.history && this.history.canUndo;
    }

    /**
     * Whether redo is possible.
     *
     * @returns {boolean} Redo availability
     */
    public get canRedo(): boolean {
        return !!this.liveHistory() && !!this.history && this.history.canRedo;
    }

    /**
     * Label of the newest undo step, if any.
     *
     * @returns {string | undefined} Label
     */
    public get canCopy(): boolean {
        return this.canCut && this.copyOn();
    }

    /**
     * Whether Cut applies (a text range, a cell range or a selected object); not limited by `enableCopy`.
     *
     * @returns {boolean} True when Cut applies
     */
    public get canCut(): boolean {
        if (this.cellCaret) {
            return this.cellSelectedLines() !== undefined;
        }
        const current: Selection = this.selection.value;
        return current.kind === 'object' || (current.kind === 'text' && !this.isCollapsed(current));
    }

    /**
     * Label of the newest undo step, if any.
     *
     * @returns {string | undefined} Label
     */
    public get undoLabel(): string | undefined {
        return this.liveHistory() && this.history ? this.history.lastLabel : undefined;
    }

    /**
     * Puts the caret in a shape's text (used by tests and by "add text box").
     *
     * @param {string} shapeId - Shape id
     * @param {number} para - Paragraph index
     * @param {number} offset - Offset
     * @returns {Promise.<void>} Resolves when the caret is shown
     */
    public async placeCaret(shapeId: string, para: number, offset: number): Promise<void> {
        const slideId: string | undefined = await this.currentSlideId();
        if (slideId !== undefined) {
            this.selection.selectText(slideId, shapeId, { para, offset });
            this.afterSelectionChange();
        }
    }

    /**
     * Types text at the caret, replacing any selected text. Line breaks become paragraph breaks.
     *
     * @param {string} text - Text to insert
     * @returns {Promise.<void>} Resolves when the edit is applied and painted
     */
    public type(text: string): Promise<void> {
        return this.enqueue(async (): Promise<void> => {
            const parts: string[] = text.split(/\r\n|\r|\n/);
            for (let index: number = 0; index < parts.length; index++) {
                if (index > 0) {
                    await this.editSelection({ paragraphBreak: true });
                }
                if (parts[index].length > 0) {
                    await this.editSelection({ text: parts[index] });
                }
            }
        });
    }

    /**
     * Inserts text as ONE undo step, however many paragraphs it has (paste).
     *
     * @param {string} text - Text; line breaks become paragraph breaks
     * @returns {Promise.<void>} Resolves when applied
     */
    public insertAsOneStep(text: string): Promise<void> {
        return this.enqueue(async (): Promise<void> => {
            this.batchOpen = true;
            this.batchFirst = true;
            try {
                const parts: string[] = text.split(/\r\n|\r|\n/);
                for (let index: number = 0; index < parts.length; index++) {
                    if (index > 0) {
                        await this.editSelection({ paragraphBreak: true });
                    }
                    if (parts[index].length > 0) {
                        await this.editSelection({ text: parts[index] });
                    }
                }
            } finally {
                this.batchOpen = false;
                this.batchFirst = false;
            }
        });
    }

    /**
     * What a copy of the current selection would carry, or undefined when nothing is copyable.
     *
     * @returns {ClipboardPayload | undefined} Payload
     */
    public copyPayload(cut: boolean = false): ClipboardPayload | undefined {
        if (!cut && !this.copyOn()) {
            return undefined;
        }
        if (this.cellCaret) {
            // Text selected inside a table cell: just that text (never the whole table).
            const picked: string[] | undefined = this.cellSelectedLines();
            return picked ? textPayload(picked, this.docId) : undefined;
        }
        const current: Selection = this.selection.value;
        if (current.kind === 'object') {
            // Fragments are prepared when the selection settles (reading them needs the document, a copy event is synchronous).
            const ready: { fragments: string[]; text: string } | undefined = this.fragmentCopy;
            return ready && ready.fragments.length > 0 && this.fragmentKey === current.shapeIds.join(',') ?
                { v: CLIPBOARD_VERSION, kind: 'shapes', text: ready.text, fragments: ready.fragments, source: this.docId } : undefined;
        }
        if (current.kind !== 'text' || this.isCollapsed(current)) {
            return undefined;
        }
        const layout: TextBoxLayout | undefined = this.hitIndex.getLayout(current.shapeId);
        if (!layout) {
            return undefined;
        }
        const ordered: TextPosition[] = orderPositions(current.anchor, current.focus);
        const lines: string[] = [];
        for (let para: number = ordered[0].para; para <= ordered[1].para; para++) {
            const whole: string = paragraphText(layout, para);
            const from: number = para === ordered[0].para ? ordered[0].offset : 0;
            const to: number = para === ordered[1].para ? ordered[1].offset : whole.length;
            lines.push(whole.slice(from, to));
        }
        return textPayload(lines, this.docId);
    }

    private textSelectionOn(): boolean {
        return !this.host.isTextSelectionEnabled || this.host.isTextSelectionEnabled();
    }

    private copyOn(): boolean {
        return !this.host.isCopyEnabled || this.host.isCopyEnabled();
    }

    /**
     * Collapses a text range (or a table cell range) to a caret at its focus; the shape stays selected.
     *
     * @returns {void}
     */
    public collapseTextSelection(): void {
        const current: Selection = this.selection.value;
        const caretBox: CellCaret | null = this.cellCaret;
        if (caretBox) {
            if (caretBox.anchorPara !== caretBox.para || caretBox.anchorOffset !== caretBox.offset) {
                this.cellCaret = { ...caretBox, anchorPara: caretBox.para, anchorOffset: caretBox.offset };
                this.drawCellCaret();
            }
        } else if (current.kind === 'text' && !this.isCollapsed(current)) {
            this.selection.selectText(current.slideId, current.shapeId, current.focus);
        }
        this.dragging = false;
        this.cellDrag = undefined;
    }

    private onCopy(event: ClipboardEvent, cut: boolean): void {
        if (!cut && !this.copyOn()) {
            event.preventDefault();
            return;
        }
        const payload: ClipboardPayload | undefined = this.copyPayload(cut);
        if (!payload || !event.clipboardData) {
            return;
        }
        event.preventDefault();
        event.clipboardData.setData('text/plain', payload.text);
        event.clipboardData.setData('text/html', payloadToHtml(payload));
        event.clipboardData.setData(CLIPBOARD_MIME, encodePayload(payload));
        if (cut) {
            if (this.cellCaret) {
                void this.enqueue((): Promise<void> => this.cellEdit('back'));
            } else if (this.selection.value.kind === 'object') {
                void this.deleteSelectedShape();
            } else {
                void this.deleteText(false);
            }
        }
    }

    /**
     * Handles a paste event: text goes into the caret, shapes onto the slide.
     *
     * @param {ClipboardEvent} event - Paste event
     * @returns {void}
     */
    public onPaste(event: ClipboardEvent): void {
        const data: DataTransfer | null = event.clipboardData;
        if (!data) {
            return;
        }
        event.preventDefault();
        this.applyPasted(readPasted(data.getData(CLIPBOARD_MIME), data.getData('text/html'), data.getData('text/plain')),
                         Array.prototype.slice.call(data.files || []) as File[]);
    }

    private applyPasted(content: PastedContent, files?: ReadonlyArray<File>): void {
        const current: Selection = this.selection.value;
        if (this.cellCaret) {
            // Into a table cell: the text replaces the selection or goes at the caret.
            if (content.text.length > 0) {
                const text: string = content.text;
                void this.enqueue((): Promise<void> => this.cellType(text));
            }
            return;
        }
        const image: File | undefined = files ? Array.prototype.slice.call(files).filter((f: File): boolean => /^image\//.test(f.type))[0] : undefined;
        if (image && !content.payload) {
            // A pasted picture lands on the slide (also while a text box is being edited), as in PowerPoint.
            void this.insertPicture(image);
            return;
        }
        if (content.payload && content.payload.kind === 'shapes' && content.payload.fragments && current.kind !== 'text') {
            void this.pasteShapes(content.payload);
        } else if (current.kind === 'text' && content.text.length > 0) {
            void this.insertAsOneStep(content.text);
        }
    }

    /**
     * Reads the fragments of the selected shapes in the background so a synchronous copy can use them.
     *
     * @returns {void}
     */
    private refreshFragments(): void {
        const current: Selection = this.selection.value;
        const host: DocumentHost | null = this.host.getDocumentHost();
        if (current.kind !== 'object' || !host) {
            this.fragmentKey = '';
            this.fragmentCopy = undefined;
            return;
        }
        const key: string = current.shapeIds.join(',');
        if (key === this.fragmentKey && this.fragmentCopy) {
            return;
        }
        this.fragmentKey = key;
        this.fragmentCopy = undefined;
        const slideId: string = current.slideId;
        const ids: string[] = current.shapeIds.slice();
        void host.query((presentation: Presentation): { fragments: string[]; text: string } =>
            exportFragments(presentation, slideId, ids)).then((copied: { fragments: string[]; text: string }): void => {
            if (this.fragmentKey === key) {
                this.fragmentCopy = copied;
            }
        }, (): void => {
            // Shapes the library cannot copy (charts, placeholders ...) simply cannot be copied.
            if (this.fragmentKey === key) {
                this.fragmentCopy = { fragments: [], text: '' };
            }
        });
    }

    /**
     * Pastes copied shapes onto the current slide as one undo step and selects them. Pasting the same copy again on the
     * same slide steps the position by 12 points so copies do not hide each other; a different slide keeps the position.
     *
     * @param {ClipboardPayload} payload - A shapes payload
     * @returns {Promise.<void>} Resolves when pasted
     */
    public pasteShapes(payload: ClipboardPayload): Promise<void> {
        return this.enqueue(async (): Promise<void> => {
            const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
            const slideId: string | undefined = await this.currentSlideId();
            const fragments: ReadonlyArray<string> | undefined = payload.fragments;
            if (!runtime || slideId === undefined || !fragments) {
                return;
            }
            const key: string = fragments.join('|');
            const same: boolean = !!this.pasteRun && this.pasteRun.key === key && this.pasteRun.slideId === slideId;
            const count: number = same && this.pasteRun ? this.pasteRun.count + 1 : (payload.source === this.docId ? 1 : 0);
            this.pasteRun = { key, count, slideId };
            const offset: number = count * PASTE_OFFSET_PT;
            const before: JsonValue = selectionToJson(this.selection.value);
            const command: ReturnType<typeof createPasteCommand> = createPasteCommand(
                'cmd-' + (++this.commandCounter), 'local', slideId, fragments, offset, offset);
            const result: CommandResult = await runtime.runner.execute(command, before, selectionToJson({ kind: 'none' }));
            if (!result.success) {
                return;
            }
            const added: string[] = await runtime.host.query(
                (presentation: Presentation): string[] => lastShapeIds(presentation, slideId, fragments.length));
            await this.host.renderCurrentSlide();
            this.host.requestThumbnailRefresh(added[0]);
            this.selection.selectObjects(slideId, added);
            this.say('ShapesPasted');
            this.notifyHistory();
        });
    }

    /**
     * The format waiting for the next typed text at this caret, if any.
     *
     * @param {TextSelection} current - Text selection
     * @param {TextPosition} start - Where the text will go
     * @returns {FormatProps | undefined} Pending format
     */
    private pendingFor(current: TextSelection, start: TextPosition): FormatProps | undefined {
        const pending: PendingFormat | undefined = this.pendingFormat;
        return pending && pending.slideId === current.slideId && pending.shapeId === current.shapeId &&
            pending.para === start.para && pending.offset === start.offset ? pending.props : undefined;
    }

    private dropStalePending(): void {
        const pending: PendingFormat | undefined = this.pendingFormat;
        const current: Selection = this.selection.value;
        if (pending && pending.shapeId === '') {
            // A format waiting in the notes stays while the caret sits where it was set.
            const notes: NotesSelection | undefined = this.host.getNotesSelection ? this.host.getNotesSelection() : undefined;
            if (current.kind !== 'none' || !notes || notes.anchorPara !== notes.para || notes.anchorOffset !== notes.offset ||
                notes.para !== pending.para || notes.offset !== pending.offset || notes.slideId !== pending.slideId) {
                this.pendingFormat = undefined;
            }
            return;
        }
        if (pending && pending.cell) {
            const box: CellCaret | null = this.cellCaret;
            if (!box || box.slideId !== pending.slideId || box.shapeId !== pending.shapeId || box.row !== pending.cell.row ||
                box.column !== pending.cell.column || box.para !== pending.para || box.offset !== pending.offset ||
                box.anchorPara !== box.para || box.anchorOffset !== box.offset) {
                this.pendingFormat = undefined;
            }
            return;
        }
        if (pending && (current.kind !== 'text' || !this.isCollapsed(current) || current.shapeId !== pending.shapeId ||
            current.focus.para !== pending.para || current.focus.offset !== pending.offset)) {
            this.pendingFormat = undefined;
        }
    }

    /**
     * Where a format or paragraph command applies: the selected text range (or the caret), or every paragraph of a selected shape.
     *
     * @returns {object | undefined} Target, or undefined when nothing is selected
     */
    private formatTarget(): FormatTarget | undefined {
        const current: Selection = this.selection.value;
        const cellBox: CellCaret | null = this.cellCaret;
        const cellSpan: CellRange | undefined = this.cellRange();
        if (cellBox && cellSpan && current.kind === 'object') {
            // Text selected in a table cell: that range. A caret alone is an insertion point, or the word it is inside.
            const caret: TextPosition | undefined = cellSpan.collapsed ? cellSpan.start : undefined;
            const paragraphs: HTMLElement[] = caret ? this.cellParagraphs() : [];
            const word: FormatRange | undefined = caret ?
                wordTarget(caret, paragraphs[caret.para] ? cellParagraphText(paragraphs[caret.para]) : '') : undefined;
            return {
                slideId: cellBox.slideId, shapeId: cellBox.shapeId, cell: { row: cellBox.row, column: cellBox.column },
                range: cellSpan.collapsed ? null :
                    { sp: cellSpan.start.para, so: cellSpan.start.offset, ep: cellSpan.end.para, eo: cellSpan.end.offset },
                first: cellSpan.start.para, last: cellSpan.end.para, caret, ...(word ? { word } : {})
            };
        }
        const inNotes: NotesSelection | undefined = current.kind === 'none' && this.host.getNotesSelection ?
            this.host.getNotesSelection() : undefined;
        if (inNotes) {
            const a: TextPosition = { para: inNotes.anchorPara, offset: inNotes.anchorOffset };
            const f: TextPosition = { para: inNotes.para, offset: inNotes.offset };
            const ordered: TextPosition[] = orderPositions(a, f);
            const collapsed: boolean = a.para === f.para && a.offset === f.offset;
            const word: FormatRange | undefined = collapsed && this.host.getNotesParagraphText ?
                wordTarget(ordered[0], this.host.getNotesParagraphText(ordered[0].para)) : undefined;
            return {
                notes: true, slideId: inNotes.slideId, shapeId: '',
                range: collapsed ? null : { sp: ordered[0].para, so: ordered[0].offset, ep: ordered[1].para, eo: ordered[1].offset },
                first: ordered[0].para, last: ordered[1].para, caret: collapsed ? ordered[0] : undefined, ...(word ? { word } : {})
            };
        }
        if (current.kind === 'text') {
            const ordered: TextPosition[] = orderPositions(current.anchor, current.focus);
            const collapsed: boolean = this.isCollapsed(current);
            const layout: TextBoxLayout | undefined = collapsed ? this.hitIndex.getLayout(current.shapeId) : undefined;
            const word: FormatRange | undefined = layout ? wordTarget(ordered[0], paragraphText(layout, ordered[0].para)) : undefined;
            return {
                slideId: current.slideId, shapeId: current.shapeId,
                range: collapsed ? null :
                    { sp: ordered[0].para, so: ordered[0].offset, ep: ordered[1].para, eo: ordered[1].offset },
                first: ordered[0].para, last: ordered[1].para, caret: collapsed ? ordered[0] : undefined, ...(word ? { word } : {})
            };
        }
        if (current.kind === 'object' && current.shapeIds.length === 1) {
            const layout: TextBoxLayout | undefined = this.hitIndex.getLayout(current.shapeIds[0]);
            return {
                slideId: current.slideId, shapeId: current.shapeIds[0], range: null,
                first: 0, last: layout ? Math.max(0, paragraphCount(layout) - 1) : 0, caret: undefined
            };
        }
        return undefined;
    }

    /**
     * Applies character formatting to the selected text, to every run of a selected shape, or (at a caret) to the text typed
     * next. One undo step.
     *
     * @param {FormatProps} props - What to change; `null` clears a property back to the inherited value
     * @returns {Promise.<boolean>} True when something was applied
     */
    public applyFormat(props: FormatProps): Promise<boolean> {
        const target: FormatTarget | undefined = this.formatTarget();
        if (!target) {
            return Promise.resolve(false);
        }
        if (target.caret && !target.word) {
            // An insertion point: nothing in the document changes, the format waits for the text typed here.
            const caret: TextPosition = target.caret;
            const earlier: PendingFormat | undefined = this.pendingFormat;
            const same: boolean = !!earlier && earlier.slideId === target.slideId && earlier.shapeId === target.shapeId &&
                earlier.para === caret.para && earlier.offset === caret.offset &&
                (earlier.cell ? !!target.cell && earlier.cell.row === target.cell.row && earlier.cell.column === target.cell.column : !target.cell);
            const shown: FormatState | undefined = this.formatCache;
            const wanted: FormatProps = props.fontSizeStep === undefined ? props : {
                fontSize: steppedSize(shown && typeof shown.fontSize === 'number' ? shown.fontSize : undefined, props.fontSizeStep)
            };
            const merged: FormatProps = { ...(same && earlier ? earlier.props : {}), ...wanted };
            this.pendingFormat = {
                slideId: target.slideId, shapeId: target.shapeId, para: caret.para, offset: caret.offset, props: merged,
                ...(target.cell ? { cell: target.cell } : {})
            };
            this.scheduleFormatState();
            return Promise.resolve(true);
        }
        const formatRange: FormatRange | null = target.word ? target.word : target.range;
        let applied: boolean = false;
        return this.enqueue(async (): Promise<void> => {
            const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
            if (!runtime) {
                return;
            }
            const notesBefore: NotesSelection | undefined = target.notes && this.host.getNotesSelection ?
                this.host.getNotesSelection() : undefined;
            const before: JsonValue = notesBefore ? notesSelectionToJson(notesBefore) : selectionToJson(this.selection.value);
            const id: string = 'cmd-' + (++this.commandCounter);
            const command: ReturnType<typeof createTextFormatCommand> = target.notes ?
                createNotesTextFormatCommand(id, 'local', target.slideId, formatRange, props) :
                createTextFormatCommand(id, 'local', target.slideId, target.shapeId, formatRange, props, target.cell);
            const result: CommandResult = await runtime.runner.execute(command, before, before);
            if (!result.success) {
                return;
            }
            if (target.notes) {
                await this.afterNotesFormat(notesBefore);
                applied = true;
                return;
            }
            await this.afterShapeFormat(target);
            applied = true;
        }).then((): boolean => applied);
    }

    private async afterShapeFormat(target: FormatTarget): Promise<void> {
        if (target.cell) {
            // The table is repainted alone; the rows may need to grow, and the caret stays in its cell.
            await this.host.renderEditedTable(target.shapeId);
            await this.growRows(target.slideId, target.shapeId);
            this.host.requestThumbnailRefresh(target.shapeId);
            this.drawCellCaret();
            this.notifyHistory();
            return;
        }
        await this.host.renderEditedShape(target.shapeId);
        await this.refit(target.slideId, target.shapeId);
        this.host.requestThumbnailRefresh(target.shapeId);
        this.redraw();
        this.notifyHistory();
    }

    /**
     * Applies paragraph formatting to the paragraphs of the selection (or of the selected shape). One undo step.
     *
     * @param {ParagraphProps} props - Alignment, bullet, indent change or numbering restart
     * @returns {Promise.<boolean>} True when something was applied
     */
    public applyParagraph(props: ParagraphProps): Promise<boolean> {
        const target: FormatTarget | undefined = this.formatTarget();
        if (!target) {
            return Promise.resolve(false);
        }
        let applied: boolean = false;
        return this.enqueue(async (): Promise<void> => {
            const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
            if (!runtime) {
                return;
            }
            const notesBefore: NotesSelection | undefined = target.notes && this.host.getNotesSelection ?
                this.host.getNotesSelection() : undefined;
            const before: JsonValue = notesBefore ? notesSelectionToJson(notesBefore) : selectionToJson(this.selection.value);
            const id: string = 'cmd-' + (++this.commandCounter);
            const command: ReturnType<typeof createParagraphFormatCommand> = target.notes ?
                createNotesParagraphFormatCommand(id, 'local', target.slideId, target.first, target.last, props) :
                createParagraphFormatCommand(id, 'local', target.slideId, target.shapeId, target.first, target.last, props, target.cell);
            const result: CommandResult = await runtime.runner.execute(command, before, before);
            if (!result.success) {
                return;
            }
            if (target.notes) {
                await this.afterNotesFormat(notesBefore);
                applied = true;
                return;
            }
            await this.afterShapeFormat(target);
            applied = true;
        }).then((): boolean => applied);
    }

    /**
     * Formatting of the current selection (effective values, `'mixed'` where they differ), as last read from the document.
     *
     * @returns {FormatState | undefined} State, or undefined when nothing that holds text is selected
     */
    public get formatState(): FormatState | undefined {
        return this.formatCache;
    }

    private scheduleFormatState(): void {
        if (this.formatTimer) {
            this.formatTimer.dispose();
        }
        this.formatTimer = this.scope.timeout((): void => {
            void this.refreshFormatState();
        }, 60);
    }

    /**
     * The state with the format waiting at the caret shown over what the surrounding text has.
     *
     * @param {FormatState | undefined} state - State read from the document
     * @param {FormatTarget} target - Where the commands apply
     * @returns {FormatState | undefined} State to show
     */
    private withPending(state: FormatState | undefined, target: FormatTarget): FormatState | undefined {
        const pending: PendingFormat | undefined = this.pendingFormat;
        return state && pending && target.caret && !target.word ? { ...state, ...pendingOverrides(pending.props) } : state;
    }

    private async refreshFormatState(): Promise<void> {
        const target: FormatTarget | undefined = this.formatTarget();
        const host: DocumentHost | null = this.host.getDocumentHost();
        let next: FormatState | undefined;
        const cell: { readonly row: number; readonly column: number } | undefined = target ? target.cell : undefined;
        if (target && host && cell) {
            try {
                next = await host.query((presentation: Presentation): FormatState | undefined => readCellFormatState(
                    presentation, target.slideId, target.shapeId, cell.row, cell.column, target.word ? target.word : target.range,
                    target.first, target.last, target.word ? undefined : target.caret));
            } catch (error) {
                next = undefined;
            }
            next = this.withPending(next, target);
        } else if (target && host) {
            const range: FormatRange | null = target.word ? target.word : target.range;
            const whole: boolean = range === null && !target.caret;
            const caret: TextPosition | undefined = target.word ? undefined : target.caret;
            try {
                next = await host.query((presentation: Presentation): FormatState | undefined => target.notes ?
                    readNotesFormatState(presentation, target.slideId, range, caret, target.first, target.last) :
                    readFormatState(presentation, target.slideId, target.shapeId, range, whole, caret, target.first, target.last));
            } catch (error) {
                next = undefined;
            }
            next = this.withPending(next, target);
        }
        this.formatCache = next;
        if (this.host.formatStateChanged) {
            this.host.formatStateChanged();
        }
    }

    /**
     * Inserts an image file as a picture, centred on the current slide and scaled to fit; it is selected afterwards.
     * Large images are downscaled and EXIF orientation is applied before the image goes into the package.
     *
     * @param {Blob} file - Image file
     * @returns {Promise.<boolean>} True when a picture was added
     */
    public insertPicture(file: Blob): Promise<boolean> {
        let added: boolean = false;
        return this.enqueue(async (): Promise<void> => {
            const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
            const slideId: string | undefined = await this.currentSlideId();
            if (!runtime || slideId === undefined) {
                return;
            }
            let image: PreparedImage;
            try {
                image = await prepareImage(file);
            } catch (error) {
                this.say('PictureFailed');
                return;
            }
            const slide: { width: number; height: number } = this.host.getSlideSize ?
                this.host.getSlideSize() : { width: 960, height: 540 };
            const size: { width: number; height: number } = pictureSizeOnSlide(image.widthPx, image.heightPx, slide.width, slide.height);
            const x: number = (slide.width - size.width) / 2;
            const y: number = (slide.height - size.height) / 2;
            const none: JsonValue = selectionToJson({ kind: 'none' });
            const command: ReturnType<typeof createAddPictureCommand> = createAddPictureCommand(
                'cmd-' + (++this.commandCounter), 'local', slideId, image.data, { x, y, width: size.width, height: size.height });
            const result: CommandResult = await runtime.runner.execute(command, none, none);
            if (!result.success) {
                this.say('PictureFailed');
                return;
            }
            const shapeId: string | undefined = await runtime.host.query(
                (presentation: Presentation): string | undefined => topmostShapeId(presentation, slideId));
            await this.host.renderCurrentSlide();
            this.host.requestThumbnailRefresh(shapeId);
            if (shapeId !== undefined) {
                this.selection.selectObjects(slideId, [shapeId]);
            }
            this.say('PictureAdded');
            this.notifyHistory();
            this.refocusProxy();
            added = true;
        }).then((): boolean => added);
    }

    /**
     * Inserts a table centred on the slide and selects it as an object (one history step).
     *
     * @param {number} rows - Row count
     * @param {number} columns - Column count
     * @returns {Promise.<boolean>} True when a table was added
     */
    public insertTable(rows: number, columns: number): Promise<boolean> {
        let added: boolean = false;
        return this.enqueue(async (): Promise<void> => {
            const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
            const slideId: string | undefined = await this.currentSlideId();
            if (!runtime || slideId === undefined) {
                return;
            }
            const slide: { width: number; height: number } = this.host.getSlideSize ?
                this.host.getSlideSize() : { width: 960, height: 540 };
            // As PowerPoint places a new table: the width of the content area (0.92 in margins on a 16:9 slide, 0.5 in on 4:3), rows
            // of 0.4 in (one line of 18 pt text with the default cell margins) and a top where a content placeholder starts.
            const margin: number = slide.width >= 900 ? 66 : 36;
            const width: number = slide.width - 2 * margin;
            const height: number = rows * TABLE_ROW_PT;
            const preferred: number = slide.height * 0.2433;
            const top: number = preferred + height <= slide.height - 20 ? preferred : Math.max(20, (slide.height - height) / 2);
            const none: JsonValue = selectionToJson({ kind: 'none' });
            const command: ReturnType<typeof createAddTableCommand> = createAddTableCommand(
                'cmd-' + (++this.commandCounter), 'local', slideId, rows, columns,
                { x: margin, y: Math.round(top * 10) / 10, width, height });
            const result: CommandResult = await runtime.runner.execute(command, none, none);
            if (!result.success) {
                return;
            }
            const shapeId: string | undefined = await runtime.host.query(
                (presentation: Presentation): string | undefined => topmostShapeId(presentation, slideId));
            await this.host.renderCurrentSlide();
            this.host.requestThumbnailRefresh(shapeId);
            if (shapeId !== undefined) {
                this.selection.selectObjects(slideId, [shapeId]);
            }
            this.say('ShapeAdded', 'Table');
            this.notifyHistory();
            this.refocusProxy();
            added = true;
        }).then((): boolean => added);
    }

    /**
     * Replaces the image of the selected picture, keeping its place; the new image fits inside the old box.
     *
     * @param {Blob} file - Image file
     * @returns {Promise.<boolean>} True when the picture was replaced
     */
    public replacePicture(file: Blob): Promise<boolean> {
        const current: Selection = this.selection.value;
        const box: ReturnType<HitIndex['getBox']> = current.kind === 'object' && current.shapeIds.length === 1 ?
            this.hitIndex.getBox(current.shapeIds[0]) : undefined;
        if (current.kind !== 'object' || !box || box.kind !== 'pic') {
            return Promise.resolve(false);
        }
        const slideId: string = current.slideId;
        const shapeId: string = current.shapeIds[0];
        let replaced: boolean = false;
        return this.enqueue(async (): Promise<void> => {
            const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
            if (!runtime) {
                return;
            }
            let image: PreparedImage;
            try {
                image = await prepareImage(file);
            } catch (error) {
                this.say('PictureFailed');
                return;
            }
            const selected: Selection = { kind: 'object', slideId, shapeIds: [shapeId] };
            const result: CommandResult = await runtime.runner.execute(
                createReplacePictureCommand('cmd-' + (++this.commandCounter), 'local', slideId, shapeId, image.data),
                selectionToJson(selected), selectionToJson(selected));
            if (!result.success) {
                this.say('PictureFailed');
                return;
            }
            await this.host.renderCurrentSlide();
            this.host.requestThumbnailRefresh(shapeId);
            this.selection.selectObjects(slideId, [shapeId]);
            this.redraw();
            this.say('PictureChanged');
            this.notifyHistory();
            replaced = true;
        }).then((): boolean => replaced);
    }

    /**
     * Copy command for buttons: runs the browser copy on the input proxy so the copy handler above fills the clipboard.
     *
     * @param {boolean} cut - Cut instead of copy
     * @returns {boolean} True when something was copied
     */
    public copyToClipboard(cut: boolean = false): boolean {
        if (!this.copyPayload(cut)) {
            return false;
        }
        this.focusProxy();
        try {
            return document.execCommand(cut ? 'cut' : 'copy');
        } catch (error) {
            return false;
        }
    }

    /**
     * Paste command for buttons: reads the system clipboard asynchronously (needs permission and a secure page).
     *
     * @returns {Promise.<boolean>} True when something was pasted
     */
    public async pasteFromClipboard(): Promise<boolean> {
        if (typeof navigator === 'undefined' || !navigator.clipboard) {
            return false;
        }
        try {
            let html: string | undefined;
            let plain: string | undefined;
            if (typeof navigator.clipboard.read === 'function') {
                const items: ClipboardItem[] = await navigator.clipboard.read();
                for (const item of items) {
                    if (item.types.indexOf('text/html') >= 0) {
                        html = await (await item.getType('text/html')).text();
                    }
                    if (item.types.indexOf('text/plain') >= 0) {
                        plain = await (await item.getType('text/plain')).text();
                    }
                }
            } else {
                plain = await navigator.clipboard.readText();
            }
            const content: PastedContent = readPasted(undefined, html, plain);
            this.applyPasted(content);
            return content.text.length > 0;
        } catch (error) {
            return false;
        }
    }

    /**
     * Presses Enter: replaces the selection with a paragraph break.
     *
     * @returns {Promise.<void>} Resolves when applied
     */
    public pressEnter(): Promise<void> {
        return this.enqueue((): Promise<void> => this.editSelection({ paragraphBreak: true }));
    }

    /**
     * Deletes the selection, or the character before the caret (Backspace) or after it (Delete).
     *
     * @param {boolean} forward - True for Delete, false for Backspace
     * @returns {Promise.<void>} Resolves when applied
     */
    public deleteText(forward: boolean): Promise<void> {
        return this.enqueue(async (): Promise<void> => {
            const current: Selection = this.selection.value;
            const layout: TextBoxLayout | undefined = current.kind === 'text' ? this.hitIndex.getLayout(current.shapeId) : undefined;
            if (current.kind !== 'text' || !layout) {
                return;
            }
            if (!this.isCollapsed(current)) {
                await this.editSelection({});
                return;
            }
            const from: TextPosition = current.focus;
            const text: string = paragraphText(layout, from.para);
            let start: TextPosition;
            let end: TextPosition;
            if (forward) {
                if (from.offset < text.length) {
                    const next: CaretPosition = moveCaret(layout, caret(from), 'right');
                    start = from;
                    end = { para: next.para, offset: next.offset };
                } else if (from.para + 1 < paragraphCount(layout)) {
                    start = from;
                    end = { para: from.para + 1, offset: 0 };
                } else {
                    return;
                }
            } else if (from.offset > 0) {
                const previous: CaretPosition = moveCaret(layout, caret(from), 'left');
                start = { para: previous.para, offset: previous.offset };
                end = from;
            } else if (from.para > 0) {
                start = { para: from.para - 1, offset: paragraphText(layout, from.para - 1).length };
                end = from;
            } else {
                return;
            }
            await this.runEdit(current, start, { endPara: end.para, endOffset: end.offset }, start);
        });
    }

    /**
     * Undoes the newest step.
     *
     * @returns {Promise.<void>} Resolves when applied and painted
     */
    public undo(): Promise<void> {
        return this.enqueue(async (): Promise<void> => {
            const runtime: { history: History; host: DocumentHost } | null = this.runtime();
            if (!runtime) {
                return;
            }
            const step: HistoryStep | undefined = await runtime.history.undo(runtime.host);
            if (step) {
                await this.afterHistoryStep(step.selection, step);
            }
        });
    }

    /**
     * Redoes the newest undone step.
     *
     * @returns {Promise.<void>} Resolves when applied and painted
     */
    public redo(): Promise<void> {
        return this.enqueue(async (): Promise<void> => {
            const runtime: { history: History; host: DocumentHost } | null = this.runtime();
            if (!runtime) {
                return;
            }
            const step: HistoryStep | undefined = await runtime.history.redo(runtime.host);
            if (step) {
                await this.afterHistoryStep(step.selection, step);
            }
        });
    }

    /**
     * Clears the selection (the slide changed or a document was loaded). Queued edits finish first.
     *
     * @returns {void}
     */
    public reset(): void {
        this.slideId = undefined;
        // The prompts belong to the slide that was shown; they are drawn again once the new slide is painted.
        if (this.prompts) {
            this.prompts.innerHTML = '';
        }
        this.cancelInsert();
        this.dragging = false;
        this.xHint = undefined;
        this.selection.clear();
    }

    /**
     * Waits for queued edits to finish.
     *
     * @returns {Promise.<void>} Resolves when the queue is empty
     */
    public whenIdle(): Promise<void> {
        return this.queue;
    }

    /**
     * Removes listeners and DOM. Idempotent.
     *
     * @returns {void}
     */
    public dispose(): void {
        this.scope.dispose();
    }

    private attach(): void {
        const surface: HTMLElement | null = this.layer.hitSurface;
        if (surface) {
            this.scope.listen(surface, 'pointerdown', (event: Event): void => this.onPointerDown(event as PointerEvent));
            this.scope.listen(surface, 'pointermove', (event: Event): void => this.onPointerMove(event as PointerEvent));
            this.scope.listen(surface, 'pointerup', (event: Event): void => this.onPointerUp(event as PointerEvent));
            this.scope.listen(surface, 'pointercancel', (event: Event): void => this.onPointerUp(event as PointerEvent));
            // iOS only opens the keyboard for focus() made inside a click/touchend, not a pointerdown.
            this.scope.listen(surface, 'click', (): void => {
                if (this.selection.value.kind === 'text') {
                    this.focusProxy();
                }
            });
        }
        this.scope.listen(this.proxy, 'keydown', (event: Event): void => this.onKeyDown(event as KeyboardEvent));
        // Keys that land elsewhere in the editor (a ribbon button keeps focus after Insert → Table or a shape): Delete still removes the
        // selected object, as it does when the slide has the focus.
        const editorRoot: Element | null = this.layer.root ? this.layer.root.closest('.ej2-pptx-editor') : null;
        if (editorRoot) {
            this.scope.listen(editorRoot, 'keydown', (event: Event): void => this.onEditorKeyDown(event as KeyboardEvent));
        }
        this.scope.listen(this.proxy, 'copy', (event: Event): void => this.onCopy(event as ClipboardEvent, false));
        this.scope.listen(this.proxy, 'cut', (event: Event): void => this.onCopy(event as ClipboardEvent, true));
        this.scope.listen(this.proxy, 'paste', (event: Event): void => this.onPaste(event as ClipboardEvent));
        this.scope.listen(this.proxy, 'beforeinput', (event: Event): void => this.onBeforeInput(event as InputEvent));
        this.scope.listen(this.proxy, 'input', (): void => this.onInput());
        this.scope.listen(this.proxy, 'compositionstart', (): void => { this.composing = true; });
        this.scope.listen(this.proxy, 'compositionend', (event: Event): void => this.onCompositionEnd(event as CompositionEvent));
        const unsubscribeSelection: IDisposable = this.selection.onChange((): void => this.afterSelectionChange());
        this.scope.add(unsubscribeSelection);
        const stopIndex: () => void = this.hitIndex.onChange((): void => {
            this.redraw();
            this.scheduleMirror();
            this.schedulePrompts();
        });
        this.scope.addCallback(stopIndex);
    }

    private createProxy(): HTMLTextAreaElement {
        const proxy: HTMLTextAreaElement = document.createElement('textarea');
        proxy.className = 'ej2-pptx-input-proxy';
        proxy.setAttribute('aria-label', 'Slide text');
        proxy.setAttribute('autocomplete', 'off');
        proxy.setAttribute('autocorrect', 'off');
        proxy.setAttribute('autocapitalize', 'off');
        proxy.setAttribute('spellcheck', 'false');
        proxy.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;padding:0;margin:0;border:0;outline:0;' +
            'resize:none;overflow:hidden;opacity:0;pointer-events:none;font-size:16px;background:transparent;';
        const root: HTMLElement | null = this.layer.root;
        if (root) {
            root.appendChild(proxy);
        }
        return proxy;
    }

    // ---------------------------------------------------------------- pointer

    /**
     * Counts presses in a row (1, 2, 3) the way the platform does for a mouse: browsers report `detail` 0 on pointer events, so a
     * double or triple click is recognised from time and distance between presses.
     *
     * @param {PointerEvent} event - The press
     * @returns {number} 1 for a single press, 2 for a double and 3 for a triple
     */
    private countPress(event: PointerEvent): number {
        const now: number = Date.now();
        const last: { at: number; x: number; y: number; count: number } | undefined = this.lastPress;
        const near: boolean = !!last && now - last.at < MULTI_CLICK_MS && Math.abs(event.clientX - last.x) < MULTI_CLICK_PX &&
            Math.abs(event.clientY - last.y) < MULTI_CLICK_PX;
        const count: number = Math.max(event.detail, near && last ? Math.min(last.count + 1, 3) : 1);
        this.lastPress = { at: now, x: event.clientX, y: event.clientY, count };
        return count;
    }

    private onPointerDown(event: PointerEvent): void {
        if (event.button !== 0) {
            return;
        }
        this.clicks = this.countPress(event);
        const point: { xPt: number; yPt: number } = this.layer.clientToSlidePt(event.clientX, event.clientY);
        if (this.insertArmed) {
            this.startInsert(event, point);
            return;
        }
        if (this.startResize(event, point)) {
            return;
        }
        const hit: ShapeHit | undefined = this.hitAt(point, event);
        this.focusProxy();
        if (this.pressCell(event, point)) {
            return;
        }
        if (this.startMove(event, hit, point)) {
            return;
        }
        const picked: string | undefined = this.pickObject(event, hit);
        if (picked !== undefined) {
            this.selectAndDrag(event, picked, point);
            return;
        }
        if (hit && !hit.onText && this.clicks < 2) {
            this.selectAndDrag(event, hit.shapeId, point);     // off the text bounds: select the shape and let it be dragged
            return;
        }
        if (!hit || !hit.text) {
            this.selection.clear();
            return;
        }
        event.preventDefault();
        if (event.pointerType === 'touch' && this.clicks < 2) {
            // Touch: the first tap selects the box (handles, move); tapping the selected box again puts the caret in.
            const tapped: Selection = this.selection.value;
            const alreadyIn: boolean = tapped.kind !== 'none' &&
                (tapped.kind === 'object' ? tapped.shapeIds.indexOf(hit.shapeId) >= 0 : tapped.shapeId === hit.shapeId);
            if (!alreadyIn) {
                const tappedShape: string = hit.shapeId;
                void this.currentSlideId().then((slide: string | undefined): void => {
                    if (slide !== undefined) {
                        this.selection.selectObjects(slide, [tappedShape]);
                    }
                });
                return;
            }
        }
        const shapeId: string = hit.shapeId;
        const onText: boolean = hit.onText;
        this.pressOpen = true;
        const position: TextPosition = { para: hit.text.paragraphIndex, offset: hit.text.offset };
        void this.currentSlideId().then((slideId: string | undefined): void => {
            if (slideId === undefined) {
                return;
            }
            this.xHint = undefined;
            const current: Selection = this.selection.value;
            const layout: TextBoxLayout | undefined = this.hitIndex.getLayout(shapeId);
            const ranges: boolean = this.textSelectionOn();
            if (this.clicks >= 3 && layout && ranges) {
                this.selectParagraph(slideId, shapeId, layout, position.para);
            } else if (this.clicks === 2 && layout && onText && ranges) {
                this.selectWord(slideId, shapeId, layout, position);
            } else if (ranges && event.shiftKey && current.kind === 'text' && current.shapeId === shapeId) {
                this.selection.selectText(slideId, shapeId, current.anchor, position);
            } else {
                this.selection.selectText(slideId, shapeId, position);
                if (!this.pressOpen || !ranges) {
                    return;   // released before the slide id arrived (or text selection is off): nothing to drag
                }
                this.dragging = true;
                if (this.layer.hitSurface && typeof this.layer.hitSurface.setPointerCapture === 'function') {
                    try {
                        this.layer.hitSurface.setPointerCapture(event.pointerId);
                    } catch (error) {
                        this.dragging = true;
                    }
                }
            }
        });
    }

    /**
     * The shape a press at this point would move: the selected shape when the point is on its frame border (a few screen
     * pixels outside, a hair inside), or anywhere on it once it is selected as an object.
     *
     * @param {PointerEvent} event - Pointer event (client position)
     * @param {ShapeHit | undefined} hit - Shape under the pointer, when any
     * @param {SlidePoint} point - Pointer in slide points
     * @returns {string | undefined} Shape id, or undefined when the point does not start a move
     */
    private moveTarget(event: PointerEvent, hit: ShapeHit | undefined, point: SlidePoint): string | undefined {
        const current: Selection = this.selection.value;
        const shapeId: string | undefined = current.kind === 'object' && current.shapeIds.length === 1 ? current.shapeIds[0] :
            current.kind === 'text' ? current.shapeId : undefined;
        const bounds: ReturnType<HitIndex['getBounds']> = shapeId === undefined ? undefined : this.hitIndex.getBounds(shapeId);
        if (shapeId === undefined || !bounds || !!bounds.rotationDegrees) {
            return undefined;
        }
        const probe: SlidePoint = this.layer.clientToSlidePt(event.clientX + MOVE_BORDER_PX, event.clientY);
        const out: number = Math.min(Math.abs(probe.xPt - point.xPt), MOVE_BORDER_MAX_PT);
        const insideBox: boolean = point.xPt >= bounds.xPt && point.xPt <= bounds.xPt + bounds.widthPt &&
            point.yPt >= bounds.yPt && point.yPt <= bounds.yPt + bounds.heightPt;
        const nearOutside: boolean = !insideBox && point.xPt >= bounds.xPt - out && point.xPt <= bounds.xPt + bounds.widthPt + out &&
            point.yPt >= bounds.yPt - out && point.yPt <= bounds.yPt + bounds.heightPt + out;
        const onInnerEdge: boolean = insideBox && (point.xPt - bounds.xPt < MOVE_INNER_PT || point.yPt - bounds.yPt < MOVE_INNER_PT ||
            bounds.xPt + bounds.widthPt - point.xPt < MOVE_INNER_PT || bounds.yPt + bounds.heightPt - point.yPt < MOVE_INNER_PT);
        const wholeShape: boolean = current.kind === 'object' && !!hit && hit.shapeId === shapeId;
        return nearOutside || onInnerEdge || wholeShape ? shapeId : undefined;
    }

    /**
     * The resize handle of the selected shape under a point, if any. Rotated shapes have no resize handles yet.
     *
     * @param {PointerEvent} event - Pointer event (client position, pointer type)
     * @param {SlidePoint} point - Pointer in slide points
     * @returns {string | undefined} Handle name (`nw`, `n`, ... `w`)
     */
    private handleAt(event: PointerEvent, point: SlidePoint): string | undefined {
        const current: Selection = this.selection.value;
        const shapeId: string | undefined = current.kind === 'object' && current.shapeIds.length === 1 ? current.shapeIds[0] :
            current.kind === 'text' ? current.shapeId : undefined;
        const bounds: ReturnType<HitIndex['getBounds']> = shapeId === undefined ? undefined : this.hitIndex.getBounds(shapeId);
        if (!bounds || !!bounds.rotationDegrees) {
            return undefined;
        }
        const ends: number[][] | undefined = shapeId === undefined ? undefined : lineEndPoints(this.hitIndex, shapeId);
        const px: number = event.pointerType === 'touch' ? HANDLE_HIT_TOUCH_PX : HANDLE_HIT_PX;
        const probe: SlidePoint = this.layer.clientToSlidePt(event.clientX + px, event.clientY);
        // A few screen pixels, but never more than a few points, so handles stay small targets when the slide is tiny.
        const tolerance: number = Math.min(Math.abs(probe.xPt - point.xPt), event.pointerType === 'touch' ? 16 : HANDLE_HIT_MAX_PT);
        if (ends) {
            // A line has two end handles and no others.
            const near: (end: number[]) => boolean = (end: number[]): boolean =>
                Math.abs(point.xPt - end[0]) <= tolerance && Math.abs(point.yPt - end[1]) <= tolerance;
            return near(ends[0]) ? 'line-start' : near(ends[1]) ? 'line-end' : undefined;
        }
        const right: number = bounds.xPt + bounds.widthPt;
        const bottom: number = bounds.yPt + bounds.heightPt;
        const midX: number = bounds.xPt + bounds.widthPt / 2;
        const midY: number = bounds.yPt + bounds.heightPt / 2;
        const spots: Array<[string, number, number]> = [
            ['nw', bounds.xPt, bounds.yPt], ['ne', right, bounds.yPt], ['se', right, bottom], ['sw', bounds.xPt, bottom],
            ['n', midX, bounds.yPt], ['e', right, midY], ['s', midX, bottom], ['w', bounds.xPt, midY]
        ];
        for (const spot of spots) {
            if (Math.abs(point.xPt - spot[1]) <= tolerance && Math.abs(point.yPt - spot[2]) <= tolerance) {
                return spot[0];
            }
        }
        return undefined;
    }

    /**
     * Whether a client point is on a shape, using the painted geometry itself: the SVG outline (fill and stroke, with a few
     * pixels of tolerance so thin lines can be clicked), or the box of a picture or table. Shapes with neither (plain text
     * boxes) answer `undefined`: their text decides.
     *
     * @param {string} shapeId - Shape id
     * @param {number} clientX - Client X
     * @param {number} clientY - Client Y
     * @returns {boolean | undefined} True on the shape, false off it, undefined when it has no painted geometry
     */
    /**
     * The shape under a point, used by click and cursor alike. A point inside the box of a non-rectangular shape but outside its
     * outline does not hit it, unless it is on the shape's text; the next shape underneath is then tried.
     *
     * @param {SlidePoint} point - Point in slide points
     * @param {PointerEvent} event - Pointer event
     * @returns {ShapeHit | undefined} The hit
     */
    private hitAt(point: SlidePoint, event: PointerEvent): ShapeHit | undefined {
        return this.hitIndex.hitTest(point.xPt, point.yPt, (shapeId: string, onText: boolean): boolean =>
            onText || this.pointOnShape(shapeId, event.clientX, event.clientY) !== false);
    }

    private pointOnShape(shapeId: string, clientX: number, clientY: number): boolean | undefined {
        const root: HTMLElement | null = this.layer.root;
        const content: HTMLElement | null = root ? root.parentElement : null;
        if (!content) {
            return undefined;
        }
        const found: Element[] = Array.from(content.querySelectorAll(slideShapeSelector(shapeId)));
        const geometry: SVGGeometryElement[] = [];
        let boxed: boolean = false;
        let inBox: boolean = false;
        found.forEach((element: Element): void => {
            const candidate: SVGGeometryElement = element as SVGGeometryElement;
            if (typeof candidate.isPointInFill === 'function' && typeof candidate.getScreenCTM === 'function') {
                // An unpainted outline (no fill and no stroke, as under a plain text box) is not something to click.
                const fill: string | null = candidate.getAttribute('fill');
                const stroke: string | null = candidate.getAttribute('stroke');
                if ((fill === null || fill === 'none') && (stroke === null || stroke === 'none')) {
                    return;
                }
                geometry.push(candidate);
            } else if (element.classList.contains('ej2-pptx-picture-box') || element.classList.contains('ej2-pptx-table-frame')) {
                boxed = true;
                const rect: ClientRect | DOMRect = element.getBoundingClientRect();
                inBox = inBox || (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom);
            }
        });
        if (geometry.length === 0) {
            return boxed ? inBox : undefined;
        }
        // Centre first, then rings of 1 to 4 pixels along the axes, so a click a few pixels off a thin line still hits.
        const probes: number[][] = [[0, 0]];
        for (let ring: number = 1; ring <= 4; ring++) {
            probes.push([ring, 0], [-ring, 0], [0, ring], [0, -ring]);
        }
        for (const probe of probes) {
            for (const element of geometry) {
                const matrix: DOMMatrix | null = element.getScreenCTM();
                if (!matrix) {
                    continue;
                }
                const local: DOMPoint = new DOMPoint(clientX + probe[0], clientY + probe[1]).matrixTransform(matrix.inverse());
                const filled: boolean = element.getAttribute('fill') !== 'none' && element.isPointInFill(local);
                if (filled || element.isPointInStroke(local)) {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * The topmost slide shape that has painted geometry (or a picture or table box) under a client point.
     *
     * @param {number} clientX - Client X
     * @param {number} clientY - Client Y
     * @returns {string | undefined} Shape id
     */
    private topShapeAt(clientX: number, clientY: number): string | undefined {
        const ids: string[] = this.hitIndex.shapeIdsInPaintOrder().reverse();
        for (const id of ids) {
            if (this.pointOnShape(id, clientX, clientY) === true) {
                return id;
            }
        }
        return undefined;
    }

    /**
     * The shape a press selects as an object: the topmost shape with painted geometry (a picture, table, line or an auto
     * shape) unless a text box painted above it was hit, or the shape has text and the press is into that text.
     *
     * @param {PointerEvent} event - Pointer event
     * @param {ShapeHit | undefined} hit - Text hit, when any
     * @returns {string | undefined} Shape id to select as an object, or undefined to continue with the text path
     */
    private pickObject(event: PointerEvent, hit: ShapeHit | undefined): string | undefined {
        const top: string | undefined = this.topShapeAt(event.clientX, event.clientY);
        if (top === undefined) {
            return undefined;
        }
        if (hit && !hit.onText && hit.shapeId === top && this.clicks >= 2) {
            return undefined;     // a double click anywhere on the shape starts its text
        }
        if (hit && hit.onText) {
            if (hit.shapeId === top) {
                // A shape with no text yet is selected as an object (a double click starts its text); one with text puts the caret in.
                const layout: TextBoxLayout | undefined = this.hitIndex.getLayout(top);
                const box: ReturnType<HitIndex['getBox']> = this.hitIndex.getBox(top);
                // A placeholder takes the caret at once ("click to add text"); another empty shape is selected first.
                return layout && hasNoText(layout) && this.clicks < 2 && !(box && box.isPlaceholder) ? top : undefined;
            }
            const textBox: ReturnType<HitIndex['getBox']> = this.hitIndex.getBox(hit.shapeId);
            const topBox: ReturnType<HitIndex['getBox']> = this.hitIndex.getBox(top);
            if (textBox && topBox && textBox.order > topBox.order) {
                return undefined;
            }
        }
        return top;
    }

    /**
     * Selects a shape as an object and starts moving it with the same press (PowerPoint drags an unselected shape).
     *
     * @param {PointerEvent} event - Pointer event
     * @param {string} shapeId - Shape id
     * @param {SlidePoint} point - Pointer in slide points
     * @returns {void}
     */
    private selectAndDrag(event: PointerEvent, shapeId: string, point: SlidePoint): void {
        event.preventDefault();
        const begin: (slideId: string | undefined) => void = (slideId: string | undefined): void => {
            if (slideId === undefined) {
                return;
            }
            this.selection.selectObjects(slideId, [shapeId]);
            const gesture: MoveGesture = {
                slideId, shapeId, startX: point.xPt, startY: point.yPt, dx: 0, dy: 0, active: false, clickThrough: false
            };
            this.moving = gesture;
            if (this.layer.hitSurface && typeof this.layer.hitSurface.setPointerCapture === 'function') {
                try {
                    this.layer.hitSurface.setPointerCapture(event.pointerId);
                } catch (error) {
                    this.moving = gesture;
                }
            }
        };
        if (this.slideId !== undefined) {
            begin(this.slideId);
        } else {
            void this.currentSlideId().then(begin);
        }
    }

    private startResize(event: PointerEvent, point: SlidePoint): boolean {
        const handle: string | undefined = this.handleAt(event, point);
        const current: Selection = this.selection.value;
        if (handle === undefined || current.kind === 'none') {
            return false;
        }
        event.preventDefault();
        const slideId: string = current.slideId;
        const shapeId: string = current.kind === 'object' ? current.shapeIds[0] : current.shapeId;
        if (handle === 'line-start' || handle === 'line-end') {
            const ends: number[][] | undefined = lineEndPoints(this.hitIndex, shapeId);
            if (ends) {
                this.draggingLine = {
                    slideId, shapeId, which: handle === 'line-start' ? 'start' : 'end', fixed: handle === 'line-start' ? ends[1] : ends[0],
                    current: handle === 'line-start' ? ends[0] : ends[1], active: false, preview: undefined
                };
                if (this.layer.hitSurface && typeof this.layer.hitSurface.setPointerCapture === 'function') {
                    try {
                        this.layer.hitSurface.setPointerCapture(event.pointerId);
                    } catch (error) {
                        this.pressOpen = false;
                    }
                }
            }
            return true;
        }
        const gesture: ResizeGesture = {
            slideId, shapeId, handle, startX: point.xPt, startY: point.yPt, orig: undefined, current: undefined, outlineBase: undefined,
            active: false, painting: false
        };
        this.resizing = gesture;
        if (this.layer.hitSurface && typeof this.layer.hitSurface.setPointerCapture === 'function') {
            try {
                this.layer.hitSurface.setPointerCapture(event.pointerId);
            } catch (error) {
                this.resizing = gesture;
            }
        }
        const host: DocumentHost | null = this.host.getDocumentHost();
        if (host) {
            void host.query((presentation: Presentation): ResizeRect | undefined => {
                return readBox(presentation, slideId, shapeId);
            }).then((rect: ResizeRect | undefined): void => {
                gesture.orig = rect;
            }, (): void => undefined);
        }
        return true;
    }

    private resizedRect(gesture: ResizeGesture, orig: ResizeRect, dx: number, dy: number, keepRatio: boolean): ResizeRect {
        let x: number = orig.x;
        let y: number = orig.y;
        let width: number = orig.width;
        let height: number = orig.height;
        const handle: string = gesture.handle;
        if (handle.indexOf('w') >= 0) { x += dx; width -= dx; }
        if (handle.indexOf('e') >= 0) { width += dx; }
        if (handle.indexOf('n') >= 0) { y += dy; height -= dy; }
        if (handle.indexOf('s') >= 0) { height += dy; }
        if (keepRatio && handle.length === 2 && orig.width > 0 && orig.height > 0) {
            const scale: number = Math.max(width / orig.width, height / orig.height);
            width = orig.width * scale;
            height = orig.height * scale;
            x = handle.indexOf('w') >= 0 ? orig.x + orig.width - width : orig.x;
            y = handle.indexOf('n') >= 0 ? orig.y + orig.height - height : orig.y;
        }
        if (width < MIN_RESIZE_PT) {
            if (handle.indexOf('w') >= 0) { x = orig.x + orig.width - MIN_RESIZE_PT; }
            width = MIN_RESIZE_PT;
        }
        if (height < MIN_RESIZE_PT) {
            if (handle.indexOf('n') >= 0) { y = orig.y + orig.height - MIN_RESIZE_PT; }
            height = MIN_RESIZE_PT;
        }
        return { x, y, width, height };
    }

    private moveLineEnd(drag: LineDrag, event: PointerEvent): void {
        const at: SlidePoint = this.layer.clientToSlidePt(event.clientX, event.clientY);
        let x: number = at.xPt;
        let y: number = at.yPt;
        if (event.shiftKey) {
            // Shift snaps the line to 45 degree steps around the fixed end.
            const dx: number = x - drag.fixed[0];
            const dy: number = y - drag.fixed[1];
            const length: number = Math.sqrt(dx * dx + dy * dy);
            const step: number = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
            x = drag.fixed[0] + length * Math.cos(step);
            y = drag.fixed[1] + length * Math.sin(step);
        }
        drag.current = [x, y];
        drag.active = true;
        if (!this.layer.chrome) {
            return;
        }
        if (!drag.preview) {
            const preview: HTMLElement = document.createElement('div');
            preview.className = 'ej2-pptx-interaction__insert-preview';
            preview.style.cssText = 'position:absolute;box-sizing:border-box;pointer-events:none;height:0;transform-origin:0 0;' +
                'border-top:2px dashed var(--pptx-selection-color, #0f6cbd);';
            this.layer.chrome.appendChild(preview);
            drag.preview = preview;
        }
        const length: number = Math.sqrt(Math.pow(x - drag.fixed[0], 2) + Math.pow(y - drag.fixed[1], 2));
        drag.preview.style.left = drag.fixed[0] + 'pt';
        drag.preview.style.top = drag.fixed[1] + 'pt';
        drag.preview.style.width = length + 'pt';
        drag.preview.style.transform = 'rotate(' + Math.atan2(y - drag.fixed[1], x - drag.fixed[0]) + 'rad)';
    }

    private finishLineEnd(drag: LineDrag, commit: boolean): void {
        if (drag.preview && drag.preview.parentNode) {
            drag.preview.parentNode.removeChild(drag.preview);
        }
        if (!commit || !drag.active) {
            return;
        }
        void this.enqueue(async (): Promise<void> => {
            const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
            if (!runtime) {
                return;
            }
            const selected: Selection = { kind: 'object', slideId: drag.slideId, shapeIds: [drag.shapeId] };
            const command: ReturnType<typeof createLineEndsCommand> = createLineEndsCommand(
                'cmd-' + (++this.commandCounter), 'local', drag.slideId, drag.shapeId,
                drag.which === 'start' ? { start: drag.current } : { end: drag.current });
            const result: CommandResult = await runtime.runner.execute(command, selectionToJson(selected), selectionToJson(selected));
            if (!result.success) {
                return;
            }
            await this.host.renderCurrentSlide();
            this.host.requestThumbnailRefresh(drag.shapeId);
            this.selection.selectObjects(drag.slideId, [drag.shapeId]);
            this.redraw();
            this.notifyHistory();
        });
    }

    private moveResize(gesture: ResizeGesture, event: PointerEvent): void {
        if (!gesture.orig) {
            return;
        }
        const at: SlidePoint = this.layer.clientToSlidePt(event.clientX, event.clientY);
        const dx: number = at.xPt - gesture.startX;
        const dy: number = at.yPt - gesture.startY;
        if (!gesture.active && Math.abs(dx) + Math.abs(dy) < MOVE_THRESHOLD_PT) {
            return;
        }
        gesture.active = true;
        // Pictures keep their aspect ratio from the corners unless Shift is held (PowerPoint's rule); other shapes the reverse.
        const box: ReturnType<HitIndex['getBox']> = this.hitIndex.getBox(gesture.shapeId);
        const keep: boolean = box && box.kind === 'pic' ? !event.shiftKey : event.shiftKey;
        gesture.current = this.resizedRect(gesture, gesture.orig, dx, dy, keep);
        this.paintResize(gesture);
    }

    /**
     * Applies the in-progress box to the live model (not to history) and repaints the shape, so the text re-flows while
     * dragging. One paint at a time; the latest box wins.
     *
     * @param {ResizeGesture} gesture - The gesture
     * @returns {void}
     */
    private paintResize(gesture: ResizeGesture): void {
        const host: DocumentHost | null = this.host.getDocumentHost();
        if (!host || gesture.painting || !gesture.current) {
            return;
        }
        if (!this.hitIndex.getLayout(gesture.shapeId) && gesture.orig) {
            // No text to re-flow (picture, table, line, empty shape): scale the painted elements with CSS, repaint on release.
            this.previewScale(gesture.shapeId, gesture.orig, gesture.current);
            return;
        }
        gesture.painting = true;
        const rect: ResizeRect = gesture.current;
        if (gesture.orig) {
            // The text re-flows from the model; the outline (an SVG path the text patch does not touch) follows by CSS scale.
            this.previewScale(gesture.shapeId, gesture.outlineBase || gesture.orig, rect, true);
        }
        void host.mutate((presentation: Presentation): void => {
            writeBox(presentation, gesture.slideId, gesture.shapeId, rect);
        }, [gesture.slideId]).then((): Promise<void> => this.host.renderEditedShape(gesture.shapeId)).then((): void => {
            // A repaint of the whole slide (the text reached other shapes) replaces the outline with one already drawn at
            // this box: the next preview must scale from here, not from the original box.
            if (!this.outlineHasPreview(gesture.shapeId)) {
                gesture.outlineBase = rect;
            }
            gesture.painting = false;
            if (gesture.current !== rect && this.resizing === gesture) {
                this.paintResize(gesture);
            }
        }, (): void => {
            gesture.painting = false;
        });
    }

    /**
     * The painted elements of a shape that a preview moves or scales. A table is painted as a frame holding the table, both
     * carrying the shape id: only the outermost is taken, or the inner one would be shifted by the frame's offset and again by its
     * own, and the table would travel at twice the speed of its selection box.
     *
     * @param {HTMLElement} content - Slide content host
     * @param {string} shapeId - Shape id
     * @returns {Array.<Element>} The elements to transform
     */
    private shapeNodes(content: HTMLElement, shapeId: string): Element[] {
        const all: Element[] = Array.from(content.querySelectorAll(slideShapeSelector(shapeId)));
        return all.filter((node: Element): boolean => !node.parentElement || !node.parentElement.closest(slideShapeSelector(shapeId)));
    }

    /**
     * A CSS offset for a painted node. An SVG geometry path is measured in the SVG's own user units (the slide's viewBox), an HTML
     * text box in CSS pixels; the same pixel distance must be converted for the path or the two drift apart while dragging.
     *
     * @param {Element} node - Painted element of the shape
     * @param {number} xPx - Horizontal distance in CSS pixels
     * @param {number} yPx - Vertical distance in CSS pixels
     * @returns {string} Value for the `translate` property
     */
    private previewOffset(node: Element, xPx: number, yPx: number): string {
        const svg: SVGSVGElement | null = (node as SVGElement).ownerSVGElement;
        if (svg && svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width > 0 && svg.clientWidth > 0) {
            const unitsPerPx: number = svg.viewBox.baseVal.width / svg.clientWidth;
            const ux: number = xPx * unitsPerPx;
            const uy: number = yPx * unitsPerPx;
            const parent: SVGGraphicsElement | null = node.parentNode instanceof SVGGraphicsElement ? node.parentNode : null;
            const svgCtm: DOMMatrix | null = parent ? svg.getScreenCTM() : null;
            const parentCtm: DOMMatrix | null = parent ? parent.getScreenCTM() : null;
            if (svgCtm && parentCtm) {
                // The parent group may be flipped or rotated. Its matrix relative to the svg (so the viewBox scale and any zoom
                // transform cancel out) tells how the slide-space offset reads in the node's local space.
                const m: DOMMatrix = svgCtm.inverse().multiply(parentCtm);
                const det: number = m.a * m.d - m.b * m.c;
                if (Math.abs(det) > 1e-9) {
                    return ((m.d * ux - m.c * uy) / det) + 'px ' + ((-m.b * ux + m.a * uy) / det) + 'px';
                }
            }
            return ux + 'px ' + uy + 'px';
        }
        return xPx + 'px ' + yPx + 'px';
    }

    private previewScale(shapeId: string, orig: ResizeRect, now: ResizeRect, geometryOnly: boolean = false): void {
        const content: HTMLElement | null = this.layer.root ? this.layer.root.parentElement : null;
        if (!content || orig.width <= 0 || orig.height <= 0) {
            return;
        }
        const nodes: Element[] = this.shapeNodes(content, shapeId);
        for (let i: number = 0; i < nodes.length; i++) {
            if (geometryOnly && !(nodes[i] as SVGElement).ownerSVGElement) {
                continue;     // the text box is re-flowed for real, only the outline is scaled
            }
            const style: CSSStyleDeclaration = (nodes[i] as HTMLElement).style;
            style.setProperty('transform-box', 'fill-box');
            style.setProperty('transform-origin', '0 0');
            style.setProperty('translate', this.previewOffset(nodes[i], (now.x - orig.x) * PX_PER_POINT, (now.y - orig.y) * PX_PER_POINT));
            style.setProperty('scale', (now.width / orig.width) + ' ' + (now.height / orig.height));
        }
        if (this.layer.chrome) {
            // The frame follows the preview box (its position and size are drawn from the box, not from the model).
            this.drawPreviewFrame(now);
        }
    }

    private outlineHasPreview(shapeId: string): boolean {
        const content: HTMLElement | null = this.layer.root ? this.layer.root.parentElement : null;
        const outlines: Element[] = content ? this.shapeNodes(content, shapeId).filter(
            (node: Element): boolean => !!(node as SVGElement).ownerSVGElement) : [];
        return outlines.length === 0 || outlines.every((node: Element): boolean => !!(node as HTMLElement).style.getPropertyValue('scale'));
    }

    private drawPreviewFrame(now: ResizeRect): void {
        const frame: HTMLElement | null = this.layer.chrome ? this.layer.chrome.querySelector('.ej2-pptx-interaction__frame') : null;
        if (frame) {
            frame.style.left = now.x + 'pt';
            frame.style.top = now.y + 'pt';
            frame.style.width = now.width + 'pt';
            frame.style.height = now.height + 'pt';
            const handles: HTMLElement[] = Array.from(frame.querySelectorAll<HTMLElement>('[data-handle]'));
            for (const handle of handles) {
                const size: number = parseFloat(handle.style.width) || 0;
                const name: string = handle.getAttribute('data-handle') || '';
                const left: number = name.indexOf('w') >= 0 ? 0 : name.indexOf('e') >= 0 ? now.width : now.width / 2;
                const top: number = name.indexOf('n') >= 0 ? 0 : name.indexOf('s') >= 0 ? now.height : now.height / 2;
                handle.style.left = (left - size / 2) + 'pt';
                handle.style.top = (top - size / 2) + 'pt';
            }
        }
    }

    private clearScalePreview(shapeId: string): void {
        const content: HTMLElement | null = this.layer.root ? this.layer.root.parentElement : null;
        const nodes: Element[] = content ? this.shapeNodes(content, shapeId) : [];
        for (let i: number = 0; i < nodes.length; i++) {
            const style: CSSStyleDeclaration = (nodes[i] as HTMLElement).style;
            style.removeProperty('translate');
            style.removeProperty('scale');
            style.removeProperty('transform-origin');
            style.removeProperty('transform-box');
        }
    }

    private finishResize(gesture: ResizeGesture, commit: boolean): void {
        if (!this.hitIndex.getLayout(gesture.shapeId)) {
            // Non-text shape: the model was never touched, so a single command is all there is.
            const rect: ResizeRect | undefined = gesture.current;
            if (commit && gesture.active && rect) {
                void this.enqueue((): Promise<void> => this.runResize(gesture.slideId, gesture.shapeId, rect)
                    .then((): void => this.clearScalePreview(gesture.shapeId)));
            } else {
                this.clearScalePreview(gesture.shapeId);
                this.redraw();
            }
            return;
        }
        void this.enqueue(async (): Promise<void> => {
            while (gesture.painting) {
                await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, 5); });
            }
            const host: DocumentHost | null = this.host.getDocumentHost();
            const orig: ResizeRect | undefined = gesture.orig;
            const rect: ResizeRect | undefined = gesture.current;
            if (!host || !orig || !gesture.active || !rect) {
                return;
            }
            // Put the document back as it was so the history step snapshots the real "before", then run one command.
            await host.mutate((presentation: Presentation): void => {
                writeBox(presentation, gesture.slideId, gesture.shapeId, orig);
            }, [gesture.slideId]);
            if (commit) {
                await this.runResize(gesture.slideId, gesture.shapeId, rect);
            } else {
                // Cancelled: the outline was only scaled by CSS, so repaint the shape to bring it back.
                await this.repaintShape(gesture.slideId, gesture.shapeId);
            }
        });
    }

    /**
     * Repaints one shape after a change: a table alone (the slide background is not redrawn), anything else with the slide.
     *
     * @param {string} slideId - Slide id
     * @param {string} shapeId - Shape id
     * @returns {Promise.<void>} Resolves when painted
     */
    private async repaintShape(slideId: string, shapeId: string): Promise<void> {
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        const isTable: boolean = !!runtime && (await runtime.host.query(
            (presentation: Presentation): TableFacts | undefined => readTableFacts(presentation, slideId, shapeId))) !== undefined;
        if (isTable) {
            await this.host.renderEditedTable(shapeId);
        } else {
            await this.host.renderCurrentSlide();
        }
    }

    private async runResize(slideId: string, shapeId: string, rect: ResizeRect): Promise<void> {
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        if (!runtime) {
            return;
        }
        const command: ReturnType<typeof createShapeTransformCommand> = createShapeTransformCommand(
            'cmd-' + (++this.commandCounter), 'local', slideId, shapeId, rect);
        const selected: Selection = { kind: 'object', slideId, shapeIds: [shapeId] };
        const result: CommandResult = await runtime.runner.execute(command, selectionToJson(selected), selectionToJson(selected));
        // The whole shape is repainted, not just its text box: the outline (an SVG path) has a new size too.
        await this.repaintShape(slideId, shapeId);
        if (!result.success) {
            return;
        }
        await this.refit(slideId, shapeId);
        this.host.requestThumbnailRefresh(shapeId);
        this.selection.selectObjects(slideId, [shapeId]);
        this.redraw();
        this.say('ShapeResized', this.shapeLabel);
        this.notifyHistory();
    }

    private updateCursor(event: PointerEvent): void {
        const surface: HTMLElement | null = this.layer.hitSurface;
        if (!surface) {
            return;
        }
        const point: SlidePoint = this.layer.clientToSlidePt(event.clientX, event.clientY);
        const hit: ShapeHit | undefined = this.hitAt(point, event);
        if (this.insertArmed) {
            // While a shape or text box is being placed the pointer is a cross (+) everywhere on the slide, as in PowerPoint.
            surface.style.cursor = INSERT_CURSOR;
            return;
        }
        const handle: string | undefined = this.handleAt(event, point);
        surface.style.cursor = handle !== undefined ? RESIZE_CURSORS[handle] :
            this.moveTarget(event, hit, point) !== undefined ? 'move' : this.overCellText(event, point) ? 'text' :
                hit ? (hit.onText ? 'text' : 'move') : '';
    }

    /**
     * Whether the pointer is over a table cell away from the table's frame edge (the part of a cell a press puts the caret in).
     *
     * @param {PointerEvent} event - Pointer event (client position)
     * @param {SlidePoint} point - Pointer in slide points
     * @returns {boolean} True when a press here would place a caret in a cell
     */
    private overCellText(event: PointerEvent, point: SlidePoint): boolean {
        const content: HTMLElement | null = this.contentHost();
        const cell: CellRef | undefined = content ? cellAtPoint(content, event.clientX, event.clientY) : undefined;
        if (!cell) {
            return false;
        }
        const box: ReturnType<HitIndex['getBox']> = this.hitIndex.getBox(cell.shapeId);
        if (!box) {
            return true;
        }
        const b: ShapeBounds = box.bounds;
        const edge: number = Math.min(point.xPt - b.xPt, b.xPt + b.widthPt - point.xPt, point.yPt - b.yPt, b.yPt + b.heightPt - point.yPt);
        const probe: SlidePoint = this.layer.clientToSlidePt(event.clientX + 8, event.clientY);
        return edge >= Math.max(MOVE_BORDER_MAX_PT, Math.abs(probe.xPt - point.xPt));
    }

    /**
     * Starts moving the selected shape: a press on its (already shown) frame border, or anywhere on it once it is
     * selected as an object. Unselected shapes are never moved by a press, so a click always places the caret.
     *
     * @param {PointerEvent} event - Pointer event
     * @param {ShapeHit | undefined} hit - Shape under the pointer, when any
     * @param {SlidePoint} point - Pointer in slide points
     * @returns {boolean} True when a move gesture began
     */
    private startMove(event: PointerEvent, hit: ShapeHit | undefined, point: SlidePoint): boolean {
        const shapeId: string | undefined = this.moveTarget(event, hit, point);
        const current: Selection = this.selection.value;
        if (shapeId === undefined) {
            return false;
        }
        event.preventDefault();
        const begin: (slideId: string | undefined) => void = (slideId: string | undefined): void => {
            if (slideId === undefined) {
                return;
            }
            this.selection.selectObjects(slideId, [shapeId]);
            const gesture: MoveGesture = {
                slideId, shapeId, startX: point.xPt, startY: point.yPt, dx: 0, dy: 0, active: false, clickThrough: true
            };
            this.moving = gesture;
            if (this.layer.hitSurface && typeof this.layer.hitSurface.setPointerCapture === 'function') {
                try {
                    this.layer.hitSurface.setPointerCapture(event.pointerId);
                } catch (error) {
                    this.moving = gesture;
                }
            }
        };
        if (current.kind === 'none') {
            return false;
        }
        // The selection already names the slide, so the gesture starts synchronously and a quick release is never lost.
        begin(current.slideId);
        return true;
    }

    private previewMove(move: MoveGesture): void {
        const content: HTMLElement | null = this.layer.root ? this.layer.root.parentElement : null;
        const offset: string = (move.dx * PX_PER_POINT) + 'px ' + (move.dy * PX_PER_POINT) + 'px';
        if (content) {
            const nodes: Element[] = this.shapeNodes(content, move.shapeId);
            for (let i: number = 0; i < nodes.length; i++) {
                (nodes[i] as HTMLElement).style.setProperty(
                    'translate', this.previewOffset(nodes[i], move.dx * PX_PER_POINT, move.dy * PX_PER_POINT));
            }
        }
        if (this.layer.chrome) {
            this.layer.chrome.style.setProperty('translate', offset);
        }
        // The outline and prompt of the placeholder being moved follow it; those of the other placeholders stay.
        this.promptsOf(move.shapeId).forEach((element: HTMLElement): void => {
            element.style.setProperty('translate', offset);
        });
    }

    /**
     * The outline and prompt elements drawn for one placeholder.
     *
     * @param {string} shapeId - Shape id
     * @returns {HTMLElement[]} The elements (none when the shape is not an empty placeholder)
     */
    private promptsOf(shapeId: string): HTMLElement[] {
        const layer: HTMLElement | null = this.prompts;
        const all: HTMLElement[] = layer ? Array.from(layer.children) as HTMLElement[] : [];
        return all.filter((element: HTMLElement): boolean => element.dataset.shapeId === shapeId);
    }

    private clearPreview(shapeId: string): void {
        const content: HTMLElement | null = this.layer.root ? this.layer.root.parentElement : null;
        if (content) {
            const nodes: Element[] = this.shapeNodes(content, shapeId);
            for (let i: number = 0; i < nodes.length; i++) {
                (nodes[i] as HTMLElement).style.removeProperty('translate');
            }
        }
        if (this.layer.chrome) {
            this.layer.chrome.style.removeProperty('translate');
        }
        this.promptsOf(shapeId).forEach((element: HTMLElement): void => {
            element.style.removeProperty('translate');
        });
    }

    private finishMove(move: MoveGesture, event: PointerEvent): void {
        if (!move.active || (move.dx === 0 && move.dy === 0)) {
            this.clearPreview(move.shapeId);
            // A press on the selected box that did not move is a click into its text: put the caret there.
            if (event.type === 'pointerup' && move.clickThrough) {
                const at: SlidePoint = this.layer.clientToSlidePt(event.clientX, event.clientY);
                const hit: ShapeHit | undefined = this.hitAt(at, event);
                if (hit && hit.text && hit.shapeId === move.shapeId) {
                    this.selection.selectText(move.slideId, move.shapeId, { para: hit.text.paragraphIndex, offset: hit.text.offset });
                }
            }
            return;
        }
        void this.enqueue((): Promise<void> => this.runMove(move.slideId, move.shapeId, move.dx, move.dy)
            .then((): void => this.clearPreview(move.shapeId)));
    }

    /**
     * Arms text-box placement: the next press on the slide draws a box (drag) or places a default one (click), then the
     * caret goes into it. Escape cancels.
     *
     * @returns {void}
     */
    public beginInsertTextBox(): void {
        if (!this.host.getDocumentHost()) {
            return;
        }
        this.selection.clear();
        this.insertArmed = true;
        this.setInsertCursor(true);
        this.focusProxy();
        this.say('PlaceTextBox');
    }

    /**
     * Arms placement of a preset shape (Insert or Home > Shapes): the next press draws it (drag) or places a default one
     * (click), as for a text box. Escape cancels.
     *
     * @param {string} presetId - Preset id from the preset list
     * @returns {void}
     */
    public beginInsertShape(presetId: string): void {
        const preset: ShapePreset | undefined = findPreset(presetId);
        if (!preset || !this.host.getDocumentHost()) {
            return;
        }
        if (preset.kind === 'textbox') {
            // The text box is listed with the shapes (as in PowerPoint's gallery) but is placed as a text box.
            this.beginInsertTextBox();
            return;
        }
        this.selection.clear();
        this.insertPreset = preset;
        this.insertArmed = true;
        void this.readInsertFill();
        this.setInsertCursor(true);
        this.focusProxy();
        this.say('PlaceShape', this.host.localize ? this.host.localize(preset.labelKey) : preset.id);
    }

    /**
     * Whether text-box placement is armed or in progress.
     *
     * @returns {boolean} True while placing
     */
    public get isInserting(): boolean {
        return this.insertArmed;
    }

    private setInsertCursor(on: boolean): void {
        if (this.layer.hitSurface) {
            this.layer.hitSurface.style.cursor = on ? INSERT_CURSOR : '';
        }
    }

    private cancelInsert(): void {
        const gesture: InsertGesture | undefined = this.inserting;
        this.inserting = undefined;
        this.insertPreset = undefined;
        this.insertArmed = false;
        this.setInsertCursor(false);
        if (gesture && gesture.preview && gesture.preview.parentNode) {
            gesture.preview.parentNode.removeChild(gesture.preview);
        }
    }

    private startInsert(event: PointerEvent, point: SlidePoint): void {
        event.preventDefault();
        const gesture: InsertGesture = {
            startX: point.xPt, startY: point.yPt, x: point.xPt, y: point.yPt, width: 0, height: 0,
            endX: point.xPt, endY: point.yPt, active: false, preview: undefined
        };
        this.inserting = gesture;
        if (this.layer.hitSurface && typeof this.layer.hitSurface.setPointerCapture === 'function') {
            try {
                this.layer.hitSurface.setPointerCapture(event.pointerId);
            } catch (error) {
                this.inserting = gesture;
            }
        }
    }

    private moveInsert(gesture: InsertGesture, point: SlidePoint, shift: boolean = false): void {
        const preset: ShapePreset | undefined = this.insertPreset;
        const box: { x: number; y: number; width: number; height: number; endX: number; endY: number } = preset ?
            dragBounds(preset, gesture.startX, gesture.startY, point.xPt, point.yPt, shift) : {
                x: Math.min(gesture.startX, point.xPt), y: Math.min(gesture.startY, point.yPt),
                width: Math.abs(point.xPt - gesture.startX), height: Math.abs(point.yPt - gesture.startY), endX: point.xPt, endY: point.yPt
            };
        gesture.x = box.x;
        gesture.y = box.y;
        gesture.width = box.width;
        gesture.height = box.height;
        gesture.endX = box.endX;
        gesture.endY = box.endY;
        if (!gesture.active && gesture.width + gesture.height >= DRAW_THRESHOLD_PT) {
            gesture.active = true;
        }
        if (!gesture.active || !this.layer.chrome) {
            return;
        }
        if (!gesture.preview) {
            const preview: HTMLElement = document.createElement('div');
            preview.className = 'ej2-pptx-interaction__insert-preview';
            preview.style.cssText = 'position:absolute;box-sizing:border-box;pointer-events:none;' +
                'border:1px dashed var(--pptx-selection-color, #0f6cbd);';
            this.layer.chrome.appendChild(preview);
            gesture.preview = preview;
        }
        if (preset && preset.kind === 'line' && preset.connector !== undefined && preset.connector !== 'straight') {
            this.drawConnectorOutline(gesture.preview, preset, gesture);
            return;
        }
        if (preset && preset.kind === 'line') {
            // A line previews as a dashed segment from the press point to the pointer.
            const length: number = Math.sqrt(gesture.width * gesture.width + gesture.height * gesture.height);
            const angle: number = Math.atan2(gesture.endY - gesture.startY, gesture.endX - gesture.startX);
            gesture.preview.style.border = '0';
            gesture.preview.style.borderTop = '2px dashed var(--pptx-selection-color, #0f6cbd)';
            gesture.preview.style.left = gesture.startX + 'pt';
            gesture.preview.style.top = gesture.startY + 'pt';
            gesture.preview.style.width = length + 'pt';
            gesture.preview.style.height = '0';
            gesture.preview.style.transformOrigin = '0 0';
            gesture.preview.style.transform = 'rotate(' + angle + 'rad)';
            return;
        }
        gesture.preview.style.left = gesture.x + 'pt';
        gesture.preview.style.top = gesture.y + 'pt';
        gesture.preview.style.width = gesture.width + 'pt';
        gesture.preview.style.height = gesture.height + 'pt';
        if (preset) {
            this.drawPresetOutline(gesture.preview, preset, gesture.width, gesture.height);
        }
    }

    /**
     * Draws the outline of the preset being placed inside its preview box, so the shape itself shows while it is dragged out.
     *
     * @param {HTMLElement} preview - Preview box
     * @param {ShapePreset} preset - Preset being placed
     * @param {number} widthPt - Width in points
     * @param {number} heightPt - Height in points
     * @returns {void}
     */
    /**
     * Reads the colour a new shape is filled with (the theme's first accent colour), so the shape being dragged out already has it.
     *
     * @returns {Promise.<void>} Resolves when read
     */
    private async readInsertFill(): Promise<void> {
        const host: DocumentHost | null = this.host.getDocumentHost();
        if (!host) {
            return;
        }
        try {
            const hex: string | undefined = await host.query((presentation: Presentation): string | undefined => {
                const theme: Presentation['theme'] = presentation.theme;
                const value: ReturnType<NonNullable<Presentation['theme']>['colorScheme']['getSlot']> | undefined =
                    theme ? theme.colorScheme.getSlot('accent1') : undefined;
                return value && value.kind === 'srgb' ? value.val : undefined;
            });
            if (hex && /^[0-9a-fA-F]{6}$/.test(hex)) {
                this.insertFill = '#' + hex;
            }
        } catch (error) {
            // the Office blue stays
        }
    }

    /**
     * A fill colour made lighter or darker for a shaded face of a shape (a cube's sides, the top of a can).
     *
     * @param {string} fill - Fill as `#RRGGBB`
     * @param {string} mode - `norm`, `lighten`, `lightenLess`, `darken` or `darkenLess`
     * @returns {string} Colour
     */
    private shaded(fill: string, mode: string): string {
        const toward: number = mode === 'lighten' ? 255 : mode === 'lightenLess' ? 255 : 0;
        const share: number = mode === 'lighten' || mode === 'darken' ? 0.4 : mode === 'lightenLess' || mode === 'darkenLess' ? 0.2 : 0;
        const channel: (offset: number) => number = (offset: number): number =>
            Math.round(parseInt(fill.slice(offset, offset + 2), 16) * (1 - share) + toward * share);
        return 'rgb(' + channel(1) + ',' + channel(3) + ',' + channel(5) + ')';
    }

    /**
     * The outline colour that goes with a fill: the fill darkened, as PowerPoint draws a new shape's line.
     *
     * @param {string} fill - Fill as `#RRGGBB`
     * @returns {string} Outline colour
     */
    private outlineFor(fill: string): string {
        const channel: (offset: number) => number = (offset: number): number =>
            Math.round(parseInt(fill.slice(offset, offset + 2), 16) * 0.68);
        return 'rgb(' + channel(1) + ',' + channel(3) + ',' + channel(5) + ')';
    }

    /**
     * Draws an elbow or curved connector from the press point to the pointer while it is dragged out.
     *
     * @param {HTMLElement} preview - Preview box
     * @param {ShapePreset} preset - Connector preset
     * @param {InsertGesture} gesture - The drag
     * @returns {void}
     */
    private drawConnectorOutline(preview: HTMLElement, preset: ShapePreset, gesture: InsertGesture): void {
        const d: string | undefined = connectorPreviewPath(preset.prst, gesture.width, gesture.height);
        if (!d) {
            return;
        }
        const svgNs: string = 'http://www.w3.org/2000/svg';
        const existing: Element | null = preview.querySelector('svg');
        const svg: Element = existing ? existing : document.createElementNS(svgNs, 'svg');
        if (!existing) {
            svg.setAttribute('aria-hidden', 'true');
            svg.setAttribute('preserveAspectRatio', 'none');
            svg.setAttribute('style', 'position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;');
            preview.appendChild(svg);
            preview.style.border = '0';
            preview.style.borderTop = '0';
        }
        preview.style.left = gesture.x + 'pt';
        preview.style.top = gesture.y + 'pt';
        preview.style.width = gesture.width + 'pt';
        preview.style.height = gesture.height + 'pt';
        preview.style.transform = '';
        svg.setAttribute('viewBox', '0 0 ' + Math.max(gesture.width, 0.01) + ' ' + Math.max(gesture.height, 0.01));
        while (svg.firstChild) {
            svg.removeChild(svg.firstChild);
        }
        const flipH: boolean = gesture.endX < gesture.startX;
        const flipV: boolean = gesture.endY < gesture.startY;
        const path: Element = document.createElementNS(svgNs, 'path');
        path.setAttribute('d', d);
        path.setAttribute('transform', 'translate(' + (flipH ? gesture.width : 0) + ' ' + (flipV ? gesture.height : 0) + ') scale(' +
            (flipH ? -1 : 1) + ' ' + (flipV ? -1 : 1) + ')');
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', this.insertFill);
        path.setAttribute('stroke-width', '2');
        path.setAttribute('vector-effect', 'non-scaling-stroke');
        svg.appendChild(path);
    }

    private drawPresetOutline(preview: HTMLElement, preset: ShapePreset, widthPt: number, heightPt: number): void {
        const paths: PreviewPath[] = presetPreviewShape(preset.prst, widthPt, heightPt);
        if (paths.length === 0) {
            return;                                   // no outline known: the dashed box stays
        }
        const svgNs: string = 'http://www.w3.org/2000/svg';
        const existing: Element | null = preview.querySelector('svg');
        const svg: Element = existing ? existing : document.createElementNS(svgNs, 'svg');
        if (!existing) {
            svg.setAttribute('aria-hidden', 'true');
            svg.setAttribute('preserveAspectRatio', 'none');
            svg.setAttribute('style', 'position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;');
            preview.appendChild(svg);
            // the shape's own outline replaces the dashed box
            preview.style.border = '0';
        }
        svg.setAttribute('viewBox', '0 0 ' + Math.max(widthPt, 0.01) + ' ' + Math.max(heightPt, 0.01));
        while (svg.firstChild) {
            svg.removeChild(svg.firstChild);
        }
        const without: boolean = insertedWithoutFill(preset.prst);
        paths.forEach((shape: PreviewPath): void => {
            const path: Element = document.createElementNS(svgNs, 'path');
            path.setAttribute('d', shape.d);
            // The shape as it will be inserted: the theme's first accent colour (lighter or darker on the shaded faces) with its darker
            // outline, and no outline on a face that is only filled.
            path.setAttribute('fill', shape.fill === 'none' || without ? 'none' : this.shaded(this.insertFill, shape.fill));
            path.setAttribute('stroke', shape.stroke ? this.outlineFor(this.insertFill) : 'none');
            path.setAttribute('stroke-width', '1');
            path.setAttribute('vector-effect', 'non-scaling-stroke');
            svg.appendChild(path);
        });
    }

    private finishInsert(gesture: InsertGesture): void {
        const preset: ShapePreset | undefined = this.insertPreset;
        if (preset) {
            this.finishInsertPreset(gesture, preset);
            return;
        }
        const drawn: boolean = gesture.active;
        const x: number = drawn ? gesture.x : gesture.startX;
        const y: number = drawn ? gesture.y : gesture.startY;
        const width: number = drawn ? Math.max(gesture.width, MIN_BOX_PT) : CLICK_BOX_WIDTH_PT;
        const height: number = drawn ? Math.max(gesture.height, MIN_BOX_PT) : CLICK_BOX_HEIGHT_PT;
        if (gesture.preview && gesture.preview.parentNode) {
            gesture.preview.parentNode.removeChild(gesture.preview);
        }
        this.cancelInsert();
        void this.enqueue((): Promise<void> => this.runInsert(x, y, width, height));
    }

    private finishInsertPreset(gesture: InsertGesture, preset: ShapePreset): void {
        if (gesture.preview && gesture.preview.parentNode) {
            gesture.preview.parentNode.removeChild(gesture.preview);
        }
        const drawn: boolean = gesture.active;
        this.cancelInsert();
        let bounds: { x: number; y: number; width: number; height: number };
        let ends: number[] | undefined;
        if (preset.kind === 'line') {
            const toX: number = drawn ? gesture.endX : gesture.startX + CLICK_SHAPE_PT;
            // A click puts a straight line flat; an elbow or curved connector needs some height to show its shape.
            const toY: number = drawn ? gesture.endY :
                gesture.startY + (preset.connector === undefined || preset.connector === 'straight' ? 0 : CLICK_SHAPE_PT / 2);
            ends = [gesture.startX, gesture.startY, toX, toY];
            bounds = {
                x: Math.min(gesture.startX, toX), y: Math.min(gesture.startY, toY),
                width: Math.abs(toX - gesture.startX), height: Math.abs(toY - gesture.startY)
            };
        } else {
            bounds = drawn ?
                { x: gesture.x, y: gesture.y, width: Math.max(gesture.width, MIN_BOX_PT), height: Math.max(gesture.height, MIN_BOX_PT) } :
                { x: gesture.startX, y: gesture.startY, width: CLICK_SHAPE_PT, height: CLICK_SHAPE_PT };
        }
        void this.enqueue((): Promise<void> => this.runInsertPreset(preset, bounds, ends));
    }

    private async runInsertPreset(
        preset: ShapePreset, bounds: { x: number; y: number; width: number; height: number }, ends: number[] | undefined
    ): Promise<void> {
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        const slideId: string | undefined = await this.currentSlideId();
        if (!runtime || slideId === undefined) {
            return;
        }
        const command: ReturnType<typeof createAddPresetCommand> = createAddPresetCommand(
            'cmd-' + (++this.commandCounter), 'local', slideId, preset.id, bounds, ends);
        const none: JsonValue = selectionToJson({ kind: 'none' });
        const result: CommandResult = await runtime.runner.execute(command, none, none);
        if (!result.success) {
            return;
        }
        const shapeId: string | undefined = await runtime.host.query(
            (presentation: Presentation): string | undefined => topmostShapeId(presentation, slideId));
        await this.host.renderCurrentSlide();
        this.host.requestThumbnailRefresh(shapeId);
        if (shapeId !== undefined) {
            this.selection.selectObjects(slideId, [shapeId]);
        }
        this.say('ShapeAdded', this.host.localize ? this.host.localize(preset.labelKey) : preset.id);
        this.notifyHistory();
    }

    private async runInsert(x: number, y: number, width: number, height: number): Promise<void> {
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        const slideId: string | undefined = await this.currentSlideId();
        if (!runtime || slideId === undefined) {
            return;
        }
        const command: ReturnType<typeof createAddTextBoxCommand> = createAddTextBoxCommand(
            'cmd-' + (++this.commandCounter), 'local', slideId, { x, y, width, height });
        const none: JsonValue = selectionToJson({ kind: 'none' });
        const result: CommandResult = await runtime.runner.execute(command, none, none);
        if (!result.success) {
            return;
        }
        const shapeId: string | undefined = await runtime.host.query(
            (presentation: Presentation): string | undefined => topmostShapeId(presentation, slideId));
        await this.host.renderCurrentSlide();
        this.host.requestThumbnailRefresh(shapeId);
        if (shapeId !== undefined) {
            (this.madeBoxes[slideId] || (this.madeBoxes[slideId] = [])).push(shapeId);
            this.placedAtDepth[shapeId] = runtime.history.length;
            this.selection.selectText(slideId, shapeId, { para: 0, offset: 0 });
            this.ui.restartBlink();
        }
        this.say('TextBoxAdded');
        this.notifyHistory();
    }

    /**
     * Notices when the selection leaves a shape, and removes a text box made in this session that was left empty
     * (PowerPoint does the same when you click away from an empty new text box).
     *
     * @returns {void}
     */
    private trackShapeLeft(): void {
        const current: Selection = this.selection.value;
        const now: { slideId: string; shapeId: string } | undefined = current.kind === 'none' ? undefined :
            { slideId: current.slideId, shapeId: current.kind === 'object' ? current.shapeIds[0] : current.shapeId };
        const left: { slideId: string; shapeId: string } | undefined = this.lastShape;
        this.lastShape = now;
        if (left && (!now || now.shapeId !== left.shapeId || now.slideId !== left.slideId)) {
            const made: string[] | undefined = this.madeBoxes[left.slideId];
            if (made && made.indexOf(left.shapeId) >= 0) {
                void this.enqueue((): Promise<void> => this.removeIfEmpty(left.slideId, left.shapeId));
            }
        }
    }

    private async removeIfEmpty(slideId: string, shapeId: string): Promise<void> {
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        if (!runtime) {
            return;
        }
        const empty: boolean = await runtime.host.query((presentation: Presentation): boolean => {
            for (let i: number = 0; i < presentation.slides.length; i++) {
                if (presentation.slides[i].partName === slideId) {
                    const shape: Shape | undefined = presentation.slides[i].shapes.getById(shapeId);
                    if (!shape || shape.isPlaceholder || !shape.textBody) {
                        return false;
                    }
                    for (let p: number = 0; p < shape.textBody.paragraphs.length; p++) {
                        if (shape.textBody.getTextRange(p).text.length > 0) {
                            return false;
                        }
                    }
                    return true;
                }
            }
            return false;
        });
        if (!empty) {
            return;
        }
        const made: string[] = this.madeBoxes[slideId] || [];
        made.splice(made.indexOf(shapeId), 1);
        if (runtime.history.length === this.placedAtDepth[shapeId]) {
            // Nothing happened since it was added: take the add back as if it never was (no undo/redo trace).
            await runtime.history.undo(runtime.host);
            runtime.history.dropRedo();
            await this.host.renderCurrentSlide();
            this.host.requestThumbnailRefresh(shapeId);
            this.notifyHistory();
        } else {
            await this.runDelete(slideId, shapeId, false);
        }
    }

    /**
     * Keeps a visually hidden list of the slide's shapes (name and text) up to date, so a screen reader can read the
     * slide while the painted slide stays aria-hidden. The list is a mirror: it is never the source of any edit.
     *
     * @returns {void}
     */
    /**
     * Shows the prompt text ("Click to add title") of empty placeholders, in editing only: it is an overlay, so it never
     * reaches the saved file, print or thumbnails, and it disappears as soon as the placeholder has text.
     *
     * @returns {void}
     */
    /**
     * The main slide was painted: the prompts of its empty placeholders are drawn (the hit index reports only slides that have text
     * boxes, so a slide with only a chart or a picture would otherwise keep the prompts of the slide before it).
     *
     * @returns {void}
     */
    public slidePainted(): void {
        this.schedulePrompts();
    }

    private schedulePrompts(): void {
        if (this.promptTimer) {
            this.promptTimer.dispose();
        }
        this.promptTimer = this.scope.timeout((): void => {
            void this.refreshPrompts();
        }, 120);
    }

    private async refreshPrompts(): Promise<void> {
        const host: DocumentHost | null = this.host.getDocumentHost();
        // The prompts have a layer of their own beside the selection chrome: a move or resize preview shifts the whole chrome layer
        // (frame and handles), and the prompts of the other placeholders must stay where they are.
        const root: HTMLElement | null = this.layer.root;
        const slideId: string | undefined = await this.currentSlideId();
        if (!host || !root || slideId === undefined) {
            return;
        }
        const rows: PromptRow[] = await host.query((presentation: Presentation): PromptRow[] => {
            const found: PromptRow[] = [];
            for (let i: number = 0; i < presentation.slides.length; i++) {
                const slide: Slide = presentation.slides[i];
                if (slide.partName !== slideId) {
                    continue;
                }
                for (let j: number = 0; j < slide.shapes.length; j++) {
                    const shape: Shape = slide.shapes[j];
                    if (shape.isPlaceholder && shape.isEmptyPlaceholder) {
                        const prompt: { text: string } | undefined = slide.resolvePlaceholderPrompt(shape);
                        if (prompt && prompt.text) {
                            found.push(readPromptRow(slide, shape, prompt.text));
                        }
                    }
                }
            }
            return found;
        });
        if (!this.prompts) {
            this.prompts = document.createElement('div');
            this.prompts.className = 'ej2-pptx-interaction__prompts';
            this.prompts.setAttribute('aria-hidden', 'true');
            this.prompts.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;';
            root.appendChild(this.prompts);
            this.scope.addCallback((): void => {
                if (this.prompts && this.prompts.parentNode) {
                    this.prompts.parentNode.removeChild(this.prompts);
                }
            });
        }
        this.prompts.innerHTML = '';
        let refined: boolean = false;
        rows.forEach((row: PromptRow): void => {
            // The caret in the empty placeholder uses the size, margin and alignment of the text it will hold.
            const frame0: ReturnType<HitIndex['getEmptyBody']> = this.hitIndex.getEmptyBody(row.id);
            if (frame0 && row.sizePt > 0) {
                const textX0: number = row.isBulleted ? row.leftIndent : row.leftIndent + Math.max(0, row.firstLineIndent);
                this.hitIndex.refineEmptyBody(row.id, row.sizePt * 1.2, textX0, row.align);
                refined = true;
            }
        });
        if (refined) {
            this.redraw();
        }
        rows.forEach((row: PromptRow): void => {
            const box: ReturnType<HitIndex['getBox']> = this.hitIndex.getBox(row.id);
            const layout: ReturnType<HitIndex['getLayout']> = this.hitIndex.getLayout(row.id);
            const frame: ReturnType<HitIndex['getEmptyBody']> = this.hitIndex.getEmptyBody(row.id);
            if (!box || !layout || !frame || !this.prompts) {
                return;
            }
            // The prompt sits where the first line of the placeholder's own text will be: its size, its margin, its anchor.
            const lineHeight: number = row.sizePt > 0 ? row.sizePt * 1.2 : 21.6;
            const textX: number = frame.leftInsetPt + (row.isBulleted ? row.leftIndent : row.leftIndent + Math.max(0, row.firstLineIndent));
            const caret: { xPt: number; topPt: number; heightPt: number } = {
                xPt: textX, topPt: emptyLineTop(layout, frame, lineHeight), heightPt: lineHeight
            };
            // As in PowerPoint: a thin dashed outline marks the empty placeholder, and its prompt is set in the text style the
            // placeholder will use (size, typeface, colour, bullet, alignment), not in a grey system font.
            const outline: HTMLElement = document.createElement('div');
            outline.className = 'ej2-pptx-interaction__placeholder-outline';
            outline.dataset.shapeId = row.id;
            outline.style.cssText = 'position:absolute;box-sizing:border-box;border:1px dashed var(--pptx-placeholder-outline, #8a8a8a);';
            outline.style.left = box.bounds.xPt + 'pt';
            outline.style.top = box.bounds.yPt + 'pt';
            outline.style.width = box.bounds.widthPt + 'pt';
            outline.style.height = box.bounds.heightPt + 'pt';
            this.prompts.appendChild(outline);
            const prompt: HTMLElement = document.createElement('div');
            prompt.className = 'ej2-pptx-interaction__prompt';
            prompt.dataset.shapeId = row.id;
            prompt.style.cssText = 'position:absolute;box-sizing:border-box;white-space:nowrap;overflow:hidden;';
            prompt.style.color = row.color;
            // While the placeholder is being edited its prompt is gone (the text typed replaces it); it comes back when the caret leaves.
            if (this.isEditingShape(row.id)) {
                prompt.style.display = 'none';
            }
            if (row.fontName) {
                prompt.style.fontFamily = '"' + row.fontName.replace(/["\\;{}<>]/g, '') + '", sans-serif';
            }
            prompt.style.fontWeight = row.bold ? 'bold' : 'normal';
            prompt.style.fontStyle = row.italic ? 'italic' : 'normal';
            prompt.style.left = box.bounds.xPt + 'pt';
            prompt.style.width = box.bounds.widthPt + 'pt';
            prompt.style.top = (box.bounds.yPt + caret.topPt) + 'pt';
            prompt.style.height = caret.heightPt + 'pt';
            prompt.style.lineHeight = caret.heightPt + 'pt';
            prompt.style.fontSize = (caret.heightPt / 1.2) + 'pt';
            prompt.style.textAlign = row.align === 'ctr' ? 'center' : row.align === 'r' ? 'right' : 'left';
            prompt.style.paddingLeft = row.align === 'l' || row.align === 'just' ? caret.xPt + 'pt' : '0';
            prompt.textContent = row.text;
            if (row.bullet) {
                // The bullet hangs to the left of the text start by the paragraph's first-line indent.
                const mark: HTMLElement = document.createElement('span');
                mark.textContent = row.bullet;
                mark.style.cssText = 'position:absolute;top:0;';
                mark.style.left = (caret.xPt + Math.min(0, row.firstLineIndent)) + 'pt';
                prompt.appendChild(mark);
            }
            this.prompts.appendChild(prompt);
        });
    }

    private scheduleMirror(): void {
        if (this.mirrorTimer) {
            this.mirrorTimer.dispose();
        }
        this.mirrorTimer = this.scope.timeout((): void => {
            void this.refreshMirror();
        }, 250);
    }

    private async refreshMirror(): Promise<void> {
        const host: DocumentHost | null = this.host.getDocumentHost();
        const root: HTMLElement | null = this.layer.root;
        const slideId: string | undefined = await this.currentSlideId();
        if (!host || !root || slideId === undefined || !this.host.localize) {
            return;
        }
        const rows: Array<{ id: string; name: string; text: string }> = await host.query(
            (presentation: Presentation): Array<{ id: string; name: string; text: string }> => {
                const found: Array<{ id: string; name: string; text: string }> = [];
                for (let i: number = 0; i < presentation.slides.length; i++) {
                    if (presentation.slides[i].partName !== slideId) {
                        continue;
                    }
                    const shapes: ReturnType<Presentation['slides'][0]['shapes']['getById']>[] = [];
                    for (let j: number = 0; j < presentation.slides[i].shapes.length; j++) {
                        shapes.push(presentation.slides[i].shapes[j]);
                    }
                    shapes.forEach((shape: Shape | undefined): void => {
                        if (!shape) {
                            return;
                        }
                        let text: string = '';
                        for (let p: number = 0; shape.textBody && p < shape.textBody.paragraphs.length; p++) {
                            text += (text.length > 0 ? ' ' : '') + shape.textBody.getTextRange(p).text;
                        }
                        found.push({ id: shape.id, name: shape.name, text: text.slice(0, 160) });
                    });
                }
                return found;
            });
        if (!this.mirror) {
            this.mirror = document.createElement('ul');
            this.mirror.className = 'ej2-pptx-a11y-mirror';
            this.mirror.setAttribute('role', 'list');
            this.mirror.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);margin:0;padding:0;' +
                'list-style:none;pointer-events:none;';
            root.appendChild(this.mirror);
            this.scope.addCallback((): void => {
                if (this.mirror && this.mirror.parentNode) {
                    this.mirror.parentNode.removeChild(this.mirror);
                }
            });
        }
        this.mirror.setAttribute('aria-label', this.host.localize('SlideShapes'));
        const empty: string = this.host.localize('EmptyShapeText');
        const current: Selection = this.selection.value;
        const selectedId: string | undefined = current.kind === 'none' ? undefined :
            current.kind === 'object' ? current.shapeIds[0] : current.shapeId;
        this.mirror.innerHTML = '';
        rows.forEach((row: { id: string; name: string; text: string }): void => {
            const item: HTMLElement = document.createElement('li');
            item.textContent = row.name + ': ' + (row.text.length > 0 ? row.text : empty);
            item.setAttribute('data-shape-id', row.id);
            if (row.id === selectedId) {
                item.setAttribute('aria-current', 'true');
            }
            if (this.mirror) {
                this.mirror.appendChild(item);
            }
        });
    }

    private say(key: string, ...args: string[]): void {
        if (this.host.announce && this.host.localize) {
            this.host.announce(this.host.localize(key, ...args));
        }
    }

    /**
     * Announces what is selected (shape name from the document), once per change of shape or kind, and labels the
     * input proxy with it so a screen reader reads the text box the caret is in.
     *
     * @returns {void}
     */
    private announceSelection(): void {
        const current: Selection = this.selection.value;
        const key: string = current.kind === 'none' ? 'none' :
            current.kind + ':' + (current.kind === 'object' ? current.shapeIds.join(',') : current.shapeId);
        if (key === this.announcedKey) {
            return;
        }
        this.announcedKey = key;
        const host: DocumentHost | null = this.host.getDocumentHost();
        if (current.kind === 'none' || !host || !this.host.localize) {
            this.proxy.setAttribute('aria-label', this.host.localize ? this.host.localize('SlideText') : 'Slide text');
            return;
        }
        const slideId: string = current.slideId;
        const shapeId: string = current.kind === 'object' ? current.shapeIds[0] : current.shapeId;
        const kind: 'object' | 'text' = current.kind;
        void host.query((presentation: Presentation): string => {
            for (let i: number = 0; i < presentation.slides.length; i++) {
                if (presentation.slides[i].partName === slideId) {
                    const shape: Shape | undefined = presentation.slides[i].shapes.getById(shapeId);
                    return shape && shape.name ? shape.name : '';
                }
            }
            return '';
        }).then((name: string): void => {
            if (this.announcedKey !== key || !this.host.localize) {
                return;
            }
            const label: string = name.length > 0 ? name : this.host.localize('UnnamedShape');
            this.shapeLabel = label;
            this.proxy.setAttribute('aria-label', this.host.localize('TextInShape', label));
            this.say(kind === 'text' ? 'EditingTextIn' : 'ShapeSelected', label);
        });
    }

    /**
     * Fits an edited shape to its text, folding the result into the step that was just recorded:
     * - grow/shrink to fit (`spAutoFit`): the shape height becomes the height the text needs;
     * - shrink on overflow (`normAutofit`): the font scale steps down until the text fits, or back up when there is room.
     * Other shapes, and documents that were only opened, are never touched.
     *
     * @param {string} slideId - Slide part name
     * @param {string} shapeId - Shape id
     * @returns {Promise.<void>} Resolves when the shape is fitted and repainted
     */
    private async refit(slideId: string, shapeId: string): Promise<void> {
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        const layout: TextBoxLayout | undefined = this.hitIndex.getLayout(shapeId);
        if (!runtime || !layout || layout.textHeightPt === undefined || (layout.autoFitType !== 'shape' && layout.autoFitType !== 'normal')) {
            return;
        }
        const state: { height: number | undefined; scale: number | undefined } = await runtime.host.query(
            (presentation: Presentation): { height: number | undefined; scale: number | undefined } => {
                const shape: Shape = findShape(presentation, slideId, shapeId);
                const fit: { fontScale?: number } | undefined = shape.textBody ? shape.textBody.directProperties.autoFit : undefined;
                return { height: shape.height, scale: fit ? fit.fontScale : undefined };
            });
        if (state.height === undefined) {
            return;
        }
        const stored: number = state.height;
        if (layout.autoFitType === 'shape') {
            if (needsHeightChange(layout.textHeightPt, stored)) {
                await runtime.runner.execute(
                    createAutofitCommand('cmd-' + (++this.commandCounter), 'local', slideId, shapeId, { height: layout.textHeightPt }),
                    undefined, undefined, true);
                await this.host.renderEditedShape(shapeId);
            }
            return;
        }
        const original: number = nearestStep(state.scale);
        const applyStep: (index: number) => Promise<number | undefined> = async (index: number): Promise<number | undefined> => {
            await runtime.host.mutate((presentation: Presentation): void => {
                const shape: Shape = findShape(presentation, slideId, shapeId);
                if (shape.textBody) {
                    shape.textBody.setNormalAutofitScale(FIT_STEPS[index].fontScale, FIT_STEPS[index].lineSpacingReduction, true);
                }
            }, [slideId]);
            await this.host.renderEditedShape(shapeId);
            const fresh: TextBoxLayout | undefined = this.hitIndex.getLayout(shapeId);
            return fresh ? fresh.textHeightPt : undefined;
        };
        let index: number = original;
        try {
            let needed: number | undefined = layout.textHeightPt;
            while (needed !== undefined && !fits(needed, stored) && index < FIT_STEPS.length - 1) {
                index++;
                needed = await applyStep(index);
            }
            if (needed !== undefined && fits(needed, stored)) {
                // Room to spare: take the largest step that still fits.
                while (index > 0) {
                    const bigger: number | undefined = await applyStep(index - 1);
                    if (bigger !== undefined && fits(bigger, stored)) {
                        index--;
                    } else {
                        await applyStep(index);
                        break;
                    }
                }
            }
        } catch (error) {
            index = original;
        }
        // Put the original scale back, then record the final one as part of the edit's history step.
        await runtime.host.mutate((presentation: Presentation): void => {
            const shape: Shape = findShape(presentation, slideId, shapeId);
            if (shape.textBody) {
                try {
                    shape.textBody.setNormalAutofitScale(FIT_STEPS[original].fontScale, FIT_STEPS[original].lineSpacingReduction);
                } catch (error) {
                    index = original;
                }
            }
        }, [slideId]);
        if (index !== original) {
            await runtime.runner.execute(
                createAutofitCommand('cmd-' + (++this.commandCounter), 'local', slideId, shapeId, {
                    fontScale: FIT_STEPS[index].fontScale, lineSpacingReduction: FIT_STEPS[index].lineSpacingReduction
                }),
                undefined, undefined, true);
        }
        await this.host.renderEditedShape(shapeId);
    }

    private notifyHistory(): void {
        this.scheduleFormatState();
        if (this.onHistoryChange) {
            this.onHistoryChange();
        }
    }

    /**
     * Adds a slide with a layout after the current one, as one history step.
     *
     * @param {string} layoutId - One of the nine layout ids
     * @returns {Promise.<boolean>} True when a slide was added
     */
    public addSlide(layoutId: string): Promise<boolean> {
        let done: boolean = false;
        return this.enqueue(async (): Promise<void> => {
            const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
            const slideId: string | undefined = await this.currentSlideId();
            if (!runtime) {
                return;
            }
            const at: number = slideId === undefined ? -1 : await runtime.host.query(
                (presentation: Presentation): number => slideIndexOf(presentation, slideId));
            const total: number = await runtime.host.query((presentation: Presentation): number => presentation.slides.length);
            const index: number = at >= 0 ? at + 1 : total;
            const none: JsonValue = selectionToJson({ kind: 'none' });
            const result: CommandResult = await runtime.runner.execute(
                createAddSlideCommand('cmd-' + (++this.commandCounter), 'local', slideId === undefined ? '' : slideId, layoutId, index), none, none);
            if (!result.success) {
                return;
            }
            await this.afterStructure(result.changedSlideIds[0]);
            this.say('SlideAdded', String(index + 1));
            done = true;
        }).then((): boolean => done);
    }

    /**
     * Deletes the slide at an index as one history step. The last slide of a deck cannot be deleted.
     *
     * @param {number} index - Zero-based slide index
     * @returns {Promise.<boolean>} True when a slide was deleted
     */
    public deleteSlide(index: number): Promise<boolean> {
        let done: boolean = false;
        return this.enqueue(async (): Promise<void> => {
            const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
            if (!runtime) {
                return;
            }
            const partName: string | undefined = await runtime.host.query(
                (presentation: Presentation): string | undefined =>
                    presentation.slides[index] ? presentation.slides[index].partName : undefined);
            if (partName === undefined) {
                return;
            }
            const none: JsonValue = selectionToJson({ kind: 'none' });
            const result: CommandResult = await runtime.runner.execute(
                createDeleteSlideCommand('cmd-' + (++this.commandCounter), 'local', partName), none, none);
            if (!result.success) {
                return;
            }
            await this.afterStructure(result.changedSlideIds[0]);
            this.say('SlideDeleted', String(index + 1));
            done = true;
        }).then((): boolean => done);
    }

    /**
     * Moves a slide to a new position as one history step.
     *
     * @param {number} from - Zero-based index the slide has now
     * @param {number} to - Zero-based index it ends up at
     * @returns {Promise.<boolean>} True when the slide moved
     */
    public moveSlide(from: number, to: number): Promise<boolean> {
        let done: boolean = false;
        return this.enqueue(async (): Promise<void> => {
            const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
            if (!runtime || from === to) {
                return;
            }
            const partName: string | undefined = await runtime.host.query(
                (presentation: Presentation): string | undefined =>
                    presentation.slides[from] ? presentation.slides[from].partName : undefined);
            if (partName === undefined) {
                return;
            }
            const none: JsonValue = selectionToJson({ kind: 'none' });
            const result: CommandResult = await runtime.runner.execute(
                createMoveSlideCommand('cmd-' + (++this.commandCounter), 'local', partName, to), none, none);
            if (!result.success) {
                return;
            }
            await this.afterStructure(partName);
            this.say('SlideMoved', String(to + 1));
            done = true;
        }).then((): boolean => done);
    }

    /**
     * Ctrl+B, Ctrl+I and Ctrl+U: toggles bold, italic or underline of the selection the way the ribbon buttons do (mixed turns on).
     *
     * @param {string} letter - `b`, `i` or `u`
     * @returns {void}
     */
    public toggleCharacterFormat(letter: string): void {
        const state: FormatState | undefined = this.formatCache;
        const on: boolean = !!state && (letter === 'b' ? state.bold : letter === 'i' ? state.italic : state.underline) === true;
        void this.applyFormat(letter === 'b' ? { bold: !on } : letter === 'i' ? { italic: !on } : { underline: on ? 'none' : 'sng' });
    }

    /**
     * The notes pane follows a format applied inside the notes: painted again, caret kept.
     *
     * @param {NotesSelection | undefined} selection - Selection that was formatted
     * @returns {Promise.<void>} Resolves when painted
     */
    private async afterNotesFormat(selection: NotesSelection | undefined): Promise<void> {
        this.lastNotesEdit = undefined;
        if (this.host.notesChanged) {
            await this.host.notesChanged(selection);
        }
        this.notifyHistory();
    }

    /**
     * The notes editor moved its caret or selection: the Font and Paragraph state follows it, and a format waiting at the old caret
     * is dropped.
     *
     * @returns {void}
     */
    public notesSelectionChanged(): void {
        this.dropStalePending();
        this.scheduleFormatState();
    }

    private async afterStructure(focusPartName: string | undefined): Promise<void> {
        this.selection.clear();
        this.cellCaret = null;
        this.drawCellCaret();
        if (this.host.structureChanged) {
            await this.host.structureChanged(focusPartName);
        }
        this.notifyHistory();
    }

    /**
     * One edit of a slide's notes, as a history step. Typing and deleting that continue where the last edit ended, within a second,
     * share one step. Called by the notes editor; the selection is part of the step so undo puts the caret back in the notes.
     *
     * @param {string} slideId - Slide part name
     * @param {number} para - Start paragraph
     * @param {number} offset - Start offset
     * @param {NotesEditArgs} args - The edit
     * @param {NotesSelection} before - Selection before the edit
     * @param {NotesSelection} after - Selection after the edit
     * @param {string} kind - `type`, `delete`, `break`, or a range form of them (never coalesced)
     * @returns {Promise.<boolean>} True when applied
     */
    public editNotes(
        slideId: string, para: number, offset: number, args: NotesEditArgs, before: NotesSelection, after: NotesSelection, kind: string
    ): Promise<boolean> {
        let done: boolean = false;
        return this.enqueue(async (): Promise<void> => {
            const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
            if (!runtime) {
                return;
            }
            const edit: { [key: string]: JsonValue } = { endPara: args.endPara, endOffset: args.endOffset };
            if (args.text !== undefined) {
                edit.text = args.text;
            }
            if (args.paragraphBreak) {
                edit.paragraphBreak = true;
            }
            const pending: PendingFormat | undefined = this.pendingFormat;
            if (pending && pending.shapeId === '' && pending.slideId === slideId && pending.para === para && pending.offset === offset &&
                args.text !== undefined) {
                // The format chosen at the caret goes onto the text typed next.
                edit.format = JSON.parse(JSON.stringify(pending.props)) as JsonValue;
                this.pendingFormat = undefined;
            }
            const now: number = Date.now();
            const last: LastNotesEdit | undefined = this.lastNotesEdit;
            const continues: boolean = !!last && (kind === 'type' || kind === 'delete') && last.kind === kind && last.slideId === slideId &&
                now - last.at < COALESCE_MS && last.depth === runtime.history.length && last.para === before.para &&
                last.offset === before.offset && runtime.history.lastLabel !== undefined;
            const result: CommandResult = await runtime.runner.execute(
                createNotesEditCommand('cmd-' + (++this.commandCounter), 'local', slideId, para, offset, edit),
                notesSelectionToJson(before), notesSelectionToJson(after), continues);
            if (!result.success) {
                return;
            }
            this.lastNotesEdit = { kind, slideId, at: now, depth: runtime.history.length, para: after.para, offset: after.offset };
            this.notifyHistory();
            done = true;
        }).then((): boolean => done);
    }

    /**
     * Moves the selected shape by a distance as one history step.
     *
     * @param {number} dxPt - Horizontal distance in points
     * @param {number} dyPt - Vertical distance in points
     * @returns {Promise.<void>} Resolves when the move is applied and painted
     */
    public nudge(dxPt: number, dyPt: number): Promise<void> {
        const current: Selection = this.selection.value;
        if (current.kind !== 'object' || current.shapeIds.length !== 1) {
            return Promise.resolve();
        }
        const slideId: string = current.slideId;
        const shapeId: string = current.shapeIds[0];
        return this.enqueue((): Promise<void> => this.runMove(slideId, shapeId, dxPt, dyPt));
    }

    /**
     * Deletes the object-selected shape as one history step (Delete or Backspace).
     *
     * @returns {Promise.<void>} Resolves when the shape is gone and the slide is repainted
     */
    public deleteSelectedShape(): Promise<void> {
        const current: Selection = this.selection.value;
        if (current.kind !== 'object' || current.shapeIds.length === 0) {
            return Promise.resolve();
        }
        const slideId: string = current.slideId;
        const shapeId: string = current.shapeIds[0];
        return this.enqueue((): Promise<void> => this.runDelete(slideId, shapeId, true).then((): void => undefined));
    }

    /**
     * What the selection is, for the context menu: text, image, table (caret in a cell or table selected), chart or shape.
     *
     * @returns {string} `none`, `text`, `image`, `table`, `chart`, `shape` or `placeholder`
     */
    public get selectionContext(): 'none' | 'text' | 'image' | 'table' | 'chart' | 'shape' | 'placeholder' {
        if (this.cellCaret) {
            return 'table';
        }
        const current: Selection = this.selection.value;
        if (current.kind === 'text') {
            return 'text';
        }
        if (current.kind !== 'object' || current.shapeIds.length === 0) {
            return 'none';
        }
        const shapeId: string = current.shapeIds[0];
        const placeholder: boolean = current.shapeIds.some((id: string): boolean => {
            const entry: ReturnType<HitIndex['getBox']> = this.hitIndex.getBox(id);
            return !!entry && entry.isPlaceholder;
        });
        if (placeholder) {
            return 'placeholder';
        }
        const box: ReturnType<HitIndex['getBox']> = this.hitIndex.getBox(shapeId);
        const kind: string | undefined = box ? box.kind : undefined;
        if (kind === 'pic') {
            return 'image';
        }
        if (kind === 'graphicFrame') {
            const content: HTMLElement | null = this.contentHost();
            const tables: HTMLElement[] = content ? Array.from(content.querySelectorAll('.ej2-pptx-table')) as HTMLElement[] : [];
            return tables.some((table: HTMLElement): boolean => table.dataset.shapeId === shapeId) ? 'table' : 'chart';
        }
        return 'shape';
    }

    /**
     * Deletes the whole table holding the caret, or the selected table, as one history step.
     *
     * @returns {Promise.<void>} Resolves when the table is gone and the slide is repainted
     */
    public deleteTable(): Promise<void> {
        const caretBox: CellCaret | null = this.cellCaret;
        const current: Selection = this.selection.value;
        const slideId: string | undefined = caretBox ? caretBox.slideId : current.kind === 'object' ? current.slideId : undefined;
        const shapeId: string | undefined = caretBox ? caretBox.shapeId : current.kind === 'object' ? current.shapeIds[0] : undefined;
        if (slideId === undefined || shapeId === undefined || this.selectionContext !== 'table') {
            return Promise.resolve();
        }
        return this.enqueue(async (): Promise<void> => {
            if (await this.runDelete(slideId, shapeId, true)) {
                this.cellCaret = null;
                this.drawCellCaret();
            }
        });
    }

    private async runDelete(slideId: string, shapeId: string, announce: boolean): Promise<boolean> {
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        if (!runtime) {
            return false;
        }
        // A placeholder with content is cleared, not removed: a fresh empty placeholder takes its place (PowerPoint's rule).
        const clearsOnly: boolean = await runtime.host.query((presentation: Presentation): boolean => {
            const shape: Shape = findShape(presentation, slideId, shapeId);
            return shape.isPlaceholder && !shape.isEmptyPlaceholder;
        });
        const command: ReturnType<typeof createDeleteShapeCommand> = createDeleteShapeCommand(
            'cmd-' + (++this.commandCounter), 'local', slideId, shapeId);
        const result: CommandResult = await runtime.runner.execute(
            command, selectionToJson({ kind: 'object', slideId, shapeIds: [shapeId] }), selectionToJson({ kind: 'none' }));
        if (!result.success) {
            return false;
        }
        if (clearsOnly) {
            const fresh: string | undefined = await runtime.host.query(
                (presentation: Presentation): string | undefined => topmostShapeId(presentation, slideId));
            await this.host.renderCurrentSlide();
            this.host.requestThumbnailRefresh(shapeId);
            if (fresh !== undefined) {
                this.selection.selectObjects(slideId, [fresh]);
            }
            this.notifyHistory();
            return true;
        }
        this.selection.clear();
        await this.host.renderCurrentSlide();
        this.host.requestThumbnailRefresh(shapeId);
        if (announce) {
            this.say('ShapeDeleted', this.shapeLabel);
        }
        this.notifyHistory();
        return true;
    }

    private async runMove(slideId: string, shapeId: string, dxPt: number, dyPt: number): Promise<void> {
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        if (!runtime) {
            return;
        }
        const origin: { x: number; y: number } | undefined = await runtime.host.query(
            (presentation: Presentation): { x: number; y: number } | undefined => readBox(presentation, slideId, shapeId));
        if (!origin) {
            return;
        }
        const command: ReturnType<typeof createShapeTransformCommand> = createShapeTransformCommand(
            'cmd-' + (++this.commandCounter), 'local', slideId, shapeId, { x: origin.x + dxPt, y: origin.y + dyPt });
        const selected: Selection = { kind: 'object', slideId, shapeIds: [shapeId] };
        const result: CommandResult = await runtime.runner.execute(command, selectionToJson(selected), selectionToJson(selected));
        if (!result.success) {
            return;
        }
        await this.host.renderCurrentSlide();
        this.host.requestThumbnailRefresh(shapeId);
        this.selection.selectObjects(slideId, [shapeId]);
        this.redraw();
        this.say('ShapeMoved', this.shapeLabel);
        this.notifyHistory();
    }

    private onPointerMove(event: PointerEvent): void {
        if (this.cellDrag) {
            this.dragCell(event);
            return;
        }
        if (this.draggingLine) {
            this.moveLineEnd(this.draggingLine, event);
            return;
        }
        if (this.resizing) {
            this.moveResize(this.resizing, event);
            return;
        }
        if (this.inserting) {
            this.moveInsert(this.inserting, this.layer.clientToSlidePt(event.clientX, event.clientY), event.shiftKey);
            return;
        }
        const gesture: MoveGesture | undefined = this.moving;
        if (gesture) {
            const at: { xPt: number; yPt: number } = this.layer.clientToSlidePt(event.clientX, event.clientY);
            gesture.dx = at.xPt - gesture.startX;
            gesture.dy = at.yPt - gesture.startY;
            if (!gesture.active && Math.abs(gesture.dx) + Math.abs(gesture.dy) >= MOVE_THRESHOLD_PT) {
                gesture.active = true;
            }
            if (gesture.active) {
                this.previewMove(gesture);
            }
            return;
        }
        if (!this.dragging) {
            this.updateCursor(event);
        }
        const current: Selection = this.selection.value;
        if (!this.dragging || current.kind !== 'text' || !this.textSelectionOn()) {
            return;
        }
        const point: { xPt: number; yPt: number } = this.layer.clientToSlidePt(event.clientX, event.clientY);
        const hit: ReturnType<HitIndex['hitTestShapeText']> = this.hitIndex.hitTestShapeText(current.shapeId, point.xPt, point.yPt);
        if (hit) {
            this.selection.selectText(current.slideId, current.shapeId, current.anchor, { para: hit.paragraphIndex, offset: hit.offset });
        }
    }

    private onPointerUp(event: PointerEvent): void {
        this.dragging = false;
        this.pressOpen = false;
        this.cellDrag = undefined;
        const lineDrag: LineDrag | undefined = this.draggingLine;
        if (lineDrag) {
            this.draggingLine = undefined;
            this.finishLineEnd(lineDrag, event.type === 'pointerup');
        }
        const sizing: ResizeGesture | undefined = this.resizing;
        if (sizing) {
            this.resizing = undefined;
            this.finishResize(sizing, event.type === 'pointerup');
        }
        const adding: InsertGesture | undefined = this.inserting;
        if (adding) {
            this.inserting = undefined;
            if (event.type === 'pointerup') {
                this.moveInsert(adding, this.layer.clientToSlidePt(event.clientX, event.clientY), event.shiftKey);
                this.finishInsert(adding);
            } else {
                this.cancelInsert();
            }
        }
        const gesture: MoveGesture | undefined = this.moving;
        this.moving = undefined;
        if (gesture && event.type === 'pointerup') {
            this.finishMove(gesture, event);
        } else if (gesture) {
            this.clearPreview(gesture.shapeId);
        }
        if (this.layer.hitSurface && typeof this.layer.hitSurface.releasePointerCapture === 'function') {
            try {
                this.layer.hitSurface.releasePointerCapture(event.pointerId);
            } catch (error) {
                this.dragging = false;
            }
        }
    }

    private selectWord(slideId: string, shapeId: string, layout: TextBoxLayout, at: TextPosition): void {
        const text: string = paragraphText(layout, at.para);
        const start: number = at.offset >= text.length ? previousWordOffset(text, text.length) :
            previousWordOffset(text, nextBoundary(text, at.offset));
        const end: number = nextWordOffset(text, start);
        const trimmed: number = trimTrailingSpace(text, start, end);
        this.selection.selectText(slideId, shapeId, { para: at.para, offset: start }, { para: at.para, offset: trimmed });
    }

    private selectParagraph(slideId: string, shapeId: string, layout: TextBoxLayout, para: number): void {
        this.selection.selectText(slideId, shapeId, { para, offset: 0 }, { para, offset: paragraphText(layout, para).length });
    }

    // --------------------------------------------------------------- keyboard

    private onEditorKeyDown(event: KeyboardEvent): void {
        const target: HTMLElement | null = event.target as HTMLElement | null;
        if (!target || target === this.proxy || event.defaultPrevented) {
            return;
        }
        const tag: string = (target.tagName || '').toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable || target.closest('.e-popup, .e-dialog')) {
            return;                       // typing in a ribbon box, a menu or a dialog keeps its own keys
        }
        const current: Selection = this.selection.value;
        if (current.kind === 'object' && !this.cellCaret && (event.key === 'Delete' || event.key === 'Backspace')) {
            event.preventDefault();
            void this.deleteSelectedShape();
        }
    }

    private onKeyDown(event: KeyboardEvent): void {
        if (this.composing || event.keyCode === 229) {
            return;
        }
        const modifier: boolean = event.ctrlKey || event.metaKey;
        const key: string = event.key;
        const lower: string = key.toLowerCase();
        if (this.cellCaret && this.cellKeyDown(event)) {
            return;
        }
        if (modifier && lower === 'z') {
            event.preventDefault();
            void (event.shiftKey ? this.redo() : this.undo());
            return;
        }
        if (modifier && lower === 'y') {
            event.preventDefault();
            void this.redo();
            return;
        }
        if (modifier && lower === 'a') {
            event.preventDefault();
            if (this.textSelectionOn()) {
                this.selectAll();
            }
            return;
        }
        if (modifier && (lower === 'c' || lower === 'x' || lower === 'v')) {
            return;
        }
        if (modifier && !event.altKey && (lower === 'b' || lower === 'i' || lower === 'u') && this.selection.value.kind !== 'none') {
            // Ctrl+B / I / U toggle the character format the way the ribbon buttons do (mixed turns on).
            event.preventDefault();
            this.toggleCharacterFormat(lower);
            return;
        }
        if (this.selection.value.kind === 'object' && (key === 'Delete' || key === 'Backspace')) {
            event.preventDefault();
            void this.deleteSelectedShape();
            return;
        }
        if (this.selection.value.kind === 'object' && key === 'Enter' && !modifier) {
            // Enter on a selected box starts editing its text, caret at the end (as in PowerPoint).
            event.preventDefault();
            const chosen: Selection = this.selection.value;
            const layout: TextBoxLayout | undefined = chosen.kind === 'object' ? this.hitIndex.getLayout(chosen.shapeIds[0]) : undefined;
            if (chosen.kind === 'object' && !layout && this.isPaintedTable(chosen.shapeIds[0])) {
                void this.selectCell(chosen.shapeIds[0], 0, 0);
            } else if (chosen.kind === 'object' && layout) {
                const last: number = Math.max(0, paragraphCount(layout) - 1);
                this.selection.selectText(chosen.slideId, chosen.shapeIds[0], { para: last, offset: paragraphText(layout, last).length });
            }
            return;
        }
        if (this.selection.value.kind === 'object' && key.indexOf('Arrow') === 0) {
            event.preventDefault();
            const step: number = modifier ? NUDGE_FINE_PT : NUDGE_PT;
            void this.nudge(key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0,
                            key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0);
            return;
        }
        const move: CaretMove | undefined = moveFor(key, modifier);
        if (move) {
            event.preventDefault();
            this.moveSelection(move, event.shiftKey && this.textSelectionOn());
            return;
        }
        if (key === 'Escape' && this.insertArmed) {
            event.preventDefault();
            this.cancelInsert();
            this.say('PlacementCancelled');
        } else if (key === 'Escape') {
            event.preventDefault();
            this.escape();
        } else if (key === 'Enter' && !modifier) {
            event.preventDefault();
            void this.pressEnter();
        } else if (key === 'Backspace') {
            event.preventDefault();
            void this.deleteText(false);
        } else if (key === 'Delete') {
            event.preventDefault();
            void this.deleteText(true);
        } else if (key === 'Tab' && !modifier && !event.shiftKey && this.selection.value.kind === 'text') {
            event.preventDefault();
            void this.type('\t');
        }
    }

    private onBeforeInput(event: InputEvent): void {
        if (this.cellCaret && !this.composing) {
            const kind: string = event.inputType;
            const data: string = event.dataTransfer ? event.dataTransfer.getData('text/plain') : (event.data || '');
            if ((kind === 'insertText' || kind === 'insertFromPaste' || kind === 'insertFromDrop') && data) {
                event.preventDefault();
                void this.enqueue((): Promise<void> => this.cellType(data));
            } else if (kind === 'insertParagraph') {
                event.preventDefault();
                void this.enqueue((): Promise<void> => this.cellEdit('break'));
            }
            return;
        }
        if (this.composing || this.selection.value.kind !== 'text') {
            return;
        }
        const type: string = event.inputType;
        if (type === 'insertText' && event.data) {
            event.preventDefault();
            void this.type(event.data);
        } else if (type === 'insertFromPaste' || type === 'insertFromDrop') {
            const pasted: string = event.dataTransfer ? event.dataTransfer.getData('text/plain') : (event.data || '');
            event.preventDefault();
            if (pasted) {
                void this.type(pasted);
            }
        } else if (type === 'insertParagraph') {
            event.preventDefault();
            void this.pressEnter();
        }
    }

    private onInput(): void {
        // Fallback for engines that do not cancel beforeinput: take what landed in the proxy.
        if (this.composing) {
            return;
        }
        const value: string = this.proxy.value;
        this.proxy.value = '';
        if (value && this.cellCaret) {
            void this.enqueue((): Promise<void> => this.cellType(value));
        } else if (value && this.selection.value.kind === 'text') {
            void this.type(value);
        }
    }

    private onCompositionEnd(event: CompositionEvent): void {
        this.composing = false;
        const value: string = event.data || this.proxy.value;
        this.proxy.value = '';
        if (value && this.cellCaret) {
            void this.enqueue((): Promise<void> => this.cellType(value));
        } else if (value && this.selection.value.kind === 'text') {
            void this.type(value);
        }
    }

    private selectAll(): void {
        const current: Selection = this.selection.value;
        const layout: TextBoxLayout | undefined = current.kind === 'text' ? this.hitIndex.getLayout(current.shapeId) : undefined;
        if (current.kind !== 'text' || !layout) {
            return;
        }
        const last: number = paragraphCount(layout) - 1;
        this.selection.selectText(current.slideId, current.shapeId, { para: 0, offset: 0 },
                                  { para: last, offset: paragraphText(layout, last).length });
    }

    private escape(): void {
        const current: Selection = this.selection.value;
        if (current.kind === 'text') {
            this.selection.selectObjects(current.slideId, [current.shapeId]);
        } else {
            this.selection.clear();
        }
    }

    private moveSelection(move: CaretMove, extend: boolean): void {
        const current: Selection = this.selection.value;
        const layout: TextBoxLayout | undefined = current.kind === 'text' ? this.hitIndex.getLayout(current.shapeId) : undefined;
        if (current.kind !== 'text' || !layout) {
            return;
        }
        const vertical: boolean = move === 'up' || move === 'down';
        if (!extend && !this.isCollapsed(current) && (move === 'left' || move === 'right')) {
            const ordered: TextPosition[] = orderPositions(current.anchor, current.focus);
            const edge: TextPosition = move === 'left' ? ordered[0] : ordered[1];
            this.selection.selectText(current.slideId, current.shapeId, edge);
            this.xHint = undefined;
            return;
        }
        if (vertical && this.xHint === undefined) {
            const rect: ReturnType<typeof caretRectAt> = caretRectAt(layout, current.focus.para, current.focus.offset);
            this.xHint = rect ? rect.xPt : undefined;
        } else if (!vertical) {
            this.xHint = undefined;
        }
        const next: CaretPosition = moveCaret(layout, caret(current.focus), move, this.xHint);
        const focus: TextPosition = { para: next.para, offset: next.offset };
        this.selection.selectText(current.slideId, current.shapeId, extend ? current.anchor : focus, focus);
    }

    // ------------------------------------------------------------ table cells

    private contentHost(): HTMLElement | null {
        const root: HTMLElement | null = this.layer.root;
        return root ? root.parentElement : null;
    }

    /**
     * A press on a table cell puts the caret in it, as in PowerPoint (the first click on an unselected table selects the table and
     * enters the cell at once). A press on the frame edge of the selected table is left to move it. Double and triple clicks select a
     * word or the paragraph, Shift extends the selection and dragging selects.
     *
     * @param {PointerEvent} event - Pointer event
     * @param {SlidePoint} point - Pointer in slide points
     * @returns {boolean} True when the press was taken
     */
    private pressCell(event: PointerEvent, point: SlidePoint): boolean {
        const content: HTMLElement | null = this.contentHost();
        if (!content) {
            return false;
        }
        const cell: CellRef | undefined = cellAtPoint(content, event.clientX, event.clientY);
        if (!cell) {
            return false;
        }
        const current: Selection = this.selection.value;
        const selectedHere: boolean = current.kind === 'object' && current.shapeIds.length === 1 && current.shapeIds[0] === cell.shapeId;
        const box: ReturnType<HitIndex['getBox']> = this.hitIndex.getBox(cell.shapeId);
        if (box) {
            const b: ShapeBounds = box.bounds;
            const edge: number = Math.min(
                point.xPt - b.xPt, b.xPt + b.widthPt - point.xPt, point.yPt - b.yPt, b.yPt + b.heightPt - point.yPt);
            // About eight screen pixels along the frame edge select the whole table (and move it when dragged), as the border of a
            // table does in PowerPoint; anywhere else in a cell puts the caret there.
            const probe: SlidePoint = this.layer.clientToSlidePt(event.clientX + 8, event.clientY);
            const edgePt: number = Math.max(MOVE_BORDER_MAX_PT, Math.abs(probe.xPt - point.xPt));
            if (edge < edgePt) {
                if (this.cellCaret) {
                    this.cellCaret = null;              // no caret: the table itself is selected, so Delete removes the table
                    this.drawCellCaret();
                }
                return false;
            }
        }
        event.preventDefault();
        this.focusProxy();
        const at: CellPoint = pointInCell(cell.element, event.clientX, event.clientY);
        const paragraphs: HTMLElement[] = paragraphsOf(cell.element);
        const text: string = paragraphs[at.para] ? cellParagraphText(paragraphs[at.para]) : '';
        const enter: (slideId: string) => void = (slideId: string): void => {
            if (!selectedHere) {
                this.selection.selectObjects(slideId, [cell.shapeId]);
            }
            const same: boolean = !!this.cellCaret && this.cellCaret.shapeId === cell.shapeId && this.cellCaret.row === cell.row &&
                this.cellCaret.column === cell.column;
            const ranges: boolean = this.textSelectionOn();
            if (this.clicks >= 3 && ranges) {
                this.enterCell(slideId, cell.shapeId, cell.row, cell.column, at.para, 0, at.para, text.length);
            } else if (this.clicks === 2 && ranges) {
                const word: { start: number; end: number } = wordAt(text, at.offset);
                this.enterCell(slideId, cell.shapeId, cell.row, cell.column, at.para, word.start, at.para, word.end);
            } else if (ranges && event.shiftKey && same && this.cellCaret) {
                this.cellCaret = { ...this.cellCaret, para: at.para, offset: at.offset };
                this.lastCellEdit = undefined;
                this.drawCellCaret();
            } else {
                this.enterCell(slideId, cell.shapeId, cell.row, cell.column, at.para, at.offset, at.para, at.offset);
                if (ranges) {
                    this.cellDrag = { shapeId: cell.shapeId, row: cell.row, column: cell.column };
                }
            }
        };
        if (current.kind !== 'none') {
            enter(current.slideId);
        } else {
            void this.currentSlideId().then((slideId: string | undefined): void => {
                if (slideId !== undefined) {
                    enter(slideId);
                }
            });
        }
        return true;
    }

    /**
     * Dragging inside the cell that took the press extends the selection to the pointer.
     *
     * @param {PointerEvent} event - Pointer event
     * @returns {void}
     */
    private dragCell(event: PointerEvent): void {
        const drag: { shapeId: string; row: number; column: number } | undefined = this.cellDrag;
        const content: HTMLElement | null = this.contentHost();
        const caretBox: CellCaret | null = this.cellCaret;
        if (!drag || !content || !caretBox || (event.buttons & 1) === 0) {
            return;
        }
        const cell: HTMLElement | undefined = findCell(content, drag.shapeId, drag.row, drag.column);
        if (!cell) {
            return;
        }
        const at: CellPoint = pointInCell(cell, event.clientX, event.clientY);
        if (at.para !== caretBox.para || at.offset !== caretBox.offset) {
            this.cellCaret = { ...caretBox, para: at.para, offset: at.offset };
            this.lastCellEdit = undefined;
            this.drawCellCaret();
        }
    }

    private enterCell(
        slideId: string, shapeId: string, row: number, column: number, anchorPara: number, anchorOffset: number, para: number = anchorPara,
        offset: number = anchorOffset
    ): void {
        // The caret is the focus end; the anchor is where the selection started (equal for a plain caret).
        this.cellCaret = { slideId, shapeId, row, column, para: para, offset: offset, anchorPara, anchorOffset };
        this.lastCellEdit = undefined;
        this.drawCellCaret();
        this.say('CellEntered', String(row + 1), String(column + 1));
    }

    /**
     * The selected range of the active cell, ordered.
     *
     * @returns {CellRange | undefined} The range, or undefined without a cell caret
     */
    private cellRange(): CellRange | undefined {
        const c: CellCaret | null = this.cellCaret;
        if (!c) {
            return undefined;
        }
        const a: CellPoint = { para: c.anchorPara, offset: c.anchorOffset };
        const f: CellPoint = { para: c.para, offset: c.offset };
        const before: boolean = a.para < f.para || (a.para === f.para && a.offset <= f.offset);
        return { start: before ? a : f, end: before ? f : a, collapsed: a.para === f.para && a.offset === f.offset };
    }

    /**
     * Draws the selection or the blinking caret of the active cell in the text overlay (in points, so zoom and scroll need nothing
     * more). The caret appears only after a cell was clicked or entered, never just because a table was inserted.
     *
     * @returns {void}
     */
    private drawCellCaret(): void {
        const textUi: HTMLElement | null = this.layer.textUi;
        const content: HTMLElement | null = this.contentHost();
        const caretBox: CellCaret | null = this.cellCaret;
        this.dropStalePending();
        this.scheduleFormatState();
        let element: HTMLElement | null = this.cellCaretElement;
        const hideRects: () => void = (): void => {
            this.cellRectElements.forEach((rect: HTMLElement): void => { rect.style.display = 'none'; });
        };
        if (!textUi || !content || !caretBox) {
            if (element && element.parentNode) {
                element.parentNode.removeChild(element);
            }
            this.cellCaretElement = null;
            this.cellRectElements.forEach((rect: HTMLElement): void => { if (rect.parentNode) { rect.parentNode.removeChild(rect); } });
            this.cellRectElements = [];
            this.stopCellBlink();
            return;
        }
        const cell: HTMLElement | undefined = findCell(content, caretBox.shapeId, caretBox.row, caretBox.column);
        const range: CellRange | undefined = this.cellRange();
        const scale: number = content.offsetWidth > 0 ? content.getBoundingClientRect().width / content.offsetWidth : 1;
        const safe: number = scale > 0 ? scale : 1;
        // Selection highlight: translucent black, the same grey as the text highlight of the text boxes.
        const rects: RectBox[] = cell && range && !range.collapsed ? rangeClientRects(cell, range.start, range.end) : [];
        while (this.cellRectElements.length < rects.length) {
            const rect: HTMLElement = document.createElement('div');
            rect.className = 'ej2-pptx-interaction__selection-rect ej2-pptx-interaction__cell-selection';
            rect.setAttribute('aria-hidden', 'true');
            rect.style.position = 'absolute';
            rect.style.background = 'var(--pptx-text-selection-bg, rgba(0, 0, 0, .31))';
            textUi.appendChild(rect);
            this.cellRectElements.push(rect);
        }
        hideRects();
        rects.forEach((box: RectBox, index: number): void => {
            const at: { xPt: number; yPt: number } = this.layer.clientToSlidePt(box.left, box.top);
            const el: HTMLElement = this.cellRectElements[index];
            el.style.display = '';
            el.style.left = at.xPt + 'pt';
            el.style.top = at.yPt + 'pt';
            el.style.width = (box.width / PX_PER_POINT / safe) + 'pt';
            el.style.height = (box.height / PX_PER_POINT / safe) + 'pt';
        });
        const caretRect: CaretBox | undefined = cell && range && range.collapsed ?
            caretClientRect(cell, caretBox.para, caretBox.offset) : undefined;
        if (!caretRect) {
            if (element) {
                element.style.visibility = 'hidden';
            }
            this.stopCellBlink();
            return;
        }
        if (!element) {
            element = document.createElement('div');
            element.className = 'ej2-pptx-interaction__caret ej2-pptx-interaction__cell-caret';
            element.setAttribute('aria-hidden', 'true');
            element.style.position = 'absolute';
            element.style.background = 'var(--pptx-caret-color, #000)';
            textUi.appendChild(element);
            this.cellCaretElement = element;
        }
        const point: { xPt: number; yPt: number } = this.layer.clientToSlidePt(caretRect.left, caretRect.top);
        element.style.left = point.xPt + 'pt';
        element.style.top = point.yPt + 'pt';
        element.style.width = (1.5 / PX_PER_POINT / safe) + 'pt';
        element.style.height = (caretRect.height / PX_PER_POINT / safe) + 'pt';
        this.startCellBlink();
    }

    /**
     * Shows the cell caret solid and blinks it (like the text caret) from now on.
     *
     * @returns {void}
     */
    private startCellBlink(): void {
        const element: HTMLElement | null = this.cellCaretElement;
        if (!element) {
            return;
        }
        element.style.visibility = 'visible';
        if (!this.cellBlink) {
            this.cellBlink = this.scope.interval((): void => {
                if (this.cellCaretElement) {
                    this.cellCaretElement.style.visibility = this.cellCaretElement.style.visibility === 'hidden' ? 'visible' : 'hidden';
                }
            }, CELL_BLINK_MS);
        }
    }

    private stopCellBlink(): void {
        if (this.cellBlink) {
            this.cellBlink.dispose();
            this.cellBlink = null;
        }
    }

    /**
     * The text selected in the active cell, one string per paragraph, or undefined when nothing is selected.
     *
     * @returns {Array.<string> | undefined} Lines
     */
    private cellSelectedLines(): string[] | undefined {
        const range: CellRange | undefined = this.cellRange();
        const paragraphs: HTMLElement[] = this.cellParagraphs();
        if (!range || range.collapsed || paragraphs.length === 0) {
            return undefined;
        }
        const lines: string[] = [];
        for (let para: number = range.start.para; para <= range.end.para && para < paragraphs.length; para++) {
            const whole: string = cellParagraphText(paragraphs[para]);
            const from: number = para === range.start.para ? range.start.offset : 0;
            const to: number = para === range.end.para ? range.end.offset : whole.length;
            lines.push(whole.slice(from, to));
        }
        return lines;
    }

    private isPaintedTable(shapeId: string): boolean {
        const content: HTMLElement | null = this.contentHost();
        return !!content && findCell(content, shapeId, 0, 0) !== undefined;
    }

    private cellParagraphs(): HTMLElement[] {
        const content: HTMLElement | null = this.contentHost();
        const caretBox: CellCaret | null = this.cellCaret;
        const cell: HTMLElement | undefined = content && caretBox ?
            findCell(content, caretBox.shapeId, caretBox.row, caretBox.column) : undefined;
        return cell ? paragraphsOf(cell) : [];
    }

    private async cellType(text: string): Promise<void> {
        const parts: string[] = text.split(/\r\n|\r|\n/);
        for (let index: number = 0; index < parts.length; index++) {
            if (index > 0) {
                await this.cellEdit('break');
            }
            if (parts[index].length > 0) {
                await this.cellEdit('type', parts[index]);
            }
        }
    }

    /**
     * One edit of the active cell: typing, a paragraph break, or a deletion. A selected range is replaced (or deleted) by it.
     *
     * @param {string} kind - `type`, `break`, `back` or `forward`
     * @param {string} text - Text for `type`
     * @returns {Promise.<void>} Resolves when applied and painted
     */
    private async cellEdit(kind: 'type' | 'break' | 'back' | 'forward', text: string = ''): Promise<void> {
        const caretBox: CellCaret | null = this.cellCaret;
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        const range: CellRange | undefined = this.cellRange();
        if (!caretBox || !runtime || !range) {
            return;
        }
        const paragraphs: HTMLElement[] = this.cellParagraphs();
        const lengthOf: (index: number) => number = (index: number): number =>
            paragraphs[index] ? paragraphLength(paragraphs[index]) : 0;
        let start: CellPoint = range.start;
        let end: CellPoint = range.end;
        let after: CellPoint;
        if (!range.collapsed && (kind === 'back' || kind === 'forward')) {
            after = start;                                          // Backspace or Delete on a selection removes it
        } else if (kind === 'back') {
            if (start.offset > 0) {
                start = { para: start.para, offset: start.offset - 1 };
            } else if (start.para > 0) {
                start = { para: start.para - 1, offset: lengthOf(start.para - 1) };
            } else {
                return;
            }
            after = start;
        } else if (kind === 'forward') {
            if (end.offset < lengthOf(end.para)) {
                end = { para: end.para, offset: end.offset + 1 };
            } else if (end.para < paragraphs.length - 1) {
                end = { para: end.para + 1, offset: 0 };
            } else {
                return;
            }
            after = start;
        } else if (kind === 'break') {
            after = { para: start.para + 1, offset: 0 };
        } else {
            after = { para: start.para, offset: start.offset + text.length };
        }
        const edit: { [key: string]: JsonValue } = { endPara: end.para, endOffset: end.offset };
        const waiting: PendingFormat | undefined = this.pendingFormat;
        if (kind === 'type' && waiting && waiting.cell && range.collapsed && waiting.slideId === caretBox.slideId &&
            waiting.shapeId === caretBox.shapeId && waiting.cell.row === caretBox.row && waiting.cell.column === caretBox.column &&
            waiting.para === start.para && waiting.offset === start.offset) {
            edit.format = JSON.parse(JSON.stringify(waiting.props)) as JsonValue;
            this.pendingFormat = undefined;
        }
        if (kind === 'type') {
            edit.text = text;
        } else if (kind === 'break') {
            edit.paragraphBreak = true;
        }
        const command: ReturnType<typeof createCellEditCommand> = createCellEditCommand(
            'cmd-' + (++this.commandCounter), 'local', caretBox.slideId, caretBox.shapeId, caretBox.row, caretBox.column,
            start.para, start.offset, edit);
        const group: string = kind === 'forward' || kind === 'back' ? 'delete' : kind;
        const now: number = Date.now();
        const last: LastCellEdit | undefined = this.lastCellEdit;
        const continues: boolean = !!last && range.collapsed && group !== 'break' && last.kind === group &&
            last.key === cellKey(caretBox) && now - last.at < COALESCE_MS && last.depth === runtime.history.length &&
            last.para === caretBox.para && last.offset === caretBox.offset && runtime.history.lastLabel !== undefined;
        const selected: JsonValue = selectionToJson({ kind: 'object', slideId: caretBox.slideId, shapeIds: [caretBox.shapeId] });
        const result: CommandResult = await runtime.runner.execute(command, selected, selected, continues);
        if (!result.success) {
            return;
        }
        await this.host.renderEditedTable(caretBox.shapeId);
        await this.growRows(caretBox.slideId, caretBox.shapeId);
        this.host.requestThumbnailRefresh(caretBox.shapeId);
        this.cellCaret = { ...caretBox, para: after.para, offset: after.offset, anchorPara: after.para, anchorOffset: after.offset };
        this.lastCellEdit = {
            kind: group, key: cellKey(caretBox), at: now, depth: runtime.history.length, para: after.para, offset: after.offset
        };
        this.selection.selectObjects(caretBox.slideId, [caretBox.shapeId]);
        this.drawCellCaret();
        this.notifyHistory();
    }

    /**
     * Rows grow to hold their wrapped text, as in PowerPoint: any painted row taller than its stored height is stored taller,
     * folded into the edit that caused it.
     *
     * @param {string} slideId - Slide id
     * @param {string} shapeId - Table shape id
     * @returns {Promise.<void>} Resolves when done
     */
    private async growRows(slideId: string, shapeId: string): Promise<void> {
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        const content: HTMLElement | null = this.contentHost();
        if (!runtime || !content) {
            return;
        }
        const facts: TableFacts | undefined = await runtime.host.query(
            (presentation: Presentation): TableFacts | undefined => readTableFacts(presentation, slideId, shapeId));
        const tables: HTMLElement[] = Array.from(content.querySelectorAll('.ej2-pptx-table')) as HTMLElement[];
        const table: HTMLElement | undefined = tables.filter((candidate: HTMLElement): boolean => candidate.dataset.shapeId === shapeId)[0];
        if (!facts || !table) {
            return;
        }
        const scale: number = content.offsetWidth > 0 ? content.getBoundingClientRect().width / content.offsetWidth : 1;
        const rows: HTMLElement[] = Array.from(table.querySelectorAll('tr')) as HTMLElement[];
        const selected: JsonValue = selectionToJson({ kind: 'object', slideId, shapeIds: [shapeId] });
        let grown: boolean = false;
        for (let index: number = 0; index < rows.length && index < facts.rowHeights.length; index++) {
            const painted: number = rows[index].getBoundingClientRect().height / (scale > 0 ? scale : 1) / PX_PER_POINT;
            if (painted > facts.rowHeights[index] + ROW_GROW_TOLERANCE_PT) {
                const command: ReturnType<typeof createRowHeightCommand> = createRowHeightCommand(
                    'cmd-' + (++this.commandCounter), 'local', slideId, shapeId, index, Math.ceil(painted * 100) / 100);
                const result: CommandResult = await runtime.runner.execute(command, selected, selected, true);
                grown = grown || result.success;
            }
        }
        if (grown) {
            await this.host.renderEditedTable(shapeId);
        }
    }

    /**
     * Moves or extends the cell selection to a new focus.
     *
     * @param {number} para - Focus paragraph
     * @param {number} offset - Focus offset
     * @param {boolean} extend - True (Shift) keeps the anchor
     * @returns {void}
     */
    private moveCellFocus(para: number, offset: number, extend: boolean): void {
        const caretBox: CellCaret | null = this.cellCaret;
        if (!caretBox) {
            return;
        }
        this.cellCaret = extend ? { ...caretBox, para, offset } :
            { ...caretBox, para, offset, anchorPara: para, anchorOffset: offset };
        this.lastCellEdit = undefined;
        this.drawCellCaret();
    }

    /**
     * Keys while a cell has the caret: arrows (Shift extends, Ctrl moves by word), Home and End, Ctrl+A, Tab, Enter, Backspace,
     * Delete, Escape.
     *
     * @param {KeyboardEvent} event - Key event
     * @returns {boolean} True when the key was handled
     */
    private cellKeyDown(event: KeyboardEvent): boolean {
        const caretBox: CellCaret | null = this.cellCaret;
        const range: CellRange | undefined = this.cellRange();
        const modifier: boolean = event.ctrlKey || event.metaKey;
        if (!caretBox || !range || event.altKey) {
            return false;
        }
        const key: string = event.key;
        const lower: string = key.toLowerCase();
        const paragraphs: HTMLElement[] = this.cellParagraphs();
        const lengthOf: (index: number) => number = (index: number): number =>
            paragraphs[index] ? paragraphLength(paragraphs[index]) : 0;
        const textOf: (index: number) => string = (index: number): string => paragraphs[index] ? cellParagraphText(paragraphs[index]) : '';
        if (modifier && lower === 'a') {
            event.preventDefault();
            if (!this.textSelectionOn()) {
                return true;
            }
            const last: number = Math.max(0, paragraphs.length - 1);
            this.cellCaret = { ...caretBox, anchorPara: 0, anchorOffset: 0, para: last, offset: lengthOf(last) };
            this.drawCellCaret();
            return true;
        }
        if (modifier && key !== 'ArrowLeft' && key !== 'ArrowRight') {
            return false;                                        // copy, paste, undo and the rest are handled elsewhere
        }
        const extend: boolean = event.shiftKey && this.textSelectionOn();
        switch (key) {
        case 'Escape':
            event.preventDefault();
            this.cellCaret = null;
            this.drawCellCaret();
            return true;
        case 'ArrowLeft':
            event.preventDefault();
            if (!extend && !range.collapsed) {
                this.moveCellFocus(range.start.para, range.start.offset, false);
            } else if (modifier) {
                if (caretBox.offset > 0) {
                    this.moveCellFocus(caretBox.para, previousWordStart(textOf(caretBox.para), caretBox.offset), extend);
                } else if (caretBox.para > 0) {
                    this.moveCellFocus(caretBox.para - 1, lengthOf(caretBox.para - 1), extend);
                }
            } else if (caretBox.offset > 0) {
                this.moveCellFocus(caretBox.para, caretBox.offset - 1, extend);
            } else if (caretBox.para > 0) {
                this.moveCellFocus(caretBox.para - 1, lengthOf(caretBox.para - 1), extend);
            }
            return true;
        case 'ArrowRight':
            event.preventDefault();
            if (!extend && !range.collapsed) {
                this.moveCellFocus(range.end.para, range.end.offset, false);
            } else if (modifier) {
                if (caretBox.offset < lengthOf(caretBox.para)) {
                    this.moveCellFocus(caretBox.para, nextWordStart(textOf(caretBox.para), caretBox.offset), extend);
                } else if (caretBox.para < paragraphs.length - 1) {
                    this.moveCellFocus(caretBox.para + 1, 0, extend);
                }
            } else if (caretBox.offset < lengthOf(caretBox.para)) {
                this.moveCellFocus(caretBox.para, caretBox.offset + 1, extend);
            } else if (caretBox.para < paragraphs.length - 1) {
                this.moveCellFocus(caretBox.para + 1, 0, extend);
            }
            return true;
        case 'Home':
            event.preventDefault();
            this.moveCellFocus(caretBox.para, 0, extend);
            return true;
        case 'End':
            event.preventDefault();
            this.moveCellFocus(caretBox.para, lengthOf(caretBox.para), extend);
            return true;
        case 'ArrowUp':
        case 'ArrowDown':
            event.preventDefault();
            this.cellVertical(key === 'ArrowUp' ? -1 : 1, extend);
            return true;
        case 'Tab':
            event.preventDefault();
            void this.enqueue((): Promise<void> => this.cellTab(event.shiftKey ? -1 : 1));
            return true;
        case 'Enter':
            event.preventDefault();
            void this.enqueue((): Promise<void> => this.cellEdit('break'));
            return true;
        case 'Backspace':
            event.preventDefault();
            void this.enqueue((): Promise<void> => this.cellEdit('back'));
            return true;
        case 'Delete':
            event.preventDefault();
            void this.enqueue((): Promise<void> => this.cellEdit('forward'));
            return true;
        default:
            return false;
        }
    }

    /**
     * Moves the caret one line up or down, into the neighbouring cell at the edge of a cell (Shift extends inside the cell).
     *
     * @param {number} direction - -1 for up, 1 for down
     * @param {boolean} extend - Keep the anchor
     * @returns {void}
     */
    private cellVertical(direction: number, extend: boolean): void {
        const caretBox: CellCaret | null = this.cellCaret;
        const content: HTMLElement | null = this.contentHost();
        const cell: HTMLElement | undefined = content && caretBox ?
            findCell(content, caretBox.shapeId, caretBox.row, caretBox.column) : undefined;
        const rect: CaretBox | undefined = cell && caretBox ? caretClientRect(cell, caretBox.para, caretBox.offset) : undefined;
        if (!caretBox || !content || !cell || !rect) {
            return;
        }
        const x: number = rect.left + 1;
        const y: number = direction < 0 ? rect.top - rect.height / 2 : rect.top + rect.height * 1.5;
        const target: CellRef | undefined = cellAtPoint(content, x, y);
        if (!target || target.shapeId !== caretBox.shapeId) {
            return;
        }
        const at: CellPoint = pointInCell(target.element, x, y);
        if (target.row === caretBox.row && target.column === caretBox.column) {
            this.moveCellFocus(at.para, at.offset, extend);
            return;
        }
        this.cellCaret = {
            ...caretBox, row: target.row, column: target.column, para: at.para, offset: at.offset,
            anchorPara: at.para, anchorOffset: at.offset
        };
        this.lastCellEdit = undefined;
        this.drawCellCaret();
    }

    /**
     * Tab and Shift+Tab: next or previous cell; Tab in the last cell adds a row (PowerPoint's rule).
     *
     * @param {number} direction - 1 for next, -1 for previous
     * @returns {Promise.<void>} Resolves when moved
     */
    private async cellTab(direction: number): Promise<void> {
        const caretBox: CellCaret | null = this.cellCaret;
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        if (!caretBox || !runtime) {
            return;
        }
        const facts: TableFacts | undefined = await runtime.host.query(
            (presentation: Presentation): TableFacts | undefined =>
                readTableFacts(presentation, caretBox.slideId, caretBox.shapeId));
        if (!facts) {
            return;
        }
        let row: number = caretBox.row;
        let column: number = caretBox.column + direction;
        if (column >= facts.columns) {
            column = 0;
            row++;
        } else if (column < 0) {
            column = facts.columns - 1;
            row--;
        }
        if (row < 0) {
            return;
        }
        if (row >= facts.rowHeights.length) {
            const done: boolean = await this.tableStructure('insertRowBelow', caretBox.row);
            if (!done) {
                return;
            }
        }
        const content: HTMLElement | null = this.contentHost();
        const target: HTMLElement | undefined = content ? findCell(content, caretBox.shapeId, row, column) : undefined;
        const targetParagraphs: HTMLElement[] = target ? paragraphsOf(target) : [];
        const lastPara: number = Math.max(0, targetParagraphs.length - 1);
        // PowerPoint selects the cell's text on Tab, so typing replaces it.
        const end: number = targetParagraphs[lastPara] ? paragraphLength(targetParagraphs[lastPara]) : 0;
        this.cellCaret = { ...caretBox, row, column, para: lastPara, offset: end, anchorPara: 0, anchorOffset: 0 };
        this.lastCellEdit = undefined;
        this.drawCellCaret();
    }

    /**
     * Inserts or deletes a row or column of the table that holds the caret (or the selected table) as one step.
     *
     * @param {string} op - Operation (see table commands)
     * @param {number} index - Row or column index
     * @returns {Promise.<boolean>} True when applied
     */
    private async tableStructure(op: TableOp, index: number): Promise<boolean> {
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        const caretBox: CellCaret | null = this.cellCaret;
        const current: Selection = this.selection.value;
        const slideId: string | undefined = caretBox ? caretBox.slideId : current.kind === 'object' ? current.slideId : undefined;
        const shapeId: string | undefined = caretBox ? caretBox.shapeId : current.kind === 'object' ? current.shapeIds[0] : undefined;
        if (!runtime || slideId === undefined || shapeId === undefined) {
            return false;
        }
        const command: ReturnType<typeof createTableStructureCommand> = createTableStructureCommand(
            'cmd-' + (++this.commandCounter), 'local', slideId, shapeId, op, index);
        const selected: JsonValue = selectionToJson({ kind: 'object', slideId, shapeIds: [shapeId] });
        const result: CommandResult = await runtime.runner.execute(command, selected, selected);
        if (!result.success) {
            return false;
        }
        this.lastCellEdit = undefined;
        await this.host.renderEditedTable(shapeId);
        this.host.requestThumbnailRefresh(shapeId);
        const removed: boolean = await runtime.host.query(
            (presentation: Presentation): boolean => readTableFacts(presentation, slideId, shapeId) === undefined);
        if (removed) {
            this.cellCaret = null;
            this.selection.clear();
        } else {
            this.selection.selectObjects(slideId, [shapeId]);
        }
        this.drawCellCaret();
        this.notifyHistory();
        return true;
    }

    /**
     * Table structure for the host API: acts on the caret's row and column (or the first cell of a selected table).
     *
     * @param {string} op - `insertRowAbove`, `insertRowBelow`, `insertColumnLeft`, `insertColumnRight`, `deleteRow`, `deleteColumn`
     * @returns {Promise.<boolean>} True when applied
     */
    public changeTable(op: TableOp): Promise<boolean> {
        let done: boolean = false;
        return this.enqueue(async (): Promise<void> => {
            const caretBox: CellCaret | null = this.cellCaret;
            const row: number = caretBox ? caretBox.row : 0;
            const column: number = caretBox ? caretBox.column : 0;
            done = await this.tableStructure(op, op.indexOf('Column') >= 0 ? column : row);
        }).then((): boolean => done);
    }

    /**
     * Puts the caret at the end of a cell's text.
     *
     * @param {string} shapeId - Table shape id
     * @param {number} row - Row
     * @param {number} column - Column
     * @returns {Promise.<void>} Resolves when placed
     */
    public async selectCell(shapeId: string, row: number, column: number): Promise<void> {
        const slideId: string | undefined = await this.currentSlideId();
        const content: HTMLElement | null = this.contentHost();
        if (slideId === undefined || !content) {
            return;
        }
        this.selection.selectObjects(slideId, [shapeId]);
        const cell: HTMLElement | undefined = findCell(content, shapeId, row, column);
        const paragraphs: HTMLElement[] = cell ? paragraphsOf(cell) : [];
        const last: number = Math.max(0, paragraphs.length - 1);
        const end: number = paragraphs[last] ? paragraphLength(paragraphs[last]) : 0;
        this.enterCell(slideId, shapeId, row, column, last, end);
    }

    // ------------------------------------------------------------ edit plumbing

    private async editSelection(args: TextEditArgs): Promise<void> {
        const current: Selection = this.selection.value;
        if (current.kind !== 'text') {
            return;
        }
        const ordered: TextPosition[] = orderPositions(current.anchor, current.focus);
        const start: TextPosition = ordered[0];
        const end: TextPosition = ordered[1];
        const pending: FormatProps | undefined = this.pendingFor(current, start);
        const edit: TextEditArgs = {
            endPara: end.para, endOffset: end.offset,
            ...(args.text === undefined ? {} : { text: args.text }),
            ...(args.paragraphBreak === undefined ? {} : { paragraphBreak: args.paragraphBreak }),
            ...(pending && args.text !== undefined ? { format: pending } : {})
        };
        if (pending && args.text !== undefined) {
            this.pendingFormat = undefined;
        }
        const after: TextPosition = args.paragraphBreak ? { para: start.para + 1, offset: 0 } :
            { para: start.para, offset: start.offset + (args.text ? args.text.length : 0) };
        await this.runEdit(current, start, edit, after);
    }

    private async runEdit(
        current: TextSelection, start: TextPosition, args: TextEditArgs, after: TextPosition
    ): Promise<void> {
        const runtime: { runner: CommandRunner; history: History; host: DocumentHost } | null = this.runtime();
        if (!runtime) {
            return;
        }
        const command: ReturnType<typeof createTextEditCommand> = createTextEditCommand(
            'cmd-' + (++this.commandCounter), 'local', current.slideId, current.shapeId, start.para, start.offset, args);
        // One undo step per burst: typing (or deleting) that continues right where the last edit ended, within a second.
        const kind: string = args.paragraphBreak ? 'break' : args.text ? 'type' : 'delete';
        const now: number = Date.now();
        const last: LastEdit | undefined = this.lastEdit;
        const continues: boolean = !!last && kind !== 'break' && last.kind === kind && last.shapeId === current.shapeId &&
            last.slideId === current.slideId && now - last.at < COALESCE_MS && last.depth === runtime.history.length &&
            (kind === 'delete' ?
                (args.endPara === last.end.para && args.endOffset === last.end.offset) ||
                (start.para === last.end.para && start.offset === last.end.offset) :
                last.end.para === start.para && last.end.offset === start.offset) &&
            this.isCollapsed(current) && runtime.history.lastLabel !== undefined;
        // Inside one operation (a paste) every command after the first folds into the first one's step.
        const folded: boolean = this.batchOpen && !this.batchFirst;
        this.batchFirst = false;
        const result: CommandResult = await runtime.runner.execute(
            command, selectionToJson(current), selectionToJson({ ...current, anchor: after, focus: after }), continues || folded);
        if (!result.success) {
            return;
        }
        this.lastEdit = { kind, shapeId: current.shapeId, slideId: current.slideId, at: now, end: after, depth: runtime.history.length };
        await this.host.renderEditedShape(current.shapeId);
        await this.refit(current.slideId, current.shapeId);
        this.host.requestThumbnailRefresh(current.shapeId);
        this.selection.selectText(current.slideId, current.shapeId, after);
        this.ui.restartBlink();
        this.notifyHistory();
    }

    private async afterHistoryStep(selection: JsonValue | undefined, step?: HistoryStep): Promise<void> {
        if (step && step.structural) {
            // The slide list itself changed: leave any selection, rebuild the strip and show the slide the step names.
            this.selection.clear();
            this.cellCaret = null;
            this.drawCellCaret();
            if (this.host.structureChanged) {
                await this.host.structureChanged(step.focusPartName);
            }
            this.notifyHistory();
            return;
        }
        const notesSelection: NotesSelection | undefined = notesSelectionFromJson(selection);
        if (notesSelection) {
            this.lastNotesEdit = undefined;
            if (this.host.notesChanged) {
                await this.host.notesChanged(notesSelection);
            }
            this.notifyHistory();
            return;
        }
        const restored: Selection | undefined = selectionFromJson(selection);
        const shown: string | undefined = await this.host.getCurrentSlideId();
        const stepShape: string | undefined = restored && restored.kind === 'text' ? restored.shapeId : undefined;
        if (restored && restored.kind === 'text' && shown !== undefined && restored.slideId !== shown) {
            await this.host.showSlide(restored.slideId);
        } else if (restored && restored.kind === 'object' && shown !== undefined && restored.slideId !== shown) {
            await this.host.showSlide(restored.slideId);
        } else if (restored && restored.kind === 'text') {
            await this.host.renderEditedShape(restored.shapeId);
        } else if (restored && restored.kind === 'object' && restored.shapeIds.length === 1) {
            await this.repaintShape(restored.slideId, restored.shapeIds[0]);
        } else {
            await this.host.renderCurrentSlide();
        }
        this.host.requestThumbnailRefresh(stepShape);
        if (restored && restored.kind === 'text') {
            this.selection.selectText(restored.slideId, restored.shapeId, restored.anchor, restored.focus);
        } else if (restored && restored.kind === 'object') {
            this.selection.selectObjects(restored.slideId, restored.shapeIds);
        } else {
            this.redraw();
        }
        this.ui.restartBlink();
        this.notifyHistory();
    }

    /**
     * The history, but only while it belongs to the document that is open now (a reopened document starts empty).
     *
     * @returns {History | null} The history
     */
    private liveHistory(): History | null {
        return this.history && this.runtimeHost === this.host.getDocumentHost() ? this.history : null;
    }

    private runtime(): { runner: CommandRunner; history: History; host: DocumentHost } | null {
        const host: DocumentHost | null = this.host.getDocumentHost();
        if (!host) {
            return null;
        }
        if (host !== this.runtimeHost || !this.runner || !this.history) {
            this.runtimeHost = host;
            this.history = new History();
            this.runner = new CommandRunner(host, this.history);
            this.runner.addHandler(textEditHandler);
            this.runner.addHandler(shapeTransformHandler);
            this.runner.addHandler(addTextBoxHandler);
            this.runner.addHandler(deleteShapeHandler);
            this.runner.addHandler(autofitHandler);
            this.runner.addHandler(addPresetHandler);
            this.runner.addHandler(lineEndsHandler);
            this.runner.addHandler(pasteHandler);
            this.runner.addHandler(addPictureHandler);
            this.runner.addHandler(replacePictureHandler);
            this.runner.addHandler(textFormatHandler);
            this.runner.addHandler(paragraphFormatHandler);
            this.runner.addHandler(addTableHandler);
            this.runner.addHandler(cellEditHandler);
            this.runner.addHandler(tableStructureHandler);
            this.runner.addHandler(rowHeightHandler);
            this.runner.addHandler(addSlideHandler);
            this.runner.addHandler(deleteSlideHandler);
            this.runner.addHandler(moveSlideHandler);
            this.runner.addHandler(notesEditHandler);
            host.onChange((): void => {
                this.fragmentKey = '';
                this.refreshFragments();
            });
        }
        return { runner: this.runner, history: this.history, host };
    }

    private enqueue(task: () => Promise<void>): Promise<void> {
        const run: Promise<void> = this.queue.then(task);
        this.queue = run.then((): void => undefined, (): void => undefined);
        return run;
    }

    private async currentSlideId(): Promise<string | undefined> {
        this.slideId = await this.host.getCurrentSlideId();
        return this.slideId;
    }

    private isCollapsed(selection: TextSelection): boolean {
        return selection.anchor.para === selection.focus.para && selection.anchor.offset === selection.focus.offset;
    }

    // ------------------------------------------------------------------- draw

    /**
     * Whether the caret is in a shape (so its prompt text must not show).
     *
     * @param {string} shapeId - Shape id
     * @returns {boolean} True while editing the shape's text
     */
    private isEditingShape(shapeId: string): boolean {
        const current: Selection = this.selection.value;
        return current.kind === 'text' && current.shapeId === shapeId;
    }

    /**
     * Hides the prompt of the placeholder being edited and shows the others, at once (the prompts are redrawn a moment later).
     *
     * @returns {void}
     */
    private syncPromptVisibility(): void {
        if (!this.prompts) {
            return;
        }
        Array.from(this.prompts.children).forEach((child: Element): void => {
            const element: HTMLElement = child as HTMLElement;
            if (element.dataset.shapeId !== undefined) {
                element.style.display = this.isEditingShape(element.dataset.shapeId) ? 'none' : '';
            }
        });
    }

    private afterSelectionChange(): void {
        const now: Selection = this.selection.value;
        this.syncPromptVisibility();
        this.schedulePrompts();
        if (this.cellCaret && !(now.kind === 'object' && now.shapeIds.length === 1 && now.shapeIds[0] === this.cellCaret.shapeId)) {
            this.cellCaret = null;
            this.lastCellEdit = undefined;
        }
        this.dropStalePending();
        this.scheduleFormatState();
        if (this.layer.hitSurface) {
            // While something is selected a touch drag moves or resizes it, so the page must not scroll or zoom under the finger.
            this.layer.hitSurface.style.touchAction = this.selection.value.kind === 'none' ? 'pan-x pan-y pinch-zoom' : 'none';
        }
        this.trackShapeLeft();
        this.announceSelection();
        this.scheduleMirror();
        this.refreshFragments();
        this.redraw();
        this.ui.restartBlink();
        if (this.selection.value.kind !== 'none') {
            this.focusProxy();
        }
    }

    private redraw(): void {
        const current: Selection = this.selection.value;
        this.ui.render(current);
        this.positionProxy(current);
        this.drawCellCaret();
    }

    private positionProxy(selection: Selection): void {
        if (selection.kind !== 'text') {
            return;
        }
        const bounds: ReturnType<HitIndex['getBounds']> = this.hitIndex.getBounds(selection.shapeId);
        const rect: ReturnType<HitIndex['caretAt']> = this.hitIndex.caretAt(selection.shapeId, selection.focus.para, selection.focus.offset);
        if (bounds && rect) {
            this.proxy.style.left = (bounds.xPt + rect.xPt) + 'pt';
            this.proxy.style.top = (bounds.yPt + rect.topPt) + 'pt';
            this.proxy.style.height = rect.heightPt + 'pt';
        }
    }

    /**
     * Gives the slide's input back the focus after a ribbon command, once the ribbon has finished closing its menu (it takes the
     * focus back to its button), so Delete, the arrows and typing reach the new object.
     *
     * @returns {void}
     */
    private refocusProxy(): void {
        this.focusProxy();
        this.scope.timeout((): void => this.focusProxy(), 150);
    }

    private focusProxy(): void {
        if (document.activeElement !== this.proxy) {
            try {
                this.proxy.focus({ preventScroll: true });
            } catch (error) {
                this.proxy.focus();
            }
        }
    }
}

/**
 * @param {TextPosition} position - Position
 * @returns {CaretPosition} Downstream caret at the position
 */
function caret(position: TextPosition): CaretPosition {
    return { para: position.para, offset: position.offset, affinity: 'downstream' };
}

/**
 * @param {string} key - KeyboardEvent.key
 * @param {boolean} modifier - Ctrl or Cmd held
 * @returns {CaretMove | undefined} The caret movement the key asks for
 */
function moveFor(key: string, modifier: boolean): CaretMove | undefined {
    switch (key) {
    case 'ArrowLeft': return modifier ? 'wordLeft' : 'left';
    case 'ArrowRight': return modifier ? 'wordRight' : 'right';
    case 'ArrowUp': return 'up';
    case 'ArrowDown': return 'down';
    case 'Home': return modifier ? 'documentStart' : 'lineStart';
    case 'End': return modifier ? 'documentEnd' : 'lineEnd';
    default: return undefined;
    }
}

/**
 * @param {string} text - Paragraph text
 * @param {number} offset - Offset
 * @returns {number} Offset of the character after the one at `offset` (so a click inside a word finds that word)
 */
function nextBoundary(text: string, offset: number): number {
    return Math.min(text.length, offset + 1);
}

/**
 * @param {string} text - Paragraph text
 * @param {number} start - Range start
 * @param {number} end - Range end
 * @returns {number} End with trailing spaces left out
 */
function trimTrailingSpace(text: string, start: number, end: number): number {
    let result: number = end;
    while (result > start && /\s/.test(text.charAt(result - 1))) {
        result--;
    }
    return result;
}

/**
 * The word range for a caret strictly inside a word.
 *
 * @param {TextPosition} caret - Collapsed caret
 * @param {string} text - Text of the caret's paragraph
 * @returns {FormatRange | undefined} The word, or undefined when the caret is not inside one
 */
function wordTarget(caret: TextPosition, text: string): FormatRange | undefined {
    const word: WordRange | undefined = resolveWordAtCaret(text, caret.offset);
    return word ? { sp: caret.para, so: word.start, ep: caret.para, eo: word.end } : undefined;
}

/**
 * The parts of a format state a pending caret format overrides.
 *
 * @param {FormatProps} props - Pending properties
 * @returns {Partial<FormatState>} Overrides
 */
function pendingOverrides(props: FormatProps): Partial<FormatState> {
    const out: { [key: string]: unknown } = {};
    if (typeof props.bold === 'boolean') { out.bold = props.bold; }
    if (typeof props.italic === 'boolean') { out.italic = props.italic; }
    if (props.underline !== undefined && props.underline !== null) { out.underline = props.underline !== 'none'; }
    if (props.strike !== undefined && props.strike !== null) { out.strike = props.strike !== 'noStrike'; }
    if (typeof props.fontSize === 'number') { out.fontSize = props.fontSize; }
    if (typeof props.fontName === 'string') { out.fontName = props.fontName; }
    return out as Partial<FormatState>;
}

/**
 * @param {TextBoxLayout} layout - Layout of a text body
 * @returns {boolean} True when no paragraph holds any text
 */
function hasNoText(layout: TextBoxLayout): boolean {
    for (let para: number = 0; para < paragraphCount(layout); para++) {
        if (paragraphText(layout, para).length > 0) {
            return false;
        }
    }
    return true;
}

/**
 * @param {Selection} selection - Selection
 * @returns {JsonValue} Plain JSON copy
 */
function selectionToJson(selection: Selection): JsonValue {
    return JSON.parse(JSON.stringify(selection));
}

/**
 * @param {JsonValue | undefined} value - JSON from a history step
 * @returns {Selection | undefined} The selection when the data has the expected shape
 */
function selectionFromJson(value: JsonValue | undefined): Selection | undefined {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return undefined;
    }
    if (value.kind === 'text' && typeof value.slideId === 'string' && typeof value.shapeId === 'string' &&
        isPosition(value.anchor) && isPosition(value.focus)) {
        return { kind: 'text', slideId: value.slideId, shapeId: value.shapeId, anchor: toPosition(value.anchor), focus: toPosition(value.focus) };
    }
    if (value.kind === 'object' && typeof value.slideId === 'string' && Array.isArray(value.shapeIds)) {
        const ids: string[] = [];
        value.shapeIds.forEach((id: JsonValue): void => {
            if (typeof id === 'string') { ids.push(id); }
        });
        return { kind: 'object', slideId: value.slideId, shapeIds: ids };
    }
    return undefined;
}

/**
 * @param {JsonValue | undefined} value - Candidate
 * @returns {boolean} Whether it is a text position
 */
function isPosition(value: JsonValue | undefined): boolean {
    return !!value && typeof value === 'object' && !Array.isArray(value) &&
        typeof value.para === 'number' && typeof value.offset === 'number';
}

/**
 * @param {JsonValue | undefined} value - A validated position
 * @returns {TextPosition} Position
 */
function toPosition(value: JsonValue | undefined): TextPosition {
    const source: { [key: string]: JsonValue } = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    return { para: Number(source.para), offset: Number(source.offset) };
}

/**
 * Notes selection as history JSON.
 *
 * @param {NotesSelection} selection - The selection
 * @returns {JsonValue} Plain data
 */
function notesSelectionToJson(selection: NotesSelection): JsonValue {
    return {
        kind: 'notes', slideId: selection.slideId, anchorPara: selection.anchorPara, anchorOffset: selection.anchorOffset,
        para: selection.para, offset: selection.offset
    };
}

/**
 * Notes selection read back from history JSON.
 *
 * @param {JsonValue | undefined} value - Stored selection
 * @returns {NotesSelection | undefined} The selection, or undefined when the value is not a notes selection
 */
function notesSelectionFromJson(value: JsonValue | undefined): NotesSelection | undefined {
    if (value === null || value === undefined || typeof value !== 'object' || Array.isArray(value) || value.kind !== 'notes') {
        return undefined;
    }
    const slideId: JsonValue = value.slideId;
    const numbers: JsonValue[] = [value.anchorPara, value.anchorOffset, value.para, value.offset];
    if (typeof slideId !== 'string' || numbers.some((n: JsonValue): boolean => typeof n !== 'number')) {
        return undefined;
    }
    return {
        slideId, anchorPara: Number(numbers[0]), anchorOffset: Number(numbers[1]), para: Number(numbers[2]), offset: Number(numbers[3])
    };
}
