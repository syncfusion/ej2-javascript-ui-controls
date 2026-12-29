/**
 * RTE extension helpers.
 *
 * RTE uses the headless `ExtensionConfig` directly. A extension adds its toolbar
 * or popup behaviour through `plugins`: the contributor queues the RTE module on
 * the editor that is compiling the extension and returns the headless plugins
 * unchanged. The queued modules are created after `EditorCore` exists, so a
 * module can use `rte.baseEditorCore` in its constructor.
 *
 * Every public extension (a built-in export, a preset, or the result of
 * `editorDefineExtension()` or `editorDefineUIExtension()`) is an opaque, frozen `{ name }`
 * handle. The headless definition and the per-editor binder are kept in a private
 * registry that only the editor's extension loader reads, so a handle exposes no
 * `config`, `configure` or `extend`.
 */

import {
    ExtensionConfig,
    ExtensionDefinition as HeadlessExtensionDefinition,
    ExtensionScope,
    defineExtension as defineHeadlessExtension
} from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../richtexteditor-ui/richtexteditor-ui';
import { EditorExtension, ResolvedExtension } from './ui-extension';
import { EXTENSION_DEFINITION_FIELDS, ExtensionDefinition } from './extension-definition';

/**
 * Creates the RTE module or plugin owned by one extension.
 */
export type EditorModuleFactory = (editor: RichTextEditorUI) => void;

/**
 * Binds one preset or extension export to the editor that is loading it.
 */
export type ExtensionBinder = (editor: RichTextEditorUI) => ResolvedExtension[];

/**
 * Plugin contributor signature used by headless `ExtensionConfig.plugins`.
 */
export type PluginContributor = (this: ExtensionScope<Object>, ctx: Record<string, unknown>) => readonly unknown[];

/**
 * Shortcut map returned by RTE shortcut closures.
 */
export type ShortcutMap = Record<string, (event?: KeyboardEvent) => void>;

/**
 * An extension as the app sees it: a frozen handle that exposes only its name.
 *
 * Returned by `editorDefineExtension()`, `editorDefineUIExtension()`, every built-in
 * extension export (`boldExtension`, `linkExtension`, ...) and the presets
 * (`basicExtension`, `standardExtension`). Pass it in `RichTextEditorUI.extensions`.
 * Built-in extensions are configured through the editor properties, such as
 * `keyBindings`, `linkSettings` or `slashCommandSettings`.
 */
export interface EditorExtensionDefinition {
    /**
     * Extension name. Editor and UI extensions share one name space.
     */
    readonly name: string;
}

/**
 * The runtime shape of an extension handle.
 *
 * A handle is a class instance, not a plain object, so that a framework wrapper
 * which deep-clones its props (the Vue wrapper calls `extend({}, {}, option, true)`)
 * copies the handle by reference instead of rebuilding it. A rebuilt plain object
 * would no longer match the binder stored in `binders`, and the editor would drop
 * the extension with a warning.
 *
 * The class is internal: an app only ever sees the `EditorExtensionDefinition`
 * interface, which exposes `name` and nothing else.
 */
class ExtensionHandle implements EditorExtensionDefinition {
    /**
     * Extension name.
     */
    public readonly name: string;

    constructor(name: string) {
        this.name = name;
    }
}

const binders: WeakMap<object, ExtensionBinder> = new WeakMap<object, ExtensionBinder>();

const pendingModules: WeakMap<object, EditorModuleFactory[]> = new WeakMap<object, EditorModuleFactory[]>();

/**
 * Stores the binder a preset or extension handle uses when an editor loads it.
 *
 * @param {object} definition - Extension handle.
 * @param {ExtensionBinder} binder - Binder for that handle.
 * @returns {void}
 * @hidden
 */
export function registerExtensionBinder(definition: object, binder: ExtensionBinder): void {
    binders.set(definition, binder);
}

/**
 * Returns the binder stored for an extension handle.
 *
 * @param {object} definition - Requested extension.
 * @returns {ExtensionBinder | null} Binder, or null when the item is not an extension handle.
 * @hidden
 */
export function getExtensionBinder(definition: object): ExtensionBinder | null {
    return definition && typeof definition === 'object' ? binders.get(definition) || null : null;
}

