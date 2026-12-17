/**
 * SdkProvider: answers through a model of the Syncfusion AI SDK (`@syncfusion/ai-providers`).
 *
 * The component does not import the SDK. The application creates the model and passes it in; the structural types below
 * describe the part of the SDK model (`ModelAdapter`) that the provider uses.
 * ```typescript
 * const connector = createSfProviders({ defaultProvider: 'openai', providers: { openai: { kind: 'openai', modelId: 'gpt-4o-mini', apiKey: '...' } } });
 * new AIAssistView({ provider: new SdkProvider({ model: connector.getModel('openai') }) }).appendTo('#assistView');
 * ```
 * The provider has the loop of the other providers: page tools with approvals and permissions, the built-in functions
 * (`askUser`, `planning`, `generativeUi`, `subAgents`), steering, skills, connectors, attachments that are text, reasoning
 * effort, temperature, max tokens, follow-up suggestions, usage, stop and errors. The model answers with `streamTurn` when it
 * has one (text appears as it arrives) and with `complete` otherwise (the whole answer appears at once).
 * The OpenAI hosted tools (web search, image generation, remote MCP) need the Responses API, which the SDK does not call,
 * so `supportedCapabilities()` stays empty.
 */
import { RunRequest, HistoryEntry, Source, Usage } from '../core/types';
import { RunSink } from '../core/transport';
import { domainOf } from '../core/format';
import { ProviderBase, BaseProviderOptions, ProviderTool, StoredFile, FunctionCall, MAX_STEER_TURNS, parseArgs, toJson } from './base';
import { ChatMessage, textWithFiles } from './chat';

/** A message of an SDK request. */
export interface SdkModelMessage {
    role?: string;
    text?: string;
    toolCallId?: string;
    toolName?: string;
    toolInput?: unknown;
}

/** A tool as it is offered to the SDK model. */
export interface SdkToolDeclaration {
    name: string;
    description?: string;
    inputSchema?: { [key: string]: unknown };
}

/** One request to the SDK model. */
export interface SdkModelRequest {
    messages: SdkModelMessage[];
    instructions?: string;
    tools?: SdkToolDeclaration[];
    abortSignal?: AbortSignal;
    /** Older SDK builds (1.0.112) read `signal`; the current contract names it `abortSignal`. Both are set. */
    signal?: AbortSignal;
    temperature?: number;
    maxOutputTokens?: number;
    reasoning?: { effort?: 'minimal' | 'low' | 'medium' | 'high' | 'max'; summary?: 'none' | 'auto' | 'detailed' };
}

/** A tool call the SDK model asked for. */
export interface SdkToolCall {
    id: string;
    name?: string;
    input: unknown;
}

/** A tool call the SDK already ran (it is shown, not run again). */
export interface SdkExecutedToolCall {
    id: string;
    name: string;
    input?: unknown;
    output: string;
    failed?: boolean;
}

/** A source the SDK model cited. */
export interface SdkCitation {
    index?: number;
    title?: string;
    uri?: string;
    snippet?: string;
}

/** What the SDK model returned for one request. */
export interface SdkModelTurn {
    text: string;
    toolCalls?: SdkToolCall[];
    executedToolCalls?: SdkExecutedToolCall[];
    citations?: SdkCitation[];
    tokenCounts?: { input: number; output: number; cachedInput?: number; reasoningOutput?: number };
    fail?: string;
    finishReason?: string;
    reasoning?: string;
}

/** An SDK model: the `ModelAdapter` shape of `@syncfusion/ai-contract`. */
export interface SdkModel {
    modelId?: string;
    provider?: string;
    complete(request: SdkModelRequest): Promise<SdkModelTurn>;
    streamTurn?(
        request: SdkModelRequest,
        handlers: { onText(delta: string): void; onReasoning?(delta: string): void }
    ): Promise<SdkModelTurn>;
}

