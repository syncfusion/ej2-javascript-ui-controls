/**
 * Extension compiler — INTERNAL ONLY, PM-encapsulated.
 *
 * Compiles extension capabilities into ProseMirror artifacts:
 * - Schema (nodes, marks, global attributes)
 * - Plugins (with state and decorations)
 * - Keymaps (keyboard shortcuts)
 * - Input rules (text patterns)
 * - Paste rules (clipboard handling)
 * - Commands (registered into CommandRegistry)
 * - Serializers (HTML ↔ Document conversion)
 *
 * NOT compiled in v1: NodeViews, transaction hooks.
 *
 * Usage: Internal only. Not exported from src/index.ts.
 * Called by ExtensionManager during initialization phase.
 */

import { ExtensionConfig, FlattenedExtension, GlobalAttributeDefinition, GlobalAttributeSpec, InputRuleDefinition } from './types';
import { CommandRegistry } from '../commands/registry';
import { Command } from '../commands/types';
import { DiagnosticsService } from '../diagnostics';
import { ExtensionManager } from './extension-manager';
import { PMPlugin, PMNode, PMMark, NodeSpec, MarkSpec, AttributeSpec, DOMOutputSpec, PMSchema} from '../../pm/pm-guard';
import { DOMOutputDescriptor, ExtensionDOMSpecs, ExtensionScope, MarkDOMDescriptor, NodeDOMDescriptor, InternalNodeDOMDescriptor, NodeViewConstructor, KeyboardShortcutHandler } from './types';
import { NodeDOMSpec, MarkDOMSpec, DOMSpecRegistry, DefaultDOMSpecRegistry } from '../../pm/dom/dom-spec-registry';
import { AttributeDefinition, MarkDefinition, NodeDefinition, SchemaDefinition } from '../schema/types';
import { PMSchemaAdapter } from '../../pm/adapters';
import { HeadlessEditor } from '../../headless-editor';
import { EditorConfig } from '../model';
import { mergeCssText, mergeDomAttributes } from '../utils/css-declarations';
import { wrapNodeViewConstructor } from './global-attribute-node-view';

/**
 * DOM spec maps collected from extensions that declare the `'DOMSpecs'`
 * capability.  Returned by ExtensionCompiler.collectDOMSpecs() and merged
 * into the DefaultDOMSpecRegistry by EditorBuilder.
 *
 * @hidden
 */
export interface CollectedDOMSpecs {
    readonly nodeDOMMap: ReadonlyMap<string, NodeDOMSpec>;
    readonly markDOMMap: ReadonlyMap<string, MarkDOMSpec>;
}

/**
 * Result of extension compilation
 *
 * @hidden
 */
export interface CompiledExtensionArtifacts {
    nodeSpecs: Record<string, NodeSpec>;
    markSpecs: Record<string, MarkSpec>;
    plugins: PMPlugin[];
    keyboardShortcuts: Record<string, KeyboardShortcutHandler[]>;
    inputRules: InputRuleDefinition[];
    pasteRules: unknown[];
    serializers: unknown[];
    nodeViews: Record<string, NodeViewConstructor>;
}

/**
 * Compilation context passed to capability contributors
 *
 * @hidden
 */
export interface ExtensionCompilationContext {
    extensionName: string;
    /** Partial schema available at compile time */
    schema?: Record<string, unknown>;
    /** For command compilation */
    commands?: CommandRegistry;
}

/**
 * Contributor function signature used by capability pipelines.
 */
type Contributor<TPayload> = (
    this: ExtensionScope<object>,
    ctx: Record<string, unknown>
) => readonly TPayload[];

/**
 * Extension compiler — collects and compiles capabilities from all extensions
 *
 * @hidden
 */
export class ExtensionCompiler {
    private readonly diagnostics: DiagnosticsService;
    /**
     * Shared per-instance scopes. Storage and the editor reference live here
     * so every contributor and hook sees the same object.
     */
    private readonly scopes: Map<string, ExtensionScope> = new Map<string, ExtensionScope>();
    private nodeSpecs: Record<string, NodeSpec> = {};
    private markSpecs: Record<string, MarkSpec> = {};
    private plugins: PMPlugin[] = [];
    private keyboardShortcuts: Record<string, KeyboardShortcutHandler[]> = {};
    private inputRules: InputRuleDefinition[] = [];
    private pasteRules: unknown[] = [];
    private serializers: unknown[] = [];
    private nodeViews: Record<string, NodeViewConstructor> = {};
    private globalAttributes: GlobalAttributeDefinition[] = [];
    private domRegistry: DOMSpecRegistry;
    private editorConfig?: EditorConfig;
    /**
     * Keymap contributors that are deferred until the Editor instance exists.
     * Each entry holds the scope (already populated with `name` and `options`)
     * and the contributor function. The editor reference is injected into the
     * scope by `bindEditorAndFinalize()` before the contributor is invoked.
     */
    private keymapContributors: Array<{
        name: string;
        scope: ExtensionScope<object>;
        contributor: ExtensionConfig<object>['keyboardShortcuts'];
    }> = [];
    /**
     * Plugin contributors that are deferred until the Editor instance exists.
     * Each entry holds the scope and the contributor function. The editor
     * reference is injected into the scope by `bindEditorAndFinalize()` before
     * the contributor is invoked, so `plugins()` can read `this.editor`.
     */
    private pluginContributors: Array<{
        name: string;
        scope: ExtensionScope<object>;
        contributor: ExtensionConfig<object>['plugins'];
    }> = [];
    /** Stored for deferred nodeViews compilation in bindEditorAndFinalize(). */
    private extensions: FlattenedExtension[] = [];
    /** @hidden */
    public schemaDefinition: SchemaDefinition;
    /** @hidden */
    public pmSchema: PMSchema;

    /**
     * Creates a new ExtensionCompiler instance.
     *
     * @param {DiagnosticsService} [diagnosticsService] - Optional diagnostics service for error reporting.
     */
    constructor(diagnosticsService: DiagnosticsService) {
        this.diagnostics = diagnosticsService;
    }
    private editor?: HeadlessEditor;

