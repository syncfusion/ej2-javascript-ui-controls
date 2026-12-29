import { DocumentRoot } from '../core/model/editor-node';
import { DOCUMENT_SCHEMA_VERSION, DocumentMapper } from '../pm/adapters/document-mapper';
import { compareDocumentNodes } from '../pm/adapters/document-compare';
import type { CompareDocumentsOptions, DocumentComparison } from '../core/model/document-comparison';
import { IntegrationManager } from '../pm/integration/integration-manager';
import { adaptNodeViews } from '../pm/nodeviews/node-view';
import type { DirectEditorProps, PMEditorView } from '../pm/pm-guard';
import type { PMEditorState } from '../pm/pm-guard';
import { PMDOMParser, PMDOMSerializer, TextSelection } from '../pm/pm-guard';
import { PMFragment, PMMark, PMNode, PMPlugin, PMSchema, PMSlice, PMTransaction } from '../pm/pm-guard';
import { parseHtmlToDocument } from '../core/schema/serialization/html-content-parser';
import { PasteHandler, createPasteHandler } from '../pm/adapters/clipboard/paste-handler';
import { sanitizeClipboardHTML } from '../pm/adapters/clipboard/sanitizer';
import { normalizeBlockContainerDom, getSchemaProtectedSelectors } from '../pm/adapters/clipboard/html-normalizer';
import { transformPastedMarkdown } from '../extensions/markdown/paste/markdown-paste';
import type { MarkdownRuntime } from '../extensions/markdown/markdown-extension';
import type { HtmlWithInlineStylesOptions, InlineStylesExportRuntime } from '../extensions/inline-styles-export/inline-styles-export';
import type { ClipboardOptions, ClipboardTransformContext, ClipboardContent } from '../core/model/editor-config';
import { EditorBuilder, EditorBuilderOptions } from './editor-builder';
import { EditorConfig, GetHtmlOptions } from '../core/model/editor-config';
import {
    CONTENT_CHANGED,
    SELECTION_CHANGED,
    FOCUS,
    BLUR,
    BEFORE_PASTE,
    AFTER_PASTE,
    RESIZE_START,
    RESIZING,
    RESIZE_STOP,
    DOCUMENT_CHANGED,
    BEFORE_FILE_UPLOAD,
    FILE_RECEIVED,
    BEFORE_KEY_ACTION,
    BEFORE_COMMAND_EXECUTE,
    COMMAND_EXECUTED
} from '../core/events/event-names';
import {
    ContentChangedEventArgs,
    DocumentChangedEventArgs,
    SelectionChangedEventArgs
} from '../core/events/public-events/document-events';
import type { BeforePasteEventArgs, AfterPasteEventArgs } from '../core/events/public-events/clipboard-events';
import {
    ResizeStartEventArgs,
    ResizingEventArgs,
    ResizeStopEventArgs
} from '../core/events/public-events/user-events';
import {
    BeforeKeyActionEventArgs,
    ActionKey,
    BeforeCommandExecuteEventArgs,
    CommandExecutedEventArgs
} from '../core/events/public-events/command-events';
import { DiagnosticsService } from '../core/diagnostics/diagnostics-service';
import { EventBus, SubscriberPriority } from '../core/events/event-bus';
import { ServiceRegistry } from '../core/services/service-registry';
import { ServiceLifecycleManager } from '../core/services/service-lifecycle-manager';
import { DiagnosticsToken, EventBusToken } from '../core/services/built-in-tokens';
import { EventAggregator } from '../core/events/public-events/event-aggregator';
import { EditorEvent, IDisposable } from '../core/events';
import { EditorLifecycleError } from '../core/errors/editor-lifecycle-error';
import { DeserializationError } from '../core/errors/deserialization-error';
import { CommandRegistry } from '../core/commands/registry';
import { CommandManager } from '../core/commands/manager';
import { getCodeBlockContent } from '../extensions/code-block/helper';
import { createCommandsFacade, createCanFacade, createChainFacade } from '../core/commands/facade';
import { TypedCommandsFacade, TypedCanFacade, TypedChain } from '../core/commands/typed-surface';
import { ChainBuilder } from '../core/commands/chain';
import { SelectionManager } from '../pm/integration/selection-manager';
import { SelectionAdapter } from '../pm/adapters/selection-adapter';
import { SelectedNodeResolver } from '../pm/integration/selected-node-resolver';
import { SelectionContextResolver } from '../pm/integration/selection-context-resolver';
import type { SelectedNode, SelectedCell, SelectionSnapshot } from '../core/model/selection';
import type { SelectionContext } from '../core/model/selection-context';
import { FOCUS_LOST } from '../core/events/event-names';
import type { ExtensionManager } from '../core/extensions/extension-manager';
import type { EditorStorage } from '../core/extensions/extension-storage';
import type { ExtensionCompiler } from '../core/extensions/extension-compiler';
import { FileHandler } from '../core/services/file-handler';
import { UploadStateRegistry } from '../core/services/upload-state-registry';
import type { FileUploadHandler } from '../core/model/file-upload-handler';
import { initializeTelemetry, validateLicense } from '@syncfusion/ej2-base';
import { BeforeFileUploadEventArgs, FileReceivedEventArgs } from '../core/events/public-events/file-upload-events';
import { ReadyContext } from '../core/extensions/types';

/**
 * HeadlessEditor — Syncfusion's frameworkless rich text editor with complete command control,
 * extension system, and event-driven architecture.
 *
 * The Headless Editor provides a decoupled editing engine with no DOM dependencies for initialization,
 * full undo/redo, custom content schemas, extensible node types,
 * and comprehensive keyboard/paste/clipboard handling. Mount into any DOM container and control
 * via the typed command system.
 *
 * ```typescript
 * // Create and mount editor
 * const editor = HeadlessEditor.create({ schema: mySchema });
 * editor.mount(document.getElementById('editor'));
 *
 * // Execute typed commands
 * editor.commands.toggleBold();
 * editor.commands.setHeading({ level: 1 });
 * editor.commands.insertImage({ src: 'image.png' });
 *
 * // Query editor state
 * const doc = editor.getDocument();
 * const selection = editor.getSelection();
 *
 * // Subscribe to events
 * editor.on('contentChanged', (args) => console.log('Updated:', args.document));
 *
 * // Cleanup
 * editor.destroy();
 * ```
 */
export class HeadlessEditor {
    private readonly config: EditorConfig;
    private currentDoc: DocumentRoot;

    // ── Bootstrap singletons (per design.md Decision 4) ──────────────────────
    private readonly diagnostics: DiagnosticsService;
    private readonly serviceRegistry: ServiceRegistry;
    private readonly lifecycleManager: ServiceLifecycleManager;
    private readonly aggregator: EventAggregator;
    private readonly subscriptions: Map<Function, IDisposable> = new Map<Function, IDisposable>();
    private readonly manager: CommandManager;
    private readonly selectionManager: SelectionManager;
    private readonly selectedNodeResolver: SelectedNodeResolver;
    private readonly selectionContextResolver: SelectionContextResolver;
    private blurSubscription: IDisposable | null;
    private readonly extensionManager?: ExtensionManager;
    private readonly extensionCompiler?: ExtensionCompiler;
    private extensionStorage: EditorStorage | undefined = Object.freeze({});

    /** Typed proxy for immediate command execution: `editor.commands.toggleBold()` */
    public readonly commands: TypedCommandsFacade;

    /* @hidden */
    public readonly commandRegistry: CommandRegistry;

    /* @hidden */
    public isDestroyed: boolean;
    /* @hidden */
    public readonly integration: IntegrationManager;
    /* @hidden */
    public readonly eventBus: EventBus;

    /**
     * Adapted NodeView map — set by Editor.create() after bindEditorAndFinalize().
     * Passed directly to PMEditorView via buildViewProps().
     */
    private adaptedNodeViews: DirectEditorProps['nodeViews'] = {};

    /**
     * Markdown runtime contributed by the Markdown extension (if loaded).
     * Set by Editor.create() after the extension compiler has collected
     * serializer artifacts. Used by getMarkdown()/setMarkdown().
     */
    private markdownRuntime: MarkdownRuntime | null = null;

    /**
     * Inline styles export runtime contributed by the inline styles export extension (if loaded).
     * Set by Editor.create() after the extension compiler has collected
     * serializer artifacts. Used by getHtmlWithInlineStyles().
     */
    private inlineStylesExportRuntime: InlineStylesExportRuntime | null = null;

    /**
     * Paste handler for clipboard operations.
     * Implements four-stage paste workflow with event emission for extension/product customization.
     */
    private pasteHandler: PasteHandler | null = null;

    /**
     * File handler for upload operations.
     * Manages file lifecycle: paste/drop → upload ID generation → upload orchestration → events.
     */
    private fileHandler: FileHandler | null = null;

    /**
     * Generic runtime upload state registry.
     * Publishes upload lifecycle state keyed by an opaque owner key
     * (e.g. a stable image node ID) so extension NodeViews can render
     * product-supplied status UI without touching the document.
     *
     * @hidden
     */
    public readonly uploadStateRegistry: UploadStateRegistry = new UploadStateRegistry();

    /**
     * Constructor is only called by Editor.create() via EditorBuilder.
     * Direct instantiation is not supported.
     *
     * Implementation detail; use Editor.create() instead.
     *
     * @param {EditorConfig} config - Resolved editor configuration used to construct the editor.
     * @param {IntegrationManager} integration - Fully initialized IntegrationManager (owns PM state).
     * @param {DocumentRoot} initialDoc - The initial document after schema compilation and PM mapping.
     * @param {DiagnosticsService} diagnostics - The diagnostics service for error reporting.
     * @param {EventBus} eventBus - The event bus for inter-service communication.
     * @param {ServiceRegistry} serviceRegistry - The service registry holding bootstrap singletons.
     * @param {ServiceLifecycleManager} lifecycleManager - The service lifecycle manager.
     * @param {EventAggregator} aggregator - The aggregator that maps PM events to public editor events.
     * @param {CommandRegistry} commandRegistry - Pre-populated CommandRegistry with all built-in commands.
     * @param {CommandManager} commandManager - Shared CommandManager instance used by the editor and input-rule infrastructure.
     * @param {ExtensionManager} [extensionManager] - Optional ExtensionManager if extensions were loaded.
     * @param {ExtensionCompiler} [extensionCompiler] - Compiler that owns shared extension scopes.
     * @param {EditorStorage} [extensionStorage] - Per-instance storage created before plugins and `onReady`.
     */
    constructor(
        config: EditorConfig,
        integration: IntegrationManager,
        initialDoc: DocumentRoot,
        diagnostics: DiagnosticsService,
        eventBus: EventBus,
        serviceRegistry: ServiceRegistry,
        lifecycleManager: ServiceLifecycleManager,
        aggregator: EventAggregator,
        commandRegistry: CommandRegistry,
        commandManager: CommandManager,
        extensionManager?: ExtensionManager,
        extensionCompiler?: ExtensionCompiler,
        extensionStorage?: EditorStorage
    ) {
        this.config = config;
        this.integration = integration;
        this.currentDoc = initialDoc;
        this.diagnostics = diagnostics;
        this.eventBus = eventBus;
        this.serviceRegistry = serviceRegistry;
        this.lifecycleManager = lifecycleManager;
        this.aggregator = aggregator;
        this.commandRegistry = commandRegistry;
        this.extensionManager = extensionManager;
        this.extensionCompiler = extensionCompiler;
        if (extensionStorage) {
            this.extensionStorage = extensionStorage;
        }
        this.blurSubscription = null;

        // Construct the SelectionManager wired to the integration's
        // position adapter so snapshot-remap operations use the same cache.
        const selectionAdapter: SelectionAdapter = new SelectionAdapter(this.integration.positionAdapter);
        this.selectionManager = new SelectionManager(
            this.integration,
            selectionAdapter,
            initialDoc.schemaVersion ?? 1
        );
        this.selectionManager.discard();
        this.integration.postDispatchHook = (): void => {
            this.selectionManager.onTransactionApplied();
        };

        this.manager = commandManager;
        this.manager.bindEditor(this);
        this.commands = createCommandsFacade(this.manager);

        // Initialize selected node resolver for context-aware node queries
        this.selectedNodeResolver = new SelectedNodeResolver();

        this.selectionContextResolver = new SelectionContextResolver();

        // Activate the auto-save-on-blur subscription if requested.
        if (this.config.autoSaveSelectionOnBlur) {
            this.setAutoSaveSelectionOnBlur(true);
        }
        validateLicense('headless-editor');
        initializeTelemetry('HeadlessEditor');
    }

    // ── Factory ───────────────────────────────────────────────────────────────

