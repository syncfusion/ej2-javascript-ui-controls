/**
 * Extension SDK Type Definitions
 *
 * This file defines the core extension contract types used throughout the SDK.
 * No ProseMirror types are exposed here — PM is internal to src/pm/ only.
 *
 * @module extensions/types
 */

import type { MarkDefinition } from '../schema/types/mark-definition';
import type { NodeDefinition } from '../schema/types/node-definition';
import type { AttributeDefinition } from '../schema/types/attribute-definition';
import type { Command } from '../commands/types';
import type { EditorNode } from '../model/editor-node';
import type { Selection } from '../model/selection';
import type { HeadlessEditor } from '../../headless-editor';
import { EditorConfig } from '../model/editor-config';

/**
 * Single keyboard shortcut handler — a zero-arg function that returns
 * `true` when it handled the key (consumes it) or `false` to let the
 * next handler in the chain run. Used internally by the compiler and
 * plugin to type chain entries.
 *
 * @hidden
 */
export type KeyboardShortcutHandler = () => boolean;

/**
 * Describes the object returned by a NodeViewConstructor.
 * Mirrors ProseMirror's NodeView interface but uses only DOM/primitives —
 * no PM types are referenced here.
 */
export interface NodeViewDescriptor {
    /** The outer DOM element for the node. */
    readonly dom: HTMLElement;
    /**
     * If provided, ProseMirror will render the node's children into this
     * element (the "content hole"). If omitted the node is treated as a leaf.
     */
    readonly contentDOM?: HTMLElement | null;
    /**
     * Called whenever the node is updated with new attrs/content.
     * Return `true` to accept the update (ProseMirror re-renders children);
     * return `false` to force a full remount.
     */
    update?: (attrs: Record<string, unknown>, hasContent?: boolean) => boolean;
    /**
     * Called for every DOM mutation observed inside the NodeView. Return
     * `true` to tell ProseMirror the mutation is harmless UI noise and
     * must NOT trigger a remount — e.g. a widget's internal DOM swap
     * (Syncfusion's `Button.appendTo` wraps the host element). Returning
     * `false` lets ProseMirror process the mutation normally
     * (re-reading children, dispatching transactions).
     *
     * @param mutation - The DOM mutation record observed by ProseMirror.
     * @returns `true` to ignore the mutation; `false` to handle it normally.
     */
    ignoreMutation?: (mutation: unknown) => boolean;
    /** Called when the node view is removed from the DOM. */
    destroy?: () => void;
    /** Called when the node is selected. */
    selectNode?: () => void;
    /** Called when the node is deselected. */
    deselectNode?: () => void;
}

/**
 * PM-free factory function for a custom node view.
 *
 * Extensions implement this to take full control of a node's DOM rendering
 * and interactive behaviour without importing any ProseMirror types.
 *
 * @param attrs   - The node's attribute bag (plain `Record<string, unknown>`).
 * @param view    - Opaque reference to the PM EditorView. Extensions must NOT
 *                  cast this — use `editor.commands.*` for all state changes.
 * @param getPos  - Returns the node's current document position, or `undefined`
 *                  if the node has been removed.
 * @returns       A `NodeViewDescriptor` describing the DOM representation.
 */
export type NodeViewConstructor = (
    attrs: Record<string, unknown>,
    view: unknown,
    getPos: () => number | undefined,
    hasContent?: boolean
) => NodeViewDescriptor;

// ─── DOM spec descriptor types (PM-free) ─────────────────────────────────────

/**
 * PM-free representation of a single DOM output item.
 * Mirrors ProseMirror's DOMOutputSpec but without PM type imports.
 * Accepts a tag-name string or a nested array spec.
 */
export type DOMOutputDescriptor = string | readonly unknown[];

/**
 * PM-free descriptor for how a node type should render to the DOM.
 * Used by extensions to contribute custom `toDOM` behaviour without
 * importing any ProseMirror types.
 */
export interface NodeDOMDescriptor {
    /**
     * Returns a DOMOutputDescriptor for the node.
     * Receives the node's attribute bag — never the PM Node object.
     */
    toDOM?: (attrs: Record<string, unknown>) => DOMOutputDescriptor;

