/**
 * ChatProvider: one provider loop for every chat API. A `ModelAdapter` translates the vendor-neutral conversation into
 * the request of an AI service and its streamed events back into text, reasoning, tool calls and usage.
 * Built-in adapters: OpenAI-compatible Chat Completions, Anthropic Messages, Google Gemini / Vertex AI, Cohere and
 * Amazon Bedrock Converse (see adapters.ts). Write your own adapter for any other service.
 */
import { RunRequest, ModelInfo, HistoryEntry, AaspEvent, Usage, RunSettings } from '../core/types';
import { RunSink, readSse } from '../core/transport';
import { uid } from '../core/format';
import { ProviderBase, BaseProviderOptions, StoredFile, FunctionCall, ProviderTool, MAX_STEER_TURNS } from './base';

/** A turn of the conversation in a vendor-neutral form. */
export interface ChatMessage {
    role: 'user' | 'assistant' | 'tool';
    /** Text of the turn. */
    text?: string;
    /** Attachments of a user turn. */
    files?: StoredFile[];
    /** Function calls requested in an assistant turn. */
    toolCalls?: FunctionCall[];
    /** Tool turn: the call it answers. */
    toolCallId?: string;
    /** Tool turn: the function name. */
    toolName?: string;
    /** Tool turn: the value returned by the function. */
    result?: unknown;
    /** Vendor data of an assistant turn that must be sent back unchanged (thinking or thought signatures). */
    raw?: unknown;
}

/** Everything an adapter needs to build one request. */
export interface ModelCall {
    model: ModelInfo;
    system: string;
    messages: ChatMessage[];
    tools: ProviderTool[];
    options: ChatProviderOptions;
}

/** Callbacks an adapter calls while it reads the stream. */
export interface ModelEvents {
    text: (delta: string) => void;
    reasoning: (delta: string) => void;
    toolCall: (call: FunctionCall) => void;
    usage: (usage: Partial<Usage>) => void;
    error: (message: string) => void;
    /** Vendor data of the assistant turn to send back in the next round. */
    raw: (data: unknown) => void;
}

/** Translates between the neutral conversation and one AI service. */
export interface ModelAdapter {
    /** Builds the request: `path` is appended to the provider `url`; `body` is sent as JSON. */
    request: (call: ModelCall) => { path?: string; body: unknown };
    /** Handles one server-sent event (`name` is the SSE event name, `data` the parsed JSON). `state` lives for one request. */
    event: (name: string, data: { [key: string]: unknown }, out: ModelEvents, state: { [key: string]: unknown }) => void;
    /** Called when the stream ends (flush buffered tool calls). */
    end?: (out: ModelEvents, state: { [key: string]: unknown }) => void;
}

export interface ChatProviderOptions extends BaseProviderOptions {
    /** Adapter of the AI service (set by the provider classes; required for `ChatProvider`). */
    adapter?: ModelAdapter;
    /**
     * Sampling temperature.
     *
     * @deprecated Use the AIAssistView `temperature` property, which overrides this option when set.
     */
    temperature?: number;
    /**
     * Maximum output tokens (Anthropic requires one; default 4096).
     *
     * @deprecated Use the AIAssistView `maxTokens` property, which overrides this option when set.
     */
    maxTokens?: number;
    /**
     * Lets the model think before answering (Anthropic extended thinking, Gemini thoughts): `true` or a token budget.
     *
     * @deprecated Use the AIAssistView `reasoning` property, which overrides this option when set.
     */
    reasoning?: boolean | number;
}

/**
 * Provider driven by a `ModelAdapter`.
 * ```typescript
 * new AIAssistView({ provider: new AnthropicProvider({ url: '/ai/anthropic' }) });
 * new AIAssistView({ provider: new ChatProvider({ url: '/ai/my-service', adapter: myAdapter }) });
 * ```
 */
export class ChatProvider extends ProviderBase {
    protected options: ChatProviderOptions;
    protected adapter: ModelAdapter;

    constructor(options: ChatProviderOptions, adapter?: ModelAdapter) {
        super(options);
        this.adapter = adapter || options.adapter;
    }

