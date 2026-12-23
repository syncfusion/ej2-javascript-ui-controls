/**
 * Undo/redo history of part snapshots, capped by bytes and count (plan section 2.4).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * Entries hold serialized slide XML and JSON selection data only: no DOM and no
 * live library handles.
 */

import { Presentation } from '@syncfusion/ej2-pptx';
import { DocumentHost } from '../document-host';
import { IDisposable } from '../lifecycle/disposable-store';
import { JsonValue } from './command-types';
import { applyStructuralOps, NotesPartState, StructuralChange, structuralSize } from './structural';

/**
 * A serialized slide part.
 *
 * @private
 */
export interface PartSnapshot {
    /** Slide part name. */
    readonly partName: string;
    /** Serialized slide XML. */
    readonly xml: string;
}

/**
 * One undoable step.
 *
 * @private
 */
export interface HistoryEntry {
    /** Label shown to the user, for example "Typing". */
    readonly label: string;
    /** Slide ids the step changed. */
    readonly slideIds: ReadonlyArray<string>;
    /** Parts before the step. */
    readonly before: ReadonlyArray<PartSnapshot>;
    /** Parts after the step. */
    readonly after: ReadonlyArray<PartSnapshot>;
    /** Selection before the step (JSON, ids and offsets only). */
    readonly selectionBefore?: JsonValue;
    /** Selection after the step. */
    readonly selectionAfter?: JsonValue;
    /** Notes slide parts before the step, when it edits notes. */
    readonly notesBefore?: ReadonlyArray<NotesPartState>;
    /** Notes slide parts after the step. */
    readonly notesAfter?: ReadonlyArray<NotesPartState>;
    /** For a step that changed the slide list: the operations that undo and redo it (`before` and `after` are then empty). */
    readonly structural?: StructuralChange;
}

/**
 * History limits.
 *
 * @private
 */
export interface HistoryLimits {
    /** Maximum number of steps kept. */
    readonly maxEntries: number;
    /** Maximum retained snapshot size in bytes (UTF-16 estimate). */
    readonly maxBytes: number;
}

/**
 * Default desktop limits (plan section 5.2): 16 MB and 200 steps.
 *
 * @private
 */
export const DESKTOP_HISTORY_LIMITS: HistoryLimits = { maxEntries: 200, maxBytes: 16 * 1024 * 1024 };

/**
 * Result of an undo or redo.
 *
 * @private
 */
export interface HistoryStep {
    /** Label of the step that was undone or redone. */
    readonly label: string;
    /** Slide ids that changed. */
    readonly slideIds: ReadonlyArray<string>;
    /** Selection to restore. */
    readonly selection?: JsonValue;
    /** True when the step changed the slide list, so the slide strip must be rebuilt. */
    readonly structural?: boolean;
    /** Part name of the slide to show after a structural step. */
    readonly focusPartName?: string;
}

/**
 * Undo/redo stacks over the document host.
 *
 * @private
 */
export class History {
    private undoStack: HistoryEntry[] = [];
    private redoStack: HistoryEntry[] = [];
    private bytes: number = 0;
    private readonly limits: HistoryLimits;
    private readonly listeners: Array<() => void> = [];

    /**
     * Creates a history.
     *
     * @param {HistoryLimits} limits - Byte and count caps
     */
    public constructor(limits: HistoryLimits = DESKTOP_HISTORY_LIMITS) {
        this.limits = limits;
    }

    /**
     * Whether an undo step exists.
     *
     * @returns {boolean} True when undo is possible
     */
    public get canUndo(): boolean {
        return this.undoStack.length > 0;
    }

    /**
     * Whether a redo step exists.
     *
     * @returns {boolean} True when redo is possible
     */
    public get canRedo(): boolean {
        return this.redoStack.length > 0;
    }

    /**
     * Retained snapshot bytes of both stacks (UTF-16 estimate).
     *
     * @returns {number} Byte estimate
     */
    public get size(): number {
        return this.bytes;
    }

    /**
     * Number of undo steps.
     *
     * @returns {number} Step count
     */
    public get length(): number {
        return this.undoStack.length;
    }

    /**
     * Label of the newest undo step, if any.
     *
     * @returns {string | undefined} Label
     */
    public get lastLabel(): string | undefined {
        const entry: HistoryEntry | undefined = this.undoStack[this.undoStack.length - 1];
        return entry ? entry.label : undefined;
    }

    /**
     * Records a step and clears the redo stack. The oldest steps are dropped while the
     * count or byte cap is exceeded; the newest step is always kept.
     *
     * @param {HistoryEntry} entry - The step
     * @returns {void}
     */
    public push(entry: HistoryEntry): void {
        this.redoStack.forEach((dropped: HistoryEntry): void => {
            this.bytes -= entrySize(dropped);
        });
        this.redoStack = [];
        this.undoStack.push(entry);
        this.bytes += entrySize(entry);
        while (this.undoStack.length > 1 &&
            (this.undoStack.length > this.limits.maxEntries || this.bytes > this.limits.maxBytes)) {
            const oldest: HistoryEntry | undefined = this.undoStack.shift();
            if (oldest) {
                this.bytes -= entrySize(oldest);
            }
        }
        this.notify();
    }