    /**
     * Creates a fully initialized HeadlessEditor instance.
     *
     * Performs full bootstrap of the editor including schema compilation, extension loading, command registry
     * initialization, and service layer setup. This method is called directly by applications; the constructor
     * is not public.
     *
     * The returned HeadlessEditor is ready for immediate use but does NOT attach to the DOM. Call `mount(container)`
     * to render the editor in the DOM. The editor can be mounted and unmounted multiple times without re-initialization.
     *
     * @param {EditorConfig} config - The editor configuration object containing schema, extensions, event callbacks, and options.
     *
     * @returns {HeadlessEditor} A fully initialized, DOM-independent editor instance ready for mounting and command execution.
     *
     * @throws {Error} Throws if the configuration is invalid or schema compilation fails.
     *
     * @example
     * ```typescript
     * // Create editor with schema and extensions
     * const editor = HeadlessEditor.create({
     *   schema: mySchema,
     *   extensions: [boldExtension, italicExtension],
     *   autofocus: 'start',
     *   created: () => console.log('Editor ready!')
     * });
     *
     * // Mount to DOM and use
     * editor.mount(document.getElementById('editor'));
     * editor.commands.toggleBold();
     * ```
     */
    public static create(config: EditorConfig): HeadlessEditor {
        // ── Bootstrap sequence (design.md Decision 4, 7-step order) ──────────
        // 1. DiagnosticsService — must exist before everything else
        const diagnostics: DiagnosticsService = new DiagnosticsService();
        // 2. EventBus — injected with diagnostics for error logging
        const eventBus: EventBus = new EventBus(diagnostics);
        // 3. ServiceRegistry
        const serviceRegistry: ServiceRegistry = new ServiceRegistry();
        // 4. Register bootstrap singletons into registry for downstream consumers
        serviceRegistry.register(DiagnosticsToken, diagnostics);
        // 5. Register EventBus token
        serviceRegistry.register(EventBusToken, eventBus);

        // 6. Initialize remaining managed services (none yet — reserved for extensions)
        const lifecycleManager: ServiceLifecycleManager = new ServiceLifecycleManager();
        lifecycleManager.initializeAll();

        // 7. Build command registry before the PM integration layer so the
        //    keymap plugin can resolve commands during EditorState creation.
        const commandRegistry: CommandRegistry = new CommandRegistry();

        // 8. Initialize PM integration layer (passes eventBus + commandRegistry for plugin wiring)
        const builder: EditorBuilder = new EditorBuilder(config);
        const options: EditorBuilderOptions = builder.initiate(eventBus, commandRegistry, diagnostics);

        // 9. Wire EventAggregator — maps internal PM events to public editor events
        const aggregator: EventAggregator = new EventAggregator(
            eventBus,
            () => DocumentMapper.fromPMDoc(options.integration.getState().doc),
            () => options.integration.getState().selection as never
        );
        const editor: HeadlessEditor = new HeadlessEditor(
            options.config,
            options.integration,
            options.initialDoc,
            diagnostics,
            eventBus,
            serviceRegistry,
            lifecycleManager,
            aggregator,
            commandRegistry,
            options.commandManager,
            options.extensionManager,
            options.extensionCompiler,
            options.storage
        );

        options.commandManager.bindEditor(editor);
        options.extensionCompiler.bindEditorAndFinalize(editor);

        // Store adapted NodeViews on the editor so buildViewProps() can use them at mount() time.
        // adaptNodeViews bridges PM-free constructors → real PM NodeView factories.
        editor.adaptedNodeViews = adaptNodeViews(options.extensionCompiler.getNodeViews()) as DirectEditorProps['nodeViews'];

        // Locate the Markdown runtime contributed by the Markdown extension (if loaded)
        // and bind it to the editor so getMarkdown()/setMarkdown() can use it.
        const markdownRuntime: unknown = options.extensionCompiler.getSerializers().find(
            (artifact: unknown): boolean => {
                return typeof artifact === 'object' && artifact !== null &&
                    typeof (artifact as { createSerializer?: unknown }).createSerializer === 'function' &&
                    typeof (artifact as { createParser?: unknown }).createParser === 'function';
            }
        );
        if (markdownRuntime) {
            editor.markdownRuntime = markdownRuntime as never;
        }

        // Locate the inline styles export runtime (if the extension is loaded)
        // and bind it to the editor so getHtmlWithInlineStyles() can use it.
        const inlineStylesExportRuntime: unknown = options.extensionCompiler.getSerializers().find(
            (artifact: unknown): boolean => {
                return typeof artifact === 'object' && artifact !== null &&
                    typeof (artifact as { getHtmlWithInlineStyles?: unknown }).getHtmlWithInlineStyles === 'function';
            }
        );
        if (inlineStylesExportRuntime) {
            editor.inlineStylesExportRuntime = inlineStylesExportRuntime as never;
        }

        // 11. Append the extension-contributed plugins that were deferred
        //     until `bindEditorAndFinalize()` could bind the editor onto
        //     each scope. Without this step, `plugins()` contributors never
        //     run, so the editor would have no extension PM plugins at all.
        //     Install them before the generic keymap so extension handlers
        //     can consume events before its fallback handlers.
        const extensionPlugins: PMPlugin[] = builder.initializedPlugins();
        if (extensionPlugins.length > 0) {
            options.integration.addPlugins(extensionPlugins);
        }

        // 12. Add the keymap plugin to the PM state. The keymap plugin is
        //     built now (post-Editor) so its handlers close over the
        //     fully constructed editor and `editor.commands` facade.
        const keymapPlugin: unknown = builder.initializedKeymapPlugin();
        options.integration.addPlugins([keymapPlugin as never]);

        // 12. Add the media upload plugin when image, video or audio support is registered.
        //     This plugin needs direct access to the editor instance to subscribe
        //     to file upload events, so it's added after the editor is fully constructed.
        //     Like the keymap plugin, this is built post-Editor to close over the
        //     fully constructed editor.
        const hasMediaExtension: boolean = options.extensionManager?.getExtensions().some(
            (ext: any) => ext?.definition?.name === 'image' || ext?.definition?.name === 'video' || ext?.definition?.name === 'audio'
        ) ?? false;

        if (hasMediaExtension) {
            const imageUploadPlugin: unknown = builder.initializedImageUploadPlugin(
                editor,
                editor.uploadStateRegistry
            );
            options.integration.addPlugins([imageUploadPlugin as never]);
        }

        // Wire config-level lifecycle callbacks to their corresponding public events.
        editor.wireConfigCallbacks(config);

        // ready() is idempotent, so the context must be supplied on the first call: extensions such as
        // collaboration rely on `context.editor` in onReady().
        options.extensionManager?.ready({ editor });
        editor.aggregator.publishEditorCreated();
        // `created` is invoked directly so it fires synchronously after init,
        // matching the EventBus timing without requiring a subscription.
        if (config.created) {
            config.created();
        }
        return editor;
    }

    // ── Lifecycle ─────────────────────────────────────────────────────────────

    /**
     * Mounts the editor into the specified DOM container element.
     *
     * Creates the ProseMirror editor view within the container and initializes event listeners.
     * The container element must be a valid HTMLElement in the document. After mounting, the editor
     * is interactive and ready for user input and command execution.
     *
     * Autofocus behavior is controlled by `config.autofocus`:
     * - `true` or `'auto'`: Focuses at the last saved selection if available, otherwise at document start
     * - `'start'`: Focuses at the beginning of the document
     * - `'end'`: Focuses at the end of the document
     * - `false` or undefined: No autofocus (editor container must be manually focused if needed)
     *
     * The editor can be mounted, unmounted (`unmount()`), and re-mounted multiple times on the same instance.
     *
     * @param {HTMLElement} container - The DOM element that will contain the editor view. Must be a valid HTMLElement present in the document.
     *
     * @returns {void}
     *
     * @throws {Error} Throws if container is not a valid HTMLElement or if the editor is already destroyed.
     *
     * @example
     * ```typescript
     * // Mount editor into a div container
     * const container = document.getElementById('editor');
     * editor.mount(container);
     *
     * // Editor is now interactive and visible
     * editor.commands.focus();
     * editor.commands.toggleBold();
     * ```
     */
    public mount(container: HTMLElement): void {
        this.integration.mount(container, this.buildViewProps());

        // Apply initial editor-level text direction. Defaults to 'ltr' when the
        // property is omitted; setOptions ignores explicit undefined values, so
        // config.textDirection always normalises to one of the supported values
        // by the time we reach this point.
        this.applyTextDirection(this.config.textDirection ?? 'ltr');

        // Handle autofocus after mounting
        if (this.config.autofocus) {
            this.applyAutofocus(this.config.autofocus);
        }

        // Invoke extension onReady() hooks after the editor is fully mounted
        // Pass ReadyContext with editor and state for extensions that need them
        if (this.extensionManager) {
            const readyContext: ReadyContext = { editor: this };
            this.extensionManager.ready(readyContext);
        }
    }

    /**
     * Unmounts the editor from the DOM without destroying the editor instance.
     *
     * This method detaches the ProseMirror view from the DOM container but preserves all editor state
     * (document, selection, history). The editor can be re-mounted to a container (same or different)
     * using `mount()` without loss of state or configuration.
     *
     * All event listeners attached to the DOM are removed and the view is disposed.
     * The editor instance remains valid and can be used to query state via `getDocument()`, `getSelection()`, etc.
     *
     * @returns {void}
     *
     * @example
     * ```typescript
     * // Unmount editor from DOM
     * editor.unmount();
     *
     * // Editor state is preserved
     * const doc = editor.getDocument(); // Still accessible
     *
     * // Re-mount to same or different container
     * editor.mount(anotherContainer);
     * ```
     */
    public unmount(): void {
        this.integration.unmount();
    }

    /**
     * Applies autofocus according to the autofocus config value.
     *
     * @param {boolean | 'start' | 'end' | 'auto'} autofocus - The autofocus mode.
     * @returns {void}
     * @hidden
     */
    private applyAutofocus(autofocus: boolean | 'start' | 'end' | 'auto'): void {
        const state: PMEditorState = this.integration.getState();
        let focusPosition: number;

        if (autofocus === 'start') {
            // Focus at document start
            focusPosition = 1;
        } else if (autofocus === 'end') {
            // Focus at document end
            focusPosition = state.doc.content.size;
        } else {
            // autofocus === true || autofocus === 'auto': use current selection or start
            focusPosition = state.selection.from !== state.selection.to
                ? state.selection.from
                : 1;
        }

        // Create new selection at focus position and apply transaction
        const tr: typeof state.tr = state.tr.setSelection(TextSelection.create(state.doc, focusPosition));
        this.integration.dispatch(tr);

        // Focus the PM view
        this.integration.focusView();
    }

    /**
     * Applies the editor-level text direction to the PM view's root element.
     *
     * Sets the `dir` attribute on `pmView.dom`. No transaction is dispatched —
     * direction is a DOM-level concern and does not modify the document,
     * selection, or undo history.
     *
     * @param {('ltr' | 'rtl')} mode - The direction mode to apply.
     * @returns {void}
     * @hidden
     */
    private applyTextDirection(mode: 'ltr' | 'rtl'): void {
        try {
            const pmView: PMEditorView | undefined = this.integration.getView();
            if (!pmView) {
                return;
            }
            pmView.dom.setAttribute('dir', mode);
            const editorRoot: HTMLElement | null = pmView.dom.closest('.e-headless-editor');
            editorRoot?.classList.toggle('e-rtl', mode === 'rtl');
        } catch (e) {
            // Editor is destroyed or not mounted; surface it instead of swallowing.
            this.diagnostics.warn('textDirection view update failed: ' + String(e));
        }
    }

