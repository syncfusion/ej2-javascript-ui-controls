/**
 * Built-in model adapters and their provider classes. Each speaks the native streaming API of an AI service:
 *   OpenAICompatibleProvider  Chat Completions — OpenAI, Azure OpenAI, Groq, Fireworks, Ollama, Mistral, DeepSeek, xAI, OpenRouter, …
 *   AnthropicProvider         Anthropic Messages API
 *   GeminiProvider            Google Gemini API and Vertex AI (generateContent)
 *   CohereProvider            Cohere Chat API v2
 *   BedrockProvider           Amazon Bedrock Converse API (the proxy decodes the AWS event stream)
 * `url` is a route of your server that adds the key (playground/server/ai-proxy.mjs: /ai/<provider>).
 */
import { ChatProvider, ChatProviderOptions, ModelAdapter, ModelCall, ModelEvents, dataUrlParts, textWithFiles } from './chat';
import { ProviderTool, StoredFile, parseArgs } from './base';

type Json = { [key: string]: unknown };
const schema: (t: ProviderTool) => Json = (t: ProviderTool): Json => (t.parameters as Json) || { type: 'object', properties: {} };
const asText: (v: unknown) => string = (v: unknown): string => (typeof v === 'string' ? v : JSON.stringify(v));
const budget: (o: ChatProviderOptions) => number = (o: ChatProviderOptions): number => (typeof o.reasoning === 'number' ? o.reasoning : 2048);

// ------------------------------------------------------------------ OpenAI-compatible Chat Completions

