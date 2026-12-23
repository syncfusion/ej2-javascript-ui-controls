/**
 * UI extensions.
 *
 * A UI extension adds a feature that exists only in the editor UI, such as the
 * slash command popup. It has no schema, commands or ProseMirror plugins, so it
 * is never passed to the headless editor. The component creates it after
 * `EditorCore` and the editor extension modules exist, and destroys it before
 * `EditorCore`.
 *
 * Editor extensions and UI extensions share the `extensions` property and one
 * name space. `editorDefineUIExtension()` returns the same opaque
 * `EditorExtensionDefinition` handle as `editorDefineExtension()`: it exposes only
 * `name`. The config and options are kept in a private record that only the
 * editor's extension loader reads.
 */

import { ExtensionDefinition as HeadlessExtensionDefinition, ClipboardOptions } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition, createExtensionHandle } from './define';

/**
 * A UI feature instance owned by one editor.
 */
export interface EditorUIExtensionInstance {
    /**
     * Removes the listeners and DOM the feature added. Called once from
     * `RichTextEditorUI.destroy()`.
     *
     * @returns {void}
     */
    destroy(): void;
}

/**
 * A template rendered by {@link EditorUIExtensionContext.renderTemplate}.
 */
export interface EditorTemplateView {
    /**
     * Clears the current view and renders the template again with new data.
     *
     * @param {Object} data - Template data.
     * @returns {void}
     */
    update(data: Object): void;
    /**
     * Clears the view and removes its nodes. Safe to call more than once.
     *
     * @returns {void}
     */
    destroy(): void;
}

/**
 * Editor services passed to {@link EditorUIExtensionConfig.create}.
 */
export interface EditorUIExtensionContext {
    /**
     * Renders a template into `target` with `data`.
     *
     * The template can be a string, an Angular `TemplateRef`, a React function
     * component, or a Vue template, depending on the wrapper in use. The view is
     * cleared when the editor is destroyed if the extension has not cleared it.
     *
     * @param {string | Function | Object} template - Template to render.
     * @param {Object} data - Template data. In React it is passed as props.
     * @param {HTMLElement} target - Element that receives the rendered nodes.
     * @returns {EditorTemplateView} The rendered view.
     */
    renderTemplate(template: string | Function | Object, data: Object, target: HTMLElement): EditorTemplateView;
}

/**
 * Fields accepted by {@link editorDefineUIExtension}.
 */
export interface EditorUIExtensionConfig<TOptions extends Object = Object> {
    /**
     * Unique name. Shares the name space with editor extensions.
     */
    name: string;
    /**
     * Options passed to `create`. To use other options, call `editorDefineUIExtension()`
     * again with a different `defaultOptions`.
     */
    defaultOptions?: TOptions;
    /**
     * Creates the feature for one editor. Runs once per render, after
     * `EditorCore`, the toolbar and the editor extension modules exist, in the
     * order the UI extensions are listed.
     *
     * @template TOptions
     * @param {RichTextEditorUI} editor - Editor that owns the feature.
     * @param {EditorUIExtensionContext} context - Editor services, such as template rendering.
     * @param {TOptions} options - A frozen copy of `defaultOptions`.
     * @returns {EditorUIExtensionInstance} Feature instance.
     */
    create(editor: RichTextEditorUI, context: EditorUIExtensionContext, options: TOptions): EditorUIExtensionInstance;
    /**
     * Optional clipboard policy contributed to the headless editor configuration.
     * Called once per render, before the editor core is created (the headless
     * clipboard hooks are read only at construction). The returned hooks must
     * resolve their state lazily because `create` runs later.
     *
     * @param {RichTextEditorUI} editor - Editor being rendered.
     * @param {TOptions} options - Extension options.
     * @returns {ClipboardOptions | null} Clipboard hooks, or `null` for none.
     */
    clipboard?(editor: RichTextEditorUI, options: TOptions): ClipboardOptions | null;
}

/**
 * Private record of one UI extension, read only by the editor's extension loader.
 *
 * @hidden
 */