    /**
     * Parse rules for converting HTML to this node type during paste/import.
     * Array of ProseMirror ParseRule objects (see PM docs for format).
     * Each rule specifies how to recognize HTML elements and convert to this node.
     */
    parseDOM?: readonly unknown[];
}

/**
 * Extra HTML attributes written only when the node is serialized for the clipboard (copy, cut, drag),
 * never by `getHtml()`. Pair it with a `parseDOM` rule that reads them back, so values that `toDOM`
 * does not carry survive an internal copy and paste.
 * @hidden
 * @internal
 */
export interface InternalNodeDOMDescriptor extends NodeDOMDescriptor {
    clipboardAttributes?: (attrs: Record<string, unknown>) => Record<string, string>;
}

/**
 * PM-free descriptor for how a mark type should render to the DOM.
 */
export interface MarkDOMDescriptor {
    /**
     * Returns a DOMOutputDescriptor for the mark.
     * Receives the mark's attribute bag and `inline` flag.
     */
    toDOM?: (attrs: Record<string, unknown>, inline: boolean) => DOMOutputDescriptor;

    /**
     * Parse rules for converting HTML to this mark type during paste/import.
     * Array of ProseMirror ParseRule objects (see PM docs for format).
     * Each rule specifies how to recognize HTML elements and convert to this mark.
     */
    parseDOM?: readonly unknown[];
}

/**
 * Collection of node and mark DOM descriptors contributed by an extension.
 */
export interface ExtensionDOMSpecs {
    /** keyed by NodeDefinition.name */
    readonly nodes?: Readonly<Record<string, NodeDOMDescriptor>>;
    /** keyed by MarkDefinition.name */
    readonly marks?: Readonly<Record<string, MarkDOMDescriptor>>;
}

/**
 * PM-free context passed to every input rule handler at the point a pattern match fires.
 * All fields are read-only — handlers must not mutate the context.
 * Handlers must use only `dispatchCommand()` to modify editor state. Direct state
 * access or transaction dispatch is not available — use the command framework instead.
 */
export interface InputRuleContext {
    /** The match array produced by `RegExp.exec` against the text before the cursor. */
    readonly match: RegExpMatchArray;
    /** Start position of the match in the document. */
    readonly start: number;
    /** End position of the match in the document. */
    readonly end: number;
    /** The Syncfusion EditorNode at the cursor position, or null if unavailable. */
    readonly nodeAt: EditorNode | null;
    /** The current editor selection, converted to the Syncfusion model. */
    readonly selection: Selection;
    /**
     * Dispatches a registered command by name, returning true if it executed successfully.
     * This is the ONLY way for input rule handlers to modify editor state.
     * Thin closure over `CommandManager.execute()` — goes through the full command pipeline,
     * ensuring undo/redo grouping, event emission, and consistent state management.
     */
    readonly dispatchCommand: (commandName: string, payload?: unknown) => boolean;
}

/**
 * Definition of a single input rule contributed by an extension.
 * All fields are read-only; the registry never mutates definitions.
 */
export interface InputRuleDefinition {
    /** Unique rule identifier (e.g. `'mark:bold-stars'`). */
    readonly id: string;
    /** RegExp that is tested against the text immediately before the cursor. Must end with `$`. */
    readonly pattern: RegExp;
    /**
     * Handler invoked when the pattern matches.
     *
     * @param ctx InputRuleContext containing:
     *   - match: RegExpExecArray from pattern.exec()
     *   - position: Current cursor position
     *   - dispatchCommand(): Function to execute editor commands
     */
    readonly handler: (ctx: InputRuleContext) => void;
    /** Priority for ordering rules (higher = earlier). Defaults to 0. */
    readonly priority?: number;
    /** Human-readable label for tooling / debugging. */
    readonly label?: string;
    readonly allowUndo?: boolean;
}

/**
 * Spec for one global attribute contributed by an extension.
 */
