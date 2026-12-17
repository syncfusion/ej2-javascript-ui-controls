/**
 * Shape position and size command (plan section 2.3): `shape.transform`.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * One command moves and/or resizes a shape, so a drag, a resize or an arrow-key nudge is a single history
 * step. Values are absolute, in points, and written through the library `Shape.x/y/width/height` properties.
 * Members left out are not changed.
 */

import { AutoShapeType, Picture, Presentation, Shape, ShapeBounds, ShapeFragment, Slide } from '@syncfusion/ej2-pptx';
import { findPreset, insertedWithoutFill, ShapePreset } from '../shapes/preset-list';
import { Command, CommandHandler, JsonObject } from './command-types';

/** Command type of the shape transform. @private */
export const SHAPE_TRANSFORM: string = 'shape.transform';

/**
 * Arguments of {@link SHAPE_TRANSFORM}, absolute and in points.
 *
 * @private
 */
export interface ShapeTransformArgs {
    /** Left edge. */
    readonly x?: number;
    /** Top edge. */
    readonly y?: number;
    /** Width. */
    readonly width?: number;
    /** Height. */
    readonly height?: number;
}

/**
 * Builds a `shape.transform` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @param {ShapeTransformArgs} args - New position and/or size
 * @returns {Command} The command
 * @private
 */
export function createShapeTransformCommand(
    id: string, clientId: string, slideId: string, shapeId: string, args: ShapeTransformArgs
): Command {
    const json: JsonObject = {};
    if (args.x !== undefined) { json.x = args.x; }
    if (args.y !== undefined) { json.y = args.y; }
    if (args.width !== undefined) { json.width = args.width; }
    if (args.height !== undefined) { json.height = args.height; }
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: SHAPE_TRANSFORM, target: { shapeId }, args: json };
}

/**
 * Handler for {@link SHAPE_TRANSFORM}.
 *
 * @private
 */
export const shapeTransformHandler: CommandHandler = {
    type: SHAPE_TRANSFORM,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (command: Command): string => {
        const args: ShapeTransformArgs = readArgs(command);
        return args.width !== undefined || args.height !== undefined ? 'Resize' : 'Move';
    },
    apply: (presentation: Presentation, command: Command): void => {
        const shapeId: string | undefined = command.target.shapeId;
        if (shapeId === undefined) {
            throw new Error('shape.transform needs a shape.');
        }
        findShape(presentation, command.scope.id, shapeId);
        const args: ShapeTransformArgs = readArgs(command);
        // Size first, then position: nothing is written unless every value is valid, so check before the first write.
        [args.x, args.y, args.width, args.height].forEach((value: number | undefined): void => {
            if (value !== undefined && !isFinite(value)) {
                throw new Error('shape.transform values must be finite numbers.');
            }
        });
        if (args.width !== undefined && args.width < 0 || args.height !== undefined && args.height < 0) {
            throw new Error('A shape cannot have a negative size.');
        }
        writeBox(presentation, command.scope.id, shapeId, args);
    }
};

/**
 * A box in points.
 *
 * @private
 */
export interface ShapeBox {
    /** Left. */
    readonly x: number;
    /** Top. */
    readonly y: number;
    /** Width. */
    readonly width: number;
    /** Height. */
    readonly height: number;
}

/**
 * Reads the effective box of a shape in points: its own, or for a placeholder that inherits it the one from the layout.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @returns {ShapeBox | undefined} The box
 * @private
 */
export function readBox(presentation: Presentation, slideId: string, shapeId: string): ShapeBox | undefined {
    const shape: Shape = findShape(presentation, slideId, shapeId);
    const resolved: ShapeBox | undefined = findSlide(presentation, slideId).resolveBounds(shape);
    return resolved ? { x: resolved.x, y: resolved.y, width: resolved.width, height: resolved.height } : undefined;
}

/**
 * Writes a position and/or size. A placeholder that still inherits its box first gets its own copy of the layout box
 * (the library's explicit override), so move and resize work on every shape.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @param {ShapeTransformArgs} box - New values; members left out stay
 * @returns {void}
 * @private
 */
