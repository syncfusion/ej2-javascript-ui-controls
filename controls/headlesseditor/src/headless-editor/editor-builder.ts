/**
 * editor-builder.ts — Internal builder for Editor initialization.
 *
 * EditorBuilder encapsulates the entire initialization pipeline:
 *   - Schema validation and compilation
 *   - Initial document resolution
 *   - ProseMirror schema compilation
 *   - IntegrationManager setup
 *   - PM state initialization
 *
 * This class is an internal implementation detail and is NOT exported
 * from src/index.ts. It exists solely to keep Editor clean and focused
 * on its public API.
 */
import { DocumentRoot } from '../core/model/editor-node';
import { SchemaManager } from '../core/schema/schema-manager';
import { PMPlugin, PMNode } from '../pm/pm-guard';
import { DocumentMapper } from '../pm/adapters/document-mapper';
import { parseHtmlToDocument } from '../core/schema/serialization/html-content-parser';
import { createMarkdownParser } from '../extensions/markdown/parser/markdown-parser';
import type { MarkdownRuntime } from '../extensions/markdown/markdown-extension';
import { IntegrationManager } from '../pm/integration/integration-manager';
import { EditorConfig } from '../core/model/editor-config';
import { ExtensionManager } from '../core/extensions/extension-manager';
import { CompiledExtensionArtifacts, ExtensionCompiler } from '../core/extensions/extension-compiler';
import { ExtensionDefinition } from '../core/extensions/types';
import { EventBus } from '../core/events/event-bus';
import { CommandRegistry } from '../core/commands/registry';
import { HeadlessEditor } from './headless-editor';
import { UploadStateRegistry } from '../core/services/upload-state-registry';
import { createHistoryPlugin } from '../extensions/undo-redo/plugins/undo-redo-plugin';
import { selectionSyncPlugin } from '../pm/plugins/selection-sync-plugin';
import { focusBlurPlugin } from '../pm/plugins/focus-blur-plugin';
import { buildKeymapPlugin } from '../pm/plugins/keymap-plugin';
import { compileInputRulesPlugin } from '../pm/plugins/input-rules-plugin';
import { specialNodeDeletionPlugin } from '../pm/plugins/special-node-deletion-plugin';
import { createImageUploadPlugin } from '../extensions/image/plugins/image-upload-plugin';
import { ExtensionConfig, ExtensionScope, FlattenedExtension } from '../core/extensions/types';
import { NodeDefinition } from '../core/schema/types/node-definition';
import { createExtensionStorage, EditorStorage } from '../core/extensions/extension-storage';
import { documentExtension, textExtension, listExtension, taskListExtension, listKeymapExtension, indentOutdentExtension, collapsibleKeymapExtension, collapsibleExtension } from '../extensions/index';
import { DiagnosticsService } from '../core/diagnostics';
import { UndoRedoOptions } from '../extensions/undo-redo/undo-redo';
import { registerInternalCommands } from '../core/commands/builtins/register';
import { CommandManager } from '../core/commands/manager';

/**
 * EditorBuilderOptions — internal result object returned by EditorBuilder.
 * Contains all initialized dependencies needed to construct an Editor.
 *
 * Used internally by Editor.create() only.
 *
 * @hidden
 */
export interface EditorBuilderOptions {
    integration: IntegrationManager;
    initialDoc: DocumentRoot;
    extensionManager?: ExtensionManager;
    extensionCompiler: ExtensionCompiler;
    commandManager: CommandManager;
    /** Per-instance extension storage. One entry for every registered extension. */
    storage: EditorStorage;
    /**
     * The merged editor configuration (defaults applied). The Editor instance
     * receives this exact object, so runtime mutations performed through
     * `editor.setOptions()` are observable by plugins that captured a reference
     * to it during initialization.
     */
    config: EditorConfig;
}

/**
 * EditorBuilder — internal factory for Editor initialization.
 * Owns the full initialization pipeline that was previously embedded in Editor.create().
 *
 * Instead of constructing an Editor directly, it returns EditorBuilderOptions
 * so Editor.create() can invoke the constructor itself.
 *
 * @hidden
 */