/**
 * Creates a frozen extension handle and registers its binder.
 *
 * The handle is a frozen class instance. Freezing stops a reactive framework
 * (for example Vue 3) from wrapping it in a proxy, and the class shape stops a
 * wrapper that deep-clones its props from rebuilding the handle as a plain
 * object. Either change would break the binder lookup, which is by identity.
 *
 * @param {string} name - Extension name.
 * @param {ExtensionBinder} binder - Returns the resolved extensions for one editor.
 * @returns {EditorExtensionDefinition} Extension handle.
 * @hidden
 */
export function createExtensionHandle(name: string, binder: ExtensionBinder): EditorExtensionDefinition {
    const handle: EditorExtensionDefinition = Object.freeze(new ExtensionHandle(name));
    binders.set(handle, binder);
    return handle;
}

/**
 * Opens the module window for one editor. Plugin contributors that run while
 * the window is open queue their module on this editor.
 *
 * @param {RichTextEditorUI} editor - Editor that is creating `EditorCore`.
 * @returns {void}
 * @hidden
 */
export function beginModuleBinding(editor: RichTextEditorUI): void {
    pendingModules.set(editor, []);
}

/**
 * Closes the module window and creates every queued module in load order.
 *
 * @param {RichTextEditorUI} editor - Editor whose `EditorCore` now exists.
 * @returns {void}
 * @hidden
 */
export function endModuleBinding(editor: RichTextEditorUI): void {
    const queued: EditorModuleFactory[] = pendingModules.get(editor) || [];
    pendingModules.delete(editor);
    for (let i: number = 0; i < queued.length; i++) {
        queued[parseInt(i.toString(), 10)](editor);
    }
}

/**
 * Returns a plugin contributor that keeps the parent headless plugins and
 * queues the RTE module on `rte`.
 *
 * A contributor that runs outside the module window (for example a later
 * headless `setOptions`) does not create the module a second time.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the module.
 * @param {HeadlessExtensionDefinition<Object>} parent - Headless definition whose plugins are kept.
 * @param {EditorModuleFactory} create - Module factory.
 * @returns {PluginContributor} Plugin contributor.
 * @hidden
 */
export function editorPlugins(
    editor: RichTextEditorUI,
    parent: HeadlessExtensionDefinition<Object>,
    create: EditorModuleFactory
): PluginContributor {
    const parentPlugins: PluginContributor = parent && parent.config ? parent.config.plugins as PluginContributor : null;
    return function (this: ExtensionScope<Object>, ctx: Record<string, unknown>): readonly unknown[] {
        const queue: EditorModuleFactory[] = pendingModules.get(editor);
        if (queue) {
            queue.push(create);
        }
        return parentPlugins ? parentPlugins.call(this, ctx) || [] : [];
    };
}

/**
 * Headless default shortcuts of the built-in extensions, by RTE key-binding action.
 * When the app sets its own `keyBindings` for an action, the headless default key
 * is removed, so only the configured key runs the command (through `beforeCommandExecute`).
 */
const HEADLESS_DEFAULT_SHORTCUTS: Record<string, Record<string, string[]>> = {
    bold: { bold: ['Mod-b', 'Mod-B'] },
    italic: { italic: ['Mod-i', 'Mod-I'] },
    underline: { underline: ['Mod-u', 'Mod-U'] },
    strikethrough: { strikethrough: ['Mod-Shift-x'] },
    subscript: { subscript: ['Mod-,'] },
    superscript: { superscript: ['Mod-.'] },
    clearFormatting: { 'clear-format': ['Mod-\\'] },
    codeBlock: { 'code-block': ['Mod-Alt-c'] },
    inlineCode: { inlinecode: ['Mod-`'] },
    link: { link: ['Mod-k'] },
    undoRedo: { undo: ['Mod-z'], redo: ['Mod-y'] },
    list: { 'unordered-list': ['Mod-Shift-8'], 'ordered-list': ['Mod-Shift-9'] },
    'task-list': { checklist: ['Mod-Shift-7'] }
};

/**
 * Returns the headless default shortcut keys of an extension that the app replaced
 * through `keyBindings`.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @param {string} extensionName - Headless extension name.
 * @returns {string[]} Keys to remove.
 */