export function writeBox(presentation: Presentation, slideId: string, shapeId: string, box: ShapeTransformArgs): void {
    const shape: Shape = findShape(presentation, slideId, shapeId);
    if (shape.x === undefined || shape.y === undefined) {
        findSlide(presentation, slideId).materializeTransform(shape);
    }
    if (box.width !== undefined) { shape.width = box.width; }
    if (box.height !== undefined) { shape.height = box.height; }
    if (box.x !== undefined) { shape.x = box.x; }
    if (box.y !== undefined) { shape.y = box.y; }
}

/** Command type that adds an empty text box. @private */
export const SHAPE_ADD_TEXT_BOX: string = 'shape.addTextBox';

/**
 * Builds a `shape.addTextBox` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {ShapeTransformArgs} bounds - Box in points (all four members required)
 * @returns {Command} The command
 * @private
 */
export function createAddTextBoxCommand(id: string, clientId: string, slideId: string, bounds: ShapeTransformArgs): Command {
    const box: JsonObject = {
        x: bounds.x === undefined ? 0 : bounds.x,
        y: bounds.y === undefined ? 0 : bounds.y,
        width: bounds.width === undefined ? 0 : bounds.width,
        height: bounds.height === undefined ? 0 : bounds.height
    };
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: SHAPE_ADD_TEXT_BOX, target: {}, args: box };
}

/**
 * Handler for {@link SHAPE_ADD_TEXT_BOX}: appends an empty text box on top of the slide.
 *
 * @private
 */
export const addTextBoxHandler: CommandHandler = {
    type: SHAPE_ADD_TEXT_BOX,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (): string => 'Add text box',
    apply: (presentation: Presentation, command: Command): void => {
        const args: ShapeTransformArgs = readArgs(command);
        if (args.x === undefined || args.y === undefined || args.width === undefined || args.height === undefined) {
            throw new Error('shape.addTextBox needs x, y, width and height.');
        }
        if (args.width < 0 || args.height < 0 || !isFinite(args.x + args.y + args.width + args.height)) {
            throw new Error('shape.addTextBox needs a valid box.');
        }
        for (let i: number = 0; i < presentation.slides.length; i++) {
            const slide: Slide = presentation.slides[i];
            if (slide.partName === command.scope.id) {
                slide.shapes.addTextBox({ text: '', bounds: { x: args.x, y: args.y, width: args.width, height: args.height } });
                return;
            }
        }
        throw new Error('Slide ' + command.scope.id + ' was not found.');
    }
};

/** Command type that applies the result of an autofit pass. @private */
export const SHAPE_AUTOFIT: string = 'shape.autofit';

/**
 * Arguments of {@link SHAPE_AUTOFIT}.
 *
 * @private
 */
export interface ShapeAutofitArgs {
    /** New shape height in points (grow/shrink to fit text). */
    readonly height?: number;
    /** Font scale in percent (shrink on overflow). */
    readonly fontScale?: number;
    /** Line spacing reduction in percent (shrink on overflow). */
    readonly lineSpacingReduction?: number;
}

/**
 * Builds a `shape.autofit` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @param {ShapeAutofitArgs} args - Fit result
 * @returns {Command} The command
 * @private
 */
export function createAutofitCommand(id: string, clientId: string, slideId: string, shapeId: string, args: ShapeAutofitArgs): Command {
    const json: JsonObject = {};
    if (args.height !== undefined) { json.height = args.height; }
    if (args.fontScale !== undefined) { json.fontScale = args.fontScale; }
    if (args.lineSpacingReduction !== undefined) { json.lineSpacingReduction = args.lineSpacingReduction; }
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: SHAPE_AUTOFIT, target: { shapeId }, args: json };
}

/**
 * Handler for {@link SHAPE_AUTOFIT}.
 *
 * @private
 */
export const autofitHandler: CommandHandler = {
    type: SHAPE_AUTOFIT,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (): string => 'Autofit',
    apply: (presentation: Presentation, command: Command): void => {
        const shapeId: string | undefined = command.target.shapeId;
        const raw: Command['args'] = command.args;
        if (shapeId === undefined || raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
            throw new Error('shape.autofit needs a shape and arguments.');
        }
        const shape: Shape = findShape(presentation, command.scope.id, shapeId);
        if (typeof raw.height === 'number') {
            shape.height = raw.height;
        }
        if (typeof raw.fontScale === 'number') {
            if (!shape.textBody) {
                throw new Error('The shape has no text.');
            }
            shape.textBody.setNormalAutofitScale(raw.fontScale, typeof raw.lineSpacingReduction === 'number' ? raw.lineSpacingReduction : 0, true);
        }
    }
};