    /**
     * Subscribes each provided config-level lifecycle callback to its
     * corresponding public EventBus event.
     *
     * `created` and `destroyed` are handled directly in `create()` and
     * `destroy()` respectively and are NOT wired here to avoid double-firing.
     *
     * @param {EditorConfig} callbacks - Callbacks from EditorConfig.
     * @returns {void}
     */
    private wireConfigCallbacks(callbacks: EditorConfig): void {
        if (callbacks.contentChanged) {
            const contentChanged: NonNullable<EditorConfig['contentChanged']> = callbacks.contentChanged;
            this.on<ContentChangedEventArgs>(CONTENT_CHANGED, (payload: ContentChangedEventArgs): void => { contentChanged(payload); });
        }
        if (callbacks.documentChanged) {
            const documentChanged: NonNullable<EditorConfig['documentChanged']> = callbacks.documentChanged;
            this.on<ContentChangedEventArgs>(DOCUMENT_CHANGED, (payload: DocumentChangedEventArgs): void => { documentChanged(payload); });
        }
        if (callbacks.selectionChanged) {
            const selectionChanged: NonNullable<EditorConfig['selectionChanged']> = callbacks.selectionChanged;
            this.on<SelectionChangedEventArgs>(SELECTION_CHANGED, (payload: SelectionChangedEventArgs): void =>
            { selectionChanged(payload); });
        }
        if (callbacks.focus) {
            const focus: NonNullable<EditorConfig['focus']> = callbacks.focus;
            this.on(FOCUS, (): void => { focus(); });
        }
        if (callbacks.blur) {
            const blur: NonNullable<EditorConfig['blur']> = callbacks.blur;
            this.on(BLUR, (): void => { blur(); });
        }
        if (callbacks.beforePaste) {
            const beforePaste: NonNullable<EditorConfig['beforePaste']> = callbacks.beforePaste;
            this.on<BeforePasteEventArgs>(BEFORE_PASTE, (payload: BeforePasteEventArgs): void => { beforePaste(payload); });
        }
        if (callbacks.afterPaste) {
            const afterPaste: NonNullable<EditorConfig['afterPaste']> = callbacks.afterPaste;
            this.on<AfterPasteEventArgs>(AFTER_PASTE, (payload: AfterPasteEventArgs): void => { afterPaste(payload); });
        }
        if (callbacks.beforeFileUpload) {
            const beforeFileUpload: NonNullable<EditorConfig['beforeFileUpload']> = callbacks.beforeFileUpload;
            this.on<BeforeFileUploadEventArgs>(BEFORE_FILE_UPLOAD, (payload: BeforeFileUploadEventArgs): void =>
            { beforeFileUpload(payload); });
        }
        if (callbacks.fileReceived) {
            const fileReceived: NonNullable<EditorConfig['fileReceived']> = callbacks.fileReceived;
            this.on<FileReceivedEventArgs>(FILE_RECEIVED, (payload: FileReceivedEventArgs): void => { fileReceived(payload); });
        }
        if (callbacks.resizeStart) {
            const resizeStart: NonNullable<EditorConfig['resizeStart']> = callbacks.resizeStart;
            this.on<ResizeStartEventArgs>(RESIZE_START, (payload: ResizeStartEventArgs): void => { resizeStart(payload); });
        }
        if (callbacks.resizing) {
            const resizing: NonNullable<EditorConfig['resizing']> = callbacks.resizing;
            this.on<ResizingEventArgs>(RESIZING, (payload: ResizingEventArgs): void => { resizing(payload); });
        }
        if (callbacks.resizeStop) {
            const resizeStop: NonNullable<EditorConfig['resizeStop']> = callbacks.resizeStop;
            this.on<ResizeStopEventArgs>(RESIZE_STOP, (payload: ResizeStopEventArgs): void => { resizeStop(payload); });
        }
        if (callbacks.beforeCommandExecute) {
            const beforeCommandExecute: NonNullable<EditorConfig['beforeCommandExecute']> = callbacks.beforeCommandExecute;
            this.on<BeforeCommandExecuteEventArgs>(BEFORE_COMMAND_EXECUTE, (payload: BeforeCommandExecuteEventArgs): void =>
            { beforeCommandExecute(payload); });
        }
        if (callbacks.commandExecuted) {
            const commandExecuted: NonNullable<EditorConfig['commandExecuted']> = callbacks.commandExecuted;
            this.on<CommandExecutedEventArgs>(COMMAND_EXECUTED, (payload: CommandExecutedEventArgs): void =>
            { commandExecuted(payload); });
        }
        if (callbacks.beforeKeyAction) {
            const beforeKeyAction: NonNullable<EditorConfig['beforeKeyAction']> = callbacks.beforeKeyAction;
            this.on<BeforeKeyActionEventArgs>(BEFORE_KEY_ACTION, (payload: BeforeKeyActionEventArgs): void =>
            { beforeKeyAction(payload); });
        }
    }

    /**
     * Builds the Phase 1 view props passed to `IntegrationManager.mount()`.
     *
     * Phase 1 (this implementation):
     *   - `editable`: driven by `config.readOnly` flag.
     *
     *   This method will be extended to add `handlePaste`.
     *
     * @returns {Partial<DirectEditorProps>} View props for the ProseMirror EditorView.
     */
    private buildViewProps(): Partial<DirectEditorProps> {
        // Initialize file handler if not already created
        if (this.fileHandler === null) {
            this.fileHandler = new FileHandler(this.eventBus, this.uploadStateRegistry);
        }

        // Wire up file upload handler from config if provided
        if (this.config.fileUploadHandler && this.fileHandler) {
            this.fileHandler.setUploadHandler(this.config.fileUploadHandler);
        }

        // Initialize paste handler if not already created
        if (this.pasteHandler === null) {
            this.pasteHandler = createPasteHandler(this.eventBus as any, this.fileHandler);
        }

        const clipboardOptions: ClipboardOptions | undefined = this.config.clipboard;
        // Set by `clipboardParser` for HTML that did not come from an editor copy.
        const pasteState: { foreignHtml: boolean } = { foreignHtml: false };

        return {
            editable: () => !(this.config.readOnly ?? false),
            nodeViews: this.adaptedNodeViews,
            transformCopied: (slice: PMSlice, view: PMEditorView): PMSlice => {
                const { $from, $to } = view.state.selection;
                const { collapsible, collapsibleHeader, collapsibleBody } = view.state.schema.nodes;
                if (!collapsible || !collapsibleHeader || !collapsibleBody) {
                    return slice;
                }
                const findAncestor: ( resolved: typeof $from, type: typeof collapsibleHeader) => number
                = (resolved: typeof $from, type: typeof collapsibleHeader): number => {
                    for (let depth: number = resolved.depth; depth > 0; depth--) {
                        if (resolved.node(depth).type === type
                            && resolved.node(depth - 1).type === collapsible) {
                            return depth;
                        }
                    }
                    return -1;
                };
                const fromHeaderDepth: number = findAncestor($from, collapsibleHeader);
                const toHeaderDepth: number = findAncestor($to, collapsibleHeader);
                const toBodyDepth: number = findAncestor($to, collapsibleBody);
                const fromCollapsibleDepth: number = fromHeaderDepth - 1;
                const toCollapsibleDepth: number = (toHeaderDepth !== -1 ? toHeaderDepth : toBodyDepth) - 1;

                if (fromHeaderDepth !== -1) {
                    const topLevelNodes: PMNode[] = [];
                    let fromIndex: number = -1;
                    let toIndex: number = -1;
                    let childPos: number = 0;
                    for (let index: number = 0; index < view.state.doc.childCount; index++) {
                        const child: PMNode = view.state.doc.child(index);
                        const childEnd: number = childPos + child.nodeSize;
                        if ($from.pos >= childPos && $from.pos < childEnd) {
                            fromIndex = index;
                        }
                        if ($to.pos > childPos && $to.pos <= childEnd) {
                            toIndex = index;
                        }
                        childPos = childEnd;
                    }
                    if (fromIndex !== -1 && toIndex !== -1 && fromIndex <= toIndex) {
                        for (let index: number = fromIndex; index <= toIndex; index++) {
                            const child: PMNode = view.state.doc.child(index);
                            if (child.type !== collapsible) {
                                topLevelNodes.length = 0;
                                break;
                            }
                            topLevelNodes.push(child);
                        }
                        if (topLevelNodes.length > 1) {
                            return new PMSlice(PMFragment.fromArray(topLevelNodes), 0, 0);
                        }
                    }
                }

                if (fromHeaderDepth !== -1
                    && fromCollapsibleDepth !== -1
                    && toCollapsibleDepth !== -1
                    && fromCollapsibleDepth === toCollapsibleDepth
                    && (toHeaderDepth !== -1 || toBodyDepth !== -1)
                    && $from.before(fromCollapsibleDepth) === $to.before(toCollapsibleDepth)
                    && (toHeaderDepth === -1 || $from.before(fromHeaderDepth) === $to.before(toHeaderDepth))
                    && (toBodyDepth === -1 || $from.before(fromHeaderDepth))
                ) {
                    return new PMSlice(PMFragment.from($from.node(fromCollapsibleDepth)), 0, 0);
                }
                return slice;
            },
            // Headless composes a non-overridable security sanitiser
            // (sanitizeClipboardHTML) ahead of any product-supplied
            // transformHTML hook. The result feeds ProseMirror's native
            // readHTML → DOMParser.fromSchema(schema).parseSlice flow.
            transformPastedHTML: (html: string, _view: PMEditorView): string => {
                const secured: string = sanitizeClipboardHTML(html);
                const transformed: string = clipboardOptions?.transformHTML
                    ? clipboardOptions.transformHTML(secured, {
                        editor: this,
                        source: secured ? 'html' : 'unknown'
                    })
                    : secured;
                // Block-container normalization runs on the parsed DOM in
                // `clipboardParser` below (no extra serialize/parse here).
                return transformed;
            },
            // Normalizes the parsed clipboard DOM (block containers, schema
            // precedence) before the schema parser builds the slice.
            clipboardParser: createNormalizingClipboardParser((): PMSchema => this.integration.getState().schema as PMSchema, pasteState),
            // Marks copied HTML with the schema hash (`data-sf-schema`) so a paste
            // can recognise content copied from an editor with the same schema.
            clipboardSerializer: createMarkingClipboardSerializer(
                (): PMSchema => this.integration.getState().schema as PMSchema,
                (): ReadonlyMap<string, (attrs: Record<string, unknown>) => Record<string, string>> | undefined =>
                    this.extensionCompiler ? this.extensionCompiler.getClipboardAttributes() : undefined
            ),
            // Optional post-parse product hook operating on the
            // ProseMirror slice produced by the schema parser.
            //
            // This is also the extension point a plugin uses for a paste
            // decision (the comments extension strips or keeps its own
            // marks here). `pasteRules` are collected but nothing applies
            // them, so they are not an extension point.
            transformPasted: (slice: PMSlice, _view: PMEditorView, asText: boolean): PMSlice => {
                // HTML from outside the editor: keep wrapper blocks (callout, blockquote,
                // list, collapsible, task list) whole instead of merging their text into
                // the target paragraph. Editor copies keep their exact open depths.
                if (!asText && pasteState.foreignHtml) {
                    slice = closeSliceAtWrappers(slice);
                }
                pasteState.foreignHtml = false;
                if (clipboardOptions?.transformContent) {
                    const context: ClipboardTransformContext = {
                        editor: this,
                        source: asText ? 'text' : 'html'
                    };
                    const result: ClipboardContent = clipboardOptions.transformContent({ slice }, context);
                    return result.slice;
                }
                return slice;
            },
            handlePaste: (view: PMEditorView, event: ClipboardEvent, slice: PMSlice): boolean => {
                if (this.pasteHandler) {
                    // Markdown paste support: when the clipboard carries
                    // Markdown as plain text (or as Markdown wrapped in an
                    // HTML skin), replace PM's default slice with the one
                    // produced by the Markdown parser before insertion.
                    // The Markdown extension's `enablePasteConversion` and
                    // `allowHtml` options decide whether the conversion runs
                    // and whether raw HTML blocks inside the pasted Markdown
                    // are imported.
                    // Defensive: a view without live state (programmatic
                    // view-props invocation, teardown) skips conversion and
                    // passes the original slice through untouched.
                    const viewState: PMEditorState | undefined = view ? view.state : undefined;
                    const clipboard: DataTransfer | null = event ? (event.clipboardData ?? null) : null;
                    if (viewState && clipboard) {
                        const plainText: string | null = clipboard.getData('text/plain');
                        const htmlText: string | null = clipboard.getData('text/html');
                        const mdSlice: PMSlice = transformPastedMarkdown(
                            plainText && plainText.trim() ? plainText : null,
                            htmlText && htmlText.trim() ? htmlText : null,
                            viewState.schema,
                            slice,
                            this.markdownRuntime
                                ? {
                                    enablePasteConversion: this.markdownRuntime.enablePasteConversion,
                                    allowHtml: this.markdownRuntime.allowHtml
                                }
                                : undefined
                        );
                        return this.pasteHandler.handlePaste(view, event, mdSlice) as any;
                    }
                    return this.pasteHandler.handlePaste(view, event, slice) as any;
                }
                return false;
            },
            // Images dragged from the OS file explorer land in the page
            // with no clipboardData — only dataTransfer — so this path is
            // separate from handlePaste but routes into the same
            // insertImageNodes helper.
            handleDrop: (view: PMEditorView, event: DragEvent, slice: PMSlice, _moved: boolean): boolean => {
                if (this.pasteHandler) {
                    return this.pasteHandler.handleDrop(view, event, slice) as any;
                }
                return false;
            },
            // Pre-empt the browser's default dragover behavior when at
            // least one fiing dragged; otherd; otherwise the drop event
            // never fires for us. Text drags fall through untouched.
            handleDOMEvents: {
                keydown: (_view: PMEditorView, event: Event): boolean => {
                    return this.handleBeforeKeyAction(event as KeyboardEvent);
                },
                dragover: (view: PMEditorView, event: Event): boolean => {
                    const dragEvent: DragEvent = event as DragEvent;
                    if (!dragEvent.dataTransfer) {
                        return false;
                    }
                    const types: readonly string[] = Array.from(dragEvent.dataTransfer.types);
                    if (types.indexOf('Files') !== -1) {
                        event.preventDefault();
                        dragEvent.dataTransfer.dropEffect = 'copy';
                    }
                    return false;
                }
            }
        };
    }

