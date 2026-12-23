/**
 * Transports (source spec 12-core-runtime.md §3.8, 11-protocol.md §4).
 * A transport turns a RunRequest into a sequence of AASP events delivered through handlers.
 */
import {
    AaspEvent, RunRequest, Config, ToolPart, Source, Usage, Timing, FilePart,
    QuestionAnswer, QuestionOption, PlanItem, PlanItemStatus, UiSpec, DiffPart,
    QueuedPlanAction, RunSettings
} from './types';
import { uid } from './format';

export type ApprovalDecision = 'allow_once' | 'always_allow' | 'deny';

/** What the user changed or said when deciding a tool call. */
export interface ApprovalDetails {
    /** Arguments edited by the user (the tool runs with these). */
    args?: unknown;
    /** Why the call was denied, or what to do instead; sent to the model. */
    reason?: string;
}

/** A tool-call decision with its details. */
export interface ApprovalResult extends ApprovalDetails {
    decision: ApprovalDecision;
}

/** The user's decision on a proposed plan. */
export interface PlanDecision {
    approved: boolean;
    /** Steps as edited by the user. */
    items?: PlanItem[];
    /** Feedback for the model (why the plan was rejected or changed). */
    feedback?: string;
    /** Mode chosen to run queued Plan actions (`auto` or `manual`). */
    mode?: 'auto' | 'manual';
}

/** The user's choice on a generated card or form. */
export interface UiSubmission {
    actionId: string;
    values: { [fieldId: string]: unknown };
}

/** A clarifying question (`RunSink.askQuestion`). Options may be plain strings. */
export interface QuestionRequest {
    questionId?: string;
    header?: string;
    prompt: string;
    options?: (QuestionOption | string)[];
    multiSelect?: boolean;
    allowText?: boolean;
    placeholder?: string;
}

/** A plan (`RunSink.updatePlan` / `proposePlan`). Items may be plain strings (status `pending`). */
export interface PlanRequest {
    planId?: string;
    title?: string;
    items: (string | { id?: string; text: string; status?: PlanItemStatus; detail?: string })[];
    status?: 'active' | 'complete' | 'cancelled';
    queuedActions?: QueuedPlanAction[];
}

/** An agent run started with `RunSink.startAgent`. */
export interface Request {
    agentId: string;
    agentRunId?: string;
    task?: string;
}

export interface TransportError {
    code: string;
    message: string;
    retryable?: boolean;
    status?: number;
}

export interface TransportHandlers {
    onEvent: (e: AaspEvent) => void;
    onError: (error: TransportError) => void;
    onClose: () => void;
}

export interface RunHandle {
    abort: () => void;
}

/** Localized text for what a transport shows in the view (connector names, tool results); `key` is a `provider.*` string key. */
export type Localizer = (key: string, args?: { [key: string]: string | number }) => string;

/** Contract implemented by every transport. */
export interface Transport {
    start(request: RunRequest, handlers: TransportHandlers): RunHandle;
    cancel(runId: string): void;
    approve(runId: string, toolCallId: string, decision: ApprovalDecision, details?: ApprovalDetails): void;
    sendActionResult?(runId: string, actionCallId: string, result: unknown): void;
    /** Answer to a clarifying question (`null`: skipped). */
    answerQuestion?(runId: string, questionId: string, answer: QuestionAnswer | null): void;
    /** Decision on a proposed plan. */
    decidePlan?(runId: string, planId: string, decision: PlanDecision): void;
    /** Choice on a blocking card or form. */
    submitUi?(runId: string, uiId: string, submission: UiSubmission): void;
    /** Accept or reject a proposed change (any time, also after the run). */
    decideDiff?(diffId: string, accept: boolean, messageId: string): void;
    /** Undoes the changes made after a checkpoint. */
    restoreCheckpoint?(checkpointId: string): Promise<void>;
    /**
     * Snapshots the working tree before a turn's file edits. Returns the snapshot id, or an id plus the files that
     * step changed. The host holds the bytes. A plain id is still valid.
     */
    checkpointCreate?(label: string): Promise<string | { id: string; files?: { path: string; added?: number; removed?: number }[] }>;
    /** Files a snapshot would restore, when the host recorded them. Absent means the component cannot count files. */
    checkpointFiles?(snapshotId: string): { path: string; added?: number; removed?: number }[];
    /** Summarizes discarded turns. Optional; the runtime falls back locally when it is absent or rejects. */
    summarize?(text: string, instruction: string): Promise<string>;
    /** Sends a message to the running response; returns false when the run cannot take it (it is queued instead). */
    steer?(runId: string, text: string): boolean;
    /** True when the running response takes steering messages (without this method: `config.features.steering`). */
    acceptsSteering?(runId: string): boolean;
    decideProposal?(runId: string, proposalId: string, accept: boolean): void;
    getConfig?(): Promise<Config>;
    upload?(file: File): Promise<{ fileId: string; thumbnailUrl?: string }>;
    removeUpload?(fileId: string): void;
    /**
     * Reports a rating: 'positive', 'negative' (with reason ids and comment) or null when the user cleared the rating.
     */
    sendFeedback?(messageId: string, value: string | null, reasons: string[], comment: string): void;
    setPermission?(connectorId: string, toolId: string, permission: string): void;
    setConnectorEnabled?(connectorId: string, enabled: boolean): void;
    connect?(connectorId: string): Promise<{ authorizationUrl?: string }>;
    /**
     * Reconnects to a run whose stream dropped, from the event after `lastEventId`. The runtime calls it (with backoff) when
     * the run reports `connection_lost`; without it, the run fails and can be continued or retried.
     */
    resume?(runId: string, lastEventId: number, handlers: TransportHandlers): RunHandle;
    /** Resolves true when the service can be reached (any HTTP response); used to detect when the connection is back. */
    checkConnection?(): Promise<boolean>;
    /** Receives the control's localized text for what the transport shows in the view (connector names, tool results). */
    setLocalizer?(t: Localizer): void;
    /**
     * Built-in capabilities of the transport: `'webSearch'`, `'imageGeneration'`, `'mcpServers'`. Without this method,
     * every capability is assumed.
     */
    supportedCapabilities?(): string[];
    /**
     * Receives the provider settings set on the view (only the set values, or null), for what the transport lists before
     * a request, such as connectors. Requests carry the same values in `RunRequest.settings`.
     */
    setSettings?(settings: RunSettings): void;
}