    /**
     * Compile all extensions into artifacts.
     * Processes capabilities in order: schema → plugins → keymaps → rules → serializers.
     *
     * @param {FlattenedExtension[]} extensions - Extensions to compile in registration order.
     * @param {CommandRegistry} commandRegistry - Optional registry to receive compiled commands.
     * @param {ExtensionManager} extensionManager - Optional manager to check extension registration status.
     * @param {HeadlessEditor} editor - The editor instance
     * @param {EditorConfig} [editorConfig] - Optional editor configuration.
     *
     * @returns {CompiledExtensionArtifacts} Aggregated artifacts produced from all extensions.
     * @hidden
     */
    public compile(
        extensions: FlattenedExtension[],
        commandRegistry?: CommandRegistry,
        extensionManager?: ExtensionManager,
        editor?: HeadlessEditor,
        editorConfig?: EditorConfig
    ): CompiledExtensionArtifacts {
        this.editor = editor;
        this.extensions = extensions;
        this.editorConfig = editorConfig;
        try {
            // Global attributes must be known before DOM specs are built,
            // because their render and parse rules wrap the node DOM specs.
            this.compileGlobalAttributes(extensions);
            // bui collect DomSpecs
            this.compileDomSpecs(extensions);
            // Phase 1: Collect schema artifacts (nodes, marks, global attributes)
            this.compileSchema(extensions);

            // Phase 2: Collect plugins
            this.compilePlugins(extensions);

            // Phase 3: Collect keyboard shortcuts
            this.compileKeyboardShortcuts(extensions);

            // Phase 4: Collect input rules
            this.compileInputRules(extensions);

            // Phase 5: Collect paste rules
            this.compilePasteRules(extensions);

            // Phase 6: Collect commands (into CommandRegistry)
            if (commandRegistry) {
                this.compileCommands(extensions, commandRegistry, extensionManager);
            }

            // Phase 7: Collect serializers
            this.compileSerializers(extensions);

            return {
                nodeSpecs: this.nodeSpecs,
                markSpecs: this.markSpecs,
                plugins: this.plugins,
                keyboardShortcuts: this.keyboardShortcuts,
                inputRules: this.inputRules,
                pasteRules: this.pasteRules,
                serializers: this.serializers,
                nodeViews: this.nodeViews
            };
        } catch (error) {
            this.diagnostics.error(
                `Extension compilation failed: ${this.getErrorMessage(error)}`
            );
            throw error;
        }
    }

    /**
     * Build the DOM spec registry.
     *
     * Starts from the built-in default maps and merges any `DOMSpecs`
     * contributions from registered extensions. The resulting registry is
     * immutable — no further mutations are possible after this point.
     *
     * Must run after _initializeExtensions() so that extension managers are
     * available, and before compilePMSchema() which consumes the registry.
     *
     * @param {FlattenedExtension[]} extensions - Extensions to scan for schema contributors.
     * @returns {void}
     */
    private compileDomSpecs(extensions: FlattenedExtension[]): void {
        // Start from mutable copies of the built-in defaults
        const nodeDOMMap: Map<string, NodeDOMSpec> = new Map<string, NodeDOMSpec>();
        const markDOMMap: Map<string, MarkDOMSpec> = new Map<string, MarkDOMSpec>();

        // Merge extension DOM spec contributions (if any)
        if (extensions) {
            if (extensions.length > 0) {
                const { nodeDOMMap: extNodes, markDOMMap: extMarks } =
                    this.collectDOMSpecs([...extensions]);

                // Extension specs override defaults for the same name
                extNodes.forEach((spec: NodeDOMSpec, name: string) => { nodeDOMMap.set(name, spec); });
                extMarks.forEach((spec: MarkDOMSpec, name: string) => { markDOMMap.set(name, spec); });
            }
        }

        // Global attributes render and parse through the contributing
        // extension, so the owning extension's DOM spec is not edited.
        if (this.globalAttributes.length > 0) {
            nodeDOMMap.forEach((spec: NodeDOMSpec, name: string) => {
                nodeDOMMap.set(name, this.wrapNodeDOMSpec(spec, name));
            });
            markDOMMap.forEach((spec: MarkDOMSpec, name: string) => {
                markDOMMap.set(name, this.wrapMarkDOMSpec(spec, name));
            });
        }

        this.domRegistry = DefaultDOMSpecRegistry.create(nodeDOMMap, markDOMMap);
    }

    /**
     * Compile the Syncfusion schema definition to a PM Schema.
     *
     * Nodes are collected from all extensions and then **stable-sorted by
     * extension priority (descending)** before the PM Schema is built.
     *
     * This guarantees that ProseMirror's `fillBefore` algorithm always
     * encounters non-recursive `block` nodes (e.g. `paragraph`) before
     * recursive containers (e.g. `table`, `blockquote`) in the schema node
     * map, regardless of extension registration order.
     *
     * `document` and `text` nodes are pinned unconditionally to positions 0
     * and 1 — they are PM framework requirements and must never be sorted.
     *
     * @param {FlattenedExtension[]} extensions - Extensions to scan for schema contributors.
     * @returns {void}
     */
    private compileSchema(extensions: FlattenedExtension[]): void {
        /** Tagged schema definition carrying its source extension's priority. */
        interface PrioritisedDefinition<T> {
            def: T;
            priority: number;
            /** Original collection index — preserves stable order within a priority tier. */
            index: number;
        }
        const prioritisedNodes: PrioritisedDefinition<NodeDefinition>[] = [];
        const prioritisedMarks: PrioritisedDefinition<MarkDefinition>[] = [];
        for (const ext of extensions) {
            const config: ExtensionConfig<object> = ext.definition.config;
            const priority: number = config.priority ?? 0;
            const scope: ExtensionScope<object> = {
                name: config.name,
                options: config.defineOptions?.() ?? {}
            };
            if (typeof config.nodes === 'function') {
                const contributed: NodeDefinition[] = config.nodes.call(scope);
                for (const def of contributed) {
                    prioritisedNodes.push({
                        def: this.applyGlobalAttributes(def),
                        priority,
                        index: prioritisedNodes.length
                    });
                }
            }
            if (typeof config.marks === 'function') {
                const contributed: MarkDefinition[] = config.marks.call(scope);

                for (const def of contributed) {
                    prioritisedMarks.push({
                        def: this.applyGlobalMarkAttributes(def),
                        priority,
                        index: prioritisedMarks.length
                    });
                }
            }
        }
        const sortByPriority: <T>(a: PrioritisedDefinition<T>, b: PrioritisedDefinition<T>) => number =
            <T>(a: PrioritisedDefinition<T>, b: PrioritisedDefinition<T>): number => {
                const diff: number = b.priority - a.priority;
                return diff !== 0 ? diff : a.index - b.index;
            };
        // Pin document and text to the front as required by ProseMirror.
        const pinnedNames: ReadonlySet<string> = new Set(['document', 'text']);
        const pinned: PrioritisedDefinition<NodeDefinition>[] =
            prioritisedNodes.filter(
                (item: PrioritisedDefinition<NodeDefinition>) => pinnedNames.has(item.def.name)
            );
        const sortable: PrioritisedDefinition<NodeDefinition>[] =
            prioritisedNodes.filter(
                (item: PrioritisedDefinition<NodeDefinition>) => !pinnedNames.has(item.def.name)
            );
        sortable.sort(sortByPriority);
        const nodes: NodeDefinition[] = [
            ...pinned.map((item: PrioritisedDefinition<NodeDefinition>) => item.def),
            ...sortable.map((item: PrioritisedDefinition<NodeDefinition>) => item.def)
        ];
        // Higher-priority marks receive an earlier ProseMirror mark rank.
        prioritisedMarks.sort(sortByPriority);
        const marks: MarkDefinition[] = prioritisedMarks.map(
            (item: PrioritisedDefinition<MarkDefinition>) => item.def
        );
        this.schemaDefinition = { nodes, marks };
        const adapter: PMSchemaAdapter = new PMSchemaAdapter(
            this.domRegistry,
            this.diagnostics
        );
        this.pmSchema = adapter.compile(this.schemaDefinition);
    }