/** Command type that adds one of the preset shapes (the ten of the gallery, lines included). @private */
export const SHAPE_ADD_PRESET: string = 'shape.addPreset';

/**
 * Builds a `shape.addPreset` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} presetId - Preset id from the preset list
 * @param {ShapeTransformArgs} bounds - Box in points (shapes)
 * @param {Array.<number>} ends - `[startX, startY, endX, endY]` in points (lines)
 * @returns {Command} The command
 * @private
 */
export function createAddPresetCommand(
    id: string, clientId: string, slideId: string, presetId: string, bounds: ShapeTransformArgs, ends?: number[]
): Command {
    const args: JsonObject = {
        preset: presetId, x: bounds.x === undefined ? 0 : bounds.x, y: bounds.y === undefined ? 0 : bounds.y,
        width: bounds.width === undefined ? 0 : bounds.width, height: bounds.height === undefined ? 0 : bounds.height
    };
    if (ends) {
        args.ends = ends;
    }
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: SHAPE_ADD_PRESET, target: {}, args };
}

/**
 * Handler for {@link SHAPE_ADD_PRESET}: appends the shape on top of the slide.
 *
 * @private
 */
export const addPresetHandler: CommandHandler = {
    type: SHAPE_ADD_PRESET,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (): string => 'Add shape',
    apply: (presentation: Presentation, command: Command): void => {
        const raw: Command['args'] = command.args;
        if (raw === null || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.preset !== 'string') {
            throw new Error('shape.addPreset needs a preset.');
        }
        const preset: ShapePreset | undefined = findPreset(raw.preset);
        if (!preset) {
            throw new Error('Unknown shape preset ' + raw.preset + '.');
        }
        const slide: Slide = findSlide(presentation, command.scope.id);
        const box: ShapeTransformArgs = readArgs(command);
        if (preset.kind === 'line') {
            const ends: unknown = raw.ends;
            if (!Array.isArray(ends) || ends.length !== 4 || ends.some((value: unknown): boolean => typeof value !== 'number' || !isFinite(value))) {
                throw new Error('A line needs its start and end points.');
            }
            // A line or connector is a connector element without a text body; the options come from the preset.
            slide.shapes.addLine({ x: Number(ends[0]), y: Number(ends[1]) }, { x: Number(ends[2]), y: Number(ends[3]) }, {
                connector: preset.connector === undefined ? 'straight' : preset.connector,
                ...(preset.startArrow ? { startArrow: true } : {}), ...(preset.endArrow ? { endArrow: true } : {})
            });
            return;
        }
        if (preset.kind !== 'shape') {
            throw new Error('Shape preset ' + preset.id + ' is not inserted as a shape.');
        }
        if (box.x === undefined || box.y === undefined || box.width === undefined || box.height === undefined ||
            box.width < 0 || box.height < 0) {
            throw new Error('shape.addPreset needs a valid box.');
        }
        const kinds: { [name: string]: AutoShapeType } = AutoShapeType as unknown as { [name: string]: AutoShapeType };
        const bounds: ShapeBounds = { x: box.x, y: box.y, width: box.width, height: box.height };
        const added: Shape = slide.shapes.addShape(kinds[preset.autoShapeType], bounds);
        if (insertedWithoutFill(preset.prst)) {
            // As PowerPoint inserts them: brackets and braces show their outline only.
            added.setNoFill();
        }
    }
};

/** Command type that pastes shape fragments. @private */
export const SHAPE_PASTE: string = 'shape.paste';

/**
 * Builds a `shape.paste` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Target slide part name
 * @param {Array.<string>} fragments - Library shape fragments (JSON text from a copy)
 * @param {number} offsetX - Horizontal offset in points
 * @param {number} offsetY - Vertical offset in points
 * @returns {Command} The command
 * @private
 */
