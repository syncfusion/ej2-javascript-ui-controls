// eslint-disable-next-line @typescript-eslint/triple-slash-reference
///<reference path='../common/base-model.d.ts'/>
import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Complex, ChildProperty } from '@syncfusion/ej2-base';
import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { Skeleton } from '@syncfusion/ej2-notifications';
import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';
import { RedactionSettings, redactValue } from '../common/redact';
import { el, setTokens } from '../common/dom';
import { renderIcon } from '../common/icons';
import { GenerativeUIFormat, GenerativeUIValidationMode, GenerativeUIRenderState, GenerativeUIPatchOperation } from './core';
import { GenerativeUIA2uiError, GenerativeUIA2uiState, GenerativeUIElement, GenerativeUIIssue, GenerativeUIPolicy } from './core';
import { GenerativeUIPropSchema, GenerativeUITree, a2uiToTree, applyPatchOps, detectFormat } from './core';
import { isComponentName, normalize, parsePayload, reduceA2ui, resolveBindings, validateProps } from './core';
import { resolveLimits, resolvePointer, resolveRenderState, setPointer } from './core';
import { A2UI_VERSION, a2uiErrorFor, evalCall, expandTemplates, fromA2ui } from './core';
import { APP_CATALOG_ID, CatalogRegistry, GenerativeUICatalog, GenerativeUICatalogComponent, GenerativeUICatalogContext } from './catalog';
import { GenerativeUICatalogFunction, GenerativeUICatalogHandle, GenerativeUICatalogInfo, GenerativeUIResolved, normalizeVersion } from './catalog';
import { GenerativeUIRendererPrimitiveModel, GenerativeUILimitsModel } from './generative-ui-renderer-model';

/**
 * Arguments of the `renderStateChange` event.
 */
export interface GenerativeUIRenderStateEventArgs {
    /**
     * The state before the change.
     */
    previousState: GenerativeUIRenderState;
    /**
     * The new state.
     */
    state: GenerativeUIRenderState;
}

/**
 * Arguments of the `retry` event, raised when Retry is clicked in the error panel.
 */
export interface GenerativeUIRetryEventArgs {
    /**
     * The current `errorText`.
     */
    errorText: string;
    /**
     * Set to `true` to cancel. The control never changes any property itself.
     */
    cancel: boolean;
}

/**
 * Arguments of the `nodeError` event, raised when a renderer throws or returns a non-element.
 */
export interface GenerativeUINodeErrorEventArgs {
    /**
     * The element id of the node.
     */
    nodeId: string;
    /**
     * The catalog type of the node.
     */
    componentType: string;
    /**
     * The error. The stack is never passed to a template.
     */
    error: Error;
}

/**
 * Arguments of the `action` event.
 */
export interface GenerativeUIActionEventArgs {
    /**
     * The action name.
     */
    action: string;
    /**
     * The component event that triggered it.
     */
    eventName: string;
    /**
     * The element id of the node.
     */
    nodeId: string;
    /**
     * The catalog type of the node.
     */
    componentType: string;
    /**
     * The action params, with bindings resolved.
     */
    params: Object;
    /**
     * The redacted data model.
     */
    data: Object;
    /**
     * The A2UI `action` message in the shape of the surface's version; A2UI surfaces only.
     */
    a2uiMessage?: object;
    /**
     * Set to `true` to cancel.
     */
    cancel: boolean;
}

/**
 * Arguments of the `dataChange` event.
 */
export interface GenerativeUIDataChangeEventArgs {
    /**
     * The JSON Pointer of the changed value.
     */
    path: string;
    /**
     * The new value.
     */
    value: Object;
    /**
     * The value before the change.
     */
    previousValue: Object;
    /**
     * The element id of the node that changed it.
     */
    nodeId: string;
    /**
     * Set to `true` to cancel.
     */
    cancel: boolean;
}

/**
 * Arguments of the `validationComplete` event.
 */
export interface GenerativeUIValidationEventArgs {
    /**
     * `true` when no issue has severity `Error`.
     */
    valid: boolean;
    /**
     * Every issue.
     */
    issues: GenerativeUIIssue[];
    /**
     * The number of nodes in the validated tree.
     */
    nodeCount: number;
    /**
     * The A2UI error objects, for A2UI payloads.
     */
    a2uiErrors?: object[];
}

/**
 * Limits applied before and during rendering.
 */
export class GenerativeUILimits extends ChildProperty<GenerativeUILimits> {
    /**
     * The longest accepted string payload, in UTF-16 code units.
     *
     * @default 262144
     */
    @Property(262144)
    public maxPayloadBytes: number;

    /**
     * The most elements a payload may have, including template expansions.
     *
     * @default 500
     */
    @Property(500)
    public maxNodes: number;

    /**
     * The deepest nesting.
     *
     * @default 16
     */
    @Property(16)
    public maxDepth: number;

    /**
     * The most children of one node.
     *
     * @default 100
     */
    @Property(100)
    public maxChildren: number;

    /**
     * The longest string value; a longer string is cut with an ellipsis.
     *
     * @default 4000
     */
    @Property(4000)
    public maxStringLength: number;
}

/**
 * The context handed to the `render` function of a registered component.
 */
export interface GenerativeUIRenderContext {
    /**
     * The element id of the node.
     */
    nodeId: string;
    /**
     * The registered component name.
     */
    type: string;
    /**
     * The validated, binding-resolved, read-only props.
     */
    props: { [name: string]: Object };
    /**
     * A container with the rendered children.
     */
    children: HTMLElement;
    /**
     * Raises a component event; only names in `definition.events` are accepted.
     */
    emit: (eventName: string, payload?: Object) => void;
    /**
     * Writes a two-way value for a bound prop.
     */
    setValue: (propName: string, value: Object) => void;
    /**
     * Creates an element; text is written with `textContent`.
     */
    createElement: (tag: string, options?: { className?: string; text?: string; attrs?: { [key: string]: string } }) => HTMLElement;
    /**
     * The locale of the control.
     */
    locale: string;
    /**
     * Whether the control renders right-to-left.
     */
    enableRtl: boolean;
}

/**
 * The definition of a component an application registers.
 */
export interface GenerativeUIComponentDefinition {
    /**
     * The prop schemas.
     */
    props?: { [name: string]: GenerativeUIPropSchema };
    /**
     * The event names the component may emit.
     */
    events?: string[];
    /**
     * Whether the component accepts children. Default `false`.
     */
    acceptsChildren?: boolean;
    /**
     * Builds the element. Registered components are trusted application code.
     */
    render: (context: GenerativeUIRenderContext) => HTMLElement;
}

// Properties by how much work a change needs, cheapest first: only the status and fallbacks, only the bound values, the
// payload normalized again, or the payload read again.
const LEVELS: RefreshLevel[] = ['render', 'data', 'normalize', 'load'];
const LOAD_PROPS: string[] = ['payload', 'format', 'a2uiSurfaceId', 'a2uiCatalogIds', 'a2uiVersions'];
const NORMALIZE_PROPS: string[] = ['allowedActions', 'validationMode', 'limits', 'allowDataImageUrls'];
const RENDER_PROPS: string[] = ['errorText', 'redactionSettings', 'enableRtl', 'locale', 'unsupportedTemplate', 'nodeErrorTemplate'];

// Properties that only change a status panel.
const PANEL_PROPS: string[] = ['showIssueDetails', 'showRetry', 'errorIconCss', 'warningIconCss', 'retryIconCss', 'emptyTemplate',
    'loadingTemplate', 'errorTemplate', 'invalidTemplate'];

// Codes that make a node render the node error boundary in Lenient mode.
const NODE_ERROR_CODES: string[] = ['requiredProp', 'schema'];

type RefreshLevel = 'render' | 'data' | 'normalize' | 'load';

interface RenderedNode {
    id: string;
    type: string;
    catalogId: string;
    catalogVersion: number;
    signature: string;
    handle: GenerativeUICatalogHandle;
    element: HTMLElement;
    childEls: HTMLElement[];
    abort: AbortController;
}

interface FallbackEntry {
    signature: string;
    element: HTMLElement;
    childEls: HTMLElement[];
    template: string | Function;
}

interface PendingSkeleton {
    element: HTMLElement;
    skeleton: Skeleton;
    host: HTMLElement;
}

interface WorkingTree {
    root: string;
    elements: { [id: string]: Object };
    data: Object;
}

interface Analysis {
    parsed: Object;
    working: WorkingTree;
    data: Object;
    issues: GenerativeUIIssue[];
    format: string;
    parseFailed: boolean;
    a2ui: GenerativeUIA2uiState;
    templates: { [parentId: string]: { path: string; componentId: string } };
}

interface BuildInput {
    working: WorkingTree;
    issues: GenerativeUIIssue[];
    format: string;
    templates: { [parentId: string]: { path: string; componentId: string } };
    surfaceId: string;
    catalogId: string;
}

// The typings of this build do not include ResizeObserver.
interface ResizeObserverEntry {
    contentRect: { width: number };
}

declare class ResizeObserver {
    public constructor(callback: (entries: ResizeObserverEntry[]) => void);
    public observe(target: Element): void;
    public disconnect(): void;
}

/**
 * The GenerativeUIRenderer primitive renders untrusted element-tree and A2UI (v1.0 and v0.9.1) payloads with the
 * components an application registers. It ships no component: the application supplies catalogs (`registerCatalog`) or
 * single components (`registerComponent`), and the control owns the reading, validation, sanitization, data binding,
 * actions, render states and fallbacks. It is a controlled control: the application sets `payload`, `data`,
 * `streaming` and `errorText`.
 * ```html
 * <div id="ui"></div>
 * ```
 * ```typescript
 * <script>
 *   var ui = new GenerativeUIRendererPrimitive({
 *     payload: { root: 't', elements: { t: { type: 'Note', props: { text: 'Hello' } } } }
 *   });
 *   ui.registerComponent('Note', { props: { text: { type: 'string' } }, render: function (c) {
 *     return c.createElement('p', { text: c.props.text });
 *   } });
 *   ui.appendTo('#ui');
 * </script>
 * ```
 */
@NotifyPropertyChanges
export class GenerativeUIRendererPrimitive extends PrimitiveBase implements INotifyPropertyChanged {
    /**
     * The payload: an element tree, an A2UI message or message array (v1.0 or v0.9.1), or the JSON text of either.
     *
     * @default null
     */
    @Property(null)
    public payload: object | object[] | string;

    /**
     * The payload format. `Auto` detects it.
     *
     * @isenumeration true
     * @default 'Auto'
     * @asptype GenerativeUIFormat
     */
    @Property('Auto')
    public format: GenerativeUIFormat;

    /**
     * The data model. Bound props read from it; it wins over the payload's own `data`.
     *
     * @default null
     */
    @Property(null)
    public data: object;

    /**
     * Whether more patches are coming. Pending children render skeletons while it is `true`.
     *
     * @default false
     */
    @Property(false)
    public streaming: boolean;

    /**
     * An application-level failure, such as a broken stream. A value puts the control in the `Error` state.
     *
     * @default ''
     */
    @Property('')
    public errorText: string;