    /**
     * Collects `plugins` contributions from all extensions into a deferred list.
     * Each entry holds the scope and the contributor function. The editor
     * reference is injected into the scope by `bindEditorAndFinalize()` before
     * the contributor is invoked, so `plugins()` can read `this.editor`.
     *
     * @param {FlattenedExtension[]} extensions - Extensions to scan.
     * @returns {void}
     */
    private compilePlugins(extensions: FlattenedExtension[]): void {
        for (const ext of extensions) {
            const name: string = ext.definition.config.name;
            const config: ExtensionConfig<object> = ext.definition.config;
            const scope: ExtensionScope<object> = this.getOrCreateScope(name, config);
            if (config.plugins) {
                this.pluginContributors.push({
                    name,
                    scope,
                    contributor: config.plugins
                });
            }
        }
    }

    /**
     * Compile keyboard shortcuts
     *
     * @param {FlattenedExtension[]} extensions - Extensions to scan for keyboard shortcut contributors.
     * @returns {void}
     */
    private compileKeyboardShortcuts(extensions: FlattenedExtension[]): void {
        for (const ext of extensions) {
            const name: string = ext.definition.config.name;
            const config: ExtensionConfig<object> = ext.definition.config;
            const scope: ExtensionScope<object> = {
                name,
                options: config.defineOptions?.() ?? {},
                editorConfig: this.editorConfig
            };
            if (config.keyboardShortcuts) {
                this.keymapContributors.push({
                    name,
                    scope,
                    contributor: config.keyboardShortcuts
                });
            }
        }
    }

    /**
     * Bind the Editor instance to all stored scopes and execute the deferred
     * keymap contributors. Called by Editor.create() after the Editor
     * constructor completes.
     *
     * @param {HeadlessEditor} editor - The fully initialized Editor instance.
     * @returns {void}
     * @hidden
     */
    public bindEditorAndFinalize(editor: HeadlessEditor): void {
        this.editor = editor;
        this.scopes.forEach((scope: ExtensionScope): void => {
            scope.editor = editor;
        });
        // Priority lookup keyed by extension name. Higher priority → earlier
        // in the per-key chain. Stable for equal priorities (registration
        // order preserved). Reused by both the contributor sort and the
        // per-handler chain order.
        const priorityByName: Map<string, number> = new Map();
        for (const ext of this.extensions) {
            const extName: string = ext.definition.config.name;
            priorityByName.set(extName, ext.definition.config.priority ?? 50);
        }

        // Sort contributors by priority descending (stable). Higher priority
        // contributes first → its handlers are pushed first → its handler
        // runs first inside each chain.
        const sortedContributors: typeof this.keymapContributors = [...this.keymapContributors].sort(
            (a: typeof this.keymapContributors[number], b: typeof this.keymapContributors[number]) =>
                (priorityByName.get(b.name) ?? 50) - (priorityByName.get(a.name) ?? 50)
        );

        for (const key of sortedContributors) {
            try {
                (key.scope as { editor?: HeadlessEditor }).editor = editor;

                const ctx: ExtensionCompilationContext = {
                    extensionName: key.name
                };
                const keyboardShortcutContributor: Contributor<Record<string, () => boolean>> =
                    key.contributor as unknown as Contributor<Record<string, () => boolean>>;
                const keyboardShortcuts: Record<string, () => boolean> =
                    keyboardShortcutContributor.call(key.scope, ctx) as unknown as Record<string, () => boolean>;

                if (keyboardShortcuts && typeof keyboardShortcuts === 'object') {
                    // Promote each value to a one-element chain. Two
                    // extensions contributing the same key now stack into
                    // a chain (priority-sorted) instead of overwriting.
                    for (const keyName in keyboardShortcuts) {
                        if (!Object.prototype.hasOwnProperty.call(keyboardShortcuts, keyName)) {
                            continue;
                        }
                        // keyboardShortcuts is a plain record keyed by shortcut names; dynamic access is safe here.
                        // eslint-disable-next-line security/detect-object-injection
                        const handler: KeyboardShortcutHandler = (keyboardShortcuts as Record<string, KeyboardShortcutHandler>)[keyName];
                        // eslint-disable-next-line security/detect-object-injection
                        if (!this.keyboardShortcuts[keyName]) {
                            // eslint-disable-next-line security/detect-object-injection
                            this.keyboardShortcuts[keyName] = [];
                        }
                        // eslint-disable-next-line security/detect-object-injection
                        this.keyboardShortcuts[keyName].push(handler);
                    }
                }
            } catch (error) {
                this.diagnostics.error(
                    `Keyboard shortcut compilation failed for extension "${key.name}": ${this.getErrorMessage(error)}`
                );
            }
        }
        this.keymapContributors = [];

        // Invoke deferred plugin contributors now that `this.editor` is set
        // on every scope. The `editor.builder.initializedPlugins()` consumer
        // (called from Editor.create() after this method) reads the result
        // and registers the plugins with the live EditorState via
        // `integration.addPlugins`, so the same keymap-style two-phase
        // pattern applies.
        this.executeDeferredPluginContributors(editor);

        // NodeViews are compiled here (deferred) so the editor reference is
        // available inside each constructor via the scope.
        this.compileNodeViews(this.extensions, editor);
    }

