/**
 * Shared base of the AI providers: page tools (with approvals through the tool permissions of the Skills & connectors
 * view), connectors, skills, attachedFiles, model list and the HTTP request to your server route.
 * Providers never hold an API key: `url` is a route of your server that adds the key (see playground/server/ai-proxy.mjs).
 */
import {
    RunRequest, ModelInfo, Connector, ConnectorTool, Skill, Config, ToolPermission,
    Segment, QuestionAnswer, PlanItemStatus, ToolEffect, RunSettings
} from '../core/types';
import { UiSpec, UiField, DiffPart, Info, ComposerTool, HistoryEntry } from '../core/types';
import { CallbackTransport, RunSink, ApprovalResult, QuestionRequest, UiSubmission, SubAgentRunSink, SubAgentSink, PlanDecision } from '../core/transport';
import { Localizer, retryAfterMs } from '../core/transport';
import { uid } from '../core/format';
import { formatMessage } from '../core/i18n';
import { AGENT_DEFAULT_STRINGS } from '../core/strings';

/** What a page tool can do in the response while it runs (second argument of `ProviderTool.execute`). */
export interface ToolContext {
    toolCallId: string;
    /** Aborted when the user stops the response (pass it to `fetch`). */
    signal: AbortSignal;
    /** True once the user stopped the response. */
    cancelled: () => boolean;
    /** Shows a change with Accept and Reject and waits: true when the user accepts it. */
    proposeChange: (diff: Partial<DiffPart>) => Promise<boolean>;
    /** Shows a change that was made (no review). */
    showChange: (diff: Partial<DiffPart>) => void;
    /** Records a restore point before a change; returns its id (Restore raises `checkpointRestore`). */
    checkpoint: (label?: string, checkpointId?: string) => string;
    /** Asks the user a question and waits for the answer (null when skipped). */
    askQuestion: (question: QuestionRequest) => Promise<QuestionAnswer | null>;
    /** Shows a card or form; `blocking` waits for the user's choice. */
    showUi: (spec: UiSpec, blocking?: boolean) => Promise<UiSubmission | null>;
}

/** A sub-agent the model can delegate a task to (`subAgents`); it runs as its own model conversation in an agent card. */
export interface ProviderAgent {
    id: string;
    name: string;
    /** What the agent is good at; the coordinating model reads it to choose an agent. */
    description: string;
    /** System instructions of the agent. */
    instructions?: string;
    /** Names of the page tools (`tools`) the agent may call; `web_search` gives it OpenAI web search. */
    tools?: string[];
    /** Badge color in the UI. */
    color?: string;
    /** Two-letter badge text. */
    glyph?: string;
}

/** A function the model can call; it runs in the browser. */
export interface ProviderTool {
    /** Function name sent to the model (letters, digits, `_`, `-`). */
    name: string;
    /** What the function does; the model reads it to decide when to call it. */
    description: string;
    /** JSON Schema of the arguments. */
    parameters?: { [key: string]: unknown };
    /** Connector that groups the tool in the UI (`ProviderConnector.id`). */
    connector?: string;
    /** `write` marks tools with side effects; `destructive` marks tools that delete or irreversibly alter data. */
    effect?: ToolEffect;
    /** Initial permission: `allow` runs directly, `ask` waits for the user's approval, `block` never runs. */
    permission?: ToolPermission;
    /**
     * Runs the tool. The value goes back to the model; `{ kind: 'chart' | 'list' | 'text' | 'diff' | ... }` also renders in the
     * tool card. `context` shows reviewable changes, checkpoints, questions and interfaces in the response.
     */
    execute: (args: { [key: string]: unknown }, context?: ToolContext) => unknown | Promise<unknown>;
}

/** Groups tools under a name shown in the `@` menu, the + menu and the Skills & connectors view. */
export interface ProviderConnector {
    id: string;
    name: string;
    description?: string;
    /** Two-letter badge text. */
    glyph?: string;
    /** Badge color. */
    color?: string;
}

/** Options shared by every provider. */
export interface BaseProviderOptions {
    /** Route of your server that forwards the request to the AI service and adds the API key. */
    url: string;
    /** Optional route returning `{ models: ModelInfo[], defaultModel }` for the model picker. */
    modelsUrl?: string;
    /**
     * Models offered in the model picker. Without `modelsUrl`, this list is the picker. With `modelsUrl`, it is the models
     * the sample wants: the fetched list is limited to these ids (a name the server does not return is still offered).
     */
    models?: ModelInfo[];
    /**
     * Model ids the sample wants in the picker. With `modelsUrl`, the fetched list is limited to these ids; an id the
     * server does not return is still offered. `models` is the same allow-list when it is also set.
     */
    modelIds?: string[];
    /** Model used when none is selected. */
    defaultModel?: string;
    /** Headers added to every request. */
    headers?: { [key: string]: string };
    /** Returns a bearer token for every request (for your own authentication). */
    getAuthToken?: () => Promise<string>;
    /**
     * System instructions. Formatting guidance for the view (Markdown, Mermaid, LaTeX) is added automatically.
     *
     * @deprecated Use the AIAssistView `instructions` property, which overrides this option when set.
     */
    instructions?: string;
    /**
     * Functions the model can call.
     *
     * @deprecated Use the AIAssistView `tools` property, which overrides this option when set.
     */
    tools?: ProviderTool[];
    /** Connectors that group `tools`. */
    connectors?: ProviderConnector[];
    /** Skills offered with `/`; their `instructions` are added when used. */
    skills?: Skill[];
    /**
     * Maximum tool-call rounds per answer. Default 6.
     *
     * @deprecated Use the AIAssistView `maxToolRounds` property, which overrides this option when set.
     */
    maxToolRounds?: number;
    /**
     * Lets the model ask the user a clarifying question (built-in `ask_user` function) when a request is ambiguous;
     * the answer comes back as the function result.
     *
     * @deprecated Use the AIAssistView `askUser` property, which overrides this option when set.
     */
    askUser?: boolean;
    /**
     * Lets the model keep a plan (todo list) for multi-step work (built-in `update_plan` function). Plan and Agent mode
     * offer this function even when this is unset. Ask mode does not. The plan card is shown above the footer.
     *
     * @deprecated Use the AIAssistView `planning` property, which overrides this option when set.
     */
    planning?: boolean | { approval?: boolean };
    /**
     * Lets the model show cards, forms and buttons (built-in `show_ui` function). A form waits for the user; its values are
     * the function result.
     *
     * @deprecated Use the AIAssistView `generativeUi` property, which overrides this option when set.
     */
    generativeUi?: boolean;
    /**
     * Agents the model can delegate tasks to (built-in `delegate_to_agent` function). Each runs as its own model
     * conversation, rendered as an agent card; several can run at the same time.
     *
     * @deprecated Use the AIAssistView `subAgents` property, which overrides this option when set.
     */
    subAgents?: ProviderAgent[];
    /**
     * Messages the user sends while a response runs go into it at the next model turn (default true).
     *
     * @deprecated Use the AIAssistView `steering` property, which overrides this option when set.
     */
    steering?: boolean;
    /**
     * Provider tools that a composer tool turns on, by composer tool id, for example `{ web: ['web_search'] }`. A tool named
     * here (or in a composer tool's `tools`) is offered to the model only while that composer tool is on. Names are page tool
     * names, or `web_search` / `image_generation` for the OpenAI built-in tools.
     */
    composerToolMap?: { [composerToolId: string]: string[] };
}

/** Names of the built-in functions (`askUser`, `planning`, `generativeUi`, `subAgents`). */
/** Text-only model turns a response may add after its last tool round for steering messages. */
export const MAX_STEER_TURNS: number = 3;

const ASK_USER: string = 'ask_user';
const UPDATE_PLAN: string = 'update_plan';
const SHOW_UI: string = 'show_ui';
const DELEGATE: string = 'delegate_to_agent';

/** Per-response state of the built-in functions and steering. */
interface ProviderSink extends RunSink {
    planId?: string;
    planItems?: { id: string; text: string; status: PlanItemStatus }[];
    /** The user approved the plan (`planning.approval`). */
    planApproved?: boolean;
    steered?: string[];
}

/** An attachment kept in memory until it is sent. */
export interface StoredFile {
    name: string;
    type: string;
    dataUrl: string;
    /** Text content of text files. */
    text?: string;
}

/** A function call requested by the model. */
export interface FunctionCall {
    callId: string;
    name: string;
    args: { [key: string]: unknown };
}

/** Instruction sent with the stopped answer when the user continues it (mode `continue`). */
export const CONTINUE_PROMPT: string = 'Continue your previous answer exactly where it stopped. Do not repeat anything you already ' +
    'wrote and do not add an introduction; if it stopped mid-word or mid-sentence, finish it.';

export const FORMAT_GUIDE: string = 'Format answers in Markdown. Use tables for tabular data, fenced code blocks with a language for code, ' +
    '```mermaid fenced blocks for diagrams and $…$ / $$…$$ for math. ' +
    'Mermaid diagrams: use only flowchart, sequenceDiagram, classDiagram, stateDiagram-v2, erDiagram, gantt, pie, journey, ' +
    'mindmap, timeline, gitGraph, quadrantChart, xychart-beta, sankey-beta or block-beta; put every node, edge and subgraph label ' +
    'that has spaces or punctuation in double quotes (A["Plan (2 weeks)"], -->|"yes (default)"|); use <br/> for line breaks; ' +
    'never name a node end; no ; in sequence messages.';