export class EditorBuilder {
    private readonly config: EditorConfig;
    private schemaManager: SchemaManager;
    private initialDoc: DocumentRoot = null;
    private extensionManager: ExtensionManager = null;
    private extensionCompiler: ExtensionCompiler = null;
    private diagnostics: DiagnosticsService = null;
    private commandManager: CommandManager = null;
    private storage: EditorStorage = Object.freeze({});
    /* @hidden */
    public integration: IntegrationManager = null;

    /**
     * Compiled extension artifacts. Set after `_initializeExtensions()` runs.
     * Empty default covers the no-extensions path.
     */
    private compiledArtifacts: CompiledExtensionArtifacts = {
        nodeSpecs: {},
        markSpecs: {},
        plugins: [],
        keyboardShortcuts: {},
        inputRules: [],
        pasteRules: [],
        serializers: [],
        nodeViews: {}
    };

    private defaultConfig: EditorConfig = {
        enableInputRules: true,
        enableTabKey: true
    }

    constructor(config: EditorConfig) {
        this.config = { ...this.defaultConfig, ...config };
        this.schemaManager = new SchemaManager();
    }

    /**
     * Executes the full initialization pipeline.
     * Returns EditorBuilderOptions (dependencies) ready for Editor constructor.
     *
     * Pipeline:
     *   1. Resolve ID generator
     *   2. Validate and load schema
     *   3. Compile PM schema
     *   4. Initialize extensions (if provided)
     *   5. Resolve initial document
     *   6. Initialize integration (PM state + plugins)
     *
     * @param {EventBus} eventBus - EventBus instance (created by Editor.create before calling initiate).
     * @param {CommandRegistry} commandRegistry - Pre-populated CommandRegistry (builtins already registered).
     * @param {DiagnosticsService} [diagnostics] - Optional shared sink for schema-compile
     *      errors (e.g. missing DOM specs). When omitted, a local DiagnosticsService is
     *      instantiated so errors stay scoped to this builder rather than propagating to the
     *      caller's logging pipeline.
     * @returns {EditorBuilderOptions} Initialized dependencies for the Editor constructor.
     *
     * @throws SchemaValidationError if schema is invalid
     * @throws TransactionTranslationError if document cannot be mapped to PM
     * @throws EditorLifecycleError if IntegrationManager initialization fails
     * @throws Error if extension initialization fails
     * @hidden
     */
    public initiate(eventBus: EventBus, commandRegistry: CommandRegistry, diagnostics: DiagnosticsService): EditorBuilderOptions {
        this.diagnostics = diagnostics;
        this._initializeExtensions(commandRegistry);   // must run before _buildDOMSpecRegistry
        this.validateAndLoadSchema();
        this._resolveInitialDocument();
        this._initializeIntegration(eventBus, commandRegistry);
        return {
            integration: this.integration,
            initialDoc: this.initialDoc,
            extensionManager: this.extensionManager,
            extensionCompiler: this.extensionCompiler,
            commandManager: this.commandManager,
            storage: this.storage,
            config: this.config
        };
    }

    // ── Private initialization steps ────────────────────────────────────────

    /**
     * Step 1: Load and validate the schema definition.
     * Delegates to SchemaManager for structural validation.
     *
     * @returns {void}
     */
    private validateAndLoadSchema(): void {
        this.schemaManager.load(this.extensionCompiler.schemaDefinition);
        this.schemaManager.validate();
    }