    /**
     * Returns the compiled NodeView constructors.
     * Only populated after `bindEditorAndFinalize()` has run.
     *
     * @returns {Record<string, NodeViewConstructor>} PM-free NodeView constructor map.
     * @hidden
     */
    public getNodeViews(): Record<string, NodeViewConstructor> {
        return { ...this.nodeViews };
    }

    /**
     * Invokes every deferred plugin contributor now that `editor` is bound on
     * each scope. Plugin contributors are deferred (same pattern as keymap
     * contributors) so `this.editor` is available inside the `plugins()`
     * function — required by the `shared scope and lifecycle wiring`
     * framework-prerequisite spec.
     *
     * Errors are reported through diagnostics but never thrown so a single
     * failing extension does not abort the rest of the build.
     *
     * @param {HeadlessEditor} editor - The fully initialized Editor instance.
     * @returns {void}
     */
    private executeDeferredPluginContributors(editor: HeadlessEditor): void {
        const priorityByName: Map<string, number> = new Map();
        for (const ext of this.extensions) {
            priorityByName.set(ext.definition.config.name, ext.definition.config.priority ?? 50);
        }
        // Stable, priority-descending sort. Higher priority plugins are pushed
        // first, so PM sees them earlier in the plugin list.
        const sortedContributors: typeof this.pluginContributors = [...this.pluginContributors].sort(
            (a: typeof this.pluginContributors[number], b: typeof this.pluginContributors[number]) =>
                (priorityByName.get(b.name) ?? 50) - (priorityByName.get(a.name) ?? 50)
        );
        for (const entry of sortedContributors) {
            try {
                (entry.scope as { editor?: HeadlessEditor }).editor = editor;
                const ctx: ExtensionCompilationContext = { extensionName: entry.name };
                const pluginContributor: Contributor<PMPlugin> =
                    entry.contributor as unknown as Contributor<PMPlugin>;
                const plugins: readonly PMPlugin[] = pluginContributor.call(entry.scope, ctx) as readonly PMPlugin[];
                if (Array.isArray(plugins)) {
                    this.plugins.push(...plugins);
                }
            } catch (error) {
                this.diagnostics.error(
                    `Plugin compilation failed for extension "${entry.name}": ${this.getErrorMessage(error)}`
                );
            }
        }
        this.pluginContributors = [];
    }

    /**
     * Returns the collected serializer runtime artifacts.
     *
     * Each entry is an opaque object contributed by an extension's
     * `serializers` contributor. The Headless Editor uses this to
     * locate the Markdown runtime contributed by the Markdown extension.
     *
     * @returns {unknown[]} A copy of the collected serializer artifacts.
     * @hidden
     */
    public getSerializers(): unknown[] {
        return [...this.serializers];
    }

    /**
     * Compile NodeView contributors from extensions.
     * Deferred to `bindEditorAndFinalize()` so the Editor instance is available
     * on the scope — required for command dispatch inside node views.
     *
     * @param {FlattenedExtension[]} extensions - All registered extensions.
     * @param {HeadlessEditor} editor - The fully initialized Editor instance.
     * @returns {void}
     */
    private compileNodeViews(extensions: FlattenedExtension[], editor: HeadlessEditor): void {
        for (const ext of extensions) {
            const name: string = ext.definition.config.name;
            const config: ExtensionConfig<object> = ext.definition.config;
            if (!config.nodeViews) {
                continue;
            }
            try {
                const scope: ExtensionScope<object> = {
                    name,
                    options: config.defineOptions?.() ?? {},
                    editor
                };
                const contributed: Record<string, NodeViewConstructor> = config.nodeViews.call(scope);
                if (contributed && typeof contributed === 'object') {
                    Object.assign(this.nodeViews, contributed);
                }
            } catch (error) {
                this.diagnostics.error(
                    `NodeView compilation failed for extension "${name}": ${this.getErrorMessage(error)}`
                );
            }
        }
        this.wrapNodeViewsWithGlobalAttributes();
    }

    /**
     * Compile input rules
     *
     * @param {FlattenedExtension[]} extensions - Extensions to scan for input-rule contributors.
     * @returns {void}
     */
    private compileInputRules(extensions: FlattenedExtension[]): void {
        for (const ext of extensions) {
            const name: string = ext.definition.config.name;
            const config: ExtensionConfig<object> = ext.definition.config;
            const scope: ExtensionScope<object> = {
                name,
                options: config.defineOptions?.() ?? {}
            };
            if (config.inputRules) {
                try {
                    const ruleContributor: Contributor<InputRuleDefinition> =
                        ext.definition.config.inputRules as unknown as Contributor<InputRuleDefinition>;
                    const ctx: ExtensionCompilationContext = {
                        extensionName: name
                    };
                    const rules: readonly InputRuleDefinition[] = ruleContributor.call(scope, ctx);

                    if (Array.isArray(rules)) {
                        this.inputRules.push(...rules);
                    }
                } catch (error) {
                    this.diagnostics.error(
                        `Input rule compilation failed for extension "${name}": ${this.getErrorMessage(error)}`
                    );
                }
            }
        }
    }

    /**
     * Compile paste rules
     *
     * @param {FlattenedExtension[]} extensions - Extensions to scan for paste-rule contributors.
     * @returns {void}
     */
    private compilePasteRules(extensions: FlattenedExtension[]): void {
        for (const ext of extensions) {
            const name: string = ext.definition.config.name;
            const config: ExtensionConfig<object> = ext.definition.config;
            const scope: ExtensionScope<object> = this.getOrCreateScope(name, config);
            if (config.pasteRules) {
                try {
                    const ruleContributor: Contributor<unknown> = ext.definition.config.pasteRules;
                    const ctx: ExtensionCompilationContext = {
                        extensionName: name
                    };
                    const rules: unknown = ruleContributor.call(scope, ctx);

                    if (Array.isArray(rules)) {
                        this.pasteRules.push(...rules);
                    }
                } catch (error) {
                    this.diagnostics.error(
                        `Paste rule compilation failed for extension "${name}": ${this.getErrorMessage(error)}`
                    );
                }
            }
        }
    }