export interface GlobalAttributeSpec {
    /** Default value used when the attribute is absent. */
    readonly default?: unknown;
    /**
     * Declared value type, propagated to the ProseMirror NodeSpec and to the
     * runtime schema-driven validators (see `table-attribute-validation.ts`).
     *
     * - `'string'` (default when omitted) — any string value.
     * - `'number'` — finite numbers.
     * - `'boolean'` — booleans.
     * - `'enum'` — must be one of `values`.
     * - `'number[]'` — array of finite numbers.
     */
    readonly type?: 'string' | 'number' | 'boolean' | 'enum' | 'number[]';
    /**
     * Allowed values when `type` is `'enum'`. Must be non-empty when supplied
     * with `'enum'`.
     */
    readonly values?: readonly string[];
    /**
     * When `true`, the attribute is left out of the document JSON
     * (`getDocument()`) while its value is `null`. Loading that JSON back gives
     * the attribute its default.
     */
    readonly omitWhenNull?: boolean;
    /**
     * When `true`, the attribute is left out of the document JSON
     * (`getDocument()`) while its value equals its default (`''` for a string
     * attribute without a `default`). Loading that JSON back gives the default.
     */
    readonly omitWhenDefault?: boolean;
    /**
     * Reads the attribute from a parsed DOM element. Return `undefined` to use the default.
     * The optional `context` names the node or mark type being parsed and carries
     * the attributes its owning extension already read from the element.
     */
    readonly parseHTML?: (element: HTMLElement, context?: GlobalAttributeParseContext) => unknown;
    /**
     * Returns DOM attributes to add when rendering. Return `null`/`undefined` to add nothing.
     * A returned `style` is merged with the owner's `style`; the owner's declarations win.
     */
    readonly renderHTML?: (value: unknown) => Record<string, string> | null | undefined;
}

/**
 * Context passed to `GlobalAttributeSpec.parseHTML`.
 */
export interface GlobalAttributeParseContext {
    /** Name of the node or mark type whose parse rule matched the element. */
    readonly typeName: string;
    /** Whether `typeName` is a node or a mark. */
    readonly kind: 'node' | 'mark';
    /** Attributes the owning extension read from the element (empty when it reads none). */
    readonly ownerAttrs: Readonly<Record<string, unknown>>;
}

/**
 * A set of attributes contributed to nodes and marks owned by other extensions.
 */
export interface GlobalAttributeDefinition {
    /** Node type names that receive the attributes; `'*'` means every node except the root and text. Unknown names are ignored. */
    readonly types: readonly string[];
    /** Node type names the `'*'` target skips. A name listed in `types` is still targeted. */
    readonly exclude?: readonly string[];
    /** Mark type names that receive the attributes; `'*'` means every mark. Omit to target no marks. */
    readonly marks?: readonly string[];
    /** Mark type names the `'*'` mark target skips. A name listed in `marks` is still targeted. */
    readonly excludeMarks?: readonly string[];
    /**
     * Node or mark type names whose parse rules still match an element the owning
     * extension rejected (its `getAttrs` returned `false`), as long as one of these
     * attributes parses a value. The owner's attributes then use their defaults.
     */
    readonly parseRejectedBy?: readonly string[];
    /** Attribute definitions keyed by attribute name. */
    readonly attributes: Readonly<Record<string, GlobalAttributeSpec>>;
}

/**
 * Common, reusable options shared by built-in extensions (bold, italic,
 * underline, strikethrough, code, etc.). Each extension can use this
 * interface as-is for its `TOptions` generic, or extend it with
 * extension-specific fields.
 *
 * All fields are optional so an extension that only needs one or two of
 * them can still use the shared type without forcing consumers to
 * supply the rest.
 */
export interface ExtensionOptions {
    /** HTML attributes applied to the rendered DOM element (class, data-*, etc.). */
    readonly htmlAttributes?: Readonly<Record<string, string>>;
}

/**
 * Extension lifecycle states.
 * Tracks the current state of an extension through registration, initialization, and destruction.
 *
 * @hidden
 */
export enum ExtensionLifecycleState {
    /** Not yet registered */
    Unregistered = 'Unregistered',