export interface UIExtensionRecord<TOptions extends Object = Object> {
    /**
     * Marks a UI extension record.
     */
    readonly kind: 'ui';
    /**
     * Extension name, the same as `config.name`.
     */
    readonly name: string;
    /**
     * Definition fields.
     */
    readonly config: Readonly<EditorUIExtensionConfig<TOptions>>;
    /**
     * Options passed to `create`.
     */
    readonly options: Readonly<TOptions>;
}

/**
 * Any item accepted by `RichTextEditorUI.extensions`: an extension handle from
 * `editorDefineExtension()`, `editorDefineUIExtension()`, a built-in export or a preset, or a
 * Headless Editor extension definition, which is passed to the headless editor
 * unchanged.
 */
export type EditorExtension = EditorExtensionDefinition | HeadlessExtensionDefinition<Object>;

/**
 * An item of the resolved extension list: a headless definition passed to
 * `EditorCore`, or a UI extension record created by the component.
 *
 * @hidden
 */
export type ResolvedExtension = HeadlessExtensionDefinition<Object> | UIExtensionRecord<Object>;

/** Records made by {@link editorDefineUIExtension}. */
const uiRecords: WeakSet<Object> = new WeakSet<Object>();

/**
 * Copies own enumerable fields of an object into a new object.
 *
 * @param {Object} source - Object to copy.
 * @returns {Object} Copy.
 */
function copyFields(source: Object): Object {
    const result: Record<string, unknown> = {};
    const keys: string[] = Object.keys(source || {});
    for (let i: number = 0; i < keys.length; i++) {
        const key: string = keys[parseInt(i.toString(), 10)];
        // eslint-disable-next-line security/detect-object-injection
        result[key] = (source as Record<string, unknown>)[key];
    }
    return result;
}

/**
 * Defines a UI extension.
 *
 * Add the result to `RichTextEditorUI.extensions`. It is created once per
 * render of each editor that lists it and is never passed to the headless editor.
 * The result exposes only `name`.
 *
 * ```ts
 * export const wordCountExtension = editorDefineUIExtension({
 *     name: 'wordCount',
 *     defaultOptions: { label: 'Words' },
 *     create: (editor, context, options) => {
 *         const bar: HTMLElement = document.createElement('div');
 *         editor.element.appendChild(bar);
 *         return { destroy: (): void => bar.remove() };
 *     }
 * });
 * ```
 *
 * @template TOptions
 * @param {EditorUIExtensionConfig<TOptions>} config - Definition fields. `name` and `create` are required.
 * @returns {EditorExtensionDefinition} Extension handle.
 */
export function editorDefineUIExtension<TOptions extends Object = Object>(
    config: EditorUIExtensionConfig<TOptions>
): EditorExtensionDefinition {
    if (!config || !config.name || typeof config.create !== 'function') {
        throw new Error('editorDefineUIExtension: `name` and `create` are required.');
    }
    const frozenConfig: EditorUIExtensionConfig<TOptions> = Object.freeze(copyFields(config)) as EditorUIExtensionConfig<TOptions>;
    const record: UIExtensionRecord<TOptions> = Object.freeze({
        kind: 'ui',
        name: frozenConfig.name,
        config: frozenConfig,
        options: Object.freeze(copyFields(config.defaultOptions || {})) as TOptions
    }) as UIExtensionRecord<TOptions>;
    uiRecords.add(record);
    return createExtensionHandle(record.name, (): ResolvedExtension[] => [record as UIExtensionRecord<Object>]);
}

/**
 * Returns true when `item` is a UI extension record made by {@link editorDefineUIExtension}.
 *
 * @param {Object} item - Resolved extension.
 * @returns {boolean} Whether the item is a UI extension record.
 * @hidden
 */
export function isUIExtension(item: unknown): item is UIExtensionRecord<Object> {
    return !!item && typeof item === 'object' && uiRecords.has(item as Object);
}

/**
 * Returns true when `item` looks like a UI extension (`kind: 'ui'`) but was not
 * made by {@link editorDefineUIExtension}. The editor skips such items.
 *
 * @param {Object} item - Item from `extensions`.
 * @returns {boolean} Whether the item is an unrecognised UI extension.
 * @hidden
 */
export function isUnknownUIExtension(item: unknown): boolean {
    return !!item && typeof item === 'object' && (item as { kind?: string }).kind === 'ui' && !isUIExtension(item);
}
