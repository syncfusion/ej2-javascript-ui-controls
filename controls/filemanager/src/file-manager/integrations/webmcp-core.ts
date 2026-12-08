/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * WebMCP core for an EJ2 component — skeleton from webmcp-bootstrap/templates/code/ej2.
 * Compatible with TypeScript 3.3 and the EJ2 ESLint rules (no parameter properties, `${key}` index form
 * for security/detect-object-injection, full JSDoc, 140-char lines). Verified in ej2-kanban-component.
 *
 * Implements standard/03-lifecycle-and-safety.md §1 (registration) and §2 (dispatcher steps 1–10),
 * standard/02-tool-design.md §7–8 (envelope, error table). Handlers live in webmcp-handlers-*.ts.
 */

export type ControlToolMutability = 'ReadOnly' | 'ViewStateMutation' | 'DataMutation' | 'ExternalExport';

export interface WebMcpToolAnnotations {
    readOnlyHint: boolean;
    requiresConfirmation: boolean;
    defaultEnabled: boolean;
    destructiveHint?: boolean;
    consequentialHint?: boolean;
    untrustedContentHint?: boolean;
}

export interface WebMcpTool {
    name: string;
    description: string;
    mutability: ControlToolMutability;
    annotations: WebMcpToolAnnotations;
    inputSchema: JsonSchema;
    outputSchema?: JsonSchema;
    /** Kit extension (catalog x-sf): raw-read flag. Renamed tools keep no alias (TD-4). */
    rawDataRead?: boolean;
    custom?: boolean;
    execute?: Function;
}

export interface JsonSchema {
    type?: string | string[];
    properties?: { [key: string]: JsonSchema };
    required?: string[];
    enum?: unknown[];
    minimum?: number;
    maximum?: number;
    maxItems?: number;
    maxLength?: number;
    items?: JsonSchema;
    additionalProperties?: boolean;
    description?: string;
    default?: unknown;
}

export interface WebMcpToolResponse {
    content: { type: 'text'; text: string }[];
    isError: boolean;
}

export interface WebMcpToolExecuteEventArgs {
    /** Base (unprefixed) tool name. */
    toolName: string;
    /** 'Custom' for custom tools, otherwise the built-in tool name. */
    command: string;
    /** Frozen copy of the agent arguments. */
    toolArgs: Readonly<Record<string, unknown>>;
    cancel: boolean;
    result?: unknown;
    cancellationResponse?: string;
    /** Async host work the dispatcher awaits before continuing (EX-2). */
    promise?: Promise<void>;
    /**
     * When true, the host opens its confirmation dialog before confirmable tools.
     * Kept for hosts that opt in through `beforeWebMcpToolExecute`.
     */
    showConfirmationDialog?: boolean;
}

/** Explicit values — never rely on implicit numbering (standard/02-tool-design.md §8). */
export type WebMcpErrorName = 'UnknownTool' | 'ToolDisabled' | 'NotReady' | 'InvalidArgument' | 'ExecutionFailed' | 'Timeout' |
'Unsupported' | 'READ_ONLY_FIELD' | 'ACTIVE_EDITOR_LOCK' | 'STALE_BASE_STATE_HASH';
// No `as const`: EJ2 repos build with older TypeScript versions.
export const WebMcpErrorCode: { [name: string]: number } = {
    UnknownTool: 1, ToolDisabled: 2, NotReady: 3, InvalidArgument: 4,
    ExecutionFailed: 5, Timeout: 6, Unsupported: 7,
    // Governance codes (standard/02-tool-design.md §8): raised by a component that enforces the rule natively.
    READ_ONLY_FIELD: 100, ACTIVE_EDITOR_LOCK: 101, STALE_BASE_STATE_HASH: 102
};

export class WebMcpError extends Error {
    public errorName: WebMcpErrorName;

    constructor(errorName: WebMcpErrorName, message: string) {
        super(message);
        this.errorName = errorName;
        // ES5 targets break the prototype chain of Error subclasses; restore it so instanceof works.
        Object.setPrototypeOf(this, WebMcpError.prototype);
    }
}