    /** Registered but not yet initialized */
    Registered = 'Registered',

    /** Initialized; onInitialize hook has completed */
    Initialized = 'Initialized',

    /** Ready; onReady hook has completed; all capabilities compiled */
    Ready = 'Ready',

    /** Destroyed */
    Destroyed = 'Destroyed',

    /** Failed during registration, initialization, or compilation */
    Failed = 'Failed'
}

/**
 * Context for Extension onReady lifecycle
 *
 * @hidden
 */
export interface ReadyContext {
    editor: HeadlessEditor
}

/**
 * Describes an extension's configuration and capabilities.
 *
 * Every extension has runtime storage. Extensions that omit `addStorage`
 * still receive an empty object. `extend()` merges the parent object under the
 * child object. All capability contributors and lifecycle hooks use
 * ExtensionScope as `this`.
 */
export interface ExtensionConfig<TOptions extends object = object, TStorage extends object = object> {
    // =========================================================================
    // Metadata
    // =========================================================================

    /** Unique extension identifier within an editor instance. */
    readonly name: string;

    /**
     * When this extension's nodes are added to the editor's schema.
     *
     * Higher numbers are added first. You only need to set this for
     * extensions that contribute blocks which can hold other blocks
     * (recursive containers — use `10`). For everything else, the default
     * of `50` is the right choice. If you're adding a block that should
     * always win as a filler (like a paragraph), use `100`.
     *
     * Quick guide:
     *   `100` — blocks that should be tried first when filling empty space
     *           (paragraph, heading, image, horizontal rule)
     *   `50`  — default; safe for most custom extensions
     *   `10`  — blocks that can contain other blocks (table, blockquote,
     *           list, callout, collapsible)
     *
     * @default 50
     */
    readonly priority?: number;

    /**
     * Selects this extension's block nodes before deletion.
     *
     * When enabled, pressing Backspace or Delete selects the node first.
     * Pressing the key again deletes the selected node.
     *
     * Inline nodes are not affected.
     *
     * @default false
     */
    readonly selectNodeOnDelete?: boolean;

    // =========================================================================
    // Options
    // =========================================================================

    /** Factory function that returns the option values for this extension. */
    defineOptions?: () => TOptions;

    /**
     * Factory for this extension's instance-local runtime storage.
     *
     * Called once per editor after registration and before plugins are compiled.
     * The returned object is mutable and is the same object as `this.storage`
     * and `editor.storage[name]`. It is not part of the document.
     *
     * Omitting this still creates an empty storage object. `extend()` calls the
     * parent factory first and spreads the child result over it, so a child
     * keeps parent fields it does not replace.
     */
    addStorage?: (this: ExtensionScope<TOptions, TStorage>) => TStorage;

    // =========================================================================
    // Capability Contributors
    // =========================================================================

    /** Contribute additional extensions (composition). */
    addExtensions?: (this: ExtensionScope<TOptions>) => readonly ExtensionDefinition<object>[];

    /** Contribute node type definitions. */
    nodes?: (this: ExtensionScope<TOptions>) => NodeDefinition[];

    /** Contribute mark type definitions. */
    marks?: (this: ExtensionScope<TOptions>) => MarkDefinition[];

    /**
     * Contribute attributes to nodes owned by other extensions.
     *
     * The compiler merges each entry into the node definitions of the listed
     * types before the ProseMirror schema is built. Unknown type names are
     * ignored, and `text` never receives attributes. DOM rendering and parsing
     * for the attributes come from the attribute's own `renderHTML` and
     * `parseHTML`, so the owning extension's `domSpecs` stay untouched.
     */
    globalAttributes?: (this: ExtensionScope<TOptions>) => readonly GlobalAttributeDefinition[];

    /** Contribute command definitions. */
    commands?: () => Command[];

    /** Contribute keyboard shortcut definitions. */
    keyboardShortcuts?: (this: ExtensionScope<TOptions>, ctx: Record<string, unknown>) => Record<string, Function>;

    /** Contribute input rule definitions. */
    inputRules?: (this: ExtensionScope<TOptions>, ctx: Record<string, unknown>) => readonly InputRuleDefinition[];

