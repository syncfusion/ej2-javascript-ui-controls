/**
 * Slide commands (plan groups 11 and 12): add a slide with one of the nine layouts, delete a slide, move a slide.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * All are JSON, addressed by slide part name, and one history step. They change the slide list, so they report operations that
 * undo and redo them (see `structural.ts`) instead of XML snapshots.
 */

import { Presentation, Slide, SlideLayoutType, SlideLayoutTypeValue } from '@syncfusion/ej2-pptx';
import { Command, CommandHandler, JsonObject } from './command-types';
import { findSlideByPart, slideIndexOf, StructuralChange } from './structural';
import { findLayout } from '../slides/layout-list';

/** Command type that adds a slide. @private */
export const SLIDE_ADD: string = 'slide.add';
/** Command type that deletes a slide. @private */
export const SLIDE_DELETE: string = 'slide.delete';
/** Command type that moves a slide. @private */
export const SLIDE_MOVE: string = 'slide.move';

/**
 * Builds a `slide.add` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} afterPartName - Part name of the slide the new one follows (its layout master is used); empty for the end
 * @param {string} layout - Layout id from the layout list (for example `obj`)
 * @param {number} index - Zero-based position of the new slide
 * @returns {Command} The command
 * @private
 */
export function createAddSlideCommand(id: string, clientId: string, afterPartName: string, layout: string, index: number): Command {
    const args: JsonObject = { layout, index, after: afterPartName };
    return { id, clientId, scope: { kind: 'slide', id: afterPartName }, type: SLIDE_ADD, target: {}, args };
}

/**
 * Builds a `slide.delete` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} partName - Slide part name
 * @returns {Command} The command
 * @private
 */
export function createDeleteSlideCommand(id: string, clientId: string, partName: string): Command {
    return { id, clientId, scope: { kind: 'slide', id: partName }, type: SLIDE_DELETE, target: {}, args: {} };
}

/**
 * Builds a `slide.move` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} partName - Slide part name
 * @param {number} to - Zero-based position the slide ends up at
 * @returns {Command} The command
 * @private
 */
export function createMoveSlideCommand(id: string, clientId: string, partName: string, to: number): Command {
    return { id, clientId, scope: { kind: 'slide', id: partName }, type: SLIDE_MOVE, target: {}, args: { to } };
}

/**
 * Reads the numeric member of command arguments.
 *
 * @param {Command} command - The command
 * @param {string} name - Member name
 * @returns {number} The value
 */
function numberArg(command: Command, name: string): number {
    const raw: Command['args'] = command.args;
    const value: unknown = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw[name] : undefined;
    if (typeof value !== 'number' || !isFinite(value)) {
        throw new Error(command.type + ' needs a number "' + name + '".');
    }
    return value;
}

/**
 * Handler for {@link SLIDE_ADD}: a new slide with the chosen layout at an index, in the master of the slide it follows.
 *
 * @private
 */
/**
 * The library layout type of a layout id of the New Slide gallery.
 *
 * @param {string} id - Layout id (one of the nine)
 * @returns {SlideLayoutTypeValue} Library layout type
 */
function layoutTypeOf(id: string): SlideLayoutTypeValue {
    switch (id) {
    case 'title': return SlideLayoutType.Title;
    case 'secHead': return SlideLayoutType.SectionHeader;
    case 'twoObj': return SlideLayoutType.TwoContent;
    case 'twoTxTwoObj': return SlideLayoutType.Comparison;
    case 'titleOnly': return SlideLayoutType.TitleOnly;
    case 'blank': return SlideLayoutType.Blank;
    case 'objTx': return SlideLayoutType.ContentWithCaption;
    case 'picTx': return SlideLayoutType.PictureWithCaption;
    default: return SlideLayoutType.TitleAndContent;
    }
}

/**
 * Handler of the add-slide command.
 *
 * @private
 */
