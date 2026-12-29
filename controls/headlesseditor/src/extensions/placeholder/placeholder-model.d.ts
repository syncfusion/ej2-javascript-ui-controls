import { defineExtension } from '../../core/extensions/define-extension';
import { ExtensionDefinition, ExtensionScope } from '../../core/extensions/types';
import {    createPlaceholderPlugin, PLACEHOLDER_REFRESH_META, PlaceholderContext, PlaceholderPluginOptions, resolvePlaceholderText} from './plugins/placeholder-plugin';
import { PMTransaction } from '../../pm/pm-guard';

/**
* Configuration options for the Placeholder extension.
*
* The Placeholder extension displays hint text in empty nodes or when the entire editor
* is empty, improving user experience by showing where content should be entered.
*
* @interface PlaceholderOptions
*
* @example
* ```typescript
* const editor = HeadlessEditor.create({
*   extensions: [
*     placeholderExtension.configure({
*       placeholder: 'Start typing...',
*       emptyNodeClass: 'is-empty',
*       showOnlyCurrent: true
*     })
*   ]
* });
* ```
*/

export interface PlaceholderOptionsModel {
    /**
    * The placeholder text to display in empty nodes or the editor.
    *
    * Can be a static string or a function that dynamically generates text based on the node context.
    * Useful for displaying context-specific hints like "Write your intro..." for introduction sections.
    *
    * @type {string | ((context: PlaceholderContext) => string)}
    * @default 'Write something...'
    *
    * @example
    * ```typescript
    * // Static text
    * placeholder: 'Enter text here'
    *
    * // Dynamic text based on context
    * placeholder: (context) => `Write a ${context.nodeType}...`
    * ```
    */
    placeholder?: string | ((context: PlaceholderContext) => string);
    /**
    * CSS class applied to nodes that are empty and should display placeholder text.
    *
    * Can be a static class name string or a function that generates class names dynamically.
    * Used for styling empty placeholders with CSS.
    *
    * @type {string | ((context: PlaceholderContext) => string)}
    * @default 'e-placeholder-is-empty'
    */
    emptyNodeClass?: string | ((context: PlaceholderContext) => string);
    /**
    * CSS class applied to the editor root element when the entire editor is empty.
    *
    * Applied at the document level, enabling distinct styling for the empty-editor state
    * (e.g., larger placeholder text, different background color).
    *
    * @type {string}
    * @default 'e-placeholder-is-editor-empty'
    */
    emptyEditorClass?: string;
    /**
    * HTML data attribute name used to store the placeholder text on DOM elements.
    *
    * The placeholder value is stored as a data attribute for accessibility and CSS `::before` pseudo-element rendering.
    *
    * @type {string}
    * @default 'data-placeholder'
    */
    dataAttribute?: string;
    /**
    * When true, placeholder is shown only for the current (focused) node.
    *
    * Reduces visual clutter by hiding placeholders for all other empty nodes, showing only
    * the placeholder for the node containing the active cursor.
    *
    * @type {boolean}
    * @default true
    */
    showOnlyCurrent?: boolean;
    /**
    * When true, placeholder is displayed only when the editor is in editable mode.
    *
    * When false, placeholders appear even in read-only editors.
    *
    * @type {boolean}
    * @default true
    */
    showOnlyWhenEditable?: boolean;
    /**
    * When true, placeholder is shown for parent nodes containing only empty child nodes.
    *
    * When false, placeholders appear only on leaf-level empty nodes.
    *
    * @type {boolean}
    * @default true
    */
    includeChildren?: boolean;
    /**
    * When true, placeholder is shown only when the entire editor is empty (no content at all).
    *
    * Useful for showing a global "Start typing here..." message only when the document has no content.
    *
    * @type {boolean}
    * @default true
    */
    showOnlyWhenEditorEmpty?: boolean;
}

/**
* Placeholder extension for the Syncfusion Headless Editor.
*
* Displays hint text in empty editor nodes to guide users where content should be entered.
* Supports both static and dynamic placeholder text, configurable visibility rules, and
* CSS-driven styling.
*
* The placeholder text can be updated on a live editor instance through the extension's
* storage API: `editor.storage.placeholder.setPlaceholder(text | null)`. The
* update mutates the in-memory options and dispatches a single no-op transaction with the
* `placeholderRefresh` meta flag so the decorations are recomputed without modifying the
* document.
*
* @see PlaceholderOptions for configuration details.
* @see PlaceholderStorage for the runtime API.
*/

export interface PlaceholderStorageModel {
    /**
    * Replace the global placeholder on a live editor instance.
    *
    * A string updates the global placeholder; an empty string suppresses it.
    * Passing `null` restores the initially configured string or callback.
    * Node-specific overrides are preserved. The editor is not recreated
    * and the document is not modified.
    *
    * @param {string | null} value - Global text, or `null` to restore the initial configuration.
    * @returns {void}
    */
    setPlaceholder(value: string | null): void;
    /**
    * Returns the effective placeholder for every node type.
    *
    * The result combines the global placeholder (a string, or the result of
    * the callback for each node type) with the node-specific placeholders.
    * A node type with no effective placeholder is included with an empty
    * string. Removing an override restores its global fallback.
    * The returned object is a copy; changing it does not change the editor.
    *
    * @returns {Record<string, string>} Effective placeholder text keyed by node type.
    */
    getPlaceholder(): Record<string, string>;
    /**
    * Override the placeholder of specific node types.
    *
    * Only the node types in the map change; all others keep their current
    * placeholder. A string replaces the global placeholder for that node type.
    * `null` removes the override, restoring the global string or callback
    * placeholder for that node type. A node-specific placeholder takes precedence
    * over the global placeholder, whether that is a string or a callback.
    *
    * Node-type keys are the resolved types the plugin uses for empty blocks:
    * `'heading1'`..`'heading6'`, `'paragraph'`, `'blockquote'`,
    * `'collapsibleHeader'`, `'collapsibleBody'`, `'callout'`,
    * `'bulletList'`, `'orderedList'`, `'taskList'`, `'tableCell'`,
    * `'tableHeader'`, `'codeBlock'`, `'image'`, or any custom container that
    * opts in via `enablePlaceholderContainer: true`. A key that matches
    * neither a built-in type nor a schema node logs a console warning (likely
    * a typo) but is still applied.
    *
    * @example
    * ```typescript
    * // Override one node type.
    * storage.setNodePlaceholder({ heading1: 'Enter your document title...' });
    *
    * // Override several; other node types are unchanged.
    * storage.setNodePlaceholder({ heading1: 'Title...', paragraph: 'Write...' });
    *
    * // Remove one override and restore its global fallback.
    * storage.setNodePlaceholder({ heading1: null });
    * ```
    *
    * @param {Record<string, string | null>} placeholders - Node types and their placeholder text, or `null` to remove.
    * @returns {void}
    */
    setNodePlaceholder(placeholders: Record<string, string | null>): void;
}

