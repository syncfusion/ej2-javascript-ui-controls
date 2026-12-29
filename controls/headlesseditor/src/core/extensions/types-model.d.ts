import type { MarkDefinition } from '../schema/types/mark-definition';
import type { NodeDefinition } from '../schema/types/node-definition';
import type { AttributeDefinition } from '../schema/types/attribute-definition';
import type { Command } from '../commands/types';
import type { EditorNode } from '../model/editor-node';
import type { Selection } from '../model/selection';
import type { HeadlessEditor } from '../../headless-editor';
import { EditorConfig } from '../model/editor-config';

/**
* PM-free descriptor for how a node type should render to the DOM.
* Used by extensions to contribute custom `toDOM` behaviour without
* importing any ProseMirror types.
*/

export interface NodeDOMDescriptorModel {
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
* Collection of node and mark DOM descriptors contributed by an extension.
*/

export interface ExtensionDOMSpecsModel {
    /** keyed by NodeDefinition.name */
    nodes?: Readonly<Record<string, NodeDOMDescriptor>>;
    /** keyed by MarkDefinition.name */
    marks?: Readonly<Record<string, MarkDOMDescriptor>>;
}

/**
* PM-free context passed to every input rule handler at the point a pattern match fires.
* All fields are read-only — handlers must not mutate the context.
* Handlers must use only `dispatchCommand()` to modify editor state. Direct state
* access or transaction dispatch is not available — use the command framework instead.
*/

export interface InputRuleContextModel {
    /** The match array produced by `RegExp.exec` against the text before the cursor. */
    match: RegExpMatchArray;
    /** Start position of the match in the document. */
    start: number;
    /** End position of the match in the document. */
    end: number;
    /** The Syncfusion EditorNode at the cursor position, or null if unavailable. */
    nodeAt: EditorNode | null;
    /** The current editor selection, converted to the Syncfusion model. */
    selection: Selection;
    /**
    * Dispatches a registered command by name, returning true if it executed successfully.
    * This is the ONLY way for input rule handlers to modify editor state.
    * Thin closure over `CommandManager.execute()` — goes through the full command pipeline,
    * ensuring undo/redo grouping, event emission, and consistent state management.
    */
    dispatchCommand: (commandName: string, payload?: unknown) => boolean;
}

/**
* Definition of a single input rule contributed by an extension.
* All fields are read-only; the registry never mutates definitions.
*/

export interface InputRuleDefinitionModel {
    /** Unique rule identifier (e.g. `'mark:bold-stars'`). */
    id: string;
    /** RegExp that is tested against the text immediately before the cursor. Must end with `$`. */
    pattern: RegExp;
    /**
    * Handler invoked when the pattern matches.
    *
    * @param ctx InputRuleContext containing:
    *   - match: RegExpExecArray from pattern.exec()
    *   - position: Current cursor position
    *   - dispatchCommand(): Function to execute editor commands
    */
    handler: (ctx: InputRuleContext) => void;
    /** Priority for ordering rules (higher = earlier). Defaults to 0. */
    priority?: number;
    /** Human-readable label for tooling / debugging. */
    label?: string;
    allowUndo?: boolean;
}

/**
* Spec for one global attribute contributed by an extension.
*/

export interface GlobalAttributeSpecModel {
    /** Default value used when the attribute is absent. */
    default?: unknown;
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
    type?: 'string' | 'number' | 'boolean' | 'enum' | 'number[]';
    /**
    * Allowed values when `type` is `'enum'`. Must be non-empty when supplied
    * with `'enum'`.
    */
    values?: readonly string[];
    /**
    * When `true`, the attribute is left out of the document JSON
    * (`getDocument()`) while its value is `null`. Loading that JSON back gives
    * the attribute its default.
    */
    omitWhenNull?: boolean;
    /**
    * When `true`, the attribute is left out of the document JSON
    * (`getDocument()`) while its value equals its default (`''` for a string
    * attribute without a `default`). Loading that JSON back gives the default.
    */
    omitWhenDefault?: boolean;
    /**
    * Reads the attribute from a parsed DOM element. Return `undefined` to use the default.
    * The optional `context` names the node or mark type being parsed and carries
    * the attributes its owning extension already read from the element.
    */
    parseHTML?: (element: HTMLElement, context?: GlobalAttributeParseContext) => unknown;
    /**
    * Returns DOM attributes to add when rendering. Return `null`/`undefined` to add nothing.
    * A returned `style` is merged with the owner's `style`; the owner's declarations win.
    */
    renderHTML?: (value: unknown) => Record<string, string> | null | undefined;
}

/**
* Context passed to `GlobalAttributeSpec.parseHTML`.
*/

export interface GlobalAttributeParseContextModel {
    /** Name of the node or mark type whose parse rule matched the element. */
    typeName: string;
    /** Whether `typeName` is a node or a mark. */
    kind: 'node' | 'mark';
    /** Attributes the owning extension read from the element (empty when it reads none). */
    ownerAttrs: Readonly<Record<string, unknown>>;
}

/**
* A set of attributes contributed to nodes and marks owned by other extensions.
*/

export interface GlobalAttributeDefinitionModel {
    /** Node type names that receive the attributes; `'*'` means every node except the root and text. Unknown names are ignored. */
    types: readonly string[];
    /** Node type names the `'*'` target skips. A name listed in `types` is still targeted. */
    exclude?: readonly string[];
    /** Mark type names that receive the attributes; `'*'` means every mark. Omit to target no marks. */
    marks?: readonly string[];
    /** Mark type names the `'*'` mark target skips. A name listed in `marks` is still targeted. */
    excludeMarks?: readonly string[];
    /**
    * Node or mark type names whose parse rules still match an element the owning
    * extension rejected (its `getAttrs` returned `false`), as long as one of these
    * attributes parses a value. The owner's attributes then use their defaults.
    */
    parseRejectedBy?: readonly string[];
    /** Attribute definitions keyed by attribute name. */
    attributes: Readonly<Record<string, GlobalAttributeSpec>>;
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

export interface ExtensionOptionsModel {
    /** HTML attributes applied to the rendered DOM element (class, data-*, etc.). */
    htmlAttributes?: Readonly<Record<string, string>>;
}

/**
* An immutable extension definition.
* Created by defineExtension() factory function.
*/

export interface ExtensionDefinitionModel {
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