export interface SdkProviderOptions extends Partial<BaseProviderOptions> {
    /** The SDK model, for example `createSfProviders({ ... }).getModel('openai')`. */
    model: SdkModel;
}

type SdkError = Error & { code?: string; status?: number; retryable?: boolean };

const FOLLOW_UP_INSTRUCTIONS: string = 'Suggest exactly three short follow-up questions (max 8 words each) the user is likely to ask next, ' +
    'in the language of the conversation. Reply with a JSON array of three strings and nothing else.';

/**
 * Removes the `utm_source=openai` parameter from a citation URL.
 *
 * @param {string} url - URL.
 * @returns {string} Clean URL.
 */
function cleanUrl(url: string): string {
    return url.replace(/([?&])utm_source=openai(&|$)/, (m: string, a: string, b: string): string => (b ? a : '')).replace(/[?&]$/, '');
}

/**
 * Index of a source by URL.
 *
 * @param {Source[]} sources - Sources.
 * @param {string} url - URL.
 * @returns {number} Index, or -1.
 */
function indexOfSource(sources: Source[], url: string): number {
    const clean: string = cleanUrl(url);
    for (let i: number = 0; i < sources.length; i++) {
        if (sources[i as number].url === clean) {
            return i;
        }
    }
    return -1;
}

/**
 * Replaces the inline links of cited sources, `([site](url))` and `[site](url)`, with `[n]` markers that render as citation chips.
 *
 * @param {string} text - Answer text.
 * @param {Source[]} sources - Cited sources in order.
 * @returns {string} Text with markers.
 */
export function citationMarkers(text: string, sources: Source[]): string {
    if (!sources.length || !text) {
        return text;
    }
    const swap: (m: string, label: string, url: string) => string = (m: string, label: string, url: string): string => {
        const index: number = indexOfSource(sources, url);
        return index < 0 ? m : ' [' + (index + 1) + ']';
    };
    return text.replace(/ ?\(\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)\)/g, swap).replace(/ ?\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, swap);
}

/**
 * Provider that answers through a Syncfusion AI SDK model.
 */
export class SdkProvider extends ProviderBase {
    private model: SdkModel;

    constructor(options: SdkProviderOptions) {
        const model: SdkModel = options && options.model;
        if (!model || typeof model.complete !== 'function') {
            throw new Error('SdkProvider needs a model with a complete() function.');
        }
        const id: string = model.modelId || 'default';
        const given: Partial<BaseProviderOptions> = Object.assign({}, options);
        delete (given as { model?: SdkModel }).model;
        super(Object.assign({ models: [{ id: id, name: id }], defaultModel: id }, given, { url: '' }) as BaseProviderOptions);
        this.model = model;
    }

