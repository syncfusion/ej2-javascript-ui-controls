/**
 * OpenAI provider: streams responses from the OpenAI Responses API (`POST /v1/responses`, `stream: true`).
 *
 * The API key must stay on a server. `url` points to a server route that adds the key and forwards the request
 * body to OpenAI, returning the SSE stream unchanged (see playground/server/ai-proxy.mjs, route /ai/openai/responses).
 *
 * Supported: streamed text, reasoning summaries, web search with citations, image generation, function tools and
 * remote MCP servers (with approval through the tool permissions of the Skills & connectors view), image / PDF / text
 * attachedFiles, skills (extra instructions), follow-up suggestions and token usage.
 */
import { RunRequest, ModelInfo, Connector, ConnectorTool, HistoryEntry, Source, AaspEvent } from '../core/types';
import { RunSink, readSse, ApprovalDecision } from '../core/transport';
import {
    ProviderBase, BaseProviderOptions, ProviderTool, StoredFile, FunctionCall, parseArgs, toJson,
    MAX_STEER_TURNS, classifyToolEffect, ProviderText
} from './base';
import { domainOf } from '../core/format';

/** A remote MCP server (Streamable HTTP or SSE) the model can use through OpenAI. */
export interface McpServer {
    /** Connector id (letters, digits, `_`, `-`); also the MCP server label. */
    id: string;
    name: string;
    /** Server URL, for example `https://mcp.deepwiki.com/mcp`. */
    url: string;
    description?: string;
    /** OAuth access token or API key sent as a bearer token. */
    authorization?: string;
    /** Extra headers for the MCP server. */
    headers?: { [key: string]: string };
    glyph?: string;
    color?: string;
}

export interface OpenAIProviderOptions extends BaseProviderOptions {
    /**
     * Reasoning effort for reasoning models: `minimal`, `low` (default), `medium` or `high`.
     *
     * @deprecated Use the AIAssistView `reasoningEffort` property, which overrides this option when set.
     */
    reasoningEffort?: string;
    /**
     * Lets the model search the web (built-in OpenAI tool); answers cite their sources.
     *
     * @deprecated Use the AIAssistView `webSearch` property, which overrides this option when set.
     */
    webSearch?: boolean;
    /**
     * Lets the model create images (built-in OpenAI tool). `true` sends the tool with the API defaults. An object is sent
     * as the tool's own settings, for example `{ complexity: 'medium', quality: 'high', size: '1024x1024' }`; the names and
     * values are those of the OpenAI `image_generation` tool, so new settings need no change here.
     *
     * @deprecated Use the AIAssistView `imageGeneration` property, which overrides this option when set.
     */
    imageGeneration?: boolean | { [setting: string]: unknown };
    /**
     * Remote MCP servers. Their tools appear as connectors; tools ask for approval until the user allows them.
     *
     * @deprecated Use the AIAssistView `mcpServers` property, which overrides this option when set.
     */
    mcpServers?: McpServer[];
    /**
     * Asks the model for three follow-up questions after each answer (one extra, small request).
     *
     * @deprecated Use the AIAssistView `followUpSuggestions` property, which overrides this option when set.
     */
    followUpSuggestions?: boolean;
}

const WEB: string = 'web';
const IMAGES: string = 'images';

/**
 * Connectors of the OpenAI built-in tools and remote MCP servers: Web search, Image generation and one per MCP server.
 * Used by the OpenAI provider and by AIAssistView when it lists the connectors of its own settings. Each connector is
 * marked with the capability it stands for (`Connector.capability`).
 *
 * @param {boolean} webSearch - Lists the Web search connector.
 * @param {*} imageGeneration - Lists the Image generation connector when set.
 * @param {McpServer[]} mcpServers - Remote MCP servers.
 * @param {ProviderText} text - Returns the text of a `provider.*` key.
 * @returns {Connector[]} Connectors.
 */