    /**
     * Publishes `beforeKeyAction` once per keydown, before any editor-owned
     * handler runs for that key.
     *
     * The event covers `Enter`, `Backspace` and `Delete` only. A
     * subscriber that sets `cancel` stops every editor handler for the key and
     * prevents the browser default, so the key neither moves the cursor nor
     * changes text.
     *
     * @param {KeyboardEvent} event - The DOM keydown event.
     * @returns {boolean} True when the key was cancelled.
     * @hidden
     */
    private handleBeforeKeyAction(event: KeyboardEvent): boolean {
        const key: ActionKey | null = this.toCoveredKey(event);
        if (key === null) {
            return false;
        }

        // An IME composition is not an editor key action.
        if (event.isComposing || event.keyCode === 229) {
            return false;
        }

        const keyEvent: EditorEvent<BeforeKeyActionEventArgs> = {
            type: BEFORE_KEY_ACTION,
            payload: {
                key,
                event,
                cancel: false
            }
        };
        this.eventBus.publish(keyEvent);
        if (keyEvent.payload.cancel) {
            // Stop the browser default and any editor handler that runs later
            // for the same key.
            event.preventDefault();
            event.stopPropagation();
            return true;
        }
        return false;
    }

    /**
     * Maps a DOM keydown to one of the keys covered by `beforeKeyAction`.
     *
     * @param {KeyboardEvent} event - The DOM keydown event.
     * @returns {ActionKey | null} The covered key, or null when the key is out of scope.
     * @hidden
     */
    private toCoveredKey(event: KeyboardEvent): ActionKey | null {
        if (event.key === 'Enter' || event.key === 'Backspace' || event.key === 'Delete') {
            return event.key;
        }
        return null;
    }

    /**
     * Runtime storage for every registered extension.
     *
     * The record is readonly. Keys cannot be added, removed, or replaced.
     * Each value is the mutable object owned by that extension. An extension
     * that omits `addStorage` stores an empty object. Storage is not part
     * of the document and is discarded by `destroy()`.
     *
     * @returns {EditorStorage} Storage keyed by extension name.
     * @throws {EditorLifecycleError} Throws if `destroy()` has been called.
     */
    public get storage(): EditorStorage {
        if (this.isDestroyed || this.extensionStorage === undefined) {
            throw new EditorLifecycleError('Editor has been destroyed');
        }
        return this.extensionStorage;
    }

    /**
     * Destroys the editor and releases all resources.
     *
     * Performs complete teardown in reverse bootstrap order:
     * integration → lifecycleManager → serviceRegistry → eventBus → diagnostics.
     * All event subscriptions are disposed, the DOM view is destroyed, and internal
     * state is cleared. Subsequent calls to `destroy()` are safe no-ops.
     *
     * After calling `destroy()`, the editor instance becomes invalid and should not
     * be used. A new editor must be created via `HeadlessEditor.create()`.
     *
     * @returns {void}
     *
     * @example
     * ```typescript
     * // Create and use editor
     * const editor = HeadlessEditor.create({ schema: mySchema });
     * editor.mount(container);
     *
     * // ... use editor ...
     *
     * // Cleanup and destroy
     * editor.destroy();
     * ```
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.extensionManager?.destroy();
        this.extensionCompiler?.clearScopes();
        this.extensionStorage = undefined;
        this.isDestroyed = true;
        this.aggregator.publishEditorDestroyed();
        if (this.config.destroyed) {
            this.config.destroyed();
        }
        this.subscriptions.forEach((d: IDisposable) => d.dispose());
        this.subscriptions.clear();
        if (this.blurSubscription) {
            this.blurSubscription.dispose();
            this.blurSubscription = null;
        }
        this.aggregator.dispose();
        this.integration.destroy();
        this.lifecycleManager.dispose();
        this.serviceRegistry.dispose();
        this.eventBus.dispose();
        // Final safety net: clear runtime upload state and any remaining
        // registry listeners so nothing can outlive the editor.
        this.uploadStateRegistry.clear();
        this.diagnostics.dispose();
    }

    /**
     * Returns the FileHandler instance for file upload operations.
     *
     * The FileHandler is lazily initialized on first access and manages the complete file lifecycle:
     * paste/drop detection, upload ID generation, handler invocation, and event emission.
     * This method provides low-level access for advanced use cases; most applications use
     * `setFileUploadHandler()` instead.
     *
     * @returns {FileHandler} The initialized file handler instance.
     *
     * @example
     * ```typescript
     * const fileHandler = editor.getFileHandler();
     * const uploadState = fileHandler.getUploadState(imageNodeId);
     * ```
     */
    public getFileHandler(): FileHandler {
        // Ensure fileHandler is initialized before returning
        if (this.fileHandler === null) {
            this.fileHandler = new FileHandler(this.eventBus, this.uploadStateRegistry);
        }
        return this.fileHandler;
    }

    /**
     * Registers a file upload handler for paste and drag-drop file operations.
     *
     * The provided handler is invoked whenever files are pasted or dropped into the editor.
     * This method must be called before file paste/drop operations begin to have any effect.
     * Calling it multiple times replaces the previous handler.
     *
     * The FileUploadHandler receives a file object and metadata, and must return a Promise
     * resolving to the uploaded file URL or resource identifier.
     *
     * @param {FileUploadHandler} handler - The upload handler implementation with an `upload()` method
     * that accepts a file request and returns a Promise with the uploaded URL.
     *
     * @returns {void}
     *
     * @example
     * ```typescript
     * import { FileUploadHandler } from '@syncfusion/ej2-headless-editor';
     *
     * const handler: FileUploadHandler = {
     *   upload: async (request) => {
     *     const formData = new FormData();
     *     formData.append('file', request.file);
     *     const response = await fetch('/api/upload', {
     *       method: 'POST',
     *       body: formData
     *     });
     *     const data = await response.json();
     *     return { url: data.url };
     *   }
     * };
     *
     * editor.setFileUploadHandler(handler);
     * ```
     */
    public setFileUploadHandler(handler: FileUploadHandler): void {
        this.getFileHandler().setUploadHandler(handler);
    }

    /**
     * Subscribes to a public editor event.
     *
     * Registers an event listener that fires each time the specified event is published.
     * The handler receives the event payload directly. Event names correspond to the config-level
     * callbacks (e.g., `'contentChanged'`, `'focus'`, `'beforePaste'`).
     *
     * Multiple handlers can be registered for the same event. Call `off()` to unsubscribe.
     *
     * @param {string} eventName - The public event name (e.g., `'contentChanged'`, `'focus'`, `'beforePaste'`).
     * @param {Function} handler - Callback invoked with the event payload each time the event fires.
     *
     * @returns {void}
     *
     * @example
     * ```typescript
     * // Subscribe to content changes
     * editor.on('contentChanged', ({ document, selection }) => {
     *   console.log('Document updated');
     * });
     *
     * // Subscribe     *
     * // Subscribe to focus event
     * editor.on('focus', () => {
     *   console.log('Editor focused');
     * });
     *
     * // Subscribe to before-paste event
     * editor.on('beforePaste', ({ pasteContent, preventDefault }) => {
     *   if (containsMalicious(pasteContent)) {
     *     preventDefault();
     *   }
     * });
     * ```
     */
    public on<T>(
        eventName: string,
        handler: (payload: T, event?: EditorEvent<T>) => void
    ): IDisposable {
        const internalHandler: (event: EditorEvent<T>) => void = (event: EditorEvent<T>): void => {
            handler(event.payload, event);
        };
        const disposable: IDisposable = this.eventBus.subscribe(
            eventName,
            internalHandler,
            SubscriberPriority.Normal
        );
        this.subscriptions.set(handler, disposable);
        return {
            dispose: (): void => {
                this.off(eventName, handler);
            }
        };
    }

    /**
     * Unsubscribes from a previously registered event listener.
     *
     * Removes the handler that was registered via `on()`. If the handler is not found or was
     * already unsubscribed, this method is a safe no-op.
     *
     * @param {string} eventName - The public event name to unsubscribe from (must match the name passed to `on()`).
     * @param {Function} handler - The exact callback function that was passed to `on()`.
     *
     * @returns {void}
     *
     * @example
     * ```typescript
     * const handleContentChange = (args) => console.log('Changed:', args.document);
     *
     * // Subscribe
     * editor.on('contentChanged', handleContentChange);
     *
     * // ... later ...
     *
     * // Unsubscribe
     * editor.off('contentChanged', handleContentChange);
     * ```
     */
    public off<T>(
        eventName: string,
        handler: (payload: T) => void
    ): void {
        const disposable: IDisposable | undefined = this.subscriptions.get(handler);
        if (!disposable) {
            return;
        }
        disposable.dispose();
        this.subscriptions.delete(handler);
    }
    // ── Command API ───────────────────────────────────────────────────────────

    /**
     * Executes a command by name with optional payload.
     *
     * This is the low-level untyped path. For type safety and IDE autocomplete,
     * use `editor.commands.commandName()` instead (via the typed facade).
     *
     * The command's `canExecute()` is checked first. If it returns false, the command
     * is not dispatched and this method returns false. If canExecute is true,
     * `execute()` is called and returns true (assuming a transaction was dispatched).
     *
     * @param {string} name - Registered command name (e.g., `'toggleBold'`, `'setHeading'`).
     * @param {unknown} [payload] - Optional command-specific payload object. Type validation happens at runtime within the command.
     *
     * @returns {boolean} `true` if the command dispatched a transaction; `false` if the command was unavailable (canExecute returned false).
     *
     * @throws {Error} Throws if the command name is not registered.
     *
     * @example
     * ```typescript
     * // Execute without payload
     * editor.execute('toggleBold');
     *
     * // Execute with payload
     * editor.execute('setHeading', { level: 2 });
     * editor.execute('insertImage', { src: 'image.png', alt: 'Alt text' });
     *
     * // Execute a command that takes an attribute map
     * editor.execute('setCellAttributes', { backgroundColor: '#ffee00' });
     * ```
     */
    public execute(name: string, payload?: unknown): boolean {
        return this.manager.execute(name, payload);
    }

    /**
     * Returns a facade for dry-run command availability checks.
     *
     * Provides typed methods (`can().toggleBold()`, `can().setHeading({ level: 1 })`, etc.) that
     * evaluate the command's `canExecute()` logic without dispatching any transaction.
     * Useful for toolbar/menu state management and validation.
     *
     * A new facade instance is created per call; the cost is minimal as it wraps the command manager
     * without extra state. Facade creation is intentionally cheap.
     *
     * @returns {TypedCanFacade} A facade providing typed `canX()` methods for all registered commands.
     *
     * @example
     * ```typescript
     * // Check if bold is available
     * if (editor.can().toggleBold()) {
     *   // Enable bold button in toolbar
     *   updateToolbar('bold', true);
     * }
     *
     * // Check if image insertion is available
     * if (editor.can().insertImage({ src: 'url' })) {
     *   enableImageButton();
     * }
     * ```
     */
    public can(): TypedCanFacade {
        return createCanFacade(this.manager);
    }

    /**
     * Returns a facade for building and executing chained command sequences.
     *
     * Enables fluent API for command batching:
     * `editor.chain().command1().command2().command3().run()`.
     * All chained commands are collected and executed in a single atomic transaction.
     *
     * Terminal methods:
     * - `.run()` — Execute the chain and apply the transaction
     * - `.canRun()` — Check if all chained commands are available without executing
     *
     * A new ChainBuilder and facade are created per call, ensuring independent chains.
     *
     * @returns {TypedChain} A new typed chain facade with methods for each registered command and terminal methods.
     *
     * @example
     * ```typescript
     * // Chain multiple commands in a single transaction
     * editor.chain()
     *   .deleteSelection()
     *   .toggleBold()
     *   .insertText({ text: 'Hello' })
     *   .run();
     *
     * // Check if chain is executable before running
     * if (editor.chain().toggleBold().insertImage({ src: 'img.png' }).canRun()) {
     *   // Safe to execute
     * }
     * ```
     */
    public chain(): TypedChain {
        const builder: ChainBuilder = new ChainBuilder(this.commandRegistry, this.integration, this.eventBus, this);
        return createChainFacade(builder);
    }

    // ── Document access ───────────────────────────────────────────────────────