export function createPasteCommand(
    id: string, clientId: string, slideId: string, fragments: ReadonlyArray<string>, offsetX: number, offsetY: number
): Command {
    return {
        id, clientId, scope: { kind: 'slide', id: slideId }, type: SHAPE_PASTE, target: {},
        args: { fragments: fragments.slice(), offsetX, offsetY }
    };
}

/**
 * Handler for {@link SHAPE_PASTE}: each fragment becomes a new shape on top of the slide, with fresh ids.
 *
 * @private
 */
export const pasteHandler: CommandHandler = {
    type: SHAPE_PASTE,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (): string => 'Paste',
    apply: (presentation: Presentation, command: Command): void => {
        const raw: Command['args'] = command.args;
        if (raw === null || typeof raw !== 'object' || Array.isArray(raw) || !Array.isArray(raw.fragments) || raw.fragments.length === 0) {
            throw new Error('shape.paste needs fragments.');
        }
        const slide: Slide = findSlide(presentation, command.scope.id);
        const offsetX: number = typeof raw.offsetX === 'number' ? raw.offsetX : 0;
        const offsetY: number = typeof raw.offsetY === 'number' ? raw.offsetY : 0;
        raw.fragments.forEach((text: unknown): void => {
            if (typeof text !== 'string') {
                throw new Error('A fragment must be text.');
            }
            slide.shapes.addFragment(JSON.parse(text) as ShapeFragment, { offsetX, offsetY });
        });
    }
};

/**
 * What a copy of shapes holds.
 *
 * @private
 */
export interface FragmentCopy {
    /** Library fragments as JSON text. */
    readonly fragments: string[];
    /** Plain text of the shapes. */
    readonly text: string;
}

/**
 * Library fragments of shapes, as JSON text, for a copy.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @param {ReadonlyArray<string>} shapeIds - Shape ids
 * @returns {FragmentCopy} Fragments and the shapes' plain text
 * @private
 */
export function exportFragments(presentation: Presentation, slideId: string, shapeIds: ReadonlyArray<string>): FragmentCopy {
    const fragments: string[] = [];
    const texts: string[] = [];
    shapeIds.forEach((id: string): void => {
        const shape: Shape = findShape(presentation, slideId, id);
        fragments.push(JSON.stringify(shape.toFragment()));
        for (let p: number = 0; shape.textBody && p < shape.textBody.paragraphs.length; p++) {
            texts.push(shape.textBody.getTextRange(p).text);
        }
    });
    return { fragments, text: texts.join('\n') };
}

/**
 * The ids of the last `count` shapes of a slide (what a paste just added).
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @param {number} count - How many
 * @returns {Array.<string>} Shape ids, bottom to top
 * @private
 */
export function lastShapeIds(presentation: Presentation, slideId: string, count: number): string[] {
    const slide: Slide = findSlide(presentation, slideId);
    const ids: string[] = [];
    for (let i: number = Math.max(0, slide.shapes.length - count); i < slide.shapes.length; i++) {
        ids.push(slide.shapes[i].id);
    }
    return ids;
}

/** Command type that adds a picture from image data. @private */
export const PICTURE_ADD: string = 'picture.add';

/**
 * Builds a `picture.add` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} data - Image bytes as base64
 * @param {ShapeTransformArgs} bounds - Box in points
 * @returns {Command} The command
 * @private
 */
export function createAddPictureCommand(
    id: string, clientId: string, slideId: string, data: string, bounds: ShapeTransformArgs
): Command {
    const args: JsonObject = {
        data,
        x: bounds.x === undefined ? 0 : bounds.x,
        y: bounds.y === undefined ? 0 : bounds.y,
        width: bounds.width === undefined ? 72 : bounds.width,
        height: bounds.height === undefined ? 72 : bounds.height
    };
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: PICTURE_ADD, target: {}, args };
}

/**
 * Handler for {@link PICTURE_ADD}.
 *
 * @private
 */
export const addPictureHandler: CommandHandler = {
    type: PICTURE_ADD,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (): string => 'Insert picture',
    apply: (presentation: Presentation, command: Command): void => {
        const raw: Command['args'] = command.args;
        if (raw === null || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.data !== 'string') {
            throw new Error('picture.add needs image data.');
        }
        const box: ShapeTransformArgs = readArgs(command);
        if (box.x === undefined || box.y === undefined || box.width === undefined || box.height === undefined) {
            throw new Error('picture.add needs a box.');
        }
        findSlide(presentation, command.scope.id).shapes.addPicture({
            data: raw.data, bounds: { x: box.x, y: box.y, width: box.width, height: box.height }
        });
    }
};