    protected async run(req: RunRequest, sink: RunSink): Promise<void> {
        const controller: AbortController = this.abortOnCancel(sink);
        const started: number = Date.now();
        const skipped: string[] = [];
        const messages: ChatMessage[] = this.toMessages((req.history || []).concat(this.continueTurns(req)), skipped);
        const sources: Source[] = [];
        const total: Usage = { inputTokens: 0, cachedInputTokens: 0, outputTokens: 0, reasoningTokens: 0 };
        let used: boolean = false;
        let answer: string = '';
        const rounds: number = this.resolveSetting(req, 'maxToolRounds') || 6;
        // Text-only turns added after the last tool round for messages the user sent during the answer.
        let extra: number = 0;
        if (skipped.length) {
            sink.text('Not sent to the model (it takes text only): ' + skipped.join(', ') + '.\n\n');
        }
        try {
            for (let round: number = 0; round <= rounds + extra; round++) {
                const tools: ProviderTool[] = round < rounds ? this.availableTools(req) : [];
                const request: SdkModelRequest = this.buildRequest(req, messages, tools, controller);
                let reasoningAt: number = 0;
                let streamedText: boolean = false;
                let streamedReasoning: boolean = false;
                const endReasoning: () => void = (): void => {
                    if (reasoningAt) {
                        sink.reasoningDone(Date.now() - reasoningAt);
                        reasoningAt = 0;
                    }
                };
                const onText: (d: string) => void = (d: string): void => {
                    if (d && !sink.cancelled) {
                        endReasoning();
                        streamedText = true;
                        sink.text(d);
                    }
                };
                const onReasoning: (d: string) => void = (d: string): void => {
                    if (d && !sink.cancelled) {
                        reasoningAt = reasoningAt || Date.now();
                        streamedReasoning = true;
                        sink.reasoning(d);
                    }
                };
                // The text of a model without streamTurn, or of a stream that sent no pieces, is shown here once it is complete.
                const turn: SdkModelTurn = typeof this.model.streamTurn === 'function' ?
                    await this.model.streamTurn(request, { onText: onText, onReasoning: onReasoning }) : await this.model.complete(request);
                if (sink.cancelled) {
                    return;
                }
                if (turn.fail) {
                    const failure: SdkError = new Error('The model request failed (' + turn.fail + ').');
                    failure.code = 'model_failed';
                    throw failure;
                }
                if (!streamedReasoning && turn.reasoning) {
                    onReasoning(turn.reasoning);
                }
                endReasoning();
                this.collectSources(turn, sources, sink);
                const calls: FunctionCall[] = (turn.toolCalls || []).map((c: SdkToolCall, i: number): FunctionCall =>
                    ({ callId: c.id || 'call_' + round + '_' + i, name: c.name || '', args: this.argsOf(c.input) }));
                const text: string = turn.text || '';
                if (!streamedText && text) {
                    // Whole answer (streaming off): citation links become markers before it is shown.
                    sink.text(calls.length ? text : citationMarkers(text, sources));
                } else if (!calls.length && streamedText && sources.length) {
                    const next: string = citationMarkers(text, sources);
                    if (next !== text) {
                        // Replaces the text of this model turn (the last text part; after Continue the stopped text stays first).
                        sink.emit('text.set', { text: next, scope: 'last' });
                    }
                }
                if (turn.tokenCounts) {
                    used = true;
                    total.inputTokens += turn.tokenCounts.input || 0;
                    total.outputTokens += turn.tokenCounts.output || 0;
                    total.cachedInputTokens += turn.tokenCounts.cachedInput || 0;
                    total.reasoningTokens += turn.tokenCounts.reasoningOutput || 0;
                }
                this.showExecuted(turn, sink);
                const assistant: ChatMessage = { role: 'assistant', text: text, toolCalls: calls };
                messages.push(assistant);
                if (!calls.length) {
                    answer = text;
                    // Messages the user sent during the response become the next user turn (after a text turn, so roles alternate).
                    const steered: string[] = this.takeSteering(sink);
                    if (!steered.length) {
                        // Final answer: later messages wait in the queue instead of being lost.
                        sink.stopSteering();
                        break;
                    }
                    if (round >= rounds + extra) {
                        extra++;
                        // The last extra turn takes no more messages, so none is accepted and then dropped.
                        if (extra >= MAX_STEER_TURNS) {
                            sink.stopSteering();
                        }
                    }
                    messages.push({ role: 'user', text: steered.join('\n\n') });
                    sink.text('\n\n');
                    continue;
                }
                calls.forEach((c: FunctionCall): void => {
                    if (!this.isBuiltIn(c.name, req) && c.name !== 'create_file' && c.name !== 'create_files') {
                        const tool: ProviderTool = this.tool(c.name, req);
                        sink.toolCall({ toolCallId: c.callId, server: (tool && tool.connector) || 'tools', tool: c.name, args: c.args });
                    }
                });
                const results: unknown[] = await this.runTools(calls, req, sink);
                if (sink.cancelled) {
                    return;
                }
                calls.forEach((c: FunctionCall, i: number): void => {
                    const result: unknown = results[i as number];
                    messages.push({ role: 'tool', toolCallId: c.callId, toolName: c.name, result: result === undefined ? null : result });
                });
            }
        } catch (e) {
            if (sink.cancelled || (e && (e as Error).name === 'AbortError')) {
                return;
            }
            throw this.mapError(e);
        }
        sink.stopSteering();
        this.finishPlan(sink);
        if (used) {
            sink.usage(total);
        }
        // Finish before follow-ups: the extra request can take seconds and the stop button must not stay up.
        sink.finish('complete', false, Math.max(0, Math.round((Date.now() - started) / 1000) * 1000));
        if (this.resolveSetting(req, 'followUpSuggestions') && answer && !req.agent && !sink.cancelled) {
            const items: string[] = await this.followUps(req, answer, controller).catch((): string[] => []);
            if (!sink.cancelled && !(controller && controller.signal.aborted) && items.length) {
                sink.suggestions(items);
            }
        }
        // The sink stayed after finish so cancel could find it. Drop it now that follow-ups are done.
        sink.release();
    }