export interface EffectTarget {
    id?: string;
    name?: string;
    description?: string;
    effect?: ToolEffect;
}

/**
 * Classifies a tool as `read`, `write`, or `destructive`.
 *
 * @param {EffectTarget} tool - Provider or connector tool.
 * @param {ConnectorTool} connectorTool - Matching connector tool if any.
 * @returns {ToolEffect} Effect classification.
 */
export function classifyToolEffect(
    tool: EffectTarget,
    connectorTool?: ConnectorTool
): ToolEffect {
    if ((tool && tool.effect === 'destructive') || (connectorTool && connectorTool.effect === 'destructive')) {
        return 'destructive';
    }
    if (tool && (tool.effect === 'write' || tool.effect === 'read')) {
        return tool.effect;
    }
    const name: string = String((tool && (tool.name || tool.id)) || (connectorTool && connectorTool.id) || '');
    if (/^(delete|remove|drop|destroy|purge|erase|wipe|truncate|kill|terminate|reset|clear|uninstall|revoke)([_-]|$)/i.test(name) ||
        /([_-])(delete|remove|drop|destroy|purge|erase|wipe|truncate)([_-]|$)/i.test(name)) {
        return 'destructive';
    }
    if (/^(create|update|write|edit|set|put|post|patch|insert|add|modify|save|send|upload|publish|commit|push|run|exec|execute|apply|rename|move|copy)([_-]|$)/i.test(name)) {
        return 'write';
    }
    if (connectorTool && connectorTool.effect && connectorTool.effect !== 'read') {
        return connectorTool.effect;
    }
    return 'read';
}

/** Returns the text of a `provider.*` string key (localized, or English). */
export type ProviderText = (key: string, args?: { [key: string]: string | number }) => string;

/**
 * Text of a `provider.*` key: the localized text when the localizer has one, English otherwise.
 *
 * @param {Localizer} localizer - Localizer of the view, or null.
 * @param {string} key - `provider.*` string key.
 * @param {Object} args - Arguments.
 * @returns {string} Text.
 */
export function providerText(localizer: Localizer, key: string, args?: { [key: string]: string | number }): string {
    const text: string = localizer ? localizer(key, args) : '';
    return text && text !== key ? text : formatMessage(AGENT_DEFAULT_STRINGS[key as string] || key, args);
}

/**
 * Connectors that group page tools: one per connector group with its tools, and a "Tools" connector for tools without a
 * connector. Used by the providers and by AIAssistView when it lists the connectors of its own `tools`.
 *
 * @param {ProviderTool[]} tools - Page tools.
 * @param {ProviderConnector[]} connectors - Connector groups.
 * @param {ProviderText} text - Returns the text of a `provider.*` key.
 * @returns {Connector[]} Connectors.
 */
export function buildToolConnectors(tools: ProviderTool[], connectors: ProviderConnector[],
                                    text: ProviderText): Connector[] {
    const list: Connector[] = [];
    const groups: ProviderConnector[] = (connectors || []).slice();
    if ((tools || []).some((t: ProviderTool): boolean => !t.connector)) {
        groups.push({
            id: 'tools', name: text('provider.tools'), glyph: 'TL', description: text('provider.toolsDescription')
        });
    }
    for (const group of groups) {
        const items: ConnectorTool[] = (tools || [])
            .filter((t: ProviderTool): boolean => (t.connector || 'tools') === group.id)
            .map((t: ProviderTool): ConnectorTool => ({
                id: t.name, description: t.description, effect: t.effect || 'read', permission: t.permission || 'allow'
            }));
        list.push({
            id: group.id, name: group.name, glyph: group.glyph || group.name.slice(0, 2).toUpperCase(), color: group.color,
            description: group.description, status: 'connected', enabled: true,
            transport: text('provider.appFunction'), tools: items
        });
    }
    return list;
}

/** Keys of `RunSettings`: the AIAssistView properties that override the provider options of the same name. */
export const AGENT_RUN_SETTING_KEYS: string[] = [
    'instructions', 'tools', 'subAgents', 'askUser', 'planning', 'generativeUi', 'steering', 'maxToolRounds', 'temperature',
    'maxTokens', 'reasoning', 'topK', 'reasoningEffort', 'webSearch', 'imageGeneration', 'mcpServers', 'followUpSuggestions'
];

/**
 * Base class of the providers. Subclasses implement `run(request, sink)` with the wire format of their AI service.
 */
export abstract class ProviderBase extends CallbackTransport {
    protected options: BaseProviderOptions;
    /** Sink of the response whose tools are running. */
    private toolSink: RunSink = null;
    protected files: { [fileId: string]: StoredFile } = {};
    /** Localized text of the view (`setLocalizer`); English without it. */
    protected localizer: Localizer = null;
    /** Provider settings set on the view (`setSettings`), used where there is no request (connectors, agents). */
    protected viewSettingValues: RunSettings = null;

    constructor(options: BaseProviderOptions) {
        super(null);
        this.options = options;
        this.callback = (request: RunRequest, sink: RunSink): Promise<void> => {
            if (this.resolveSetting(request, 'steering') !== false) {
                // Messages sent during the response join it at the next model turn (`takeSteering`).
                const ps: ProviderSink = sink as ProviderSink;
                ps.steered = [];
                sink.onSteer((text: string): void => { ps.steered.push(text); });
            }
            // A prompt sent before the model list loaded waits for it, so the request names a model; when that request
            // failed (for example while the server was starting), the list is requested once more.
            const waiting: boolean = !request.model && !options.defaultModel && !!options.modelsUrl;
            const ready: Promise<unknown> = !waiting ? Promise.resolve() : (this.configLoad || Promise.resolve(null))
                .then((): void => undefined, (): void => undefined)
                .then((): Promise<unknown> => this.loadedDefault ? null :
                    this.getConfig().then((): void => undefined, (): void => undefined));
            return ready.then((): Promise<void> => this.run(request, sink));
        };
    }

    /** Model list request of `modelsUrl` (`getConfig`). */
    protected configLoad: Promise<Config> = null;
    /** Models and default model from `modelsUrl`. */
    protected loadedModels: ModelInfo[] = null;
    protected loadedDefault: string = '';

    /**
     * Messages the user sent to the running response since the last call (steering).
     *
     * @param {RunSink} sink - Sink of the response.
     * @returns {string[]} Messages, oldest first.
     */
    protected takeSteering(sink: RunSink): string[] {
        const ps: ProviderSink = sink as ProviderSink;
        const list: string[] = ps.steered || [];
        ps.steered = [];
        return list;
    }

    /**
     * Completes the plan when the response finishes normally: models often write the final answer without a last
     * `update_plan` call, which would leave steps pending forever. A plan with a failed step is left as the model reported it.
     *
     * @param {RunSink} sink - Sink of the response.
     * @returns {void}
     */
    protected finishPlan(sink: RunSink): void {
        const ps: ProviderSink = sink as ProviderSink;
        if (!ps.planId || !ps.planItems || sink.cancelled || ps.planItems.some((it: { status: string }): boolean => it.status === 'failed')) {
            return;
        }
        for (const it of ps.planItems) {
            if (it.status === 'in_progress' || it.status === 'pending') {
                it.status = 'complete';
                sink.planItem(ps.planId, it.id, 'complete');
            }
        }
    }

    /** Answers one prompt. */
    protected abstract run(request: RunRequest, sink: RunSink): Promise<void>;

    /**
     * Uses the view's localized text for what the provider shows (connector names, tool results). AIAssistView calls it.
     *
     * @param {Localizer} t - Returns the text of a `provider.*` key.
     * @returns {void}
     */
    public setLocalizer(t: Localizer): void {
        this.localizer = t;
    }

    /**
     * Uses the provider settings set on the view for what the provider lists before a request (connectors, agents).
     * AIAssistView calls it; requests carry the same values in `settings`.
     *
     * @param {RunSettings} settings - Set values of the view, or null.
     * @returns {void}
     */
    public setSettings(settings: RunSettings): void {
        this.viewSettingValues = settings || null;
    }

    /**
     * Built-in capabilities (`webSearch`, `imageGeneration`, `mcpServers`) of the provider: none by default.
     *
     * @returns {string[]} Capabilities.
     */
    public supportedCapabilities(): string[] {
        return [];
    }

    /**
     * Value of a setting: the request's view setting, else the view setting given to `setSettings`, else the option of the
     * same name.
     *
     * @param {RunRequest} req - Request, or null.
     * @param {string} key - Setting name.
     * @returns {*} Value.
     */
    protected resolveSetting<K extends keyof RunSettings>(req: RunRequest, key: K): RunSettings[K] {
        const state: RunSettings = req ? req.settings : null;
        if (state && state[key as K] !== undefined) {
            return state[key as K];
        }
        const value: RunSettings = this.viewSettingValues;
        if (value && value[key as K] !== undefined) {
            return value[key as K];
        }
        return (this.options as unknown as RunSettings)[key as K];
    }