export const addSlideHandler: CommandHandler = {
    type: SLIDE_ADD,
    touchedSlideIds: (): string[] => [],
    label: (): string => 'New slide',
    apply: (): void => {
        throw new Error('slide.add changes the slide list.');
    },
    applyStructural: (presentation: Presentation, command: Command): StructuralChange => {
        const raw: Command['args'] = command.args;
        const layoutId: unknown = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw.layout : undefined;
        const afterId: unknown = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw.after : undefined;
        if (typeof layoutId !== 'string' || !findLayout(layoutId)) {
            throw new Error('slide.add needs one of the nine layouts.');
        }
        const index: number = Math.max(0, Math.min(presentation.slides.length, Math.floor(numberArg(command, 'index'))));
        const after: Slide | undefined = typeof afterId === 'string' && afterId.length > 0 && slideIndexOf(presentation, afterId) >= 0 ?
            findSlideByPart(presentation, afterId) : undefined;
        const layout: SlideLayoutTypeValue = layoutTypeOf(layoutId);
        // The gallery shows the layouts of the master of the slide the new one follows.
        const reference: Slide | undefined = after ? after : (index > 0 ? presentation.slides[index - 1] : undefined);
        const slide: Slide = presentation.slides.add(reference ? { layout, index, master: reference.layout.master } : { layout, index });
        const partName: string = slide.partName;
        const at: number = slideIndexOf(presentation, partName);
        return {
            undo: [{ kind: 'remove', partName }],
            redo: [{ kind: 'insert', index: at, snapshot: presentation.exportSlideSnapshot(slide) }],
            focusPartName: partName
        };
    }
};

/**
 * Handler for {@link SLIDE_DELETE}: removes a slide (its notes and media go with it); the last slide of a deck cannot be deleted.
 *
 * @private
 */
export const deleteSlideHandler: CommandHandler = {
    type: SLIDE_DELETE,
    touchedSlideIds: (): string[] => [],
    label: (): string => 'Delete slide',
    apply: (): void => {
        throw new Error('slide.delete changes the slide list.');
    },
    applyStructural: (presentation: Presentation, command: Command): StructuralChange => {
        const partName: string = command.scope.id;
        const index: number = slideIndexOf(presentation, partName);
        if (index < 0) {
            throw new Error('Slide ' + partName + ' was not found.');
        }
        if (presentation.slides.length <= 1) {
            throw new Error('A presentation keeps at least one slide.');
        }
        const slide: Slide = presentation.slides[index];
        const snapshot: ReturnType<Presentation['exportSlideSnapshot']> = presentation.exportSlideSnapshot(slide);
        presentation.slides.remove(slide);
        // The slide that now sits where the deleted one was (or the new last one) is shown next.
        const focus: Slide = presentation.slides[Math.min(index, presentation.slides.length - 1)];
        return {
            undo: [{ kind: 'insert', index, snapshot }],
            redo: [{ kind: 'remove', partName }],
            focusPartName: focus.partName
        };
    }
};

/**
 * Handler for {@link SLIDE_MOVE}: reorders a slide.
 *
 * @private
 */
export const moveSlideHandler: CommandHandler = {
    type: SLIDE_MOVE,
    touchedSlideIds: (): string[] => [],
    label: (): string => 'Move slide',
    apply: (): void => {
        throw new Error('slide.move changes the slide list.');
    },
    applyStructural: (presentation: Presentation, command: Command): StructuralChange => {
        const partName: string = command.scope.id;
        const from: number = slideIndexOf(presentation, partName);
        const to: number = Math.floor(numberArg(command, 'to'));
        if (from < 0) {
            throw new Error('Slide ' + partName + ' was not found.');
        }
        if (to < 0 || to >= presentation.slides.length) {
            throw new Error('A slide can only move to a position inside the deck.');
        }
        if (to !== from) {
            presentation.slides.move(presentation.slides[from], to);
        }
        return {
            undo: to === from ? [] : [{ kind: 'move', partName, to: from }],
            redo: to === from ? [] : [{ kind: 'move', partName, to }],
            focusPartName: partName
        };
    }
};