    /**
     * Returns the current document as a Syncfusion-native DocumentRoot object.
     *
     * The returned DocumentRoot is a pure TypeScript type containing the full node tree,
     * with all nodes having stable IDs and no ProseMirror types exposed.
     * This snapshot reflects the current state at the time of the call.
     *
     * Throws `EditorLifecycleError` if the editor has been destroyed.
     *
     * @returns {DocumentRoot} The current document structure with all nodes, marks, and content.
     *
     * @throws {EditorLifecycleError} Throws if `destroy()` has been called.
     *
     * @example
     * ```typescript
     * const doc = editor.getDocument();
     *
     * // Traverse the node tree
     * doc.content.forEach(node => {
     *   console.log(`Node: ${node.type}`, node);
     * });
     *
     * // Serialize to HTML
     * const html = serializeDocumentToHTML(doc);
     * ```
     */
    public getDocument(): DocumentRoot {
        const pmState: ReturnType<IntegrationManager['getState']> = this.integration.getState(); // throws if destroyed
        return DocumentMapper.fromPMDoc(pmState.doc);
    }

    /**
     * Returns the plain-text content of the current selection.
     *
     * Extracts text from the current selection range, preserving newlines between blocks.
     * Returns an empty string if no text is selected (selection is collapsed) or if the editor
     * has been destroyed.
     *
     * @returns {string} The plain-text content of the selection, or an empty string if the selection is collapsed or the editor is destroyed.
     *
     * @example
     * ```typescript
     * // User selects "Hello World" in the editor
     * const selectedText = editor.getSelectionText();
     * console.log(selectedText); // Output: "Hello World"
     *
     * // Cursor only (no selection)
     * if (!selectedText) {
     *   console.log('No text selected');
     * }
     * ```
     */
    public getSelectionText(): string {
        try {
            const { from, to, empty }: { from: number; to: number; empty: boolean } = this.getSelection();
            if (empty || from === to) {
                return '';
            }
            const state: PMEditorState = this.integration.getState();
            return state.doc.textBetween(from, to, '\n', '\ufffc');
        } catch {
            return '';
        }
    }

    /**
     * Returns the current selection range as absolute document positions.
     *
     * Provides the `from` and `to` positions (in document offset units) and an `empty` flag
     * indicating whether the selection is a collapsed cursor or spans text.
     *
     * All positions are absolute offsets relative to the document root.
     *
     * @returns {Object} An object containing the selection range.
     * @returns {number} .from - Start position of the selection (inclusive, 0-based offset).
     * @returns {number} .to - End position of the selection (exclusive, 0-based offset).
     * @returns {boolean} .empty - `true` if the selection is collapsed to a cursor position (from === to), `false` if text or nodes are selected.
     *
     * @example
     * ```typescript
     * const sel = editor.getSelection();
     *
     * if (sel.empty) {
     *   console.log(`Cursor is at position ${sel.from}`);
     * } else {
     *   console.log(`Selected text spans from ${sel.from} to ${sel.to}`);
     *   const length = sel.to - sel.from;
     *   console.log(`Selection is ${length} characters long`);
     * }
     * ```
     */
    public getSelection(): { from: number; to: number; empty: boolean } {
        return this.integration.getState().selection as { from: number; to: number; empty: boolean };
    }

    // ── Selection save & restore ──────────────────────────────────────────────

    /**
     * Captures and stores the current selection as a PM-free SelectionSnapshot.
     *
     * Creates a persistent snapshot of the current selection (text range, node selection, or cell selection)
     * that survives DOM events like blur. The snapshot is retained by the editor and automatically applied
     * before the next command execution, making toolbar button clicks (which blur the editor) safe.
     *
     * Multiple calls to `saveSelection()` replace the previously held snapshot. The snapshot is independent
     * of any command chain or execution.
     *
     * This is essential for maintaining selection across focus changes in toolbar-based editors where
     * clicking a toolbar button blurs the editor, causing focus loss and selection reset.
     *
     * @returns {SelectionSnapshot} A PM-free snapshot of the current selection with lifecycle tracking.
     *
     * @throws {EditorLifecycleError} Throws if the editor has been destroyed via `destroy()`.
     *
     * @example
     * ```typescript
     * // User has text selected
     * const snapshot = editor.saveSelection();
     * console.log(snapshot.status); // 'pending'
     *
     * // User clicks toolbar button (blurs editor)
     * // ... selection would normally be lost ...
     *
     * // Next command auto-applies the snapshot
     * editor.commands.toggleBold(); // Selection is restored before executing bold
     * ```
     */
    public saveSelection(): SelectionSnapshot {
        if (this.isDestroyed) {
            throw new EditorLifecycleError('Editor has been destroyed');
        }
        return this.selectionManager.save();
    }

    /**
     * Applies a previously captured selection snapshot to the current editor state.
     *
     * Restores a saved selection from a SelectionSnapshot. If no snapshot is provided,
     * uses the most recently held snapshot from `saveSelection()`. If an explicit snapshot
     * is provided, it updates the editor's held snapshot.
     *
     * Success depends on snapshot freshness (stale snapshots may fail if document structure changed).
     * Restore operations do NOT consume the snapshot — only command execution consumes.
     * Calling `restoreSelection()` followed by a command is equivalent to a single command execution
     * with automatic selection restoration.
     *
     * @param {SelectionSnapshot} [snapshot] - Optional SelectionSnapshot to apply. If omitted, uses the most recently held snapshot.
     *
     * @returns {boolean} `true` if the snapshot was successfully applied; `false` if the snapshot was stale or no snapshot is available.
     *
     * @throws {EditorLifecycleError} Throws if the editor has been destroyed.
     *
     * @example
     * ```typescript
     * // Save selection before an async operation
     * const snapshot = editor.saveSelection();
     * console.log(snapshot.status); // 'pending'
     *
     * // Perform async work or other operations...
     * await someAsyncWork();
     *
     * // Restore selection
     * const restored = editor.restoreSelection(snapshot);
     * if (restored) {
     *   console.log('Selection restored successfully');
     * } else {
     *   console.log('Snapshot became stale, using last known position');
     * }
     * ```
     */
    public restoreSelection(snapshot?: SelectionSnapshot): boolean {
        if (this.isDestroyed) {
            throw new EditorLifecycleError('Editor has been destroyed');
        }
        return this.selectionManager.restore(snapshot);
    }

    /**
     * Enables or disables auto-save-on-blur. When enabled, the framework
     * subscribes to the internal FOCUS_LOST event and calls
     * `saveSelection()` automatically. Use this when toolbar buttons are
     * outside the editor and clicks would otherwise lose the selection.
     *
     * Calling this method updates the subscription immediately. Disabling
     * disposes the subscription; the currently held snapshot is unaffected.
     *
     * @param {boolean} enabled - Whether to auto-save the selection on every blur.
     * @returns {void}
     * @hidden
     */
    public setAutoSaveSelectionOnBlur(enabled: boolean): void {
        this.config.autoSaveSelectionOnBlur = !!enabled;
        if (this.blurSubscription) {
            this.blurSubscription.dispose();
            this.blurSubscription = null;
        }
        if (this.config.autoSaveSelectionOnBlur) {
            this.blurSubscription = this.eventBus.subscribe(
                FOCUS_LOST,
                (): void => {
                    try {
                        this.saveSelection();
                    } catch (saveError) {
                        // Already destroyed, or there is no selection to save.
                        this.diagnostics.warn('saveSelection on blur failed: ' + String(saveError));
                    }
                },
                SubscriberPriority.Normal
            );
        }
    }

    // ── Context-Aware Node Queries ────────────────────────────────────────────

    /**
     * Returns the currently selected atom node (for NodeSelection on an image,
     * horizontal rule, hard break, etc.).
     *
     * Returns null for any other selection shape (Text, Cell, Block, All).
     *
     * The returned node includes its live DOM element (if mounted) for toolbar
     * positioning.
     *
     * @returns {SelectedNode | null} Info for the selected atom, or null.
     *
     * @hidden
     */
    public getSelectedNode(): SelectedNode | null {
        try {
            const pmState: PMEditorState = this.integration.getState();
            const pmView: PMEditorView = this.integration.getView();
            return this.selectedNodeResolver.resolveSelectedNode(
                pmState.selection,
                pmState.doc,
                pmView
            );
        } catch {
            return null;
        }
    }

    /**
     * Returns all block-level nodes that intersect the current selection.
     *
     * For a cursor or single selection, returns a single block.
     * For a range spanning multiple blocks, returns all blocks in the range.
     *
     * Each returned node includes its live DOM element (if mounted) for toolbar
     * positioning.
     *
     * @returns {SelectedNode[]} Array of block nodes. Empty if destroyed or not mounted.
     */
    public getSelectedBlocks(): SelectedNode[] {
        try {
            const pmState: PMEditorState = this.integration.getState();
            const pmView: PMEditorView = this.integration.getView();
            return this.selectedNodeResolver.resolveSelectedBlocks(
                pmState.selection,
                pmState.doc,
                pmView
            );
        } catch {
            return [];
        }
    }

    /**
     * Returns the text content of the code block at the current selection.
     *
     * @returns {string} Plain text of the resolved code block, or '' if none exists / editor destroyed.
     *
     */
    public getCodeBlockContent(): string {
        try {
            const pmState: PMEditorState = this.integration.getState();
            return getCodeBlockContent(pmState);
        } catch {
            return '';
        }
    }

    /**
     * Returns all currently selected table cells (for CellSelection).
     *
     * For non-CellSelection, returns an empty array.
     * For a single cell (cursor or text range inside a cell) returns a
     * one-element array for that cell. For multi-cell selections, every
     * cell in the rectangular range is returned in row-major order.
     *
     * @returns {SelectedCell[]} Array of cell info. Empty for non-cell selections.
     */
    public getSelectedCells(): SelectedCell[] {
        try {
            const pmState: PMEditorState = this.integration.getState();
            const pmView: PMEditorView = this.integration.getView();
            // Derive the sync doc from the live PM state so cell paths line
            // up with the actual document tree the PM selection lives in.
            // Using the cached `currentDoc` (the initial doc) was returning
            // an empty array because cell paths resolved through the
            // resolver no longer matched any node in the stale tree.
            const syncDoc: DocumentRoot = DocumentMapper.fromPMDoc(pmState.doc);
            return this.selectedNodeResolver.resolveSelectedCells(
                pmState.selection,
                pmState.doc,
                pmView,
                syncDoc
            );
        } catch {
            return [];
        }
    }

    /**
     * Returns all leaf nodes (atom nodes with no children: image, horizontal rule,
     * hard break, etc.) within the current selection range.
     *
     * Each returned node includes its live DOM element (if mounted) for toolbar
     * positioning or bulk operations.
     *
     * @returns {SelectedNode[]} Array of leaf nodes. Empty if none are selected or destroyed.
     */
    public getSelectedLeafNodes(): SelectedNode[] {
        try {
            const pmState: PMEditorState = this.integration.getState();
            const pmView: PMEditorView = this.integration.getView();
            return this.selectedNodeResolver.resolveSelectedLeafNodes(
                pmState.selection,
                pmState.doc,
                pmView
            );
        } catch {
            return [];
        }
    }

    // ── Active Marks State (Toolbar Synchronization) ─────────────────────────

    /**
     * Returns the formatting marks and structural nodes relevant to the current selection.
     *
     * Marks are limited to those present at the selection start. A mark is
     * mixed when its attributes differ or it is absent from part of the range.
     * Structural wrapper nodes that do not represent toolbar context are omitted.
     *
     * @returns {SelectionContext} PM-free selection context, or an empty context
     * when the editor is destroyed or the selection cannot be resolved.
     */
    public getSelectionContext(): SelectionContext {
        try {
            const pmState: PMEditorState = this.integration.getState();
            return this.selectionContextResolver.resolve(pmState);
        } catch {
            return { marks: [], node: null };
        }
    }

    // ── Document Serialization ────────────────────────────────────────────────

    /**
     * Serializes the entire document to HTML.
     *
     * Uses the schema's parseDOM and serialization rules to generate valid HTML.
     * All extension node specs and mark specs contribute to serialization via their
     * `toDOM` specifications.
     *
     * @param {GetHtmlOptions} [options] - Optional export filters. With no argument the output is unchanged.
     * @returns {string} The HTML representation of the current document. Empty string on error.
     *
     * @example
     * ```typescript
     * const html = editor.getHtml();
     * console.log(html); // "<p>Hello <strong>world</strong></p>"
     * editor.getHtml({ excludeMarks: ['commentThread'] });
     * ```
     */
    public getHtml(options?: GetHtmlOptions): string {
        if (options && options.document !== undefined) {
            return this.serializeDocumentHtml(options.document, options);
        }
        try {
            const pmState: PMEditorState = this.integration.getState();
            const serializer: InstanceType<typeof PMDOMSerializer> = PMDOMSerializer.fromSchema(pmState.schema);
            const fragment: PMFragment = this.applyHtmlExclusions(pmState.doc.content, options);
            const domNode: unknown = serializer.serializeFragment(fragment);
            const container: HTMLElement = document.createElement('div');
            container.appendChild(domNode as Node);
            return container.innerHTML;
        } catch {
            return '';
        }
    }

