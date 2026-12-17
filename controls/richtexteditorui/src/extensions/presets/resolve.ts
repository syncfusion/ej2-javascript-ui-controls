/**
 * Resolves the app `extensions` list into bound extension definitions.
 *
 * Presets are the only objects that list extension files. The component passes
 * the resolved array through and does not branch on a extension name.
 */

import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { ExtensionBinder, getExtensionBinder } from '../define';
import { EditorExtension, ResolvedExtension, isUnknownUIExtension } from '../ui-extension';

/**
 * Returns the extension name, or an empty string. Works for handles, headless
 * definitions and UI extension records.
 *
 * @param {Object} definition - Extension handle or resolved extension.
 * @returns {string} Name.
 */
function nameOf(definition: Object): string {
    if (!definition) {
        return '';
    }
    const item: { name?: string; config?: { name?: string } } = definition as { name?: string; config?: { name?: string } };
    return item.config && item.config.name ? item.config.name : item.name || '';
}

/**
 * Writes a warning when the console has one.
 *
 * @param {string} message - Warning text.
 * @returns {void}
 */
function warn(message: string): void {
    if (typeof console !== 'undefined' && console.warn) {
        console.warn(message);
    }
}

/**
 * Resolves presets and extension handles and drops duplicate names. The first
 * occurrence of a name wins.
 *
 * A handle (a preset, a built-in export, or the result of `editorDefineExtension()` or
 * `editorDefineUIExtension()`) expands through its binder. A Headless Editor extension
 * definition (an object with a `config`) is passed to the headless editor
 * unchanged. Editor and UI extensions share one name space. Any other object is
 * skipped with a warning.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the bound extensions.
 * @param {EditorExtension[]} requested - App extension list.
 * @returns {ResolvedExtension[]} Bound extensions, without duplicates.
 * @hidden
 */
export function resolveRequestedExtensions(
    editor: RichTextEditorUI,
    requested: EditorExtension[]
): ResolvedExtension[] {
    const loaded: ResolvedExtension[] = [];
    const seen: string[] = [];
    const push: (extension: ResolvedExtension) => void = (extension: ResolvedExtension): void => {
        const name: string = nameOf(extension);
        if (!extension || (name && seen.indexOf(name) !== -1)) {
            return;
        }
        if (name) {
            seen.push(name);
        }
        loaded.push(extension);
    };
    const items: EditorExtension[] = requested || [];
    for (let i: number = 0; i < items.length; i++) {
        const item: EditorExtension = items[parseInt(i.toString(), 10)];
        const name: string = nameOf(item);
        if (!item || seen.indexOf(name) !== -1) {
            continue;
        }
        const binder: ExtensionBinder | null = getExtensionBinder(item);
        if (binder) {
            const bound: ResolvedExtension[] = binder(editor);
            for (let j: number = 0; j < bound.length; j++) {
                push(bound[parseInt(j.toString(), 10)]);
            }
        } else if (isUnknownUIExtension(item)) {
            warn('RichTextEditorUI: UI extension "' + name + '" was ignored because it was not created with editorDefineUIExtension.');
        } else if ((item as { config?: Object }).config) {
            push(item as ResolvedExtension);
        } else {
            warn('RichTextEditorUI: extension "' + name + '" was ignored because it was not created with editorDefineExtension or editorDefineUIExtension.');
        }
    }
    return loaded;
}