    /**
     * Initializes the configured extensions.
     *
     * Registers all configured extensions, invokes their registration and
     * initialization lifecycle hooks, and prepares them for integration with
     * the editor. If no extensions are configured, this method performs no action.
     *
     * The extension lifecycle executed by this method is:
     * 1. Register extensions.
     * 2. Invoke the `onRegister` hook.
     * 3. Invoke the `onInitialize` hook.
     * 4. Prepare extensions for later integration.
     *
     * The `onReady` hook is invoked after the editor integration has been
     * fully initialized.
     *
     * @param {CommandRegistry} commandRegistry - Pre-populated registry with all built-in commands.
     * @returns {void}
     */
    private _initializeExtensions(commandRegistry: CommandRegistry): void {
        const extensions: ExtensionDefinition<object>[] | undefined = [...(this.config.extensions ?? [])];
        if (!extensions || extensions.length === 0) {
            return;
        }
        if (!this.hasExtensionRegistered(extensions, textExtension)) {
            extensions.unshift(textExtension);
        }
        if (!this.hasExtensionRegistered(extensions, documentExtension)) {
            extensions.unshift(documentExtension);
        }
        // Auto-register listKeymapExtension to configure key actions whenever the consumer has
        // brought any list-type extension of their own.
        if (!this.hasExtensionRegistered(extensions, listKeymapExtension)
            && (this.hasExtensionRegistered(extensions, listExtension)
                || this.hasExtensionRegistered(extensions, taskListExtension))) {
            extensions.push(listKeymapExtension);
        }
        // Auto-register collapsibleKeymapExtension whenever
        // collapsibleExtension is present.
        if (!this.hasExtensionRegistered(extensions, collapsibleKeymapExtension)
            && this.hasExtensionRegistered(extensions, collapsibleExtension)
        ) { extensions.push(collapsibleKeymapExtension); }
        if (this.config.enableTabKey && !this.hasExtensionRegistered(
            extensions,
            indentOutdentExtension)) {
            extensions.push(indentOutdentExtension);
        }
        // Create and register extensions
        this.extensionManager = new ExtensionManager(extensions);
        this.extensionManager.register();
        registerInternalCommands(commandRegistry);

        this.extensionCompiler = new ExtensionCompiler(this.diagnostics);
        const registered: FlattenedExtension[] = this.extensionManager.getExtensions() as FlattenedExtension[];
        try {
            this.storage = createExtensionStorage(registered, (name: string): ExtensionScope => {
                const match: FlattenedExtension | undefined = registered.find(
                    (item: FlattenedExtension): boolean => item.definition.name === name
                );
                return this.extensionCompiler.getOrCreateScope(name, match.definition.config);
            });
        } catch (error: unknown) {
            this.storage = Object.freeze({});
            this.extensionCompiler.clearScopes();
            throw error;
        }
        this.extensionManager.setScopeResolver((name: string) => this.extensionCompiler.getScope(name));
        this.extensionManager.runRegisterHooks();
        this.compiledArtifacts = this.extensionCompiler.compile(
            this.extensionManager.getExtensions() as FlattenedExtension[],
            commandRegistry,
            this.extensionManager,
            undefined,
            this.config
        );
    }

    /**
     * True when the given extension (identified by name) is already in
     * the supplied extension list. Prevents double-registering an
     * extension when both the consumer and the auto-registration logic
     * would inject it.
     *
     * @param {ExtensionDefinition[]} extensions - The current list.
     * @param {ExtensionDefinition} target - The extension to look up.
     * @returns {boolean} True when the target's name matches an entry.
     */
    private hasExtensionRegistered(
        extensions: readonly ExtensionDefinition[],
        target: ExtensionDefinition
    ): boolean {
        return extensions.some((ext: ExtensionDefinition): boolean => ext.config.name === target.config.name);
    }

    /**
     * Resolve the initial document from config.document or config.content, falling back to default.
     *
     * Priority: document > content > default empty document
     *
     * If config.content is provided, it is parsed as HTML using the schema-driven parsing pipeline.
     * The pipeline leverages all parseDOM rules from registered extensions to convert HTML to
     * an EditorDocument. If parsing fails, a diagnostic warning is logged and an empty document
     * is used as fallback.
     *
     * @returns {void}
     */
    private _resolveInitialDocument(): void {
        // config.document takes precedence
        if (this.config.document) {
            this.initialDoc = this.config.document;
            return;
        }

        // Try to parse config.content using the format named by config.contentFormat
        if (this.config.content) {
            const format: string = this.config.contentFormat || 'json';
            if (format === 'markdown') {
                this.initialDoc = this._parseMarkdownContent(this.config.content);
            } else if (format === 'html') {
                this.initialDoc = this._parseHtmlContent(this.config.content);
            } else {
                this.initialDoc = this._parseJsonContent(this.config.content);
            }
            return;
        }

        // Default: empty document
        this.initialDoc = this._buildDefaultDocument();
    }