export interface AaspTransportOptions {
    endpoint: string;
    /** Headers added to every request; a function is read before every request (so changes apply at once). */
    headers?: { [key: string]: string } | (() => { [key: string]: string });
    /** Returns a bearer token; called before every request. */
    getAuthToken?: () => Promise<string>;
    csrf?: { header: string; value: string };
}

/**
 * Milliseconds to wait from a `Retry-After` header (seconds or an HTTP date), clamped to 1–60 s; 5 s when missing or invalid.
 *
 * @param {string} value - Header value.
 * @param {number} now - Current time (default `Date.now()`).
 * @returns {number} Milliseconds.
 */
export function retryAfterMs(value: string, now?: number): number {
    const text2: string = (value || '').trim();
    let index: number = 5;
    if (/^\d+(?:\.\d+|)$/.test(text2)) {
        index = parseFloat(text2);
    } else if (text2) {
        const at: number = Date.parse(text2);
        if (!isNaN(at)) {
            index = (at - (now === undefined ? Date.now() : now)) / 1000;
        }
    }
    return Math.round(Math.min(60, Math.max(1, index)) * 1000);
}

/**
 * AIAssistView Stream Protocol v1 over SSE.
 */
export class AaspTransport implements Transport {
    private o: AaspTransportOptions;

    constructor(options: AaspTransportOptions) {
        this.o = Object.assign({}, options);
    }

    /**
     * Changes the request headers, the token callback or the CSRF header; the next request uses them (no new transport needed).
     *
     * @param {Object} options - `headers`, `getAuthToken` and `csrf` to replace.
     * @param {Object} options.headers - Extra request headers.
     * @param {Function} options.getAuthToken - Returns the bearer token of a request.
     * @param {Object} options.csrf - CSRF header sent with the requests that change data.
     * @param {string} options.csrf.header - Header name.
     * @param {string} options.csrf.value - Header value.
     * @returns {void}
     */
    public setRequestOptions(options: { headers?: AaspTransportOptions['headers']; getAuthToken?: () => Promise<string>;
        csrf?: { header: string; value: string } }): void {
        for (const key2 of Object.keys(options || {})) {
            (this.o as unknown as { [key: string]: unknown })[key2 as string] = (options as { [key: string]: unknown })[key2 as string];
        }
    }

    private url(path: string): string {
        return this.o.endpoint.replace(/\/+$/, '') + path;
    }

    private async headers(json: boolean, write: boolean): Promise<{ [key: string]: string }> {
        const extra: { [key: string]: string } = typeof this.o.headers === 'function' ?
            (this.o.headers as () => { [key: string]: string })() : this.o.headers as { [key: string]: string };
        const host: { [key: string]: string } = Object.assign({ 'X-AASP-Version': '1' }, extra || {});
        if (json) {
            host['Content-Type'] = 'application/json';
        }
        if (write && this.o.csrf) {
            host[this.o.csrf.header] = this.o.csrf.value;
        }
        if (this.o.getAuthToken) {
            const token: string = await this.o.getAuthToken();
            if (token) {
                host.Authorization = 'Bearer ' + token;
            }
        }
        return host;
    }