export function buildOpenAIBuiltInConnectors(webSearch: boolean, imageGeneration: boolean | { [setting: string]: unknown },
                                             mcpServers: McpServer[], text: ProviderText): Connector[] {
    const list: Connector[] = [];
    if (webSearch) {
        list.push({ id: WEB, name: text('provider.webSearch'), glyph: 'WB', color: '#0e7490', status: 'connected', enabled: true,
            transport: text('provider.builtIn'), description: text('provider.webSearchDescription'), capability: 'webSearch',
            tools: [{ id: 'search', description: text('provider.webSearchTool'), untrusted: true }] });
    }
    if (imageGeneration) {
        list.push({ id: IMAGES, name: text('provider.imageGeneration'), glyph: 'IM', color: '#a8501f', status: 'connected', enabled: true,
            transport: text('provider.builtIn'), description: text('provider.imageGenerationDescription'), capability: 'imageGeneration',
            tools: [{ id: 'generate', description: text('provider.imageGenerationTool') }] });
    }
    for (const m of mcpServers || []) {
        list.push({ id: m.id, name: m.name, glyph: m.glyph || m.name.slice(0, 2).toUpperCase(), color: m.color,
            description: m.description || m.url, serverUrl: m.url, status: 'connected', enabled: true, transport: text('provider.remoteMcp'), tools: [],
            capability: 'mcpServers' });
    }
    return list;
}

/**
 * Provider for the OpenAI Responses API. Assign it to the AIAssistView `provider` property.
 * ```typescript
 * new AIAssistView({ provider: new OpenAIProvider({ url: '/ai/openai/responses', webSearch: true }) });
 * ```
 */
export class OpenAIProvider extends ProviderBase {
    protected options: OpenAIProviderOptions;
    private summaries: boolean = true;
    /** MCP approval requests the user allowed (their mcp_call reuses the approval card). */
    private approved: { [approvalId: string]: boolean } = {};
    /** Reasoning effort per model id, learned from "Supported values" errors. */
    private efforts: { [modelId: string]: string } = {};

    constructor(options: OpenAIProviderOptions) {
        super(options);
    }

    /**
     * Built-in capabilities of the OpenAI Responses API: web search, image generation and remote MCP servers.
     *
     * @returns {string[]} Capabilities.
     */
    public supportedCapabilities(): string[] {
        return ['webSearch', 'imageGeneration', 'mcpServers'];
    }

    // ----------------------------------------------------------------- run