    protected async run(req: RunRequest, sink: RunSink): Promise<void> {
        const controller: AbortController = this.abortOnCancel(sink);
        const model: ModelInfo = this.modelInfo(req.model);
        // Continue: the stopped answer and an instruction to go on from it.
        const messages: ChatMessage[] = this.toMessages((req.history || []).concat(this.continueTurns(req)));
        const total: Usage = { inputTokens: 0, cachedInputTokens: 0, outputTokens: 0, reasoningTokens: 0 };
        let used: boolean = false;
        const rounds: number = this.resolveSetting(req, 'maxToolRounds') || 6;
        const options: ChatProviderOptions = this.modelCallOptions(req);
        // Text-only turns added after the last tool round for messages the user sent during the answer.
        let extra: number = 0;
        for (let round: number = 0; round <= rounds + extra; round++) {
            const call: ModelCall = { model: model, system: this.instructionsFor(req), messages: messages,
                tools: round < rounds ? this.availableTools(req) : [], options: options };
            const built: { path?: string; body: unknown } = this.adapter.request(call);
            const response: Response = await this.request(this.options.url + (built.path || ''), built.body, controller);
            const turn: ChatMessage = { role: 'assistant', text: '', toolCalls: [] };
            let failure: string = null;
            let reasoningAt: number = 0;
            const endReasoning: () => void = (): void => {
                if (reasoningAt) {
                    sink.reasoningDone(Date.now() - reasoningAt);
                    reasoningAt = 0;
                }
            };
            const out: ModelEvents = {
                text: (d: string): void => {
                    if (d) {
                        endReasoning();
                        turn.text += d;
                        sink.text(d);
                    }
                },
                reasoning: (d: string): void => {
                    if (d) {
                        reasoningAt = reasoningAt || Date.now();
                        sink.reasoning(d);
                    }
                },
                toolCall: (c: FunctionCall): void => {
                    endReasoning();
                    const fc: FunctionCall = { callId: c.callId || 'call_' + uid(), name: c.name, args: c.args || {} };
                    turn.toolCalls.push(fc);
                    if (!this.isBuiltIn(fc.name, req) && fc.name !== 'create_file' && fc.name !== 'create_files') {
                        const tool: ProviderTool = this.tool(fc.name, req);
                        sink.toolCall({ toolCallId: fc.callId, server: (tool && tool.connector) || 'tools', tool: fc.name, args: fc.args });
                    }
                },
                usage: (u: Partial<Usage>): void => {
                    used = true;
                    total.inputTokens += u.inputTokens || 0;
                    total.outputTokens += u.outputTokens || 0;
                    total.cachedInputTokens += u.cachedInputTokens || 0;
                    total.reasoningTokens += u.reasoningTokens || 0;
                },
                error: (m: string): void => { failure = m || 'The request failed.'; },
                raw: (data: unknown): void => { turn.raw = data; }
            };
            const state: { [key: string]: unknown } = {};
            await readSse(response, (e: AaspEvent): void => this.adapter.event(e.event, e.data || {}, out, state),
                          (): boolean => sink.cancelled);
            if (this.adapter.end) {
                this.adapter.end(out, state);
            }
            endReasoning();
            if (sink.cancelled) {
                return;
            }
            if (failure) {
                throw new Error(failure);
            }
            messages.push(turn);
            if (!turn.toolCalls.length) {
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
            const results: unknown[] = await this.runTools(turn.toolCalls, req, sink);
            if (sink.cancelled) {
                return;
            }
            turn.toolCalls.forEach((c: FunctionCall, i: number): void => {
                const result: unknown = results[i as number];
                messages.push({ role: 'tool', toolCallId: c.callId, toolName: c.name, result: result === undefined ? null : result });
            });
        }
        sink.stopSteering();
        this.finishPlan(sink);
        if (used) {
            sink.usage(total);
        }
        sink.finish('complete');
    }

    /**
     * Options passed to the adapter: the provider options with the generation settings set on the view (`temperature`,
     * `maxTokens`, `reasoning`) in place of the options of the same name. Without view settings, the options themselves.
     *
     * @param {RunRequest} req - Request.
     * @returns {ChatProviderOptions} Options for `ModelCall.options`.
     */
    private modelCallOptions(req: RunRequest): ChatProviderOptions {
        const state2: RunSettings = req ? req.settings : null;
        const set: { [key: string]: unknown } = {};
        for (const key of ['temperature', 'maxTokens', 'reasoning']) {
            if (state2 && (state2 as { [key: string]: unknown })[key as string] !== undefined) {
                set[key as string] = (state2 as { [key: string]: unknown })[key as string];
            }
        }
        return Object.keys(set).length ? Object.assign({}, this.options, set) : this.options;
    }

    private toMessages(history: HistoryEntry[]): ChatMessage[] {
        return history.map((h: HistoryEntry): ChatMessage => ({
            role: h.role === 'user' ? 'user' : 'assistant', text: h.content || '',
            files: (h.attachedFiles || []).map((id: string): StoredFile => this.files[id as string])
                .filter((f: StoredFile): boolean => !!f)
        }));
    }
}

/**
 * Splits a data URL into its media type and base64 data.
 *
 * @param {string} dataUrl - Data URL.
 * @returns {Object} Media type and data.
 */
export function dataUrlParts(dataUrl: string): { mediaType: string; data: string } {
    // eslint-disable-next-line security/detect-unsafe-regex -- runs on one data URL prefix
    const node: RegExpMatchArray = /^data:([^;,]+)?(;base64)?,(.*)$/.exec(dataUrl || '');
    return node ? { mediaType: node[1] || 'application/octet-stream', data: node[3] } : { mediaType: 'application/octet-stream', data: '' };
}

/**
 * Text of a user turn, with the content of attached text files appended.
 *
 * @param {ChatMessage} m - User turn.
 * @returns {string} Text.
 */
export function textWithFiles(m: ChatMessage): string {
    let text: string = m.text || '';
    for (const flag of m.files || []) {
        if (flag.text !== null && flag.text !== undefined) {
            text += '\n\nAttached file ' + flag.name + ':\n```\n' + flag.text.slice(0, 100000) + '\n```';
        }
    }
    return text;
}