    /**
     * Serializes a supplied `DocumentRoot` with the live schema without touching
     * the live editor: nothing is dispatched, and no state, selection, history,
     * plugin state or event changes.
     *
     * @param {DocumentRoot} root - Document to serialize.
     * @param {GetHtmlOptions} options - Export filters.
     * @returns {string} HTML of `root`.
     * @throws {EditorLifecycleError} When the editor is destroyed.
     * @throws {DeserializationError} When `root` is malformed, has no or another schemaVersion, or does not fit the schema.
     */
    private serializeDocumentHtml(root: DocumentRoot, options: GetHtmlOptions): string {
        const pmState: PMEditorState = this.integration.getState(); // throws EditorLifecycleError when destroyed
        const pmDoc: PMNode = this.toDetachedDoc(root, pmState.schema as PMSchema, 'getHtml({ document })');
        const serializer: InstanceType<typeof PMDOMSerializer> = PMDOMSerializer.fromSchema(pmState.schema);
        const fragment: PMFragment = this.applyHtmlExclusions(pmDoc.content, options);
        const container: HTMLElement = document.createElement('div');
        container.appendChild(serializer.serializeFragment(fragment) as unknown as Node);
        return container.innerHTML;
    }

    /**
     * Maps a supplied `DocumentRoot` to a detached document of the live schema.
     *
     * @param {DocumentRoot} root - Document to map.
     * @param {PMSchema} schema - Live schema.
     * @param {string} caller - Name used in error messages.
     * @returns {PMNode} Detached document.
     * @throws {DeserializationError} When `root` is malformed, has no or another schemaVersion, or does not fit the schema.
     */
    private toDetachedDoc(root: DocumentRoot, schema: PMSchema, caller: string): PMNode {
        if (root === null || typeof root !== 'object' || root.type !== 'document' || !Array.isArray(root.children)) {
            throw new DeserializationError(`${caller} expects a DocumentRoot.`);
        }
        // `schemaVersion` is required: a root without it cannot be checked, so it is refused rather than guessed.
        if (typeof root.schemaVersion !== 'number') {
            throw new DeserializationError(`${caller} expects a DocumentRoot with a numeric schemaVersion.`);
        }
        if (root.schemaVersion !== DOCUMENT_SCHEMA_VERSION) {
            throw new DeserializationError(
                `${caller} cannot use schemaVersion ${root.schemaVersion}; the editor uses ${DOCUMENT_SCHEMA_VERSION}.`
            );
        }
        try {
            const pmDoc: PMNode = DocumentMapper.toPMDoc(root, schema);
            pmDoc.check();
            return pmDoc;
        } catch (error) {
            throw new DeserializationError(
                `${caller} could not map the document to the editor schema.`,
                error instanceof Error ? error : new Error(String(error))
            );
        }
    }

    /**
     * Compares two documents and returns their differences, plus the newer document
     * rendered as HTML with every change marked.
     *
     * Pure: works on detached copies with the live schema. Nothing is dispatched, and
     * the live state, selection, history, plugin state and events do not change. Either
     * argument may be a snapshot's `document`, `editor.getDocument()` or any other `DocumentRoot`.
     *
     * @param {DocumentRoot} from - Older document.
     * @param {DocumentRoot} to - Newer document.
     * @param {CompareDocumentsOptions} [options] - Marks and attributes to ignore.
     * @returns {DocumentComparison} Ordered changes and annotated HTML.
     * @throws {EditorLifecycleError} When the editor is destroyed.
     * @throws {DeserializationError} When either document is malformed, has no or another schemaVersion, or does not fit the schema.
     *
     * @example
     * ```typescript
     * const result = editor.compareDocuments(oldSnapshot.document, editor.getDocument());
     * result.changes.forEach(c => console.log(c.kind, c.removedText, '->', c.text));
     * preview.innerHTML = result.html; // spans with data-vh-change / data-vh-kind
     * ```
     */
    public compareDocuments(from: DocumentRoot, to: DocumentRoot, options?: CompareDocumentsOptions): DocumentComparison {
        const pmState: PMEditorState = this.integration.getState(); // throws EditorLifecycleError when destroyed
        const schema: PMSchema = pmState.schema as PMSchema;
        const before: PMNode = this.toDetachedDoc(from, schema, 'compareDocuments(from)');
        const after: PMNode = this.toDetachedDoc(to, schema, 'compareDocuments(to)');
        return compareDocumentNodes(schema, before, after, options);
    }

    /**
     * Exports the editor content as HTML with matching CSS declarations applied as inline styles.
     * The output is wrapped in `.e-headless-editor` and `.ProseMirror` containers.
     *
     * Requires `inlineStylesExportExtension`; without it the method warns and resolves an empty string.
     * Uses the provided `stylesheets` or defaults to the bundled tailwind3 content styles when omitted.
     * `inlineCss` is applied after every stylesheet and overrides earlier styles.
     * Each entry may be CSS text or a URL or path to a stylesheet, which is fetched.
     *
     * The editor state and live DOM are not modified.
     *
     * @param {HtmlWithInlineStylesOptions} [options] - Options for applying CSS styles.
     * @param {string[]} [options.stylesheets] - Stylesheets as CSS text or URLs, applied in order.
     * @param {string} [options.inlineCss] - CSS text applied after every stylesheet.
     * @returns {Promise<string>} HTML with inline styles, or an empty string on invalid arguments, a styling error or when the extension is not registered.
     * @throws {Error} Rejects when a stylesheet URL cannot be loaded.
     *
     * @example
     * ```typescript
     * const html = await editor.getHtmlWithInlineStyles({
     *     stylesheets: ['https://cdn.example.com/content.css'],
     *     inlineCss: '.e-headless-editor h1 { color: teal }'
     * });
     * ```
     */
    public getHtmlWithInlineStyles(options?: HtmlWithInlineStylesOptions): Promise<string> {
        if (!this.inlineStylesExportRuntime) {
            this.diagnostics.warn('getHtmlWithInlineStyles() ignored: the inline styles export extension is not registered.');
            return Promise.resolve('');
        }
        let html: string;
        let editorElement: HTMLElement | undefined;
        try {
            html = this.getHtml();
            editorElement = this.integration.isMounted
                ? this.integration.getView().dom.parentElement || undefined
                : undefined;
        } catch {
            return Promise.resolve('');
        }
        return this.inlineStylesExportRuntime.getHtmlWithInlineStyles(html, options, editorElement);
    }

    /**
     * Returns a copy of a fragment with the requested marks removed and the
     * requested attributes reset to their schema defaults. The live document
     * is never modified. With no options the original fragment is returned.
     *
     * @param {PMFragment} fragment - Fragment to copy.
     * @param {GetHtmlOptions} [options] - Requested exclusions.
     * @returns {PMFragment} The original fragment, or a filtered copy.
     */
    private applyHtmlExclusions(fragment: PMFragment, options?: GetHtmlOptions): PMFragment {
        const excludeMarks: readonly string[] = options && options.excludeMarks ? options.excludeMarks : [];
        const excludeAttributes: readonly string[] = options && options.excludeAttributes ? options.excludeAttributes : [];
        if (excludeMarks.length === 0 && excludeAttributes.length === 0) {
            return fragment;
        }
        const children: PMNode[] = [];
        fragment.forEach((node: PMNode): void => {
            let next: PMNode = node;
            if (excludeAttributes.length > 0 && node.isText === false) {
                next = this.resetExcludedAttributes(node, excludeAttributes);
            }
            if (excludeMarks.length > 0 && next.marks.length > 0) {
                const kept: PMMark[] = next.marks.filter(
                    (mark: PMMark): boolean => excludeMarks.indexOf(mark.type.name) === -1
                );
                if (kept.length !== next.marks.length) {
                    next = next.mark(kept);
                }
            }
            if (next.isText === false && next.content.childCount > 0) {
                const content: PMFragment = this.applyHtmlExclusions(next.content, options);
                if (content !== next.content) {
                    next = next.copy(content);
                }
            }
            children.push(next);
        });
        return PMFragment.fromArray(children);
    }

    /**
     * Returns a copy of a node whose excluded attributes are back at their
     * schema default. Attributes without a schema default are left alone.
     *
     * @param {PMNode} node - Node to copy.
     * @param {string[]} excludeAttributes - Attribute names to reset.
     * @returns {PMNode} The original node, or a copy with defaults restored.
     */
    private resetExcludedAttributes(node: PMNode, excludeAttributes: readonly string[]): PMNode {
        const specAttrs: Record<string, { default?: unknown; hasDefault?: boolean }> | undefined = node.type.spec.attrs;
        if (!specAttrs) {
            return node;
        }
        const attrs: Record<string, unknown> = { ...node.attrs };
        let changed: boolean = false;
        for (let index: number = 0; index < excludeAttributes.length; index++) {
            const attrName: string = excludeAttributes[index as number];
            const attrSpec: { default?: unknown; hasDefault?: boolean } | undefined = specAttrs[attrName as string];
            // `hasDefault` exists only on ProseMirror's compiled attributes; the raw spec marks a default with `default`.
            // Global attributes contributed via `ExtensionConfig.globalAttributes()` keep the original
            // `GlobalAttributeSpec` shape, so we must check `'default' in attrSpec` to detect a default value.
            if (attrSpec && 'default' in attrSpec && attrs[attrName as string] !== attrSpec.default) {
                attrs[attrName as string] = attrSpec.default;
                changed = true;
            }
        }
        return changed ? node.type.create(attrs, node.content, node.marks) : node;
    }

    // ── Markdown Serialization ───────────────────────────────────────────────

    /**
     * Serializes the entire document to a Markdown string.
     *
     * Uses the Markderializer` (backed by
     * `prosemirror-markdown`) to convert the current ProseMirror document
     * to CommonMark text. Standard nodes (paragraph, heading, blockquote,
     * lists, code block, horizontal rule, image, hard break, table) and
     * standard marks (bold, italic, strikethrough, inline code, link) are
     * serialized natively. Custom Headless Editor nodes without a Markdown
     * representation (callout, collapsible, task list, inline image) are
     * preserved as inline HTML blocks so their content is not lost.
     *
     * Requires the Markdown extension to be registered on the editor. When
     * the Markdown extension is not loaded, an empty string is returned and
     * a diagnostic warning is emitted.
     *
     * @returns {string} The Markdown representation of the current document.
     *          Empty string on error or when the Markdown extension is absent.
     *
     * @example
     * ```typescript
     * const md = editor.getMarkdown();
     * console.log(md); // "# Hello\n\n- one\n- two\n"
     * ```
     */
    public getMarkdown(): string {
        if (!this.markdownRuntime) {
            this.diagnostics.warn('getMarkdown() ignored: the Markdown extension is not registered.');
            return '';
        }
        try {
            const pmState: PMEditorState = this.integration.getState();
            const serializer: { serialize: (node: PMNode, options?: unknown) => string } =
                this.markdownRuntime.createSerializer(pmState.schema as PMSchema);
            return serializer.serialize(pmState.doc);
        } catch (error) {
            this.diagnostics.warn(`getMarkdown() failed: ${String(error)}`);
            return '';
        }
    }

    /**
     * Replaces the entire document content with the supplied Markdown.
     *
     * The Markdown is parsed directly into a ProseMirror document by the
     * Markdown extension's `MarkdownParser` (backed by `prosemirror-markdown`)
     * — it is **not** round-tripped through HTML. Standard Markdown nodes
     * and marks are parsed into the Headless schema; unrecognised custom
     * blocks fall back to the schema's `parseDOM` rules where practical.
     *
     * Replacement uses the same single-transaction path as
     * {@link HeadlessEditor.setContent}: the view, plugins, and undo stack
     * are preserved; NodeViews are swapped by the normal PM view update;
     * `contentChanged` and `documentChanged` (action `'Replaced'`) fire
     * once; the replacement is a single undo step; the selection is reset
     * to the start of the new document.
     *
     * Requires the Markdown extension to be registered. When it is absent,
     * `false` is returned and a diagnostic warning is emitted — the
     * existing document is left untouched.
     *
     * @param {string} markdown - The Markdown source for the new document.
     *        An empty or whitespace-only string resets the document to a
     *        single empty paragraph.
     * @returns {boolean} `true` when the content was replaced; `false` when
     *          the Markdown could not be parsed, the Markdown extension is
     *          absent, or the editor is destroyed — the previous content is
     *          preserved in all failure cases.
     *
     * @example
     * ```typescript
     * editor.setMarkdown('# Getting Started\n\nThis is **bold** text.\n');
     * ```
     */
    public setMarkdown(markdown: string): boolean {
        if (!this.markdownRuntime) {
            this.diagnostics.warn('setMarkdown() ignored: the Markdown extension is not registered.');
            return false;
        }
        const pmState: PMEditorState = this.integration.getState(); // throws if destroyed

        if (typeof markdown !== 'string') {
            this.diagnostics.warn('setMarkdown() ignored: the markdown argument must be a string.');
            return false;
        }

        if (markdown.trim() === '') {
            return this.setEmptyDocument();
        }

        try {
            const parser: { parse: (text: string) => PMNode } =
                this.markdownRuntime.createParser(pmState.schema as PMSchema, {
                    // HTML blocks that match no schema node are dropped by
                    // the parser's fallback; surface the drop instead of
                    // losing custom-node content silently.
                    onHtmlFallbackDrop: (html: string): void => {
                        this.diagnostics.warn(
                            `setMarkdown(): the HTML block "${html.slice(0, 80)}" matched no ` +
                            'schema node and was dropped during import.'
                        );
                    }
                });
            const newPMDoc: PMNode = parser.parse(markdown);
            return this.replaceDocument(newPMDoc.content);
        } catch (error) {
            this.diagnostics.warn(
                `setMarkdown() failed to parse Markdown. Existing content preserved. Error: ${String(error)}`
            );
            return false;
        }

    }