    protected async run(req: RunRequest, sink: RunSink): Promise<void> {
        const options2: OpenAIProviderOptions = this.options;
        const controller: AbortController = this.abortOnCancel(sink);
        const model: ModelInfo = this.modelInfo(req.model);
        const sources: Source[] = [];
        const usage: { inputTokens: number; cachedInputTokens: number; outputTokens: number; reasoningTokens: number } =
            { inputTokens: 0, cachedInputTokens: 0, outputTokens: 0, reasoningTokens: 0 };
        // Continue: the stopped answer and an instruction to go on from it.
        let input: unknown[] = this.buildInput((req.history || []).concat(this.continueTurns(req)));
        let previousId: string = null;
        let answer: string = '';
        let started: number = 0;
        const rounds: number = this.resolveSetting(req, 'maxToolRounds') || 6;
        // Text-only turns added after the last tool round for messages the user sent during the answer.
        let extra: number = 0;
        for (let round: number = 0; round <= rounds + extra; round++) {
            const body: { [key: string]: unknown } = {
                model: model.apiId || model.id, input: input, instructions: this.instructionsFor(req), stream: true, store: true
            };
            const tools: unknown[] = this.toolsFor(req, round < rounds);
            if (tools.length) {
                body.tools = tools;
            }
            if (previousId) {
                body['previous_response_id'] = previousId;
            }
            const effort: string = this.efforts[model.id] || this.resolveSetting(req, 'reasoningEffort') || 'low';
            if (model.reasoning) {
                body.reasoning = this.summaries ? { effort: effort, summary: 'auto' } : { effort: effort };
            }
            let response: Response;
            try {
                response = await this.request(options2.url, body, controller);
            } catch (e) {
                const message: string = String(e && e.message);
                // A model that does not take this reasoning effort names the ones it supports: retry once with the first.
                const supported: RegExpExecArray = /Unsupported value: '[\w-]+'[\s\S]*?Supported values are: '([\w-]+)'/.exec(message);
                if (model.reasoning && supported && /effort|reasoning|not supported with/i.test(message)) {
                    this.efforts[model.id] = supported[1];
                    body.reasoning = Object.assign({}, body.reasoning as {}, { effort: supported[1] });
                    response = await this.request(options2.url, body, controller);
                } else if (this.summaries && model.reasoning && /summar|verif/i.test(message)) {
                    // Reasoning summaries need a verified organization; retry once without them.
                    this.summaries = false;
                    body.reasoning = { effort: effort };
                    response = await this.request(options2.url, body, controller);
                } else {
                    throw e;
                }
            }
            const round$: RoundResult = await this.readRound(response, sink, sources, usage, req);
            if (sink.cancelled) {
                return;
            }
            if (round$.error) {
                throw new Error(round$.error);
            }
            if (round$.text) {
                answer = round$.text;
            }
            if (!started && round$.created) {
                started = round$.created;
            }
            // Messages the user sent during the response join it as user input of the next turn.
            const steered: unknown[] = this.takeSteering(sink).map((t: string): unknown => ({ role: 'user', content: t }));
            if (!round$.calls.length && !round$.approvals.length) {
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
                previousId = round$.responseId;
                input = steered;
                sink.text('\n\n');
                continue;
            }
            previousId = round$.responseId;
            input = [];
            // Every MCP approval of the round is asked at once, so the user can decide them together.
            const decisions: ApprovalDecision[] = await Promise.all(round$.approvals.map(
                (id: string): Promise<ApprovalDecision> => sink.requestApproval(id)));
            if (sink.cancelled) {
                return;
            }
            round$.approvals.forEach((id: string, i: number): void => {
                const decision: ApprovalDecision = decisions[i as number];
                if (decision === 'deny') {
                    sink.toolResult({ toolCallId: id, status: 'denied' });
                } else {
                    this.approved[id as string] = true;
                }
                input.push({ type: 'mcp_approval_response', 'approval_request_id': id, approve: decision !== 'deny' });
            });
            const outputs: unknown[] = await this.runTools(round$.calls, req, sink);
            if (sink.cancelled) {
                return;
            }
            round$.calls.forEach((call: FunctionCall, i: number): void => {
                input.push({ type: 'function_call_output', 'call_id': call.callId, output: toJson(outputs[i as number]) });
            });
            input = input.concat(steered);
        }
        sink.stopSteering();
        this.finishPlan(sink);
        if (answer) {
            // Citations become chips once, after the stream, so each token is not rewritten as a full text set.
            this.rewriteCitations(answer, sources, sink);
        }
        sink.usage(usage);
        // Finish before follow-ups. The extra request can take seconds; holding the run open keeps the stop button
        // up and the response toolbar off after the answer is already on screen. The model reports how long it worked;
        // that is the duration both the thought label and the details chip show.
        const worked: number = started ? Math.max(0, Math.round(Date.now() / 1000 - started) * 1000) : undefined;
        sink.finish('complete', false, worked);
        if (this.resolveSetting(req, 'followUpSuggestions') && answer && !req.agent && !sink.cancelled) {
            const items: string[] = await this.followUps(req, answer, model, controller).catch((): string[] => []);
            // A stubbed fetch still resolves after cancel, so check again before suggesting.
            if (!sink.cancelled && !(controller && controller.signal.aborted) && items.length) {
                sink.suggestions(items);
            }
        }
        // The sink stayed after finish so cancel could find it. Drop it now that follow-ups are done.
        sink.release();
    }