export const openAICompatibleAdapter: ModelAdapter = {
    request: (c: ModelCall): { path: string; body: unknown } => {
        const messages: Json[] = [{ role: 'system', content: c.system }];
        for (const m of c.messages) {
            if (m.role === 'user') {
                const images: StoredFile[] = (m.files || []).filter((f: StoredFile): boolean => /^image\//.test(f.type));
                messages.push({ role: 'user', content: images.length ? [{ type: 'text', text: textWithFiles(m) }].concat(images.map((f: StoredFile): Json =>
                    ({ type: 'image_url', 'image_url': { url: f.dataUrl } })) as never[]) : textWithFiles(m) });
            } else if (m.role === 'assistant') {
                const messageRecord: Json = { role: 'assistant', content: m.text || null };
                if (m.toolCalls && m.toolCalls.length) {
                    messageRecord['tool_calls'] = m.toolCalls.map((t: { callId: string; name: string; args: Json }): Json =>
                        ({ id: t.callId, type: 'function', function: { name: t.name, arguments: JSON.stringify(t.args) } }));
                }
                messages.push(messageRecord);
            } else {
                messages.push({ role: 'tool', 'tool_call_id': m.toolCallId, content: asText(m.result) });
            }
        }
        const body: Json = { model: c.model.apiId || c.model.id, messages: messages, stream: true, 'stream_options': { 'include_usage': true } };
        if (c.tools.length) {
            body.tools = c.tools.map((t: ProviderTool): Json => ({ type: 'function', function: { name: t.name, description: t.description, parameters: schema(t) } }));
        }
        if (c.options.temperature !== undefined) {
            body.temperature = c.options.temperature;
        }
        if (c.options.maxTokens) {
            body['max_tokens'] = c.options.maxTokens;
        }
        return { path: '/chat/completions', body: body };
    },
    event: (name: string, d: Json, out: ModelEvents, st: Json): void => {
        if (d.error) {
            out.error(String((d.error as Json).message || d.error));
            return;
        }
        const choice: Json = ((d.choices || []) as Json[])[0];
        const delta: Json = (choice && choice.delta as Json) || {};
        out.reasoning(String(delta.reasoning_content || delta.reasoning || ''));
        out.text(String(delta.content || ''));
        const calls: Json[] = (st.calls = st.calls || []) as Json[];
        for (const tc of (delta.tool_calls || []) as Json[]) {
            const index2: number = Number(tc.index || 0);
            const callback: Json = (tc.function || {}) as Json;
            calls[index2 as number] = calls[index2 as number] || { id: '', name: '', args: '' };
            const slot: Json = calls[index2 as number];
            slot.id = tc.id || slot.id;
            slot.name = String(slot.name) + String(callback.name || '');
            slot.args = String(slot.args) + String(callback.arguments || '');
        }
        const userNode: Json = d.usage as Json;
        if (userNode) {
            out.usage({ inputTokens: Number(userNode.prompt_tokens || 0), outputTokens: Number(userNode.completion_tokens || 0),
                cachedInputTokens: Number(((userNode.prompt_tokens_details || {}) as Json).cached_tokens || 0),
                reasoningTokens: Number(((userNode.completion_tokens_details || {}) as Json).reasoning_tokens || 0) });
        }
    },
    end: (out: ModelEvents, st: Json): void => {
        for (const child of (st.calls || []) as Json[]) {
            if (child && child.name) {
                out.toolCall({ callId: String(child.id || ''), name: String(child.name), args: parseArgs(String(child.args)) });
            }
        }
    }
};

// ------------------------------------------------------------------ Anthropic Messages

export const anthropicAdapter: ModelAdapter = {
    request: (c: ModelCall): { path: string; body: unknown } => {
        const messages: Json[] = [];
        for (const m of c.messages) {
            if (m.role === 'user') {
                const content: Json[] = [{ type: 'text', text: textWithFiles(m) || ' ' }];
                for (const flag of m.files || []) {
                    const part: { mediaType: string; data: string } = dataUrlParts(flag.dataUrl);
                    if (/^image\//.test(flag.type)) {
                        content.push({ type: 'image', source: { type: 'base64', 'media_type': part.mediaType, data: part.data } });
                    } else if (flag.type === 'application/pdf') {
                        content.push({ type: 'document', source: { type: 'base64', 'media_type': 'application/pdf', data: part.data } });
                    }
                }
                messages.push({ role: 'user', content: content });
            } else if (m.role === 'assistant') {
                const blocks: Json[] = (m.raw as Json[]) || [{ type: 'text', text: m.text || ' ' }].concat((m.toolCalls || []).map((t: { callId: string; name: string; args: Json }): Json =>
                    ({ type: 'tool_use', id: t.callId, name: t.name, input: t.args })) as never[]);
                messages.push({ role: 'assistant', content: blocks });
            } else {
                const block: Json = { type: 'tool_result', 'tool_use_id': m.toolCallId, content: asText(m.result) };
                const last: Json = messages[messages.length - 1];
                if (last && last.role === 'user' && ((last.content as Json[])[0] as Json).type === 'tool_result') {
                    (last.content as Json[]).push(block);
                } else {
                    messages.push({ role: 'user', content: [block] });
                }
            }
        }
        const body: Json = { model: c.model.apiId || c.model.id, system: c.system, messages: messages, stream: true, 'max_tokens': c.options.maxTokens || 4096 };
        if (c.tools.length) {
            body.tools = c.tools.map((t: ProviderTool): Json => ({ name: t.name, description: t.description, 'input_schema': schema(t) }));
        }
        if (c.options.reasoning) {
            body.thinking = { type: 'enabled', 'budget_tokens': budget(c.options) };
            body['max_tokens'] = Math.max(Number(body.max_tokens), budget(c.options) + 1024);
        } else if (c.options.temperature !== undefined) {
            body.temperature = c.options.temperature;
        }
        return { path: '/messages', body: body };
    },
    event: (name: string, d: Json, out: ModelEvents, st: Json): void => {
        const blocks: Json[] = (st.blocks = st.blocks || []) as Json[];
        const type: string = String(d.type || name);
        if (type === 'message_start') {
            const userNode: Json = (((d.message || {}) as Json).usage || {}) as Json;
            // Anthropic reports cache reads and writes apart from input_tokens; usage counts them as input (cached input is part of it).
            out.usage({
                inputTokens: Number(userNode.input_tokens || 0) + Number(userNode.cache_read_input_tokens || 0) +
                    Number(userNode.cache_creation_input_tokens || 0),
                cachedInputTokens: Number(userNode.cache_read_input_tokens || 0)
            });
        } else if (type === 'content_block_start') {
            const entry: Json = Object.assign({}, d.content_block as Json);
            if (entry.type === 'tool_use') {
                entry.json = '';
            }
            blocks[Number(d.index)] = entry;
        } else if (type === 'content_block_delta') {
            const entry2: Json = blocks[Number(d.index)] || {};
            const delta: Json = (d.delta || {}) as Json;
            if (delta.type === 'text_delta') {
                entry2.text = String(entry2.text || '') + String(delta.text);
                out.text(String(delta.text));
            } else if (delta.type === 'thinking_delta') {
                entry2.thinking = String(entry2.thinking || '') + String(delta.thinking);
                out.reasoning(String(delta.thinking));
            } else if (delta.type === 'signature_delta') {
                entry2.signature = String(entry2.signature || '') + String(delta.signature);
            } else if (delta.type === 'input_json_delta') {
                entry2.json = String(entry2.json || '') + String(delta.partial_json);
            }
        } else if (type === 'content_block_stop') {
            const entry3: Json = blocks[Number(d.index)] || {};
            if (entry3.type === 'tool_use') {
                entry3.input = parseArgs(String(entry3.json));
                delete entry3.json;
                out.toolCall({ callId: String(entry3.id), name: String(entry3.name), args: entry3.input as Json });
            }
        } else if (type === 'message_delta') {
            const userNode2: Json = (d.usage || {}) as Json;
            out.usage({ outputTokens: Number(userNode2.output_tokens || 0) });
        } else if (type === 'error') {
            out.error(String(((d.error || {}) as Json).message || 'The request failed.'));
        }
    },
    end: (out: ModelEvents, st: Json): void => {
        // The whole assistant turn (thinking blocks with their signatures, text, tool_use) goes back unchanged.
        out.raw(((st.blocks || []) as Json[]).filter((b: Json): boolean => !!b));
    }
};

// ------------------------------------------------------------------ Google Gemini / Vertex AI

export const geminiAdapter: ModelAdapter = {
    request: (c: ModelCall): { path: string; body: unknown } => {
        const contents: Json[] = [];
        for (const m of c.messages) {
            if (m.role === 'user') {
                const parts: Json[] = [{ text: textWithFiles(m) || ' ' }];
                for (const flag of m.files || []) {
                    if (/^image\/|application\/pdf/.test(flag.type)) {
                        const part: { mediaType: string; data: string } = dataUrlParts(flag.dataUrl);
                        parts.push({ inlineData: { mimeType: part.mediaType, data: part.data } });
                    }
                }
                contents.push({ role: 'user', parts: parts });
            } else if (m.role === 'assistant') {
                contents.push({ role: 'model', parts: (m.raw as Json[]) || [{ text: m.text || ' ' }].concat((m.toolCalls || []).map((t: { name: string; args: Json }): Json =>
                    ({ functionCall: { name: t.name, args: t.args } })) as never[]) });
            } else {
                const part: Json = { functionResponse: { name: m.toolName, response: { result: m.result } } };
                const last: Json = contents[contents.length - 1];
                if (last && last.role === 'user' && ((last.parts as Json[])[0] as Json).functionResponse) {
                    (last.parts as Json[]).push(part);
                } else {
                    contents.push({ role: 'user', parts: [part] });
                }
            }
        }
        const body: Json = { contents: contents, systemInstruction: { parts: [{ text: c.system }] } };
        if (c.tools.length) {
            body.tools = [{ functionDeclarations: c.tools.map((t: ProviderTool): Json =>
                ({ name: t.name, description: t.description, parameters: schema(t) })) }];
        }
        const gen: Json = {};
        if (c.options.temperature !== undefined) {
            gen.temperature = c.options.temperature;
        }
        if (c.options.maxTokens) {
            gen.maxOutputTokens = c.options.maxTokens;
        }
        if (c.options.reasoning) {
            gen.thinkingConfig = { includeThoughts: true, thinkingBudget: typeof c.options.reasoning === 'number' ? c.options.reasoning : -1 };
        }
        if (Object.keys(gen).length) {
            body.generationConfig = gen;
        }
        return { path: '/' + (c.model.apiId || c.model.id) + ':streamGenerateContent?alt=sse', body: body };
    },
    event: (name: string, d: Json, out: ModelEvents, st: Json): void => {
        if (d.error) {
            out.error(String((d.error as Json).message || 'The request failed.'));
            return;
        }
        const parts: Json[] = (st.parts = st.parts || []) as Json[];
        const cand: Json = ((d.candidates || []) as Json[])[0] || {};
        for (const part2 of (((cand.content || {}) as Json).parts || []) as Json[]) {
            parts.push(part2);
            if (part2.functionCall) {
                const fc: Json = part2.functionCall as Json;
                out.toolCall({ callId: String(fc.id || ''), name: String(fc.name), args: (fc.args || {}) as Json });
            } else if (part2.thought) {
                out.reasoning(String(part2.text || ''));
            } else if (part2.text) {
                out.text(String(part2.text));
            }
        }
        const u: Json = d.usageMetadata as Json;
        if (u) {
            st.usage = { inputTokens: Number(u.promptTokenCount || 0), outputTokens: Number(u.candidatesTokenCount || 0),
                reasoningTokens: Number(u.thoughtsTokenCount || 0), cachedInputTokens: Number(u.cachedContentTokenCount || 0) };
        }
    },
    end: (out: ModelEvents, st: Json): void => {
        if (st.usage) {
            out.usage(st.usage as Json);
        }
        // Parts go back unchanged so Gemini sees its thought signatures.
        out.raw(st.parts || []);
    }
};

// ------------------------------------------------------------------ Cohere Chat v2

export const cohereAdapter: ModelAdapter = {
    request: (c: ModelCall): { path: string; body: unknown } => {
        const messages: Json[] = [{ role: 'system', content: c.system }];
        for (const node of c.messages) {
            if (node.role === 'user') {
                messages.push({ role: 'user', content: textWithFiles(node) });
            } else if (node.role === 'assistant') {
                const messageRecord: Json = { role: 'assistant' };
                if (node.toolCalls && node.toolCalls.length) {
                    messageRecord['tool_calls'] = node.toolCalls.map((t: { callId: string; name: string; args: Json }): Json =>
                        ({ id: t.callId, type: 'function', function: { name: t.name, arguments: JSON.stringify(t.args) } }));
                    messageRecord['tool_plan'] = node.text || 'Calling tools.';
                } else {
                    messageRecord.content = node.text || ' ';
                }
                messages.push(messageRecord);
            } else {
                messages.push({ role: 'tool', 'tool_call_id': node.toolCallId, content: asText(node.result) });
            }
        }
        const body: Json = { model: c.model.apiId || c.model.id, messages: messages, stream: true };
        if (c.tools.length) {
            body.tools = c.tools.map((t: ProviderTool): Json => ({ type: 'function', function: { name: t.name, description: t.description, parameters: schema(t) } }));
        }
        if (c.options.temperature !== undefined) {
            body.temperature = c.options.temperature;
        }
        return { path: '/chat', body: body };
    },
    event: (name: string, d: Json, out: ModelEvents, st: Json): void => {
        const type: string = String(d.type || name);
        const messageRecord: Json = (((d.delta || {}) as Json).message || {}) as Json;
        if (type === 'content-delta') {
            out.text(String(((messageRecord.content || {}) as Json).text || ''));
        } else if (type === 'tool-plan-delta') {
            out.reasoning(String(messageRecord.tool_plan || ''));
        } else if (type === 'tool-call-start') {
            const tc: Json = (messageRecord.tool_calls || {}) as Json;
            const callback: Json = (tc.function || {}) as Json;
            st.call = { id: tc.id, name: callback.name, args: String(callback.arguments || '') };
        } else if (type === 'tool-call-delta') {
            const callback: Json = (((messageRecord.tool_calls || {}) as Json).function || {}) as Json;
            const call: Json = st.call as Json;
            if (call) {
                call.args = String(call.args) + String(callback.arguments || '');
            }
        } else if (type === 'tool-call-end') {
            const call: Json = st.call as Json;
            if (call) {
                out.toolCall({ callId: String(call.id), name: String(call.name), args: parseArgs(String(call.args)) });
                st.call = null;
            }
        } else if (type === 'message-end') {
            const usage: Json = (((d.delta || {}) as Json).usage || {}) as Json;
            const tokens: Json = (usage.tokens || usage.billed_units || {}) as Json;
            out.usage({ inputTokens: Number(tokens.input_tokens || 0), outputTokens: Number(tokens.output_tokens || 0) });
        } else if (d.message && type === 'error') {
            out.error(String(d.message));
        }
    }
};

// ------------------------------------------------------------------ Amazon Bedrock Converse

export const bedrockAdapter: ModelAdapter = {
    request: (c: ModelCall): { path: string; body: unknown } => {
        const messages: Json[] = [];
        for (const node2 of c.messages) {
            if (node2.role === 'user') {
                const content: Json[] = [{ text: textWithFiles(node2) || ' ' }];
                for (const f of node2.files || []) {
                    const p: { mediaType: string; data: string } = dataUrlParts(f.dataUrl);
                    if (/^image\/(png|jpeg|gif|webp)$/.test(f.type)) {
                        content.push({ image: { format: f.type.split('/')[1], source: { bytes: p.data } } });
                    } else if (f.type === 'application/pdf') {
                        content.push({ document: { format: 'pdf', name: f.name.replace(/[^a-zA-Z0-9 ]/g, ' ').slice(0, 60), source: { bytes: p.data } } });
                    }
                }
                messages.push({ role: 'user', content: content });
            } else if (node2.role === 'assistant') {
                const content: Json[] = node2.text ? [{ text: node2.text }] : [];
                for (const t of node2.toolCalls || []) {
                    content.push({ toolUse: { toolUseId: t.callId, name: t.name, input: t.args } });
                }
                messages.push({ role: 'assistant', content: content.length ? content : [{ text: ' ' }] });
            } else {
                const block: Json = { toolResult: { toolUseId: node2.toolCallId, content: [{ json: { result: node2.result } }] } };
                const last: Json = messages[messages.length - 1];
                if (last && last.role === 'user' && ((last.content as Json[])[0] as Json).toolResult) {
                    (last.content as Json[]).push(block);
                } else {
                    messages.push({ role: 'user', content: [block] });
                }
            }
        }
        const body: Json = {
            system: [{ text: c.system }], messages: messages, inferenceConfig: { maxTokens: c.options.maxTokens || 4096 }
        };
        if (c.options.temperature !== undefined) {
            (body.inferenceConfig as Json).temperature = c.options.temperature;
        }
        if (c.tools.length) {
            body.toolConfig = { tools: c.tools.map((t: ProviderTool): Json =>
                ({ toolSpec: { name: t.name, description: t.description, inputSchema: { json: schema(t) } } })) };
        }
        return { path: '/' + encodeURIComponent(c.model.apiId || c.model.id) + '/converse-stream', body: body };
    },
    event: (name: string, d: Json, out: ModelEvents, st: Json): void => {
        const tools: Json = (st.tools = st.tools || {}) as Json;
        if (name === 'contentBlockStart') {
            const tu: Json = ((d.start || {}) as Json).toolUse as Json;
            if (tu) {
                tools[String(d.contentBlockIndex)] = { id: tu.toolUseId, name: tu.name, args: '' };
            }
        } else if (name === 'contentBlockDelta') {
            const delta: Json = (d.delta || {}) as Json;
            if (delta.text) {
                out.text(String(delta.text));
            } else if (delta.reasoningContent) {
                out.reasoning(String(((delta.reasoningContent as Json).text) || ''));
            } else if (delta.toolUse) {
                const t: Json = tools[String(d.contentBlockIndex)] as Json;
                if (t) {
                    t.args = String(t.args) + String((delta.toolUse as Json).input || '');
                }
            }
        } else if (name === 'contentBlockStop') {
            const t: Json = tools[String(d.contentBlockIndex)] as Json;
            if (t) {
                out.toolCall({ callId: String(t.id), name: String(t.name), args: parseArgs(String(t.args)) });
            }
        } else if (name === 'metadata') {
            const u: Json = (d.usage || {}) as Json;
            out.usage({
                inputTokens: Number(u.inputTokens || 0) + Number(u.cacheReadInputTokens || 0) + Number(u.cacheWriteInputTokens || 0),
                outputTokens: Number(u.outputTokens || 0), cachedInputTokens: Number(u.cacheReadInputTokens || 0)
            });
        } else if (/Exception$/i.test(name) || name === 'error') {
            out.error(String(d.message || d.Message || name));
        }
    }
};

// ------------------------------------------------------------------ provider classes

/** Chat Completions API: OpenAI, Azure OpenAI, Groq, Fireworks, Ollama, Mistral, DeepSeek, xAI, OpenRouter and compatible servers. */
export class OpenAICompatibleProvider extends ChatProvider {
    constructor(options: ChatProviderOptions) {
        super(options, openAICompatibleAdapter);
    }
}

/** Anthropic Messages API (Claude), with extended thinking (`reasoning`). */
export class AnthropicProvider extends ChatProvider {
    constructor(options: ChatProviderOptions) {
        super(options, anthropicAdapter);
    }
}

/** Google Gemini API and Vertex AI (Gemini models), with thoughts (`reasoning`). */
export class GeminiProvider extends ChatProvider {
    constructor(options: ChatProviderOptions) {
        super(options, geminiAdapter);
    }
}

/** Cohere Chat API v2 (Command models). */
export class CohereProvider extends ChatProvider {
    constructor(options: ChatProviderOptions) {
        super(options, cohereAdapter);
    }
}

/** Amazon Bedrock Converse API (Claude, Llama, Mistral, Nova and other Bedrock models). */
export class BedrockProvider extends ChatProvider {
    constructor(options: ChatProviderOptions) {
        super(options, bedrockAdapter);
    }
}
