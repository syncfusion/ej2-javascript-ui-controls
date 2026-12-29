/**
 * Protocol and state types of the AIAssistView core.
 * Shapes follow spec-design/aiassistview-spec/protocol/*.schema.json (AASP v1).
 */

/** Text or mention segment of a user message. */
export interface Segment {
    type: 'text' | 'mention';
    text?: string;
    kind?: 'connector' | 'skill' | 'file';
    id?: string;
    label?: string;
}

/** Search or tool source cited by an assistant message. */
export interface Source {
    title: string;
    url: string;
    domain: string;
    snippet?: string;
    /** Citation number (`[n]` in the text); the position in `sources` (1-based) when not set. */
    index?: number;
}

/** Token accounting for one assistant message. */
export interface Usage {
    /** Input (prompt) tokens, including the cached ones. */
    inputTokens: number;
    /** Part of `inputTokens` read from the provider's prompt cache (included in `inputTokens`, not added to it). */
    cachedInputTokens: number;
    outputTokens: number;
    reasoningTokens: number;
    toolCalls?: number;
    estimated?: boolean;
}

/** Timing of one assistant message, in milliseconds. */
export interface Timing {
    durationMs: number;
    ttftMs: number;
    streamMs: number;
    /** Time the response waited for the user (approvals, questions, plans, forms, actions); not included in the values above. */
    waitMs?: number;
}

export type ToolStatus = 'running' | 'awaiting' | 'complete' | 'error' | 'denied' | 'cancelled';

/** Result payload of a tool call. */
export interface ToolResult {
    kind: string;
    [key: string]: unknown;
}

export interface TextPart { type: 'text'; text: string; artifact?: boolean; /** Sanitized HTML when the source was converted; `text` stays Markdown. */ html?: string; }
export interface ReasoningPart { type: 'reasoning'; text: string; done: boolean; durationMs?: number; startedAt?: number; }
export interface ToolPart {
    type: 'tool';
    toolCallId: string;
    server: string;
    tool: string;
    args?: unknown;
    status: ToolStatus;
    result?: ToolResult;
    error?: string;
    durationMs?: number;
    untrusted?: boolean;
    approved?: boolean;
    /** Copied from the connector tool definition. Only `true` opens the approval dialog. */
    destructive?: boolean;
    /** The user edited the arguments before approving. */
    edited?: boolean;
    /** Why the user denied the call. */
    denyReason?: string;
}
export interface FilePart { type: 'file'; fileId?: string; name: string; size: number; mimeType?: string; url?: string; kind?: string; }
export interface ActionPart { type: 'action'; actionCallId: string; name: string; status: ToolStatus; args?: unknown; description?: string; }

/** One choice of a clarifying question. */
export interface QuestionOption {
    id: string;
    label: string;
    description?: string;
}

/** The user's answer to a clarifying question. */
export interface QuestionAnswer {
    /** Ids of the selected options. */
    selected: string[];
    /** Free text ("Other" or a text-only question). */
    text?: string;
}

/** A question the assistant asks before it continues (the run waits for the answer). */
export interface QuestionPart {
    type: 'question';
    questionId: string;
    /** Short label above the question (for example "Scope"). */
    header?: string;
    prompt: string;
    options?: QuestionOption[];
    /** More than one option may be selected. */
    multiSelect?: boolean;
    /** A free-text answer is accepted (shown as "Other" when there are options). */
    allowText?: boolean;
    placeholder?: string;
    status: 'awaiting' | 'answered' | 'skipped' | 'cancelled';
    answer?: QuestionAnswer;
}

export type PlanItemStatus = 'pending' | 'in_progress' | 'complete' | 'failed' | 'skipped' | 'cancelled';

/** Session permission mode when `enablePermissionMode` is true. */
export type PermissionMode = 'auto' | 'manual' | 'bypass';

/** Effect classification of a tool call. */
export type ToolEffect = 'read' | 'write' | 'destructive';

/** A write or destructive action queued while in Plan mode. */
export interface QueuedPlanAction {
    id: string;
    toolCallId: string;
    server: string;
    tool: string;
    args?: unknown;
    effect: ToolEffect;
}

/** One step of a plan (todo list). */
export interface PlanItem {
    id: string;
    text: string;
    status: PlanItemStatus;
    /** Note shown under the step (result, reason for failure). */
    detail?: string;
}