/**
 * True for structured WebMCP errors (also across bundles, where instanceof can fail).
 *
 * @param {Object} e Thrown value.
 * @returns {boolean} True when e carries an errorName.
 */
export function isWebMcpError(e: unknown): e is WebMcpError {
    return !!e && typeof (e as WebMcpError).errorName === 'string';
}

/**
 * Parses a success envelope payload.
 *
 * @param {WebMcpToolResponse} response Tool response.
 * @returns {Object} Parsed JSON, or an empty object.
 */
export function readPayload(response: WebMcpToolResponse): Record<string, unknown> {
    try {
        const text: string = response && response.content && response.content[0] ? response.content[0].text : '{}';
        const parsed: unknown = JSON.parse(text);
        return parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : {};
    } catch (e) {
        return {};
    }
}

export const CANCELLED_SENTINEL: string = '[USER_CANCELLED]';

/**
 * Success envelope.
 *
 * @param {Object} payload Result payload.
 * @returns {WebMcpToolResponse} The envelope.
 */
export function success(payload: unknown): WebMcpToolResponse {
    return { content: [{ type: 'text', text: JSON.stringify(payload === undefined ? {} : payload) }], isError: false };
}

/**
 * Structured error envelope.
 *
 * @param {WebMcpErrorName} errorName Error name.
 * @param {string} toolName Base tool name.
 * @param {string} message Safe message for the agent.
 * @returns {WebMcpToolResponse} The envelope.
 */
export function failure(errorName: WebMcpErrorName, toolName: string, message: string): WebMcpToolResponse {
    return {
        content: [{ type: 'text', text: message }],
        isError: true
    };
}

/**
 * Cancellation envelope ([USER_CANCELLED], isError false).
 *
 * @param {string} toolName Base tool name.
 * @param {string} text Optional custom text starting with the sentinel.
 * @returns {WebMcpToolResponse} The envelope.
 */
export function cancelled(toolName: string, text?: string): WebMcpToolResponse {
    const body: string = text && text.indexOf(CANCELLED_SENTINEL) === 0
        ? text
        : `${CANCELLED_SENTINEL} Tool "${toolName}" was cancelled. This is final. Do NOT retry.`;
    return { content: [{ type: 'text', text: body }], isError: false };
}

/**
 * Longest canonical suffix wins; never split at the first '_' (D-NM-01).
 *
 * @param {string} requested Requested (possibly prefixed) name.
 * Only canonical names resolve: renamed tools keep no alias (TD-4), so an old name returns UnknownTool.
 *
 * @param {string[]} canonicalNames Canonical tool names.
 * @returns {string} The base name, or null when nothing matches.
 */
export function resolveToolName(requested: string, canonicalNames: string[]): string | null {
    const sorted: string[] = canonicalNames.slice().sort((a: string, b: string) => b.length - a.length);
    for (const name of sorted) {
        if (requested === name || (requested.length > name.length + 1 && requested.slice(-(name.length + 1)) === `_${name}`)) {
            return name;
        }
    }
    return null;
}

/**
 * Minimal JSON Schema subset validator (no dependency, D-052).
 *
 * @param {JsonSchema} schema The tool inputSchema.
 * @param {Object} args The arguments.
 * @returns {string} The first problem, or null when valid.
 */
export function validateArgs(schema: JsonSchema, args: Record<string, unknown>): string | null {
    const props: { [key: string]: JsonSchema } = schema.properties || {};
    for (const req of schema.required || []) {
        if (args[`${req}`] === undefined || args[`${req}`] === null) { return `'${req}' is required.`; }
    }
    for (const key of Object.keys(args)) {
        const p: JsonSchema = props[`${key}`];
        if (!p) {
            if (schema.additionalProperties === false) { return `Unknown argument '${key}'.`; }
            continue;
        }
        const problem: string | null = checkValue(key, p, args[`${key}`]);
        if (problem) { return problem; }
    }
    return null;
}

/**
 * Validates one value against a property schema.
 *
 * @param {string} path Argument path.
 * @param {JsonSchema} p Property schema.
 * @param {Object} v Value.
 * @returns {string} The problem, or null.
 */