    /**
     * Text shown in the view: localized through `setLocalizer`, English otherwise.
     *
     * @param {string} key - `provider.*` string key.
     * @param {Object} args - Arguments.
     * @returns {string} Text.
     */
    protected text(key: string, args?: { [key: string]: string | number }): string {
        return providerText(this.localizer, key, args);
    }

    /**
     * True when the provider's server route can be reached (any HTTP response to a `HEAD` request). Used by the view to
     * detect when the connection is back after it was lost.
     *
     * @returns {Promise<boolean>} Reachable.
     */
    public checkConnection(): Promise<boolean> {
        const url: string = this.options.modelsUrl || this.options.url;
        if (!url || typeof fetch === 'undefined') {
            return Promise.resolve(true);
        }
        return fetch(url, { method: 'HEAD', cache: 'no-store' }).then((): boolean => true, (): boolean => false);
    }

    /**
     * Turns added to the conversation when the user continues a stopped answer: the answer so far and an instruction to go
     * on without repeating it. Empty for other modes.
     *
     * @param {RunRequest} req - Request.
     * @returns {HistoryEntry[]} Turns to append to the history.
     */
    protected continueTurns(req: RunRequest): HistoryEntry[] {
        return req.mode === 'continue' && req.partialResponse ?
            [{ role: 'assistant', content: req.partialResponse }, { role: 'user', content: CONTINUE_PROMPT }] : [];
    }

    /**
     * Composer tools of the request: the provider tools they gate (offered only while their composer tool is on), the ones
     * turned on, and the instructions of the active composer tools.
     *
     * @param {RunRequest} req - Request.
     * @returns {Object} `gated`, `enabled` and `instructions`.
     */
    protected composerState(req: RunRequest): { gated: string[]; enabled: string[]; instructions: string[] } {
        const map: { [id: string]: string[] } = this.options.composerToolMap || {};
        const defs: ComposerTool[] = req.composerTools || [];
        const active: string[] = req.tools || (req.userMessage && req.userMessage.tools) || [];
        const toolsOf: (id: string) => string[] = (id: string): string[] => {
            const def: ComposerTool = defs.filter((d: ComposerTool): boolean => d.id === id)[0];
            return ((def && def.tools) || []).concat(map[id as string] || []);
        };
        const ids: string[] = defs.map((d: ComposerTool): string => d.id).concat(Object.keys(map));
        const gated: string[] = [];
        for (const id of ids) {
            for (const t of toolsOf(id)) {
                if (gated.indexOf(t) < 0) {
                    gated.push(t);
                }
            }
        }
        const enabled: string[] = [];
        const instructions: string[] = [];
        for (const id of active) {
            for (const t of toolsOf(id)) {
                if (enabled.indexOf(t) < 0) {
                    enabled.push(t);
                }
            }
            const def: ComposerTool = defs.filter((d: ComposerTool): boolean => d.id === id)[0];
            if (def && def.instructions) {
                instructions.push(def.instructions);
            } else if (def) {
                instructions.push('The user turned on "' + def.name + '" for this message' + (def.description ? ' (' + def.description + ')' : '') +
                    '; use it for this request.');
            }
        }
        return { gated: gated, enabled: enabled, instructions: instructions };
    }

    /**
     * Tools the skills of the prompt allow (`Skill.tools`, by connector id), or null when no skill limits them.
     *
     * @param {RunRequest} req - Request.
     * @returns {Object} Allowed tool ids by connector id, or null.
     */
    protected skillTools(req: RunRequest): { [connectorId: string]: string[] } {
        let out: { [connectorId: string]: string[] } = null;
        for (const state of req.activeSkills || []) {
            if (!state.tools || !Object.keys(state.tools).length) {
                continue;
            }
            out = out || {};
            for (const child of Object.keys(state.tools)) {
                out[child as string] = (out[child as string] || []).concat(state.tools[child as string] || []);
            }
        }
        return out;
    }

    /**
     * True when a tool may be offered for this request: composer tools that gate it are on, and the prompt's skills allow it.
     *
     * @param {RunRequest} req - Request.
     * @param {string} connectorId - Connector of the tool.
     * @param {string} name - Tool name.
     * @param {string} gateName - Name used in `composerToolMap` / `ComposerTool.tools` (default: `name`).
     * @returns {boolean} Allowed.
     */
    protected toolAllowed(req: RunRequest, connectorId: string, name: string, gateName?: string): boolean {
        const child2: { gated: string[]; enabled: string[] } = this.composerState(req);
        const text: string = gateName || name;
        if (child2.gated.indexOf(text) > -1 && child2.enabled.indexOf(text) < 0) {
            return false;
        }
        const skills: { [connectorId: string]: string[] } = this.skillTools(req);
        return !skills || (skills[connectorId as string] || []).indexOf(name) > -1 || child2.enabled.indexOf(text) > -1;
    }

    /**
     * Models, connectors and skills for the view.
     *
     * @returns {Promise<Config>} Configuration.
     */
    public getConfig(): Promise<Config> {
        const options2: BaseProviderOptions = this.options;
        const base: Config = { connectors: this.connectorList(), skills: options2.skills || [] };
        const subAgents: ProviderAgent[] = this.resolveSetting(null, 'subAgents');
        if (subAgents && subAgents.length) {
            base.agents = subAgents.map((a: ProviderAgent): Info =>
                ({ id: a.id, name: a.name, description: a.description, color: a.color, glyph: a.glyph }));
        }
        if (options2.models && options2.models.length) {
            base.models = options2.models;
        } else if (options2.modelIds && options2.modelIds.length) {
            base.models = options2.modelIds.map((id: string): ModelInfo => ({ id: id, name: id }));
        }
        if (options2.defaultModel) {
            base.defaultModel = options2.defaultModel;
        }
        if (!options2.modelsUrl) {
            return Promise.resolve(base);
        }
        const sampleModels: ModelInfo[] = base.models ? base.models.slice() : null;
        this.configLoad = this.request(options2.modelsUrl, null)
            .then((r: Response): Promise<{ models: ModelInfo[]; defaultModel: string }> => r.json())
            .then((m: { models: ModelInfo[]; defaultModel: string }): Config => {
                const remote: ModelInfo[] = m.models && m.models.length ? m.models : [];
                if (sampleModels) {
                    // The sample names the models to offer; the server list only fills in details for those ids.
                    base.models = this.modelsForSample(sampleModels, remote);
                } else if (remote.length) {
                    base.models = remote;
                }
                this.loadedModels = base.models || null;
                const listed: boolean = !sampleModels || sampleModels.some((x: ModelInfo): boolean => x.id === m.defaultModel);
                if (!base.defaultModel && m.defaultModel && listed) {
                    base.defaultModel = m.defaultModel;
                }
                this.loadedDefault = base.defaultModel || (base.models && base.models[0] ? base.models[0].id : '');
                return base;
            });
        return this.configLoad;
    }

    /**
     * Models the sample asked for, with details from the server list when that id was returned.
     *
     * @param {ModelInfo[]} sample - Models or ids set on the provider.
     * @param {ModelInfo[]} remote - Models returned by `modelsUrl`.
     * @returns {ModelInfo[]} Picker list, in the sample's order.
     */
    private modelsForSample(sample: ModelInfo[], remote: ModelInfo[]): ModelInfo[] {
        return sample.map((wanted: ModelInfo): ModelInfo => {
            const found: ModelInfo = remote.filter((m: ModelInfo): boolean => m.id === wanted.id || m.apiId === wanted.id)[0];
            if (!found) {
                return wanted;
            }
            const named: { name?: string } = wanted.name && wanted.name !== wanted.id ? { name: wanted.name } : {};
            const priced: { pricing?: ModelInfo['pricing'] } = wanted.pricing ? { pricing: wanted.pricing } : {};
            const reasoning: { reasoning?: boolean } = wanted.reasoning !== undefined ? { reasoning: wanted.reasoning } : {};
            return Object.assign({}, found, named, priced, reasoning);
        });
    }