function replacedDefaultShortcuts(editor: RichTextEditorUI, extensionName: string): string[] {
    const byAction: Record<string, string[]> | undefined = HEADLESS_DEFAULT_SHORTCUTS[extensionName as string];
    const bindings: Record<string, string> | undefined = editor && editor.keyBindings as Record<string, string>;
    if (!byAction || !bindings) {
        return [];
    }
    let keys: string[] = [];
    const actions: string[] = Object.keys(byAction);
    for (let i: number = 0; i < actions.length; i++) {
        const action: string = actions[i as number];
        if (Object.prototype.hasOwnProperty.call(bindings, action) && bindings[action as string] !== undefined) {
            keys = keys.concat(byAction[action as string]);
        }
    }
    return keys;
}

/**
 * Binds a headless extension to one editor: applies the RTE overrides and adds
 * the RTE module through `plugins`.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the extension.
 * @param {HeadlessExtensionDefinition<Object>} parent - Headless definition.
 * @param {Partial<ExtensionConfig<Object>>} overrides - RTE overrides, such as the shortcut closure.
 * @param {EditorModuleFactory} create - Optional RTE module factory.
 * @returns {HeadlessExtensionDefinition<Object>} Bound definition.
 */
export function bindExtension(
    editor: RichTextEditorUI,
    parent: HeadlessExtensionDefinition<Object>,
    overrides: Partial<ExtensionConfig<Object>>,
    create?: EditorModuleFactory
): HeadlessExtensionDefinition<Object> {
    const config: Partial<ExtensionConfig<Object>> = {};
    const keys: string[] = Object.keys(overrides || {});
    for (let i: number = 0; i < keys.length; i++) {
        const key: string = keys[parseInt(i.toString(), 10)];
        // eslint-disable-next-line security/detect-object-injection
        (config as Record<string, unknown>)[key] = (overrides as Record<string, unknown>)[key];
    }
    if (create) {
        config.plugins = editorPlugins(editor, parent, create);
    }
    const bound: HeadlessExtensionDefinition<Object> = parent.extend(config);
    const removed: string[] = overrides && overrides.keyboardShortcuts ? replacedDefaultShortcuts(editor, parent.config.name) : [];
    if (removed.length) {
        const merged: (...args: unknown[]) => Record<string, unknown> =
            (bound.config as ExtensionConfig<Object>).keyboardShortcuts as unknown as (...args: unknown[]) => Record<string, unknown>;
        const own: Record<string, unknown> = {};
        (bound.config as ExtensionConfig<Object>).keyboardShortcuts = function (...args: unknown[]): Record<string, unknown> {
            const map: Record<string, unknown> = merged.apply(this, args) || own;
            const shortcutMap: (...a: unknown[]) => Record<string, unknown> =
                overrides.keyboardShortcuts as unknown as (...a: unknown[]) => Record<string, unknown>;
            const ownKeys: Record<string, unknown> = shortcutMap.apply(this, args) || own;
            for (let i: number = 0; i < removed.length; i++) {
                const key: string = removed[i as number];
                if (!Object.prototype.hasOwnProperty.call(ownKeys, key)) {
                    delete map[key as string];
                }
            }
            return map;
        } as unknown as ExtensionConfig<Object>['keyboardShortcuts'];
    }
    return bound;
}

/**
 * Throws when a config has a field outside `ExtensionDefinition`.
 *
 * The `ExtensionDefinition` type already rejects these at compile time. This
 * check covers JavaScript callers.
 *
 * @param {Object} config - Extension config.
 * @returns {void}
 * @hidden
 */
export function assertExtensionFields(config: Object): void {
    const keys: string[] = Object.keys(config || {});
    for (let i: number = 0; i < keys.length; i++) {
        const key: string = keys[parseInt(i.toString(), 10)];
        if (EXTENSION_DEFINITION_FIELDS.indexOf(key) === -1) {
            throw new Error('RichTextEditorUI: "' + key + '" is not an allowed extension field.');
        }
    }
}

/**
 * Creates the public handle of a built-in extension.
 *
 * When an editor loads the handle, `factory` binds the headless definition to
 * that editor: shortcuts from `keyBindings` and the RTE plugin or module.
 *
 * @param {HeadlessExtensionDefinition<Object>} headless - Headless definition.
 * @param {Function} factory - Binds the extension to one editor.
 * @returns {EditorExtensionDefinition} Extension handle.
 * @hidden
 */
export function defineExtensionExport(
    headless: HeadlessExtensionDefinition<Object>,
    factory: (editor: RichTextEditorUI) => HeadlessExtensionDefinition<Object>
): EditorExtensionDefinition {
    return createExtensionHandle(headless.name, (editor: RichTextEditorUI): ResolvedExtension[] => [factory(editor)]);
}