    /**
     * The A2UI surface id this control renders. Empty accepts the first surface seen.
     *
     * @default ''
     */
    @Property('')
    public a2uiSurfaceId: string;

    /**
     * The accepted A2UI catalog ids. An empty list accepts every registered catalog.
     *
     * @default []
     */
    @Property([])
    public a2uiCatalogIds: string[];

    /**
     * The accepted A2UI protocol versions: `'0.9.1'` and `'1.0'`.
     *
     * @default ['0.9.1', '1.0']
     */
    @Property(['0.9.1', '1.0'])
    public a2uiVersions: string[];

    /**
     * The action names that may be wired. By default no action is wired.
     *
     * @default []
     */
    @Property([])
    public allowedActions: string[];

    /**
     * `Lenient` keeps the rest of the surface when a node fails; `Strict` rejects the whole payload on any error.
     *
     * @isenumeration true
     * @default 'Lenient'
     * @asptype GenerativeUIValidationMode
     */
    @Property('Lenient')
    public validationMode: GenerativeUIValidationMode;

    /**
     * The limits applied to a payload.
     *
     * @default {}
     */
    @Complex<GenerativeUILimitsModel>({}, GenerativeUILimits)
    public limits: GenerativeUILimitsModel;

    /**
     * Whether a `url` prop may be a raster `data:image` URL.
     *
     * @default false
     */
    @Property(false)
    public allowDataImageUrls: boolean;

    /**
     * Redaction applied to data handed to templates and events.
     *
     * @default null
     */
    @Property(null)
    public redactionSettings: RedactionSettings;

    /**
     * The accessible name of the region. Empty uses the localized "Generated content".
     *
     * @default ''
     */
    @Property('')
    public title: string;

    /**
     * Whether the Invalid panel lists the issues.
     *
     * @default true
     */
    @Property(true)
    public showIssueDetails: boolean;

    /**
     * Whether the Error panel has a Retry button.
     *
     * @default true
     */
    @Property(true)
    public showRetry: boolean;

    /**
     * CSS classes of an icon font for the error icon. Empty uses the built-in SVG.
     *
     * @default ''
     */
    @Property('')
    public errorIconCss: string;

    /**
     * CSS classes of an icon font for the warning icon. Empty uses the built-in SVG.
     *
     * @default ''
     */
    @Property('')
    public warningIconCss: string;

    /**
     * CSS classes of an icon font for the Retry icon. Empty uses the built-in SVG.
     *
     * @default ''
     */
    @Property('')
    public retryIconCss: string;

    /**
     * A template for the Empty panel.
     *
     * @default null
     * @aspType string
     */
    @Property(null)
    public emptyTemplate: string | Function;

    /**
     * A template for the Loading panel.
     *
     * @default null
     * @aspType string
     */
    @Property(null)
    public loadingTemplate: string | Function;

    /**
     * A template for the Error panel.
     *
     * @default null
     * @aspType string
     */
    @Property(null)
    public errorTemplate: string | Function;

    /**
     * A template for the Invalid panel.
     *
     * @default null
     * @aspType string
     */
    @Property(null)
    public invalidTemplate: string | Function;

    /**
     * A template for an unsupported component.
     *
     * @default null
     * @aspType string
     */
    @Property(null)
    public unsupportedTemplate: string | Function;

    /**
     * A template for a node that could not be displayed.
     *
     * @default null
     * @aspType string
     */
    @Property(null)
    public nodeErrorTemplate: string | Function;

    /**
     * Raised once the control is created.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Object>;

    /**
     * Raised when a wired trigger fires. Cancelable.
     *
     * @event action
     */
    @Event()
    public action: EmitType<GenerativeUIActionEventArgs>;

    /**
     * Raised before an input writes to the data model. Cancelable.
     *
     * @event dataChange
     */
    @Event()
    public dataChange: EmitType<GenerativeUIDataChangeEventArgs>;

    /**
     * Raised when a payload has been validated.
     *
     * @event validationComplete
     */
    @Event()
    public validationComplete: EmitType<GenerativeUIValidationEventArgs>;

    /**
     * Raised after the render state changes.
     *
     * @event renderStateChange
     */
    @Event()
    public renderStateChange: EmitType<GenerativeUIRenderStateEventArgs>;

    /**
     * Raised when a node renderer throws or returns something that is not an element.
     *
     * @event nodeError
     */
    @Event()
    public nodeError: EmitType<GenerativeUINodeErrorEventArgs>;

    /**
     * Raised when Retry is clicked in the Error panel. Cancelable. The control never changes a property itself.
     *
     * @event retry
     */
    @Event()
    public retry: EmitType<GenerativeUIRetryEventArgs>;

    /**
     * Constructor for creating the GenerativeUIRenderer primitive.
     *
     * @param {GenerativeUIRendererPrimitiveModel} options - The GenerativeUIRenderer model.
     * @param {string | HTMLElement} element - The element or selector to render the control on.
     */
    public constructor(options?: GenerativeUIRendererPrimitiveModel, element?: string | HTMLElement) {
        super(options, element);
    }

    private idPrefix: string;
    private surfaceEl: HTMLElement;
    private statusEl: HTMLElement;
    private rendered: Map<string, RenderedNode>;
    private pending: Map<string, PendingSkeleton>;
    private skeletons: Skeleton[];
    private retryButton: Button;
    private retryEl: HTMLElement;
    private tree: GenerativeUITree;
    private working: WorkingTree;
    private payloadData: Object;
    private parsedPayload: Object;
    private parsedFormat: string;
    private parseFailed: boolean;
    private loadIssues: GenerativeUIIssue[];
    private issues: GenerativeUIIssue[];
    private nodeIssues: Map<string, GenerativeUIIssue[]>;
    private currentState: GenerativeUIRenderState;
    private currentFormat: string;
    private custom: Map<string, GenerativeUIComponentDefinition>;
    private registry: CatalogRegistry;
    private catalogVersion: Map<string, number>;
    private warned: { [key: string]: boolean };
    private surfaceCatalog: string;
    private uncontrolled: Map<string, Object>;
    private activation: boolean;
    private resizeObserver: ResizeObserver;
    private size: string;
    private breakpoints: { compact: number; medium: number };
    private a2uiState: GenerativeUIA2uiState;
    private templates: { [parentId: string]: { path: string; componentId: string } };
    private timers: number[];
    private createdIds: string[];
    private updatedIds: string[];
    private parentOf: Map<string, string>;
    private motion: number;
    private swapping: PendingSkeleton[];
    private frame: number;
    private appData: Object;
    private edits: { pointer: string; value: Object }[];
    private fallbacks: Map<string, FallbackEntry>;
    private fallbackSeen: Map<string, boolean>;
    private frameWidth: number;

    /**
     * Returns the component name.
     *
     * @returns {string} `generativeui`.
     * @private
     */
    protected getComponentName(): string {
        return 'generativeui';
    }

    /**
     * Returns the default English strings of the `generativeui` L10n namespace.
     *
     * @returns {Object} The strings by key.
     * @private
     */
    protected defaultLocale(): { [key: string]: string } {
        return {
            regionLabel: 'Generated content',
            empty: 'No content yet.',
            loading: 'Loading content',
            contentReady: 'Content ready',
            invalidTitle: 'This content could not be displayed.',
            invalidAnnouncement: 'Content couldn\'t be displayed',
            issueCode: 'Code',
            issueNode: 'Node',
            issuePath: 'Path',
            issueMessage: 'Message',
            unsupported: 'Unsupported component: {type}',
            nodeError: 'This part couldn\'t be displayed.',
            retry: 'Retry',
            showData: 'Show data',
            hideData: 'Hide data',
            submit: 'Submit',
            brokenImage: 'Image could not be loaded',
            unsupportedVersion: 'Unsupported A2UI version {version}. This control supports {supported}.',
            chartCategory: 'Category'
        };
    }

    /**
     * The current render state.
     *
     * @returns {GenerativeUIRenderState} `Empty`, `Loading`, `Partial`, `Ready`, `Invalid` or `Error`.
     */
    public get renderState(): GenerativeUIRenderState {
        return this.currentState || 'Empty';
    }

    /**
     * Registers one application component. The control wraps it as a component of the application catalog, so it goes
     * through the same contract, validation, security and fallbacks as a component of a catalog. The control registers
     * no component by itself.
     *
     * @param {string} name - The component name, `/^[A-Z][A-Za-z0-9_]{0,63}$/`.
     * @param {GenerativeUIComponentDefinition} definition - The props schema, events and `render` function.
     * @param {boolean} replace - `true` to replace a component that is already registered.
     * @returns {void}
     */
    public registerComponent(name: string, definition: GenerativeUIComponentDefinition, replace?: boolean): void {
        if (!isComponentName(name)) {
            throw new Error('A component name must match /^[A-Z][A-Za-z0-9_]{0,63}$/.');
        }
        if (this.custom.has(name) && !replace) {
            throw new Error('"' + name + '" is already registered; pass replace: true to replace it.');
        }
        if (!definition || typeof definition.render !== 'function') {
            throw new Error('A component definition needs a render function.');
        }
        this.custom.set(name, definition);
        this.syncApp();
        this.bumpCatalog(APP_CATALOG_ID);
        this.refreshSurface('normalize', true);
    }

    /**
     * Removes a registered component. Its nodes show the unsupported fallback.
     *
     * @param {string} name - The component name.
     * @returns {void}
     */
    public unregisterComponent(name: string): void {
        if (this.custom.delete(name)) {
            this.syncApp();
            this.bumpCatalog(APP_CATALOG_ID);
            this.refreshSurface('normalize', true);
        }
    }

    /**
     * Returns the names of the components registered with `registerComponent`.
     *
     * @returns {string[]} The names.
     */
    public getRegisteredComponents(): string[] {
        const names: string[] = [];
        this.custom.forEach((definition: GenerativeUIComponentDefinition, name: string): void => {
            names.push(name);
        });
        return names;
    }

    /**
     * Registers a catalog: the components (and functions) an A2UI payload may use. The control calls `mount` of a
     * component to show a node.
     *
     * @param {GenerativeUICatalog} catalog - The catalog: `{ id, versions, components, functions? }`.
     * @param {boolean} replace - `true` to replace a catalog with the same id; its components are created again.
     * @returns {void}
     */
    public registerCatalog(catalog: GenerativeUICatalog, replace: boolean = false): void {
        this.registry.register(catalog, replace);
        this.bumpCatalog(catalog.id);
        this.refreshSurface('load', true);
    }

    /**
     * Removes a catalog. Its nodes show the unsupported fallback or the Invalid state.
     *
     * @param {string} id - The catalog id.
     * @returns {void}
     */
    public unregisterCatalog(id: string): void {
        if (this.registry.unregister(id)) {
            this.bumpCatalog(id);
            this.refreshSurface('load', true);
        }
    }

    /**
     * Returns the registered catalogs.
     *
     * @returns {GenerativeUICatalogInfo[]} The id, versions, component names and function names of each catalog.
     */
    public getRegisteredCatalogs(): GenerativeUICatalogInfo[] {
        return this.registry.list();
    }