    /**
     * Keeps an attached file in memory so it can be sent with the prompt.
     *
     * @param {File} file - Attached file.
     * @returns {Promise<Object>} File id and, for images, the thumbnail URL.
     */
    public upload(file: File): Promise<{ fileId: string; thumbnailUrl?: string }> {
        const fileId: string = 'file_' + uid();
        const textual: boolean = /^text\/|json|xml|csv|markdown|javascript|typescript/.test(file.type) ||
            /\.(txt|md|csv|json|xml|html|css|js|ts|py|java|cs|sql|yaml|yml|log)$/i.test(file.name);
        return Promise.all([readFile(file, 'url'), textual ? readFile(file, 'text') : Promise.resolve(null)])
            .then((r: string[]): { fileId: string; thumbnailUrl?: string } => {
                this.files[fileId as string] = { name: file.name, type: file.type || 'application/octet-stream', dataUrl: r[0], text: r[1] };
                return { fileId: fileId, thumbnailUrl: /^image\//.test(file.type) ? r[0] : undefined };
            });
    }

    /**
     * Forgets a removed attachment.
     *
     * @param {string} fileId - Id returned by `upload`.
     * @returns {void}
     */
    public removeUpload(fileId: string): void {
        delete this.files[fileId as string];
    }

    // ------------------------------------------------------------- shared helpers

    /**
     * Connectors shown in the view; subclasses add built-in ones first.
     *
     * @param {Connector[]} builtIn - Built-in connectors listed first.
     * @returns {Connector[]} Connectors.
     */
    protected connectorList(builtIn?: Connector[]): Connector[] {
        // No request here: tools set on the view (`setSettings`) replace the option.
        const text: ProviderText = (key: string, args?: { [key: string]: string | number }): string => this.text(key, args);
        return (builtIn || []).concat(buildToolConnectors(this.resolveSetting(null, 'tools'), this.options.connectors, text));
    }

    /**
     * Tools the model may call in this request (enabled connector, not blocked).
     *
     * @param {RunRequest} req - Request with the connector state.
     * @returns {ProviderTool[]} Tools.
     */
    protected availableTools(req: RunRequest): ProviderTool[] {
        // Ask answers directly: no page tools, web search, or agents.
        if (req.interactionMode === 'ask') {
            return [];
        }
        const connectors: Connector[] = req.connectors || [];
        const page: ProviderTool[] = (this.resolveSetting(req, 'tools') || []).filter((t: ProviderTool): boolean => {
            const connector2: Connector = connectors.filter((x: Connector): boolean => x.id === (t.connector || 'tools'))[0];
            // Enabled, not blocked, turned on by its composer tool when one gates it, and allowed by the prompt's skills.
            return (!connector2 || connector2.enabled !== false) && this.permissionOf(t, connectors) !== 'block' &&
                (!!req.agent || this.toolAllowed(req, t.connector || 'tools', t.name));
        });
        if (req.agent) {
            // A sub-agent gets only its own tools (no built-ins: it cannot delegate or ask the user).
            return page.filter((t: ProviderTool): boolean => (req.agent.tools || []).indexOf(t.name) > -1);
        }
        if (req.customAgent && req.selectedAgentId) {
            const allow: string[] = req.customAgent.tools || [];
            return page.filter((t: ProviderTool): boolean => allow.indexOf(t.name) > -1).concat(this.builtInTools(req));
        }
        return page.concat(this.builtInTools(req));
    }

    /**
     * Built-in functions enabled by `askUser`, `planning`, `generativeUi` and `subAgents`. They render as a question, a plan,
     * an interface or agent cards, not as tool cards.
     *
     * @param {RunRequest} req - Request whose interaction mode decides which functions are offered.
     * @returns {ProviderTool[]} Function definitions.
     */
    protected builtInTools(req?: RunRequest): ProviderTool[] {
        const subAgents: ProviderAgent[] = this.resolveSetting(req, 'subAgents');
        const mode: string = req && req.interactionMode ? req.interactionMode : 'agent';
        // Plan and Agent always offer the plan function. Ask offers nothing.
        const planning: boolean = mode === 'plan' || mode === 'agent';
        const agentsAllowed: boolean = mode === 'agent';
        const list: ProviderTool[] = [];
        if (mode === 'ask') {
            return list;
        }
        if (planning) {
            list.push({
                name: UPDATE_PLAN, permission: 'allow', execute: (): null => null,
                description: 'Keep a short plan (todo list) of YOUR OWN work steps for tasks with three or more steps. Call it first with ' +
                    'every step (the first one in_progress), then again each time a step finishes and the next starts; send the whole list ' +
                    'every time. Exactly one step is in_progress at a time. Before writing your final answer, call it once more with every ' +
                    'finished step marked complete.',
                parameters: { type: 'object', properties: {
                    title: { type: 'string' },
                    steps: { type: 'array', items: { type: 'object', properties: {
                        text: { type: 'string' },
                        status: { type: 'string', enum: ['pending', 'in_progress', 'complete', 'failed', 'skipped'] }
                    }, required: ['text', 'status'] } }
                }, required: ['steps'] }
            });
        }
        if (this.resolveSetting(req, 'askUser') && mode !== 'plan') {
            list.push({
                name: ASK_USER, permission: 'allow', execute: (): null => null,
                description: 'Ask the user a clarifying question when the request is ambiguous or a choice is theirs to make. ' +
                    'Prefer 2-5 short options. Do not add an "Other" option: the user can always type their own answer. ' +
                    'The answer is returned as the result. Do not ask when you can decide yourself.',
                parameters: { type: 'object', properties: {
                    question: { type: 'string', description: 'The question.' },
                    header: { type: 'string', description: 'Short label, at most 3 words.' },
                    options: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, description: { type: 'string' } },
                        required: ['label'] } },
                    'multi_select': { type: 'boolean', description: 'More than one option may be chosen.' },
                    'allow_other': { type: 'boolean', description: 'The user may type another answer. Default true.' }
                }, required: ['question'] }
            });
        }
        if (this.resolveSetting(req, 'generativeUi')) {
            list.push({
                name: SHOW_UI, permission: 'allow', execute: (): null => null,
                description: 'Show the user a card, a form or buttons instead of plain text when it helps: a form to collect several ' +
                    'details, a card to present a result with actions, or buttons for a quick choice. A form waits for the user; the ' +
                    'result has the chosen action and the field values. Do not repeat the card content as text.',
                parameters: { type: 'object', properties: {
                    type: { type: 'string', enum: ['card', 'form', 'buttons'] },
                    title: { type: 'string' },
                    subtitle: { type: 'string' },
                    body: { type: 'string', description: 'Markdown.' },
                    'image_url': { type: 'string', description: 'https image URL.' },
                    facts: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'string' } },
                        required: ['label', 'value'] } },
                    fields: { type: 'array', items: { type: 'object', properties: {
                        id: { type: 'string' }, label: { type: 'string' }, placeholder: { type: 'string' }, required: { type: 'boolean' },
                        type: { type: 'string', enum: ['text', 'textarea', 'number', 'email', 'date', 'select', 'radio', 'checkbox', 'toggle'] },
                        options: { type: 'array', items: { type: 'string' } }
                    }, required: ['id', 'label', 'type'] } },
                    actions: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, label: { type: 'string' },
                        url: { type: 'string', description: 'Opens this https link instead of answering.' } }, required: ['id', 'label'] } },
                    'wait_for_answer': { type: 'boolean', description: 'Wait for the user before continuing. Default: true for forms.' }
                }, required: ['type'] }
            });
        }
        if (agentsAllowed && subAgents && subAgents.length) {
            list.push({
                name: DELEGATE, permission: 'allow', execute: (): null => null,
                description: 'Give a self-contained task to one of these agents; it works on it and returns its result to you. Call it ' +
                    'several times in one turn to run agents in parallel, then combine their results in your answer.\n' +
                    subAgents.map((a: ProviderAgent): string => '- ' + a.id + ': ' + a.description).join('\n'),
                parameters: { type: 'object', properties: {
                    agent: { type: 'string', enum: subAgents.map((a: ProviderAgent): string => a.id) },
                    task: { type: 'string', description: 'Everything the agent needs to know; it does not see the conversation.' }
                }, required: ['agent', 'task'] }
            });
        }
        return list;
    }

    /**
     * True for the built-in functions, which render as a question, a plan, an interface or agent cards instead of a tool card.
     *
     * @param {string} name - Function name.
     * @param {RunRequest} req - Request whose view settings apply (optional).
     * @returns {boolean} Built-in.
     */
    protected isBuiltIn(name: string, req?: RunRequest): boolean {
        const subAgents: ProviderAgent[] = this.resolveSetting(req, 'subAgents');
        return (name === ASK_USER && !!this.resolveSetting(req, 'askUser')) || name === UPDATE_PLAN ||
            (name === SHOW_UI && !!this.resolveSetting(req, 'generativeUi')) || (name === DELEGATE && !!(subAgents && subAgents.length));
    }

    /**
     * True when this request may call the built-in plan function. Ask never may.
     *
     * @param {RunRequest} req - Request.
     * @param {string} name - Function name.
     * @returns {boolean} Allowed.
     */
    private builtInAllowed(req: RunRequest, name: string): boolean {
        const mode: string = req.interactionMode || 'agent';
        if (mode === 'ask') {
            return false;
        }
        if (name === UPDATE_PLAN) {
            return mode === 'plan' || mode === 'agent';
        }
        // Plan may use planning and other tools, but must not start a sub-agent.
        if (mode === 'plan' && name === DELEGATE) {
            return false;
        }
        return this.isBuiltIn(name, req);
    }

    /**
     * Runs a built-in function. Invalid arguments from the model come back to it as an error instead of failing the response.
     *
     * @param {FunctionCall} call - Call.
     * @param {RunRequest} req - Request.
     * @param {RunSink} sink - Sink.
     * @returns {Promise<*>} Value for the model.
     */
    private async runBuiltIn(call: FunctionCall, req: RunRequest, sink: RunSink): Promise<unknown> {
        const item: { [key: string]: unknown } = call.args || {};
        try {
            switch (call.name) {
            case ASK_USER: return await this.askUser(item, sink);
            case UPDATE_PLAN: return await this.updatePlan(item, sink, req);
            case SHOW_UI: return await this.showUi(item, sink);
            default: return await this.delegate(item, req, sink);
            }
        } catch (e) {
            return { error: 'Invalid ' + call.name + ' call: ' + (e && e.message ? e.message : String(e)) };
        }
    }

    private async askUser(a: { [key: string]: unknown }, sink: RunSink): Promise<unknown> {
        const options: { label: string; description?: string }[] = asArray(a.options)
            .map((o: unknown): { label: string; description?: string } => typeof o === 'string' ? { label: o } : o as { label: string; description?: string })
            .filter((o: { label: string }): boolean => !!o && !!o.label);
        if (!a.question) {
            throw new Error('question is required');
        }
        const answer: QuestionAnswer = await sink.askQuestion({
            prompt: String(a.question), header: a.header ? String(a.header) : undefined, multiSelect: !!a.multi_select,
            allowText: a.allow_other !== false || !options.length,
            options: options.map((o: { label: string; description?: string },
                                  i: number): { id: string; label: string; description?: string } =>
                ({ id: String(i + 1), label: String(o.label), description: o.description ? String(o.description) : undefined }))
        });
        if (!answer) {
            return { skipped: true, note: 'The user skipped the question. Continue with your best judgment.' };
        }
        return {
            selected: options.filter((o: { label: string }, i: number): boolean => answer.selected.indexOf(String(i + 1)) > -1)
                .map((o: { label: string }): string => o.label),
            text: answer.text || undefined
        };
    }

    private async updatePlan(a: { [key: string]: unknown }, sink: RunSink, req?: RunRequest): Promise<unknown> {
        const steps: { text: string; status?: string }[] = asArray(a.steps)
            .map((s: unknown): { text: string; status?: string } => typeof s === 'string' ? { text: s } : s as { text: string; status?: string })
            .filter((s: { text: string }): boolean => !!s && !!s.text);
        if (!steps.length) {
            throw new Error('steps must list at least one step');
        }
        const known: string[] = ['pending', 'in_progress', 'complete', 'failed', 'skipped'];
        const ps: ProviderSink = sink as ProviderSink;
        ps.planItems = steps.map((s: { text: string; status?: string },
                                  i: number): { id: string; text: string; status: PlanItemStatus } =>
            ({ id: String(i + 1), text: String(s.text), status: (known.indexOf(String(s.status)) > -1 ? s.status : 'pending') as PlanItemStatus }));
        const part: BaseProviderOptions['planning'] = this.resolveSetting(req, 'planning');
        if (typeof part === 'object' && part.approval && !ps.planApproved) {
            // The first plan waits for Approve, Edit or Reject.
            ps.planId = 'plan_' + uid();
            const proposal: { id: string; text: string; status: PlanItemStatus }[] = ps.planItems.map(
                (it: { id: string; text: string }): { id: string; text: string; status: PlanItemStatus } => ({ id: it.id, text: it.text, status: 'pending' }));
            const d: PlanDecision = await sink.proposePlan({
                planId: ps.planId, title: a.title ? String(a.title) : undefined, items: proposal
            });
            if (!d.approved) {
                ps.planId = null;
                return { approved: false, feedback: d.feedback || undefined, note: 'Do not start. Ask what to change, or propose a new plan with update_plan.' };
            }
            ps.planApproved = true;
            ps.planItems = (d.items || proposal).map((it: { id: string; text: string },
                                                      i: number): { id: string; text: string; status: PlanItemStatus } =>
                ({ id: it.id, text: it.text, status: i === 0 ? 'in_progress' : 'pending' }));
            // Work starts with the first step.
            if (ps.planItems.length) {
                sink.planItem(ps.planId, ps.planItems[0].id, 'in_progress');
            }
            return {
                approved: true, steps: ps.planItems.map((it: { text: string }): string => it.text), feedback: d.feedback || undefined,
                note: 'Follow these steps (the user may have edited them) and report progress with update_plan, keeping this order.'
            };
        }
        ps.planId = sink.updatePlan({ planId: ps.planId, title: a.title ? String(a.title) : undefined, items: ps.planItems.slice() });
        return { ok: true };
    }

    private async showUi(a: { [key: string]: unknown }, sink: RunSink): Promise<unknown> {
        const type: string = ['card', 'form', 'buttons'].indexOf(String(a.type)) > -1 ? String(a.type) : 'card';
        const fields: UiField[] = asArray(a.fields).filter((f: unknown): boolean => !!f && !!(f as UiField).id)
            .map((f: unknown): UiField => {
                const x: { [k: string]: unknown } = f as { [k: string]: unknown };
                return {
                    id: String(x.id), label: String(x.label || x.id), type: (x.type || 'text') as UiField['type'], required: !!x.required,
                    placeholder: x.placeholder ? String(x.placeholder) : undefined,
                    options: asArray(x.options).map((v: unknown): { value: string; label: string } =>
                        ({ value: String(v), label: String(v) }))
                };
            });
        const spec: UiSpec = {
            type: type, title: a.title ? String(a.title) : undefined, subtitle: a.subtitle ? String(a.subtitle) : undefined,
            body: a.body ? String(a.body) : undefined, image: a.image_url ? { src: String(a.image_url) } : undefined,
            facts: asArray(a.facts).map((f: unknown): { label: string; value: string } =>
                ({ label: String((f as { label?: unknown }).label || ''), value: String((f as { value?: unknown }).value || '') })),
            fields: fields,
            actions: asArray(a.actions).filter((x: unknown): boolean => !!x && !!(x as { id?: unknown }).id)
                .map((x: unknown): { id: string; label: string; url?: string } => ({ id: String((x as { id: unknown }).id),
                    label: String((x as { label?: unknown }).label || (x as { id: unknown }).id),
                    url: (x as { url?: string }).url || undefined }))
        };
        const wait: boolean = a.wait_for_answer !== undefined ? !!a.wait_for_answer : type === 'form';
        const choice: UiSubmission = await sink.ui(spec, wait);
        if (!wait) {
            return { shown: true, note: 'If the user chooses an action later, it arrives as their next message.' };
        }
        return choice ? { action: choice.actionId, values: choice.values } : { skipped: true };
    }

    /**
     * Runs a sub-agent: its own model conversation (instructions and tools of the agent) rendered in an agent card.
     *
     * @param {Object} a - `agent` id and `task`.
     * @param {RunRequest} req - Request of the response.
     * @param {RunSink} sink - Sink of the response.
     * @returns {Promise<*>} The agent's result for the coordinating model.
     */
    private async delegate(a: { [key: string]: unknown }, req: RunRequest, sink: RunSink): Promise<unknown> {
        const agent: ProviderAgent = (this.resolveSetting(req, 'subAgents') || []).filter((x: ProviderAgent): boolean => x.id === a.agent)[0];
        if (!agent) {
            throw new Error('unknown agent ' + String(a.agent));
        }
        const task: string = String(a.task || '').trim();
        if (!task) {
            throw new Error('task is required');
        }
        const card: SubAgentSink = sink.startAgent({ agentId: agent.id, task: task.length > 140 ? task.slice(0, 137) + '…' : task });
        const run: SubAgentRunSink = new SubAgentRunSink(sink, card.agentRunId);
        const sub: RunRequest = Object.assign({}, req, {
            history: [{ role: 'user', content: task }], userMessage: undefined, mode: 'send',
            agent: { id: agent.id, name: agent.name, instructions: agent.instructions, tools: agent.tools || [] }
        }) as RunRequest;
        try {
            await this.run(sub, run);
        } catch (e) {
            run.failed = true;
            run.failure = run.failure || (e && e.message ? e.message : '');
        }
        if (sink.cancelled) {
            return null;
        }
        const text: string = run.output.trim();
        if (run.failed) {
            const failure: string = run.failure || this.text('provider.agentFailed');
            card.end('error', failure);
            return { agent: agent.name, error: failure, partial: text || undefined };
        }
        const first: string = text.replace(/[#*`>|]/g, '').split(/\n+/).filter((l: string): boolean => !!l.trim())[0] || '';
        card.end('complete', first.length > 160 ? first.slice(0, 157) + '…' : first);
        return { agent: agent.name, result: text };
    }

    protected permissionOf(tool: ProviderTool, connectors: Connector[]): string {
        const connector2: Connector = connectors.filter((x: Connector): boolean => x.id === (tool.connector || 'tools'))[0];
        const t: ConnectorTool = connector2 ? connector2.tools.filter((x: ConnectorTool): boolean => x.id === tool.name)[0] : null;
        return (t && t.permission) || tool.permission || 'allow';
    }

    protected effectOf(tool: ProviderTool, connectors: Connector[]): ToolEffect {
        const connector3: Connector = connectors.filter((x: Connector): boolean => x.id === (tool.connector || 'tools'))[0];
        const t: ConnectorTool = connector3 ? connector3.tools.filter((x: ConnectorTool): boolean => x.id === tool.name)[0] : null;
        return classifyToolEffect(tool, t);
    }

    protected needsPrompt(tool: ProviderTool, req: RunRequest, modeOverride?: 'auto' | 'manual' | 'bypass'): boolean {
        const perm: string = this.permissionOf(tool, req.connectors || []);
        if (perm === 'block') {
            return false;
        }
        const mode: string = modeOverride || req.permissionMode;
        if (!mode || mode === 'bypass') {
            return mode ? false : perm === 'ask';
        }
        const effect: ToolEffect = this.effectOf(tool, req.connectors || []);
        if (mode === 'auto') {
            return effect === 'destructive';
        }
        if (mode === 'manual') {
            return effect === 'write' || effect === 'destructive';
        }
        return false;
    }

    protected tool(name: string, req?: RunRequest): ProviderTool {
        return (this.resolveSetting(req, 'tools') || []).filter((t: ProviderTool): boolean => t.name === name)[0] || null;
    }

    /**
     * Runs the function calls of one model turn: every call that asks first waits for approval at the same time (the user can
     * decide them together), sub-agents run in parallel, and the other calls run in order.
     *
     * @param {FunctionCall[]} calls - Calls requested by the model.
     * @param {RunRequest} req - Request with the connector state.
     * @param {RunSink} sink - Sink for the tool cards and approvals.
     * @returns {Promise<Array>} Values for the model, in call order.
     */
    protected async runTools(calls: FunctionCall[], req: RunRequest, sink: RunSink): Promise<unknown[]> {
        const decisionPromises: Promise<ApprovalResult>[] = calls.map((c: FunctionCall): Promise<ApprovalResult> => {
            const tool: ProviderTool = this.builtInAllowed(req, c.name) ? null : this.tool(c.name, req);
            return tool && this.needsPrompt(tool, req) ? sink.requestApprovalDetails(c.callId) : Promise.resolve(null);
        });
        const out: unknown[] = calls.map((): unknown => null);
        const parallel: Promise<void>[] = [];
        for (let index: number = 0; index < calls.length && !sink.cancelled; index++) {
            const child: FunctionCall = calls[index as number];
            if (child.name === DELEGATE && this.builtInAllowed(req, child.name)) {
                parallel.push(this.runTool(child, req, sink, null).then((v: unknown): void => { out[index as number] = v; }));
            } else {
                const decided: ApprovalResult = decisionPromises[index as number] ? await decisionPromises[index as number] : null;
                out[index as number] = await this.runTool(child, req, sink, decided);
            }
        }
        await Promise.all(parallel);
        return out;
    }

    /**
     * Context passed to a page tool (`ProviderTool.execute`).
     *
     * @param {FunctionCall} call - Call.
     * @param {RunSink} sink - Sink.
     * @returns {ToolContext} Context.
     */
    protected toolContext(call: FunctionCall, sink: RunSink): ToolContext {
        const controller: AbortController = this.abortOnCancel(sink);
        return {
            toolCallId: call.callId,
            signal: controller ? controller.signal : null,
            cancelled: (): boolean => sink.cancelled,
            proposeChange: (d: Partial<DiffPart>): Promise<boolean> => sink.proposeDiff(d),
            showChange: (d: Partial<DiffPart>): void => {
                sink.diff(Object.assign({}, d, { actionable: false }));
            },
            checkpoint: (label?: string, id?: string): string => sink.checkpoint(label, id),
            askQuestion: (q: QuestionRequest): Promise<QuestionAnswer | null> => sink.askQuestion(q),
            showUi: (spec: UiSpec, blocking?: boolean): Promise<UiSubmission | null> => sink.ui(spec, blocking)
        };
    }

    /**
     * Runs a function call: asks for approval when needed (with the arguments the user edited), shows the result in the tool
     * card, returns the value for the model.
     *
     * @param {FunctionCall} call - Call requested by the model.
     * @param {RunRequest} req - Request with the connector state.
     * @param {RunSink} sink - Sink for the tool card and approvals.
     * @param {ApprovalResult} decided - Decision already made (`runTools`).
     * @returns {Promise<*>} Value for the model.
     */
    protected async runTool(call: FunctionCall, req: RunRequest, sink: RunSink,
                            decided?: ApprovalResult): Promise<unknown> {
        if (this.builtInAllowed(req, call.name)) {
            return this.runBuiltIn(call, req, sink);
        }
        const tool: ProviderTool = this.tool(call.name, req);
        if (!tool) {
            sink.toolResult({ toolCallId: call.callId, status: 'error', error: this.text('provider.unknownTool', { name: call.name }) });
            return { error: 'Unknown tool' };
        }
        const permission: string = this.permissionOf(tool, req.connectors || []);
        if (permission === 'block') {
            sink.toolResult({ toolCallId: call.callId, status: 'denied' });
            return { error: 'The user blocked this tool.' };
        }
        let args: { [key: string]: unknown } = call.args;
        if (this.needsPrompt(tool, req)) {
            const r: ApprovalResult = decided || await sink.requestApprovalDetails(call.callId);
            if (r.decision === 'deny') {
                sink.toolResult({ toolCallId: call.callId, status: 'denied' });
                return r.reason ? { error: 'The user denied this tool call.', instead: r.reason } : { error: 'The user denied this tool call.' };
            }
            if (r.args && typeof r.args === 'object') {
                args = r.args as { [key: string]: unknown };
            }
        }
        const started: number = Date.now();
        const previous: RunSink = this.toolSink;
        this.toolSink = sink;
        try {
            const value: unknown = await tool.execute(args, this.toolContext(call, sink));
            if (call.name === 'create_file' && value && typeof value === 'object' && (value as { ok?: boolean }).ok) {
                const created: CreatedFile | string = createTextFile(args);
                if (typeof created === 'string') {
                    throw new Error(created);
                }
                sink.file({ name: created.name, mimeType: created.mimeType, size: created.size, url: created.url });
            }
            if (call.name === 'create_file' || call.name === 'create_files') {
                return value;
            }
            sink.toolResult({ toolCallId: call.callId, status: 'complete', durationMs: Date.now() - started, result: displayResult(value) });
            return value;
        } catch (e) {
            const message: string = e && e.message ? e.message : String(e);
            if (call.name === 'create_file' && message.indexOf('FORMAT_RETRY') === 0) {
                return { error: message };
            }
            sink.toolResult({ toolCallId: call.callId, status: 'error', durationMs: Date.now() - started, error: message });
            return { error: message };
        } finally {
            this.toolSink = previous;
        }
    }

    /**
     * Attaches a validated text file to the response whose tool is running.
     * A tool result alone does not create a file card.
     *
     * @param {CreatedFile} file - Validated file.
     * @returns {void}
     */
    public attachCreatedFile(file: CreatedFile): void {
        if (!this.toolSink) {
            throw new Error('No active response to attach the file to.');
        }
        this.toolSink.file({ name: file.name, mimeType: file.mimeType, size: file.size, url: file.url });
    }

    /**
     * System instructions plus the instructions of a used skill and a hint for mentioned connectors.
     *
     * @param {RunRequest} req - Request.
     * @returns {string} Instructions.
     */
    protected instructionsFor(req: RunRequest): string {
        const parts: string[] = [];
        if (req.agent) {
            parts.push('You are ' + req.agent.name + ', one of several agents. Do the task you are given and report the result concisely; ' +
                'your answer goes back to the coordinating assistant, not directly to the user.');
            if (req.agent.instructions) {
                parts.push(req.agent.instructions);
            }
            parts.push(FORMAT_GUIDE);
            return parts.join('\n\n');
        }
        if (req.customAgent) {
            // Same instruction handling as a sub-agent, while the answer still goes to the user.
            parts.push('You are ' + req.customAgent.name + '.');
            if (req.customAgent.instructions) {
                parts.push(req.customAgent.instructions);
            }
        } else if (this.resolveSetting(req, 'instructions')) {
            parts.push(this.resolveSetting(req, 'instructions'));
        }
        if (!req.agent && (this.options.tools || []).some((t: ProviderTool): boolean => t.name === 'create_file' || t.name === 'create_files')) {
            parts.push('Call create_file only when the user explicitly asks for a downloadable Markdown, text, CSV, JSON, XML, HTML, or SVG file. ' +
                'Ordinary questions stay text-only. Do not create docx, xlsx, pptx, pdf, or bitmap images. ' +
                'When one prompt asks for several of md, txt, csv, json, and html, call create_files once with the same items for every requested format. ' +
                'Do not invent a different list per file and do not also call create_file for those formats. ' +
                'If a result starts with FORMAT_RETRY, call that tool once more for only that format and still create the other files. ' +
                'The reply must be one or two sentences. Never mention tool calls, retries, status, progress, MIME types, or internal steps.');
        }
        parts.push(FORMAT_GUIDE);
        const segments: Segment[] = (req.userMessage && req.userMessage.segments) || [];
        for (const state of segments) {
            if (state.type !== 'mention') {
                continue;
            }
            if (state.kind === 'skill') {
                const skill: Skill = (req.skills || []).filter((k: Skill): boolean => k.id === state.id)[0];
                if (skill && skill.instructions) {
                    parts.push('The user selected the skill "' + skill.name + '": ' + skill.instructions);
                }
            } else if (state.kind === 'connector') {
                parts.push('The user mentioned @' + state.label + '; use its tools for this request when they help.');
            }
        }
        // Composer tools the user turned on for this prompt (also when it is regenerated, retried or continued).
        for (const text of this.composerState(req).instructions) {
            parts.push(text);
        }
        return parts.join('\n\n');
    }

    protected modelInfo(id: string): ModelInfo {
        const list: ModelInfo[] = (this.options.models && this.options.models.length ? this.options.models : this.loadedModels) || [];
        // No model yet (a prompt sent before the model list loaded): the default of the options or of `modelsUrl`.
        const want: string = id || this.options.defaultModel || this.loadedDefault || '';
        return list.filter((m: ModelInfo): boolean => m.id === want)[0] || { id: want, name: want };
    }

    /**
     * POSTs JSON (or GETs without a body) to a server route; throws the server's error message on failure.
     *
     * @param {string} url - Server route.
     * @param {*} body - JSON body, or null for GET.
     * @param {AbortController} controller - Cancels the request.
     * @returns {Promise<Response>} Response.
     */
    protected async request(url: string, body: unknown, controller?: AbortController): Promise<Response> {
        const headers: { [key: string]: string } = Object.assign({}, this.options.headers || {});
        if (body) {
            headers['Content-Type'] = 'application/json';
        }
        if (this.options.getAuthToken) {
            headers.Authorization = 'Bearer ' + (await this.options.getAuthToken());
        }
        const init: RequestInit = { method: body ? 'POST' : 'GET', headers: headers };
        if (body) {
            init.body = JSON.stringify(body);
        }
        if (controller) {
            init.signal = controller.signal;
        }
        let result: Response = await this.fetchReachable(url, init);
        if (result.status === 429) {
            // Rate limited: wait as the server asks (Retry-After, 1–60 s) and try once more.
            const wait: number = retryAfterMs(result.headers.get('Retry-After'));
            await new Promise<void>((resolve: () => void): void => { setTimeout(resolve, wait); });
            if (controller && controller.signal.aborted) {
                throw new Error('aborted');
            }
            result = await this.fetchReachable(url, init);
        }
        if (!result.ok) {
            let message: string = result.status + ' ' + result.statusText;
            try {
                const j: { error?: { message?: string } | string; message?: string } = await result.json();
                message = typeof j.error === 'string' ? j.error : (j.error && j.error.message) || j.message || message;
            } catch (e) { /* keep the status text */ }
            const err: Error & { code?: string; status?: number } = new Error(message);
            err.status = result.status;
            if (result.status === 429) {
                err.code = 'rate_limited';
            } else if (result.status === 401) {
                err.code = 'unauthorized';
            }
            throw err;
        }
        return result;
    }

    /**
     * `fetch` where a network failure (no response) becomes a `connection_lost` error, so the view can show it and detect
     * when the connection is back.
     *
     * @param {string} url - URL.
     * @param {RequestInit} init - Request.
     * @returns {Promise<Response>} Response.
     */
    private fetchReachable(url: string, init: RequestInit): Promise<Response> {
        return fetch(url, init).then(null, (e: Error): Response => {
            if (e && e.name === 'AbortError') {
                throw e;
            }
            const err: Error & { code?: string } = new Error('');
            err.code = 'connection_lost';
            throw err;
        });
    }

    /**
     * Cancels `controller` when the user stops the response.
     *
     * @param {RunSink} sink - Sink whose cancel hooks the controller.
     * @returns {AbortController} Controller, or null when unsupported.
     */
    protected abortOnCancel(sink: RunSink): AbortController {
        const controller: AbortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
        sink.onCancel((): void => {
            if (controller) {
                controller.abort();
            }
        });
        return controller;
    }
}

/**
 * Objects render in the tool card (by `kind`: chart, list, text, code, images; otherwise as JSON); other values as text.
 *
 * @param {*} value - Tool result.
 * @returns {*} Value for the tool card.
 */
export function displayResult(value: unknown): unknown {
    if (value && typeof value === 'object') {
        return value;
    }
    return { kind: 'text', text: String(value) };
}

/**
 * JSON of a tool result for the model; values that cannot be serialized (cycles, BigInt) become an error object.
 *
 * @param {*} v - Tool result.
 * @returns {string} JSON text.
 */
export function toJson(v: unknown): string {
    try {
        return JSON.stringify(v === undefined ? null : v);
    } catch (e) {
        return JSON.stringify({ error: 'The tool result could not be serialized: ' + (e && e.message ? e.message : String(e)) });
    }
}

/**
 * The value as an array (model arguments that should be lists may be missing or of another type).
 *
 * @param {*} v - Value.
 * @returns {Array} The array, or an empty one.
 */
function asArray(v: unknown): unknown[] {
    return Array.isArray(v) ? v : [];
}

/**
 * Parses tool-call arguments; an empty or invalid JSON string gives `{}`.
 *
 * @param {string} json - JSON text.
 * @returns {Object} Arguments.
 */
export function parseArgs(json: string): { [key: string]: unknown } {
    try {
        return JSON.parse(json || '{}');
    } catch (e) {
        return {};
    }
}

/**
 * Reads a file as a data URL or as text.
 *
 * @param {File} file - File.
 * @param {string} as - `url` or `text`.
 * @returns {Promise<string>} Content.
 */
/** Formats `create_file` can write. PDF, DOCX, XLSX, and images are not generated. */
export const CREATE_FILE_FORMATS: string[] = ['md', 'txt', 'csv', 'json', 'xml', 'html', 'svg'];

const CREATE_FILE_MIME: Map<string, string> = new Map([
    ['md', 'text/markdown'], ['txt', 'text/plain'], ['csv', 'text/csv'], ['json', 'application/json'],
    ['xml', 'application/xml'], ['html', 'text/html'], ['svg', 'image/svg+xml']
]);

/** Largest generated text file (UTF-8 bytes). */
export const CREATE_FILE_MAX_BYTES: number = 512 * 1024;

export interface CreatedFile {
    name: string;
    mimeType: string;
    size: number;
    url: string;
    text: string;
}

/**
 * True when the text is a header plus at least one data row of the same width.
 *
 * @param {string} text - CSV text.
 * @returns {boolean} Whether the rows match.
 */
function isCsvTable(text: string): boolean {
    const lines: string[] = String(text || '').replace(/\r\n/g, '\n').split('\n').filter((line: string): boolean => line.trim().length > 0);
    if (lines.length < 2) {
        return false;
    }
    const width: (line: string) => number = (line: string): number => {
        let n: number = 1;
        let quoted: boolean = false;
        for (let i: number = 0; i < line.length; i++) {
            const c: string = line.charAt(i);
            if (c === '"') {
                if (quoted && line.charAt(i + 1) === '"') {
                    i++;
                } else {
                    quoted = !quoted;
                }
            } else if (c === ',' && !quoted) {
                n++;
            }
        }
        return n;
    };
    const columns: number = width(lines[0]);
    return columns >= 2 && lines.every((line: string): boolean => width(line) === columns);
}

/**
 * True when several requested items were packed into columns of one data row.
 * A point list needs one data row per item, so the table must be taller than it is wide.
 *
 * @param {string} text - CSV text.
 * @returns {boolean} Whether the only data row holds many columns.
 */
function csvItemsInOneRow(text: string): boolean {
    const lines: string[] = String(text || '').replace(/\r\n/g, '\n').split('\n').filter((line: string): boolean => line.trim().length > 0);
    if (lines.length !== 2) {
        return false;
    }
    let n: number = 1;
    let quoted: boolean = false;
    const header: string = lines[0];
    for (let i: number = 0; i < header.length; i++) {
        const c: string = header.charAt(i);
        if (c === '"') {
            quoted = !quoted;
        } else if (c === ',' && !quoted) {
            n++;
        }
    }
    return n > 4;
}

/**
 * JSON points must be one object per item with id, title, and description.
 *
 * @param {string} text - JSON text.
 * @returns {string} Empty when valid, otherwise a retry message.
 */
function jsonPointsError(text: string): string {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch (e) {
        return 'FORMAT_RETRY: json is not valid JSON. Call create_file once more with format json only.';
    }
    const points: unknown = data && typeof data === 'object' ? (data as { points?: unknown }).points : null;
    if (!Array.isArray(points) || !points.length) {
        return 'FORMAT_RETRY: json must be {"points":[{"id":1,"title":"...","description":"..."}]} with one object per item. ' +
            'Call create_file once more with format json only.';
    }
    const bad: boolean = points.some((item: unknown): boolean => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
            return true;
        }
        const row: { title?: unknown, description?: unknown } = item as { title?: unknown, description?: unknown };
        return typeof row.title !== 'string' || typeof row.description !== 'string';
    });
    return bad ? 'FORMAT_RETRY: each JSON point needs title and description strings. Call create_file once more with format json only.' : '';
}