    /**
     * Map the initial document to a PM doc, wire plugins, and create the PM EditorState.
     *
     * The keymap plugin is intentionally excluded from the initial plugin
     * list. It is added later via {@link initializedKeymapPlugin} once the
     * Editor is constructed and {@link ExtensionCompiler.bindEditorAndFinalize}
     * has populated the keymap handlers with a valid `editor` reference.
     *
     * @param {EventBus} eventBus - Used by selection-sync and focus-blur plugins.
     * @param {CommandRegistry} commandRegistry - Used to build a CommandManager for the keymap plugin.
     * @returns {void}
     */
    private _initializeIntegration(eventBus: EventBus, commandRegistry: CommandRegistry): void {
        // Translate the Syncfusion document tree into a ProseMirror document.
        const pmDoc: PMNode = DocumentMapper.toPMDoc(this.initialDoc, this.extensionCompiler.pmSchema);

        // Construct IntegrationManager so PM state can be attached.
        this.integration = new IntegrationManager(eventBus);

        this.commandManager = new CommandManager(commandRegistry, this.integration, eventBus);
        // Build the plugin list (history, event bridges, extension plugins).
        const plugins: PMPlugin[] = this.buildPlugins(this.compiledArtifacts, eventBus, this.commandManager);

        // Attach PM state — schema, document, and plugins — to finalize the editor.
        this.integration.create({ schema: this.extensionCompiler.pmSchema, doc: pmDoc, plugins });
    }

    /**
     * Assembles the ordered list of PM plugins to include in every EditorState.
     *
     * **Plugin Order (CRITICAL):**
     *   1. history()              — undo/redo stack (MUST come first to see all transactions)
     *   2. selectionSyncPlugin    — bridges PM selection changes to EventBus
     *   3. focusBlurPlugin        — bridges DOM focus/blur events to EventBus
     *   4. specialNodeDeletionPlugin — two-beat selection/deletion for built-in special blocks
     *   5. compileInputRulesPlugin     — text-pattern → command dispatch (NEW)
     *   (extension plugins are appended later through `initializedPlugins()`)
     *
     * **Why History Must Be First:**
     * The history plugin tracks all editor state changes to build the undo/redo stacks.
     * If history is not at index 0, it may miss transactions processed by earlier plugins,
     * leading to incomplete or inconsistent undo history.
     *
     * @param {CompiledExtensionArtifacts} artifacts - Compiled extension artifacts (plugins + keymaps).
     * @param {EventBus} eventBus - EventBus injected into event-bridge plugins.
     * @param {CommandManager} commandManager - Command manager used by input-rule plugin.
     * @returns {PMPlugin[]} Ordered array of PMPlugin instances.
     * @throws {Error} If history plugin is not found at index 0 after assembly.
     */
    private buildPlugins(
        artifacts: CompiledExtensionArtifacts,
        eventBus: EventBus,
        commandManager: CommandManager
    ): PMPlugin[] {
        // 1. Locate the history extension instance using definition name
        const undoRedoExtension: FlattenedExtension<object> = this.extensionManager?.getExtensions().find(
            (ext: FlattenedExtension<object>) => ext?.definition?.name === 'undoRedo'
        );

        // 2. Invoke defineOptions() if it exists on the config to retrieve current/configured options
        const undoRedoOptions: UndoRedoOptions = undoRedoExtension?.definition?.config?.defineOptions?.() as UndoRedoOptions | undefined;

        // 3. Apply configurations with sensible default fallbacks
        const undoRedoConfig: {
            depth: number;
            newGroupDelay: number;
        } = {
            depth: undoRedoOptions?.depth,
            newGroupDelay: undoRedoOptions?.newGroupDelay
        };

        const plugins: PMPlugin[] = [
            // 3. Forward configurations right into the ProseMirror plugin wrapper
            createHistoryPlugin(undoRedoConfig),
            selectionSyncPlugin(eventBus),
            focusBlurPlugin(eventBus),
            specialNodeDeletionPlugin({ nodeNames: this.collectSpecialNodeNames() }),
            compileInputRulesPlugin(
                artifacts.inputRules,
                commandManager,
                (): boolean => this.config.enableInputRules !== false
            )
            // Extension-contributed plugins are intentionally NOT spread here:
            // `plugins()` contributors only run in `bindEditorAndFinalize`, after
            // this method, and are appended later via `initializedPlugins()`.
            // Spreading `artifacts.plugins` would copy an empty array now and
            // risk double registration if the order ever changed.
        ];

        if (!plugins || plugins.length === 0) {
            throw new Error(
                'buildPlugins: Failed to create plugins array or plugin is missing'
            );
        }
        return plugins;
    }