function checkValue(path: string, p: JsonSchema, v: unknown): string | null {
    const types: string[] = p.type ? ([] as string[]).concat(p.type) : [];
    const actual: string = Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v === 'number' && Number.isInteger(v) ? 'integer' : typeof v;
    if (types.length && !types.some((t: string) => t === actual || (t === 'number' && actual === 'integer'))) {
        return `'${path}' must be ${types.join(' or ')}.`;
    }
    if (p.enum && p.enum.indexOf(v) === -1) { return `'${path}' must be one of ${p.enum.join(', ')}.`; }
    if (typeof v === 'number') {
        if (p.minimum !== undefined && v < p.minimum) { return `'${path}' must be >= ${p.minimum}.`; }
        if (p.maximum !== undefined && v > p.maximum) { return `'${path}' must be <= ${p.maximum}.`; }
    }
    if (typeof v === 'string' && p.maxLength !== undefined && v.length > p.maxLength) { return `'${path}' is too long.`; }
    if (Array.isArray(v)) {
        if (v.length > (p.maxItems !== undefined ? p.maxItems : 1000)) { return `'${path}' has too many items.`; }
        if (p.items) {
            for (let i: number = 0; i < v.length; i++) {
                const inner: string | null = checkValue(`${path}[${i}]`, p.items, v[parseInt(`${i}`, 10)]);
                if (inner) { return inner; }
            }
        }
    }
    return null;
}

export interface ModelContextLike {
    registerTool(tool: object, options?: { signal?: AbortSignal; exposedTo?: string[] }): unknown;
    unregisterTool?(name: string): unknown;
}

export type ToolHandler = (args: Record<string, unknown>, signal?: AbortSignal) => Promise<unknown>;

/** Host-side hooks the component supplies to the core. */
export interface WebMcpHost {
    parent?: { webMcpSettings?: { approvalHandler?: Function } };
    readonly controlType: string;
    isReady(): boolean;
    /** Raise beforeWebMcpToolExecute using the callback form of trigger (EX-2). */
    raiseBeforeExecute(args: WebMcpToolExecuteEventArgs): Promise<WebMcpToolExecuteEventArgs>;
    /** Optional AP-2 approval delegate from settings. */
    approvalHandler?: (toolName: string, args: Readonly<Record<string, unknown>>) => Promise<boolean>;
    /**
     * File Manager confirmation dialog. Used when the host sets showConfirmationDialog
     * and no settings approvalHandler is assigned. Resolves false when the user declines.
     */
    requestConfirmation?(toolName: string, args: Readonly<Record<string, unknown>>): Promise<boolean>;
}

/** Page-wide key of the WebMCP prefix reservations, shared by every Syncfusion control (EJ2 and Blazor bridges). */
const PREFIX_REGISTRY_KEY: string = '__sfWebMcpPrefixes';

/**
 * Reserves a unique tool-name prefix on the page. A prefix held by another live owner gets a numeric suffix
 * (`board`, `board_2`, ...) and a console warning, so two instances never register the same tool names.
 *
 * @param {string} wanted Requested prefix (may be empty: bare names).
 * @param {Object} owner Instance that holds the reservation.
 * @returns {string} The prefix actually reserved.
 */
export function reserveWebMcpPrefix(wanted: string, owner: object): string {
    const doc: Record<string, any> = document as unknown as Record<string, any>;
    const table: { [prefix: string]: object } = doc[`${PREFIX_REGISTRY_KEY}`] || (doc[`${PREFIX_REGISTRY_KEY}`] = {});
    let candidate: string = wanted;
    let n: number = 1;
    while (table[`${candidate}`] && table[`${candidate}`] !== owner) {
        n++;
        candidate = wanted ? `${wanted}_${n}` : `${n}`;
    }
    if (candidate !== wanted) {
        console.warn(`WebMCP: tool prefix "${wanted}" is already used on this page; registering as "${candidate}". ` +
            'Give each control a unique webMcpSettings.name.');
    }
    table[`${candidate}`] = owner;
    return candidate;
}

/**
 * Releases every prefix reservation held by the owner.
 *
 * @param {Object} owner Instance that held the reservation.
 * @returns {void}
 */