    private readRound(response: Response, sink: RunSink, sources: Source[],
                      usage: { [key: string]: number }, req?: RunRequest): Promise<RoundResult> {
        const res: RoundResult = { responseId: null, text: '', calls: [], approvals: [], error: null, created: 0 };
        let reasoningAt: number = 0;
        const endReasoning: () => void = (): void => {
            if (reasoningAt) {
                sink.reasoningDone(Date.now() - reasoningAt);
                reasoningAt = 0;
            }
        };
        return readSse(response, (e: AaspEvent): void => {
            const d: { [key: string]: unknown } = e.data;
            const type: string = String(d.type || e.event);
            switch (type) {
            case 'response.created': {
                const created: { id?: string } = (d.response || {}) as { id?: string };
                res.responseId = String(created.id || '');
                // OpenAI names the timestamp with an underscore. The event data has an index signature; the response object does not.
                const response: { [key: string]: unknown } = d['response'] as { [key: string]: unknown } || {};
                res.created = Number(response['created' + '_at']) || 0;
                break;
            }
            case 'response.reasoning_summary_text.delta':
                if (!reasoningAt) {
                    reasoningAt = Date.now();
                }
                sink.reasoning(String(d.delta || ''));
                break;
            case 'response.reasoning_summary_part.done':
                if (reasoningAt) {
                    sink.reasoning('\n\n');
                }
                break;
            case 'response.output_text.delta':
                endReasoning();
                res.text += String(d.delta || '');
                sink.text(String(d.delta || ''));
                break;
            case 'response.output_text.annotation.added': {
                const item: { type?: string; url?: string; title?: string } =
                    (d.annotation || {}) as { type?: string; url?: string; title?: string };
                if (item.type === 'url_citation' && item.url && indexOfSource(sources, item.url) < 0) {
                    const src: Source = { title: item.title || domainOf(item.url), url: cleanUrl(item.url), domain: domainOf(item.url) };
                    sources.push(src);
                    sink.source(Object.assign({ index: sources.length }, src));
                }
                break;
            }
            case 'response.output_item.added':
                this.itemAdded((d.item || {}) as OutputItem, sink, endReasoning, req);
                break;
            case 'response.output_item.done':
                this.itemDone((d.item || {}) as OutputItem, sink, res, req);
                break;
            case 'response.completed':
            case 'response.incomplete': {
                endReasoning();
                const r: { usage?: OpenAIUsage; 'incomplete_details'?: { reason?: string } } = (d.response || {}) as { usage?: OpenAIUsage };
                addUsage(usage, r.usage);
                break;
            }
            case 'response.failed': {
                const result: { error?: { message?: string } } = (d.response || {}) as { error?: { message?: string } };
                res.error = (result.error && result.error.message) || 'The response failed.';
                break;
            }
            case 'error':
                res.error = String(d.message || (d.error && (d.error as { message?: string }).message) || 'The request failed.');
                break;
            }
        }, (): boolean => sink.cancelled).then((): RoundResult => {
            endReasoning();
            return res;
        });
    }

    private itemAdded(item: OutputItem, sink: RunSink, endReasoning: () => void, req?: RunRequest): void {
        if (item.type === 'mcp_call' && !(item.approval_request_id && this.approved[item.approval_request_id])) {
            endReasoning();
            sink.toolCall({ toolCallId: item.id, server: item.server_label, tool: item.name, args: parseArgs(item.arguments) });
        } else if (item.type === 'web_search_call') {
            endReasoning();
            sink.toolCall({ toolCallId: item.id, server: WEB, tool: 'search', args: {} });
        } else if (item.type === 'image_generation_call') {
            endReasoning();
            sink.toolCall({ toolCallId: item.id, server: IMAGES, tool: 'generate', args: {} });
        } else if (item.type === 'function_call' && item.name !== 'update_plan' && !this.isBuiltIn(item.name, req)) {
            endReasoning();
        }
    }