    /**
     * Replaces the "after" state of the newest step, so a derived change (such as the re-fit of a text box that follows
     * typing) is undone and redone together with the step that caused it.
     *
     * @param {Array.<PartSnapshot>} after - Parts as they are now
     * @param {JsonValue} selectionAfter - Selection to restore on redo, when it changed
     * @param {Array.<NotesPartState>} notesAfter - Notes parts as they are now, when the step edits notes
     * @returns {boolean} False when there is no step to amend
     */
    public amendLast(
        after: ReadonlyArray<PartSnapshot>, selectionAfter?: JsonValue, notesAfter?: ReadonlyArray<NotesPartState>
    ): boolean {
        const entry: HistoryEntry | undefined = this.undoStack[this.undoStack.length - 1];
        if (!entry) {
            return false;
        }
        this.bytes -= entrySize(entry);
        const amended: HistoryEntry = {
            ...entry, after,
            ...(selectionAfter === undefined ? {} : { selectionAfter }),
            ...(notesAfter === undefined ? {} : { notesAfter })
        };
        this.undoStack[this.undoStack.length - 1] = amended;
        this.bytes += entrySize(amended);
        return true;
    }

    /**
     * Forgets every redo step (used after an undo that must not be redoable).
     *
     * @returns {void}
     */
    public dropRedo(): void {
        this.redoStack.forEach((dropped: HistoryEntry): void => {
            this.bytes -= entrySize(dropped);
        });
        this.redoStack = [];
        this.notify();
    }

    /**
     * Forgets the newest step without changing the document (the caller already put the document back).
     *
     * @returns {boolean} False when there was no step
     */
    public discardLast(): boolean {
        const entry: HistoryEntry | undefined = this.undoStack.pop();
        if (!entry) {
            return false;
        }
        this.bytes -= entrySize(entry);
        this.notify();
        return true;
    }

    /**
     * Undoes the newest step.
     *
     * @param {DocumentHost} host - Document host
     * @returns {Promise.<HistoryStep | undefined>} The step, or undefined when nothing to undo
     */
    public async undo(host: DocumentHost): Promise<HistoryStep | undefined> {
        const entry: HistoryEntry | undefined = this.undoStack[this.undoStack.length - 1];
        if (!entry) {
            return undefined;
        }
        const structural: StructuralChange | undefined = entry.structural;
        await host.mutate((presentation: Presentation): void => {
            if (structural) {
                applyStructuralOps(presentation, structural.undo);
            } else {
                presentation.restorePartsXml(entry.before);
                if (entry.notesBefore) {
                    presentation.restoreNotesXml(entry.notesBefore);
                }
            }
        }, entry.slideIds, !!structural, !!entry.notesBefore);
        this.undoStack.pop();
        this.redoStack.push(entry);
        this.notify();
        return {
            label: entry.label, slideIds: entry.slideIds, selection: entry.selectionBefore,
            ...(structural ? { structural: true, focusPartName: undoFocus(structural) } : {})
        };
    }

    /**
     * Redoes the newest undone step.
     *
     * @param {DocumentHost} host - Document host
     * @returns {Promise.<HistoryStep | undefined>} The step, or undefined when nothing to redo
     */
    public async redo(host: DocumentHost): Promise<HistoryStep | undefined> {
        const entry: HistoryEntry | undefined = this.redoStack[this.redoStack.length - 1];
        if (!entry) {
            return undefined;
        }
        const structural: StructuralChange | undefined = entry.structural;
        await host.mutate((presentation: Presentation): void => {
            if (structural) {
                applyStructuralOps(presentation, structural.redo);
            } else {
                presentation.restorePartsXml(entry.after);
                if (entry.notesAfter) {
                    presentation.restoreNotesXml(entry.notesAfter);
                }
            }
        }, entry.slideIds, !!structural, !!entry.notesAfter);
        this.redoStack.pop();
        this.undoStack.push(entry);
        this.notify();
        return {
            label: entry.label, slideIds: entry.slideIds, selection: entry.selectionAfter,
            ...(structural ? { structural: true, focusPartName: structural.focusPartName } : {})
        };
    }

    /**
     * Drops every step (document close or reload).
     *
     * @returns {void}
     */
    public clear(): void {
        this.undoStack = [];
        this.redoStack = [];
        this.bytes = 0;
        this.notify();
    }

    /**
     * Subscribes to stack changes (for `canUndo`/`canRedo` state).
     *
     * @param {Function} listener - Called after every push, undo, redo and clear
     * @returns {IDisposable} Handle that unsubscribes
     */
    public onChange(listener: () => void): IDisposable {
        this.listeners.push(listener);
        return {
            dispose: (): void => {
                const index: number = this.listeners.indexOf(listener);
                if (index >= 0) {
                    this.listeners.splice(index, 1);
                }
            }
        };
    }

    private notify(): void {
        this.listeners.slice().forEach((listener: () => void): void => listener());
    }
}

/**
 * Estimated retained bytes of a step (UTF-16).
 *
 * @param {HistoryEntry} entry - The step
 * @returns {number} Byte estimate
 */
function entrySize(entry: HistoryEntry): number {
    let size: number = 0;
    entry.before.concat(entry.after).forEach((part: PartSnapshot): void => {
        size += part.xml.length * 2;
    });
    (entry.notesBefore || []).concat(entry.notesAfter || []).forEach((part: NotesPartState): void => {
        size += (part.xml ? part.xml.length : 0) * 2;
    });
    if (entry.structural) {
        size += structuralSize(entry.structural.undo) + structuralSize(entry.structural.redo);
    }
    return size;
}

/**
 * Where to look after undoing a structural step: the slide the undone operation brings back or leaves in place.
 *
 * @param {StructuralChange} change - The step
 * @returns {string | undefined} Slide part name
 */
function undoFocus(change: StructuralChange): string | undefined {
    for (let i: number = 0; i < change.undo.length; i++) {
        const op: StructuralChange['undo'][number] = change.undo[i];
        if (op.kind === 'move') {
            return op.partName;
        }
        if (op.kind === 'insert') {
            return op.snapshot.slidePartName;
        }
    }
    return undefined;
}