    /**
     * Describes what this control accepts, to send to an agent with the first message.
     *
     * @param {string} version - `'1.0'` (default) or `'0.9.1'`.
     * @returns {Object} For v1.0 `{ a2uiRendererCapabilities: { '1.0': { supportedCatalogIds, inlineCatalogs? } } }`, for v0.9.1
     * `{ a2uiClientCapabilities: { 'v0.9.1': { ... } } }`. A new object on every call.
     */
    public getA2uiCapabilities(version: string = '1.0'): object {
        const known: string = normalizeVersion(String(version));
        if (!known || (this.a2uiVersions || []).indexOf(known) === -1) {
            throw new Error('A2UI version "' + String(version) + '" is not accepted by this control.');
        }
        const accepted: GenerativeUICatalog[] = this.registry.all().filter((catalog: GenerativeUICatalog): boolean =>
            catalog.versions.indexOf(known) !== -1 && (!this.a2uiCatalogIds || !this.a2uiCatalogIds.length ||
            this.a2uiCatalogIds.indexOf(catalog.id) !== -1));
        const entry: { supportedCatalogIds: string[]; inlineCatalogs?: object[] } = {
            supportedCatalogIds: accepted.map((catalog: GenerativeUICatalog): string => catalog.id)
        };
        const inline: object[] = accepted.filter((catalog: GenerativeUICatalog): boolean => !!catalog.schema)
            .map((catalog: GenerativeUICatalog): object => JSON.parse(JSON.stringify(catalog.schema)));
        if (inline.length) {
            entry.inlineCatalogs = inline;
        }
        const result: { [key: string]: Object } = {};
        if (known === '1.0') {
            result.a2uiRendererCapabilities = { '1.0': entry };
        } else {
            result.a2uiClientCapabilities = { 'v0.9.1': entry };
        }
        return result;
    }

    private bumpCatalog(id: string): void {
        this.catalogVersion.set(id, (this.catalogVersion.get(id) || 0) + 1);
    }

    /**
     * Wraps every component of `registerComponent` as a component of the application catalog.
     *
     * @returns {void}
     */
    private syncApp(): void {
        const components: { [name: string]: GenerativeUICatalogComponent } = {};
        this.custom.forEach((definition: GenerativeUIComponentDefinition, name: string): void => {
            components[name as string] = this.wrapComponent(definition);
        });
        this.registry.setApp(components);
    }

    private wrapComponent(definition: GenerativeUIComponentDefinition): GenerativeUICatalogComponent {
        return {
            props: definition.props || {}, events: definition.events || [],
            mount: (host: HTMLElement, context: GenerativeUICatalogContext): GenerativeUICatalogHandle => {
                let output: HTMLElement = null;
                const build: (next: GenerativeUICatalogContext) => void = (next: GenerativeUICatalogContext): void => {
                    const container: HTMLElement = el('div', { className: 'e-generativeui-custom-children' });
                    for (const child of definition.acceptsChildren ? next.children : []) {
                        container.appendChild(child);
                    }
                    const render: GenerativeUIRenderContext = {
                        nodeId: next.nodeId, type: next.type, props: next.props, children: container, emit: next.emit,
                        setValue: next.setValue,
                        createElement: (tag: string, options?: { className?: string; text?: string; attrs?: { [key: string]: string } }):
                        HTMLElement => el(tag, options),
                        locale: next.locale, enableRtl: next.enableRtl
                    };
                    const created: HTMLElement = definition.render(render);
                    if (!(created instanceof HTMLElement)) {
                        throw new Error('The renderer of ' + next.type + ' did not return an element.');
                    }
                    if (output && output.parentNode === host) {
                        host.replaceChild(created, output);
                    } else {
                        host.appendChild(created);
                    }
                    output = created;
                };
                build(context);
                return {
                    update: build,
                    destroy: (): void => {
                        if (output && output.parentNode) {
                            output.parentNode.removeChild(output);
                        }
                        output = null;
                    }
                };
            }
        };
    }

    /**
     * Validates a payload (the `payload` property when omitted) without rendering it.
     *
     * @param {Object} payload - A payload to check.
     * @returns {GenerativeUIIssue[]} The issues.
     */
    public validate(payload?: object | object[] | string): GenerativeUIIssue[] {
        if (payload === undefined) {
            // The issues of the rendered payload: those of reading and normalizing it, and those raised while rendering it.
            return this.issues.slice();
        }
        const analysis: Analysis = this.analyze(payload);
        return this.build(this.inputOf(analysis)).issues;
    }

    /**
     * Applies JSON-Patch style operations to the element tree and re-renders only the nodes they affect. A
     * failing operation is skipped and reported.
     *
     * @param {GenerativeUIPatchOperation[]} ops - The operations, applied in order.
     * @returns {GenerativeUIIssue[]} The issues of the skipped operations.
     */
    public applyPatch(ops: GenerativeUIPatchOperation[]): GenerativeUIIssue[] {
        if (this.currentFormat === 'a2ui') {
            return [{ code: 'format', severity: 'Error', message: 'An A2UI surface is updated with A2UI messages, not patches.' }];
        }
        const base: WorkingTree = this.working || { root: '', elements: {}, data: this.layered({}) };
        const result: { tree: GenerativeUITree; issues: GenerativeUIIssue[] } = applyPatchOps(
            { root: base.root, elements: base.elements as { [id: string]: GenerativeUIElement }, data: base.data }, ops,
            resolveLimits(this.limits));
        this.working = { root: result.tree.root, elements: result.tree.elements as { [id: string]: Object }, data: result.tree.data };
        this.parsedFormat = 'elements';
        this.loadIssues = [];
        this.parseFailed = false;
        this.refreshSurface('normalize', true);
        return result.issues;
    }

    /**
     * Applies A2UI messages (v1.0 or v0.9.1), in order, to the current surface and re-renders only the nodes they change. A
     * rejected message leaves the surface as it was and is reported.
     *
     * @param {Object[]} messages - The A2UI messages.
     * @returns {GenerativeUIIssue[]} The issues of the skipped messages.
     */
    public applyA2uiMessages(messages: object[]): GenerativeUIIssue[] {
        if (this.currentFormat && this.currentFormat !== 'a2ui') {
            return [{ code: 'format', severity: 'Error', message: 'An element tree is updated with patches, not A2UI messages.' }];
        }
        let state: GenerativeUIA2uiState = this.a2uiState;
        const issues: GenerativeUIIssue[] = [];
        for (const message of Array.isArray(messages) ? messages : [messages]) {
            const reduced: { state: GenerativeUIA2uiState; issues: GenerativeUIIssue[] } = fromA2ui(state, message, this.policy());
            state = reduced.state;
            issues.push(...this.localizeIssues(reduced.issues));
        }
        this.adoptA2ui(state);
        this.refreshSurface('normalize', true);
        return issues;
    }

    /**
     * The effective data model: the payload's own data, under the application's `data`, under the edits the user made.
     *
     * @param {Object} payloadData - The data of the payload or the A2UI surface.
     * @returns {Object} The effective data.
     */
    private layered(payloadData: Object): Object {
        let merged: Object = mergeData(payloadData, this.appData);
        for (const edit of this.edits) {
            merged = setPointer(merged, edit.pointer, edit.value);
        }
        return merged;
    }

    private adoptA2ui(state: GenerativeUIA2uiState): void {
        this.loadIssues = [];
        this.parseFailed = false;
        this.a2uiState = state;
        const built: GenerativeUITree = a2uiToTree(state);
        this.templates = collectTemplates(built.elements);
        this.payloadData = built.data;
        if (state.deleted) {
            this.working = null;
            this.parsedPayload = null;
            this.parsedFormat = '';
            return;
        }
        this.working = { root: built.root, elements: built.elements as { [id: string]: Object }, data: this.layered(built.data) };
        this.parsedPayload = this.parsedPayload || this.working;
        this.parsedFormat = 'a2ui';
    }