    private itemDone(item: OutputItem, sink: RunSink, res: RoundResult, req?: RunRequest): void {
        if (item.type === 'mcp_list_tools') {
            sink.emit('connector.tools', { connector: item.server_label,
                tools: (item.tools || []).map((t: { name: string; description?: string }): { id: string; description: string } =>
                    ({ id: t.name, description: t.description })) });
        } else if (item.type === 'mcp_approval_request') {
            sink.toolCall({ toolCallId: item.id, server: item.server_label, tool: item.name, args: parseArgs(item.arguments) });
            res.approvals.push(item.id);
        } else if (item.type === 'mcp_call') {
            const id: string = item.approval_request_id && this.approved[item.approval_request_id] ? item.approval_request_id : item.id;
            sink.toolResult({ toolCallId: id, status: item.error ? 'error' : 'complete', error: item.error ? String(item.error) : undefined,
                result: item.error ? undefined : { kind: 'text', text: String(item.output || '').slice(0, 4000) } });
        } else if (item.type === 'web_search_call') {
            const action: { query?: string; url?: string } = item.action || {};
            sink.toolResult({ toolCallId: item.id, status: item.status === 'failed' ? 'error' : 'complete',
                result: { kind: 'text', text: action.query ? this.text('provider.searched', { query: action.query }) :
                    action.url ? this.text('provider.opened', { url: action.url }) : this.text('provider.searchedWeb') } });
        } else if (item.type === 'image_generation_call') {
            sink.toolResult({ toolCallId: item.id, status: item.result ? 'complete' : 'error', error: item.result ? undefined : this.text('provider.noImage'),
                result: item.result ? { kind: 'images', items: [{ src: 'data:image/png;base64,' + item.result,
                    alt: item.revised_prompt || this.text('provider.generatedImage') }] } : undefined });
        } else if (item.type === 'function_call') {
            let args: { [key: string]: unknown } = {};
            try {
                args = JSON.parse(item.arguments || '{}');
            } catch (e) { /* keep empty arguments */ }
            const tool: ProviderTool = this.tool(item.name, req);
            res.calls.push({ callId: item.call_id, name: item.name, args: args });
            if (item.name !== 'update_plan' && item.name !== 'create_file' && item.name !== 'create_files' && !this.isBuiltIn(item.name, req)) {
                sink.toolCall({ toolCallId: item.call_id, server: (tool && tool.connector) || 'tools', tool: item.name, args: args });
            }
        }
    }

    private followUps(req: RunRequest, answer: string, model: ModelInfo, controller: AbortController): Promise<string[]> {
        const history: HistoryEntry[] = req.history || [];
        const question: string = history.length ? history[history.length - 1].content : '';
        const body: { [key: string]: unknown } = {
            model: model.apiId || model.id, store: false, stream: false,
            instructions: 'Suggest exactly three short follow-up questions (max 8 words each) the user is likely to ask next, in the language of the conversation.',
            input: [{ role: 'user', content: 'Question: ' + question.slice(0, 2000) + '\n\nAnswer: ' + answer.slice(0, 4000) }],
            text: { format: { type: 'json_schema', name: 'follow_ups', strict: true, schema: {
                type: 'object', additionalProperties: false, required: ['suggestions'],
                properties: { suggestions: { type: 'array', items: { type: 'string' } } } } } }
        };
        if (model.reasoning) {
            body.reasoning = { effort: 'low' };
        }
        return this.request(this.options.url, body, controller).then((r: Response): Promise<{ output?: OutputItem[] }> => r.json())
            .then((json: { output?: OutputItem[] }): string[] => {
                for (const item of json.output || []) {
                    for (const child of item.content || []) {
                        // A message item carries the JSON. Some replies omit the item type and still put the text here.
                        if (child.text && (child.type === 'output_text' || !item.type || item.type === 'message')) {
                            const parsed: { suggestions?: string[] } = JSON.parse(child.text);
                            return (parsed.suggestions || []).filter((s: string): boolean => !!s).slice(0, 3);
                        }
                    }
                }
                return [];
            });
    }

    // ------------------------------------------------------------- request parts

    private buildInput(history: HistoryEntry[]): unknown[] {
        return history.map((h: HistoryEntry): unknown => {
            if (h.role !== 'user') {
                return { role: 'assistant', content: h.content || '' };
            }
            const content: unknown[] = [];
            if (h.content) {
                content.push({ type: 'input_text', text: h.content });
            }
            for (const id of h.attachedFiles || []) {
                const f: StoredFile = this.files[id as string];
                if (!f) {
                    continue;
                }
                if (/^image\//.test(f.type)) {
                    content.push({ type: 'input_image', 'image_url': f.dataUrl });
                } else if (f.text !== null && f.text !== undefined) {
                    content.push({ type: 'input_text', text: 'Attached file ' + f.name + ':\n```\n' + f.text.slice(0, 100000) + '\n```' });
                } else {
                    content.push({ type: 'input_file', filename: f.name, 'file_data': f.dataUrl });
                }
            }
            if (!content.length) {
                content.push({ type: 'input_text', text: '' });
            }
            return { role: 'user', content: content };
        });
    }