    // ── Document Replacement ──────────────────────────────────────────────────

    /**
     * Runs the editor's full paste flow with the given content, as if it was pasted:
     * `transformPastedHTML` (security sanitizer, then the product `clipboard.transformHTML`
     * hook), block-container normalization, schema parsing with the selection context,
     * `transformPasted`, `handlePaste` (table cells, Markdown, extension handlers) and one
     * transaction tagged as a paste. Use it when the product handles the browser paste
     * event itself and still wants the editor's paste behaviour.
     *
     * The `ClipboardEvent` passed to `handlePaste` carries no clipboard data unless
     * `options.event` is given.
     *
     * @param {Object} options - Content to paste.
     * @param {string} [options.html] - HTML to paste.
     * @param {string} [options.text] - Plain text to paste (used when `html` is not given).
     * @param {boolean} [options.plain] - Paste as plain text: `text`, or the text of `html` when `text` is not given.
     * @param {ClipboardEvent} [options.event] - The original paste event, forwarded to `handlePaste`.
     * @returns {boolean} `true` when the paste was handled.
     *
     * @example
     * ```typescript
     * editor.paste({ html: '<div><p>Pasted</p></div>' });
     * editor.paste({ text: 'a\tb', plain: true });
     * ```
     */
    public paste(options: { html?: string; text?: string; plain?: boolean; event?: ClipboardEvent }): boolean {
        if (this.isDestroyed || !options || this.config.readOnly || !this.integration.isMounted) {
            return false;
        }
        const pmView: PMEditorView = this.integration.getView();
        const html: string = typeof options.html === 'string' ? options.html : '';
        let text: string = typeof options.text === 'string' ? options.text : '';
        if (!options.plain && html.trim()) {
            return pmView.pasteHTML(html, options.event);
        }
        if (!text && html.trim()) {
            // Plain paste with only HTML on the clipboard: use its text. DOMParser
            // documents are inert, so nothing in the HTML loads or runs.
            text = new DOMParser().parseFromString(html, 'text/html').body.textContent || '';
        }
        if (text) {
            return pmView.pasteText(text, options.event);
        }
        return false;
    }

    /**
     * Returns the selectors and attributes the schema's parse rules depend on (for
     * example `div[data-type="callout"]`, `span.e-video-inline`, a custom `div.e-note`).
     * Paste cleanup layers keep them on matching elements so these nodes survive a paste.
     *
     * @returns {Object} `selectors`: attribute- or class-qualified parse-rule selectors;
     *   `attributes`: per tag (`*` for any tag) the attribute names, including `class`, they use.
     */
    public getSchemaProtectedSelectors(): { selectors: string[]; attributes: { [tag: string]: string[] } } {
        const pmState: PMEditorState = this.integration.getState();
        return getSchemaProtectedSelectors(pmState.schema as PMSchema);
    }

    /**
     * Returns a short hash of the schema (node and mark names with their attributes).
     * Content copied from an editor carries it as `data-sf-schema`, so a paste can tell
     * that the clipboard comes from an editor with the same schema.
     *
     * @returns {string} The schema hash.
     */
    public getSchemaHash(): string {
        const pmState: PMEditorState = this.integration.getState();
        return computeSchemaHash(pmState.schema as PMSchema);
    }

    /**
     * Replaces the entire document content with the supplied HTML markup.
     *
     * The HTML is parsed through the same schema-driven pipeline used at
     * create-time (`EditorConfig.content`): every `parseDOM` rule contributed
     * by the loaded extensions is applied, then the parsed tree replaces the
     * current document body in **one transaction**.
 n the live editor state:
     * - Tha single transaction on the live editor state:
     * - The editor instance, PM view, plugins, and undo stack are preserved —
     *   no destroy/re-create, no remount.
     * - NodeViews for the old document are destroyed and NodeViews for the
     *   new document are created by the normal PM view update.
     * - `contentChanged` and `documentChanged` (action `'Replaced'`) fire once.
     * - The replacement is a single undo step; `undo()` restores the previous
     *   content.
     * - The selection is reset to the start of the new document.
     *
     * All-or-nothing: when parsing fails, a diagnostic warning is emitted, the
     * existing document and selection are left untouched, no events fire, and
     * `false` is returned.
     *
     * @param {string} html - The HTML markup for the new document. An empty or
     *        whitespace-only string resets the document to a single empty paragraph.
     * @returns {boolean} `true` when the content was replaced; `false` when the
     *          HTML could not be parsed and the previous content is preserved.
     *
     * @throws EditorLifecycleError When the editor is destroyed.
     *
     * @example
     * ```typescript
     * editor.setContent('<h1>New Title</h1><p>Fresh content.</p>');
     * editor.getHtml(); // "<h1>New Title</h1><p>Fresh content.</p>"
     * ```
     */
    public setContent(html: string): boolean {
        // Strict lifecycle check — matches getDocument()/saveSelection().
        const pmState: PMEditorState = this.integration.getState(); // throws if destroyed

        if (typeof html !== 'string') {
            this.diagnostics.warn('setContent() ignored: the html argument must be a string.');
            return false;
        }

        // Empty / whitespace-only input resets to a default empty document.
        if (html.trim() === '') {
            return this.setEmptyDocument();
        }

        try {
            const newRoot: DocumentRoot = parseHtmlToDocument(html, pmState.schema as PMSchema);
            // Convert once: DocumentRoot → PM doc, taking the body content.
            const newPMDoc: PMNode = DocumentMapper.toPMDoc(newRoot, pmState.schema as PMSchema);
            return this.replaceDocument(newPMDoc.content);
        } catch (error) {
            this.diagnostics.warn(
                `setContent() failed to parse HTML. Existing content preserved. Error: ${String(error)}`
            );
            return false;
        }
    }

    /**
     * Shared reset path for empty `setContent` input: converts the empty root
     * once and delegates to the replacement primitive.
     *
     * @returns {boolean} `true` when the transaction was dispatched.
     * @hidden
     */
    private setEmptyDocument(): boolean {
        try {
            const pmState: PMEditorState = this.integration.getState();
            const emptyPMDoc: PMNode = DocumentMapper.toPMDoc(this.buildEmptyRoot(), pmState.schema as PMSchema);
            return this.replaceDocument(emptyPMDoc.content);
        } catch (error) {
            this.diagnostics.warn(
                `setContent() failed to build the empty document. Existing content preserved. Error: ${String(error)}`
            );
            return false;
        }
    }

    /**
     * Replaces the entire document content with the supplied structured document.
     *
     * The structured tree replaces the current document body in **one
     * transaction**, with the same lifecycle guarantees as
     * {@link HeadlessEditor.setContent}: view/plugins/undo preserved, NodeViews
     * swapped by the normal PM view update, single undo step, selection reset
     * to document start.
     *
     * All-or-nothing: when the document is invalid (unknown node types,
     * unregistered marks), a diagnostic warning is emitted, the existing
     * document and selection are left untouched, no events fire, and `false`
     * is returned.
     *
     * @param {DocumentRoot} doc - The new document. The live root `id` is taken
     *        from the supplied document; child node ids are preserved when
     *        present and generated when absent.
     * @returns {boolean} `true` when the document was replaced; `false` when the
     *          payload was rejected and the previous content is preserved.
     *
     * @throws EditorLifecycleError When the editor is destroyed.
     *
     * @example
     * ```typescript
     * editor.setDocument({
     *     type: 'document', attrs: {}, marks: [],
     *     schemaVersion: 1,
     *     children: [{ type: 'paragraph', attrs: {}, marks: [], children: [] }]
     * });
     * ```
     */
    public setDocument(doc: DocumentRoot): boolean {
        // Strict lifecycle check — matches getDocument()/saveSelection().
        const pmState: PMEditorState = this.integration.getState(); // throws if destroyed

        if (doc === null || doc === undefined || typeof doc !== 'object') {
            this.diagnostics.warn('setDocument() ignored: the doc argument must be a DocumentRoot object.');
            return false;
        }

        try {
            // Convert once here (validating unknown node/mark types via the
            // NodeMapper throw), then hand the fragment to the shared
            // replacement primitive — no second conversion.
            const newPMDoc: PMNode = DocumentMapper.toPMDoc(doc, pmState.schema as PMSchema);
            return this.replaceDocument(newPMDoc.content);
        } catch (error) {
            this.diagnostics.warn(
                `setDocument() failed to map the supplied document. Existing content preserved. Error: ${String(error)}`
            );
            return false;
        }
    }

    /**
     * Core replacement primitive shared by `setContent`/`setDocument`.
     *
     * Swaps the document body in one transaction (`replaceWith(0, size, …)`) and
     * resets the selection to the start of the new document. Dispatching through
     * `IntegrationManager.dispatch` keeps every existing guarantee: history
     * records a single undo step, NodeView create/destroy happens in the PM
     * view update, the EventAggregator publishes `contentChanged` /
     * `documentChanged`, and the selection snapshot staleness hook runs.
     *
     * When the fragment cannot fit the root content rule, the mismatch is
     * detected up front (before any step is recorded) and reported as a warned
     * rejection leaving the previous document untouched.
     *
     * @param {PMFragment} newContent - The pre-converted PM content for the new
     *        document body (callers convert exactly once).
     * @returns {boolean} `true` when the transaction was dispatched.
     * @hidden
     */
    private replaceDocument(newContent: PMFragment): boolean {
        try {
            const pmState: PMEditorState = this.integration.getState();
            const tr: PMTransaction = pmState.tr;

            // Pre-validate the fragment against the root content rule BEFORE
            // recording any step. replaceWith alone cannot catch this: PM
            // node types constructed via create() skip content validation, so
            // an invalid fragment (e.g. empty children against block+) would
            // dispatch and corrupt the document.
            const contentMatch: { matchFragment: (f: PMFragment) => { validEnd: boolean } } =
                pmState.doc.type.contentMatch as never;
            if (!contentMatch.matchFragment(newContent).validEnd) {
                this.diagnostics.warn(
                    'Failed to replace document content: the new content does not match the root content rule. ' +
                    'Existing content preserved.'
                );
                return false;
            }

            // One ReplaceStep covering the full range [0, size].
            tr.replaceWith(0, pmState.doc.content.size, newContent);

            // Collapse the selection to the start of the new document. atStart
            // resolves a valid insertion point for every document shape
            // (including empty bodies) — a raw resolve(1) would throw on those.
            tr.setSelection(TextSelection.atStart(tr.doc));

            return this.integration.dispatch(tr);
        } catch (error) {
            this.diagnostics.warn(
                `Failed to replace document content. Existing content preserved. Error: ${String(error)}`
            );
            return false;
        }
    }

    /**
     * Builds a minimal empty root for empty-input resets. The PM conversion
     * happens in `replaceDocument`; this only supplies the seed shape.
     *
     * @returns {DocumentRoot} A single-empty-paragraph document root.
     * @hidden
     */
    private buildEmptyRoot(): DocumentRoot {
        return {
            type: 'document',
            schemaVersion: 1,
            attrs: {},
            marks: [],
            children: [
                {
                    type: 'paragraph',
                    attrs: {},
                    marks: [],
                    children: []
                }
            ]
        };
    }

    /**
     * Returns the plain-text content of the entire document.
     *
     * Strips all formatting and marks, returning only text content.
     *
     * @returns {string} The plain text of the document. Empty string on error.
     *
     * @example
     * ```typescript
     * const text = editor.getText();
     * console.log(text); // "Hello world"
     * ```
     */
    public getText(): string {
        try {
            const pmState: PMEditorState = this.integration.getState();
            return pmState.doc.textContent;
        } catch {
            return '';
        }
    }

