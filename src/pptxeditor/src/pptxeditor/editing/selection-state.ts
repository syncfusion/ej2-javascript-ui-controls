/**
 * Editing selection state (plan section 2.1, 5c rule 6).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * The selection is plain data: slide id, shape ids, paragraph index and UTF-16
 * offsets. It never holds a DOM node or a live library handle, so history,
 * journals and collaboration can store it as is.
 */

import { IDisposable } from './lifecycle/disposable-store';

/**
 * A caret or range end inside a shape's text.
 *
 * @private
 */
export interface TextPosition {
    /** Paragraph index. */
    readonly para: number;
    /** UTF-16 offset in the paragraph text. */
    readonly offset: number;
}

/**
 * Nothing selected.
 *
 * @private
 */
export interface EmptySelection {
    /** Selection kind. */
    readonly kind: 'none';
}

/**
 * One or more shapes selected as objects.
 *
 * @private
 */
export interface ObjectSelection {
    /** Selection kind. */
    readonly kind: 'object';
    /** Slide id (slide part name). */
    readonly slideId: string;
    /** Selected shape ids. */
    readonly shapeIds: ReadonlyArray<string>;
}

/**
 * A caret (anchor equals focus) or text range inside one shape.
 *
 * @private
 */
export interface TextSelection {
    /** Selection kind. */
    readonly kind: 'text';
    /** Slide id (slide part name). */
    readonly slideId: string;
    /** Shape id. */
    readonly shapeId: string;
    /** Where the selection started. */
    readonly anchor: TextPosition;
    /** Where the caret is. */
    readonly focus: TextPosition;
}

/**
 * Any selection.
 *
 * @private
 */
export type Selection = EmptySelection | ObjectSelection | TextSelection;

/**
 * Listener for selection changes.
 *
 * @private
 */
export type SelectionListener = (selection: Selection, previous: Selection) => void;

/**
 * The current selection with change notification.
 *
 * @private
 */
export class SelectionState {
    private current: Selection = { kind: 'none' };
    private readonly listeners: SelectionListener[] = [];

    /**
     * The current selection (a plain object; do not mutate).
     *
     * @returns {Selection} Current selection
     */
    public get value(): Selection {
        return this.current;
    }

    /**
     * Clears the selection.
     *
     * @returns {void}
     */
    public clear(): void {
        this.update({ kind: 'none' });
    }

    /**
     * Selects shapes as objects. An empty list clears the selection.
     *
     * @param {string} slideId - Slide id
     * @param {Array.<string>} shapeIds - Shape ids
     * @returns {void}
     */
    public selectObjects(slideId: string, shapeIds: ReadonlyArray<string>): void {
        this.update(shapeIds.length === 0 ? { kind: 'none' } : { kind: 'object', slideId, shapeIds: shapeIds.slice() });
    }

    /**
     * Places a caret or selects a text range inside a shape.
     *
     * @param {string} slideId - Slide id
     * @param {string} shapeId - Shape id
     * @param {TextPosition} anchor - Range start
     * @param {TextPosition} focus - Caret position; equals anchor for a caret
     * @returns {void}
     */
    public selectText(slideId: string, shapeId: string, anchor: TextPosition, focus: TextPosition = anchor): void {
        this.update({
            kind: 'text', slideId, shapeId,
            anchor: { para: anchor.para, offset: anchor.offset },
            focus: { para: focus.para, offset: focus.offset }
        });
    }

    /**
     * Subscribes to changes.
     *
     * @param {SelectionListener} listener - Called after each change with the new and previous selection
     * @returns {IDisposable} Handle that unsubscribes
     */
    public onChange(listener: SelectionListener): IDisposable {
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

    /**
     * True when the selection is a collapsed caret.
     *
     * @returns {boolean} Whether a caret (no range) is selected
     */
    public get isCaret(): boolean {
        const selection: Selection = this.current;
        return selection.kind === 'text' &&
            selection.anchor.para === selection.focus.para && selection.anchor.offset === selection.focus.offset;
    }

    private update(next: Selection): void {
        const previous: Selection = this.current;
        if (JSON.stringify(previous) === JSON.stringify(next)) {
            return;
        }
        this.current = next;
        this.listeners.slice().forEach((listener: SelectionListener): void => listener(next, previous));
    }
}