/** A plan (todo list) the assistant works through; updated while the response runs. */
export interface PlanPart {
    type: 'plan';
    planId: string;
    title?: string;
    items: PlanItem[];
    status: 'proposed' | 'approved' | 'rejected' | 'active' | 'complete' | 'cancelled';
    /** The run waits until the user approves, edits or rejects the plan. */
    requiresApproval?: boolean;
    /** What the user wrote when rejecting or changing the plan. */
    feedback?: string;
    /** Write and destructive actions queued while in Plan permission mode. */
    queuedActions?: QueuedPlanAction[];
}

/** An agent shown in multi-agent responses. */
/** A configured custom agent the user can select from the composer. */
export interface CustomAgent {
    id: string;
    name: string;
    description?: string;
    /** CSS classes for the agent's icon. The Agent mode icon is used when empty. */
    iconCss?: string;
    /** Tool ids this agent may call. Empty means no tools. */
    tools?: string[];
    /** System instructions of the agent, added the same way as a sub-agent's instructions. */
    instructions?: string;
}

/** Built-in interaction mode. Custom agents keep `'agent'` and set `selectedAgentId`. */
export type RuntimeInteractionMode = 'agent' | 'plan' | 'ask';

export interface Info {
    id: string;
    name: string;
    description?: string;
    /** Two-letter badge text (default: first letters of the name). */
    glyph?: string;
    /** Badge color. */
    color?: string;
}

/** Work delegated to an agent; its own text, reasoning and tool calls render inside the card. */
export interface Part {
    type: 'agent';
    agentRunId: string;
    agentId: string;
    /** What the agent was asked to do. */
    task?: string;
    status: 'running' | 'complete' | 'error' | 'cancelled';
    parts: MessagePart[];
    /** Result summary shown when the card is collapsed. */
    summary?: string;
    startedAt?: number;
    durationMs?: number;
}

/** The conversation passed from one agent to another. */
export interface HandoffPart {
    type: 'handoff';
    from?: string;
    to: string;
    reason?: string;
}

/** Input field of a generated form. */
export interface UiField {
    id: string;
    type: 'text' | 'textarea' | 'number' | 'email' | 'date' | 'select' | 'radio' | 'checkbox' | 'toggle';
    label: string;
    placeholder?: string;
    required?: boolean;
    options?: { value: string; label: string }[];
    value?: unknown;
    min?: number;
    max?: number;
}

/** Button of a generated card or form. */
export interface UiAction {
    id: string;
    label: string;
    variant?: 'primary' | 'outline' | 'ghost' | 'danger';
    /** Opens this link instead of answering (http(s) only). */
    url?: string;
}

/**
 * Interface the model renders: `card`, `form` or `buttons`, or a host type rendered by `uiTemplates`.
 * Every field is data; nothing in the spec is inserted as HTML except `body`, which is Markdown.
 */
export interface UiSpec {
    type: string;
    title?: string;
    subtitle?: string;
    /** Markdown. */
    body?: string;
    image?: { src: string; alt?: string };
    /** Label / value rows. */
    facts?: { label: string; value: string }[];
    fields?: UiField[];
    actions?: UiAction[];
    /** Free data for `uiTemplates`. */
    data?: unknown;
}

/** A card, form or buttons rendered in the response. */
export interface UiPart {
    type: 'ui';
    uiId: string;
    spec: UiSpec;
    /** The run waits for the user's choice. */
    blocking?: boolean;
    status: 'active' | 'submitted' | 'cancelled';
    actionId?: string;
    values?: { [fieldId: string]: unknown };
}

/** A proposed or applied change to a file or document. */
export interface DiffPart {
    type: 'diff';
    diffId: string;
    title?: string;
    path?: string;
    language?: string;
    before?: string;
    after?: string;
    /** Unified diff text (used when `before` / `after` are not given). */
    patch?: string;
    /** Shows Accept and Reject. */
    actionable?: boolean;
    status: 'proposed' | 'accepted' | 'rejected' | 'applied';
}

/** A restore point recorded before the assistant changed something. */
export interface CheckpointPart {
    type: 'checkpoint';
    checkpointId: string;
    label?: string;
    status: 'available' | 'restored' | 'unavailable';
    createdAt: number;
    /** Files the host said this snapshot changed. Absent when the host returned only an id. */
    files?: { path: string; added?: number; removed?: number }[];
}