    /**
     * Compile commands into CommandRegistry
     *
     * @param {FlattenedExtension[]} extensions - Extensions to scan for command contributors.
     * @param {CommandRegistry} commandRegistry - Registry that receives compiled commands.
     * @param {ExtensionManager} [extensionManager] - Manager to check extension registration status.
     * @returns {void}
     */
    /**
     * Collects `globalAttributes` contributions from all extensions into a flat list.
     * Each entry targets one or more node types and declares per-attribute defaults,
     * parse rules, and render rules. The list is later applied to node definitions
     * before the ProseMirror schema is built.
     *
     * @param {FlattenedExtension[]} extensions - Extensions to scan.
     * @returns {void}
     */
    private compileGlobalAttributes(extensions: FlattenedExtension[]): void {
        for (const ext of extensions) {
            const name: string = ext.definition.config.name;
            const config: ExtensionConfig<object> = ext.definition.config;
            const scope: ExtensionScope<object> = this.getOrCreateScope(name, config);
            if (config.globalAttributes) {
                try {
                    const contributor: Contributor<GlobalAttributeDefinition> =
                        config.globalAttributes as unknown as Contributor<GlobalAttributeDefinition>;
                    const ctx: ExtensionCompilationContext = { extensionName: name };
                    const contributed: readonly GlobalAttributeDefinition[] = contributor.call(scope, ctx);
                    if (Array.isArray(contributed)) {
                        this.globalAttributes.push(...contributed);
                    }
                } catch (error) {
                    this.diagnostics.error(
                        `Global attribute compilation failed for extension "${name}": ${this.getErrorMessage(error)}`
                    );
                }
            }
        }
    }

    /**
     * Determines whether a collected global attribute targets the given node type name.
     * A `'*'` target matches every node except the `document` root and `text` node.
     *
     * @param {GlobalAttributeDefinition} entry - Global attribute definition to test.
     * @param {string} name - Node type name being tested.
     * @returns {boolean} True when the attribute applies to the given node type name.
     */
    private targetsNode(entry: GlobalAttributeDefinition, name: string): boolean {
        if (entry.types.indexOf(name) !== -1) {
            return true;
        }
        // '*' targets every node except the root, text and the entry's own exclusions.
        return entry.types.indexOf('*') !== -1 && name !== 'document' && name !== 'text'
            && (entry.exclude ?? []).indexOf(name) === -1;
    }

    /**
     * Determines whether a collected global attribute targets the given mark type name.
     * A `'*'` mark target matches every mark except the entry's `excludeMarks`.
     *
     * @param {GlobalAttributeDefinition} entry - Global attribute definition to test.
     * @param {string} name - Mark type name being tested.
     * @returns {boolean} True when the attribute applies to the given mark type name.
     */
    private targetsMark(entry: GlobalAttributeDefinition, name: string): boolean {
        const marks: readonly string[] = entry.marks ?? [];
        if (marks.indexOf(name) !== -1) {
            return true;
        }
        return marks.indexOf('*') !== -1 && (entry.excludeMarks ?? []).indexOf(name) === -1;
    }

    /**
     * Returns the global attribute entries that target a node or mark type.
     *
     * @param {string} name - Node or mark type name.
     * @param {string} kind - Whether `name` is a `'node'` or a `'mark'`.
     * @returns {GlobalAttributeDefinition[]} The matching entries, in contribution order.
     */
    private entriesFor(name: string, kind: 'node' | 'mark'): GlobalAttributeDefinition[] {
        return this.globalAttributes.filter((entry: GlobalAttributeDefinition): boolean =>
            kind === 'node' ? this.targetsNode(entry, name) : this.targetsMark(entry, name));
    }

    /**
     * Adds the attributes of the given global attribute entries to an attribute list,
     * skipping names the list already declares.
     *
     * @param {AttributeDefinition[] | undefined} attrs - The owner's attribute definitions.
     * @param {GlobalAttributeDefinition[]} entries - Entries that target the owner.
     * @returns {AttributeDefinition[] | null} The merged list, or `null` when nothing was added.
     */
    private mergeAttributeDefinitions(
        attrs: AttributeDefinition[] | undefined,
        entries: GlobalAttributeDefinition[]
    ): AttributeDefinition[] | null {
        const existingNames: Set<string> = new Set<string>(
            (attrs ?? []).map((attr: AttributeDefinition): string => attr.name)
        );
        const merged: AttributeDefinition[] = attrs ? [...attrs] : [];
        let changed: boolean = false;
        for (const entry of entries) {
            for (const attrName of Object.keys(entry.attributes)) {
                if (existingNames.has(attrName)) {
                    continue;
                }
                const spec: GlobalAttributeSpec = entry.attributes[`${attrName}`];
                // The declared type travels with the attribute so that it
                // reaches the ProseMirror NodeSpec and the runtime
                // schema-driven validators. `string` stays the default when
                // the contributing extension does not declare a type.
                const attrType: 'string' | 'number' | 'boolean' | 'enum' | 'number[]' =
                    spec.type ?? 'string';
                const definition: AttributeDefinition = {
                    name: attrName,
                    type: attrType,
                    // An explicit `null` default is kept; only an omitted default falls back.
                    default: spec.default !== undefined ? spec.default : (attrType === 'string' ? '' : null)
                };
                if (attrType === 'enum' && spec.values && spec.values.length > 0) {
                    definition.values = [...spec.values];
                }
                if (spec.omitWhenNull) {
                    definition.omitWhenNull = true;
                }
                if (spec.omitWhenDefault) {
                    definition.omitWhenDefault = true;
                }
                merged.push(definition);
                existingNames.add(attrName);
                changed = true;
            }
        }
        return changed ? merged : null;
    }

    /**
     * Applies every collected global attribute to the given node definition when
     * the definition's type name appears in the attribute's target list. Unknown
     * type names are ignored. The `text` node never receives attributes.
     *
     * @param {NodeDefinition} def - Node definition to potentially extend.
     * @returns {NodeDefinition} The original definition, or a copy with attributes merged in.
     */
    private applyGlobalAttributes(def: NodeDefinition): NodeDefinition {
        if (this.globalAttributes.length === 0 || def.name === 'text') {
            return def;
        }
        const merged: AttributeDefinition[] | null = this.mergeAttributeDefinitions(def.attrs, this.entriesFor(def.name, 'node'));
        return merged ? { ...def, attrs: merged } : def;
    }

    /**
     * Applies every collected global attribute that targets marks to the given
     * mark definition.
     *
     * @param {MarkDefinition} def - Mark definition to potentially extend.
     * @returns {MarkDefinition} The original definition, or a copy with attributes merged in.
     */
    private applyGlobalMarkAttributes(def: MarkDefinition): MarkDefinition {
        if (this.globalAttributes.length === 0) {
            return def;
        }
        const merged: AttributeDefinition[] | null = this.mergeAttributeDefinitions(def.attrs, this.entriesFor(def.name, 'mark'));
        return merged ? { ...def, attrs: merged } : def;
    }