    /**
     * Builds one SDK request from the conversation and the view settings.
     *
     * @param {RunRequest} req - Request.
     * @param {ChatMessage[]} messages - Conversation so far, with tool turns.
     * @param {ProviderTool[]} tools - Tools offered in this round.
     * @param {AbortController} controller - Cancelled when the user stops the response.
     * @returns {SdkModelRequest} Request.
     */
    private buildRequest(req: RunRequest, messages: ChatMessage[], tools: ProviderTool[], controller: AbortController): SdkModelRequest {
        const request: SdkModelRequest = { messages: this.toSdkMessages(messages), instructions: this.instructionsFor(req) };
        if (tools.length) {
            request.tools = tools.map((t: ProviderTool): SdkToolDeclaration => ({
                name: t.name, description: t.description, inputSchema: t.parameters || { type: 'object', properties: {} }
            }));
        }
        if (controller) {
            request.abortSignal = controller.signal;
            request.signal = controller.signal;
        }
        const temperature: number = this.resolveSetting(req, 'temperature');
        if (temperature !== undefined && temperature !== null) {
            request.temperature = temperature;
        }
        const maxTokens: number = this.resolveSetting(req, 'maxTokens');
        if (maxTokens) {
            request.maxOutputTokens = maxTokens;
        }
        const effort: string = this.resolveSetting(req, 'reasoningEffort');
        const thinking: boolean | number = this.resolveSetting(req, 'reasoning');
        if (effort) {
            request.reasoning = { effort: effort as SdkModelRequest['reasoning']['effort'], summary: 'auto' };
        } else if (thinking) {
            request.reasoning = { effort: 'medium', summary: 'auto' };
        }
        return request;
    }

    private toSdkMessages(messages: ChatMessage[]): SdkModelMessage[] {
        return messages.map((m: ChatMessage): SdkModelMessage => {
            if (m.role === 'tool') {
                const call: FunctionCall = this.callOf(messages, m.toolCallId);
                return { role: 'tool', toolCallId: m.toolCallId, toolName: m.toolName, toolInput: call ? call.args : {}, text: toJson(m.result) };
            }
            return { role: m.role, text: m.role === 'user' ? textWithFiles(m) : (m.text || '') };
        });
    }

    private callOf(messages: ChatMessage[], id: string): FunctionCall {
        for (const m of messages) {
            for (const c of m.toolCalls || []) {
                if (c.callId === id) {
                    return c;
                }
            }
        }
        return null;
    }

    /**
     * History as vendor-neutral turns. Text files are appended to their turn; images and PDFs cannot go to the SDK model
     * (a message has text only) and their names are collected in `skipped` for a notice.
     *
     * @param {HistoryEntry[]} history - Conversation.
     * @param {string[]} skipped - Receives the names of the files that are not sent.
     * @returns {ChatMessage[]} Turns.
     */
    private toMessages(history: HistoryEntry[], skipped: string[]): ChatMessage[] {
        return history.map((h: HistoryEntry, index: number): ChatMessage => {
            const files: StoredFile[] = (h.attachedFiles || []).map((id: string): StoredFile => this.files[id as string])
                .filter((f: StoredFile): boolean => !!f);
            if (index === history.length - 1) {
                for (const f of files) {
                    if (f.text === null || f.text === undefined) {
                        skipped.push(f.name);
                    }
                }
            }
            return { role: h.role === 'user' ? 'user' : 'assistant', text: h.content || '', files: files };
        });
    }