    /** Contribute paste rule definitions. */
    pasteRules?: (this: ExtensionScope<TOptions>, ctx: Record<string, unknown>) => readonly unknown[];

    /** Contribute editor plugins. */
    plugins?: (this: ExtensionScope<TOptions>, ctx: Record<string, unknown>) => readonly unknown[];

    /** Contribute serializer definitions. */
    serializers?: (this: ExtensionScope<TOptions>, ctx: Record<string, unknown>) => readonly unknown[];

    /**
     * Contribute DOM rendering specs for custom nodes and marks.
     *
     * Called during EditorBuilder._buildDOMSpecRegistry() — before PM schema
     * compilation. Implementations must not import or reference any PM types.
     * Use DOMOutputDescriptor (string | readonly unknown[]) as the return type
     * for toDOM functions.
     */
    domSpecs?: (this: ExtensionScope<TOptions>) => ExtensionDOMSpecs;

    /**
     * Contribute NodeView factories for custom node rendering.
     *
     * Called during `bindEditorAndFinalize()` so the `editor` reference is
     * available on `this`.  Return a map of node-type-name → NodeViewConstructor.
     *
     * NodeViews take precedence over `domSpecs` for the same node type.
     * Implementations must NOT import any PM types — use `editor.commands.*`
     * for all state mutations.
     */
    nodeViews?: (this: ExtensionScope<TOptions>) => Record<string, NodeViewConstructor>;

    // =========================================================================
    // Lifecycle Hooks (all synchronous in v1)
    // =========================================================================

    /** Called after successful registration. */
    onRegister?(this: ExtensionScope<TOptions, TStorage>): void;

    /** Called after editor startup completion. */
    onReady?(this: ExtensionScope<TOptions, TStorage>, context?: ReadyContext): void;

    /** Called during editor destruction. */
    onDestroy?(this: ExtensionScope<TOptions, TStorage>): void;
}

/**
 * Per-extension runtime scope.
 * v1 scope: extensions may attach arbitrary state to this object.
 */
export type ExtensionScope<TOptions extends object = object, TStorage extends object = object> = {

    /** To get editor instance. Cleared when the editor is destroyed. */
    editor?: HeadlessEditor;

    /** To get editor Config. */
    readonly editorConfig?: EditorConfig;

    /** Unique extension name. */
    readonly name?: string;

    /** Fully resolved configuration options for this extension. */
    readonly options?: Readonly<TOptions>;

    /**
     * Instance-local storage created from `addStorage`.
     * Always present. An extension that omits the factory gets `{}`.
     */
    storage?: TStorage;

    /** Allow arbitrary per-extension state. */
    readonly [key: string]: unknown;
};

/**
 * An immutable extension definition.
 * Created by defineExtension() factory function.
 */
export interface ExtensionDefinition<TOptions extends object = object, TStorage extends object = object> {
    /**
     * Unique extension identifier.
     *
     * @hidden
     */
    readonly name: string;

    /**
     * Internal: full configuration (for ExtensionCompiler access)
     *
     * @hidden
     */
    readonly config: Readonly<ExtensionConfig<TOptions, TStorage>>;

    /**
     * Creates a new extension with merged options.
     * Original is never modified.
     *
     * @param options - Partial options to merge into the extension's defaults.
     * @returns {ExtensionDefinition} New definition.
     */
    configure(options: Partial<TOptions>): ExtensionDefinition<TOptions>;

    /**
     * Creates a new extension by overriding parts of the config.
     * Original is never modified.
     *
     * @param overrides - Partial config overrides to apply.
     * @returns {ExtensionDefinition} New definition.
     */
    extend(overrides: Partial<ExtensionConfig<TOptions, TStorage>>): ExtensionDefinition<TOptions, TStorage>;
}

/**
 * Flattened extension with resolved dependencies.
 *
 * @hidden
 */
export interface FlattenedExtension<TOptions extends object = object> {
    definition: ExtensionDefinition<TOptions>;
    registrationOrder: number;
}
