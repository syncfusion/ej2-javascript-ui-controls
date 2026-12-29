/**
 * Command envelope and handler contract (plan section 2.3).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * A command is JSON-serializable data addressed by ids. It never holds a DOM node
 * or a live library handle, so history, journals and (later) collaboration can
 * store it as is.
 */

import { Presentation } from '@syncfusion/ej2-pptx';
import { StructuralChange } from './structural';

/**
 * JSON object value.
 *
 * @private
 */
export interface JsonObject {
    [key: string]: JsonValue;
}

// An interface (not an alias) so the recursive JsonValue type compiles on older TypeScript.
// eslint-disable-next-line @typescript-eslint/no-empty-interface
/**
 * JSON array value.
 *
 * @private
 */
export interface JsonArray extends Array<JsonValue> {}

/**
 * Any JSON value.
 *
 * @private
 */
export type JsonValue = string | number | boolean | null | JsonObject | JsonArray;

/**
 * What a command edits. Only slides for now; layout, master and notes scopes arrive with their features.
 *
 * @private
 */
export interface CommandScope {
    /** Scope kind. */
    readonly kind: 'slide' | 'notes';
    /** Slide id: the slide part name. */
    readonly id: string;
}

/**
 * Where inside the scope a command applies.
 *
 * @private
 */
export interface CommandTarget {
    /** Shape id (`cNvPr/@id`). */
    readonly shapeId?: string;
    /** Paragraph index. */
    readonly para?: number;
    /** UTF-16 offset in the paragraph text. */
    readonly offset?: number;
}

/**
 * A single edit.
 *
 * @private
 */
export interface Command {
    /** Unique command id. */
    readonly id: string;
    /** Id of the client that issued it. */
    readonly clientId: string;
    /** Edited scope. */
    readonly scope: CommandScope;
    /** Command type, for example `text.insert` or `shape.move`. */
    readonly type: string;
    /** Target inside the scope. */
    readonly target: CommandTarget;
    /** Command arguments; JSON only. */
    readonly args: JsonValue;
}

/**
 * Outcome of running a command.
 *
 * @private
 */
export interface CommandResult {
    /** True when the command was applied. */
    readonly success: boolean;
    /** Why the command was rejected. */
    readonly reason?: string;
    /** Slide ids the command changed. */
    readonly changedSlideIds: ReadonlyArray<string>;
}

/**
 * Applies one command type to the live presentation.
 *
 * @private
 */
export interface CommandHandler {
    /** Command type this handler runs. */
    readonly type: string;

    /**
     * Slide ids (part names) the command may change; they are snapshotted before the command runs.
     *
     * @param {Command} command - The command
     * @returns {string[]} Slide part names
     */
    touchedSlideIds(command: Command): string[];

    /**
     * Slides whose notes slide the command may change or create (their notes parts are snapshotted too).
     *
     * @param {Command} command - The command
     * @returns {string[]} Slide part names
     */
    notesSlideIds?(command: Command): string[];

    /**
     * History label, for example "Typing".
     *
     * @param {Command} command - The command
     * @returns {string} Label
     */
    label(command: Command): string;

    /**
     * Applies the command. Throwing rejects it and the runner rolls back every touched slide.
     *
     * @param {Presentation} presentation - Live presentation; handles must not outlive this call
     * @param {Command} command - The command
     * @returns {void}
     */
    apply(presentation: Presentation, command: Command): void;

    /**
     * Set for commands that change the slide list (add, delete, move) instead of the content of slides. The runner then records an
     * operation-based history step, and `touchedSlideIds` and `apply` are not used.
     *
     * @param {Presentation} presentation - Live presentation
     * @param {Command} command - The command
     * @returns {StructuralChange} How to undo and redo it
     */
    applyStructural?(presentation: Presentation, command: Command): StructuralChange;
}

/**
 * Checks that a value survives a JSON round trip unchanged in shape: no functions,
 * `undefined`, symbols, class instances, DOM nodes or cycles.
 *
 * @param {*} value - Value to check
 * @returns {boolean} True when the value is plain JSON data
 * @private
 */
export function isJsonValue(value: unknown): value is JsonValue {
    return checkJson(value, []);
}

/**
 * Recursive JSON check that tracks the objects on the current path to reject cycles.
 *
 * @param {*} value - Value to check
 * @param {Array} ancestors - Objects on the path to the value
 * @returns {boolean} True when the value is plain JSON data
 */
function checkJson(value: unknown, ancestors: unknown[]): boolean {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') {
        return true;
    }
    if (typeof value === 'number') {
        return isFinite(value);
    }
    if (typeof value !== 'object' || ancestors.indexOf(value) >= 0) {
        return false;
    }
    const next: unknown[] = ancestors.concat([value]);
    if (Array.isArray(value)) {
        return value.every((item: unknown): boolean => checkJson(item, next));
    }
    const prototype: unknown = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
        return false;
    }
    return Object.keys(value).every((key: string): boolean => checkJson(Reflect.get(value, key), next));
}