    private argsOf(input: unknown): { [key: string]: unknown } {
        if (typeof input === 'string') {
            return parseArgs(input);
        }
        return input && typeof input === 'object' ? input as { [key: string]: unknown } : {};
    }

    /**
     * Adds the sources a turn cited (`citations`) once, by URL, and shows them in the sources list of the answer.
     *
     * @param {SdkModelTurn} turn - Model turn.
     * @param {Source[]} sources - Sources of this response so far.
     * @param {RunSink} sink - Receives each new source.
     * @returns {void}
     */
    private collectSources(turn: SdkModelTurn, sources: Source[], sink: RunSink): void {
        for (const c of turn.citations || []) {
            if (!c || !c.uri || !/^https?:\/\//i.test(c.uri) || indexOfSource(sources, c.uri) > -1) {
                continue;
            }
            const src: Source = { title: c.title || domainOf(c.uri), url: cleanUrl(c.uri), domain: domainOf(c.uri) };
            if (c.snippet) {
                src.snippet = c.snippet;
            }
            sources.push(src);
            sink.source(Object.assign({ index: sources.length }, src));
        }
    }

    /**
     * Shows the tool calls the SDK ran itself (with their output); they are not run again.
     *
     * @param {SdkModelTurn} turn - Model turn.
     * @param {RunSink} sink - Sink.
     * @returns {void}
     */
    private showExecuted(turn: SdkModelTurn, sink: RunSink): void {
        for (const done of turn.executedToolCalls || []) {
            sink.toolCall({ toolCallId: done.id, server: 'tools', tool: done.name, args: this.argsOf(done.input) });
            sink.toolResult(done.failed ? { toolCallId: done.id, status: 'error', error: done.output } :
                { toolCallId: done.id, status: 'complete', result: done.output });
        }
    }

    private followUps(req: RunRequest, answer: string, controller: AbortController): Promise<string[]> {
        const history: HistoryEntry[] = req.history || [];
        const question: string = history.length ? history[history.length - 1].content : '';
        const request: SdkModelRequest = {
            messages: [{ role: 'user', text: 'Question: ' + question.slice(0, 2000) + '\n\nAnswer: ' + answer.slice(0, 4000) }],
            instructions: FOLLOW_UP_INSTRUCTIONS
        };
        if (controller) {
            request.abortSignal = controller.signal;
            request.signal = controller.signal;
        }
        return this.model.complete(request).then((turn: SdkModelTurn): string[] => {
            const match: RegExpMatchArray = /\[[\s\S]*\]/.exec(turn.text || '');
            const list: unknown = match ? JSON.parse(match[0]) : [];
            return (Array.isArray(list) ? list : []).filter((s: unknown): boolean => typeof s === 'string' && !!s).slice(0, 3) as string[];
        });
    }

    /**
     * Gives an SDK error the codes the view understands (`rate_limited`, `unauthorized`, `connection_lost`) and keeps its message.
     *
     * @param {Error} e - Error thrown by the model.
     * @returns {Error} Error for the view.
     */
    private mapError(e: unknown): Error {
        const err: SdkError = (e instanceof Error ? e : new Error(String(e))) as SdkError;
        const status: number = err.status || ((err as { statusCode?: number }).statusCode);
        if (err.code === 'provider.unreachable') {
            err.code = 'connection_lost';
        } else if (status === 429 || err.code === 'provider.rate_limited') {
            err.code = 'rate_limited';
        } else if (status === 401 || err.code === 'provider.unauthorized') {
            err.code = 'unauthorized';
        }
        return err;
    }
}