    /**
     * Get attributes of the currently selected node.
     *
     * Returns node attributes only if a single node is selected (NodeSelection).
     * For other selection types (Text, Range, Cell), returns null.
     *
     * Use {@link getSelectionContext} to get attributes of active marks.
     *
     * @param {string} nodeName - Node type name to match (e.g., 'image', 'video', 'table')
     * @returns {Record<string, unknown> | null} Node attributes if a node of the specified type is selected; `null` otherwise
     *
     * @example
     * ```typescript
     * const imageAttrs = editor.getNodeAttributes('image');
     * if (imageAttrs) {
     *     console.log('Image src:', imageAttrs.src);
     * }
     * ```
     *
     * @hidden
     */
    public getNodeAttributes(nodeName: string): Record<string, unknown> | null {
        try {
            const selectedNode: SelectedNode | null = this.getSelectedNode();
            if (!selectedNode || selectedNode.node.type !== nodeName) {
                return null;
            }
            return selectedNode.node.attrs ?? {};
        } catch {
            return null;
        }
    }

    // ── Focus Management ──────────────────────────────────────────────────────

    /**
     * Programmatically focus the editor view.
     *
     * Useful for programmatic interaction when the editor loses focus (e.g., after
     * a toolbar button click). The focus is placed at the current selection position.
     *
     * @returns {void}
     *
     * @example
     * ```typescript
     * button.addEventListener('click', () => {
     *     editor.commands.toggleBold();
     *     editor.focusView();
     * });
     * ```
     */
    public focusView(): void {
        try {
            this.integration.focusView();
        } catch (focusError) {
            // Editor is destroyed or not mounted; surface it instead of swallowing.
            this.diagnostics.warn('focusView failed: ' + String(focusError));
        }
    }

    // ── Configuration Updates ─────────────────────────────────────────────────

    /**
     * Updates safe editor configuration properties after initialization.
     *
     * Only a subset of properties can be updated after mount. Structural properties
     * (document, content, extensions) require full re-initialization and cannot be changed.
     *
     * Supported properties:
     * - `readOnly` — Update editor editability (immediately reflected if mounted)
     * - `autofocus` — Update autofocus behavior (applies on next mount if unmounted)
     * - `autoSaveSelectionOnBlur` — Update blur selection auto-save
     * - `enableInputRules` — Update input rules enabled state
     * - `enableTabKey` — Update Tab / Shift+Tab keyboard behaviour enabled state
     * - `textDirection` — Update editor-level text direction (`'ltr' | 'rtl'`).
     *                     Sets the `dir` attribute on the editor's root DOM element.
     *                     Does not dispatch a ProseMirror transaction and does not
     *                     modify the document, selection, or undo history.
     *
     * Unsupported properties (structural, require re-init):
     * - `document`, `content`, `extensions`, `schema`
     *
     * @param {Partial<EditorConfig>} options - Configuration properties to update
     * @returns {void}
     *
     * @example
     * ```typescript
     * editor.setOptions({
     *     readOnly: true,
     *     autoSaveSelectionOnBlur: true
     * });
     * ```
     */
    public setOptions(options: Partial<EditorConfig>): void {
        // Whitelist of updateable properties
        const allowedKeys: Set<string> = new Set(['readOnly', 'autofocus', 'autoSaveSelectionOnBlur', 'enableInputRules', 'enableTabKey', 'shiftEnterKey', 'textDirection']);

        // Check for unsupported structural properties
        const unsupportedKeys: string[] = Object.keys(options).filter((key: string) =>
            !allowedKeys.has(key) && (options as Record<string, unknown>)[`${key}`] !== undefined);
        if (unsupportedKeys.length > 0) {
            this.diagnostics.warn(
                `setOptions() does not support updating: ${unsupportedKeys.join(', ')}. ` +
                'These are structural properties that require full re-initialization.'
            );
        }

        // Update readOnly
        if ('readOnly' in options && options.readOnly !== undefined) {
            const readOnly: boolean = !!options.readOnly;
            this.config.readOnly = readOnly;
            // Trigger view update if mounted — ProseMirror will call editable() which now reads updated config
            try {
                const pmState: PMEditorState = this.integration.getState();
                const pmView: PMEditorView = this.integration.getView();
                pmView.updateState(pmState);
            } catch (updateError) {
                // Editor is destroyed or not mounted; surface it instead of swallowing.
                this.diagnostics.warn('readOnly view update failed: ' + String(updateError));
            }
        }

        // Update autofocus
        if ('autofocus' in options && options.autofocus !== undefined) {
            this.config.autofocus = options.autofocus;
        }

        // Update autoSaveSelectionOnBlur
        if ('autoSaveSelectionOnBlur' in options && options.autoSaveSelectionOnBlur !== undefined) {
            this.setAutoSaveSelectionOnBlur(!!options.autoSaveSelectionOnBlur);
        }

        // Update enableInputRules
        if ('enableInputRules' in options && options.enableInputRules !== undefined) {
            this.config.enableInputRules = !!options.enableInputRules;
            // Note: Changing enableInputRules does not require view update as input rules
            // are evaluated during transaction dispatch; the updated config will be used on next input
        }

        // Update enableTabKey
        if ('enableTabKey' in options && options.enableTabKey !== undefined) {
            this.config.enableTabKey = !!options.enableTabKey;
            // Note: Changing enableTabKey does not require view update — the Tab
            // handler reads this flag on every keypress.
        }

        // Update shiftEnterKey. The hard break extension reads it on every keypress.
        if ('shiftEnterKey' in options && options.shiftEnterKey !== undefined) {
            this.config.shiftEnterKey = options.shiftEnterKey;
        }

        // Update textDirection. The supported values are 'ltr' | 'rtl';
        // an omitted property or explicit `undefined` is ignored, matching the
        // behaviour of every other option in setOptions. The default 'ltr' is
        // applied at mount time only.
        if ('textDirection' in options && options.textDirection !== undefined) {
            const newMode: 'ltr' | 'rtl' = options.textDirection;
            this.config.textDirection = newMode;
            this.applyTextDirection(newMode);
        }
    }
}

/**
 * Returns a ProseMirror clipboard parser that normalizes block containers in the
 * parsed clipboard DOM before delegating to the schema parser. The schema is read
 * on every paste, so a schema rebuilt by `setOptions` is used.
 *
 * @param {Function} getSchema - Returns the current editor schema.
 * @param {Object} [state] - Clipboard parsing state.
 * @param {boolean} [state.foreignHtml] - Indicates whether the source is foreign HTML.
 * @returns {PMDOMParser} Clipboard parser.
 * @hidden
 */
function createNormalizingClipboardParser(getSchema: () => PMSchema, state?: { foreignHtml: boolean }): PMDOMParser {
    return {
        parseSlice: (dom: Node, options?: Parameters<PMDOMParser['parseSlice']>[1]): PMSlice => {
            const schema: PMSchema = getSchema();
            if (dom && dom.nodeType === 1) {
                if (state) {
                    // ProseMirror marks content copied from an editor with `data-pm-slice`.
                    state.foreignHtml = !(dom as HTMLElement).querySelector('[data-pm-slice]');
                }
                normalizeBlockContainerDom(dom as HTMLElement, schema);
            }
            return PMDOMParser.fromSchema(schema).parseSlice(dom, options);
        }
    } as unknown as PMDOMParser;
}

/**
 * Limits the open depth of a pasted slice to paragraphs and block containers, so a
 * pasted wrapper (callout, blockquote, list, collapsible, task list) or a heading or
 * code block is inserted as a whole block instead of being opened and merged into the
 * target paragraph. Paragraphs stay open, so their text still joins the text around
 * the cursor. A slice whose open sides are already paragraphs or containers is
 * returned unchanged.
 *
 * @param {PMSlice} slice - Slice parsed from external HTML.
 * @returns {PMSlice} Slice with wrappers closed.
 * @hidden
 */
export function closeSliceAtWrappers(slice: PMSlice): PMSlice {
    const allowed: (side: 'firstChild' | 'lastChild', open: number) => number = (side: 'firstChild' | 'lastChild', open: number): number => {
        let depth: number = 0;
        let node: PMNode | null = slice.content[`${side}`];
        while (node && depth < open && (node.type.name === 'paragraph' || node.type.name === 'blockContainer')) {
            depth++;
            node = node[`${side}`];
        }
        return depth;
    };
    const openStart: number = allowed('firstChild', slice.openStart);
    const openEnd: number = allowed('lastChild', slice.openEnd);
    if (openStart === slice.openStart && openEnd === slice.openEnd) {
        return slice;
    }
    return new PMSlice(slice.content, openStart, openEnd);
}

/**
 * Returns a ProseMirror clipboard serializer that writes the schema hash on the first
 * copied element (`data-sf-schema`).
 *
 * @param {Function} getSchema - Returns the current editor schema.
 * @param {Function} [getClipboardAttributes] - Returns the clipboard-only attributes contributed per node name.
 * @returns {PMDOMSerializer} Clipboard serializer.
 * @hidden
 */
function createMarkingClipboardSerializer(
    getSchema: () => PMSchema,
    getClipboardAttributes?: () => ReadonlyMap<string, (attrs: Record<string, unknown>) => Record<string, string>> | undefined
): PMDOMSerializer {
    return {
        serializeFragment: (fragment: PMFragment, options?: { document?: Document }, target?: HTMLElement | DocumentFragment):
        HTMLElement | DocumentFragment => {
            const schema: PMSchema = getSchema();
            const result: HTMLElement | DocumentFragment =
                buildClipboardSerializer(schema, getClipboardAttributes ? getClipboardAttributes() : undefined)
                    .serializeFragment(fragment, options, target);
            const first: Node | null = result.firstChild;
            if (first && first.nodeType === 1) {
                (first as HTMLElement).setAttribute('data-sf-schema', computeSchemaHash(schema));
            }
            return result;
        }
    } as unknown as PMDOMSerializer;
}

/**
 * Builds the schema serializer, with each node that declares clipboard-only attributes writing them
 * on top of its normal `toDOM` output.
 *
 * @param {PMSchema} schema - Schema.
 * @param {ReadonlyMap} [extra] - Clipboard-only attribute writers by node name.
 * @returns {PMDOMSerializer} Serializer for the clipboard.
 * @hidden
 */
function buildClipboardSerializer(
    schema: PMSchema,
    extra?: ReadonlyMap<string, (attrs: Record<string, unknown>) => Record<string, string>>
): PMDOMSerializer {
    if (!extra || extra.size === 0) {
        return PMDOMSerializer.fromSchema(schema);
    }
    const nodes: Record<string, (node: PMNode) => unknown> =
        { ...PMDOMSerializer.nodesFromSchema(schema) } as Record<string, (node: PMNode) => unknown>;
    extra.forEach((write: (attrs: Record<string, unknown>) => Record<string, string>, name: string): void => {
        const original: ((node: PMNode) => unknown) | undefined = nodes[`${name}`];
        if (!original) {
            return;
        }
        nodes[`${name}`] = (node: PMNode): unknown => {
            const spec: unknown = original(node);
            const added: Record<string, string> = write(node.attrs as Record<string, unknown>);
            if (!Array.isArray(spec) || Object.keys(added).length === 0) {
                return spec;
            }
            const second: unknown = spec[1];
            const hasAttrs: boolean = typeof second === 'object' && second !== null && !Array.isArray(second) &&
                (second as { nodeType?: number }).nodeType === undefined;
            return hasAttrs
                ? [spec[0], { ...(second as Record<string, string>), ...added }, ...spec.slice(2)]
                : [spec[0], added, ...spec.slice(1)];
        };
    });
    return new PMDOMSerializer(nodes as never, PMDOMSerializer.marksFromSchema(schema));
}

/**
 * Computes a short, stable hash of a schema's node and mark names and attribute names.
 *
 * @param {PMSchema} schema - Schema.
 * @returns {string} Hash (base 36).
 * @hidden
 */
export function computeSchemaHash(schema: PMSchema): string {
    const parts: string[] = [];
    const nodes: string[] = Object.keys(schema.nodes).sort();
    for (let i: number = 0; i < nodes.length; i++) {
        parts.push('n:' + nodes[i as number] + '(' + Object.keys(schema.nodes[nodes[i as number]].spec.attrs || {}).sort().join(',') + ')');
    }
    const marks: string[] = Object.keys(schema.marks).sort();
    for (let i: number = 0; i < marks.length; i++) {
        parts.push('m:' + marks[i as number] + '(' + Object.keys(schema.marks[marks[i as number]].spec.attrs || {}).sort().join(',') + ')');
    }
    const text: string = parts.join(';');
    // FNV-1a (32-bit).
    let hash: number = 0x811c9dc5;
    for (let i: number = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash.toString(36);
}