/** A message the user sent to the running response (steering). */
export interface SteerPart {
    type: 'steer';
    text: string;
    createdAt: number;
}

export type MessagePart =
    | TextPart | ReasoningPart | ToolPart | FilePart | ActionPart
    | QuestionPart | PlanPart | Part | HandoffPart | UiPart
    | DiffPart | CheckpointPart | SteerPart;

/** Attachment stored with a user message or pending in the composer. */
export interface Attachment {
    localId: string;
    name: string;
    size: number;
    type?: string;
    status: 'uploading' | 'ready' | 'error';
    fileId?: string;
    thumbnailUrl?: string;
    error?: string;
    /** Sensitive data found in the text of the file (kept in the prompt input only). */
    sensitive?: SensitiveHit[];
    /** Number of sensitive items redacted from the text of the file before it was uploaded. */
    redactedCount?: number;
}

export type AssistMessageStatus = 'running' | 'complete' | 'stopped' | 'error';
export type Feedback = 'positive' | 'negative' | null;

/** Options captured when a user turn starts, used to restore its original setup. */
export interface TurnOptions {
    model?: string;
    interactionMode?: RuntimeInteractionMode;
    selectedAgentId?: string | null;
    permissionMode?: PermissionMode;
}

/** One node of the thread tree. */
export interface MessageNode {
    id: string;
    role: 'user' | 'assistant';
    parentId: string | null;
    childIds: string[];
    activeChildIndex?: number;
    createdAt: number;
    // user
    segments?: Segment[];
    attachedFiles?: Attachment[];
    quote?: string | null;
    /** Id of the answer the quote was selected from. */
    quoteSource?: string | null;
    tools?: string[];
    /** Model and interaction options captured when this user turn was submitted. */
    turnOptions?: TurnOptions;
    redactedCount?: number;
    sendStatus?: 'failed' | null;
    // assistant
    parts?: MessagePart[];
    status?: AssistMessageStatus;
    model?: string;
    sources?: Source[];
    suggestions?: string[];
    usage?: Usage;
    timing?: Timing;
    error?: { code: string; message: string; retryable?: boolean } | null;
    canContinue?: boolean;
    feedback?: Feedback;
    /** Reasons of a negative rating: stable ids (`notFactual`, `didntFollow`, `wrongTool`, `tooLong`, `formatting`). */
    feedbackReasons?: string[];
    /** Comment of a negative rating. */
    feedbackComment?: string;
    /** Agent that is speaking (multi-agent responses). */
    agentId?: string;
    /** Why the response stopped early (`budget`: the response token or cost limit was reached). */
    stopReason?: 'budget' | null;
    /** The limit that stopped the response (`stopReason: 'budget'`). */
    budgetStop?: { kind: 'tokens' | 'cost'; limit: number } | null;
}

/** One conversation (a tree of messages). */
export interface ThreadState {
    id: string;
    title: string;
    pinned: boolean;
    archived: boolean;
    temporary: boolean;
    createdAt: number;
    updatedAt: number;
    messages: { [id: string]: MessageNode };
    rootIds: string[];
    activeRootIndex: number;
    loaded: boolean;
    sharedState?: unknown;
    /** Conversation and message this one was branched from. `localMessageId` is the copied message the banner sits under. */
    forkedFrom?: { threadId: string; messageId: string; title: string; localMessageId?: string };
    /** Hash of the host data the conversation was seeded from (`prompts` / `conversationHistory`). */
    seedHash?: string;
}

/** One branch (leaf of the message tree) of a conversation. */
export interface BranchInfo {
    /** Last message of the branch. */
    leafId: string;
    /** Last prompt of the branch. */
    prompt: string;
    /** Start of the last answer. */
    preview: string;
    /** Messages on the branch. */
    length: number;
    updatedAt: number;
    /** The branch is the one shown. */
    active: boolean;
}

/** A message waiting to be sent after the running response (message queue). */
export interface QueuedMessage {
    id: string;
    threadId: string;
    segments: Segment[];
    attachedFiles: Attachment[];
    tools: string[];
    quote: string | null;
    quoteSource?: string | null;
    createdAt: number;
}