    /**
     * Flattens the attribute specs of the given entries into `[name, spec]` pairs.
     *
     * @param {GlobalAttributeDefinition[]} entries - Entries that target one type.
     * @returns {Array<[string, GlobalAttributeSpec]>} The attribute specs.
     */
    private attributeSpecs(entries: GlobalAttributeDefinition[]): Array<[string, GlobalAttributeSpec]> {
        const specs: Array<[string, GlobalAttributeSpec]> = [];
        entries.forEach((entry: GlobalAttributeDefinition): void => {
            Object.keys(entry.attributes).forEach((attrName: string): void => {
                specs.push([attrName, entry.attributes[`${attrName}`]]);
            });
        });
        return specs;
    }

    /**
     * Renders the DOM attributes contributed for a node's or mark's attribute values.
     *
     * @param {Array<[string, GlobalAttributeSpec]>} specs - Attribute specs targeting the type.
     * @param {Object} attrs - The node or mark attributes.
     * @returns {Record<string, string>} The DOM attributes to add (empty when none).
     */
    private renderGlobalAttributes(
        specs: Array<[string, GlobalAttributeSpec]>,
        attrs: Readonly<Record<string, unknown>>
    ): Record<string, string> {
        const extra: Record<string, string> = {};
        specs.forEach(([attrName, attrSpec]: [string, GlobalAttributeSpec]): void => {
            const rendered: Record<string, string> | null | undefined = attrSpec.renderHTML
                ? attrSpec.renderHTML(attrs[`${attrName}`])
                : undefined;
            if (rendered) {
                Object.keys(rendered).forEach((key: string): void => {
                    extra[`${key}`] = key === 'style' && extra['style']
                        ? mergeCssText(extra['style'], rendered[`${key}`])
                        : rendered[`${key}`];
                });
            }
        });
        return extra;
    }

    /**
     * Merges contributed DOM attributes into a DOM output spec. A `style`
     * attribute is merged with the owner's style; the owner's declarations win.
     *
     * @param {*} output - The owner's DOM output spec.
     * @param {Record<string, string>} extra - Contributed DOM attributes.
     * @returns {DOMOutputSpec} The DOM output spec to render.
     */
    private mergeIntoOutput(output: unknown, extra: Record<string, string>): DOMOutputSpec {
        if (!Array.isArray(output) || Object.keys(extra).length === 0) {
            return output as unknown as DOMOutputSpec;
        }
        // DOMOutputSpec is [tag, attrs?, ...children]. Merge into an existing attrs
        // object or insert one right after the tag.
        const parts: unknown[] = output.slice();
        const second: unknown = parts[1];
        if (second && typeof second === 'object' && !Array.isArray(second) && !(second as { nodeType?: unknown }).nodeType) {
            parts[1] = mergeDomAttributes(second as Record<string, unknown>, extra);
        } else {
            parts.splice(1, 0, extra);
        }
        return parts as unknown as DOMOutputSpec;
    }

    /**
     * Wraps parse rules so the contributed attributes are read from the element.
     * Rules matching a CSS property (`style:` rules) receive a string, not an
     * element, and are returned unchanged.
     *
     * @param {Array} parseDOM - The owner's parse rules.
     * @param {string} name - Node or mark type name.
     * @param {string} kind - Whether `name` is a `'node'` or a `'mark'`.
     * @param {GlobalAttributeDefinition[]} entries - Entries that target the type.
     * @returns {Array} The wrapped parse rules.
     */
    private wrapParseRules(
        parseDOM: readonly unknown[],
        name: string,
        kind: 'node' | 'mark',
        entries: GlobalAttributeDefinition[]
    ): unknown[] {
        const specs: Array<[string, GlobalAttributeSpec]> = this.attributeSpecs(entries);
        const rescueNames: string[] = [];
        entries.forEach((entry: GlobalAttributeDefinition): void => {
            if ((entry.parseRejectedBy ?? []).indexOf(name) !== -1) {
                rescueNames.push(...Object.keys(entry.attributes));
            }
        });
        return parseDOM.map((rule: unknown): unknown => {
            const original: { tag?: unknown; attrs?: Record<string, unknown>; getAttrs?: (dom: unknown) => unknown } =
                rule as { tag?: unknown; attrs?: Record<string, unknown>; getAttrs?: (dom: unknown) => unknown };
            if (typeof original.tag !== 'string') {
                return rule;
            }
            return {
                ...(rule as Record<string, unknown>),
                getAttrs: (dom: unknown): unknown => {
                    const base: unknown = original.getAttrs ? original.getAttrs(dom) : original.attrs;
                    const rejected: boolean = base === false;
                    const ownerAttrs: Record<string, unknown> = rejected ? {} : { ...((base as Record<string, unknown> | null) ?? {}) };
                    const merged: Record<string, unknown> = { ...ownerAttrs };
                    let rescued: boolean = false;
                    specs.forEach(([attrName, attrSpec]: [string, GlobalAttributeSpec]): void => {
                        if (attrSpec.parseHTML) {
                            const value: unknown = attrSpec.parseHTML(dom as HTMLElement, { typeName: name, kind, ownerAttrs });
                            if (value !== undefined) {
                                merged[`${attrName}`] = value;
                                rescued = rescued || rescueNames.indexOf(attrName) !== -1;
                            }
                        }
                    });
                    if (rejected) {
                        return rescued ? merged : false;
                    }
                    return merged;
                }
            };
        });
    }

    /**
     * Wraps a node's DOM spec so the attributes contributed through `globalAttributes`
     * are rendered and parsed. The owning extension's spec is not edited:
     * `toDOM` gets the extra attributes merged into its output, and every `parseDOM`
     * rule gets the contributed attributes read from the element.
     *
     * @param {NodeDOMSpec} spec - Node DOM spec contributed by the owning extension.
     * @param {string} name - Node type name.
     * @returns {NodeDOMSpec} The spec to register; the original when no global attribute targets the node.
     */
    private wrapNodeDOMSpec(spec: NodeDOMSpec, name: string): NodeDOMSpec {
        const entries: GlobalAttributeDefinition[] = this.entriesFor(name, 'node');
        if (entries.length === 0) {
            return spec;
        }
        const specs: Array<[string, GlobalAttributeSpec]> = this.attributeSpecs(entries);
        const toDOM: NodeDOMSpec['toDOM'] = (node: PMNode): DOMOutputSpec =>
            this.mergeIntoOutput(spec.toDOM(node), this.renderGlobalAttributes(specs, node.attrs));
        const parseDOM: unknown[] | undefined = spec.parseDOM
            ? this.wrapParseRules(spec.parseDOM, name, 'node', entries)
            : undefined;
        return parseDOM ? { toDOM, parseDOM } : { toDOM };
    }