/** Command type that replaces the image of a picture, keeping its place. @private */
export const PICTURE_REPLACE: string = 'picture.replace';

/**
 * Builds a `picture.replace` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Picture shape id
 * @param {string} data - New image bytes as base64
 * @returns {Command} The command
 * @private
 */
export function createReplacePictureCommand(id: string, clientId: string, slideId: string, shapeId: string, data: string): Command {
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: PICTURE_REPLACE, target: { shapeId }, args: { data } };
}

/**
 * Handler for {@link PICTURE_REPLACE}: the new image fits inside the old box (centred, aspect ratio kept).
 *
 * @private
 */
export const replacePictureHandler: CommandHandler = {
    type: PICTURE_REPLACE,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (): string => 'Change picture',
    apply: (presentation: Presentation, command: Command): void => {
        const shapeId: string | undefined = command.target.shapeId;
        const raw: Command['args'] = command.args;
        if (shapeId === undefined || raw === null || typeof raw !== 'object' || Array.isArray(raw) || typeof raw.data !== 'string') {
            throw new Error('picture.replace needs a picture and image data.');
        }
        const picture: Picture | undefined = findShape(presentation, command.scope.id, shapeId).asPicture();
        if (!picture) {
            throw new Error('The shape is not a picture.');
        }
        picture.replaceImageData({ data: raw.data, fit: 'contain', keepPreviousMedia: true });
        mediaPrunable.add(presentation);
    }
};

/**
 * Pictures leave their media in the package when deleted (so undo, which restores slide XML only, finds it again);
 * the presentations that deleted something are noted here so an export can drop the leftovers.
 *
 * @private
 */
const mediaPrunable: WeakSet<Presentation> = new WeakSet<Presentation>();

/**
 * Whether a presentation deleted shapes whose media may now be unused.
 *
 * @param {Presentation} presentation - Presentation
 * @returns {boolean} True when an export should prune media
 * @private
 */
export function needsMediaPrune(presentation: Presentation): boolean {
    return mediaPrunable.has(presentation);
}

/** Command type that moves the ends of a straight line. @private */
export const SHAPE_LINE_ENDS: string = 'shape.lineEnds';

/**
 * New ends of a line, `[x, y]` in points.
 *
 * @private
 */
export interface LineEnds {
    /** New start. */
    readonly start?: number[];
    /** New end. */
    readonly end?: number[];
}

/**
 * Builds a `shape.lineEnds` command; members left out keep their end where it is.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Line shape id
 * @param {LineEnds} ends - New start and/or end `[x, y]` in points
 * @returns {Command} The command
 * @private
 */
export function createLineEndsCommand(id: string, clientId: string, slideId: string, shapeId: string, ends: LineEnds): Command {
    const args: JsonObject = {};
    if (ends.start) { args.start = ends.start; }
    if (ends.end) { args.end = ends.end; }
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: SHAPE_LINE_ENDS, target: { shapeId }, args };
}

/**
 * Handler for {@link SHAPE_LINE_ENDS}.
 *
 * @private
 */
export const lineEndsHandler: CommandHandler = {
    type: SHAPE_LINE_ENDS,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (): string => 'Move line end',
    apply: (presentation: Presentation, command: Command): void => {
        const shapeId: string | undefined = command.target.shapeId;
        const raw: Command['args'] = command.args;
        if (shapeId === undefined || raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
            throw new Error('shape.lineEnds needs a shape and arguments.');
        }
        const shape: Shape = findShape(presentation, command.scope.id, shapeId);
        const point: (value: unknown) => { x: number; y: number } | undefined = (value: unknown): { x: number; y: number } | undefined =>
            Array.isArray(value) && value.length === 2 && typeof value[0] === 'number' && typeof value[1] === 'number' &&
            isFinite(value[0]) && isFinite(value[1]) ? { x: value[0], y: value[1] } : undefined;
        const start: { x: number; y: number } | undefined = point(raw.start);
        const end: { x: number; y: number } | undefined = point(raw.end);
        if (start) { shape.lineStart = start; }
        if (end) { shape.lineEnd = end; }
    }
};