    private toolsFor(req: RunRequest, allowFunctions: boolean): unknown[] {
        // Ask sends no tools. Plan and Agent send the tools this method already builds.
        if (req.interactionMode === 'ask') {
            return [];
        }
        const connectors: Connector[] = req.connectors || [];
        const enabled: (id: string) => boolean = (id: string): boolean => {
            const connector: Connector = connectors.filter((x: Connector): boolean => x.id === id)[0];
            return !connector || connector.enabled !== false;
        };
        const out: unknown[] = [];
        // A sub-agent gets web search only when its `tools` list it, and no images or MCP servers.
        const agentTools: string[] = req.agent ? req.agent.tools || [] : null;
        // A composer tool that maps to a built-in turns it on for this prompt only; one that gates it keeps it off otherwise.
        const composer: { gated: string[]; enabled: string[] } = this.composerState(req);
        const builtIn: (gate: string, on: boolean, connector: string, tool: string) => boolean =
            (gate: string, on: boolean, connector: string, tool: string): boolean =>
                composer.enabled.indexOf(gate) > -1 || (on && enabled(connector) && this.toolAllowed(req, connector, tool, gate));
        const imageGeneration: boolean | { [setting: string]: unknown } = this.resolveSetting(req, 'imageGeneration');
        if (agentTools ? agentTools.indexOf('web_search') > -1 : builtIn('web_search', !!this.resolveSetting(req, 'webSearch'), WEB, 'search')) {
            out.push({ type: 'web_search' });
        }
        if (!agentTools && builtIn('image_generation', !!imageGeneration, IMAGES, 'generate')) {
            out.push(Object.assign({}, typeof imageGeneration === 'object' ? imageGeneration : {}, { type: 'image_generation' }));
        }
        // Skills with `tools` limit the MCP servers and their tools.
        const skills: { [connectorId: string]: string[] } = agentTools ? null : this.skillTools(req);
        for (const child of agentTools ? [] : connectors) {
            if (child.serverUrl && child.enabled !== false && (!skills || skills[child.id])) {
                out.push(this.mcpTool(child, skills ? skills[child.id] : null, req.permissionMode, req));
            }
        }
        if (allowFunctions) {
            for (const t of this.availableTools(req)) {
                out.push({ type: 'function', name: t.name, description: t.description, strict: false,
                    parameters: t.parameters || { type: 'object', properties: {} } });
            }
        }
        return out;
    }

    /**
     * OpenAI `mcp` tool for a connector: allowed tools skip approval, blocked tools are left out.
     *
     * @param {Connector} c - Connector with an MCP server URL.
     * @param {string[]} only - Tools a skill of the prompt allows (null: every tool that is not blocked).
     * @param {string} permissionMode - Active session permission mode (`auto`, `manual`, `bypass`), if enabled.
     * @param {RunRequest} req - Request whose view settings apply (optional).
     * @returns {Object} Tool definition.
     */
    private mcpTool(c: Connector, only?: string[], permissionMode?: string, req?: RunRequest): { [key: string]: unknown } {
        const server: McpServer = (this.resolveSetting(req, 'mcpServers') || []).filter((m: McpServer): boolean => m.id === c.id)[0];
        const allow: string[] = c.tools.filter((t: ConnectorTool): boolean => {
            if (t.permission === 'block') {
                return false;
            }
            if (!permissionMode) {
                return t.permission === 'allow';
            }
            const eff: string = classifyToolEffect(t, t);
            return permissionMode === 'bypass' || eff === 'read' || (permissionMode === 'auto' && eff === 'write');
        }).map((t: ConnectorTool): string => t.id);
        const blocked: boolean = c.tools.some((t: ConnectorTool): boolean => t.permission === 'block');
        const tool: { [key: string]: unknown } = { type: 'mcp', 'server_label': c.id, 'server_url': c.serverUrl,
            'require_approval': allow.length ? { never: { 'tool_names': allow } } : 'always' };
        if (only) {
            tool['allowed_tools'] = only.filter((id: string): boolean =>
                !c.tools.some((t: ConnectorTool): boolean => t.id === id && t.permission === 'block'));
        } else if (blocked) {
            tool['allowed_tools'] = c.tools.filter((t: ConnectorTool): boolean => t.permission !== 'block').map((t: ConnectorTool): string => t.id);
        }
        const auth: string = c.authorization || (server && server.authorization);
        if (auth) {
            tool.authorization = auth;
        }
        if (server && server.headers) {
            tool.headers = server.headers;
        }
        if (server && server.description) {
            tool['server_description'] = server.description;
        }
        return tool;
    }