    /**
     * Wraps a mark's DOM spec so the attributes contributed through `globalAttributes`
     * (with a `marks` target) are rendered and parsed.
     *
     * @param {MarkDOMSpec} spec - Mark DOM spec contributed by the owning extension.
     * @param {string} name - Mark type name.
     * @returns {MarkDOMSpec} The spec to register; the original when no global attribute targets the mark.
     */
    private wrapMarkDOMSpec(spec: MarkDOMSpec, name: string): MarkDOMSpec {
        const entries: GlobalAttributeDefinition[] = this.entriesFor(name, 'mark');
        if (entries.length === 0) {
            return spec;
        }
        const specs: Array<[string, GlobalAttributeSpec]> = this.attributeSpecs(entries);
        const toDOM: MarkDOMSpec['toDOM'] = (mark: PMMark, inline: boolean): DOMOutputSpec =>
            this.mergeIntoOutput(spec.toDOM(mark, inline), this.renderGlobalAttributes(specs, mark.attrs));
        const parseDOM: unknown[] | undefined = spec.parseDOM
            ? this.wrapParseRules(spec.parseDOM, name, 'mark', entries)
            : undefined;
        return parseDOM ? { toDOM, parseDOM } : { toDOM };
    }

    /**
     * Wraps the compiled NodeView constructors of nodes targeted by global
     * attributes, so the contributed DOM attributes are applied to the NodeView's
     * outer element while editing (NodeViews do not use `toDOM`).
     *
     * @returns {void}
     */
    private wrapNodeViewsWithGlobalAttributes(): void {
        if (this.globalAttributes.length === 0) {
            return;
        }
        Object.keys(this.nodeViews).forEach((name: string): void => {
            const specs: Array<[string, GlobalAttributeSpec]> = this.attributeSpecs(this.entriesFor(name, 'node'))
                .filter(([, attrSpec]: [string, GlobalAttributeSpec]): boolean => !!attrSpec.renderHTML);
            if (specs.length > 0) {
                this.nodeViews[`${name}`] = wrapNodeViewConstructor(
                    this.nodeViews[`${name}`],
                    (attrs: Record<string, unknown>): Record<string, string> => this.renderGlobalAttributes(specs, attrs)
                );
            }
        });
    }

    private compileCommands(extensions: FlattenedExtension[], commandRegistry: CommandRegistry, extensionManager: ExtensionManager): void {
        for (const extension of extensions) {
            const extensionName: string = extension.definition.config.name;
            const config: ExtensionConfig<object> = extension.definition.config;
            // Only register commands if the extension is registered
            if (extensionManager && !extensionManager.isExtensionRegistered(extensionName)) {
                continue;
            }
            if (config.commands) {
                try {
                    // Bind `this` to the extension scope so commands() can read
                    // `this.options` (e.g. for option-driven command factories).
                    const scope: ExtensionScope<object> = this.getOrCreateScope(extensionName, config);
                    const commands: Command[] = (config.commands as (this: ExtensionScope<object>) => Command[]).call(scope);
                    for (const command of commands) {
                        // Register into existing CommandRegistry
                        // Note: CommandRegistry.register() throws on duplicate
                        commandRegistry.register(command, 'extension', extensionName);
                    }
                } catch (error) {
                    this.diagnostics.error(
                        `Command compilation failed for extension "${extensionName}": ${this.getErrorMessage(error)}`
                    );
                    throw error; // Rethrow: command registration failure is critical
                }
            }
        }
    }

    /**
     * Compile serializers
     *
     * @param {FlattenedExtension[]} extensions - Extensions to scan for serializer contributors.
     * @returns {void}
     */
    private compileSerializers(extensions: FlattenedExtension[]): void {
        for (const ext of extensions) {
            const name: string = ext.definition.config.name;
            const config: ExtensionConfig<object> = ext.definition.config;
            const scope: ExtensionScope<object> = this.getOrCreateScope(name, config);
            if (config.serializers) {
                try {
                    const serializerContributor: Contributor<unknown> = ext.definition.config.serializers;
                    const ctx: ExtensionCompilationContext = {
                        extensionName: name
                    };
                    const serializers: unknown = serializerContributor.call(scope, ctx);

                    if (Array.isArray(serializers)) {
                        this.serializers.push(...serializers);
                    }
                } catch (error) {
                    this.diagnostics.error(
                        `Serializer compilation failed for extension "${name}": ${this.getErrorMessage(error)}`
                    );
                }
            }
        }
    }

    /**
     * Collects DOM rendering specs contributed by extensions that declare the
     * `'DOMSpecs'` capability.
     *
     * Each extension's `domSpecs()` contributor returns PM-free descriptors
     * (`NodeDOMDescriptor` / `MarkDOMDescriptor`) whose `toDOM(attrs)` signature
     * takes a plain attribute bag.  This method wraps those functions into the
     * PM-typed `NodeToDOMFn` / `MarkToDOMFn` shapes expected by `DOMSpecRegistry`.
     *
     * Extension specs take precedence over defaults (last writer wins for
     * duplicate names — the caller is responsible for merge order).
     *
     * @param {FlattenedExtension[]} extensions - Flattened, priority-sorted extension list.
     * @returns {CollectedDOMSpecs} - Maps ready for merging into a `DefaultDOMSpecRegistry`.
     * @hidden
     */
    private readonly clipboardAttributes: Map<string, (attrs: Record<string, unknown>) => Record<string, string>> = new Map();