/**
 * Defines a custom extension for `RichTextEditorUI.extensions`.
 *
 * The config is an {@link ExtensionDefinition}: the headless `ExtensionConfig`
 * limited to `name`, `priority`, `nodes`, `marks`, `inputRules`, `domSpecs`,
 * `nodeViews`, `keyboardShortcuts` and `commands`. The Headless Editor
 * `defineExtension()` creates the extension. The result is an opaque handle that
 * exposes only `name`; to change the extension, call `editorDefineExtension()` again
 * with a new config.
 *
 * ```ts
 * const note = editorDefineExtension({
 *     name: 'note',
 *     nodes: () => [{ name: 'note', group: 'block', content: NodeContent.inline().zeroOrMore() }],
 *     domSpecs: () => ({ nodes: { note: { toDOM: () => ['div', { class: 'e-note' }, 0] } } })
 * });
 * new RichTextEditorUI({ extensions: [basicExtension, note] });
 * ```
 *
 * @param {ExtensionDefinition} config - Extension config.
 * @returns {EditorExtensionDefinition} Extension handle.
 */
export function editorDefineExtension(config: ExtensionDefinition): EditorExtensionDefinition {
    assertExtensionFields(config);
    const headless: HeadlessExtensionDefinition<Object> = defineHeadlessExtension(config as ExtensionConfig<Object>);
    return createExtensionHandle(headless.name, (): ResolvedExtension[] => [headless]);
}

/**
 * Returns a copy of a shortcut map. Callers replace the map; they do not merge it.
 *
 * @param {ShortcutMap} shortcuts - Shortcut map.
 * @returns {ShortcutMap} Copied shortcut map.
 */
function copyShortcuts(shortcuts: ShortcutMap): ShortcutMap {
    const copy: ShortcutMap = {};
    const keys: string[] = Object.keys(shortcuts || {});
    for (let i: number = 0; i < keys.length; i++) {
        const key: string = keys[parseInt(i.toString(), 10)];
        // eslint-disable-next-line security/detect-object-injection
        copy[key] = shortcuts[key];
    }
    return copy;
}

/**
 * Returns a `keyboardShortcuts` contributor that yields a copy of `shortcuts`.
 *
 * @param {ShortcutMap} shortcuts - Shortcut map resolved for one editor.
 * @returns {Function} Shortcut contributor.
 * @hidden
 */
export function shortcutsOf(shortcuts: ShortcutMap): () => ShortcutMap {
    return (): ShortcutMap => copyShortcuts(shortcuts);
}

/**
 * Reads the resolved shortcut map from an extension definition.
 *
 * @param {HeadlessExtensionDefinition<Object>} definition - Extension definition.
 * @returns {ShortcutMap} Resolved shortcut map.
 * @hidden
 */
export function readShortcuts(definition: HeadlessExtensionDefinition<Object>): ShortcutMap {
    const config: ExtensionConfig<Object> = definition.config as ExtensionConfig<Object>;
    if (!config.keyboardShortcuts) {
        return {};
    }
    const scope: ExtensionScope<Object> = {
        name: config.name,
        options: {},
        storage: {},
        editor: null
    };
    return copyShortcuts((config.keyboardShortcuts.call(scope, {}) || {}) as ShortcutMap);
}

let defaultExtensions: EditorExtension[] = [];

/**
 * Sets the list an editor loads when `extensions` is omitted or empty.
 *
 * The basic preset registers itself when its module loads, so the component
 * does not import a preset. An app that passes its own `extensions` and does
 * not import `basicExtension` can leave the basic extensions out of its bundle.
 *
 * @param {EditorExtension[]} extensions - Default extension list.
 * @returns {void}
 * @hidden
 */
export function setDefaultExtensions(extensions: EditorExtension[]): void {
    defaultExtensions = (extensions || []).slice();
}

/**
 * Returns the list an editor loads when `extensions` is omitted or empty.
 *
 * @returns {EditorExtension[]} Default extension list.
 * @hidden
 */
export function getDefaultExtensions(): EditorExtension[] {
    if (!defaultExtensions.length && typeof console !== 'undefined' && console.warn) {
        console.warn('RichTextEditorUI: `extensions` is empty and `basicExtension` is not loaded. Only the core editor is created.');
    }
    return defaultExtensions.slice();
}