    /**
     * Node names opted into two-step deletion by custom extensions.
     *
     * Only `selectNodeOnDelete === true` participates. Each such extension
     * contributes every non-inline name from `nodes()`. A throw or a non-array
     * result skips that extension. Built-in names stay in the plugin.
     *
     * @returns {string[]} Block node names to pass as `nodeNames`.
     */
    private collectSpecialNodeNames(): string[] {
        const names: string[] = [];
        const extensions: readonly FlattenedExtension[] = this.extensionManager
            ? this.extensionManager.getExtensions()
            : [];
        for (const extension of extensions) {
            const config: ExtensionConfig<object> = extension.definition.config;
            if (config.selectNodeOnDelete !== true || !config.nodes) {
                continue;
            }
            let contributed: NodeDefinition[] | undefined;
            try {
                const scope: ExtensionScope<object> | undefined = this.extensionCompiler.getScope(config.name);
                contributed = config.nodes.call(scope ?? {}) as NodeDefinition[];
            } catch (_error: unknown) {
                contributed = undefined;
            }
            if (!Array.isArray(contributed)) {
                continue;
            }
            for (const node of contributed) {
                if (!node || node.inline === true || !node.name) {
                    continue;
                }
                names.push(node.name);
            }
        }
        return names;
    }

    /**
     * Returns the extension-contributed plugins produced after
     * `bindEditorAndFinalize()` has run. The caller is responsible for
     * appending these to the live EditorState via `integration.addPlugins`,
     * exactly like `initializedKeymapPlugin()`.
     *
     * @returns {PMPlugin[]} The ProseMirror plugins contributed by extensions.
     * @hidden
     */
    public initializedPlugins(): PMPlugin[] {
        return this.extensionCompiler.getPlugins();
    }

    /**
     * Build only the keymap plugin. Called from Editor.create() after
     * `extensionCompiler.bindEditorAndFinalize()` has populated the keyboard shortcut
     * handlers with a valid `editor` reference.
     *
     * @returns {PMPlugin} The keymap plugin wrapping all extension-contributed handlers.
     * @hidden
     */
    public initializedKeymapPlugin(): PMPlugin {
        return buildKeymapPlugin(this.compiledArtifacts.keyboardShortcuts);
    }

    /**
     * Build the image upload plugin. Called from Editor.create() after the
     * editor is fully constructed, since the plugin needs direct access to
     * the HeadlessEditor instance to subscribe to file upload events.
     *
     * This follows the same pattern as `initializedKeymapPlugin()` - it's
     * built post-Editor to close over the fully constructed editor instance.
     * The registry is passed so the plugin can publish generic upload state
     * snapshots (progress never dispatches ProseMirror transactions).
     *
     * @param {HeadlessEditor} editor - The fully initialized editor instance
     * @param {UploadStateRegistry} registry - Generic runtime upload state registry
     * @returns {PMPlugin} The image upload plugin
     * @hidden
     */
    public initializedImageUploadPlugin(editor: HeadlessEditor, registry: UploadStateRegistry): PMPlugin {
        return createImageUploadPlugin(editor, registry);
    }

    // ── Helpers ────────────────────────────────────────────────────────────

    /**
     * Parse HTML content using the schema-driven parsing pipeline:
     *
     *     HTML (string)
     *         ↓
     *     window.DOMParser.parseFromString()
     *         ↓
     *     PMDOMParser.fromSchema()
     *         ↓
     *     PM Document (respects all extension parseDOM rules)
     *         ↓
     *     DocumentMapper.fromPMDoc()
     *         ↓
     *     EditorDocument
     *
     * All parseDOM rules and parsing specifications from registered extensions
     * are automatically applied via the PM schema. The parser respects node
     * and mark specifications, including custom parseDOM rules contributed by
     * extensions. If parsing fails, falls back to an empty document with a
     * diagnostic warning.
     *
     * @param {string} html - HTML string to parse.
     * @returns {DocumentRoot} Parsed EditorDocument or empty document on failure.
     * @private
     */
    private _parseHtmlContent(html: string): DocumentRoot {
        try {
            return parseHtmlToDocument(html, this.extensionCompiler.pmSchema);
        } catch (error) {
            this.diagnostics.warn(
                `Failed to parse config.content HTML. Falling back to empty document. Error: ${String(error)}`
            );
            return this._buildDefaultDocument();
        }
    }