/** Token and cost limits (USD unless `currency` says otherwise). Empty limits are not enforced. */
export interface BudgetOptions {
    /** Output plus reasoning tokens of one response; the response stops when reached. */
    maxResponseTokens?: number;
    /** Cost of one response; the response stops when reached. Needs `ModelInfo.pricing`. */
    maxResponseCost?: number;
    /** Tokens of the whole conversation; sending is blocked when reached. */
    maxConversationTokens?: number;
    /** Cost of the whole conversation; sending is blocked when reached. Needs `ModelInfo.pricing`. */
    maxConversationCost?: number;
    /** Share (0–1) of a limit at which a warning shows. Default 0.8. */
    warnAt?: number;
    /** Currency symbol shown with costs. Default `$`. */
    currency?: string;
}

/** Tokens and cost of a conversation. */
export interface ConversationUsage {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    /** Cost, or null when a model of the conversation has no pricing. */
    cost: number | null;
    responses: number;
}

export interface ThreadSummary {
    id: string;
    title: string;
    pinned: boolean;
    archived: boolean;
    updatedAt: number;
}

export type RunMode = 'send' | 'edit' | 'regenerate' | 'retry' | 'continue';

/** Active run (at most one per runtime). */
export interface RunState {
    runId: string | null;
    threadId: string;
    messageId: string;
    mode: RunMode;
    phase: 'requesting' | 'streaming' | 'awaiting_approval' | 'awaiting_action' | 'awaiting_input' | 'awaiting_plan';
    startedAt: number;
    firstTokenAt: number | null;
    textStartedAt: number | null;
    lastEventId: number;
    /** First tool call waiting for approval (kept for compatibility; see `pendingApprovals`). */
    pendingApprovalToolCallId: string | null;
    /** Every tool call waiting for approval, in request order. */
    pendingApprovals?: string[];
    /** First question, plan, blocking interface or proposed diff the run waits for (see `pendingInputs`). */
    pendingInputId?: string | null;
    /** Every question, plan, blocking interface or proposed diff the run waits for, in request order. */
    pendingInputs?: string[];
    priorTiming?: Timing | null;
}

export type ToolPermission = 'allow' | 'ask' | 'block';
export type ConnectorPermissionOption = ToolPermission | 'default';

export interface ConnectorTool {
    id: string;
    description?: string;
    effect?: ToolEffect;
    permission?: ToolPermission;
    untrusted?: boolean;
    /**
     * Host-set. When true, approval opens a modal dialog. Not inferred from the tool name or from `effect`.
     */
    destructive?: boolean;
}

export interface Connector {
    id: string;
    name: string;
    glyph?: string;
    color?: string;
    transport?: string;
    status?: 'connected' | 'needs_auth' | 'error';
    enabled?: boolean;
    description?: string;
    tools: ConnectorTool[];
    /** URL of a remote MCP server (Streamable HTTP or SSE). Its tools are discovered when the model first uses it. */
    serverUrl?: string;
    /** Bearer token for the MCP server. Kept in memory only; never saved with the preferences. */
    authorization?: string;
    /** Added by the user in the Skills & connectors view (can be removed there). */
    custom?: boolean;
    /** Permission of tools that have none of their own (when not set: `ask` for MCP servers, otherwise decided by the server). */
    defaultPermission?: ToolPermission;
    /**
     * Built-in capability the connector stands for (`'webSearch'`, `'imageGeneration'` or `'mcpServers'`), set by the
     * OpenAI provider and by AIAssistView for the connectors of the `webSearch`, `imageGeneration` and `mcpServers`
     * settings. With several providers, a marked connector is hidden while the provider of the selected model does not
     * list the capability in `supportedCapabilities()`. Connectors without it are never hidden. Not saved with the preferences.
     */
    capability?: 'webSearch' | 'imageGeneration' | 'mcpServers';
}

export interface Skill {
    id: string;
    name: string;
    description?: string;
    tools?: { [connectorId: string]: string[] };
    sample?: string;
    /** Instructions added for the model when the skill is used (`/Skill name`). */
    instructions?: string;
}

export interface ModelInfo {
    id: string;
    name: string;
    description?: string;
    apiId?: string;
    contextWindow?: number;
    reasoning?: boolean;
    /** Price per million tokens, used for cost display and cost limits. */
    pricing?: { input: number; output: number; cachedInput?: number };
    /**
     * Id of an entry of the AIAssistView `providers` property: requests with this model go to that provider. Ignored when
     * `providers` is empty. Without it, the model goes to the first provider that lists its id (`id` or `apiId`), else to
     * the first provider.
     */
    providerId?: string;
}