    private localizeIssues(issues: GenerativeUIIssue[]): GenerativeUIIssue[] {
        for (const item of issues) {
            if (item.code === 'a2uiVersion') {
                const match: RegExpExecArray = /A2UI (?:v([0-9.]+)|version "([^"]*)")/.exec(item.message);
                const version: string = match ? (match[1] ? 'v' + match[1] : match[2]) : '';
                item.message = this.getLocaleString('unsupportedVersion').replace('{version}', version)
                    .replace('{supported}', 'v' + A2UI_VERSION);
                if (item.a2uiError) {
                    item.a2uiError.message = item.message;
                }
            }
        }
        return issues;
    }

    /**
     * Builds the skeleton of the control once (surface, status panels, live region) and renders the payload.
     *
     * @returns {void}
     * @private
     */
    protected render(): void {
        this.idPrefix = this.element.id || getUniqueID('e-generativeui');
        this.rendered = new Map<string, RenderedNode>();
        this.pending = new Map<string, PendingSkeleton>();
        this.skeletons = [];
        this.retryButton = null;
        this.tree = emptyTree();
        this.working = null;
        this.payloadData = null;
        this.parsedPayload = null;
        this.parsedFormat = '';
        this.parseFailed = false;
        this.loadIssues = [];
        this.issues = [];
        this.nodeIssues = new Map<string, GenerativeUIIssue[]>();
        this.retryEl = null;
        this.currentState = null;
        this.currentFormat = '';
        this.custom = new Map<string, GenerativeUIComponentDefinition>();
        this.registry = new CatalogRegistry();
        this.catalogVersion = new Map<string, number>();
        this.warned = {};
        this.surfaceCatalog = '';
        this.uncontrolled = new Map<string, Object>();
        this.activation = false;
        this.size = '';
        this.breakpoints = { compact: 480, medium: 768 };
        this.a2uiState = null;
        this.templates = {};
        this.timers = [];
        this.createdIds = [];
        this.updatedIds = [];
        this.parentOf = new Map<string, string>();
        this.motion = 0;
        this.swapping = [];
        this.frame = 0;
        this.frameWidth = 0;
        this.appData = this.data;
        this.edits = [];
        this.fallbacks = new Map<string, FallbackEntry>();
        this.fallbackSeen = new Map<string, boolean>();
        this.element.setAttribute('role', 'region');
        this.surfaceEl = el('div', { className: 'e-generativeui-surface' });
        this.statusEl = el('div', { className: 'e-generativeui-status' });
        const live: HTMLElement = this.element.querySelector('.e-primitive-live') as HTMLElement;
        this.element.insertBefore(this.surfaceEl, live);
        this.element.insertBefore(this.statusEl, live);
        this.updateLabel();
        this.readBreakpoints();
        this.refreshSurface('load', false);
        this.observeSize();
    }

    /**
     * Applies property changes. A payload change reads the payload again; a policy change normalizes it again; a
     * `data` change only re-resolves bindings. Unchanged nodes keep their DOM nodes in every case.
     *
     * @param {GenerativeUIRendererPrimitiveModel} newProp - The new values.
     * @param {GenerativeUIRendererPrimitiveModel} oldProp - The old values.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: GenerativeUIRendererPrimitiveModel, oldProp: GenerativeUIRendererPrimitiveModel): void {
        super.onPropertyChanged(newProp, oldProp);
        let level: number = -1;
        let panels: boolean = false;
        for (const prop of Object.keys(newProp)) {
            if (prop === 'data') {
                // The application owns the data again: edits the control made are dropped.
                this.appData = this.data;
                this.edits = [];
            }
            if (prop === 'title' || prop === 'locale') {
                this.updateLabel();
            }
            if (prop === 'cssClass') {
                this.readBreakpoints();
                this.updateSize(this.element.clientWidth);
            }
            const next: number = LEVELS.indexOf(levelOf(prop, this.parseFailed) as RefreshLevel);
            if (next > level) {
                level = next;
            }
            if (PANEL_PROPS.indexOf(prop) !== -1) {
                panels = true;
            }
        }
        if (level >= 0) {
            this.refreshSurface(LEVELS[level as number], true);
        } else if (panels) {
            this.renderPanels();
        }
    }

    /**
     * Destroys the control, every EJ2 control it created, and restores the host.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        if (this.frame) {
            window.cancelAnimationFrame(this.frame);
            this.frame = 0;
        }
        for (const timer of this.timers) {
            window.clearTimeout(timer);
        }
        this.timers = [];
        for (const entry of this.swapping) {
            this.removeSwapped(entry);
        }
        this.swapping = [];
        this.destroyNodes();
        this.destroyPanelControls();
        super.destroy();
        for (const part of [this.surfaceEl, this.statusEl]) {
            if (part && part.parentNode) {
                part.parentNode.removeChild(part);
            }
        }
        this.surfaceEl = this.statusEl = null;
        this.element.removeAttribute('role');
        this.element.removeAttribute('aria-label');
        this.element.removeAttribute('aria-busy');
        this.element.removeAttribute('data-size');
    }

    private updateLabel(): void {
        this.element.setAttribute('aria-label', this.title || this.getLocaleString('regionLabel'));
    }

    private policy(surfaceCatalogId: string = ''): GenerativeUIPolicy {
        const catalogs: { [id: string]: string[] } = {};
        for (const catalog of this.registry.all()) {
            catalogs[catalog.id as string] = catalog.versions.slice();
        }
        return {
            allowedActions: this.allowedActions || [],
            validationMode: this.validationMode, limits: resolveLimits(this.limits), allowDataImageUrls: this.allowDataImageUrls,
            a2uiCatalogIds: this.a2uiCatalogIds || [], a2uiVersions: this.a2uiVersions || [], catalogs: catalogs,
            a2uiSurfaceId: this.a2uiSurfaceId, surfaceCatalogId: surfaceCatalogId, warned: this.warned,
            resolve: (type: string, catalogId: string): GenerativeUIResolved => this.registry.resolve(type, catalogId)
        };
    }

    /**
     * Reads a payload into the working element tree. It has no side effects.
     *
     * @param {Object} raw - The payload property value.
     * @returns {Object} The parsed payload, the working tree, its own data, the load issues and the format.
     */
    private analyze(raw: Object): Analysis {
        const result: Analysis = {
            parsed: null, working: null, data: null, issues: [], format: '', parseFailed: false, a2ui: null, templates: {}
        };
        if (raw === null || raw === undefined || raw === '') {
            return result;
        }
        let parsed: Object = raw;
        if (typeof raw === 'string') {
            const read: { value?: Object; issue?: GenerativeUIIssue } = parsePayload(raw, resolveLimits(this.limits));
            if (read.issue) {
                result.parsed = raw;
                result.parseFailed = true;
                result.issues.push(read.issue);
                return result;
            }
            parsed = read.value;
        }
        result.parsed = parsed;
        const format: string = this.format === 'Auto' ? detectFormat(parsed) : this.format;
        if (format === 'A2UI') {
            const reduced: { state: GenerativeUIA2uiState; issues: GenerativeUIIssue[] } =
                reduceA2ui(Array.isArray(parsed) ? parsed : [parsed], this.policy());
            const built: GenerativeUITree = a2uiToTree(reduced.state);
            result.a2ui = reduced.state;
            result.data = built.data;
            result.templates = collectTemplates(built.elements);
            result.issues = this.localizeIssues(reduced.issues);
            result.format = 'a2ui';
            if (reduced.state.deleted) {
                result.parsed = null;
            } else {
                result.working = {
                    root: built.root, elements: built.elements as { [id: string]: Object }, data: this.layered(built.data)
                };
            }
        } else if (format === 'Elements' && parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            const record: { root?: string; elements?: { [id: string]: Object }; data?: Object } = parsed as { root?: string;
                elements?: { [id: string]: Object }; data?: Object };
            result.data = record.data;
            result.working = {
                root: typeof record.root === 'string' ? record.root : '', elements: record.elements || {},
                data: this.layered(record.data)
            };
            result.format = 'elements';
        } else {
            result.issues.push({ code: 'format', severity: 'Error', message: 'The payload is not an element tree or A2UI messages.' });
        }
        return result;
    }

    private inputOf(analysis: Analysis): BuildInput {
        return {
            working: analysis.working, issues: analysis.issues, format: analysis.format, templates: analysis.templates,
            surfaceId: analysis.a2ui ? analysis.a2ui.surfaceId : '', catalogId: analysis.a2ui ? analysis.a2ui.catalogId : ''
        };
    }

    /**
     * Normalizes a working tree against the current policy. It has no side effects.
     *
     * @param {Object} input - The working tree (or `null`), the issues found while reading the payload, and the A2UI surface.
     * @returns {Object} The normalized tree and every issue.
     */
    private build(input: BuildInput): { tree: GenerativeUITree; issues: GenerativeUIIssue[] } {
        const working: WorkingTree = input.working;
        if (!working) {
            return { tree: emptyTree(), issues: input.issues.slice() };
        }
        let source: WorkingTree = working;
        let issues: GenerativeUIIssue[] = input.issues.slice();
        if (input.format === 'a2ui') {
            const missing: string[] = (this.a2uiCatalogIds || []).filter((id: string): boolean => !this.registry.get(id));
            if (missing.length) {
                for (const id of missing) {
                    issues.push({ code: 'catalog', severity: 'Error', message: 'The catalog "' + id + '" in a2uiCatalogIds is not registered.' });
                }
                return { tree: emptyTree(), issues: issues };
            }
        }
        if (Object.keys(input.templates || {}).length) {
            const expanded: { tree: GenerativeUITree; issues: GenerativeUIIssue[] } = expandTemplates({
                root: working.root, elements: working.elements as { [id: string]: GenerativeUIElement }, data: working.data
            }, input.templates, resolveLimits(this.limits));
            source = { root: expanded.tree.root, elements: expanded.tree.elements as { [id: string]: Object }, data: expanded.tree.data };
            issues = issues.concat(expanded.issues);
        }
        const normalized: { tree: GenerativeUITree; issues: GenerativeUIIssue[] } = normalize(source, this.policy(input.catalogId));
        issues = issues.concat(normalized.issues);
        if (input.format === 'a2ui' && !working.root && !this.streaming && (Object.keys(working.elements).length || input.surfaceId)) {
            issues.push({ code: 'missingRoot', severity: 'Error', path: '/root', message: 'The surface has no component with id "root".' });
        }
        if (!this.streaming) {
            for (const id of Object.keys(normalized.tree.elements)) {
                const node: GenerativeUIElement = normalized.tree.elements[id as string];
                for (const childId of node.children || []) {
                    if (!Object.prototype.hasOwnProperty.call(normalized.tree.elements, childId)) {
                        issues.push({ code: 'schema', severity: 'Warning', nodeId: id, path: '/elements/' + id + '/children',
                            message: 'Missing element ' + childId });
                    }
                }
            }
        }
        if (input.format === 'a2ui') {
            for (const item of issues) {
                if (!item.a2uiError) {
                    item.a2uiError = a2uiErrorFor(item, input.surfaceId);
                }
            }
        }
        return { tree: normalized.tree, issues: issues };
    }

    private load(): void {
        const analysis: Analysis = this.analyze(this.payload);
        this.parseFailed = analysis.parseFailed;
        if (analysis.parseFailed && this.streaming && this.working) {
            // A string that does not parse yet keeps the last good tree.
            this.loadIssues = [];
            return;
        }
        this.parsedPayload = analysis.parsed;
        this.working = analysis.working;
        this.payloadData = analysis.data;
        this.loadIssues = analysis.issues;
        this.parsedFormat = analysis.format;
        this.a2uiState = analysis.a2ui;
        this.templates = analysis.templates;
    }

    private refreshSurface(initialLevel: RefreshLevel, notify: boolean, validate: boolean = true): void {
        // Templates expand against the data, so a data change normalizes the tree again.
        const level: RefreshLevel = initialLevel === 'data' && Object.keys(this.templates).length ? 'normalize' : initialLevel;
        const full: boolean = level === 'load' || level === 'normalize';
        if (initialLevel === 'data' && level === 'normalize' && this.working) {
            // The templates expand against the data, so the data of the working tree has to be current first.
            this.working = { root: this.working.root, elements: this.working.elements, data: this.layered(this.payloadData) };
        }
        if (level === 'load') {
            this.edits = [];
            this.load();
        }
        if (full) {
            const built: { tree: GenerativeUITree; issues: GenerativeUIIssue[] } = this.build({
                working: this.working, issues: this.loadIssues, format: this.parsedFormat, templates: this.templates,
                surfaceId: this.a2uiState ? this.a2uiState.surfaceId : '', catalogId: this.a2uiState ? this.a2uiState.catalogId : ''
            });
            this.surfaceCatalog = this.a2uiState ? this.a2uiState.catalogId : '';
            this.tree = built.tree;
            this.issues = built.issues;
            this.currentFormat = this.parsedFormat;
            this.nodeIssues = new Map<string, GenerativeUIIssue[]>();
            for (const item of this.issues) {
                if (item.nodeId) {
                    const list: GenerativeUIIssue[] = this.nodeIssues.get(item.nodeId) || [];
                    list.push(item);
                    this.nodeIssues.set(item.nodeId, list);
                }
            }
        } else if (level === 'data' && this.working) {
            this.working = { root: this.working.root, elements: this.working.elements, data: this.layered(this.payloadData) };
            this.tree = { root: this.tree.root, elements: this.tree.elements, data: this.working.data };
        }
        const hasRoot: boolean = !!this.getNode(this.tree.root);
        const payload: Object = this.parsedPayload || (this.working ? this.working : null) ||
            (this.parseFailed ? this.payload as Object : null);
        const state: GenerativeUIRenderState = resolveRenderState({
            payload: payload, streaming: this.streaming, errorText: this.errorText, hasRoot: hasRoot,
            validationMode: this.validationMode, issues: this.issues
        });
        const previous: GenerativeUIRenderState = this.currentState;
        this.currentState = state;
        this.updateAttributes();
        this.reconcile();
        this.renderPanels();
        if (notify && previous && previous !== state) {
            this.announceState(previous, state);
            const args: GenerativeUIRenderStateEventArgs = { previousState: previous, state: state };
            this.trigger('renderStateChange', args);
        }
        if (full && validate && payload && !this.streaming) {
            this.raiseValidation();
        }
    }

    private raiseValidation(): void {
        const args: GenerativeUIValidationEventArgs = {
            valid: !this.issues.some((item: GenerativeUIIssue): boolean => item.severity === 'Error'), issues: this.issues.slice(),
            nodeCount: Object.keys(this.tree.elements).length
        };
        const legacy: boolean = !!this.a2uiState && this.a2uiState.version === '0.9.1';
        const errors: object[] = this.issues.filter((item: GenerativeUIIssue): boolean => !!item.a2uiError)
            .map((item: GenerativeUIIssue): object => {
                const error: GenerativeUIA2uiError = item.a2uiError;
                // v0.9.1 knows VALIDATION_FAILED and the two composition codes only.
                return legacy && ['VALIDATION_FAILED', 'UNALLOWED_PARENT', 'UNALLOWED_CHILD'].indexOf(error.code) === -1 ?
                    { code: 'VALIDATION_FAILED', surfaceId: error.surfaceId, path: error.path, message: error.message } : error;
            });
        if (errors.length) {
            args.a2uiErrors = errors;
        }
        this.trigger('validationComplete', args);
    }

    private announceState(previous: GenerativeUIRenderState, state: GenerativeUIRenderState): void {
        if (state === 'Ready' && (previous === 'Loading' || previous === 'Partial')) {
            this.announce(this.getLocaleString('contentReady'), false);
        } else if (state === 'Invalid') {
            this.announce(this.getLocaleString('invalidAnnouncement'), true);
        } else if (state === 'Error') {
            this.announce(this.errorText, true);
        }
    }

    private updateAttributes(): void {
        const state: GenerativeUIRenderState = this.currentState;
        this.setState({
            state: state, format: this.currentFormat || null, streaming: this.streaming ? 'true' : null,
            a2uiVersion: this.currentFormat === 'a2ui' && this.a2uiState && this.a2uiState.version ? this.a2uiState.version : null
        });
        if (state === 'Loading' || state === 'Partial') {
            this.element.setAttribute('aria-busy', 'true');
        } else {
            this.element.removeAttribute('aria-busy');
        }
    }

    private destroyNodes(): void {
        this.rendered.forEach((node: RenderedNode): void => this.destroyHandle(node));
        this.rendered.clear();
        this.pending.forEach((entry: PendingSkeleton): void => this.destroySkeleton(entry.skeleton));
        this.pending.clear();
        for (const skeleton of this.skeletons || []) {
            this.destroySkeleton(skeleton);
        }
        this.skeletons = [];
        if (this.surfaceEl) {
            while (this.surfaceEl.firstChild) {
                this.surfaceEl.removeChild(this.surfaceEl.firstChild);
            }
        }
    }

    private destroyHandle(node: RenderedNode): void {
        node.abort.abort();
        try {
            node.handle.destroy();
        } catch (error) {
            // A component that fails to clean up must not stop the others from being destroyed.
            const args: GenerativeUINodeErrorEventArgs = {
                nodeId: node.id, componentType: node.type, error: error instanceof Error ? error : new Error(String(error))
            };
            this.trigger('nodeError', args);
        }
    }

    private destroySkeleton(skeleton: Skeleton): void {
        if (skeleton && !skeleton.isDestroyed) {
            skeleton.destroy();
        }
    }

    /**
     * Brings the DOM in line with the tree. Nodes are keyed by id: a node whose type, resolved props and child
     * elements are unchanged keeps its DOM node; a node whose props changed is updated in place; only a changed type
     * or a renderer that cannot update replaces the node. Nodes that left the tree destroy their EJ2 instances at once.
     *
     * @returns {void}
     */
    private reconcile(): void {
        const seen: Map<string, boolean> = new Map<string, boolean>();
        const seenSkeletons: Map<string, boolean> = new Map<string, boolean>();
        this.fallbackSeen = new Map<string, boolean>();
        const state: GenerativeUIRenderState = this.currentState;
        const firstRender: boolean = this.rendered.size === 0 && !this.streaming;
        this.motion = this.enterMs();
        this.createdIds = [];
        this.updatedIds = [];
        this.parentOf.clear();
        let root: HTMLElement = null;
        if ((state === 'Ready' || state === 'Partial' || state === 'Loading') && this.getNode(this.tree.root)) {
            root = this.renderNode(this.tree.root, [], seen, seenSkeletons);
        }
        this.rendered.forEach((node: RenderedNode, id: string): void => {
            if (!seen.has(id)) {
                this.destroyHandle(node);
                this.rendered.delete(id);
                this.clearUncontrolled(id);
            }
        });
        this.fallbacks.forEach((entry: FallbackEntry, key: string): void => {
            if (!this.fallbackSeen.has(key)) {
                this.releaseFallback(key);
            }
        });
        const swapMs: number = this.swapMs();
        this.pending.forEach((entry: PendingSkeleton, key: string): void => {
            if (!seenSkeletons.has(key)) {
                this.pending.delete(key);
                const replacedBy: string = key.slice(key.indexOf('>') + 1);
                if (swapMs > 0 && entry.host && entry.host.isConnected && this.getNode(replacedBy)) {
                    // The skeleton stays over the node for the swap duration and then leaves; the node is already in place.
                    entry.element.setAttribute('data-swapping', 'true');
                    entry.host.appendChild(entry.element);
                    this.swapping.push(entry);
                    this.later((): void => this.finishSwap(entry), swapMs + 100);
                } else {
                    this.destroySkeleton(entry.skeleton);
                }
            }
        });
        if (this.surfaceEl.firstChild !== root || this.surfaceEl.childNodes.length > 1) {
            while (this.surfaceEl.firstChild) {
                this.surfaceEl.removeChild(this.surfaceEl.firstChild);
            }
            if (root) {
                this.surfaceEl.appendChild(root);
            }
        }
        this.pending.forEach((entry: PendingSkeleton): void => {
            entry.host = entry.element.parentElement;
        });
        this.playMotion(firstRender);
    }

    private finishSwap(entry: PendingSkeleton): void {
        const at: number = this.swapping.indexOf(entry);
        if (at !== -1) {
            this.swapping.splice(at, 1);
            this.removeSwapped(entry);
        }
    }

    private removeSwapped(entry: PendingSkeleton): void {
        if (entry.element.parentNode) {
            entry.element.parentNode.removeChild(entry.element);
        }
        this.destroySkeleton(entry.skeleton);
    }

    private readToken(name: string): string {
        return getComputedStyle(this.element).getPropertyValue(name).trim();
    }

    private parseDuration(text: string): number {
        const scale: (unit: string) => number = (unit: string): number => unit === 's' ? 1000 : 1;
        const product: RegExpExecArray = /^calc\(\s*([\d.]+)(ms|s)\s*\*\s*([\d.]+)\s*\)$/.exec(text);
        if (product) {
            return parseFloat(product[1]) * scale(product[2]) * parseFloat(product[3]);
        }
        const plain: RegExpExecArray = /^([\d.]+)(ms|s)$/.exec(text);
        return plain ? parseFloat(plain[1]) * scale(plain[2]) : NaN;
    }

    private reducedMotion(): boolean {
        return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    private baseMs(): number {
        if (this.reducedMotion()) {
            return 0;
        }
        const own: number = this.parseDuration(this.readToken('--e-generativeui-motion-duration'));
        const shared: number = this.parseDuration(this.readToken('--e-primitive-motion-duration'));
        return isNaN(own) ? (isNaN(shared) ? 0 : shared) : own;
    }

    private enterMs(): number {
        const own: number = this.parseDuration(this.readToken('--e-generativeui-enter-duration'));
        return this.reducedMotion() ? 0 : isNaN(own) ? this.baseMs() : own;
    }

    private swapMs(): number {
        const own: number = this.parseDuration(this.readToken('--e-generativeui-swap-duration'));
        return this.reducedMotion() ? 0 : isNaN(own) ? this.baseMs() : own;
    }

    private flashMs(): number {
        const own: number = this.parseDuration(this.readToken('--e-generativeui-flash-duration'));
        return this.reducedMotion() ? 0 : isNaN(own) ? this.baseMs() * 6 : own;
    }

    private later(action: () => void, ms: number): void {
        const timer: number = window.setTimeout((): void => {
            const at: number = this.timers.indexOf(timer);
            if (at !== -1) {
                this.timers.splice(at, 1);
            }
            action();
        }, ms);
        this.timers.push(timer);
    }

    /**
     * Marks the new nodes as entering and flashes the nodes whose bound values changed. Only new nodes enter, never a
     * node kept by reconciliation. A first render animates the root's direct children only. No event or state change
     * waits for an animation, and a `0ms` duration shows the final state at once.
     *
     * @param {boolean} firstRender - `true` for the first render of a non-streamed payload.
     * @returns {void}
     */
    private playMotion(firstRender: boolean): void {
        const created: string[] = this.createdIds;
        const updated: string[] = this.updatedIds;
        this.createdIds = [];
        this.updatedIds = [];
        const enter: number = this.enterMs();
        if (enter > 0) {
            const counts: Map<string, number> = new Map<string, number>();
            for (const id of created) {
                const parent: string = this.parentOf.get(id) || '';
                const top: boolean = firstRender ? parent === this.tree.root && id !== this.tree.root : created.indexOf(parent) === -1;
                const entry: RenderedNode = this.rendered.get(id);
                if (top && entry) {
                    const index: number = counts.get(parent) || 0;
                    counts.set(parent, index + 1);
                    this.startEntering(entry.element, Math.min(index, 4), enter);
                }
            }
        }
        const flash: number = this.flashMs();
        for (const id of updated) {
            const entry: RenderedNode = this.rendered.get(id);
            if (flash > 0 && entry && !entry.element.contains(document.activeElement)) {
                const element: HTMLElement = entry.element;
                element.classList.add('e-primitive-flash');
                const finish: () => void = (): void => {
                    element.classList.remove('e-primitive-flash');
                    element.removeEventListener('animationend', finish);
                };
                element.addEventListener('animationend', finish);
                this.later(finish, flash + 100);
            }
        }
    }

    private startEntering(element: HTMLElement, index: number, ms: number): void {
        element.setAttribute('data-entering', 'true');
        setTokens(element, { '--e-generativeui-i': String(index) });
        const finish: () => void = (): void => {
            element.removeAttribute('data-entering');
            setTokens(element, { '--e-generativeui-i': null });
            element.removeEventListener('animationend', onEnd);
        };
        const onEnd: (event: Event) => void = (event: Event): void => {
            if (event.target === element) {
                finish();
            }
        };
        element.addEventListener('animationend', onEnd);
        this.later(finish, ms + Math.round(ms * 0.15) * index + 200);
    }

    private clearUncontrolled(id: string): void {
        this.uncontrolled.forEach((value: Object, key: string): void => {
            if (key.indexOf(id + '\u0000') === 0) {
                this.uncontrolled.delete(key);
            }
        });
    }

    private getNode(id: string): GenerativeUIElement {
        if (!id || id === '__proto__' || !Object.prototype.hasOwnProperty.call(this.tree.elements, id)) {
            return null;
        }
        // eslint-disable-next-line security/detect-object-injection -- id is an own key of the elements map and not '__proto__'
        return this.tree.elements[id];
    }

    private renderNode(id: string, path: string[], seen: Map<string, boolean>, seenSkeletons: Map<string, boolean>): HTMLElement {
        const node: GenerativeUIElement = this.getNode(id);
        if (!node) {
            return this.streaming ? this.pendingSkeleton((path.length ? path[path.length - 1] : '') + '>' + id, seenSkeletons) : null;
        }
        if (path.indexOf(id) !== -1 || !this.isVisible(node)) {
            return null;
        }
        this.parentOf.set(id, path.length ? path[path.length - 1] : '');
        const children: HTMLElement[] = [];
        for (const childId of node.children || []) {
            const child: HTMLElement = this.renderNode(childId, path.concat(id), seen, seenSkeletons);
            if (child) {
                children.push(child);
            }
        }
        const issues: GenerativeUIIssue[] = this.nodeIssues.get(id) || [];
        if (!this.isResolved(node)) {
            return this.createUnsupported(id, node, children);
        }
        if (this.hasNodeError(issues)) {
            return this.createNodeError(id, node.type, issues);
        }
        return this.mountNode(id, node, children, seen);
    }

    private pendingSkeleton(key: string, seenSkeletons: Map<string, boolean>): HTMLElement {
        seenSkeletons.set(key, true);
        const existing: PendingSkeleton = this.pending.get(key);
        if (existing) {
            return existing.element;
        }
        const element: HTMLElement = el('div', { className: 'e-generativeui-skeleton', attrs: { 'aria-hidden': 'true' } });
        const skeleton: Skeleton = new Skeleton({ shape: 'Text', width: '100%', height: '14px', shimmerEffect: 'Wave', enableRtl: this.enableRtl },
                                                element);
        this.pending.set(key, { element: element, skeleton: skeleton, host: null });
        return element;
    }

    private isVisible(node: GenerativeUIElement): boolean {
        if (node.visible === undefined || node.visible === true) {
            return true;
        }
        if (node.visible === false) {
            return false;
        }
        return !!resolveBindings({ visible: node.visible as Object }, this.tree.data).visible;
    }

    private isResolved(node: GenerativeUIElement): boolean {
        return !!node.catalogId && !!this.registry.resolve(node.type, node.namedCatalog || this.surfaceCatalog);
    }

    private hasNodeError(issues: GenerativeUIIssue[]): boolean {
        if (this.validationMode === 'Strict') {
            return false;
        }
        const dropped: boolean = issues.some((item: GenerativeUIIssue): boolean => item.code === 'unsafeUrl');
        return issues.some((item: GenerativeUIIssue): boolean => item.severity === 'Error' &&
            NODE_ERROR_CODES.indexOf(item.code) !== -1 && !(dropped && item.code === 'requiredProp' && /\/props\/src$/.test(item.path || '')));
    }

    private mountNode(id: string, node: GenerativeUIElement, children: HTMLElement[], seen: Map<string, boolean>): HTMLElement {
        const resolved: GenerativeUIResolved = this.registry.resolve(node.type, node.namedCatalog || this.surfaceCatalog);
        const version: number = this.catalogVersion.get(resolved.catalogId) || 0;
        const check: string = this.checkMessage(id, node);
        const existing: RenderedNode = this.rendered.get(id);
        if (existing && existing.type === node.type && existing.catalogId === resolved.catalogId && existing.catalogVersion === version) {
            const context: GenerativeUICatalogContext = this.createContext(id, node, resolved, children, check, existing.abort.signal);
            const signature: string = this.signature(node, context, check);
            const sameChildren: boolean = sameElements(existing.childEls, children);
            seen.set(id, true);
            if (existing.signature === signature && sameChildren) {
                return existing.element;
            }
            try {
                existing.handle.update(context);
            } catch (error) {
                this.destroyHandle(existing);
                this.rendered.delete(id);
                return this.nodeFailure(id, node.type, error);
            }
            this.clearUncontrolled(id);
            existing.signature = signature;
            existing.childEls = children;
            if (Object.keys(node.props).some((name: string): boolean => isBindingValue(node.props[name as string]))) {
                this.updatedIds.push(id);
            }
            this.decorate(node, existing.element);
            return existing.element;
        }
        if (existing) {
            this.destroyHandle(existing);
            this.rendered.delete(id);
        }
        const abort: AbortController = new AbortController();
        const element: HTMLElement = el('div', {
            className: 'e-generativeui-node', attrs: { 'data-node-id': id, 'data-component': node.type, 'data-catalog': resolved.catalogId }
        });
        const context: GenerativeUICatalogContext = this.createContext(id, node, resolved, children, check, abort.signal);
        let handle: GenerativeUICatalogHandle;
        try {
            handle = resolved.component.mount(element, context);
            if (!handle || typeof handle.update !== 'function' || typeof handle.destroy !== 'function') {
                throw new Error('The component ' + node.type + ' did not return { update, destroy }.');
            }
        } catch (error) {
            abort.abort();
            return this.nodeFailure(id, node.type, error);
        }
        element.classList.add('e-generativeui-' + node.type.toLowerCase());
        this.rendered.set(id, {
            id: id, type: node.type, catalogId: resolved.catalogId, catalogVersion: version,
            signature: this.signature(node, context, check), handle: handle, element: element, childEls: children, abort: abort
        });
        seen.set(id, true);
        this.createdIds.push(id);
        this.decorate(node, element);
        return element;
    }

    private nodeFailure(id: string, type: string, error: Object): HTMLElement {
        const args: GenerativeUINodeErrorEventArgs = {
            nodeId: id, componentType: type, error: error instanceof Error ? error : new Error(String(error))
        };
        this.trigger('nodeError', args);
        return this.createNodeError(id, type, [{
            code: 'render', severity: 'Error', nodeId: id, message: 'The component could not be rendered.'
        }]);
    }

    private signature(node: GenerativeUIElement, context: GenerativeUICatalogContext, check: string): string {
        const flags: string[] = [];
        for (const name of Object.keys(node.on || {})) {
            flags.push(name + ':' + String(this.isWired(node, name)));
        }
        try {
            return JSON.stringify([node.type, context.props, flags, this.enableRtl, this.locale, check, node.accessibility]);
        } catch (e) {
            return String(Math.random());
        }
    }

    private decorate(node: GenerativeUIElement, element: HTMLElement): void {
        const unbound: boolean = Object.keys(node.on || {}).some((name: string): boolean => this.isUnbound(node, name));
        if (unbound) {
            element.setAttribute('data-unbound', 'true');
        } else {
            element.removeAttribute('data-unbound');
        }
    }

    /**
     * Resolves bindings, then evaluates function calls (`@call`): the functions of the catalog first, then the pure
     * functions of the A2UI protocol.
     *
     * @param {string} id - The node id, for the issues of failing calls.
     * @param {Object} node - The node.
     * @param {GenerativeUIResolved} resolved - The component and its catalog.
     * @returns {Object} The literal props.
     */
    private resolveProps(id: string, node: GenerativeUIElement, resolved?: GenerativeUIResolved): { [name: string]: Object } {
        const catalog: string = resolved ? resolved.catalogId : node.catalogId;
        return this.evaluateCalls(resolveBindings(node.props, this.tree.data), id, catalog, 'prop') as { [name: string]: Object };
    }

    private evaluateCalls(value: Object, id: string, catalogId: string, caller: 'prop' | 'check' | 'action'): Object {
        if (Array.isArray(value)) {
            return (value as Object[]).map((item: Object): Object => this.evaluateCalls(item, id, catalogId, caller));
        }
        if (!value || typeof value !== 'object') {
            return value;
        }
        const record: { [key: string]: Object } = value as { [key: string]: Object };
        if (Object.prototype.hasOwnProperty.call(record, '@call') && typeof record['@call'] === 'string') {
            return this.callFunction(record['@call'] as string, this.evaluateCalls(record.args, id, catalogId, caller), id, catalogId, caller);
        }
        const copy: { [key: string]: Object } = {};
        for (const name of Object.keys(record)) {
            if (name !== '__proto__' && name !== 'constructor' && name !== 'prototype') {
                // eslint-disable-next-line security/detect-object-injection -- name is an own key and not a prototype key
                copy[name] = this.evaluateCalls(record[name], id, catalogId, caller);
            }
        }
        return copy;
    }

    private callFunction(name: string, args: Object, id: string, catalogId: string, caller: 'prop' | 'check' | 'action'): Object {
        const catalog: GenerativeUICatalog = this.registry.get(catalogId) || this.registry.get(this.surfaceCatalog);
        const own: GenerativeUICatalogFunction = catalog && catalog.functions && name !== '__proto__' &&
            Object.prototype.hasOwnProperty.call(catalog.functions, name) ?
            // eslint-disable-next-line security/detect-object-injection -- name is an own key of the functions map, not a prototype key
            (catalog.functions as { [key: string]: GenerativeUICatalogFunction })[name] : null;
        if (own) {
            return this.runCatalogFunction(name, own, args, id, caller);
        }
        const result: { value: Object; issue?: GenerativeUIIssue } = evalCall(name, args, this.tree.data, this.locale);
        if (result.issue) {
            this.noteIssue(result.issue, id);
        }
        const outcome: Object = result.value;
        if (outcome && typeof outcome === 'object' && 'passed' in (outcome as Object)) {
            const checked: { passed: boolean; issue?: GenerativeUIIssue } = outcome as { passed: boolean; issue?: GenerativeUIIssue };
            if (checked.issue) {
                this.noteIssue(checked.issue, id);
            }
            return checked.passed;
        }
        return outcome;
    }

    private runCatalogFunction(
        name: string, fn: GenerativeUICatalogFunction, args: Object, id: string, caller: 'prop' | 'check' | 'action'
    ): Object {
        const fail: (message: string) => Object = (message: string): Object => {
            this.noteIssue({ code: 'function', severity: 'Error', message: message, path: name }, id);
            return undefined;
        };
        if (fn.allowedCallers && fn.allowedCallers.indexOf(caller) === -1) {
            return fail('The function "' + name + '" may not be called from a ' + caller + '.');
        }
        if (fn.requiresUserActivation === true && !this.activation) {
            return fail('The function "' + name + '" needs a user action.');
        }
        let output: Object;
        try {
            output = fn.call(deepFreeze(args && typeof args === 'object' && !Array.isArray(args) ? args as { [name: string]: Object } : {}));
        } catch (error) {
            return fail('The function "' + name + '" threw an error.');
        }
        if (output && typeof (output as { then?: Object }).then === 'function') {
            return fail('The function "' + name + '" returned a Promise; a catalog function must be synchronous.');
        }
        const kind: string = Array.isArray(output) ? 'array' : output === null ? 'null' : typeof output;
        if (fn.returnType !== 'any' && kind !== fn.returnType) {
            return fail('The function "' + name + '" returned a ' + kind + ', not a ' + fn.returnType + '.');
        }
        return output === null || output === undefined ? output : JSON.parse(JSON.stringify(output));
    }

    private noteIssue(item: GenerativeUIIssue, id: string): void {
        item.nodeId = id;
        if (this.issues.some((known: GenerativeUIIssue): boolean =>
            known.code === item.code && known.nodeId === id && known.message === item.message)) {
            return;
        }
        if (this.currentFormat === 'a2ui' && !item.a2uiError) {
            item.a2uiError = a2uiErrorFor(item, this.a2uiState ? this.a2uiState.surfaceId : '');
        }
        this.issues.push(item);
    }

    /**
     * Evaluates the A2UI checks of a node.
     *
     * @param {string} id - The node id.
     * @param {Object} node - The node.
     * @returns {string} `null` when every check passes; otherwise the message of the first failing check.
     */
    private checkMessage(id: string, node: GenerativeUIElement): string {
        for (const check of node.checks || []) {
            const record: { condition?: Object; message?: Object } = check as { condition?: Object; message?: Object };
            // A check is `{ condition, message }` or, for a field, the function call itself with a message.
            const condition: { [key: string]: Object } = (record.condition || check) as { [key: string]: Object };
            if (!condition || typeof condition['@call'] !== 'string') {
                continue;
            }
            const passed: boolean = !!this.callFunction(condition['@call'] as string,
                                                        this.evaluateCalls(condition.args, id, node.catalogId, 'check'), id, node.catalogId, 'check');
            if (!passed) {
                return typeof record.message === 'string' ? record.message : '';
            }
        }
        return null;
    }

    private binding(node: GenerativeUIElement, eventName: string): { action: string; params?: Object } {
        return node.on && Object.prototype.hasOwnProperty.call(node.on, eventName) ?
            // eslint-disable-next-line security/detect-object-injection -- eventName is an own key of the normalized `on` map
            node.on[eventName] : null;
    }

    private isUnbound(node: GenerativeUIElement, eventName: string): boolean {
        const binding: { action: string } = this.binding(node, eventName);
        return !!binding && (this.allowedActions || []).indexOf(binding.action) === -1;
    }

    private isWired(node: GenerativeUIElement, eventName: string): boolean {
        const binding: { action: string } = this.binding(node, eventName);
        return !!binding && (this.allowedActions || []).indexOf(binding.action) !== -1;
    }

    /**
     * Builds the frozen context of a catalog component: props with bindings and function calls resolved, the child hosts,
     * an `emit` that accepts only the declared events, an abort signal. It gives the component nothing else.
     *
     * @param {string} id - The node id.
     * @param {Object} node - The node.
     * @param {GenerativeUIResolved} resolved - The component and its catalog.
     * @param {HTMLElement[]} children - The hosts of the child nodes.
     * @param {string} check - The message of the first failing check, or `null`.
     * @param {AbortSignal} signal - The signal of the node.
     * @returns {GenerativeUICatalogContext} The context.
     */
    private createContext(
        id: string, node: GenerativeUIElement, resolved: GenerativeUIResolved, children: HTMLElement[], check: string, signal: AbortSignal
    ): GenerativeUICatalogContext {
        const limits: GenerativeUILimitsModel = resolveLimits(this.limits);
        // A bound value or a function result is data, not payload text: it is checked against the schema again, so a
        // bound url prop can never hand `javascript:` to a component.
        const checked: { props: { [name: string]: Object }; issues: GenerativeUIIssue[] } = validateProps(
            this.resolveProps(id, node, resolved), resolved.schema, limits, this.allowDataImageUrls);
        for (const problem of checked.issues) {
            if (problem.code !== 'requiredProp') {
                this.noteIssue(problem, id);
            }
        }
        const props: { [name: string]: Object } = checked.props;
        const events: string[] = resolved.events;
        return Object.freeze({
            nodeId: id, type: node.type, catalogId: resolved.catalogId, props: deepFreeze(props), children: children.slice(),
            check: check,
            emit: (eventName: string, payload?: Object): void => {
                if (events.indexOf(eventName) === -1) {
                    this.noteIssue({ code: 'unknownEvent', severity: 'Warning', message: 'Unknown event "' + eventName + '".' }, id);
                    return;
                }
                this.raiseAction(id, node, eventName, payload);
            },
            setValue: (propName: string, value: Object): void => this.writeValue(id, node, propName, value),
            signal: signal, locale: this.locale, enableRtl: this.enableRtl
        });
    }

    private writeValue(id: string, node: GenerativeUIElement, prop: string, value: Object): void {
        this.uncontrolled.set(id + '\u0000' + prop, value);
        const raw: Object = Object.prototype.hasOwnProperty.call(node.props, prop) ?
            // eslint-disable-next-line security/detect-object-injection -- prop is an own key of the node props
            node.props[prop] : null;
        const pointer: string = raw && typeof raw === 'object' && typeof (raw as { $bind?: string }).$bind === 'string' ?
            (raw as { $bind: string }).$bind : '';
        if (!pointer) {
            return;
        }
        const previous: Object = resolvePointer(this.tree.data, pointer);
        if (JSON.stringify(previous) === JSON.stringify(value)) {
            return;
        }
        const args: GenerativeUIDataChangeEventArgs = {
            path: pointer, value: redactValue(value, this.redactionSettings) as Object,
            previousValue: redactValue(previous, this.redactionSettings) as Object, nodeId: id, cancel: false
        };
        this.trigger('dataChange', args, (eventArgs: GenerativeUIDataChangeEventArgs): void => {
            if (eventArgs.cancel) {
                const entry: RenderedNode = this.rendered.get(id);
                if (entry) {
                    entry.signature = '';
                }
                this.uncontrolled.delete(id + '\u0000' + prop);
                this.reconcile();
                return;
            }
            const next: Object = setPointer(this.tree.data, pointer, value);
            this.edits.push({ pointer: pointer, value: value });
            this.tree = { root: this.tree.root, elements: this.tree.elements, data: next };
            if (this.working) {
                this.working = { root: this.working.root, elements: this.working.elements, data: next };
            }
            this.setProperties({ data: next as object }, true);
            if (Object.keys(this.templates).length) {
                this.refreshSurface('normalize', false, false);
            } else {
                this.reconcile();
            }
        });
    }

    private raiseAction(id: string, node: GenerativeUIElement, eventName: string, emitted?: Object): void {
        if (!this.isWired(node, eventName)) {
            return;
        }
        const binding: { action: string; params?: Object } = this.binding(node, eventName);
        // The action runs because the user triggered it, so catalog functions that need user activation may run here.
        this.activation = true;
        let resolved: Object;
        try {
            resolved = this.evaluateCalls(resolveBindings({ params: binding.params }, this.tree.data).params, id, node.catalogId, 'action');
        } finally {
            this.activation = false;
        }
        let params: Object = {};
        for (const source of [resolved, emitted]) {
            if (source && typeof source === 'object' && !Array.isArray(source)) {
                params = mergeData(params, source);
            }
        }
        const args: GenerativeUIActionEventArgs = {
            action: binding.action, eventName: eventName, nodeId: id, componentType: node.type,
            params: redactValue(params, this.redactionSettings) as Object,
            data: redactValue(this.tree.data, this.redactionSettings) as Object,
            cancel: false
        };
        if (this.currentFormat === 'a2ui' && this.a2uiState) {
            const legacy: boolean = this.a2uiState.version === '0.9.1';
            const message: { [key: string]: Object } = {
                version: legacy ? 'v0.9.1' : A2UI_VERSION,
                action: {
                    name: binding.action, surfaceId: this.a2uiState.surfaceId, sourceComponentId: id.replace(/:\d+$/, ''),
                    timestamp: new Date().toISOString(), context: args.params
                }
            };
            if (this.a2uiState.sendDataModel) {
                message.metadata = legacy ? { a2uiClientDataModel: { surfaces: { [this.a2uiState.surfaceId]: args.data } } } :
                    { a2uiRendererDataModel: args.data };
            }
            args.a2uiMessage = message;
        }
        this.trigger('action', args);
    }

    private releaseFallback(key: string): void {
        const entry: FallbackEntry = this.fallbacks.get(key);
        if (entry) {
            this.releaseRegions(entry.element);
            this.fallbacks.delete(key);
        }
    }

    /**
     * Returns the cached fallback of a node when nothing it shows has changed, so a fallback keeps its DOM node (and the
     * container around it keeps its EJ2 instance) across reconciles.
     *
     * @param {string} key - The cache key.
     * @param {string} signature - What the fallback shows.
     * @param {string | Function} template - The template in use.
     * @param {HTMLElement[]} children - The rendered children it holds.
     * @returns {HTMLElement} The cached element, or `null`.
     */
    private cachedFallback(key: string, signature: string, template: string | Function, children: HTMLElement[]): HTMLElement {
        const cached: FallbackEntry = this.fallbacks.get(key);
        if (cached && cached.signature === signature && cached.template === template && sameElements(cached.childEls, children)) {
            this.fallbackSeen.set(key, true);
            return cached.element;
        }
        this.releaseFallback(key);
        return null;
    }

    private createUnsupported(id: string, node: GenerativeUIElement, children: HTMLElement[]): HTMLElement {
        const key: string = 'u:' + id;
        const signature: string = JSON.stringify([node.type, node.props, this.getLocaleString('unsupported'), this.warningIconCss,
            this.redactionSettings]);
        const reused: HTMLElement = this.cachedFallback(key, signature, this.unsupportedTemplate, children);
        if (reused) {
            return reused;
        }
        const element: HTMLElement = el('div', {
            className: 'e-generativeui-unsupported e-generativeui-node', attrs: { role: 'note', 'data-node-id': id, 'data-component': node.type }
        });
        const content: HTMLElement = el('div', { className: 'e-generativeui-unsupported-content' });
        element.appendChild(content);
        const text: string = this.getLocaleString('unsupported').replace('{type}', node.type);
        this.renderRegion(content, this.unsupportedTemplate, this.templateContext({ nodeId: id, type: node.type, props: node.props }, {}),
                          'unsupportedTemplate', (): void => {
                              content.appendChild(renderIcon(this.warningIconCss, 'warning')).classList.add('e-generativeui-status-icon');
                              content.appendChild(el('span', { className: 'e-generativeui-unsupported-text', text: text }));
                          });
        for (const child of children) {
            element.appendChild(child);
        }
        this.fallbacks.set(key, { signature: signature, element: element, childEls: children, template: this.unsupportedTemplate });
        this.fallbackSeen.set(key, true);
        return element;
    }

    private createNodeError(id: string, type: string, issues: GenerativeUIIssue[]): HTMLElement {
        const key: string = 'e:' + id;
        const summary: string[] = issues.map((item: GenerativeUIIssue): string => item.code + item.message + item.path);
        const signature: string = JSON.stringify([type, summary, this.getLocaleString('nodeError'), this.errorIconCss]);
        const reused: HTMLElement = this.cachedFallback(key, signature, this.nodeErrorTemplate, []);
        if (reused) {
            return reused;
        }
        const element: HTMLElement = el('div', {
            className: 'e-generativeui-node-error e-generativeui-node', attrs: { role: 'note', 'data-node-id': id, 'data-component': type }
        });
        const data: Object = { nodeId: id, type: type, issues: issues.map((item: GenerativeUIIssue): Object => ({
            code: item.code, severity: item.severity, message: item.message, path: item.path
        })) };
        this.renderRegion(element, this.nodeErrorTemplate, this.templateContext(data, {}), 'nodeErrorTemplate', (): void => {
            element.appendChild(renderIcon(this.errorIconCss, 'error')).classList.add('e-generativeui-status-icon');
            element.appendChild(el('span', { className: 'e-generativeui-node-error-text', text: this.getLocaleString('nodeError') }));
        });
        this.fallbacks.set(key, { signature: signature, element: element, childEls: [], template: this.nodeErrorTemplate });
        this.fallbackSeen.set(key, true);
        return element;
    }

    private templateContext(data: Object, actions: { [name: string]: Function }): PrimitiveTemplateContext {
        return {
            data: redactValue(data, this.redactionSettings) as Object,
            state: {
                renderState: this.currentState, streaming: this.streaming, format: this.currentFormat,
                nodeCount: Object.keys(this.tree ? this.tree.elements : {}).length
            },
            actions: actions
        };
    }

    private readBreakpoints(): void {
        const style: CSSStyleDeclaration = getComputedStyle(this.element);
        const read: (name: string, fallback: number) => number = (name: string, fallback: number): number => {
            const parsed: number = parseFloat(style.getPropertyValue(name));
            return isFinite(parsed) && parsed > 0 ? parsed : fallback;
        };
        this.breakpoints = { compact: read('--e-generativeui-compact-max', 480), medium: read('--e-generativeui-medium-max', 768) };
    }

    private observeSize(): void {
        this.updateSize(this.element.clientWidth);
        if (typeof ResizeObserver === 'undefined') {
            return;
        }
        // The layout changes the size attribute causes would loop the observer, so the work waits for the next frame.
        this.resizeObserver = new ResizeObserver((entries: ResizeObserverEntry[]): void => {
            for (const entry of entries) {
                this.frameWidth = entry.contentRect.width;
            }
            if (!this.frame) {
                this.frame = window.requestAnimationFrame((): void => {
                    this.frame = 0;
                    this.updateSize(this.frameWidth);
                });
            }
        });
        this.resizeObserver.observe(this.element);
    }

    /**
     * Writes `data-size` from the control's own width. Only the attribute changes; no node is rendered again.
     *
     * @param {number} width - The content width in pixels.
     * @returns {void}
     */
    private updateSize(width: number): void {
        if (!this.element || this.isDestroyed) {
            return;
        }
        const size: string = width <= 0 ? (this.size || 'wide') : width <= this.breakpoints.compact ? 'compact' :
            width <= this.breakpoints.medium ? 'medium' : 'wide';
        if (size === this.size) {
            return;
        }
        this.size = size;
        this.element.setAttribute('data-size', size);
    }

    private destroyPanelControls(): void {
        if (this.retryEl) {
            EventHandler.remove(this.retryEl, 'click', this.onRetry);
            this.retryEl = null;
        }
        if (this.retryButton && !this.retryButton.isDestroyed) {
            this.retryButton.destroy();
        }
        this.retryButton = null;
    }

    private clearPanels(): void {
        this.destroyPanelControls();
        this.releaseRegions(this.statusEl);
        for (const skeleton of this.skeletons.slice()) {
            if (this.statusEl.contains(skeleton.element)) {
                this.destroySkeleton(skeleton);
                this.skeletons.splice(this.skeletons.indexOf(skeleton), 1);
            }
        }
        while (this.statusEl.firstChild) {
            this.statusEl.removeChild(this.statusEl.firstChild);
        }
    }

    private renderPanels(): void {
        this.clearPanels();
        const state: GenerativeUIRenderState = this.currentState;
        if (state === 'Empty') {
            this.renderEmpty();
        } else if (state === 'Loading') {
            this.renderLoading();
        } else if (state === 'Invalid') {
            this.renderInvalid();
        } else if (state === 'Error') {
            this.renderError();
        }
    }

    private panel(className: string, role?: string): HTMLElement {
        const panel: HTMLElement = el('div', { className: className });
        if (role) {
            panel.setAttribute('role', role);
        }
        this.statusEl.appendChild(panel);
        return panel;
    }

    private renderEmpty(): void {
        const panel: HTMLElement = this.panel('e-generativeui-empty');
        this.renderRegion(panel, this.emptyTemplate, this.templateContext({}, {}), 'emptyTemplate', (): void => {
            panel.textContent = this.getLocaleString('empty');
        });
    }

    private renderLoading(): void {
        const panel: HTMLElement = this.panel('e-generativeui-loading');
        panel.setAttribute('aria-busy', 'true');
        this.renderRegion(panel, this.loadingTemplate, this.templateContext({}, {}), 'loadingTemplate', (): void => {
            for (let index: number = 0; index < 3; index++) {
                const line: HTMLElement = el('div', { className: 'e-generativeui-skeleton', attrs: { 'aria-hidden': 'true' } });
                panel.appendChild(line);
                this.skeletons.push(new Skeleton({
                    shape: 'Text', width: index === 2 ? '60%' : '100%', height: '14px', shimmerEffect: 'Wave', enableRtl: this.enableRtl
                }, line));
            }
        });
    }

    private renderInvalid(): void {
        const panel: HTMLElement = this.panel('e-generativeui-invalid', 'group');
        const issues: GenerativeUIIssue[] = this.issues.filter((item: GenerativeUIIssue): boolean => item.severity === 'Error');
        const data: Object = { issues: issues.map((item: GenerativeUIIssue): Object => ({
            code: item.code, severity: item.severity, message: item.message, nodeId: item.nodeId, path: item.path
        })) };
        this.renderRegion(panel, this.invalidTemplate, this.templateContext(data, {}), 'invalidTemplate', (): void => {
            const head: HTMLElement = el('div', { className: 'e-generativeui-invalid-head' });
            head.appendChild(renderIcon(this.warningIconCss, 'warning')).classList.add('e-generativeui-status-icon');
            head.appendChild(el('span', { className: 'e-generativeui-invalid-text', text: this.getLocaleString('invalidTitle') }));
            panel.appendChild(head);
            if (this.showIssueDetails && issues.length) {
                const list: HTMLElement = el('ul', { className: 'e-generativeui-issues' });
                for (const item of issues) {
                    const row: HTMLElement = el('li', { className: 'e-generativeui-issue', attrs: { 'data-code': item.code } });
                    row.appendChild(el('span', { className: 'e-generativeui-issue-code', text: item.code }));
                    row.appendChild(el('span', { className: 'e-generativeui-issue-message', text: item.message }));
                    if (item.nodeId) {
                        row.appendChild(el('span', { className: 'e-generativeui-issue-node', text: item.nodeId }));
                    }
                    if (item.path) {
                        row.appendChild(el('span', { className: 'e-generativeui-issue-path', text: item.path }));
                    }
                    list.appendChild(row);
                }
                panel.appendChild(list);
            }
        });
    }

    private renderError(): void {
        const panel: HTMLElement = this.panel('e-generativeui-error', 'group');
        const actions: { [name: string]: Function } = { retry: (): void => this.onRetry() };
        this.renderRegion(panel, this.errorTemplate, this.templateContext({ errorText: this.errorText }, actions),
                          'errorTemplate', (): void => {
                              const head: HTMLElement = el('div', { className: 'e-generativeui-error-head' });
                              head.appendChild(renderIcon(this.errorIconCss, 'error')).classList.add('e-generativeui-status-icon');
                              head.appendChild(el('span', { className: 'e-generativeui-error-text', text: this.errorText }));
                              panel.appendChild(head);
                              if (this.showRetry) {
                                  const button: HTMLButtonElement = el('button', {
                                      className: 'e-generativeui-retry', attrs: { type: 'button' }
                                  }) as HTMLButtonElement;
                                  panel.appendChild(button);
                                  this.retryButton = new Button({ enableRtl: this.enableRtl, locale: this.locale }, button);
                                  button.appendChild(renderIcon(this.retryIconCss, 'retry')).classList.add('e-generativeui-status-icon');
                                  button.appendChild(el('span', { className: 'e-generativeui-retry-label', text: this.getLocaleString('retry') }));
                                  this.retryEl = button;
                                  EventHandler.add(button, 'click', this.onRetry, this);
                              }
                          });
    }

    private onRetry(): void {
        const args: GenerativeUIRetryEventArgs = { errorText: this.errorText, cancel: false };
        this.trigger('retry', args);
    }
}