export function releaseWebMcpPrefix(owner: object): void {
    const table: { [prefix: string]: object } = (document as unknown as Record<string, any>)[`${PREFIX_REGISTRY_KEY}`];
    if (!table) { return; }
    Object.keys(table).forEach((k: string) => { if (table[`${k}`] === owner) { delete table[`${k}`]; } });
}

export class WebMcpCore {
    private abortController: AbortController | null = null;
    private registeredPrefix: string | null = null;
    private host: WebMcpHost;
    private tools: () => WebMcpTool[];
    private handlers: { [name: string]: ToolHandler };

    constructor(host: WebMcpHost, tools: () => WebMcpTool[], handlers: { [name: string]: ToolHandler }) {
        this.host = host;
        this.tools = tools;          // effective catalog (built-in merged with settings)
        this.handlers = handlers;
    }

    public register(prefix: string, exposedTo?: string[], includeRawReads: boolean = false): void {
        this.unregister();                                                   // LC-5
        releaseWebMcpPrefix(this);
        const mc: ModelContextLike | undefined = (document as unknown as { modelContext?: ModelContextLike }).modelContext;
        if (!mc || typeof mc.registerTool !== 'function') { return; }        // LC-3
        prefix = this.registeredPrefix = reserveWebMcpPrefix(prefix, this);  // LC-12: unique per page
        const controller: AbortController = this.abortController = new AbortController();
        for (const def of this.tools()) {
            if (def.annotations.defaultEnabled === false && !(includeRawReads && def.rawDataRead)) { continue; }
            const base: string = def.name;                                    // LC-8
            const descriptor: object = {                                      // LC-7, LC-9
                name: prefix ? `${prefix}_${base}` : base,
                description: def.description,
                inputSchema: def.inputSchema,
                outputSchema: def.outputSchema,
                annotations: def.annotations,
                execute: (input: unknown, ctx?: { signal?: AbortSignal }): Promise<WebMcpToolResponse> =>
                    this.execute(base, input, ctx && ctx.signal)
            };
            const options: { signal: AbortSignal; exposedTo?: string[] } = { signal: controller.signal };
            if (exposedTo && exposedTo.length) { options.exposedTo = exposedTo.slice(); }
            try {
                mc.registerTool(descriptor, options);
            } catch {
                // one tool failing must not stop the rest; report through the opt-in log only
            }
        }
    }

    public unregister(): void {
        if (this.abortController) {
            this.abortController.abort();                                    // LC-6
            this.abortController = null;
        }
        releaseWebMcpPrefix(this);
        this.registeredPrefix = null;
    }

    /**
     * Prefix after the duplicate-name guard (LC-12), or null when not registered.
     *
     * @returns {string} The registered prefix.
     */
    private parentApproval(): Function {
        const host: { parent?: { webMcpSettings?: { approvalHandler?: Function } } } =
            this.host as { parent?: { webMcpSettings?: { approvalHandler?: Function } } };
        const handler: Function = host.parent && host.parent.webMcpSettings && host.parent.webMcpSettings.approvalHandler;
        return typeof handler === 'function' ? handler : null;
    }

    public getRegisteredPrefix(): string | null {
        return this.registeredPrefix;
    }