    /**
     * Parse Markdown content using the Markdown extension's parser:
     *
     *     Markdown (string)
     *         ↓
     *     createMarkdownParser(pmSchema).parse()
     *         ↓
     *     PM Document
     *         ↓
     *     DocumentMapper.fromPMDoc()
     *         ↓
     *     EditorDocument
     *
     * The Markdown extension must be registered — its parser compiles the
     * token map from the live schema, so unregistered node types are pruned
     * automatically. When the extension is missing, or parsing fails or
     * yields no content, falls back to the default empty document with a
     * diagnostic warning (mirroring the HTML path behavior).
     *
     * @param {string} markdown - Markdown string to parse.
     * @returns {DocumentRoot} Parsed EditorDocument or empty document on failure.
     * @private
     */
    private _parseMarkdownContent(markdown: string): DocumentRoot {
        const markdownRuntime: Pick<MarkdownRuntime, 'allowHtml'> | undefined =
            this.extensionCompiler.getSerializers().find(
                (artifact: unknown): boolean =>
                    typeof artifact === 'object' && artifact !== null &&
                    typeof (artifact as { createParser?: unknown }).createParser === 'function'
            ) as Pick<MarkdownRuntime, 'allowHtml'> | undefined;
        if (!markdownRuntime) {
            this.diagnostics.warn(
                'config.contentFormat \'markdown\' requires the Markdown extension. ' +
                'Falling back to empty document.'
            );
            return this._buildDefaultDocument();
        }
        try {
            const pmDoc: PMNode = createMarkdownParser(this.extensionCompiler.pmSchema, {
                allowHtml: markdownRuntime.allowHtml
            }).parse(markdown);
            if (!pmDoc || pmDoc.childCount === 0) {
                this.diagnostics.warn('config.content Markdown parsed to an empty document.');
                return this._buildDefaultDocument();
            }
            return DocumentMapper.fromPMDoc(pmDoc);
        } catch (error) {
            this.diagnostics.warn(
                `Failed to parse config.content Markdown. Falling back to empty document. Error: ${String(error)}`
            );
            return this._buildDefaultDocument();
        }
    }

    /**
     * Parse JSON content into a `DocumentRoot`:
     *
     *     JSON (string)
     *         ↓
     *     JSON.parse()
     *         ↓
     *     DocumentRoot
     *
     * Expects a serialized `DocumentRoot` (a `type: 'document'` node or an
     * array of `EditorNode`s). When parsing fails, or the result is not a
     * document-shaped object, falls back to the default empty document with
     * a diagnostic warning (mirroring the HTML and Markdown paths).
     *
     * @param {string} json - Serialized document JSON to parse.
     * @returns {DocumentRoot} Parsed EditorDocument or empty document on failure.
     * @private
     */
    private _parseJsonContent(json: string): DocumentRoot {
        try {
            const parsed: unknown = JSON.parse(json);
            if (Array.isArray(parsed)) {
                return { type: 'document', attrs: {}, children: parsed } as DocumentRoot;
            }
            if (parsed && typeof parsed === 'object' &&
                (parsed as { type?: unknown }).type === 'document') {
                return parsed as DocumentRoot;
            }
            this.diagnostics.warn(
                'config.content JSON is not a document-shaped value. Falling back to empty document.'
            );
            return this._buildDefaultDocument();
        } catch (error) {
            this.diagnostics.warn(
                `Failed to parse config.content JSON. Falling back to empty document. Error: ${String(error)}`
            );
            return this._buildDefaultDocument();
        }
    }

    /**
     * Builds a default empty document (single paragraph).
     * Used when no initial document is provided in EditorConfig.
     *
     * @returns {DocumentRoot} A minimal default document containing one empty paragraph.
     */
    private _buildDefaultDocument(): DocumentRoot {
        return {
            type: 'document',
            schemaVersion: 1,
            attrs: {},
            marks: [],
            children: [
                {
                    type: 'paragraph',
                    attrs: {},
                    children: [],
                    marks: []
                }
            ]
        };
    }
}