function isBindingValue(value: Object): boolean {
    return !!value && typeof value === 'object' && typeof (value as { $bind?: string }).$bind === 'string';
}

function collectTemplates(elements: { [id: string]: GenerativeUIElement }): { [parentId: string]: { path: string; componentId: string } } {
    const templates: { [parentId: string]: { path: string; componentId: string } } = {};
    for (const id of Object.keys(elements)) {
        // eslint-disable-next-line security/detect-object-injection -- id comes from Object.keys of the same map
        const node: GenerativeUIElement = elements[id];
        if (node && node.template && id !== '__proto__') {
            // eslint-disable-next-line security/detect-object-injection -- id is an own key and not '__proto__'
            templates[id] = node.template;
        }
    }
    return templates;
}

function emptyTree(): GenerativeUITree {
    return { root: '', elements: {}, data: {} };
}

function sameElements(left: HTMLElement[], right: HTMLElement[]): boolean {
    // eslint-disable-next-line security/detect-object-injection -- index is a counted array index
    return left.length === right.length && left.every((item: HTMLElement, index: number): boolean => item === right[index]);
}

function levelOf(prop: string, parseFailed: boolean): RefreshLevel | '' {
    if (LOAD_PROPS.indexOf(prop) !== -1) {
        return 'load';
    }
    if (prop === 'streaming') {
        return parseFailed ? 'load' : 'normalize';
    }
    if (NORMALIZE_PROPS.indexOf(prop) !== -1) {
        return 'normalize';
    }
    if (prop === 'data') {
        return 'data';
    }
    return RENDER_PROPS.indexOf(prop) !== -1 ? 'render' : '';
}

function deepFreeze<T>(value: T): T {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        Object.freeze(value);
        for (const name of Object.keys(value)) {
            // eslint-disable-next-line security/detect-object-injection -- name comes from Object.keys of the value itself
            deepFreeze((value as unknown as { [key: string]: Object })[name]);
        }
    }
    return value;
}

function mergeData(under: Object, over: Object): Object {
    const isRecord: (value: Object) => boolean = (value: Object): boolean =>
        !!value && typeof value === 'object' && !Array.isArray(value);
    if (!isRecord(under) || !isRecord(over)) {
        return over === undefined || over === null ? under || {} : over;
    }
    const result: { [key: string]: Object } = {};
    const left: { [key: string]: Object } = under as { [key: string]: Object };
    const right: { [key: string]: Object } = over as { [key: string]: Object };
    for (const key of Object.keys(left).concat(Object.keys(right))) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
            continue;
        }
        const has: boolean = Object.prototype.hasOwnProperty.call(right, key);
        // eslint-disable-next-line security/detect-object-injection -- key is an own key of an input and not a prototype key
        result[key] = has ? (Object.prototype.hasOwnProperty.call(left, key) ? mergeData(left[key], right[key]) : right[key]) : left[key];
    }
    return result;
}