/** Command type that deletes a shape. @private */
export const SHAPE_DELETE: string = 'shape.delete';

/**
 * Builds a `shape.delete` command.
 *
 * @param {string} id - Command id
 * @param {string} clientId - Issuing client id
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @returns {Command} The command
 * @private
 */
export function createDeleteShapeCommand(id: string, clientId: string, slideId: string, shapeId: string): Command {
    return { id, clientId, scope: { kind: 'slide', id: slideId }, type: SHAPE_DELETE, target: { shapeId }, args: {} };
}

/**
 * Handler for {@link SHAPE_DELETE}: removes the shape (the library refuses shapes that animations target).
 *
 * @private
 */
export const deleteShapeHandler: CommandHandler = {
    type: SHAPE_DELETE,
    touchedSlideIds: (command: Command): string[] => [command.scope.id],
    label: (): string => 'Delete',
    apply: (presentation: Presentation, command: Command): void => {
        const shapeId: string | undefined = command.target.shapeId;
        if (shapeId === undefined) {
            throw new Error('shape.delete needs a shape.');
        }
        const shape: Shape = findShape(presentation, command.scope.id, shapeId);
        const slide: Slide = findSlide(presentation, command.scope.id);
        if (shape.isPlaceholder) {
            // PowerPoint: Delete on a placeholder with content clears it (a fresh empty placeholder takes its place); on an
            // empty one it removes it.
            if (shape.isEmptyPlaceholder) {
                slide.shapes.remove(shape, { allowPlaceholder: true, keepMedia: true });
            } else {
                slide.shapes.clearPlaceholder(shape);
            }
            return;
        }
        slide.shapes.remove(shape, { keepMedia: true });
        mediaPrunable.add(presentation);
    }
};

/**
 * Id of the topmost shape of a slide (the one a just-added text box gets).
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @returns {string | undefined} Shape id
 * @private
 */
export function topmostShapeId(presentation: Presentation, slideId: string): string | undefined {
    for (let i: number = 0; i < presentation.slides.length; i++) {
        const slide: Slide = presentation.slides[i];
        if (slide.partName === slideId && slide.shapes.length > 0) {
            return slide.shapes[slide.shapes.length - 1].id;
        }
    }
    return undefined;
}

/**
 * Reads the command arguments.
 *
 * @param {Command} command - Command
 * @returns {ShapeTransformArgs} Arguments
 */
function readArgs(command: Command): ShapeTransformArgs {
    const raw: Command['args'] = command.args;
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new Error('shape.transform arguments must be an object.');
    }
    const result: { x?: number; y?: number; width?: number; height?: number } = {};
    if (typeof raw.x === 'number') { result.x = raw.x; }
    if (typeof raw.y === 'number') { result.y = raw.y; }
    if (typeof raw.width === 'number') { result.width = raw.width; }
    if (typeof raw.height === 'number') { result.height = raw.height; }
    return result;
}

/**
 * Resolves a slide by part name.
 *
 * @param {Presentation} presentation - Live presentation
 * @param {string} slideId - Slide part name
 * @returns {Slide} The slide
 */
function findSlide(presentation: Presentation, slideId: string): Slide {
    for (let i: number = 0; i < presentation.slides.length; i++) {
        if (presentation.slides[i].partName === slideId) {
            return presentation.slides[i];
        }
    }
    throw new Error('Slide ' + slideId + ' was not found.');
}

/**
 * Resolves a shape by slide part name and shape id.
 *
 * @param {Presentation} presentation - Live presentation (handles must not outlive the command)
 * @param {string} slideId - Slide part name
 * @param {string} shapeId - Shape id
 * @returns {Shape} The shape
 * @private
 */
export function findShape(presentation: Presentation, slideId: string, shapeId: string): Shape {
    for (let i: number = 0; i < presentation.slides.length; i++) {
        const slide: Slide = presentation.slides[i];
        if (slide.partName === slideId) {
            const shape: Shape | undefined = slide.shapes.getById(shapeId);
            if (!shape) {
                throw new Error('Shape ' + shapeId + ' was not found.');
            }
            return shape;
        }
    }
    throw new Error('Slide ' + slideId + ' was not found.');
}