    private async send(method: string, path: string, body?: unknown): Promise<Response> {
        const h: { [key: string]: string } = await this.headers(body !== undefined, method !== 'GET');
        return fetch(this.url(path), { method: method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin' });
    }

    public async getConfig(): Promise<Config> {
        const result: Response = await this.send('GET', '/config');
        if (!result.ok) {
            throw new Error('config ' + result.status);
        }
        return result.json();
    }

    public start(request: RunRequest, handlers: TransportHandlers): RunHandle {
        return this.stream(handlers, 0, true, true, (h: { [key: string]: string }, signal: AbortSignal): Promise<Response> =>
            fetch(this.url('/runs'), { method: 'POST', headers: h, body: JSON.stringify(request), credentials: 'same-origin', signal: signal }));
    }

    /**
     * Reconnects to a dropped run stream (`GET /runs/{id}/stream` with `Last-Event-ID`, AV-RES-04). The runtime calls it with
     * backoff when the run reports `connection_lost`.
     *
     * @param {string} runId - Run id.
     * @param {number} lastEventId - Id of the last event received.
     * @param {TransportHandlers} handlers - Handlers of the run.
     * @returns {RunHandle} Handle.
     */
    public resume(runId: string, lastEventId: number, handlers: TransportHandlers): RunHandle {
        const open: (h: { [key: string]: string }, signal: AbortSignal) => Promise<Response> =
            (h: { [key: string]: string }, signal: AbortSignal): Promise<Response> => {
                h['Last-Event-ID'] = String(lastEventId || 0);
                return fetch(this.url('/runs/' + encodeURIComponent(runId) + '/stream'), { headers: h, credentials: 'same-origin', signal: signal });
            };
        return this.stream(handlers, lastEventId || 0, false, false, open);
    }

    /**
     * True when the server answers `GET /config` with any HTTP status (the network and the server can be reached).
     *
     * @returns {Promise<boolean>} Reachable.
     */
    public checkConnection(): Promise<boolean> {
        return this.send('GET', '/config').then((): boolean => true, (): boolean => false);
    }

    /**
     * Opens a run stream and delivers its events. A `429` (with or without the `rate_limited` code) is retried once after
     * `Retry-After`. A stream that cannot be opened or ends before `run.finished` reports `connection_lost`.
     *
     * @param {TransportHandlers} handlers - Handlers.
     * @param {number} lastId - Id of the last event already delivered (later duplicates are skipped).
     * @param {boolean} json - The request has a JSON body.
     * @param {boolean} write - The request changes state (CSRF header).
     * @param {Function} open - Sends the request with the headers and abort signal.
     * @returns {RunHandle} Handle.
     */
    private stream(handlers: TransportHandlers, lastId: number, json: boolean, write: boolean,
                   open: (h: { [key: string]: string }, signal: AbortSignal) => Promise<Response>): RunHandle {
        let aborted: boolean = false;
        const controller: AbortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
        let finished: boolean = false;
        const deliver: (e: AaspEvent) => void = (e: AaspEvent): void => {
            if (aborted || (e.id && e.id <= lastId)) {
                return;
            }
            lastId = Math.max(lastId, e.id || 0);
            if (e.event === 'run.finished') {
                finished = true;
            }
            handlers.onEvent(e);
        };
        const consume: (r: Response) => Promise<void> = async (r: Response): Promise<void> => {
            if (!r.ok) {
                let err: TransportError & { retryAfter?: number } = { code: 'internal', message: '', status: r.status };
                try {
                    const innerIndex: { error?: TransportError } = await r.json();
                    if (innerIndex && innerIndex.error) {
                        err = Object.assign(err, innerIndex.error);
                    }
                } catch (e) { /* non-JSON error body */ }
                if (r.status === 401) {
                    err.code = 'unauthorized';
                }
                if (r.status === 429 && (!err.code || err.code === 'internal')) {
                    err.code = 'rate_limited';
                }
                // A wait time only where the server gives one or the request was rate limited (default 5 s then).
                const retryHeader: string = r.headers.get('Retry-After');
                if (retryHeader || err.code === 'rate_limited' || err.code === 'quota_exceeded') {
                    err.retryAfter = retryAfterMs(retryHeader);
                }
                throw err;
            }
            await readSse(r, deliver, (): boolean => aborted);
        };
        const run: () => Promise<void> = async (): Promise<void> => {
            let rateRetried: boolean = false;
            for (;;) {
                try {
                    const host: { [key: string]: string } = await this.headers(json, write);
                    await consume(await open(host, controller ? controller.signal : undefined));
                    break;
                } catch (e) {
                    const err: TransportError & { retryAfter?: number } = e;
                    if (aborted) {
                        return;
                    }
                    if (err && err.code === 'rate_limited' && !rateRetried) {
                        rateRetried = true;
                        await delay(err.retryAfter || 5000);
                        if (aborted) {
                            return;
                        }
                        continue;
                    }
                    if (err && err.status) {
                        handlers.onError(err);
                        handlers.onClose();
                        return;
                    }
                    // A network failure or a dropped stream.
                    break;
                }
            }
            if (aborted) {
                return;
            }
            if (!finished) {
                handlers.onError({ code: 'connection_lost', message: '', retryable: true });
            }
            handlers.onClose();
        };
        run();
        return {
            abort: (): void => {
                aborted = true;
                if (controller) {
                    controller.abort();
                }
            }
        };
    }

    public cancel(runId: string): void {
        this.send('POST', '/runs/' + encodeURIComponent(runId) + '/cancel', {}).catch((): void => undefined);
    }

    public approve(runId: string, toolCallId: string, decision: ApprovalDecision, details?: ApprovalDetails): void {
        this.send('POST', '/runs/' + encodeURIComponent(runId) + '/approvals',
                  Object.assign({ toolCallId: toolCallId, decision: decision }, details || {})).catch((): void => undefined);
    }

    public answerQuestion(runId: string, questionId: string, answer: QuestionAnswer | null): void {
        this.send('POST', '/runs/' + encodeURIComponent(runId) + '/questions/' + encodeURIComponent(questionId), { answer: answer })
            .catch((): void => undefined);
    }

    public decidePlan(runId: string, planId: string, decision: PlanDecision): void {
        this.send('POST', '/runs/' + encodeURIComponent(runId) + '/plans/' + encodeURIComponent(planId), decision).catch((): void => undefined);
    }

    public submitUi(runId: string, uiId: string, submission: UiSubmission): void {
        this.send('POST', '/runs/' + encodeURIComponent(runId) + '/ui/' + encodeURIComponent(uiId), submission).catch((): void => undefined);
    }

    public decideDiff(diffId: string, accept: boolean, messageId: string): void {
        this.send('POST', '/diffs/' + encodeURIComponent(diffId), { accept: accept, messageId: messageId }).catch((): void => undefined);
    }

    public async restoreCheckpoint(checkpointId: string): Promise<void> {
        const result: Response = await this.send('POST', '/checkpoints/' + encodeURIComponent(checkpointId) + '/restore', {});
        if (!result.ok) {
            throw new Error('restore ' + result.status);
        }
    }

    public steer(runId: string, text: string): boolean {
        this.send('POST', '/runs/' + encodeURIComponent(runId) + '/steer', { text: text }).catch((): void => undefined);
        return true;
    }

    public sendActionResult(runId: string, actionCallId: string, result: unknown): void {
        this.send('POST', '/runs/' + encodeURIComponent(runId) + '/actions/' + encodeURIComponent(actionCallId), { result: result })
            .catch((): void => undefined);
    }

    public decideProposal(runId: string, proposalId: string, accept: boolean): void {
        this.send('POST', '/runs/' + encodeURIComponent(runId) + '/state-proposals/' + encodeURIComponent(proposalId), { accept: accept })
            .catch((): void => undefined);
    }

    public async upload(file: File): Promise<{ fileId: string; thumbnailUrl?: string }> {
        const host: { [key: string]: string } = await this.headers(false, true);
        const body: FormData = new FormData();
        body.append('file', file, file.name);
        const r: Response = await fetch(this.url('/uploads'), { method: 'POST', headers: host, body: body, credentials: 'same-origin' });
        if (!r.ok) {
            throw new Error('upload ' + r.status);
        }
        return r.json();
    }

    public removeUpload(fileId: string): void {
        this.send('DELETE', '/uploads/' + encodeURIComponent(fileId)).catch((): void => undefined);
    }

    public sendFeedback(messageId: string, value: string | null, reasons: string[], comment: string): void {
        this.send('POST', '/feedback', { messageId: messageId, value: value, reasons: reasons, comment: comment }).catch((): void => undefined);
    }

    public setPermission(connectorId: string, toolId: string, permission: string): void {
        this.send('PUT', '/permissions/' + encodeURIComponent(connectorId) + '/' + encodeURIComponent(toolId), { permission: permission })
            .catch((): void => undefined);
    }

    public setConnectorEnabled(connectorId: string, enabled: boolean): void {
        this.send('PATCH', '/connectors/' + encodeURIComponent(connectorId), { enabled: enabled }).catch((): void => undefined);
    }

    public async connect(connectorId: string): Promise<{ authorizationUrl?: string }> {
        const result2: Response = await this.send('POST', '/connectors/' + encodeURIComponent(connectorId) + '/connect', {});
        return result2.ok ? result2.json() : {};
    }
}

/**
 * Resolves after `ms` milliseconds.
 *
 * @param {number} ms - Milliseconds.
 * @returns {Promise<void>} Resolves after the delay.
 */
function delay(ms: number): Promise<void> {
    return new Promise<void>((resolve: () => void): void => {
        setTimeout(resolve, ms);
    });
}

/**
 * Reads a `text/event-stream` response and delivers each event.
 *
 * @param {Response} r - Response.
 * @param {Function} deliver - Event callback.
 * @param {Function} stopped - Returns true to stop reading.
 * @returns {Promise<void>} Completes at end of stream.
 */
export async function readSse(r: Response, deliver: (e: AaspEvent) => void, stopped: () => boolean): Promise<void> {
    const reader: ReadableStreamDefaultReader = r.body.getReader();
    const decoder: TextDecoder = new TextDecoder();
    let buffer: string = '';
    let id: number = 0;
    let name: string = 'message';
    let data: string[] = [];
    const dispatch: () => void = (): void => {
        if (data.length) {
            let parsed: { [key: string]: unknown } = {};
            try {
                parsed = JSON.parse(data.join('\n'));
            } catch (e) { /* ignore malformed data */ }
            deliver({ id: id, event: name, data: parsed });
        }
        name = 'message';
        data = [];
    };
    for (;;) {
        if (stopped()) {
            // Cancelling an aborted stream rejects; nothing waits for it.
            reader.cancel().catch((): void => undefined);
            return;
        }
        let chunk: { done: boolean; value?: Uint8Array };
        try {
            chunk = await reader.read();
        } catch (e) {
            if (stopped()) {
                // The user stopped the response (the request was aborted).
                return;
            }
            throw e;
        }
        if (chunk.done) {
            break;
        }
        buffer += decoder.decode(chunk.value, { stream: true });
        let nl: number = buffer.search(/\r?\n/);
        while (nl > -1) {
            const line: string = buffer.slice(0, nl);
            buffer = buffer.slice(buffer[nl as number] === '\r' ? nl + 2 : nl + 1);
            if (line === '') {
                dispatch();
            } else if (line[0] !== ':') {
                const index: number = line.indexOf(':');
                const field: string = index < 0 ? line : line.slice(0, index);
                const value: string = index < 0 ? '' : line.slice(index + 1).replace(/^ /, '');
                if (field === 'id') {
                    id = parseInt(value, 10) || 0;
                } else if (field === 'event') {
                    name = value;
                } else if (field === 'data') {
                    data.push(value);
                }
            }
            nl = buffer.search(/\r?\n/);
        }
    }
    dispatch();
}

/**
 * Producer API handed to host-driven and simulated runs. Each method emits one AASP event.
 */
export class RunSink {
    public cancelled: boolean = false;
    /**
     * Drops this sink from its transport. Replaced by the transport that owns the run.
     *
     * @returns {void}
     */
    public release: () => void = (): void => undefined;
    private seq: number = 0;
    private handlers: TransportHandlers;
    private closed: boolean = false;
    private approvals: { [toolCallId: string]: (r: ApprovalResult) => void } = {};
    private inputs: { [id: string]: { resolve: (value: unknown) => void; fallback: unknown } } = {};
    private agentUsage: Usage = null;
    private steerListeners: ((text: string) => void)[] = [];
    private cancelListeners: (() => void)[] = [];
    public readonly runId: string;
    public readonly request: RunRequest;

    constructor(runId: string, request: RunRequest, handlers: TransportHandlers) {
        this.runId = runId;
        this.request = request;
        this.handlers = handlers;
    }

    /**
     * Emits a raw event.
     *
     * @param {string} event - Event name.
     * @param {Object} data - Event data.
     * @returns {void}
     */
    public emit(event: string, data?: { [key: string]: unknown }): void {
        // Follow-up suggestions are the one event that arrives after the answer is finished. Everything else stops.
        if (this.cancelled || (this.closed && event !== 'suggestions')) {
            return;
        }
        this.handlers.onEvent({ id: ++this.seq, event: event, data: data || {} });
        if (event === 'run.finished') {
            this.closed = true;
            // Tell the view the answer is done, but keep the sink so a cancel during follow-ups can still find it.
            if (this.handlers.onClose) {
                this.handlers.onClose();
            }
        }
    }

    /**
     * True while the response can still change: not stopped and not finished.
     *
     * @returns {boolean} Open state.
     */
    public isOpen(): boolean {
        return !this.cancelled && !this.closed;
    }

    public started(model?: string): void {
        this.emit('run.started', { runId: this.runId, messageId: this.request.assistantMessageId, model: model || this.request.model });
    }

    public reasoning(text: string): void { this.emit('reasoning.delta', { text: text }); }
    public reasoningDone(durationMs?: number): void { this.emit('reasoning.done', { durationMs: durationMs }); }
    public text(text: string): void { this.emit('text.delta', { text: text }); }
    public toolCall(part: Partial<ToolPart>): void { this.emit('tool.call', part as { [key: string]: unknown }); }
    public toolResult(data: { toolCallId: string; status: string; result?: unknown; error?: string; durationMs?: number }): void {
        this.emit('tool.result', data as { [key: string]: unknown });
    }
    public source(src: Source & { index: number }): void { this.emit('source', src as unknown as { [key: string]: unknown }); }
    public file(f: Partial<FilePart>): void { this.emit('file', f as { [key: string]: unknown }); }
    public suggestions(items: string[]): void { this.emit('suggestions', { items: items }); }
    public usage(u: Usage): void {
        // Usage of sub-agent runs (`addUsage`) is part of the response's usage.
        const item: Usage = this.agentUsage;
        const total: Usage = item ? {
            inputTokens: (u.inputTokens || 0) + item.inputTokens, cachedInputTokens: (u.cachedInputTokens || 0) + item.cachedInputTokens,
            outputTokens: (u.outputTokens || 0) + item.outputTokens, reasoningTokens: (u.reasoningTokens || 0) + item.reasoningTokens
        } : u;
        // The tool-call count and the estimated flag of the producer are kept (also when sub-agent usage is added).
        if (item && u.toolCalls !== undefined) {
            total.toolCalls = u.toolCalls;
        }
        if (item && (u.estimated || item.estimated)) {
            total.estimated = true;
        }
        this.emit('usage', total as unknown as { [key: string]: unknown });
    }

    /**
     * Adds the usage of a nested run (a provider's sub-agent) to the usage this sink reports.
     *
     * @param {Usage} u - Usage of the nested run.
     * @returns {void}
     */
    public addUsage(u: Usage): void {
        const item2: Usage = this.agentUsage || { inputTokens: 0, cachedInputTokens: 0, outputTokens: 0, reasoningTokens: 0 };
        this.agentUsage = {
            inputTokens: item2.inputTokens + Number(u && u.inputTokens || 0),
            cachedInputTokens: item2.cachedInputTokens + Number(u && u.cachedInputTokens || 0),
            outputTokens: item2.outputTokens + Number(u && u.outputTokens || 0),
            reasoningTokens: item2.reasoningTokens + Number(u && u.reasoningTokens || 0)
        };
        if (item2.estimated || (u && u.estimated)) {
            this.agentUsage.estimated = true;
        }
    }
    public timing(t: Timing): void { this.emit('timing', t as unknown as { [key: string]: unknown }); }
    public title(title: string): void { this.emit('title', { threadId: this.request.threadId, title: title }); }
    public error(message: string, code?: string, retryable?: boolean): void {
        this.emit('error', { code: code || 'internal', message: message, retryable: retryable !== false });
    }
    public finish(status?: 'complete' | 'stopped' | 'error', canContinue?: boolean, durationMs?: number): void {
        this.emit('run.finished', { status: status || 'complete', canContinue: !!canContinue, durationMs: durationMs });
    }

    /**
     * Pauses for a human approval of a tool call.
     *
     * @param {string} toolCallId - Tool call.
     * @returns {Promise<ApprovalDecision>} The decision.
     */
    public requestApproval(toolCallId: string): Promise<ApprovalDecision> {
        if (this.cancelled || this.closed) {
            return Promise.resolve('deny' as ApprovalDecision);
        }
        // Resolves in the same tick as the decision (no extra `then`).
        const decision: Promise<ApprovalDecision> = new Promise<ApprovalDecision>(
            (resolve: (d: ApprovalDecision) => void): void => {
                this.approvals[toolCallId as string] = (r: ApprovalResult): void => resolve(r.decision);
            });
        this.emit('tool.approval_required', { toolCallId: toolCallId });
        return decision;
    }

    /**
     * Pauses for a human approval of a tool call; the result carries arguments edited by the user and the reason of a denial.
     *
     * @param {string} toolCallId - Tool call.
     * @param {string} agentRunId - Agent run that made the call (multi-agent responses).
     * @returns {Promise<ApprovalResult>} The decision with its details.
     */
    public requestApprovalDetails(toolCallId: string, agentRunId?: string): Promise<ApprovalResult> {
        if (this.cancelled || this.closed) {
            return Promise.resolve({ decision: 'deny' } as ApprovalResult);
        }
        // Registered before the event goes out, so a handler may approve synchronously.
        const result: Promise<ApprovalResult> = new Promise<ApprovalResult>((resolve: (r: ApprovalResult) => void): void => {
            this.approvals[toolCallId as string] = resolve;
        });
        this.emit('tool.approval_required', agentRunId ? { toolCallId: toolCallId, agentRunId: agentRunId } : { toolCallId: toolCallId });
        return result;
    }

    /**
     * Registers a pending input; `fallback` is the value it resolves with when the run is cancelled.
     *
     * @param {string} id - Input id.
     * @param {*} fallback - Value on cancel.
     * @returns {Promise} Resolves with the user's input.
     */
    private waitFor<T>(id: string, fallback: T): Promise<T> {
        // Nothing can answer a finished or stopped response: settle at once instead of waiting forever.
        if (this.cancelled || this.closed) {
            return Promise.resolve(fallback);
        }
        return new Promise<T>((resolve: (v: T) => void): void => {
            this.inputs[id as string] = { resolve: resolve as (v: unknown) => void, fallback: fallback };
        });
    }

    /**
     * Asks the user a clarifying question and waits for the answer.
     *
     * @param {QuestionRequest} q - Question, options (strings or `{ id, label, description }`), `multiSelect`, `allowText`.
     * @returns {Promise<QuestionAnswer>} The answer, or null when the user skipped the question or stopped the response.
     */
    public askQuestion(q: QuestionRequest): Promise<QuestionAnswer | null> {
        const id: string = q.questionId || 'q_' + uid();
        const answer: Promise<QuestionAnswer | null> = this.waitFor<QuestionAnswer | null>(id, null);
        this.emit('question', {
            questionId: id, header: q.header, prompt: q.prompt, multiSelect: !!q.multiSelect, placeholder: q.placeholder,
            allowText: q.allowText !== undefined ? q.allowText : !(q.options && q.options.length),
            options: (q.options || []).map((o: QuestionOption | string, i: number): QuestionOption =>
                typeof o === 'string' ? { id: String(i + 1), label: o } : o)
        });
        return answer;
    }

    private planData(plan: PlanRequest, id: string): { [key: string]: unknown } {
        const out: { [key: string]: unknown } = {
            planId: id, title: plan.title, status: plan.status,
            items: plan.items.map((it: string | { id?: string; text: string; status?: PlanItemStatus; detail?: string },
                                   i: number): PlanItem =>
                typeof it === 'string' ? { id: String(i + 1), text: it, status: 'pending' } :
                    { id: it.id || String(i + 1), text: it.text, status: it.status || 'pending', detail: it.detail })
        };
        if (plan.queuedActions) {
            out.queuedActions = plan.queuedActions;
        }
        return out;
    }

    /**
     * Shows or replaces a plan (todo list). Call again with the same `planId` to re-plan.
     *
     * @param {PlanRequest} plan - Plan.
     * @returns {string} Plan id.
     */
    public updatePlan(plan: PlanRequest): string {
        const id: string = plan.planId || 'plan_' + uid();
        this.emit('plan.update', this.planData(plan, id));
        return id;
    }

    /**
     * Updates the status of one step.
     *
     * @param {string} planId - Plan id.
     * @param {string} itemId - Step id.
     * @param {PlanItemStatus} status - New status.
     * @param {string} detail - Note shown under the step.
     * @returns {void}
     */
    public planItem(planId: string, itemId: string, status: PlanItemStatus, detail?: string): void {
        this.emit('plan.item', { planId: planId, itemId: itemId, status: status, detail: detail });
    }

    /**
     * Proposes a plan and waits until the user approves, edits or rejects it.
     *
     * @param {PlanRequest} plan - Plan.
     * @returns {Promise<PlanDecision>} The decision (`approved: false` when the user stopped the response).
     */
    public proposePlan(plan: PlanRequest): Promise<PlanDecision> {
        const id: string = plan.planId || 'plan_' + uid();
        const decision: Promise<PlanDecision> = this.waitFor<PlanDecision>(id, { approved: false });
        this.emit('plan.update', Object.assign(this.planData(plan, id), { requiresApproval: true }));
        return decision;
    }

    /**
     * Renders a card, form or buttons (`UiSpec`). A blocking interface pauses the run until the user answers.
     *
     * @param {UiSpec} spec - Interface.
     * @param {boolean} blocking - Wait for the user's choice.
     * @param {string} uiId - Id (generated when omitted).
     * @returns {Promise<UiSubmission>} The choice (blocking), or null at once (not blocking) or when the response is stopped.
     */
    public ui(spec: UiSpec, blocking?: boolean, uiId?: string): Promise<UiSubmission | null> {
        const id: string = uiId || 'ui_' + uid();
        const result: Promise<UiSubmission | null> = blocking
            ? this.waitFor<UiSubmission | null>(id, null)
            : Promise.resolve(null);
        this.emit('ui', { uiId: id, spec: spec as unknown, blocking: !!blocking });
        return result;
    }

    /**
     * Shows a proposed or applied change as a diff.
     *
     * @param {Object} d - Diff: `before` / `after` texts or a unified `patch`, `title`, `path`, `language`, `actionable`.
     * @returns {string} Diff id.
     */
    public diff(d: Partial<DiffPart>): string {
        const id: string = d.diffId || 'diff_' + uid();
        this.emit('diff', Object.assign({}, d, { diffId: id }) as unknown as { [key: string]: unknown });
        return id;
    }

    /**
     * Shows a proposed change with Accept and Reject and waits for the user's decision.
     *
     * @param {Object} d - Diff: `before` / `after` texts or a unified `patch`, `title`, `path`, `language`.
     * @param {string} agentRunId - Agent run that proposes the change (multi-agent responses).
     * @returns {Promise<boolean>} True when accepted; false when rejected or the response was stopped.
     */
    public proposeDiff(d: Partial<DiffPart>, agentRunId?: string): Promise<boolean> {
        const id: string = d.diffId || 'diff_' + uid();
        const decision: Promise<boolean> = this.waitFor<boolean>(id, false);
        const data: { [key: string]: unknown } = Object.assign({}, d, { diffId: id, actionable: true, awaiting: true });
        if (agentRunId) {
            data.agentRunId = agentRunId;
        }
        this.emit('diff', data);
        return decision;
    }

    /**
     * Records a restore point (shown in the response with Restore).
     *
     * @param {string} label - What the checkpoint protects (for example "Before editing app.ts").
     * @param {string} checkpointId - Id passed to `restoreCheckpoint` (generated when omitted).
     * @returns {string} Checkpoint id.
     */
    public checkpoint(label?: string, checkpointId?: string): string {
        const id: string = checkpointId || 'cp_' + uid();
        this.emit('checkpoint', { checkpointId: id, label: label });
        return id;
    }

    /**
     * Starts work by an agent; its output renders in its own card.
     *
     * @param {Request} a - Agent id (from `agents`) and task.
     * @returns {SubAgentSink} Sink of the agent run.
     */
    public startAgent(a: Request): SubAgentSink {
        const id: string = a.agentRunId || 'agent_' + uid();
        this.emit('agent.start', { agentRunId: id, agentId: a.agentId, task: a.task });
        return new SubAgentSink(this, id);
    }

    /**
     * Sets the agent that speaks in the response; `reason` adds a handoff note.
     *
     * @param {string} agentId - Agent id.
     * @param {string} reason - Why the conversation moves to this agent.
     * @returns {void}
     */
    public handoff(agentId: string, reason?: string): void {
        this.emit('agent.handoff', { to: agentId, reason: reason });
    }

    /**
     * Sets the agent that speaks in the response, without a handoff note (the first speaker).
     *
     * @param {string} agentId - Agent id.
     * @returns {void}
     */
    public setSpeaker(agentId: string): void {
        this.emit('agent.speaker', { agentId: agentId });
    }

    /**
     * Registers a callback for messages the user sends to the running response (steering).
     * Without a listener, messages sent during the response are queued instead.
     *
     * @param {Function} fn - Receives the message text.
     * @returns {void}
     */
    public onSteer(fn: (text: string) => void): void {
        this.steerListeners.push(fn);
    }

    /**
     * Stops taking steering messages (the producer is writing its final answer); later messages stay in the queue and are
     * sent as the next prompt.
     *
     * @returns {void}
     */
    public stopSteering(): void {
        this.steerListeners = [];
    }

    /**
     * True while the run is open and something listens for steering messages.
     *
     * @returns {boolean} Steering accepted.
     * @hidden
     */
    public acceptsSteering(): boolean {
        return !this.cancelled && !this.closed && this.steerListeners.length > 0;
    }

    /**
     * Delivers a steering message.
     *
     * @param {string} text - Message.
     * @returns {boolean} False when nothing listens.
     * @hidden
     */
    public deliverSteer(text: string): boolean {
        if (!this.acceptsSteering()) {
            return false;
        }
        this.emit('steer', { text: text });
        for (const callback of this.steerListeners.slice()) {
            callback(text);
        }
        return true;
    }

    /**
     * Resolves a pending question, plan proposal or blocking interface.
     *
     * @param {string} id - Question, plan or interface id.
     * @param {*} value - Answer, decision or choice.
     * @returns {void}
     * @hidden
     */
    public resolveInput(id: string, value: unknown): void {
        const pending: { resolve: (v: unknown) => void } = this.inputs[id as string];
        if (pending) {
            delete this.inputs[id as string];
            pending.resolve(value);
        }
    }

    /**
     * Registers a callback for cancellation.
     *
     * @param {Function} fn - Callback.
     * @returns {void}
     */
    public onCancel(fn: () => void): void {
        this.cancelListeners.push(fn);
    }

    /**
     * Resolves a pending approval.
     *
     * @param {string} toolCallId - Tool call.
     * @param {ApprovalDecision} decision - The decision.
     * @param {ApprovalDetails} details - Edited arguments or the reason of a denial.
     * @returns {void}
     * @hidden
     */
    public resolveApproval(toolCallId: string, decision: ApprovalDecision, details?: ApprovalDetails): void {
        const fn: (r: ApprovalResult) => void = this.approvals[toolCallId as string];
        if (fn) {
            delete this.approvals[toolCallId as string];
            fn(Object.assign({ decision: decision }, details || {}));
        }
    }

    /**
     * Cancels the run; pending approvals resolve with 'deny'.
     *
     * @returns {void}
     * @hidden
     */
    public cancel(): void {
        if (this.cancelled) {
            return;
        }
        this.cancelled = true;
        // A cancel during follow-ups arrives after the answer already finished. Close so those suggestions are dropped.
        this.closed = true;
        for (const callback of this.cancelListeners) {
            callback();
        }
        for (const id of Object.keys(this.approvals)) {
            const resolve: (r: ApprovalResult) => void = this.approvals[id as string];
            delete this.approvals[id as string];
            resolve({ decision: 'deny' });
        }
        for (const id of Object.keys(this.inputs)) {
            const pending: { resolve: (v: unknown) => void; fallback: unknown } = this.inputs[id as string];
            delete this.inputs[id as string];
            pending.resolve(pending.fallback);
        }
    }
}

/**
 * Producer API of one agent run (`RunSink.startAgent`): its text, reasoning and tool calls render inside the agent card.
 */
export class SubAgentSink {
    public readonly agentRunId: string;
    private sink: RunSink;
    private ended: boolean = false;

    constructor(sink: RunSink, agentRunId: string) {
        this.sink = sink;
        this.agentRunId = agentRunId;
    }

    private emit(event: string, data: { [key: string]: unknown }): void {
        if (!this.ended) {
            this.sink.emit(event, Object.assign({ agentRunId: this.agentRunId }, data));
        }
    }

    public text(text: string): void { this.emit('text.delta', { text: text }); }
    public reasoning(text: string): void { this.emit('reasoning.delta', { text: text }); }
    public reasoningDone(durationMs?: number): void { this.emit('reasoning.done', { durationMs: durationMs }); }
    public toolCall(part: Partial<ToolPart>): void { this.emit('tool.call', part as { [key: string]: unknown }); }
    public toolResult(data: { toolCallId: string; status: string; result?: unknown; error?: string; durationMs?: number }): void {
        this.emit('tool.result', data as { [key: string]: unknown });
    }

    /**
     * Pauses for approval of a tool call made by this agent.
     *
     * @param {string} toolCallId - Tool call.
     * @returns {Promise<ApprovalResult>} The decision with its details.
     */
    public requestApproval(toolCallId: string): Promise<ApprovalResult> {
        return this.sink.requestApprovalDetails(toolCallId, this.agentRunId);
    }

    /**
     * Ends the agent run.
     *
     * @param {string} status - `complete` (default), `error` or `cancelled`.
     * @param {string} summary - Result summary shown on the card.
     * @returns {void}
     */
    public end(status?: 'complete' | 'error' | 'cancelled', summary?: string): void {
        this.emit('agent.end', { status: status || 'complete', summary: summary });
        this.ended = true;
    }
}

/**
 * Sink of a nested run (a provider's sub-agent): text, reasoning, tool calls and diffs go into the agent card of the parent
 * response; run-level events (start, finish, usage, timing, suggestions, title) are dropped; approvals, questions, plans and
 * interfaces are asked through the parent. `output` collects the agent's text for the coordinating model.
 */
export class SubAgentRunSink extends RunSink {
    public readonly agentRunId: string;
    /** Text the agent wrote. */
    public output: string = '';
    /** Error message when the agent run failed (empty when the model gave none). */
    public failure: string = null;
    /** The agent run failed. */
    public failed: boolean = false;
    private parent: RunSink;

    constructor(parent: RunSink, agentRunId: string) {
        super(parent.runId, parent.request, {
            onEvent: (): void => undefined, onError: (): void => undefined, onClose: (): void => undefined
        });
        this.parent = parent;
        this.agentRunId = agentRunId;
        parent.onCancel((): void => this.cancel());
    }

    public emit(event: string, data?: { [key: string]: unknown }): void {
        if (this.cancelled || this.parent.cancelled) {
            return;
        }
        switch (event) {
        case 'usage':
            // Counted in the parent response's usage.
            this.parent.addUsage(data as unknown as Usage);
            return;
        case 'run.started':
        case 'run.finished':
        case 'timing':
        case 'suggestions':
        case 'title':
            return;
        case 'error':
            this.failed = true;
            this.failure = String((data && data.message) || '');
            return;
        case 'text.delta':
            this.output += String((data && data.text) || '');
            break;
        default:
            break;
        }
        this.parent.emit(event, Object.assign({}, data || {}, { agentRunId: this.agentRunId }));
    }

    public requestApproval(toolCallId: string): Promise<ApprovalDecision> {
        return this.parent.requestApprovalDetails(toolCallId, this.agentRunId)
            .then((r: ApprovalResult): ApprovalDecision => r.decision);
    }

    public requestApprovalDetails(toolCallId: string): Promise<ApprovalResult> {
        return this.parent.requestApprovalDetails(toolCallId, this.agentRunId);
    }

    public askQuestion(q: QuestionRequest): Promise<QuestionAnswer | null> {
        return this.parent.askQuestion(q);
    }

    public proposePlan(plan: PlanRequest): Promise<PlanDecision> {
        return this.parent.proposePlan(plan);
    }

    public ui(spec: UiSpec, blocking?: boolean, uiId?: string): Promise<UiSubmission | null> {
        return this.parent.ui(spec, blocking, uiId);
    }

    public proposeDiff(d: Partial<DiffPart>): Promise<boolean> {
        return this.parent.proposeDiff(d, this.agentRunId);
    }
}

export type RunCallback = (request: RunRequest, sink: RunSink) => void | Promise<void>;

/**
 * Transport backed by a callback. Used for host-driven responses (`promptRequest` + `addPromptResponse`)
 * and for simulated backends in demos and tests.
 */
export class CallbackTransport implements Transport {
    protected callback: RunCallback;
    private sinks: { [runId: string]: RunSink } = {};
    private seq: number = 0;

    constructor(callback: RunCallback) {
        this.callback = callback;
    }

    public start(request: RunRequest, handlers: TransportHandlers): RunHandle {
        const runId: string = 'run_' + (++this.seq) + '_' + Date.now().toString(36);
        const sink: RunSink = new RunSink(runId, request, {
            onEvent: handlers.onEvent,
            onError: handlers.onError,
            onClose: (): void => {
                // The provider finishes before follow-ups. Leave the sink so cancel during that request still works;
                // the provider drops it when the follow-ups are done.
                handlers.onClose();
            }
        });
        this.sinks[runId as string] = sink;
        sink.release = (): void => { delete this.sinks[runId as string]; };
        sink.started();
        // An error with a `code` (for example `rate_limited` or `connection_lost` from a provider) keeps it.
        const fail: (e: Error & { code?: string; retryable?: boolean }) => void =
            (e: Error & { code?: string; retryable?: boolean }): void => {
                if (!sink.cancelled) {
                    sink.error(e && e.message ? e.message : '', e && e.code ? String(e.code) : undefined, e ? e.retryable : undefined);
                    sink.finish('error');
                }
            };
        try {
            const result: void | Promise<void> = this.callback(request, sink);
            if (result && (result as Promise<void>).then) {
                (result as Promise<void>).then(null, fail);
            }
        } catch (e) {
            fail(e);
        }
        return { abort: (): void => sink.cancel() };
    }

    /**
     * Active sink of a run.
     *
     * @param {string} runId - Run id.
     * @returns {RunSink} The sink, or null when the run is not active.
     */
    public sink(runId: string): RunSink {
        return this.sinks[runId as string] || null;
    }

    public cancel(runId: string): void {
        const runSink: RunSink = this.sinks[runId as string];
        if (runSink) {
            runSink.cancel();
            delete this.sinks[runId as string];
        }
    }

    public approve(runId: string, toolCallId: string, decision: ApprovalDecision, details?: ApprovalDetails): void {
        const runSink2: RunSink = this.sinks[runId as string];
        if (runSink2) {
            runSink2.resolveApproval(toolCallId, decision, details);
        }
    }

    public answerQuestion(runId: string, questionId: string, answer: QuestionAnswer | null): void {
        const runSink3: RunSink = this.sinks[runId as string];
        if (runSink3) {
            runSink3.resolveInput(questionId, answer);
        }
    }

    public decidePlan(runId: string, planId: string, decision: PlanDecision): void {
        const runSink4: RunSink = this.sinks[runId as string];
        if (runSink4) {
            runSink4.resolveInput(planId, decision);
        }
    }

    public submitUi(runId: string, uiId: string, submission: UiSubmission): void {
        const runSink5: RunSink = this.sinks[runId as string];
        if (runSink5) {
            runSink5.resolveInput(uiId, submission);
        }
    }

    public steer(runId: string, text: string): boolean {
        const runSink6: RunSink = this.sinks[runId as string];
        return !!runSink6 && runSink6.deliverSteer(text);
    }

    public decideDiff(diffId: string, accept: boolean): void {
        // A change the running response waits for (`proposeDiff`); decisions on finished responses need no answer.
        for (const id of Object.keys(this.sinks)) {
            this.sinks[id as string].resolveInput(diffId, accept);
        }
    }

    public acceptsSteering(runId: string): boolean {
        const runSink7: RunSink = this.sinks[runId as string];
        return !!runSink7 && runSink7.acceptsSteering();
    }
}