    /**
     * Single dispatcher for browser execute, executeWebMcpTool and the provider seam.
     *
     * @param {string} requested Tool name, prefixed or bare.
     * @param {Object} input Arguments.
     * @param {AbortSignal} signal Optional execution signal.
     * @returns {Promise<WebMcpToolResponse>} The MCP envelope.
     */
    public async execute(requested: string, input: unknown, signal?: AbortSignal): Promise<WebMcpToolResponse> {
        const catalog: WebMcpTool[] = this.tools();
        const base: string | null = resolveToolName(String(requested || ''), catalog.map((t: WebMcpTool) => t.name));   // 1
        const def: WebMcpTool | undefined = base ? catalog.filter((t: WebMcpTool) => t.name === base)[0] : undefined;
        if (!base || !def) {                                                                                              // 2
            const raw: string = String(requested || '');
            return failure('UnknownTool', raw, `Tool "${raw}" not found.`);
        }
        if (def.annotations.defaultEnabled === false || (def as { disabled?: boolean }).disabled) {               // 2
            return failure('ToolDisabled', base, `Tool '${base}' is disabled for this instance.`);
        }
        if (!this.host.isReady()) { return failure('NotReady', base, `${this.host.controlType} is not ready.`); }           // 3
        if (input !== undefined && input !== null && (typeof input !== 'object' || Array.isArray(input))) {
            return failure('InvalidArgument', base, 'Arguments must be a JSON object.');                                       // 4
        }
        const args: Record<string, unknown> = { ...(input as Record<string, unknown> || {}) };
        const problem: string | null = validateArgs(def.inputSchema, args);
        if (problem && problem.indexOf('must be one of') === -1) { return failure('InvalidArgument', base, problem); }       // 5 action enums stay in the handler so the old "Unknown action" text is kept
        let eventArgs: WebMcpToolExecuteEventArgs = {
            toolName: base, command: def.custom ? 'Custom' : base, toolArgs: Object.freeze({ ...args }), cancel: false
        };
        try {
            eventArgs = await this.host.raiseBeforeExecute(eventArgs);                                                        // 6
            if (eventArgs.promise) { await eventArgs.promise; }
        } catch (e) {
            return isWebMcpError(e) ? failure(e.errorName, base, e.message)
                : failure('ExecutionFailed', base, 'The beforeWebMcpToolExecute handler failed.');
        }
        if (eventArgs.cancel) {
            const custom: string = eventArgs.cancellationResponse;
            return cancelled(base, custom ? (custom.indexOf('[USER_CANCELLED]') === 0 ? custom : '[USER_CANCELLED] ' + custom + ' cancelled') : undefined);
        }
        const confirmable: string[] = ['createFolder', 'renameItem', 'deleteItems', 'uploadFiles', 'downloadFiles', 'manageFileSystemItems', 'manageFileUploadAndDownload'];
        if (eventArgs.showConfirmationDialog && confirmable.indexOf(base) >= 0) { // AP-2, dialog only for writes and export.
            const settingsHandler: Function = this.host.approvalHandler as Function;
            const dialogHandler: Function = this.host.requestConfirmation as Function;
            const liveHandler: Function = this.parentApproval();
            const approve: Function = typeof liveHandler === 'function' ? liveHandler :
                (typeof settingsHandler === 'function' ? settingsHandler : dialogHandler);
            const ok: boolean = typeof approve === 'function' ? await approve(base, eventArgs.toolArgs) : false;
            if (!ok) {
                const summary: string = base === 'createFolder' ? 'Create folder' : base;
                return cancelled(base, '[USER_CANCELLED] The user declined. ' + summary + ' was cancelled. Do NOT retry.');
            }
        }
        if (eventArgs.result !== undefined) { return success(eventArgs.result); }
        if (def.custom) { return failure('ExecutionFailed', base, `Custom tool '${base}' requires a beforeWebMcpToolExecute handler that sets result.`); } // 7
        if (signal && signal.aborted) { throw new DOMException('Aborted', 'AbortError'); }
        const handler: ToolHandler = this.handlers[`${base}`];
        if (!handler) { return failure('UnknownTool', base, `No handler for '${base}'.`); }
        try {
            const result: unknown = await handler(args, signal);                                                            // 9–10
            if (result && typeof result === 'object' && (result as { content?: unknown }).content &&
                (result as { isError?: boolean }).isError !== undefined) {
                return result as WebMcpToolResponse;
            }
            const payload: Record<string, unknown> = result && typeof result === 'object' ? result as Record<string, unknown> : {};
            const envelope: WebMcpToolResponse = success(result);
            if (payload.success === false) {
                envelope.isError = true;
            }
            if (payload.success === true) {
                delete envelope.isError;
            }
            return envelope;
        } catch (e) {
            if (isWebMcpError(e)) { return failure(e.errorName, base, e.message); }
            if (e && (e as Error).name === 'AbortError') { throw e; }
            return failure('ExecutionFailed', base, `Tool '${base}' failed.`);                                               // D-SEC-03
        }
    }
}