    protected connectorList(): Connector[] {
        // No request here: settings set on the view (`setSettings`) replace the options.
        const text: ProviderText = (key: string, args?: { [key: string]: string | number }): string => this.text(key, args);
        return super.connectorList(buildOpenAIBuiltInConnectors(!!this.resolveSetting(null, 'webSearch'), this.resolveSetting(null, 'imageGeneration'),
                                                                this.resolveSetting(null, 'mcpServers'), text));
    }

    protected modelInfo(id: string): ModelInfo {
        // The base resolves an empty id (a prompt sent before the configuration loaded) to the default of the options or of
        // `modelsUrl`, and looks the model up in either list; a model it does not know says whether it reasons by its name.
        const m: ModelInfo = super.modelInfo(id);
        return m.reasoning !== undefined ? m : Object.assign({}, m, { reasoning: /^(o\d|gpt-5)/.test(m.id || '') && !/chat/.test(m.id || '') });
    }

    /**
     * Replaces OpenAI's inline citation links `([site](url))` with `[n]` markers that render as citation chips.
     *
     * @param {string} text - Answer text.
     * @param {Source[]} sources - Cited sources in order.
     * @param {RunSink} sink - Receives the rewritten text.
     * @returns {void}
     */
    private rewriteCitations(text: string, sources: Source[], sink: RunSink): void {
        if (!sources.length) {
            return;
        }
        const next: string = text.replace(/ ?\(\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)\)/g, (m: string, label: string, url: string): string => {
            const index: number = indexOfSource(sources, url);
            return index < 0 ? m : ' [' + (index + 1) + ']';
        });
        if (next !== text) {
            // Replaces the text of this model turn (the last text part; after Continue the stopped text stays first).
            sink.emit('text.set', { text: next, scope: 'last' });
        }
    }
}

interface RoundResult {
    responseId: string;
    text: string;
    calls: FunctionCall[];
    /** MCP tool calls waiting for the user's approval. */
    approvals: string[];
    error: string;
    /** `response.created` time, so the finish event can report how long the model worked. */
    created?: number;
}

interface OutputItem {
    id?: string;
    type?: string;
    status?: string;
    name?: string;
    'call_id'?: string;
    arguments?: string;
    'server_label'?: string;
    'approval_request_id'?: string;
    output?: string;
    error?: unknown;
    tools?: { name: string; description?: string }[];
    result?: string;
    'revised_prompt'?: string;
    action?: { query?: string; url?: string };
    content?: { type?: string; text?: string }[];
}

interface OpenAIUsage {
    'input_tokens'?: number;
    'output_tokens'?: number;
    'input_tokens_details'?: { 'cached_tokens'?: number };
    'output_tokens_details'?: { 'reasoning_tokens'?: number };
}

/**
 * Adds the usage of one response to the running totals.
 *
 * @param {Object} total - Running totals.
 * @param {OpenAIUsage} u - Usage of the response.
 * @returns {void}
 */
function addUsage(total: { [key: string]: number }, u: OpenAIUsage): void {
    if (!u) {
        return;
    }
    total.inputTokens += u.input_tokens || 0;
    total.outputTokens += u.output_tokens || 0;
    total.cachedInputTokens += (u.input_tokens_details && u.input_tokens_details.cached_tokens) || 0;
    total.reasoningTokens += (u.output_tokens_details && u.output_tokens_details.reasoning_tokens) || 0;
}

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
 * Index of a source by URL (compared after `cleanUrl`).
 *
 * @param {Source[]} sources - Sources.
 * @param {string} url - URL.
 * @returns {number} Index, or -1.
 */
function indexOfSource(sources: Source[], url: string): number {
    const text2: string = cleanUrl(url);
    for (let index2: number = 0; index2 < sources.length; index2++) {
        if (sources[index2 as number].url === text2) {
            return index2;
        }
    }
    return -1;
}