export interface ComposerTool {
    id: string;
    name: string;
    icon?: string;
    description?: string;
    exclusiveWith?: string[];
    /** Instructions added for the model while the tool is on (built-in providers). */
    instructions?: string;
    /**
     * Provider tools enabled only while this tool is on (built-in providers): page tool names, or `web_search` /
     * `image_generation` for the OpenAI built-in tools.
     */
    tools?: string[];
}

export interface StarterPrompt {
    label: string;
    icon?: string;
    segments?: Segment[];
    prompt?: string;
    tools?: string[];
}

export interface RecentFile {
    id: string;
    name: string;
    size: number;
}

/** Resolved configuration: built-in defaults, then server config, then host properties. */
export interface Config {
    assistant?: { name?: string };
    user?: { id?: string; name?: string; initials?: string; avatarUrl?: string; organization?: string };
    models?: ModelInfo[];
    defaultModel?: string;
    /** Host interaction mode. When set, stored preferences do not replace it. */
    defaultInteractionMode?: RuntimeInteractionMode;
    fallbackModel?: string;
    connectors?: Connector[];
    skills?: Skill[];
    composerTools?: ComposerTool[];
    starterPrompts?: StarterPrompt[];
    recentFiles?: RecentFile[];
    /**
     * Attachment limits. `allowedExtensions` takes extensions, MIME types or patterns (`image/*`); empty or `*` allows every type.
     * Images up to `thumbnailMaxBytes` (default 4 MB; 0 = none) get a local preview.
     */
    attachedFiles?: { allowedExtensions?: string[]; maxBytes?: number; maxFiles?: number; thumbnailMaxBytes?: number };
    limits?: { promptMaxChars?: number };
    features?: {
        threads?: 'server' | 'client'; transcription?: boolean; frontendActions?: boolean; sharedState?: boolean;
        /** The server takes messages for a running response (`POST /runs/{id}/steer`). */
        steering?: boolean;
    };
    trustedDomains?: string[];
    /** Agents of multi-agent responses. */
    agents?: Info[];
    /** Custom agents offered in the composer mode menu. */
    customAgents?: CustomAgent[];
    /** Token and cost limits. */
    budget?: BudgetOptions;
    /** Provider settings set on the view (only the set values); copied into every `RunRequest.settings`. */
    settings?: RunSettings;
}

/**
 * Provider settings set on AIAssistView. Each key has the name and type of the provider option it overrides; a key is
 * present only when the view value is set. Providers use a present key instead of their own option.
 */
export interface RunSettings {
    /** System instructions. */
    instructions?: string;
    /** Functions the model can call. */
    tools?: import('../providers/base').ProviderTool[];
    /** Agents the model can delegate tasks to (built-in `delegate_to_agent` function). */
    subAgents?: import('../providers/base').ProviderAgent[];
    /** Lets the model ask the user a clarifying question (built-in `ask_user` function). */
    askUser?: boolean;
    /** Lets the model keep a plan (built-in `update_plan` function); `approval` waits for the user's approval. */
    planning?: boolean | { approval?: boolean };
    /** Lets the model show cards, forms and buttons (built-in `show_ui` function). */
    generativeUi?: boolean;
    /** Messages sent while a response runs join it at the next model turn. */
    steering?: boolean;
    /** Maximum tool-call rounds per answer. */
    maxToolRounds?: number;
    /** Sampling temperature. */
    temperature?: number;
    /** Maximum output tokens. */
    maxTokens?: number;
    /** Lets the model think before answering: `true` or a token budget. */
    reasoning?: boolean | number;
    /** Top-K sampling (Chrome AI provider only). */
    topK?: number;
    /** Reasoning effort for OpenAI reasoning models. */
    reasoningEffort?: string;
    /** Lets the model search the web (OpenAI built-in tool). */
    webSearch?: boolean;
    /** Lets the model create images (OpenAI built-in tool); an object is sent as the tool's settings. */
    imageGeneration?: boolean | { [setting: string]: unknown };
    /** Remote MCP servers (OpenAI). */
    mcpServers?: import('../providers/openai').McpServer[];
    /** Asks the model for three follow-up questions after each answer (OpenAI). */
    followUpSuggestions?: boolean;
}

