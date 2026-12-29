import { PptxEditor } from '../pptxeditor';
import { PptxEditorKeyDownEventArgs } from './types';

const keyDownEvents: WeakMap<KeyboardEvent, WeakMap<object, PptxEditorKeyDownEventArgs>> = new WeakMap();
const keyboardRoots: WeakMap<Node, PptxEditor> = new WeakMap();
const keyDownOwners: WeakMap<KeyboardEvent, PptxEditor | null> = new WeakMap();

/**
 * Notifies each editor once before its keyboard commands run.
 *
 * @param {PptxEditor} source - Editor receiving the key press
 * @param {KeyboardEvent} event - Native key-down event
 * @returns {boolean} Whether the consumer handled the key press
 * @internal
 * @private
 */
export function notifyKeyDown(source: PptxEditor, event: KeyboardEvent): boolean {
    let sources: WeakMap<object, PptxEditorKeyDownEventArgs> | undefined = keyDownEvents.get(event);
    if (!sources) {
        sources = new WeakMap();
        keyDownEvents.set(event, sources);
    }
    let args: PptxEditorKeyDownEventArgs | undefined = sources.get(source);
    if (!args) {
        args = { event, isHandled: false, source };
        sources.set(source, args);
        source.trigger('keyDown', args);
    }
    return args.isHandled;
}

/**
 * Checks consumer handling without changing native cancellation or propagation.
 *
 * @param {KeyboardEvent} event - Native key-down event
 * @param {object} source - Host whose keyboard command is being processed
 * @returns {boolean} Whether built-in keyboard commands must be skipped
 * @internal
 * @private
 */
export function isKeyDownHandled(event: KeyboardEvent, source: object): boolean {
    const sources: WeakMap<object, PptxEditorKeyDownEventArgs> | undefined = keyDownEvents.get(event);
    const args: PptxEditorKeyDownEventArgs | undefined = sources && sources.get(source);
    return !!args && args.isHandled;
}

/**
 * Registers an editor host or detached slideshow overlay for keyboard ownership.
 *
 * @param {HTMLElement} root - Owned input surface
 * @param {PptxEditor} source - Editor that owns the surface
 * @returns {void}
 * @internal
 * @private
 */
export function registerKeyboardRoot(root: HTMLElement, source: PptxEditor): void {
    keyboardRoots.set(root, source);
}

/**
 * Removes keyboard ownership when a host or slideshow overlay is destroyed.
 *
 * @param {HTMLElement} root - Surface being detached
 * @returns {void}
 * @internal
 * @private
 */
export function unregisterKeyboardRoot(root: HTMLElement): void {
    keyboardRoots.delete(root);
}

/**
 * Notifies the input owner before document-capture slideshow commands can consume it.
 * Caches ownership before callbacks run because they may detach or reparent the target.
 *
 * @param {KeyboardEvent} event - Native key-down event
 * @returns {boolean} Whether the input owner's consumer handled the key press
 * @internal
 * @private
 */
export function notifyKeyDownForTarget(event: KeyboardEvent): boolean {
    if (keyDownOwners.has(event)) {
        const source: PptxEditor | null | undefined = keyDownOwners.get(event);
        return source ? notifyKeyDown(source, event) : false;
    }
    let target: Node | null = event.target instanceof Node ? event.target : null;
    while (target) {
        const source: PptxEditor | undefined = keyboardRoots.get(target);
        if (source) {
            keyDownOwners.set(event, source);
            return notifyKeyDown(source, event);
        }
        target = target.parentNode;
    }
    keyDownOwners.set(event, null);
    return false;
}