    public collectDOMSpecs(extensions: FlattenedExtension[]): CollectedDOMSpecs {
        const nodeDOMMap: Map<string, NodeDOMSpec> = new Map<string, NodeDOMSpec>();
        const markDOMMap: Map<string, MarkDOMSpec> = new Map<string, MarkDOMSpec>();
        this.clipboardAttributes.clear();

        for (const ext of extensions) {
            const name: string = ext.definition.config.name;
            const config: ExtensionConfig<object> = ext.definition.config;

            if (!config.domSpecs) {
                continue;
            }

            try {
                const scope: ExtensionScope<object> = this.getOrCreateScope(name, config);
                const contributed: ExtensionDOMSpecs = config.domSpecs.call(scope);

                // ── Node DOM specs ───────────────────────────────────────────────
                if (contributed.nodes) {
                    const nodeEntries: Readonly<Record<string, InternalNodeDOMDescriptor>> = contributed.nodes;
                    Object.keys(nodeEntries).forEach((nodeName: string) => {
                        const descriptor: InternalNodeDOMDescriptor = nodeEntries[`${nodeName}`];
                        if (!descriptor || !descriptor.toDOM) { return; }
                        if (descriptor.clipboardAttributes) {
                            this.clipboardAttributes.set(nodeName, descriptor.clipboardAttributes);
                        }
                        const rawToDOM: (attrs: Record<string, unknown>) => DOMOutputDescriptor = descriptor.toDOM;
                        const pmToDOM: (node: PMNode) => DOMOutputSpec = (node: PMNode): DOMOutputSpec =>
                            rawToDOM(node.attrs as Record<string, unknown>) as DOMOutputSpec;
                        const spec: NodeDOMSpec = descriptor.parseDOM
                            ? { toDOM: pmToDOM, parseDOM: descriptor.parseDOM }
                            : { toDOM: pmToDOM };
                        nodeDOMMap.set(nodeName, spec);
                    });
                }

                // ── Mark DOM specs ───────────────────────────────────────────────
                if (contributed.marks) {
                    const markEntries: Readonly<Record<string, MarkDOMDescriptor>> = contributed.marks;
                    Object.keys(markEntries).forEach((markName: string) => {
                        const descriptor: MarkDOMDescriptor = markEntries[`${markName}`];
                        if (!descriptor || !descriptor.toDOM) { return; }
                        const rawToDOM: (attrs: Record<string, unknown>, inline: boolean) => DOMOutputDescriptor = descriptor.toDOM; // (attrs, inline) => DOMOutputDescriptor
                        const pmToDOM: (mark: PMMark, inline: boolean) => DOMOutputSpec = (mark: PMMark, inline: boolean): DOMOutputSpec =>
                            rawToDOM(mark.attrs as Record<string, unknown>, inline) as DOMOutputSpec;
                        const spec: MarkDOMSpec = descriptor.parseDOM
                            ? { toDOM: pmToDOM, parseDOM: descriptor.parseDOM }
                            : { toDOM: pmToDOM };
                        markDOMMap.set(markName, spec);
                    });
                }
            } catch (error) {
                this.diagnostics.error(
                    `DOM spec collection failed for extension "${name}": ${this.getErrorMessage(error)}`
                );
            }
        }

        return { nodeDOMMap, markDOMMap };
    }

    /**
     * Clipboard-only HTML attributes contributed by `domSpecs`, keyed by node name.
     *
     * @returns {ReadonlyMap} Attribute writers for the clipboard serializer.
     * @hidden
     */
    public getClipboardAttributes(): ReadonlyMap<string, (attrs: Record<string, unknown>) => Record<string, string>> {
        return this.clipboardAttributes;
    }

    /**
     * Helper: extract error message
     *
     * @param {*} error - The error value to stringify.
     * @returns {string} A human-readable message describing the error.
     */
    private getErrorMessage(error: unknown): string {
        if (error instanceof Error) {
            return error.message;
        }
        if (typeof error === 'string') {
            return error;
        }
        return String(error);
    }

    /**
     * Reset all compiled artifacts (for testing)
     *
     * @returns {void}
     */
    reset(): void {
        this.nodeSpecs = {};
        this.markSpecs = {};
        this.plugins = [];
        this.keyboardShortcuts = {};
        this.inputRules = [];
        this.pasteRules = [];
        this.serializers = [];
        this.globalAttributes = [];
    }

    /**
     * Get compiled node specs
     *
     * @returns {Record<string, NodeSpec>} A shallow copy of the compiled node specs.
     */
    getNodeSpecs(): Record<string, NodeSpec> {
        return { ...this.nodeSpecs };
    }

    /**
     * Get compiled mark specs
     *
     * @returns {Record<string, MarkSpec>} A shallow copy of the compiled mark specs.
     */
    getMarkSpecs(): Record<string, MarkSpec> {
        return { ...this.markSpecs };
    }

    /**
     * Get compiled plugins
     *
     * @returns {PMPlugin[]} A copy of the compiled plugins in registration order.
     */
    getPlugins(): PMPlugin[] {
        return [...this.plugins];
    }

    /**
     * Get compiled keyboard shortcuts
     *
     * @returns {Record<string, KeyboardShortcutHandler[]>} A shallow copy of the compiled keyboard shortcut bindings.
     */
    getKeyboardShortcuts(): Record<string, KeyboardShortcutHandler[]> {
        const copy: Record<string, KeyboardShortcutHandler[]> = {};
        for (const key in this.keyboardShortcuts) {
            if (!Object.prototype.hasOwnProperty.call(this.keyboardShortcuts, key)) {
                continue;
            }
            // copy/this.keyboardShortcuts are plain records keyed by shortcut names; dynamic access is safe here.
            // eslint-disable-next-line security/detect-object-injection
            copy[key] = this.keyboardShortcuts[key].slice();
        }
        return copy;
    }

    /**
     * Returns the shared scope for an extension, creating it on first use.
     *
     * Options are snapshotted once. Later callers, including lifecycle hooks
     * and deferred contributors, receive the same object.
     *
     * @param {string} name - Extension name.
     * @param {ExtensionConfig<object>} config - Extension configuration.
     * @returns {ExtensionScope<object>} Shared scope.
     * @hidden
     */
    public getOrCreateScope(name: string, config: ExtensionConfig<object>): ExtensionScope<object> {
        const options: object = config.defineOptions?.() ?? {};
        const existing: ExtensionScope | undefined = this.scopes.get(name);
        if (existing) {
            return existing;
        }
        const scope: ExtensionScope<object> = {
            name,
            options
        };
        this.scopes.set(name, scope);
        return scope;
    }

    /**
     * Returns the shared scope when one has already been created.
     *
     * @param {string} name - Extension name.
     * @returns {ExtensionScope | undefined} Shared scope, or undefined.
     * @hidden
     */
    public getScope(name: string): ExtensionScope | undefined {
        return this.scopes.get(name);
    }

    /**
     * Drops shared scopes so destroyed editors cannot retain storage.
     *
     * @returns {void}
     * @hidden
     */
    public clearScopes(): void {
        this.scopes.forEach((scope: ExtensionScope): void => {
            scope.editor = undefined;
            scope.storage = undefined;
        });
        this.scopes.clear();
    }
}