/**
 * HTML points must be a real list, not Markdown pasted into a pre block.
 *
 * @param {string} text - HTML text.
 * @returns {string} Empty when valid, otherwise a retry message.
 */
function htmlListError(text: string): string {
    const html: string = String(text || '');
    const listed: boolean = /<(ol|ul)\b/i.test(html) && /<li\b/i.test(html);
    const dumped: boolean = /original markdown/i.test(html) || /<pre\b[^>]*>[\s\S]*^#{1,6} /im.test(html);
    if (!listed || dumped) {
        return 'FORMAT_RETRY: html must use <ol> or <ul> with one <li> per item. ' +
            'Do not duplicate content, add "Original Markdown", or put Markdown inside <pre>. ' +
            'Call create_file once more with format html only.';
    }
    return '';
}

interface FileItem {
    id: number;
    title: string;
    description: string;
}

/**
 * One shared item list rendered as md, txt, csv, json, and html.
 *
 * @param {FileItem[]} items - Items.
 * @param {string} format - Requested format.
 * @returns {string} File contents.
 */
function renderItems(items: FileItem[], format: string): string {
    if (format === 'json') {
        return JSON.stringify({ points: items }, null, 2);
    }
    if (format === 'csv') {
        const cell: (value: string) => string = (value: string): string => /[",\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
        return ['id,title,description'].concat(items.map((item: FileItem): string =>
            [item.id, cell(item.title), cell(item.description)].join(','))).join('\n');
    }
    if (format === 'html') {
        const esc: (value: string) => string = (value: string): string => value.replace(/[&<>]/g, (c: string): string =>
            c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;');
        return '<ol>\n' + items.map((item: FileItem): string =>
            '<li><strong>' + esc(item.title) + '</strong> ' + esc(item.description) + '</li>').join('\n') + '\n</ol>\n';
    }
    if (format === 'md') {
        return items.map((item: FileItem): string => (item.id) + '. **' + item.title + '** ' + item.description).join('\n');
    }
    return items.map((item: FileItem): string => item.id + '. ' + item.title + ' — ' + item.description).join('\n');
}

/**
 * Validates a `create_file` tool call and builds a downloadable text file.
 * Returns an error string instead of attaching anything invalid.
 *
 * @param {Object} args - Model arguments.
 * @returns {CreatedFile | string} File, or an error message.
 */
export function createTextFile(args: { [key: string]: unknown }): CreatedFile | string {
    const format: string = String(args.format || '').trim().toLowerCase().replace(/^\./, '');
    if (CREATE_FILE_FORMATS.indexOf(format) < 0) {
        return 'Unsupported format. Use md, txt, csv, json, xml, html, or svg.';
    }
    const rawName: string = String(args.filename || '').trim();
    const base: string = rawName.split(/[/\\]/).pop().replace(/^\.+/, '');
    if (!base || !/^[\w.-]+$/.test(base)) {
        return 'Filename must be a single name of letters, digits, dot, underscore, or hyphen.';
    }
    const stem: string = base.replace(/\.[^.]+$/, '');
    if (!stem) {
        return 'Filename is missing a name before the extension.';
    }
    const name: string = stem + '.' + format;
    const text: string = typeof args.content === 'string' ? args.content : '';
    if (!text.trim()) {
        return 'File content is empty.';
    }
    if (format === 'json') {
        const points: string = jsonPointsError(text);
        if (points) {
            return points;
        }
    }
    if (format === 'html') {
        const html: string = htmlListError(text);
        if (html) {
            return html;
        }
    }
    if (format === 'csv' && !isCsvTable(text)) {
        return 'CSV_RETRY: content is not a CSV table. Call create_file once more with format csv only.';
    }
    if (format === 'csv' && csvItemsInOneRow(text)) {
        return 'FORMAT_RETRY: csv is not one row per item. Call create_file once more with format csv only. ' +
            'Use one header row, then one data row for each requested item or point, any count. ' +
            'Never put multiple items into columns of a single data row. Do not send Markdown or prose.';
    }
    const size: number = new Blob([text]).size;
    if (size > CREATE_FILE_MAX_BYTES) {
        return 'File is too large (' + size + ' bytes; limit ' + CREATE_FILE_MAX_BYTES + ').';
    }
    const mime: string = CREATE_FILE_MIME.get(format) || '';
    return { name: name, mimeType: mime, size: size, text: text, url: 'data:' + mime + ';charset=utf-8,' + encodeURIComponent(text) };
}

/**
 * `create_file` tool for text documents. The result is not a file card: callers must pass a valid
 * file to `RunSink.file()`.
 *
 * @param {Function} attach - Emits the file on the current assistant response.
 * @returns {ProviderTool} Tool definition.
 */
export function createFileTool(attach?: (file: CreatedFile) => void): ProviderTool {
    return {
        name: 'create_file',
        description: 'Create one downloadable file only when the user explicitly asks for a file, document, or download. ' +
            'Do not call it for an ordinary question. Write content that answers the request. Formats: md, txt, csv, json, xml, html, svg. ' +
            'For JSON points, content must be an object {"points":[{"id":1,"title":"...","description":"..."}]} with one object per point. ' +
            'Never a string array, and never drop a requested field. ' +
            'For CSV, any requested count, content must be one header row then one data row per item or point. ' +
            'Quote fields that contain commas, quotes, or line breaks. Never put multiple items into columns of a single data row. ' +
            'When the user asks for several of md, txt, csv, json, and html in one prompt, use create_files with one shared items list instead of separate lists. ' +
            'If validation returns FORMAT_RETRY, call create_file exactly once more for that format only, still create the other files, and do not mention the retry. ' +
            'Never invent docx, xlsx, pptx, pdf, png, or jpeg by renaming text.',
        parameters: {
            type: 'object',
            properties: {
                format: { type: 'string', enum: CREATE_FILE_FORMATS, description: 'File format.' },
                filename: { type: 'string', description: 'File name, for example notes.md. The extension must match format.' },
                content: {
                    type: 'string',
                    description: 'Full file contents. JSON points: {"points":[{"id":1,"title":"...","description":"..."}]}. ' +
                        'CSV points: header id,title,description and one data row per point, with quoted commas and quotes.'
                }
            },
            required: ['format', 'filename', 'content']
        },
        permission: 'allow',
        effect: 'write',
        execute: (args: { [key: string]: unknown }): unknown => {
            const created: CreatedFile | string = createTextFile(args);
            if (typeof created === 'string') {
                throw new Error(created);
            }
            if (attach) {
                attach(created);
            }
            return { name: created.name, mimeType: created.mimeType, size: created.size, ok: true };
        }
    };
}

const MULTI_FILE_FORMATS: string[] = ['md', 'txt', 'csv', 'json', 'html'];

/**
 * Writes the same items as every requested format and attaches each file.
 *
 * @param {Function} attach - Emits each file on the current assistant response.
 * @returns {ProviderTool} Tool definition.
 */
export function createFilesTool(attach?: ((file: CreatedFile) => void) | ProviderBase): ProviderTool {
    const host: ProviderBase = attach instanceof ProviderBase ? attach : null;
    const emit: (file: CreatedFile) => void = host ?
        (file: CreatedFile): void => host.attachCreatedFile(file) : attach as (file: CreatedFile) => void;
    return {
        name: 'create_files',
        description: 'Create md, txt, csv, json, and html from one shared item list when the user asks for more than one of those formats. ' +
            'Use the same items for every format. Do not call create_file separately for those formats.',
        parameters: {
            type: 'object',
            properties: {
                formats: { type: 'array', items: { type: 'string', enum: MULTI_FILE_FORMATS }, description: 'Formats to write. Default is all five.' },
                stem: { type: 'string', description: 'File name without an extension, for example points.' },
                items: {
                    type: 'array',
                    description: 'Shared items. Each item has id, title, and description.',
                    items: {
                        type: 'object',
                        properties: {
                            id: { type: 'number' },
                            title: { type: 'string' },
                            description: { type: 'string' }
                        },
                        required: ['title', 'description']
                    }
                }
            },
            required: ['items']
        },
        permission: 'allow',
        effect: 'write',
        execute: (args: { [key: string]: unknown }): unknown => {
            const raw: unknown[] = Array.isArray(args.items) ? args.items as unknown[] : [];
            const items: FileItem[] = raw.map((item: unknown, index: number): FileItem => {
                const row: { id?: unknown, title?: unknown, description?: unknown } = item && typeof item === 'object' ? item as { id?: unknown, title?: unknown, description?: unknown } : {};
                return {
                    id: typeof row.id === 'number' ? row.id : index + 1,
                    title: String(row.title || '').trim(),
                    description: String(row.description || '').trim()
                };
            }).filter((item: FileItem): boolean => !!item.title && !!item.description);
            if (!items.length) {
                throw new Error('FORMAT_RETRY: items must be a list of {title, description}. Call create_files once more.');
            }
            const asked: string[] = Array.isArray(args.formats) ? (args.formats as unknown[]).map((format: unknown): string => String(format || '').toLowerCase()) : MULTI_FILE_FORMATS.slice();
            const once: string[] = [];
            MULTI_FILE_FORMATS.forEach((format: string): void => {
                if (asked.indexOf(format) >= 0) {
                    once.push(format);
                }
            });
            const stem: string = String(args.stem || 'points').split(/[/\\]/).pop().replace(/[^\w.-]/g, '') || 'points';
            const files: { name: string }[] = [];
            once.forEach((format: string): void => {
                const created: CreatedFile | string = createTextFile({ format: format, filename: stem + '.' + format, content: renderItems(items, format) });
                if (typeof created === 'string') {
                    throw new Error(created);
                }
                if (emit) {
                    emit(created);
                }
                files.push({ name: created.name });
            });
            return { ok: true, count: files.length, files: files };
        }
    };
}

/**
 * Reads a local file as a data URL or as text.
 *
 * @param {File} file - File chosen by the user.
 * @param {string} as - `url` for a data URL, otherwise text.
 * @returns {Promise<string>} File contents.
 */
export function readFile(file: File, as: 'url' | 'text'): Promise<string> {
    return new Promise<string>((resolve: (v: string) => void, reject: (e: Error) => void): void => {
        const reader: FileReader = new FileReader();
        reader.onload = (): void => resolve(String(reader.result));
        reader.onerror = (): void => reject(new Error('Could not read ' + file.name));
        if (as === 'url') {
            reader.readAsDataURL(file);
        } else {
            reader.readAsText(file);
        }
    });
}