/** Composer state. */
export interface ComposerState {
    segments: Segment[];
    attachedFiles: Attachment[];
    quote: string | null;
    /** Id of the answer the quote was selected from (click the quote to go back to it). */
    quoteSource?: string | null;
    tools: string[];
    sensitive: SensitiveHit[];
}

export interface SensitiveHit { id: 'card' | 'key' | 'secret'; }

export interface UsageLimit { model: string; resetsAt: string; fallbackModel: string | null; }

/** Full runtime state. Every change produces a new root object. */
export interface RuntimeState {
    config: Config;
    threads: { [id: string]: ThreadState };
    activeThreadId: string;
    run: RunState | null;
    composer: ComposerState;
    model: string;
    temporary: boolean;
    online: boolean;
    limit: UsageLimit | null;
    loadingThreadId: string | null;
    speakingId: string | null;
    /** How the assistant is allowed to act. */
    interactionMode: RuntimeInteractionMode;
    /** Selected custom agent, or null for a built-in mode. */
    selectedAgentId: string | null;
    /** Messages waiting for the running response to finish. */
    queue: QueuedMessage[];
    /**
     * A branch started from the message menu that has not been created yet. The banner is shown immediately;
     * the new conversation is created when the next message is sent.
     */
    pendingFork?: { threadId: string; messageId: string; title: string } | null;
    /** Thread ids shown in split view, in visual order. Absent means the active thread only. */
    panes?: string[];
    /** Maximum open panes. Absent means 6. */
    maxPanes?: number;
}

/** One protocol event (SSE frame or EventTransport emission). */
export interface AaspEvent {
    id: number;
    event: string;
    data: { [key: string]: unknown };
}

/** One turn of the conversation sent to a provider. */
export interface HistoryEntry {
    role: string;
    content: string;
    /** File ids of the attachedFiles of a user turn. */
    attachedFiles?: string[];
}

/** Request body of POST /runs. */
export interface RunRequest {
    threadId: string;
    mode: RunMode;
    model: string;
    userMessage?: {
        id: string;
        parentId: string | null;
        segments: Segment[];
        attachedFiles: string[];
        quote: string | null;
        tools: string[];
    };
    parentId?: string;
    assistantMessageId: string;
    temporary: boolean;
    /** Conversation on the active path up to the user message (convenience for host transports and providers). */
    history?: HistoryEntry[];
    /** Connectors with their current enabled state and tool permissions. */
    connectors?: Connector[];
    /** Configured skills. */
    skills?: Skill[];
    /** Answer of a generated form or card of an earlier response (`thread.submitUi` after that response finished). */
    uiResponse?: { messageId: string; uiId: string; actionId: string; values: { [fieldId: string]: unknown } };
    /** Set by providers for a sub-agent run (`subAgents`): the agent's instructions and the tools it may use. */
    agent?: { id: string; name: string; instructions?: string; tools?: string[] };
    /** Composer tools the user turned on for the prompt this run answers (every mode, also regenerate, retry and continue). */
    tools?: string[];
    /** Definitions of the configured composer tools (their `instructions` and gated `tools`). */
    composerTools?: ComposerTool[];
    /** Skills the prompt mentions (`/skill`), with their `tools` map; a skill with `tools` limits the tools of the run. */
    activeSkills?: Skill[];
    /** Built-in interaction mode copied from the composer selection. */
    interactionMode?: RuntimeInteractionMode;
    /** Selected custom agent id, or null. */
    selectedAgentId?: string | null;
    /**
     * Set when a custom agent is selected. Same shape as a sub-agent run: the agent's instructions and the tools it may use.
     * The run stays a normal user conversation (`mode` is unchanged).
     */
    customAgent?: { id: string; name: string; instructions?: string; tools?: string[] };
    /** Mode `continue`: the text of the stopped answer; the model continues it without repeating it. */
    partialResponse?: string;
    /** Active permission mode (`manual`, `auto`, `bypass`) when `enablePermissionMode` is true. */
    permissionMode?: PermissionMode;
    /** Provider settings set on the view (only the set values); undefined when none is set. */
    settings?: RunSettings;
}
