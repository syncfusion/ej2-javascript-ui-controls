/**
 * AssistRuntime: the headless state engine of AIAssistView (source spec 12-core-runtime.md §1–§5, §9, §11).
 * Owns an immutable state tree, the run state machine and every command. Never touches the DOM.
 */
import {
    RuntimeState, ThreadState, MessageNode, Segment, MessagePart, ToolPart, TextPart,
    ReasoningPart, Attachment, RunState, RunMode, RunRequest, AaspEvent, Config,
    ModelInfo, Source, Connector, ConnectorTool, ToolPermission, Usage, Timing,
    ThreadSummary, ComposerState, StarterPrompt, ActionPart, HistoryEntry, QuestionPart,
    QuestionAnswer, QuestionOption, PlanPart, PlanItem, Part, HandoffPart, UiPart,
    DiffPart, CheckpointPart, SteerPart, QueuedMessage, BranchInfo, ConversationUsage,
    RecentFile, ComposerTool, SensitiveHit, Skill, PermissionMode, QueuedPlanAction,
    RuntimeInteractionMode, CustomAgent, TurnOptions
} from './types';
import {
    Transport, RunHandle, TransportError, TransportHandlers, ApprovalDecision,
    ApprovalDetails, PlanDecision
} from './transport';
import { PersistenceAdapter, MemoryPersistence, Preferences, Draft } from './persistence';
import {
    createThread, cloneThread, activePath, addMessage, selectBranch, siblingsOf, segmentsText, messageText, titleFromText,
    MAX_SUGGESTIONS, FEEDBACK_REASONS
} from './thread';
import { resolveConfig } from './config';
import { AGENT_DEFAULT_STRINGS } from './strings';
import { scanSensitive, redactText, scanSegments, redactSegments, isTextFile } from './security';
import { estimateUsage } from './usage';
import { uid, formatSize, plainPreview, parseFileTypes, fileTypeAllowed, fileTypesText, UnitFormat } from './format';
import { conversationUsage, liveOutputTokens, costOf, checkConversation, checkResponse, BudgetCheck } from './budget';

export type RuntimeListener = (state: RuntimeState) => void;
export type EventListener = (name: string, payload: { [key: string]: unknown }) => void;
export type ActionHandler = (args: unknown, ctx: { threadId: string; messageId: string }) => Promise<unknown> | unknown;

/** Options of a frontend action (`registerAction`). */
export interface ActionOptions {
    /** The user approves the action before it runs. */
    requireApproval?: boolean;
    /** What the action does (shown on the approval card). */
    description?: string;
}

/** Terminal plan steps. */
const PLAN_DONE: string[] = ['complete', 'skipped', 'failed', 'cancelled'];

/**
 * Index of the agent part with the given run id.
 *
 * @param {MessagePart[]} parts - Message parts.
 * @param {*} agentRunId - Agent run id.
 * @returns {number} Index, or -1.
 */
function agentIndex(parts: MessagePart[], agentRunId: unknown): number {
    for (let index: number = 0; index < parts.length; index++) {
        if (parts[index as number].type === 'agent' && (parts[index as number] as Part).agentRunId === agentRunId) {
            return index;
        }
    }
    return -1;
}

/**
 * Plan status from its steps: `complete` when every step is done, otherwise `active`.
 *
 * @param {PlanItem[]} items - Steps.
 * @returns {string} Status.
 */
function planProgress(items: PlanItem[]): 'active' | 'complete' {
    return items.length && items.every((it: PlanItem): boolean => PLAN_DONE.indexOf(it.status) > -1) ? 'complete' : 'active';
}

/**
 * Finished steps of a plan, counted as the plan card does (complete and skipped).
 *
 * @param {PlanItem[]} items - Steps.
 * @returns {number} Count.
 */
function doneCount(items: PlanItem[]): number {
    return items.filter((it: PlanItem): boolean => it.status === 'complete' || it.status === 'skipped').length;
}

/**
 * Question options from a stream event: strings become `{ id: '<n>', label }` (as `RunSink.askQuestion` does).
 *
 * @param {*} v - Options as sent.
 * @returns {QuestionOption[]} Options.
 */
function normalizeOptions(v: unknown): QuestionOption[] {
    return (Array.isArray(v) ? v : []).map((o: unknown, i: number): QuestionOption => {
        if (typeof o === 'string' || typeof o === 'number') {
            return { id: String(i + 1), label: String(o) };
        }
        if (!o || typeof o !== 'object') {
            return null;
        }
        const x: QuestionOption = o as QuestionOption;
        return Object.assign({}, x, { id: x.id !== undefined && x.id !== null && x.id !== '' ? String(x.id) : String(i + 1), label: String(x.label || '') });
    }).filter((o: QuestionOption): boolean => !!o);
}

/**
 * Plan steps from a stream event: strings become pending steps `{ id: '<n>', text }` (as `RunSink.updatePlan` does).
 *
 * @param {*} v - Steps as sent.
 * @returns {PlanItem[]} Steps.
 */
function normalizeItems(v: unknown): PlanItem[] {
    return (Array.isArray(v) ? v : []).map((o: unknown, i: number): PlanItem => {
        if (typeof o === 'string' || typeof o === 'number') {
            return { id: String(i + 1), text: String(o), status: 'pending' };
        }
        if (!o || typeof o !== 'object') {
            return null;
        }
        const x: PlanItem = o as PlanItem;
        return Object.assign({}, x, { id: x.id !== undefined && x.id !== null && x.id !== '' ? String(x.id) : String(i + 1),
            text: String(x.text || ''), status: x.status || 'pending' });
    }).filter((it: PlanItem): boolean => !!it);
}

export interface RuntimeOptions {
    transport: Transport;
    persistence?: PersistenceAdapter;
    /** Host configuration (inline config, merged over the server config). */
    config?: Config;
    /** Redact sensitive data before sending (AV-CMP-06). */
    redactSensitiveData?: boolean;
    /** Default text sent with attachment-only messages. */
    defaultAttachmentPrompt?: string;
    /** Optional uploader used when the transport has none (attachmentSettings.saveUrl). */
    upload?: (file: File) => Promise<{ fileId: string; thumbnailUrl?: string }>;
    /** Removes a file stored by `upload` (attachmentSettings.removeUrl). Only files stored by `upload` are passed to it. */
    removeUpload?: (
        fileId: string, customHeaders?: { name: string; value: string }[],
        customFormData?: { [key: string]: Object }[], rawFile?: File, postRawFile?: boolean
    ) => void;
    /** Runs before a user removes a composer attachment; return `cancel` to keep it. */
    beforeRemoveAttachment?: (attachment: Attachment, event: MouseEvent, rawFile?: File) => {
        cancel: boolean;
        customHeaders: { name: string; value: string }[];
        customFormData: { [key: string]: Object }[];
        postRawFile: boolean;
        rawFile?: File;
    };
    /** Frontend actions (AV-TOOL-09). */
    actions?: { [name: string]: ActionHandler };
    /**
     * Messages sent while a response runs wait in a queue (AIAssistView: `allowMessageQueue`). Set `false` to block
     * sending until the response finishes. Omitted queues the prompt.
     */
    allowQueue?: boolean;
    /**
     * Asks the host before a user action with effects outside the conversation (`uiAction`, `checkpointRestore`).
     * Return false to cancel it.
     */
    confirm?: (name: string, payload: { [key: string]: unknown }) => boolean;
    /** Schedules a coalesced notification (defaults to requestAnimationFrame). */
    schedule?: (fn: () => void) => void;
    /** Clock (fake clocks in tests). */
    now?: () => number;
    /** Localized text for prompts the runtime writes itself (the summary of a generated form). Defaults to English. */
    t?: (key: string, args?: { [key: string]: string | number }) => string;
    /**
     * Checks whether the service can be reached (AIAssistView: `connectivityCheck`); defaults to `transport.checkConnection`.
     * After a run lost its connection, the runtime probes it with backoff and goes back online when it resolves true.
     */
    checkConnection?: () => Promise<boolean>;
    /** Locale of numbers in the text the runtime writes (with `t`). */
    locale?: string;
    /** Enables the three-mode permission workflow (`auto`, `manual`, `plan`). */
    enablePermissionMode?: boolean;
    /**
     * Asked before a remote MCP server added by the user (`connectors.add`) is listed, when the transport has no `connect`
     * method (AIAssistView: `customConnectorAdd`). Call `done` with the status to list it with, or `cancel: true` to drop it.
     */
    customConnectorAdd?: (
        connector: { name: string; url: string; headers: { [name: string]: string } },
        done: (result: { status?: 'connected' | 'needs_auth' | 'error'; cancel?: boolean }) => void
    ) => void;
    /**
     * Decides whether a connector listed by the transport (`getConfig`) is shown for the selected model; false hides it
     * until `refreshConnectors` shows it again. Connectors of the host configuration and connectors the user added are
     * always shown (AIAssistView: capabilities of the active provider).
     */
    connectorVisible?: (connector: Connector) => boolean;
    /**
     * Keeps the `File` of an attachment that has no upload route until the attachment or its conversation is removed, so
     * the host can read it (`heldFile`). AIAssistView sets it only on its host path (no `provider`, `providers` or
     * `serverUrl`); otherwise the file is released after the prompt is sent.
     */
    holdFiles?: boolean;
    /**
     * Prompt text that must survive the first draft load (AIAssistView `prompt`).
     * A stored draft of the same conversation does not replace it.
     */
    initialPrompt?: string;
}

/** Stored titles of untitled conversations written by earlier versions (shown localized now). */
const LEGACY_TITLES: string[] = ['New chat', 'Temporary chat'];

/** Waits between stream resume attempts (AV-RES-04). */
const RESUME_WAITS: number[] = [1000, 2000, 4000];

/** Waits between connectivity probes after a lost connection (the last one repeats). */
const PROBE_WAITS: number[] = [2000, 4000, 8000, 16000, 30000];

interface ActiveRun {
    state: RunState;
    handle: RunHandle;
    cancelled: boolean;
    finished: boolean;
    actionApprovals?: { [actionCallId: string]: (allow: boolean) => void };
    budgetLevel?: string;
    budgetCheckAt?: number;
    /** The transport reported usage for this run (otherwise output is estimated from the text). */
    usageSeen?: boolean;
    /** Mode `continue`: index and text of the text part the continuation extends (`text.set` keeps that text first). */
    baseIndex?: number;
    baseText?: string;
    /** Index of the text part written by `text.set` in this run (host-driven responses). */
    setIndex?: number;
    /** Index of the reasoning part written by `reasoning.set` in this run (host-driven responses). */
    reasoningIndex?: number;
    /** Resume attempts made after the stream dropped. */
    resumes?: number;
    /** Waiting to resume a dropped stream: `onClose` of the dropped stream is ignored. */
    resuming?: boolean;
    /** Start of the current wait for the user (approval, question, plan, form or action approval), or undefined. */
    waitFrom?: number;
    /** Time the run waited for the user so far. */
    waitedMs?: number;
    /** Part of `waitedMs` after the answer text started. */
    waitedStreamMs?: number;
    /** `waitedMs` when the first token arrived. */
    waitedAtFirstMs?: number;
    /** When the answer text last grew. Timing stops here so work after the text (suggestions, a title) is not counted. */
    textEndedAt?: number;
    /** Answer text length last seen, so a rewrite of the same text does not move the clock. */
    textLength?: number;
    /** Duration the provider reported for the model turn, when it is known. */
    reportedMs?: number;
}

export interface JsonPatchOp {
    op: 'add' | 'remove' | 'replace' | 'move' | 'copy' | 'test';
    path: string;
    from?: string;
    value?: unknown;
}

/**
 * Applies an RFC 6902 patch to a copy of `doc`. Returns undefined when any operation fails (the patch is ignored).
 *
 * @param {*} doc - Document.
 * @param {JsonPatchOp[]} patch - Operations.
 * @returns {*} Patched copy or undefined.
 */
export function applyPatch(doc: unknown, patch: JsonPatchOp[]): unknown {
    let root: unknown = doc === undefined ? {} : JSON.parse(JSON.stringify(doc));
    const parse: (p: string) => string[] = (p: string): string[] =>
        p === '' ? [] : p.split('/').slice(1).map((s: string): string => s.replace(/~1/g, '/').replace(/~0/g, '~'));
    const get: (keys: string[]) => unknown = (keys: string[]): unknown => {
        let cur: unknown = root;
        for (const key of keys) {
            if (cur === null || typeof cur !== 'object' || !(key in (cur as Object))) {
                throw new Error('path');
            }
            cur = (cur as { [key: string]: unknown })[key as string];
        }
        return cur;
    };
    const parentOf: (keys: string[]) => { [k: string]: unknown } = (keys: string[]): { [k: string]: unknown } => {
        const part: unknown = get(keys.slice(0, -1));
        if (part === null || typeof part !== 'object') {
            throw new Error('path');
        }
        return part as { [k: string]: unknown };
    };
    const put: (keys: string[], value: unknown, insert: boolean) => void = (keys: string[], value: unknown, insert: boolean): void => {
        if (!keys.length) {
            root = value;
            return;
        }
        const part2: { [k: string]: unknown } = parentOf(keys);
        const text: string = keys[keys.length - 1];
        if (Array.isArray(part2)) {
            const index: number = text === '-' ? part2.length : +text;
            if (isNaN(index) || index < 0 || index > part2.length) {
                throw new Error('index');
            }
            (part2 as unknown[]).splice(index, insert ? 0 : 1, value);
        } else {
            if (!insert && !(text in part2)) {
                throw new Error('path');
            }
            part2[text as string] = value;
        }
    };
    const remove: (keys: string[]) => unknown = (keys: string[]): unknown => {
        const part3: { [k: string]: unknown } = parentOf(keys);
        const text2: string = keys[keys.length - 1];
        if (!(text2 in part3)) {
            throw new Error('path');
        }
        const value2: unknown = part3[text2 as string];
        if (Array.isArray(part3)) {
            (part3 as unknown[]).splice(+text2, 1);
        } else {
            delete part3[text2 as string];
        }
        return value2;
    };
    try {
        for (const op of patch || []) {
            const keys: string[] = parse(op.path);
            switch (op.op) {
            case 'add': put(keys, op.value, true); break;
            case 'replace': put(keys, op.value, false); break;
            case 'remove': remove(keys); break;
            case 'move': put(keys, remove(parse(op.from)), true); break;
            case 'copy': put(keys, JSON.parse(JSON.stringify(get(parse(op.from)))), true); break;
            case 'test':
                if (JSON.stringify(get(keys)) !== JSON.stringify(op.value)) {
                    throw new Error('test');
                }
                break;
            default: throw new Error('op');
            }
        }
    } catch (e) {
        return undefined;
    }
    return root;
}

/** Longest quote kept with a prompt (characters); longer selections are shortened and end with "…". */
export const QUOTE_MAX_CHARS: number = 800;

/** Text files up to this size are read when attached, to find sensitive data. */
export const TEXT_SCAN_MAX_BYTES: number = 2097152;

/** Recently uploaded files offered in the @ menu. */
export const RECENT_FILES_MAX: number = 10;

/**
 * Valid composer tool ids: duplicates removed, `exclusiveWith` applied (later entries win) and, when the configuration
 * lists composer tools, unknown ids dropped.
 *
 * @param {string[]} ids - Tool ids.
 * @param {Config} config - Configuration.
 * @returns {string[]} Tool ids.
 */
export function normalizeTools(
    ids: string[], config: Config
): string[] {
    const defs: ComposerTool[] = (config && config.composerTools) || [];
    const def: (id: string) => ComposerTool = (id: string): ComposerTool =>
        defs.filter((x: ComposerTool): boolean => x.id === id)[0];
    let out: string[] = [];
    for (const id of ids || []) {
        if (!id || (defs.length && !def(id))) {
            continue;
        }
        const data: ComposerTool = def(id);
        out = out.filter((x: string): boolean => x !== id && !(data && (data.exclusiveWith || []).indexOf(x) > -1) &&
            !((def(x) || {} as ComposerTool).exclusiveWith || []).some((y: string): boolean => y === id));
        out.push(id);
    }
    return out;
}

/**
 * Prefixes every line of a quote with "> " (Markdown block quote), as sent to the model.
 *
 * @param {string} quote - Quote.
 * @returns {string} Block quote.
 */
export function quoteBlock(quote: string): string {
    return String(quote || '').split('\n').map((l: string): string => '> ' + l).join('\n');
}

/**
 * Shortens a quote to `QUOTE_MAX_CHARS`, ending it with "…".
 *
 * @param {string} text - Quote.
 * @returns {Object} Quote and whether it was shortened.
 */
export function trimQuote(text: string): { text: string; trimmed: boolean } {
    const text3: string = String(text || '').trim();
    if (text3.length <= QUOTE_MAX_CHARS) {
        return { text: text3, trimmed: false };
    }
    return { text: text3.slice(0, QUOTE_MAX_CHARS - 1).replace(/\s+$/, '') + '…', trimmed: true };
}

const EMPTY_COMPOSER: ComposerState = { segments: [], attachedFiles: [], quote: null, tools: [], sensitive: [] };

/**
 * Headless runtime. One instance per AIAssistView.
 */
export class Runtime {
    private state: RuntimeState;
    private listeners: RuntimeListener[] = [];
    private eventListeners: { [name: string]: EventListener[] } = {};
    private o: RuntimeOptions;
    private persistence: PersistenceAdapter;
    private active: ActiveRun = null;
    private pendingNotify: boolean = false;
    private serverConfig: Config = null;
    private draftTimer: number = 0;
    /** Prompt text set before the first draft load; applied once that load finishes so a draft cannot replace it. */
    private initialPrompt: string = '';
    /** Increases on every draft load and keystroke; a draft load that finishes later than either is ignored. */
    private draftSeq: number = 0;
    private limitTimer: number = 0;
    private disposed: boolean = false;
    private actions: { [name: string]: ActionHandler } = {};
    /** Actions of the `actions` option (`clientActions`); replaced as a whole when the option changes. */
    private optionActions: { [name: string]: ActionHandler } = {};
    /** Actions added with `registerAction`. */
    private registeredActions: { [name: string]: ActionHandler } = {};
    private actionOptions: { [name: string]: ActionOptions } = {};
    private objectUrls: string[] = [];
    /** Files of the attachedFiles in the prompt input (for retry) and which uploader stored them. */
    private uploads: { [localId: string]: { file: File; via?: 'host' | 'transport' } } = {};
    /**
     * Files of attachments with no upload route (`fileId` is the local id), kept so the host path can read them
     * (`PromptRequestEventArgs.files`). Released when the attachment is removed, its conversation is deleted or on dispose.
     */
    private heldFiles: { [fileId: string]: File } = {};
    /** Attachments removed while their upload was still running (the stored file is removed when the upload ends). */
    private removedUploads: { [localId: string]: {
        customHeaders: { name: string; value: string }[];
        customFormData: { [key: string]: Object }[];
        postRawFile: boolean;
        rawFile?: File;
    } } = {};
    /** Recently uploaded files (newest first), kept with the preferences. */
    private recentUploads: RecentFile[] = [];
    /** Model asked for while a response ran, or before the model list was known; applied afterwards. */
    private pendingModel: string = null;
    /** Connectors of the last merged configuration, before `connectorVisible` (null until the first merge). */
    private listedConnectors: Connector[] = null;
    /** Ids of listed connectors that `connectorVisible` hides now (only these are shown again; a removed one is not). */
    private hiddenConnectors: { [id: string]: boolean } = {};
    /** Number of the latest `reloadConfig` call; an older answer that arrives later is ignored. */
    private configLoadSeq: number = 0;
    /** Last conversation budget level reported per thread (raised again only when it changes). */
    private conversationBudgetLevel: { [threadId: string]: string } = {};
    /** Threads whose queue waits because their last response was stopped or failed. */
    private pausedQueues: { [threadId: string]: boolean } = {};
    /** Connectivity probe after a lost connection (`checkConnection`). */
    private probeTimer: number = 0;
    private probeAttempt: number = 0;
    /** Catching up after reconnecting: unsent prompts of every conversation go out one after another. */
    private resendPending: boolean = false;

    /** Thread commands (source spec, API reference §4). */
    public thread: {
        append: (
            input: string | Segment[],
            opts?: { tools?: string[]; attachedFiles?: Attachment[]; quote?: string; quoteSource?: string }
        ) => void;
        /** Sends an edited prompt as a new branch; false when nothing was sent (blocked or unchanged). */
        edit: (userMessageId: string, text: string) => boolean;
        reload: (assistantMessageId?: string, opts?: { model?: string }) => void;
        retry: (assistantMessageId: string) => void;
        /**
         * Sends prompts that could not be sent (offline): the earliest unsent prompt on the path of `userMessageId`; when its
         * answer completes, the unsent prompts after it follow in order. `threadId` defaults to the open conversation.
         */
        resend: (userMessageId: string, threadId?: string) => void;
        /** Continues a stopped answer, or one whose connection was lost, where it ended. */
        continue: (assistantMessageId: string) => void;
        /** Stops the running response; `reason` is reported with `runCancelled` (default `user`). */
        cancelRun: (reason?: string, event?: Event) => void;
        approve: (toolCallId: string, decision: ApprovalDecision, details?: ApprovalDetails) => void;
        /** Decides every tool call waiting for approval. */
        approveAll: (decision: ApprovalDecision) => void;
        /** Allows or denies a frontend action that asks first. */
        decideAction: (actionCallId: string, allow: boolean) => void;
        /** Answers a clarifying question (`null` skips it). */
        answer: (questionId: string, answer: QuestionAnswer | null) => void;
        /** Approves, edits or rejects a proposed plan. */
        decidePlan: (planId: string, decision: PlanDecision) => void;
        /** Submits a generated card or form. */
        submitUi: (messageId: string, uiId: string, actionId: string, values?: { [fieldId: string]: unknown }) => boolean;
        /** Accepts or rejects a proposed change. */
        decideDiff: (messageId: string, diffId: string, accept: boolean) => void;
        /** Undoes the changes made after a checkpoint. */
        restoreCheckpoint: (messageId: string, checkpointId: string) => Promise<boolean>;
        /** Rewinds to a user prompt that started a turn. `preview` changes nothing and describes what a restore would do. */
        rewind: (messageId: string, scope: 'code' | 'chat' | 'both' | 'preview', confirmComposer?: boolean) => Promise<{
            ok: boolean; later: number; hasCode: boolean; files: { path: string; added?: number; removed?: number }[];
            tooOld: number; confirmRequired?: boolean; optionsUnavailable?: boolean; composerChanged?: boolean;
            optionsAvailable?: boolean
        }>;
        /** Compresses the conversation from or up to a prompt into a summary. Calls the active model; falls back locally. */
        summarize: (messageId: string, direction: 'from' | 'upTo', instruction?: string) => Promise<boolean>;
        /** Asks the host to snapshot a file edit and records the id on the turn checkpoint. */
        recordSnapshot: (messageId: string, label: string) => Promise<string>;
        /** User prompts that started a turn, oldest first, with whether each has a tracked file snapshot. */
        checkpoints: () => { id: string; text: string; snapshotId: string; noCode: boolean; createdAt: number }[];
        /** Sends a message to the running response; returns false when the transport does not support it. */
        steer: (text: string) => boolean;
        selectBranch: (messageId: string, index: number) => void;
        /** Shows the branch that contains a message. */
        showMessage: (messageId: string) => void;
        /** Branches (leaves of the message tree) of the open conversation. */
        branches: () => BranchInfo[];
        setFeedback: (messageId: string, value: 'positive' | 'negative' | null, reasons?: string[], comment?: string) => void;
        messages: () => { id: string; role: string; content: string; status: string; model: string }[];
    };
    /** Message queue: messages sent while a response runs. */
    public queue: {
        list: (threadId?: string) => QueuedMessage[];
        remove: (id: string) => void;
        /** Moves a queued message back into the prompt input. */
        edit: (id: string) => void;
        /** Stops the running response and sends this message now. */
        sendNow: (id: string) => void;
        /** Sends this message to the running response (steering). */
        steer: (id: string) => boolean;
        /** True when the thread's queue waits because its last response was stopped or failed. */
        paused: (threadId?: string) => boolean;
        clear: (threadId?: string) => void;
    };
    /** Interaction mode and custom-agent selection. */
    public interaction: {
        get: () => RuntimeInteractionMode;
        agentId: () => string | null;
        setMode: (mode: RuntimeInteractionMode) => void;
        setAgent: (id: string) => boolean;
    };
    /** Composer commands. */
    public composer: {
        setSegments: (segments: Segment[]) => void;
        setText: (text: string) => void;
        clear: () => void;
        send: () => void;
        canSend: (threadId?: string) => boolean;
        /** True while a response runs and the prompt input can be queued (`allowQueue`). */
        canQueue: (threadId?: string) => boolean;
        addAttachments: (files: File[] | FileList) => void;
        removeAttachment: (localId: string, event?: MouseEvent) => void;
        /** Uploads a failed attachment again. */
        retryAttachment: (localId: string) => void;
        setQuote: (text: string | null, sourceMessageId?: string) => void;
        toggleTool: (toolId: string, on?: boolean) => void;
        redactNow: () => number;
    };
    /** Thread-list commands. */
    public threads: {
        list: () => (ThreadSummary & { running: boolean })[];
        create: () => string;
        switchTo: (id: string) => void;
        rename: (id: string, title: string) => void;
        pin: (id: string, pinned: boolean) => void;
        archive: (id: string, archived: boolean) => void;
        delete: (id: string) => ThreadState;
        restore: (thread: ThreadState) => void;
        deleteAll: () => void;
        setTemporary: (on: boolean) => void;
        search: (query: string) => { thread: ThreadSummary; snippet: string }[];
        /** Copies the open conversation up to a message (default: the last) into a new conversation; returns its id. */
        fork: (messageId?: string, title?: string) => string;
        /** Shows the branch banner now and creates the conversation when the next message is sent. */
        beginFork: (messageId: string) => boolean;
        /** Clears a branch that has not been created yet. */
        cancelFork: () => void;
    };
    /** Model selection. */
    /**
     * Model selection. `set` returns false for an id that is not in the model list; while a response runs, the model is
     * applied when it ends.
     */
    public model: { get: () => ModelInfo; set: (id: string) => boolean };
    /** Connector management. */
    public connectors: {
        setEnabled: (connectorId: string, enabled: boolean) => void;
        setPermission: (connectorId: string, toolId: string, permission: ToolPermission) => void;
        connect: (connectorId: string) => Promise<void>;
        /**
         * Adds a remote MCP server (`{ name, serverUrl, authorization? }`); returns its connector id, or null when the
         * `customConnectorAdd` option cancelled it (or has not decided yet).
         */
        add: (connector: { name: string; serverUrl: string; authorization?: string; description?: string }) => string;
        /** Removes a connector added with `add`. */
        remove: (connectorId: string) => void;
    };
    /** Last loaded preferences (permissions of discovered MCP tools). */
    private prefs: Preferences = {};
    /** Pending preference writes, in order. */
    private prefsQueue: Promise<void> = Promise.resolve();
    /** Whether the session permission-mode workflow is enabled (`enablePermissionMode`). */
    private permissionModeEnabled: boolean = false;
    /** Active session permission mode (`auto`, `manual`, `plan`). */
    private permissionMode: PermissionMode = 'manual';
    /** In-flight run of each open pane, keyed by thread id. */
    /** In-flight run of each open pane, keyed by thread id. */
    private paneRuns: { [threadId: string]: ActiveRun | null } = {};
    /** Composer draft of each open pane. */
    private paneComposers: { [threadId: string]: ComposerState } = {};
    /** Whether the persisted draft for a pane has finished loading. */
    private paneComposerLoaded: { [threadId: string]: boolean } = {};
    /** Queued messages of each open pane. */
    private paneQueues: { [threadId: string]: QueuedMessage[] } = {};
    /** Empty conversations that have been opened remain available in history after their pane closes. */
    private listedPaneThreads: { [threadId: string]: boolean } = {};
    /** Set when the focused thread was archived, so the next create does not reuse that empty archived chat. */
    private skipEmptyReuse: boolean = false;

    constructor(options: RuntimeOptions) {
        this.o = options;
        this.initialPrompt = options.initialPrompt || '';
        this.permissionModeEnabled = !!options.enablePermissionMode;
        this.persistence = options.persistence || new MemoryPersistence();
        this.optionActions = Object.assign({}, options.actions || {});
        this.actions = Object.assign({}, this.optionActions);
        const first: ThreadState = createThread(uid(), '');
        const threads: { [id: string]: ThreadState } = {};
        threads[first.id] = first;
        this.state = {
            config: resolveConfig(null, options.config), threads: threads, activeThreadId: first.id, run: null,
            composer: EMPTY_COMPOSER, model: '', temporary: false, online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
            limit: null, loadingThreadId: null, speakingId: null, queue: [], panes: [first.id], maxPanes: 6,
            interactionMode: 'agent', selectedAgentId: null
        };
        this.paneRuns = {};
        this.paneComposers = {};
        this.paneComposerLoaded = {};
        this.paneQueues = {};
        this.listedPaneThreads = {};
        this.paneRuns[first.id] = null;
        this.paneComposers[first.id] = this.state.composer;
        this.paneQueues[first.id] = [];
        this.state.model = this.defaultModelId(this.state.config);
        this.bindCommands();
    }

    // ------------------------------------------------------------------ store

    /**
     * Current state.
     *
     * @returns {RuntimeState} State.
     */
    public getState(): RuntimeState {
        return this.state;
    }

    /**
     * State as one pane sees it: that pane's conversation is the active one, with its own composer, queue and run.
     * A pane view reads this so it renders and sends only its own conversation.
     *
     * @param {string} threadId - Pane conversation.
     * @returns {RuntimeState} Projected state.
     */
    public paneState(threadId: string): RuntimeState {
        const run: ActiveRun = this.paneRuns[threadId as string];
        return Object.assign({}, this.state, {
            activeThreadId: threadId, temporary: false,
            composer: this.paneComposers[threadId as string] || EMPTY_COMPOSER,
            queue: (this.paneQueues[threadId as string] || this.state.queue).filter(
                (queued: QueuedMessage): boolean => queued.threadId === threadId
            ),
            run: run ? run.state : null,
            pendingFork: this.state.pendingFork && this.state.pendingFork.threadId === threadId ? this.state.pendingFork : null
        });
    }

    private runFor(threadId: string = this.state.activeThreadId): ActiveRun {
        return threadId ? this.paneRuns[threadId as string] || null : null;
    }

    /**
     * Makes one pane the focused conversation, so its composer commands and send act on it.
     *
     * @param {string} threadId - Pane conversation.
     * @returns {void}
     */
    public focusPane(threadId: string): void {
        if (!threadId || threadId === this.state.activeThreadId || !this.state.threads[threadId as string]) {
            return;
        }
        this.threads.switchTo(threadId);
    }

    /**
     * Subscribes to state changes.
     *
     * @param {RuntimeListener} fn - Listener.
     * @returns {Function} The unsubscribe function.
     */
    public subscribe(fn: RuntimeListener): () => void {
        this.listeners.push(fn);
        return (): void => {
            this.listeners = this.listeners.filter((l: RuntimeListener): boolean => l !== fn);
        };
    }

    /**
     * Subscribes to a runtime event (`*` for all).
     *
     * @param {string} name - Event name.
     * @param {EventListener} fn - Listener.
     * @returns {Function} The unsubscribe function.
     */
    public on(name: string, fn: EventListener): () => void {
        (this.eventListeners[name as string] = this.eventListeners[name as string] || []).push(fn);
        return (): void => this.off(name, fn);
    }

    /**
     * Removes an event listener.
     *
     * @param {string} name - Event name.
     * @param {EventListener} fn - Listener.
     * @returns {void}
     */
    public off(name: string, fn: EventListener): void {
        this.eventListeners[name as string] = (this.eventListeners[name as string] || [])
            .filter((f: EventListener): boolean => f !== fn);
    }

    /**
     * Emits a runtime event.
     *
     * @param {string} name - Event name.
     * @param {Object} payload - Event payload; `threadId` defaults to the active thread.
     * @returns {void}
     */
    public emit(name: string, payload?: { [key: string]: unknown }): void {
        const part: { [key: string]: unknown } = Object.assign({}, payload || {});
        if (!payload || !Object.prototype.hasOwnProperty.call(payload, 'threadId') || payload.threadId == null) {
            part.threadId = this.state.activeThreadId;
        }
        for (const callback of (this.eventListeners[name as string] || []).slice()) {
            try { callback(name, part); } catch (e) { /* listener errors never break the runtime */ }
        }
        for (const callback of (this.eventListeners['*'] || []).slice()) {
            try { callback(name, part); } catch (e) { /* idem */ }
        }
    }

    /**
     * Emits an event of a run with the run's conversation and message (also when another conversation is open).
     *
     * @param {RunState} run - Run.
     * @param {string} name - Event name.
     * @param {Object} payload - Event payload.
     * @returns {void}
     */
    private emitRun(run: RunState, name: string, payload?: { [key: string]: unknown }): void {
        this.emit(name, Object.assign({ threadId: run.threadId, messageId: run.messageId }, payload || {}));
    }

    /**
     * Localized text of the runtime (English without a translator).
     *
     * @param {string} key - String key.
     * @param {string} fallback - English text.
     * @returns {string} Text.
     */
    private tr(key: string, fallback: string): string {
        const text: string = this.o.t ? this.o.t(key) : '';
        return text && text !== key ? text : fallback;
    }

    /**
     * Title of a conversation as shown: its title, or the localized "New chat" / "Temporary chat" when it has none.
     *
     * @param {ThreadState | string} thread - Thread or thread id (default: the open conversation).
     * @returns {string} Title.
     */
    public threadTitle(thread?: ThreadState | string): string {
        const t: ThreadState = typeof thread === 'string' ? this.state.threads[thread as string] : (thread || this.activeThread());
        if (!t) {
            return '';
        }
        return t.title || (t.temporary ? this.tr('app.temporaryChat', 'Temporary chat') : this.tr('app.newChat', 'New chat'));
    }

    /**
     * Localized units for the text the runtime writes (file sizes in toasts).
     *
     * @returns {UnitFormat} Units.
     */
    private unitFormat(): UnitFormat {
        return this.o.t ? { t: this.o.t, locale: this.o.locale } : undefined;
    }

    private now(): number {
        return this.o.now ? this.o.now() : Date.now();
    }

    /**
     * Clears one pane's run. The focused pane's run is also cleared from `state.run`.
     *
     * @param {ActiveRun} active - The run that finished.
     * @returns {void}
     */
    private releaseRun(active: ActiveRun): void {
        const id: string = active.state.threadId;
        if (this.paneRuns[id as string] === active) {
            this.paneRuns[id as string] = null;
        }
        if (this.active === active) {
            this.active = this.runFor();
        }
        active.actionApprovals = {};
        const run: ActiveRun = this.runFor();
        this.set({ run: run ? run.state : null });
    }

    /**
     * Opens an existing thread in a new pane, or focuses it when it is already open.
     * A full pane set leaves the open panes unchanged.
     *
     * @param {string} threadId - Thread to open.
     * @param {string} before - Pane the drop landed beside. Omitted to append.
     * @param {string} place - `before` or `after` that pane.
     * @returns {boolean} True when a pane was added or focused.
     */
    public openPane(threadId: string, before?: string, place?: 'before' | 'after'): boolean {
        if (!threadId || !this.state.threads[threadId as string]) {
            return false;
        }
        const panes: string[] = (this.state.panes || []).slice();
        const cap: number = this.state.maxPanes || 6;
        if (!panes.length || (this.state.activeThreadId && panes.indexOf(this.state.activeThreadId) < 0 && panes.length < cap)) {
            panes.unshift(this.state.activeThreadId);
        }
        if (panes.indexOf(threadId) >= 0) {
            this.listedPaneThreads[threadId as string] = true;
            this.switchToThread(threadId, panes);
            return true;
        }
        if (panes.length >= cap) {
            return false;
        }
        // Dropped beside a pane: the pointer edge decides whether it lands before or after that pane.
        const at: number = before ? panes.indexOf(before) : -1;
        if (at >= 0) {
            panes.splice(place === 'before' ? at : at + 1, 0, threadId);
        } else {
            panes.push(threadId);
        }
        this.paneRuns[threadId as string] = this.paneRuns[threadId as string] || null;
        this.paneQueues[threadId as string] = this.paneQueues[threadId as string] || [];
        this.listedPaneThreads[threadId as string] = true;
        const focusedId: string = this.state.activeThreadId;
        const focusedComposer: ComposerState = this.state.composer;
        this.switchToThread(threadId, panes);
        // set() copies the focused composer onto the previous pane. Put that pane's text back.
        if (focusedId && focusedId !== this.state.activeThreadId) {
            this.paneComposers[focusedId as string] = focusedComposer;
        }
        return true;
    }

    private switchToThread(id: string, paneOrder?: string[]): void {
        if (!this.state.threads[id as string] || id === this.state.activeThreadId && !this.state.temporary) {
            if (paneOrder && paneOrder.join('\u0001') !== (this.state.panes || []).join('\u0001')) {
                this.set({ panes: paneOrder });
            }
            return;
        }
        const previousId: string = this.state.activeThreadId;
        const previousComposer: ComposerState = this.paneComposers[previousId as string] || this.state.composer;
        const wasTemporary: boolean = this.state.temporary;
        const storedComposer: ComposerState = this.paneComposers[id as string];
        const storedHasContent: boolean = !!storedComposer && !!(
            (storedComposer.segments && storedComposer.segments.length) || storedComposer.quote ||
            (storedComposer.tools && storedComposer.tools.length) ||
            (storedComposer.attachedFiles && storedComposer.attachedFiles.length)
        );
        const hasPaneComposer: boolean = storedHasContent;
        const needsDraftLoad: boolean = !this.paneComposerLoaded[id as string] || !storedHasContent;
        this.paneComposers[previousId as string] = previousComposer;
        if (id === this.state.activeThreadId) {
            this.drainQueue(id);
        }
        this.paneQueues[previousId as string] = this.state.queue.filter(
            (queued: QueuedMessage): boolean => queued.threadId === previousId
        );
        if (this.state.temporary) {
            this.discardTemporary();
        } else {
            this.saveDraftNow(this.state.activeThreadId);
        }
        // Compute the pane layout after any temporary discard, so a discarded temporary pane
        // (removed from state.panes by discardTemporary) is not resurrected here. The focused
        // pane slot moves to the thread being switched to.
        const focusedId: string = wasTemporary ? this.state.activeThreadId : previousId;
        const panes: string[] = paneOrder || (this.state.panes || [focusedId]).slice();
        if (panes.indexOf(id) < 0) {
            const activeIndex: number = panes.indexOf(focusedId);
            if (activeIndex >= 0) {
                panes[activeIndex as number] = id;
            }
        }
        const threadState: ThreadState = this.state.threads[id as string];
        if (threadState.archived) {
            const threadState2: ThreadState = cloneThread(threadState);
            threadState2.archived = false;
            this.writeThread(threadState2);
        }
        if (threadState.rootIds.length) {
            this.listedPaneThreads[id as string] = true;
        }
        const run: ActiveRun = this.runFor(id);
        this.set({
            activeThreadId: id, panes: panes, run: run ? run.state : null,
            composer: hasPaneComposer ? this.paneComposers[id as string] :
                Object.assign({}, EMPTY_COMPOSER, { tools: this.state.composer.tools })
        });
        if (needsDraftLoad) {
            this.loadDraft(id);
        }
        this.emit('threadSwitched', { threadId: id, title: this.threadTitle(threadState) });
        // Opening a conversation sends its queue once the focused pane has settled.
        this.drainQueue(id);
    }

    /**
     * Closes one pane. The last pane stays open. Focus moves to a remaining pane.
     *
     * @param {string} threadId - Thread whose pane closes.
     * @returns {void}
     */
    public closePane(threadId: string): void {
        const panes: string[] = (this.state.panes || [this.state.activeThreadId]).slice();
        if (panes.length < 2 || panes.indexOf(threadId) < 0) {
            return;
        }
        const title: string = this.threadTitle(threadId);
        const wasFocused: boolean = this.state.activeThreadId === threadId;
        const next: string[] = panes.filter((id: string): boolean => id !== threadId);
        const patch: Partial<RuntimeState> = { panes: next };
        if (wasFocused) {
            patch.activeThreadId = next[0];
        }
        this.set(patch);
        // A pane that was opened stays listed after it closes, once a prompt was sent in it.
        const closed: ThreadState = this.state.threads[threadId as string];
        if (closed && closed.rootIds.length) {
            this.listedPaneThreads[threadId as string] = true;
        }
        this.emit('paneClosed', { threadId: threadId, title: title });
        if (wasFocused) {
            const focused: ThreadState = this.activeThread();
            this.emit('threadSwitched', { threadId: focused.id, title: this.threadTitle(focused) });
        }
    }

    /**
     * Sets how many panes may be open. Extra panes close from the end.
     *
     * @param {number} max - Cap, at least 1.
     * @returns {void}
     */
    public setMaxPanes(max: number): void {
        const cap: number = Math.max(1, max || 6);
        let panes: string[] = (this.state.panes || [this.state.activeThreadId]).slice();
        if (panes.length > cap) {
            panes = panes.slice(0, cap);
            if (panes.indexOf(this.state.activeThreadId) < 0) {
                panes[panes.length - 1] = this.state.activeThreadId;
            }
        }
        this.set({ maxPanes: cap, panes: panes });
    }

    private set(patch: Partial<RuntimeState>, coalesce?: boolean): void {
        const previous: RuntimeState = this.state;
        const next: RuntimeState = Object.assign({}, previous, patch);
        const sameThread: boolean = !next.activeThreadId || next.activeThreadId === previous.activeThreadId;
        if (previous.activeThreadId && !sameThread) {
            this.paneQueues[previous.activeThreadId] = previous.queue.filter(
                (queued: QueuedMessage): boolean => queued.threadId === previous.activeThreadId
            );
        }
        if (previous.activeThreadId && sameThread) {
            if (Object.prototype.hasOwnProperty.call(patch, 'composer')) {
                this.paneComposers[previous.activeThreadId] = next.composer;
            }
            this.paneQueues[previous.activeThreadId] = previous.queue.filter(
                (queued: QueuedMessage): boolean => queued.threadId === previous.activeThreadId
            );
            // The focused queue is the only one projected onto state.queue. Other panes keep their own lists.
            this.paneQueues[next.activeThreadId] = next.queue.filter(
                (queued: QueuedMessage): boolean => queued.threadId === next.activeThreadId
            );
        }
        if (next.activeThreadId !== previous.activeThreadId) {
            if (!Object.prototype.hasOwnProperty.call(patch, 'queue')) {
                const carried: QueuedMessage[] = (this.paneQueues[next.activeThreadId as string] || [])
                    .concat(previous.queue.filter((queued: QueuedMessage): boolean => queued.threadId === next.activeThreadId));
                const seen: { [id: string]: boolean } = {};
                next.queue = carried.filter((queued: QueuedMessage): boolean => {
                    if (seen[queued.id]) {
                        return false;
                    }
                    seen[queued.id] = true;
                    return true;
                });
            }
            if (!Object.prototype.hasOwnProperty.call(patch, 'composer')) {
                next.composer = this.paneComposers[next.activeThreadId as string] || EMPTY_COMPOSER;
            }
            if (!Object.prototype.hasOwnProperty.call(patch, 'run')) {
                const run: ActiveRun = this.runFor(next.activeThreadId);
                next.run = run ? run.state : null;
            }
            this.active = this.runFor(next.activeThreadId);
        } else if (next.activeThreadId && Object.prototype.hasOwnProperty.call(patch, 'run') && patch.run &&
            patch.run.threadId && patch.run.threadId !== next.activeThreadId) {
            const other: RunState = patch.run;
            const held: ActiveRun = this.paneRuns[other.threadId as string];
            if (!held) {
                this.paneRuns[other.threadId as string] = { state: other, handle: null, cancelled: false, finished: false };
            }
            const focusedRun: ActiveRun = this.runFor(next.activeThreadId);
            this.active = focusedRun;
            next.run = focusedRun ? focusedRun.state : null;
        }
        this.state = next;
        if (next.activeThreadId) {
            this.paneComposers[next.activeThreadId] = next.composer;
        }
        if (Object.prototype.hasOwnProperty.call(patch, 'run') && next.activeThreadId) {
            const runState: RunState = next.run;
            const current: ActiveRun = this.paneRuns[next.activeThreadId];
            // A run update for another pane must not replace the focused pane's run.
            if (runState && runState.threadId && runState.threadId !== next.activeThreadId) {
                const held: ActiveRun = this.paneRuns[runState.threadId as string];
                if (!held) {
                    this.paneRuns[runState.threadId as string] = {
                        state: runState, handle: null, cancelled: false, finished: false
                    };
                }
                next.run = current ? current.state : null;
                this.state = next;
            } else if (runState) {
                const rid: string = runState.threadId || next.activeThreadId;
                if (!this.paneRuns[rid as string]) {
                    this.paneRuns[rid as string] = {
                        state: runState, handle: null, cancelled: false, finished: false
                    };
                }
            } else if (!runState && current && current.state && current.state.threadId === next.activeThreadId &&
                current.state !== previous.run) {
                next.run = current.state;
                this.state = next;
            } else if (!runState && current && !current.handle) {
                this.paneRuns[next.activeThreadId] = null;
            }
        }
        if (coalesce) {
            if (!this.pendingNotify) {
                this.pendingNotify = true;
                const sched: (fn: () => void) => void = this.o.schedule ||
                    (typeof requestAnimationFrame !== 'undefined' ? (fn: () => void): void => { requestAnimationFrame(fn); } :
                        (fn: () => void): void => { setTimeout(fn, 16); });
                sched((): void => {
                    this.pendingNotify = false;
                    this.notify();
                });
            }
        } else {
            this.notify();
        }
    }

    private notify(): void {
        if (this.disposed) {
            return;
        }
        const runtimeState: RuntimeState = this.state;
        for (const callback of this.listeners.slice()) {
            callback(runtimeState);
        }
    }

    /**
     * Flushes a pending coalesced notification immediately.
     *
     * @returns {void}
     */
    public flush(): void {
        if (this.pendingNotify) {
            this.pendingNotify = false;
            this.notify();
        }
    }

    // ----------------------------------------------------------------- config

    /**
     * Loads preferences, persisted threads and the server configuration.
     *
     * @returns {Promise<void>} Completes when loaded.
     */
    public async init(): Promise<void> {
        const prefs: Preferences = await this.persistence.loadPreferences();
        this.prefs = prefs || {};
        const saved: ThreadState[] = await this.persistence.loadThreads();
        if (saved.length) {
            const threads: { [id: string]: ThreadState } = Object.assign({}, this.state.threads);
            for (const t of saved) {
                const seeded: ThreadState = this.state.threads[t.id];
                if (seeded && seeded.seedHash && seeded.seedHash !== t.seedHash) {
                    // The host seeded different data for this conversation since it was stored: the new seed wins.
                    continue;
                }
                // Earlier versions stored the English placeholder; untitled conversations show the localized one.
                threads[t.id] = LEGACY_TITLES.indexOf(t.title) > -1 ? Object.assign({}, t, { title: '' }) : t;
            }
            // The empty chat created before load is not a saved conversation.
            const activeBefore: ThreadState = threads[this.state.activeThreadId];
            if (activeBefore && !activeBefore.rootIds.length && !saved.some((t: ThreadState): boolean => t.id === activeBefore.id)) {
                delete threads[activeBefore.id];
            }
            this.set({ threads: threads });
            // Resume the most recent conversation unless the host already opened one with content.
            const active: ThreadState = this.state.threads[this.state.activeThreadId];
            if (!active || !active.rootIds.length) {
                const recent: ThreadState = saved
                    .filter((t: ThreadState): boolean => !t.archived && !t.temporary && t.rootIds.length > 0)
                    .sort((a: ThreadState, b: ThreadState): number => b.updatedAt - a.updatedAt)[0];
                if (recent) {
                    this.set({ activeThreadId: recent.id });
                }
            }
        }
        // The model the user picked last time, unless the host chose one (`selectedModel` wins); the control reports it
        // (`selectedModel`, `modelChange`).
        const hostModel: boolean = !!(this.o.config && this.o.config.defaultModel);
        if (prefs && prefs.model && !hostModel && prefs.model !== this.state.model && this.modelKnown(prefs.model, this.state.config)) {
            this.set({ model: prefs.model });
            this.emit('modelChanged', { model: this.modelInfo(prefs.model).name, modelId: prefs.model, source: 'preference' });
        }
        this.restoreInteraction(prefs);
        this.recentUploads = ((prefs && (prefs as Preferences & { recentFiles?: RecentFile[] }).recentFiles) || [])
            .slice(0, RECENT_FILES_MAX);
        this.applyPreferenceOverrides(prefs);
        this.restoreInteraction(prefs);
        await this.loadDraft(this.state.activeThreadId);
        if (this.initialPrompt) {
            this.composer.setText(this.initialPrompt);
            this.initialPrompt = '';
        }
        if (this.o.transport.getConfig) {
            const waits: number[] = [0, 2000, 5000];
            for (const width of waits) {
                if (width) {
                    await new Promise<void>((r: () => void): void => { setTimeout(r, width); });
                }
                if (this.disposed) {
                    return;
                }
                try {
                    this.serverConfig = await this.o.transport.getConfig();
                    this.update(this.o.config);
                    break;
                } catch (e) {
                    if (width === 5000) {
                        this.emit('configError', { error: String(e) });
                    }
                }
            }
        }
        this.emit('ready', { config: this.state.config });
    }

    /**
     * Restores the interaction mode. An unknown custom id falls back to Agent.
     *
     * @param {Preferences} prefs - Stored preferences.
     * @returns {void}
     */
    private restoreInteraction(prefs: Preferences): void {
        if (!prefs) {
            return;
        }
        // A host interactionMode wins, the same way selectedModel wins over the stored model.
        const hostMode: boolean = !!(this.o.config && this.o.config.defaultInteractionMode);
        const mode: RuntimeInteractionMode = prefs.interactionMode === 'plan' || prefs.interactionMode === 'ask' ? prefs.interactionMode : 'agent';
        const id: string = prefs.selectedAgentId || null;
        if (!hostMode && id && this.customAgent(id)) {
            this.set({ interactionMode: 'agent', selectedAgentId: id });
            return;
        }
        if (!hostMode && (prefs.interactionMode || prefs.selectedAgentId)) {
            this.set({ interactionMode: id ? 'agent' : mode, selectedAgentId: null });
        }
    }

    /**
     * Custom agent from configuration.
     *
     * @param {string} mode - Agent mode.
     * @returns {CustomAgent} Agent, or null.
     */
    private modeItem(mode: string): CustomAgent {
        const over: CustomAgent = this.builtInOverride(mode);
        const icons: { [key: string]: string } = { agent: 'e-icons e-assist-agent-icon', ask: 'e-icons e-assist-circle-info', plan: 'e-icons e-assist-checklist' };
        const names: { [key: string]: string } = { agent: 'Agent', ask: 'Ask', plan: 'Plan' };
        return {
            id: mode,
            name: over && over.name ? over.name : (names[mode as string] || mode),
            iconCss: over && over.iconCss ? over.iconCss : (icons[mode as string] || 'e-icons e-assist-agent-icon'),
            description: over && over.description ? over.description : this.text('mode.' + mode + 'Desc', ''),
            instructions: over && over.instructions ? over.instructions : '',
            tools: over ? over.tools : undefined
        };
    }

    private modePayload(agent: CustomAgent, mode: string): { [key: string]: string } {
        const item: CustomAgent = agent || this.modeItem(mode);
        return {
            threadId: this.state.activeThreadId || '',
            agentId: item.id,
            iconCss: item.iconCss || '',
            mode: mode,
            agentMode: item.name,
            description: item.description || '',
            instructions: item.instructions || ''
        };
    }

    private builtInOverride(mode: string): CustomAgent {
        return (this.state.config.customAgents || []).filter((a: CustomAgent): boolean =>
            (a.name || '').trim().toLowerCase() === mode)[0] || null;
    }

    private customAgent(id: string): CustomAgent {
        return ((this.state.config.customAgents || []).filter((a: CustomAgent): boolean => a.id === id)[0]) || null;
    }

    /**
     * Denial reason for a tool id, or '' when the current selection allows it.
     *
     * @param {string} toolId - Tool id.
     * @returns {string} `interactionMode`, `agentTools`, or ''.
     */
    private toolDenial(toolId: string): string {
        const mode: RuntimeInteractionMode = this.state.interactionMode || 'agent';
        // Ask sends no tool request. Plan and Agent do not deny a tool here.
        if (mode === 'ask') {
            return 'interactionMode';
        }
        const id: string = this.state.selectedAgentId;
        if (!id) {
            return '';
        }
        const agent: CustomAgent = this.customAgent(id);
        const tools: string[] = agent && agent.tools ? agent.tools : [];
        // A custom agent is still Agent mode. A tool outside its list is not rendered.
        return tools.indexOf(toolId) > -1 ? '' : 'agentTools';
    }

    /**
     * True when the composer must not turn this tool on.
     *
     * @param {string} toolId - Tool id.
     * @returns {boolean} True when forbidden.
     */
    private toolForbidden(toolId: string): boolean {
        return !!this.toolDenial(toolId);
    }

    /**
     * True when the current mode denies frontend actions.
     *
     * @returns {boolean} True in Plan and Ask.
     */
    private actionDenied(): boolean {
        const mode: RuntimeInteractionMode = this.state.interactionMode || 'agent';
        // Ask does not send an action. Plan and Agent do.
        return mode === 'ask';
    }

    /**
     * True when this mode must not start a sub-agent, configured agent or custom agent.
     *
     * @returns {boolean} True in Ask and Plan.
     */
    private agentDenied(): boolean {
        const mode: RuntimeInteractionMode = this.state.interactionMode || 'agent';
        return mode === 'ask' || mode === 'plan';
    }

    private applyPreferenceOverrides(prefs: Preferences): void {
        if (!prefs) {
            return;
        }
        this.prefs = prefs;
        if (this.permissionModeEnabled && this.isValidPermissionMode(prefs.permissionMode)) {
            this.permissionMode = prefs.permissionMode;
        }
        const cfg: Config = this.state.config;
        let changed: boolean = false;
        // MCP connectors the user added are kept with the preferences; keep tokens entered in this session.
        const list: Connector[] = (cfg.connectors || []).slice();
        for (const child of prefs.customConnectors || []) {
            if (!list.some((x: Connector): boolean => x.id === child.id)) {
                list.push(Object.assign({}, child, { tools: child.tools || [], custom: true }));
                changed = true;
            }
        }
        const connectors: Connector[] = list.map((child: Connector): Connector => {
            const copy: Connector = Object.assign({}, child, { tools: child.tools.map((t: ConnectorTool): ConnectorTool =>
                Object.assign({}, t)) });
            if (prefs.connectors && prefs.connectors[child.id] !== undefined) {
                copy.enabled = prefs.connectors[child.id];
                changed = true;
            }
            for (const t of copy.tools) {
                const text: string = prefs.permissions && prefs.permissions[child.id + '.' + t.id];
                if (text) {
                    t.permission = text as ToolPermission;
                    changed = true;
                }
            }
            return copy;
        });
        if (changed) {
            this.set({ config: Object.assign({}, cfg, { connectors: connectors }) });
        }
    }

    /**
     * Asks the transport for its configuration again (`getConfig`) and re-merges it with the host configuration, as when the
     * server reports `config.changed`. Does nothing when the transport has no `getConfig`.
     *
     * @returns {void}
     */
    public reloadConfig(): void {
        if (this.o.transport.getConfig) {
            const seq: number = ++this.configLoadSeq;
            this.o.transport.getConfig().then((c: Config): void => {
                // Only the latest reload applies, whatever order the answers arrive in.
                if (this.disposed || seq !== this.configLoadSeq) {
                    return;
                }
                this.serverConfig = c;
                this.update(this.o.config);
            }).catch((): void => undefined);
        }
    }

    /**
     * Re-merges host configuration (source spec, API reference §4 `update`).
     *
     * @param {Config} hostConfig - Host configuration.
     * @returns {void}
     */
    public update(hostConfig: Config): void {
        this.o.config = hostConfig;
        const config: Config = resolveConfig(this.serverConfig, hostConfig);
        // Connectors the user added are not part of the host list; keep them (their preferences may not be saved yet).
        const custom: Connector[] = (this.state.config.connectors || []).filter((c: Connector): boolean => !!c.custom &&
            !(config.connectors || []).some((x: Connector): boolean => x.id === c.id));
        if (custom.length) {
            config.connectors = (config.connectors || []).concat(custom);
        }
        const models: ModelInfo[] = config.models || [];
        const before: string = this.state.model;
        let model: string = before;
        if (this.pendingModel && !this.runFor() && this.modelKnown(this.pendingModel, config)) {
            // A model asked for before the list was known.
            model = this.pendingModel;
            this.pendingModel = null;
        }
        if (!model || (models.length && !models.some((m: ModelInfo): boolean => m.id === model))) {
            model = this.defaultModelId(config);
        }
        if (this.pendingModel && models.length && !this.modelKnown(this.pendingModel, config)) {
            this.pendingModel = null;
        }
        this.set({ config: config, model: model });
        this.listedConnectors = config.connectors || [];
        this.hiddenConnectors = {};
        this.filterConnectors();
        if (before && model !== before) {
            this.emit('modelChanged', { model: this.modelInfo(model).name, modelId: model, source: 'config' });
        }
        // The preferences in memory include every change made since init (savePrefs keeps them current): apply them at once,
        // so a host update never brings back a removed connector or drops one that is not saved yet.
        this.applyPreferenceOverrides(this.prefs);
        // Mentions in seeded prompts that name connectors or skills of the new configuration become mentions.
        this.reparseSeeded();
    }

    /**
     * Shows or hides the connectors of the transport again with `connectorVisible` (call it when what it decides on, such
     * as the selected model, changed). Does nothing without `connectorVisible`.
     *
     * @returns {void}
     */
    public refreshConnectors(): void {
        this.filterConnectors();
    }

    /**
     * Applies `connectorVisible` to the connectors of the last merged configuration. Connectors in the current list keep
     * their current state (enabled, permissions); a connector shown again gets the stored preferences. Only a connector this
     * filter hid is shown again: one that is no longer in the list for another reason (removed by the user) stays out.
     *
     * @returns {void}
     */
    private filterConnectors(): void {
        const visible: (c: Connector) => boolean = this.o.connectorVisible;
        if (!visible || !this.listedConnectors) {
            return;
        }
        const ids: (list: Connector[]) => { [id: string]: boolean } = (list: Connector[]): { [id: string]: boolean } => {
            const out: { [id: string]: boolean } = {};
            for (const child of list || []) {
                out[child.id] = true;
            }
            return out;
        };
        const fromTransport: { [id: string]: boolean } = ids(this.serverConfig && this.serverConfig.connectors);
        const fromHost: { [id: string]: boolean } = ids(this.o.config && this.o.config.connectors);
        const cfg: Config = this.state.config;
        const current: Connector[] = cfg.connectors || [];
        const listed: { [id: string]: boolean } = ids(this.listedConnectors);
        const next: Connector[] = [];
        for (const child2 of this.listedConnectors) {
            const now: Connector = current.filter((x: Connector): boolean => x.id === child2.id)[0];
            const show: boolean = !!child2.custom || !fromTransport[child2.id] || fromHost[child2.id] || visible(child2);
            if (show && now) {
                next.push(now);
                delete this.hiddenConnectors[child2.id];
            } else if (show && this.hiddenConnectors[child2.id]) {
                next.push(child2);
                delete this.hiddenConnectors[child2.id];
            } else if (!show && now) {
                this.hiddenConnectors[child2.id] = true;
            }
        }
        // Connectors added after the merge (by the user) stay.
        for (const child3 of current) {
            if (!listed[child3.id]) {
                next.push(child3);
            }
        }
        const same: boolean = next.length === current.length &&
            next.every((child3: Connector, i: number): boolean => child3.id === current[i as number].id);
        if (same) {
            return;
        }
        this.set({ config: Object.assign({}, cfg, { connectors: next }) });
        this.applyPreferenceOverrides(this.prefs);
    }

    /**
     * Updates runtime options that do not need a new runtime.
     *
     * @param {Partial<RuntimeOptions>} options - Options to merge.
     * @returns {void}
     */
    public setOptions(options: Partial<RuntimeOptions>): void {
        this.o = Object.assign({}, this.o, options);
        if (options.enablePermissionMode !== undefined) {
            this.setPermissionModeEnabled(options.enablePermissionMode);
        }
        if (options.actions) {
            // The option is the full set of option-defined actions: names it no longer has are removed. Actions added with
            // `registerAction` are kept (and take precedence).
            this.optionActions = Object.assign({}, options.actions);
            this.actions = Object.assign({}, this.optionActions, this.registeredActions);
        }
    }

    /**
     * True when the model id is in the model list (or when there is no list to check against).
     *
     * @param {string} id - Model id.
     * @param {Config} config - Configuration.
     * @returns {boolean} Known.
     */
    private modelKnown(id: string, config: Config): boolean {
        const models: ModelInfo[] = (config && config.models) || [];
        return !!id && (!models.length || models.some((m: ModelInfo): boolean => m.id === id));
    }

    /**
     * Recently uploaded files (newest first) followed by `config.recentFiles`, without duplicates.
     *
     * @returns {RecentFile[]} Files.
     */
    public recentFiles(): RecentFile[] {
        const out: RecentFile[] = [];
        for (const flag of this.recentUploads.concat(this.state.config.recentFiles || [])) {
            if (flag && flag.id && !out.some((x: RecentFile): boolean => x.id === flag.id)) {
                out.push(flag);
            }
        }
        return out;
    }

    private defaultModelId(config: Config): string {
        const models: ModelInfo[] = config.models || [];
        return config.defaultModel || (models[0] ? models[0].id : '');
    }

    /**
     * Registers a frontend action handler (AV-TOOL-09).
     *
     * @param {string} name - Action name.
     * @param {ActionHandler} handler - Handler.
     * @param {ActionOptions} options - `requireApproval` asks the user before the action runs.
     * @returns {Function} Removes the handler.
     */
    public registerAction(name: string, handler: ActionHandler, options?: ActionOptions): () => void {
        this.registeredActions[name as string] = handler;
        this.actions[name as string] = handler;
        if (options) {
            this.actionOptions[name as string] = options;
        } else {
            delete this.actionOptions[name as string];
        }
        return (): void => {
            if (this.registeredActions[name as string] !== handler) {
                return;
            }
            delete this.registeredActions[name as string];
            delete this.actionOptions[name as string];
            // An action of the same name from the `actions` option takes over again.
            if (this.optionActions[name as string]) {
                this.actions[name as string] = this.optionActions[name as string];
            } else {
                delete this.actions[name as string];
            }
        };
    }

    /**
     * Tokens and cost of a conversation (open version).
     *
     * @param {string} threadId - Thread id (default: the open conversation).
     * @returns {ConversationUsage} Totals.
     */
    public conversationUsage(threadId?: string): ConversationUsage {
        return conversationUsage(this.path(threadId), (id: string): ModelInfo => this.modelInfo(id));
    }

    /**
     * State of the conversation token and cost limits (`config.budget`).
     *
     * @param {string} threadId - Thread id (default: the open conversation).
     * @returns {BudgetCheck} The most severe limit, or null when none is set.
     */
    public budgetStatus(threadId?: string): BudgetCheck {
        return checkConversation(this.state.config.budget, this.conversationUsage(threadId));
    }

    /**
     * True when the transport accepts messages for the running response (steering).
     *
     * @returns {boolean} Steering available.
     */
    public canSteer(): boolean {
        const run: RunState = this.runFor() && this.runFor().state;
        const tr: Transport = this.o.transport;
        if (!run || !run.runId || !tr.steer) {
            return false;
        }
        const features: Config['features'] = this.state.config.features || {};
        return tr.acceptsSteering ? tr.acceptsSteering(run.runId) : !!features.steering;
    }

    // ---------------------------------------------------------------- helpers

    /**
     * Active thread.
     *
     * @returns {ThreadState} Thread.
     */
    public activeThread(): ThreadState {
        return this.state.threads[this.state.activeThreadId];
    }

    /**
     * Active path of a thread (default: active thread).
     *
     * @param {string} threadId - Thread id.
     * @returns {MessageNode[]} Messages on the active path.
     */
    public path(threadId?: string): MessageNode[] {
        return activePath(this.state.threads[threadId || this.state.activeThreadId]);
    }

    /**
     * User prompts that started a turn, oldest first.
     *
     * @returns {{ id: string, text: string, snapshotId: string, noCode: boolean }[]} Points.
     */
    private turnCheckpoints(): { id: string; text: string; snapshotId: string; noCode: boolean; createdAt: number }[] {
        const out: { id: string; text: string; snapshotId: string; noCode: boolean; createdAt: number }[] = [];
        this.path().forEach((n: MessageNode): void => {
            if (n.role !== 'user') {
                return;
            }
            const cp: CheckpointPart = this.findPart(n.parts, (p: MessagePart): boolean => p.type === 'checkpoint') as CheckpointPart;
            out.push({
                id: n.id, text: messageText(n), snapshotId: cp && cp.status !== 'unavailable' ? cp.checkpointId : '',
                noCode: !!(cp && cp.label === 'no-code'), createdAt: n.createdAt
            });
        });
        return out;
    }

    /**
     * Records a host snapshot id on the user prompt that started the current turn. Keeps the newest 100.
     *
     * @param {string} messageId - User message id.
     * @param {string} label - What was edited.
     * @returns {Promise<string>} Snapshot id, or empty when the host has no hook.
     */
    private recordSnapshot(messageId: string, label: string): Promise<string> {
        const hook: (label: string) => Promise<string | { id: string; files?: { path: string }[] }> = this.o.transport.checkpointCreate;
        if (!hook) {
            return Promise.resolve('');
        }
        return Promise.resolve().then((): Promise<string | { id: string; files?: { path: string }[] }> => hook(label))
            .then((result: string | { id: string; files?: { path: string }[] }): string => {
                const id: string = result && typeof result === 'object' ? result.id : String(result || '');
                if (id) {
                    this.stampSnapshot(messageId, id, result && typeof result === 'object' ? result.files : undefined);
                }
                return id || '';
            }, (): string => '');
    }

    private currentTurnOptions(): TurnOptions {
        return {
            model: this.state.model,
            interactionMode: this.state.interactionMode || 'agent',
            selectedAgentId: this.state.selectedAgentId || null,
            permissionMode: this.permissionModeEnabled ? this.permissionMode : undefined
        };
    }

    /**
     * Writes the snapshot id onto the turn's checkpoint part, creating one when missing.
     *
     * @param {string} messageId - User message id.
     * @param {string} snapshotId - Host snapshot id.
     * @param {object[]} [files] - Files the host restored.
     * @returns {void}
     */
    private stampSnapshot(messageId: string, snapshotId: string, files?: { path: string; added?: number; removed?: number }[]): void {
        const threadState: ThreadState = this.activeThread();
        const messageNode: MessageNode = threadState.messages[messageId as string];
        if (!messageNode) {
            return;
        }
        this.updateMessage(threadState.id, messageId, (x: MessageNode): void => {
            x.parts = x.parts || [];
            const cp: CheckpointPart = this.findPart(x.parts, (p: MessagePart): boolean => p.type === 'checkpoint') as CheckpointPart;
            if (cp) {
                cp.checkpointId = snapshotId;
                cp.status = 'available';
                cp.label = '';
                if (files !== undefined) {
                    cp.files = files;
                }
            } else {
                const added: CheckpointPart = { type: 'checkpoint', checkpointId: snapshotId, status: 'available', label: '', createdAt: Date.now() };
                if (files !== undefined) {
                    added.files = files;
                }
                x.parts.push(added);
            }
        });
        this.trimSnapshots(threadState.id);
        this.persist(threadState.id);
    }

    /**
     * Drops snapshot ids older than the newest 100 so code restore hides for them.
     *
     * @param {string} threadId - Thread.
     * @returns {void}
     */
    private trimSnapshots(threadId: string): void {
        const points: MessageNode[] = activePath(this.state.threads[threadId as string])
            .filter((n: MessageNode): boolean => n.role === 'user' && !!this.findPart(n.parts, (p: MessagePart): boolean =>
                p.type === 'checkpoint' && (p as CheckpointPart).status === 'available'));
        points.slice(0, Math.max(0, points.length - 100)).forEach((n: MessageNode): void => {
            this.updateMessage(threadId, n.id, (x: MessageNode): void => {
                this.patchPart(x.parts, (p: MessagePart): boolean => p.type === 'checkpoint', { status: 'unavailable' });
            });
        });
    }

    /**
     * Rewinds to a user prompt. Chat drops later messages; code asks the host to restore the snapshot.
     *
     * @param {string} messageId - User message id.
     * @param {'code' | 'chat' | 'both' | 'preview'} scope - What to restore. Preview changes nothing.
     * @param {boolean} [confirmComposer] - Replace a changed composer after the user confirms.
     * @returns {Promise<object>} Whether the restore succeeded, and what it would change.
     */
    private rewindTo(messageId: string, scope: 'code' | 'chat' | 'both' | 'preview', confirmComposer?: boolean): Promise<{
        ok: boolean; later: number; hasCode: boolean; files: { path: string; added?: number; removed?: number }[];
        tooOld: number; confirmRequired?: boolean; optionsUnavailable?: boolean; composerChanged?: boolean;
        optionsAvailable?: boolean
    }> {
        const info: { later: number; hasCode: boolean; files: { path: string; added?: number; removed?: number }[];
            tooOld: number; composerChanged: boolean; optionsAvailable: boolean } =
            this.previewRewind(messageId);
        if (scope === 'preview') {
            return Promise.resolve(Object.assign({ ok: false }, info));
        }
        const threadState: ThreadState = this.activeThread();
        if (this.runFor(threadState.id)) {
            this.blocked('toast.waitForResponse');
            return Promise.resolve(Object.assign({ ok: false }, info));
        }
        const path: MessageNode[] = activePath(threadState);
        const at: number = path.map((n: MessageNode): string => n.id).indexOf(messageId);
        if (at < 0) {
            return Promise.resolve(Object.assign({ ok: false }, info));
        }
        if (scope !== 'code' && !info.optionsAvailable) {
            return Promise.resolve(Object.assign({ ok: false, optionsUnavailable: true }, info));
        }
        if (scope !== 'code' && info.composerChanged && !confirmComposer) {
            return Promise.resolve(Object.assign({ ok: false, confirmRequired: true }, info));
        }
        const code: Promise<boolean> = scope === 'chat' ? Promise.resolve(true) : this.restoreTurnCode(messageId);
        return code.then((restored: boolean): { ok: boolean; later: number; hasCode: boolean;
            files: { path: string; added?: number; removed?: number }[]; tooOld: number; composerChanged: boolean;
            optionsAvailable: boolean; optionsUnavailable?: boolean } => {
            if (scope !== 'code' && (scope === 'chat' || restored)) {
                if (!this.restoreTurnComposer(messageId)) {
                    return Object.assign({ ok: false, optionsUnavailable: true }, info);
                }
                this.truncateBefore(threadState.id, messageId);
            }
            return Object.assign({ ok: scope === 'chat' || restored }, info);
        });
    }

    /**
     * Describes a rewind without changing anything.
     *
     * @param {string} messageId - User message id.
     * @returns {{ later: number, hasCode: boolean, files: object[], tooOld: number }} What a restore would do.
     */
    private previewRewind(messageId: string): {
        later: number; hasCode: boolean; files: { path: string; added?: number; removed?: number }[];
        tooOld: number; composerChanged: boolean; optionsAvailable: boolean
    } {
        const path: MessageNode[] = activePath(this.activeThread());
        const at: number = path.map((n: MessageNode): string => n.id).indexOf(messageId);
        const later: number = at < 0 ? 0 : path.slice(at + 1).filter((n: MessageNode): boolean => n.role === 'user').length;
        const m: MessageNode = at < 0 ? null : path[at as number];
        const cp: CheckpointPart = m ? this.findPart(m.parts, (p: MessagePart): boolean => p.type === 'checkpoint') as CheckpointPart : null;
        const hasCode: boolean = !!(cp && cp.status === 'available' && cp.checkpointId);
        const listed: { path: string; added?: number; removed?: number }[] = cp && cp.files !== undefined ? cp.files :
            (hasCode && this.o.transport.checkpointFiles ? this.o.transport.checkpointFiles(cp.checkpointId) : []);
        const tooOld: number = path.filter((n: MessageNode): boolean => {
            const part: CheckpointPart = this.findPart(n.parts, (p: MessagePart): boolean => p.type === 'checkpoint') as CheckpointPart;
            return n.role === 'user' && !!part && part.status === 'unavailable';
        }).length;
        const options: TurnOptions = m ? this.turnOptions(m) : {};
        return {
            later: later, hasCode: hasCode, files: listed || [], tooOld: tooOld,
            composerChanged: !!m && this.composerRestoreChanged(m, options),
            optionsAvailable: !!m && this.canRestoreTurnOptions(options)
        };
    }

    private turnOptions(message: MessageNode): TurnOptions {
        const options: TurnOptions = Object.assign({}, message.turnOptions || {});
        if (!options.model) {
            const answer: MessageNode = (message.childIds || []).map((id: string): MessageNode =>
                this.activeThread().messages[id as string]).filter((node: MessageNode): boolean => node && node.role === 'assistant')[0];
            if (answer && answer.model) {
                options.model = answer.model;
            }
        }
        return options;
    }

    private canRestoreTurnOptions(options: TurnOptions): boolean {
        if (options.model && !this.modelKnown(options.model, this.state.config)) {
            return false;
        }
        if (options.selectedAgentId && !this.customAgent(options.selectedAgentId)) {
            return false;
        }
        if (options.interactionMode && options.interactionMode !== 'agent' && options.interactionMode !== 'plan' &&
            options.interactionMode !== 'ask') {
            return false;
        }
        return !options.permissionMode || (this.permissionModeEnabled && this.isValidPermissionMode(options.permissionMode));
    }

    private composerRestoreChanged(message: MessageNode, options: TurnOptions): boolean {
        const current: ComposerState = this.state.composer;
        const attachmentKey: (items: Attachment[]) => string = (items: Attachment[]): string =>
            JSON.stringify((items || []).map((item: Attachment): string[] =>
                [item.fileId || item.localId, item.name, String(item.size)]));
        const tools: string[] = normalizeTools(message.tools || [], this.state.config);
        const quote: string = message.quote || null;
        return attachmentKey(current.attachedFiles) !== attachmentKey(message.attachedFiles || []) ||
            JSON.stringify(current.tools || []) !== JSON.stringify(tools) || current.quote !== quote ||
            (current.quote && current.quoteSource || null) !== (quote && message.quoteSource || null) ||
            (!!segmentsText(current.segments || []).trim() &&
                JSON.stringify(current.segments || []) !== JSON.stringify(message.segments || [])) ||
            (!!options.model && options.model !== this.state.model) ||
            (!!options.interactionMode && options.interactionMode !== this.interaction.get()) ||
            (options.selectedAgentId !== undefined && options.selectedAgentId !== this.interaction.agentId()) ||
            (!!options.permissionMode && options.permissionMode !== this.permissionMode);
    }

    private restoreTurnComposer(messageId: string): boolean {
        const thread: ThreadState = this.activeThread();
        const message: MessageNode = thread.messages[messageId as string];
        if (!message) {
            return false;
        }
        const options: TurnOptions = this.turnOptions(message);
        if (!this.canRestoreTurnOptions(options)) {
            return false;
        }
        if (options.model && !this.model.set(options.model)) {
            return false;
        }
        if (options.selectedAgentId) {
            if (!this.interaction.setAgent(options.selectedAgentId)) {
                return false;
            }
        } else if (options.interactionMode) {
            this.interaction.setMode(options.interactionMode);
        }
        if (options.permissionMode && !this.setPermissionMode(options.permissionMode)) {
            return false;
        }
        const current: ComposerState = this.state.composer;
        const attachmentKey: (items: Attachment[]) => string = (items: Attachment[]): string =>
            JSON.stringify((items || []).map((item: Attachment): string[] =>
                [item.fileId || item.localId, item.name, String(item.size)]));
        const replaceAttachments: boolean = attachmentKey(current.attachedFiles) !== attachmentKey(message.attachedFiles || []);
        let attachments: Attachment[] = current.attachedFiles;
        if (replaceAttachments) {
            this.forgetUploads(current.attachedFiles, true);
            attachments = (message.attachedFiles || []).map((item: Attachment): Attachment =>
                Object.assign({}, item, { localId: uid(), thumbnailUrl: undefined,
                    sensitive: item.sensitive ? item.sensitive.slice() : undefined }));
        }
        const quote: string = message.quote || null;
        this.set({ composer: Object.assign({}, current, {
            segments: (message.segments || []).map((segment: Segment): Segment => Object.assign({}, segment)),
            attachedFiles: attachments,
            tools: normalizeTools(message.tools || [], this.state.config),
            quote: quote,
            quoteSource: quote ? message.quoteSource || null : null,
            sensitive: scanSegments(message.segments || [], [quote])
        }) });
        this.emit('composerSet', { threadId: thread.id });
        this.scheduleDraft();
        this.revokeUrls();
        return true;
    }

    /**
     * Restores the snapshot recorded on a turn, through the existing restore hook.
     *
     * @param {string} messageId - User message id.
     * @returns {Promise<boolean>} Whether the host restored it.
     */
    private restoreTurnCode(messageId: string): Promise<boolean> {
        const messageNode: MessageNode = this.activeThread().messages[messageId as string];
        const checkpoint: CheckpointPart = messageNode ? this.findPart(messageNode.parts, (p: MessagePart): boolean => p.type === 'checkpoint' &&
            (p as CheckpointPart).status === 'available') as CheckpointPart : null;
        if (!checkpoint) {
            this.blocked('toast.noFilesRestored');
            return Promise.resolve(false);
        }
        return this.thread.restoreCheckpoint(messageId, checkpoint.checkpointId);
    }

    /**
     * Drops every message after a user prompt on the active path.
     *
     * @param {string} threadId - Thread.
     * @param {string} messageId - Kept user message.
     * @returns {void}
     */
    private truncateBefore(threadId: string, messageId: string): void {
        const threadState: ThreadState = cloneThread(this.state.threads[threadId as string]);
        const node: MessageNode = threadState.messages[messageId as string];
        if (!node) {
            return;
        }
        const drop: string[] = [];
        const walk: (ids: string[]) => void = (ids: string[]): void => {
            (ids || []).forEach((id: string): void => {
                drop.push(id);
                walk(threadState.messages[id as string] ? threadState.messages[id as string].childIds : []);
            });
        };
        const earlier: MessageNode = node.parentId ? threadState.messages[node.parentId] : null;
        const discarded: string[] = earlier ? earlier.childIds.slice() : threadState.rootIds.slice();
        walk(discarded);
        drop.forEach((id: string): void => {
            delete threadState.messages[id as string];
        });
        if (earlier) {
            earlier.childIds = [];
            earlier.activeChildIndex = 0;
        } else {
            threadState.rootIds = [];
            threadState.activeRootIndex = 0;
        }
        this.writeThread(threadState);
        this.persist(threadId);
    }

    /**
     * Compresses the conversation around a prompt. The active model summarizes; a local fallback is marked.
     *
     * @param {string} messageId - User message id.
     * @param {'from' | 'upTo'} direction - From here, or up to here.
     * @param {string} instruction - Optional focus the user typed.
     * @returns {Promise<boolean>} Whether a summary was inserted.
     */
    private summarizeAt(messageId: string, direction: 'from' | 'upTo', instruction?: string): Promise<boolean> {
        const threadState: ThreadState = this.activeThread();
        const path: MessageNode[] = activePath(threadState);
        const at: number = path.map((n: MessageNode): string => n.id).indexOf(messageId);
        if (at < 0 || this.runFor(threadState.id)) {
            return Promise.resolve(false);
        }
        const span: MessageNode[] = direction === 'from' ? path.slice(at) : path.slice(0, at);
        const source: string = span.map((n: MessageNode): string => n.role + ': ' + messageText(n)).join('\n');
        const local: string = span.map((n: MessageNode): string => messageText(n)).join(' ').slice(0, 400);
        const model: (text: string, instruction: string) => Promise<string> = this.o.transport.summarize;
        const ask: Promise<string> = model ? Promise.resolve().then((): Promise<string> => model(source, instruction || '')) : Promise.reject(new Error('no model'));
        return ask.then((summary: string): boolean => {
            this.insertSummary(threadState.id, messageId, direction, summary || local, false);
            return true;
        }, (): boolean => {
            this.insertSummary(threadState.id, messageId, direction, local, true);
            return true;
        });
    }

    /**
     * Inserts the summary marker and hides the compressed messages.
     *
     * @param {string} threadId - Thread.
     * @param {string} messageId - Anchor prompt.
     * @param {'from' | 'upTo'} direction - Which side was compressed.
     * @param {string} summary - Summary text.
     * @param {boolean} fallback - True when the model was not used.
     * @returns {void}
     */
    private insertSummary(threadId: string, messageId: string, direction: 'from' | 'upTo', summary: string, fallback: boolean): void {
        const threadState: ThreadState = cloneThread(this.state.threads[threadId as string]);
        const anchor: MessageNode = threadState.messages[messageId as string];
        if (!anchor) {
            return;
        }
        const marker: MessageNode = {
            id: 'sum-' + messageId, role: 'assistant', parentId: direction === 'upTo' ? anchor.parentId : anchor.id,
            childIds: [], parts: [{ type: 'text', text: summary }], createdAt: Date.now(), status: 'complete'
        };
        (marker as { summary?: string }).summary = fallback ? 'fallback' : 'model';
        threadState.messages[marker.id] = marker;
        if (direction === 'from') {
            marker.childIds = anchor.childIds;
            anchor.childIds = [marker.id];
            anchor.activeChildIndex = 0;
        }
        this.writeThread(threadState);
        this.persist(threadId);
    }

    /**
     * Selected model info.
     *
     * @returns {ModelInfo} Model, or a fallback when the configuration lists none.
     */
    public currentModel(): ModelInfo {
        const models: ModelInfo[] = this.state.config.models || [];
        for (const node of models) {
            if (node.id === this.state.model) {
                return node;
            }
        }
        return models[0] || { id: this.state.model || 'default', name: this.state.model || 'Assistant' };
    }

    /**
     * Model info by id.
     *
     * @param {string} id - Model id.
     * @returns {ModelInfo} Model, or `{ id, name: id }` when unknown.
     */
    public modelInfo(id: string): ModelInfo {
        for (const node2 of this.state.config.models || []) {
            if (node2.id === id) {
                return node2;
            }
        }
        return { id: id, name: id };
    }

    /**
     * Connector by id.
     *
     * @param {string} id - Connector id.
     * @returns {Connector} Connector, or null.
     */
    public connector(id: string): Connector {
        for (const child of this.state.config.connectors || []) {
            if (child.id === id) {
                return child;
            }
        }
        return null;
    }

    /**
     * True while a run is active; with `threadId`, only when that conversation's response runs (another conversation may run
     * in the background).
     *
     * @param {string} threadId - Conversation id (optional).
     * @returns {boolean} Running state.
     */
    public isRunning(threadId?: string): boolean {
        if (arguments.length && !threadId) {
            return false;
        }
        if (threadId) {
            return !!this.runFor(threadId);
        }
        if (this.runFor(this.state.activeThreadId)) {
            return true;
        }
        for (const id of Object.keys(this.paneRuns)) {
            if (this.runFor(id)) {
                return true;
            }
        }
        return false;
    }

    /**
     * True when the selected model is limited (AV-RES-02).
     *
     * @returns {boolean} Limited state.
     */
    public isLimited(): boolean {
        const runtimeState: RuntimeState['limit'] = this.state.limit;
        return !!runtimeState && runtimeState.model === this.state.model;
    }

    private blocked(reason: string, args?: { [key: string]: unknown }): void {
        this.emit('blocked', { reason: reason, args: args || {} });
    }

    private writeThread(t: ThreadState, coalesce?: boolean): void {
        const threads: { [id: string]: ThreadState } = Object.assign({}, this.state.threads);
        threads[t.id] = t;
        this.set({ threads: threads }, coalesce);
    }

    private persist(threadId: string): void {
        const threadState: ThreadState = this.state.threads[threadId as string];
        if (threadState && !threadState.temporary) {
            this.persistence.saveThread(threadState);
            this.emit('threadSaved', { threadId: threadState.id, title: this.threadTitle(threadState) });
        }
    }

    /**
     * Applies `fn` to a copy of a message and writes it back.
     *
     * @param {string} threadId - Thread id.
     * @param {string} messageId - Message id.
     * @param {Function} fn - Mutates the copy.
     * @param {boolean} coalesce - Coalesces the state notification.
     * @returns {MessageNode} The updated copy, or null when the message is unknown.
     */
    private updateMessage(threadId: string, messageId: string, fn: (m: MessageNode) => void, coalesce?: boolean): MessageNode {
        const t0: ThreadState = this.state.threads[threadId as string];
        if (!t0 || !t0.messages[messageId as string]) {
            return null;
        }
        const threadState: ThreadState = cloneThread(t0);
        const messageNode: MessageNode = Object.assign({}, threadState.messages[messageId as string]);
        if (messageNode.parts) {
            messageNode.parts = messageNode.parts.slice();
        }
        fn(messageNode);
        threadState.messages[messageId as string] = messageNode;
        this.writeThread(threadState, coalesce);
        return messageNode;
    }

    /**
     * Runs `fn` on the parts an event writes to: the message parts, or the parts of the agent run named by `agentRunId`
     * (copied on write). Events of an unknown agent run go to the message.
     *
     * @param {MessageNode} m - Message copy (from `updateMessage`).
     * @param {*} agentRunId - Agent run id of the event, if any.
     * @param {Function} fn - Mutates the parts.
     * @returns {void}
     */
    private withParts(m: MessageNode, agentRunId: unknown, fn: (parts: MessagePart[]) => void): void {
        const index: number = agentRunId ? agentIndex(m.parts, agentRunId) : -1;
        if (index < 0) {
            fn(m.parts);
            return;
        }
        const item: Part = Object.assign({}, m.parts[index as number] as Part);
        item.parts = item.parts.slice();
        fn(item.parts);
        m.parts[index as number] = item;
    }

    /**
     * Replaces the first part matching `test` (also inside agent runs) with `patch` applied.
     *
     * @param {MessagePart[]} parts - Parts (mutated; agent parts are copied on write).
     * @param {Function} test - Part matcher.
     * @param {Object} patch - Fields to set.
     * @returns {boolean} True when a part was patched.
     */
    private patchPart(parts: MessagePart[], test: (p: MessagePart) => boolean, patch: Object): boolean {
        for (let index2: number = 0; index2 < parts.length; index2++) {
            const part: MessagePart = parts[index2 as number];
            if (test(part)) {
                parts[index2 as number] = Object.assign({}, part, patch) as MessagePart;
                return true;
            }
            if (part.type === 'agent') {
                const inner: MessagePart[] = (part as Part).parts.slice();
                if (this.patchPart(inner, test, patch)) {
                    parts[index2 as number] = Object.assign({}, part, { parts: inner }) as MessagePart;
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * First part matching `test`, also inside agent runs.
     *
     * @param {MessagePart[]} parts - Parts.
     * @param {Function} test - Part matcher.
     * @returns {MessagePart} The part, or null.
     */
    private findPart(parts: MessagePart[], test: (p: MessagePart) => boolean): MessagePart {
        for (const part2 of parts || []) {
            if (test(part2)) {
                return part2;
            }
            if (part2.type === 'agent') {
                const hit: MessagePart = this.findPart((part2 as Part).parts, test);
                if (hit) {
                    return hit;
                }
            }
        }
        return null;
    }


    /**
     * Parses `@Name` and `/skill` mentions against config (13 §4 `thread.append`).
     *
     * @param {string} text - Prompt text.
     * @returns {Segment[]} Text and mention segments.
     */
    public parseMentions(text: string): Segment[] {
        const cfg: Config = this.state.config;
        const names: { kind: 'connector' | 'skill' | 'file'; id: string; label: string }[] = [];
        for (const child of cfg.connectors || []) { names.push({ kind: 'connector', id: child.id, label: child.name }); }
        for (const state2 of cfg.skills || []) { names.push({ kind: 'skill', id: state2.id, label: state2.name }); }
        for (const flag of cfg.recentFiles || []) { names.push({ kind: 'file', id: flag.id, label: flag.name }); }
        names.sort((a: { label: string }, b: { label: string }): number => b.label.length - a.label.length);
        const segs: Segment[] = [];
        let buf: string = '';
        let index3: number = 0;
        while (index3 < text.length) {
            const ch: string = text[index3 as number];
            if ((ch === '@' || ch === '/') && (index3 === 0 || /\s/.test(text[index3 - 1]))) {
                const rest: string = text.slice(index3 + 1).toLowerCase();
                let hit: { kind: 'connector' | 'skill' | 'file'; id: string; label: string } = null;
                let len: number = 0;
                for (const count of names) {
                    if ((count.kind === 'skill') !== (ch === '/')) {
                        continue;
                    }
                    if (rest.indexOf(count.label.toLowerCase()) === 0) {
                        hit = count; len = count.label.length; break;
                    }
                    if (rest.indexOf(count.id.toLowerCase()) === 0 && !/\w/.test(rest[count.id.length] || '')) {
                        hit = count; len = count.id.length; break;
                    }
                }
                if (hit) {
                    if (buf) {
                        segs.push({ type: 'text', text: buf });
                    }
                    buf = '';
                    segs.push({ type: 'mention', kind: hit.kind, id: hit.id, label: hit.label });
                    index3 += 1 + len;
                    continue;
                }
            }
            buf += ch;
            index3++;
        }
        if (buf) {
            segs.push({ type: 'text', text: buf });
        }
        return segs;
    }

    private historyFor(t: ThreadState, upToId: string): HistoryEntry[] {
        const out: HistoryEntry[] = [];
        let messageNode: MessageNode = t.messages[upToId as string];
        const chain: MessageNode[] = [];
        while (messageNode) {
            chain.unshift(messageNode);
            messageNode = messageNode.parentId ? t.messages[messageNode.parentId] : null;
        }
        for (const m of chain) {
            const content: string = m.role === 'user' ? (m.quote ? quoteBlock(m.quote) + '\n\n' : '') + segmentsText(m.segments, true) :
                messageText(m);
            if (content || m.role === 'user') {
                const entry: HistoryEntry = { role: m.role, content: content };
                const files: string[] = (m.attachedFiles || []).filter((a: Attachment): boolean => !!a.fileId)
                    .map((a: Attachment): string => a.fileId);
                if (files.length) {
                    entry.attachedFiles = files;
                }
                out.push(entry);
            }
        }
        return out;
    }

    // ------------------------------------------------------------------- runs

    private startRun(threadId: string, assistantId: string, mode: RunMode, request: RunRequest): void {
        const run: RunState = {
            runId: null, threadId: threadId, messageId: assistantId, mode: mode, phase: 'requesting', startedAt: this.now(),
            firstTokenAt: null, textStartedAt: null, lastEventId: 0, pendingApprovalToolCallId: null, pendingApprovals: [],
            pendingInputId: null,
            priorTiming: null
        };
        const active: ActiveRun = { state: run, handle: null, cancelled: false, finished: false };
        if (mode === 'continue') {
            const messageNode: MessageNode = this.state.threads[threadId as string].messages[assistantId as string];
            run.priorTiming = messageNode.timing || null;
            // The continuation extends the last text part; `text.set` (host responses) keeps that text first.
            const last: MessagePart = messageNode.parts && messageNode.parts[messageNode.parts.length - 1];
            if (last && last.type === 'text') {
                active.baseIndex = messageNode.parts.length - 1;
                active.baseText = (last as TextPart).text || '';
            }
        }
        active.actionApprovals = {};
        active.budgetLevel = 'ok';
        active.budgetCheckAt = 0;
        this.paneRuns[threadId as string] = active;
        if (threadId === this.state.activeThreadId) {
            this.active = active;
            this.set({ run: run });
        } else if (this.active && this.active.state && this.active.state.threadId === this.state.activeThreadId) {
            this.set({ run: this.active.state });
        } else {
            this.active = this.runFor(this.state.activeThreadId);
            this.set({ run: this.active ? this.active.state : null });
        }
        this.emitRun(run, 'runStart', { model: this.modelInfo(request.model).name, mode: mode });
        // A transport that throws (or returns a rejected promise) fails the run instead of the caller.
        try {
            const handle: RunHandle = this.o.transport.start(request, this.runHandlers(active));
            const thenable: { then?: Function } = handle as unknown as { then?: Function };
            if (thenable && typeof thenable.then === 'function') {
                (handle as unknown as Promise<unknown>).then(null, (e: Error): void => this.transportFailed(active, e));
            }
            active.handle = handle;
        } catch (e) {
            this.transportFailed(active, e);
            return;
        }
        if (active.finished && active.handle && active.handle.abort) {
            // Stopped while the transport started (a host handler cancelled the prompt): release the request.
            this.safely('abort', (): void => active.handle.abort());
        }
    }

    /**
     * Handlers passed to the transport for a run (also for `resume`).
     *
     * @param {ActiveRun} active - Run.
     * @returns {TransportHandlers} Handlers.
     */
    private runHandlers(active: ActiveRun): TransportHandlers {
        const live: () => boolean = (): boolean =>
            this.paneRuns[active.state.threadId] === active && !active.cancelled && !active.finished;
        return {
            onEvent: (e: AaspEvent): void => {
                if (active.resuming) {
                    return;
                }
                // Follow-up suggestions arrive after the answer is finished, so the toolbar is not held for that request.
                if (!live() && !(active.finished && e.event === 'suggestions')) {
                    return;
                }
                this.reduce(active, e);
            },
            onError: (err: TransportError): void => {
                if (live() && !active.resuming && !this.resumeRun(active, err)) {
                    this.failRun(active, err);
                }
            },
            onClose: (): void => {
                if (live() && !active.resuming) {
                    // A stream that ends without `run.finished` gets the same final budget check.
                    this.checkBudget(active, true);
                    this.finishRun(active, 'complete', false);
                }
            }
        };
    }

    /**
     * Fails a run whose transport threw.
     *
     * @param {ActiveRun} active - Run.
     * @param {Error} e - Error.
     * @returns {void}
     */
    private transportFailed(active: ActiveRun, e: Error & { code?: string; status?: number }): void {
        if (this.paneRuns[active.state.threadId] !== active || active.cancelled || active.finished) {
            return;
        }
        this.emit('transportError', { method: 'start', message: e && e.message ? e.message : String(e) });
        this.failRun(active, { code: e && e.code ? String(e.code) : 'internal', message: e && e.message ? e.message : '', status: e && e.status });
    }

    /**
     * Reconnects a dropped stream through `transport.resume` (AV-RES-04), with backoff; the events after the last one received
     * continue the same answer.
     *
     * @param {ActiveRun} active - Run.
     * @param {TransportError} err - Error reported by the transport.
     * @returns {boolean} True when a resume attempt is scheduled (the error is not shown).
     */
    private resumeRun(active: ActiveRun, err: TransportError): boolean {
        const tr: Transport = this.o.transport;
        const attempt: number = active.resumes || 0;
        if (!err || err.code !== 'connection_lost' || !tr.resume || !active.state.runId || attempt >= RESUME_WAITS.length) {
            return false;
        }
        active.resumes = attempt + 1;
        active.resuming = true;
        this.emitRun(active.state, 'streamResuming', { attempt: attempt + 1 });
        window.setTimeout((): void => {
            if (this.paneRuns[active.state.threadId] !== active || active.cancelled || active.finished) {
                return;
            }
            active.resuming = false;
            try {
                active.handle = tr.resume(active.state.runId, active.state.lastEventId, this.runHandlers(active));
            } catch (e) {
                this.transportFailed(active, e);
            }
        }, RESUME_WAITS[attempt as number]);
        return true;
    }

    private setRun(active: ActiveRun, patch: Partial<RunState>, coalesce?: boolean): void {
        active.state = Object.assign({}, active.state, patch);
        if (patch.phase !== undefined || patch.firstTokenAt !== undefined) {
            this.trackWait(active);
        }
        if (this.paneRuns[active.state.threadId] === active && this.state.activeThreadId === active.state.threadId) {
            this.set({ run: active.state }, coalesce);
        } else {
            this.set({}, coalesce);
        }
    }

    /**
     * Measures the time a run waits for the user (approvals, questions, plans, blocking forms, action approvals), which the
     * response timing leaves out: durations describe the assistant's work, not how long the user took to decide.
     *
     * @param {ActiveRun} active - Active run.
     * @returns {void}
     */
    private trackWait(active: ActiveRun): void {
        const state2: RunState = active.state;
        const waiting: boolean = !active.finished && (state2.phase === 'awaiting_approval' || state2.phase === 'awaiting_input' ||
            state2.phase === 'awaiting_plan' || (state2.phase === 'awaiting_action' &&
                Object.keys(active.actionApprovals || {}).length > 0));
        const now: number = this.now();
        if (waiting && active.waitFrom === undefined) {
            active.waitFrom = now;
        } else if (!waiting && active.waitFrom !== undefined) {
            this.endWait(active, now);
        }
        if (state2.firstTokenAt !== null && active.waitedAtFirstMs === undefined) {
            active.waitedAtFirstMs = active.waitedMs || 0;
        }
    }

    /**
     * Ends the current wait for the user and adds it to the run's waiting time.
     *
     * @param {ActiveRun} active - Active run.
     * @param {number} now - Current time.
     * @returns {void}
     */
    private endWait(active: ActiveRun, now: number): void {
        if (active.waitFrom === undefined) {
            return;
        }
        const index: number = Math.max(0, now - active.waitFrom);
        active.waitedMs = (active.waitedMs || 0) + index;
        const text: number = active.state.textStartedAt;
        if (text !== null && text !== undefined && text <= active.waitFrom) {
            active.waitedStreamMs = (active.waitedStreamMs || 0) + index;
        }
        active.waitFrom = undefined;
    }

    /**
     * Reducer for one AASP event (source spec §3.2).
     *
     * @param {ActiveRun} active - Active run.
     * @param {AaspEvent} e - Event.
     * @returns {void}
     */
    private reduce(active: ActiveRun, e: AaspEvent): void {
        const run: RunState = active.state;
        const d: { [key: string]: unknown } = e.data || {};
        const now: number = this.now();
        const tid: string = run.threadId;
        const mid: string = run.messageId;
        const markFirst: (text: boolean) => void = (text: boolean): void => {
            const patch: Partial<RunState> = { phase: run.phase === 'requesting' ? 'streaming' : run.phase };
            if (run.firstTokenAt === null) {
                patch.firstTokenAt = now;
                this.emitRun(run, 'firstToken', { ms: Math.max(0, Math.round(now - run.startedAt - (active.waitedMs || 0))) });
            }
            if (text && run.textStartedAt === null) {
                patch.textStartedAt = now;
                this.emitRun(run, 'streamStart', {});
            }
            this.setRun(active, patch, true);
        };
        const grew: (len: number) => void = (len: number): void => {
            if (len > (active.textLength || 0)) {
                active.textLength = len;
                active.textEndedAt = now;
            }
        };
        this.setRun(active, { lastEventId: Math.max(run.lastEventId, e.id || 0) }, true);
        switch (e.event) {
        case 'run.started':
            this.setRun(active, { runId: String(d.runId || ''), phase: 'streaming' }, true);
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                m.status = 'running';
                if (d.model) {
                    m.model = String(d.model);
                }
                if (d.agentId) {
                    m.agentId = String(d.agentId);
                }
            }, true);
            break;
        case 'reasoning.delta': {
            markFirst(false);
            this.updateMessage(tid, mid, (m: MessageNode): void =>
                this.withParts(m, d.agentRunId, (parts: MessagePart[]): void => {
                    const last: MessagePart = parts[parts.length - 1];
                    if (last && last.type === 'reasoning' && !(last as ReasoningPart).done) {
                        parts[parts.length - 1] = Object.assign({}, last, { text: (last as ReasoningPart).text + String(d.text || '') });
                    } else {
                        parts.push({ type: 'reasoning', text: String(d.text || ''), done: false, startedAt: now } as ReasoningPart);
                    }
                }), true);
            this.checkBudget(active, false);
            break;
        }
        case 'reasoning.done':
            this.updateMessage(tid, mid, (m: MessageNode): void =>
                this.withParts(m, d.agentRunId, (parts: MessagePart[]): void => {
                    for (let index2: number = parts.length - 1; index2 >= 0; index2--) {
                        const part: MessagePart = parts[index2 as number];
                        if (part.type === 'reasoning' && !(part as ReasoningPart).done) {
                            const r: ReasoningPart = Object.assign({}, part as ReasoningPart, { done: true });
                            r.durationMs = d.durationMs !== undefined ? Number(d.durationMs) : Math.round(now - (typeof r.startedAt === 'number' ? r.startedAt : now));
                            delete r.startedAt;
                            parts[index2 as number] = r;
                            break;
                        }
                    }
                }), true);
            break;
        case 'text.delta': {
            markFirst(true);
            const added: string = String(d.text || '');
            grew((active.textLength || 0) + added.length);
            this.updateMessage(tid, mid, (m: MessageNode): void =>
                this.withParts(m, d.agentRunId, (parts: MessagePart[]): void => {
                    const last: MessagePart = parts[parts.length - 1];
                    if (last && last.type === 'text') {
                        parts[parts.length - 1] = { type: 'text', text: (last as TextPart).text + added };
                    } else {
                        parts.push({ type: 'text', text: added });
                    }
                }), true);
            this.checkBudget(active, false);
            break;
        }
        case 'text.set': {
            // EJ2 host-driven responses (`addPromptResponse`) send the full text so far: it replaces the text part this run
            // writes (also after a tool call or reasoning was added). `scope: 'last'` (providers rewriting a model turn)
            // replaces the last text part. After Continue the stopped text stays first unless the text already starts with it.
            // A rewrite of text already on screen is not a new token: it must not move the first-token or stream clocks.
            if (d.scope !== 'last') {
                markFirst(true);
            }
            const full: string = String(d.text || '');
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                const isText: (i: number) => boolean = (i: number): boolean =>
                    typeof i === 'number' && i >= 0 && !!m.parts[i as number] && m.parts[i as number].type === 'text';
                const lastIndex: number = m.parts.length - 1;
                let index: number = d.scope === 'last' ? (isText(lastIndex) ? lastIndex : -1) :
                    isText(active.setIndex) ? active.setIndex : isText(active.baseIndex) ? active.baseIndex :
                        isText(lastIndex) ? lastIndex : -1;
                const base: string = index === active.baseIndex && active.baseText ? active.baseText : '';
                const text: string = base && full.indexOf(base) !== 0 ? base + full : full;
                const html: string = typeof d.html === 'string' ? d.html : '';
                const patch: { text: string; html?: string } = { text: text };
                if (html) {
                    patch.html = html;
                } else if (index >= 0) {
                    delete (m.parts[index as number] as TextPart).html;
                }
                if (index < 0) {
                    m.parts.push(Object.assign({ type: 'text' }, patch) as TextPart);
                    index = m.parts.length - 1;
                } else {
                    m.parts[index as number] = Object.assign({}, m.parts[index as number], patch) as TextPart;
                }
                if (d.scope !== 'last') {
                    active.setIndex = index;
                }
                grew(text.length);
            }, true);
            this.checkBudget(active, false);
            break;
        }
        case 'reasoning.set': {
            // Host-driven responses send the full reasoning so far: it replaces this run's reasoning (never duplicated).
            markFirst(false);
            const text: string = String(d.text || '');
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                let index2: number = active.reasoningIndex;
                if (typeof index2 !== 'number' || !m.parts[index2 as number] || m.parts[index2 as number].type !== 'reasoning') {
                    // Reasoning that opens the response started with the request (the host reports it when it has it), so its
                    // duration is measured from the start of the run; later reasoning from when it arrives.
                    const opening: boolean = !(m.parts || []).some((p: MessagePart): boolean => p.type !== 'text' || !!(p as TextPart).text);
                    const reasoningPart: ReasoningPart = {
                        type: 'reasoning', text: text, done: false, startedAt: opening ? run.startedAt : now
                    } as ReasoningPart;
                    // Before the answer text this run wrote, so the reasoning shows above it.
                    const at: number = typeof active.setIndex === 'number' && active.setIndex !== active.baseIndex &&
                        active.setIndex < m.parts.length ? active.setIndex : m.parts.length;
                    m.parts.splice(at, 0, reasoningPart);
                    if (typeof active.setIndex === 'number' && active.setIndex >= at) {
                        active.setIndex++;
                    }
                    index2 = at;
                    active.reasoningIndex = index2;
                }
                const cur: ReasoningPart = Object.assign({}, m.parts[index2 as number] as ReasoningPart, { text: text });
                if (d.done && !cur.done) {
                    cur.done = true;
                    cur.durationMs = d.durationMs !== undefined ? Number(d.durationMs) :
                        Math.round(now - (typeof cur.startedAt === 'number' ? cur.startedAt : now));
                    delete cur.startedAt;
                }
                m.parts[index2 as number] = cur;
            }, true);
            this.checkBudget(active, false);
            break;
        }
        case 'tool.call': {
            const part: ToolPart = Object.assign({}, d as {}, { type: 'tool', status: 'running' }) as ToolPart;
            const mode: RuntimeInteractionMode = this.state.interactionMode || 'agent';
            if (part.tool === 'update_plan' && mode !== 'ask') {
                // Plan and Agent render this as the footer plan card, not a tool card.
                break;
            }
            const denied: string = this.toolDenial(part.tool);
            if (denied) {
                // The request should not have included this tool. Do not render it if it still arrives.
                this.emitRun(run, 'toolCall', { tool: part.server + '.' + part.tool, denied: denied });
                break;
            }
            const tool: ConnectorTool = this.toolInfo(part.server, part.tool);
            if (part.untrusted === undefined && tool && tool.untrusted) {
                part.untrusted = true;
            }
            if (tool && tool.destructive === true) {
                part.destructive = true;
            }
            delete (part as { agentRunId?: unknown }).agentRunId;
            this.updateMessage(tid, mid, (m: MessageNode): void =>
                this.withParts(m, d.agentRunId, (parts: MessagePart[]): void => {
                    parts.push(part);
                }), true);
            this.emitRun(run, 'toolCall', { tool: part.server + '.' + part.tool });
            break;
        }
        case 'tool.approval_required': {
            const id: string = String(d.toolCallId);
            const fromPhase: string = run.phase;
            this.patchTool(tid, mid, id, { status: 'awaiting' });
            const pending: string[] = (run.pendingApprovals || []).filter((x: string): boolean => x !== id).concat([id]);
            this.setRun(active, { phase: 'awaiting_approval', pendingApprovalToolCallId: pending[0], pendingApprovals: pending });
            const p: ToolPart = this.findTool(tid, mid, id);
            const c: Connector = p ? this.connector(p.server) : null;
            this.emitRun(run, 'approvalRequested', {
                tool: p ? p.server + '.' + p.tool : id, connector: c ? c.name : (p ? p.server : ''), toolName: p ? p.tool : '',
                toolCallId: id, destructive: !!(p && p.destructive), fromPhase: fromPhase
            });
            break;
        }
        case 'tool.result': {
            const id: string = String(d.toolCallId);
            const patch: Partial<ToolPart> = { status: (d.status as ToolPart['status']) || 'complete' };
            if (d.result !== undefined) { patch.result = d.result as ToolPart['result']; }
            if (d.error !== undefined) { patch.error = String(d.error); }
            if (d.durationMs !== undefined) { patch.durationMs = Number(d.durationMs); }
            const before: ToolPart = this.findTool(tid, mid, id);
            if (before && before.status === 'denied' && patch.status !== 'denied') {
                // The user denied the call: a producer that still reports a result does not turn it into a completed call.
                break;
            }
            this.patchTool(tid, mid, id, patch, true);
            this.releaseApproval(active, id);
            const p: ToolPart = this.findTool(tid, mid, id);
            this.emitRun(run, 'toolResult', { tool: p ? p.server + '.' + p.tool : id, ms: patch.durationMs || 0, status: patch.status });
            break;
        }
        case 'action.request':
            this.handleAction(active, d);
            break;
        case 'question': {
            markFirst(false);
            const query: QuestionPart = {
                type: 'question', questionId: String(d.questionId), header: d.header ? String(d.header) : undefined, prompt: String(d.prompt || ''),
                options: normalizeOptions(d.options), multiSelect: !!d.multiSelect, allowText: !!d.allowText,
                placeholder: d.placeholder ? String(d.placeholder) : undefined, status: 'awaiting'
            };
            this.updateMessage(tid, mid, (m: MessageNode): void => { m.parts.push(query); });
            this.holdInput(active, query.questionId);
            this.emitRun(run, 'questionAsked', { questionId: query.questionId, prompt: query.prompt, options: query.options.length });
            break;
        }
        case 'plan.update': {
            markFirst(false);
            // Ask never starts a plan. Plan and Agent keep the existing plan card above the footer.
            if ((this.state.interactionMode || 'agent') === 'ask') {
                break;
            }
            const planId: string = String(d.planId);
            const items: PlanItem[] = normalizeItems(d.items);
            const proposal: boolean = !!d.requiresApproval;
            let isNew: boolean = false;
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                const status: PlanPart['status'] = proposal ? 'proposed' : (d.status as PlanPart['status']) || planProgress(items);
                const patch: Partial<PlanPart> = { items: items, status: status, requiresApproval: proposal };
                if (d.title !== undefined) {
                    patch.title = String(d.title || '');
                }
                if (d.queuedActions !== undefined) {
                    patch.queuedActions = Array.isArray(d.queuedActions) ? (d.queuedActions as QueuedPlanAction[]).slice() : undefined;
                }
                if (!this.patchPart(m.parts, (p: MessagePart): boolean => p.type === 'plan' && (p as PlanPart).planId === planId, patch)) {
                    isNew = true;
                    m.parts.push(Object.assign({ type: 'plan', planId: planId }, patch) as PlanPart);
                }
            }, !proposal);
            const fromPhase: string = run.phase;
            if (proposal) {
                this.holdInput(active, planId);
            }
            this.emitRun(run, 'planUpdated', {
                planId: planId, title: d.title !== undefined ? String(d.title || '') : '', items: items.length, done: doneCount(items),
                proposed: proposal, created: isNew, fromPhase: fromPhase
            });
            break;
        }
        case 'plan.item': {
            const planId: string = String(d.planId);
            const itemId: string = String(d.itemId);
            let done: number = 0;
            let total: number = 0;
            let found: boolean = false;
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                const plan: PlanPart = this.findPart(m.parts, (p: MessagePart): boolean => p.type === 'plan' && (p as PlanPart).planId === planId) as PlanPart;
                if (!plan) {
                    return;
                }
                found = true;
                const items: PlanItem[] = plan.items.map((it: PlanItem): PlanItem => it.id !== itemId ? it :
                    Object.assign({}, it, { status: d.status || it.status },
                                  d.detail !== undefined ? { detail: d.detail ? String(d.detail) : undefined } : {}));
                total = items.length;
                done = doneCount(items);
                this.patchPart(m.parts, (p: MessagePart): boolean => p === plan, {
                    items: items, status: plan.status === 'proposed' || plan.status === 'rejected' ? plan.status : planProgress(items)
                });
            }, true);
            if (found) {
                this.emitRun(run, 'planUpdated', { planId: planId, itemId: itemId, status: String(d.status || ''), items: total, done: done });
            }
            break;
        }
        case 'agent.start': {
            markFirst(false);
            // Ask and Plan never render an agent card, even when agents are configured.
            if (this.agentDenied()) {
                break;
            }
            const item: Part = {
                type: 'agent', agentRunId: String(d.agentRunId), agentId: String(d.agentId || ''), task: d.task ? String(d.task) : undefined,
                status: 'running', parts: [], startedAt: now
            };
            this.updateMessage(tid, mid, (m: MessageNode): void => { m.parts.push(item); }, true);
            this.emitRun(run, 'agentStarted', { agentRunId: item.agentRunId, agentId: item.agentId, task: item.task || '' });
            break;
        }
        case 'agent.end': {
            let agentId: string = null;
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                const index: number = agentIndex(m.parts, d.agentRunId);
                if (index < 0) {
                    return;
                }
                const a: Part = Object.assign({}, m.parts[index as number] as Part);
                agentId = a.agentId;
                a.status = (d.status as Part['status']) || 'complete';
                if (d.summary !== undefined) {
                    a.summary = String(d.summary || '');
                }
                a.durationMs = Math.round(now - (a.startedAt || now));
                const inner: MessageNode = { id: '', role: 'assistant', parentId: null, childIds: [], createdAt: 0, parts: a.parts.slice() };
                this.closeOpenParts(inner, now, a.status === 'complete' ? 'complete' : 'stopped');
                a.parts = inner.parts;
                m.parts[index as number] = a;
            }, true);
            // Only for a known agent run.
            if (agentId !== null) {
                this.emitRun(run, 'agentCompleted', { agentRunId: String(d.agentRunId), agentId: agentId, status: String(d.status || 'complete') });
            }
            break;
        }
        case 'agent.handoff': {
            let from: string = null;
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                from = m.agentId || null;
                m.parts.push({ type: 'handoff', from: from || undefined, to: String(d.to), reason: d.reason ? String(d.reason) : undefined } as HandoffPart);
                m.agentId = String(d.to);
            }, true);
            this.emitRun(run, 'agentHandoff', { from: from || '', to: String(d.to), reason: String(d.reason || '') });
            break;
        }
        case 'agent.speaker':
            this.updateMessage(tid, mid, (m: MessageNode): void => { m.agentId = d.agentId ? String(d.agentId) : undefined; }, true);
            break;
        case 'ui': {
            markFirst(false);
            const userNode: UiPart = {
                type: 'ui', uiId: String(d.uiId), spec: (d.spec || { type: 'card' }) as UiPart['spec'], blocking: !!d.blocking, status: 'active'
            };
            this.updateMessage(tid, mid, (m: MessageNode): void => { m.parts.push(userNode); }, !userNode.blocking);
            if (userNode.blocking) {
                // Approvals still come first (settlePhase).
                this.holdInput(active, userNode.uiId);
            }
            this.emitRun(run, 'uiRendered', { uiId: userNode.uiId, type: userNode.spec.type, blocking: !!userNode.blocking });
            break;
        }
        case 'diff': {
            markFirst(false);
            const actionable: boolean = !!d.actionable;
            const df: DiffPart = Object.assign({}, d as {}, {
                type: 'diff', diffId: String(d.diffId), actionable: actionable,
                status: (d.status as DiffPart['status']) || (actionable ? 'proposed' : 'applied')
            }) as DiffPart;
            const waits: boolean = !!d.awaiting;
            delete (df as { agentRunId?: unknown }).agentRunId;
            delete (df as { awaiting?: unknown }).awaiting;
            this.updateMessage(tid, mid, (m: MessageNode): void =>
                this.withParts(m, d.agentRunId, (parts: MessagePart[]): void => {
                    parts.push(df);
                }), !waits);
            if (waits) {
                // The response waits for Accept or Reject (`RunSink.proposeDiff`).
                this.holdInput(active, df.diffId);
            }
            this.emitRun(run, 'diffShown', { diffId: df.diffId, path: df.path || '', actionable: actionable });
            break;
        }
        case 'checkpoint': {
            const checkpoint: CheckpointPart = {
                type: 'checkpoint', checkpointId: String(d.checkpointId), label: d.label ? String(d.label) : undefined, status: 'available', createdAt: now
            };
            this.updateMessage(tid, mid, (m: MessageNode): void => { m.parts.push(checkpoint); }, true);
            this.emitRun(run, 'checkpointCreated', { checkpointId: checkpoint.checkpointId, label: checkpoint.label || '' });
            break;
        }
        case 'steer':
            // Added by `thread.steer` when the message is sent; a server echo needs no change.
            break;
        case 'connector.tools': {
            // Tools discovered on an MCP server: keep known permissions, otherwise saved ones, otherwise ask first.
            const perms: { [key: string]: string } = (this.prefs && this.prefs.permissions) || {};
            const found: { id: string; description?: string }[] = (d.tools || []) as { id: string; description?: string }[];
            this.mapConnector(String(d.connector), (c: Connector): void => {
                c.tools = found.map((t: { id: string; description?: string }): ConnectorTool => {
                    const known: ConnectorTool = c.tools.filter((x: ConnectorTool): boolean => x.id === t.id)[0];
                    return { id: t.id, description: t.description, permission: (known && known.permission) ||
                        perms[c.id + '.' + t.id] as ToolPermission || 'ask' };
                });
            });
            break;
        }
        case 'source':
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                const list: Source[] = (m.sources || []).slice();
                const itemIndex: number = Math.max(0, Number(d.index || list.length + 1) - 1);
                list[itemIndex as number] = Object.assign({}, d) as {} as Source;
                m.sources = list;
            }, true);
            break;
        case 'file':
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                this.withParts(m, d.agentRunId, (parts: MessagePart[]): void => {
                    parts.push(Object.assign({ type: 'file' }, d) as unknown as MessagePart);
                });
            }, true);
            this.emitRun(run, 'file', { name: d.name, mimeType: d.mimeType, size: d.size });
            break;
        case 'artifact':
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                const index2: number = Number(d.partIndex);
                if (m.parts[index2 as number] && m.parts[index2 as number].type === 'text') {
                    m.parts[index2 as number] = Object.assign({}, m.parts[index2 as number], { artifact: true });
                }
            }, true);
            break;
        case 'state.snapshot': {
            const threadState: ThreadState = cloneThread(this.state.threads[tid as string]);
            threadState.sharedState = d.state;
            this.writeThread(threadState, true);
            this.emitRun(run, 'sharedState', { state: threadState.sharedState });
            break;
        }
        case 'state.delta': {
            const t0: ThreadState = this.state.threads[tid as string];
            const next: unknown = applyPatch(t0.sharedState, d.patch as JsonPatchOp[]);
            if (next !== undefined) {
                const threadState: ThreadState = cloneThread(t0);
                threadState.sharedState = next;
                this.writeThread(threadState, true);
                this.emitRun(run, 'sharedState', { state: next });
            }
            break;
        }
        case 'suggestions':
            // Accepted after the run finishes: follow-up questions are requested once the answer is already shown.
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                m.suggestions = ((d.items as string[]) || []).slice(0, MAX_SUGGESTIONS);
            }, true);
            break;
        case 'usage':
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                const userNode: Usage = {
                    inputTokens: Number(d.inputTokens || 0), cachedInputTokens: Number(d.cachedInputTokens || 0),
                    outputTokens: Number(d.outputTokens || 0), reasoningTokens: Number(d.reasoningTokens || 0)
                };
                    // The producer's tool-call count and estimate flag are kept (the run adds the count only when it is missing).
                if (d.toolCalls !== undefined && d.toolCalls !== null) {
                    userNode.toolCalls = Number(d.toolCalls) || 0;
                }
                if (d.estimated) {
                    userNode.estimated = true;
                }
                m.usage = userNode;
            }, true);
            active.usageSeen = true;
            this.checkBudget(active, true);
            break;
        case 'timing':
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                m.timing = { durationMs: Number(d.durationMs || 0), ttftMs: Number(d.ttftMs || 0), streamMs: Number(d.streamMs || 0) };
                if (d.waitMs) {
                    m.timing.waitMs = Number(d.waitMs) || 0;
                }
            }, true);
            break;
        case 'usage.limit':
            this.setLimit({ model: String(d.model || this.state.model), resetsAt: String(d.resetsAt || ''), fallbackModel: d.fallbackModel ? String(d.fallbackModel) : null });
            break;
        case 'title': {
            const threadState: ThreadState = cloneThread(this.state.threads[tid as string]);
            threadState.title = String(d.title || threadState.title);
            this.writeThread(threadState, true);
            break;
        }
        case 'redaction': {
            const messageNode: MessageNode = this.state.threads[tid as string].messages[mid as string];
            if (messageNode && messageNode.parentId) {
                this.updateMessage(tid, messageNode.parentId, (u: MessageNode): void => {
                    u.redactedCount = (u.redactedCount || 0) + Number(d.count || 0);
                }, true);
            }
            break;
        }
        case 'config.changed':
            this.reloadConfig();
            break;
        case 'error': {
            const closedAgents: Part[] = [];
            this.updateMessage(tid, mid, (m: MessageNode): void => {
                m.error = { code: String(d.code || 'internal'), message: String(d.message || ''), retryable: d.retryable !== false };
                m.status = 'error';
                this.closeOpenParts(m, now, 'error', run.pendingInputs, closedAgents);
            });
            this.emitClosedAgents(closedAgents, run);
            this.emitRun(run, 'runError', { code: String(d.code || 'internal'), message: String(d.message || ''), ms: Math.round(now - run.startedAt) });
            active.state = Object.assign({}, active.state, { errored: true } as {});
            break;
        }
        case 'run.finished': {
            if (d.durationMs !== undefined) {
                active.reportedMs = Math.max(0, Number(d.durationMs) || 0);
            }
            const status: string = String(d.status || 'complete');
            // A last check without the 250 ms throttle: a response that ended over its limit stops at the limit.
            this.checkBudget(active, true);
            this.finishRun(active, status === 'stopped' ? 'stopped' : status === 'error' ? 'error' : 'complete', !!d.canContinue);
            break;
        }
        default:
            break;
        }
    }

    private toolInfo(server: string, tool: string): ConnectorTool {
        const connector2: Connector = this.connector(server);
        if (!connector2) {
            return null;
        }
        for (const t of connector2.tools) {
            if (t.id === tool) {
                return t;
            }
        }
        return null;
    }

    private findTool(tid: string, mid: string, toolCallId: string): ToolPart {
        const m: MessageNode = this.state.threads[tid as string] && this.state.threads[tid as string].messages[mid as string];
        return this.findPart(m && m.parts, (p: MessagePart): boolean => p.type === 'tool' && (p as ToolPart).toolCallId === toolCallId) as ToolPart;
    }

    private patchTool(tid: string, mid: string, toolCallId: string, patch: Partial<ToolPart>, coalesce?: boolean): void {
        this.updateMessage(tid, mid, (m: MessageNode): void => {
            this.patchPart(m.parts, (p: MessagePart): boolean => p.type === 'tool' && (p as ToolPart).toolCallId === toolCallId, patch);
        }, coalesce);
    }

    /**
     * Phase of a run from what it still waits for: approvals first, then a question, plan or blocking interface.
     *
     * @param {ActiveRun} active - Active run.
     * @param {Partial<RunState>} patch - Changes applied before the phase is chosen.
     * @returns {void}
     */
    private settlePhase(active: ActiveRun, patch: Partial<RunState>): void {
        const next: RunState = Object.assign({}, active.state, patch);
        const pending: string[] = next.pendingApprovals || [];
        let phase: RunState['phase'] = 'streaming';
        if (pending.length) {
            phase = 'awaiting_approval';
        } else if (next.pendingInputId) {
            const m: MessageNode = this.state.threads[next.threadId].messages[next.messageId];
            const plan: boolean = !!this.findPart(m && m.parts, (p: MessagePart): boolean => p.type === 'plan' && (p as PlanPart).planId === next.pendingInputId);
            phase = plan ? 'awaiting_plan' : 'awaiting_input';
        }
        this.setRun(active, Object.assign(patch, { phase: phase, pendingApprovalToolCallId: pending[0] || null }));
    }

    /**
     * Adds a question, plan, blocking interface or proposed diff to the inputs the run waits for.
     *
     * @param {ActiveRun} active - Active run.
     * @param {string} id - Input id.
     * @returns {void}
     */
    private holdInput(active: ActiveRun, id: string): void {
        const inputs: string[] = (active.state.pendingInputs || []).filter((x: string): boolean => x !== id).concat([id]);
        this.settlePhase(active, { pendingInputs: inputs, pendingInputId: inputs[0] });
    }

    /**
     * Removes an input the run waited for (answered, decided or submitted).
     *
     * @param {ActiveRun} active - Active run.
     * @param {string} id - Input id.
     * @returns {void}
     */
    private releaseInput(active: ActiveRun, id: string): void {
        const inputs: string[] = active.state.pendingInputs || [];
        if (inputs.indexOf(id) > -1) {
            const rest: string[] = inputs.filter((x: string): boolean => x !== id);
            this.settlePhase(active, { pendingInputs: rest, pendingInputId: rest[0] || null });
        }
    }

    /**
     * Raises `agentCompleted` for agent runs that were still open when the response ended.
     *
     * @param {Part[]} closed - Agent runs closed by `closeOpenParts`.
     * @param {RunState} run - The run they belonged to.
     * @returns {void}
     */
    private emitClosedAgents(closed: Part[], run: RunState): void {
        for (const item of closed) {
            this.emitRun(run, 'agentCompleted', { agentRunId: item.agentRunId, agentId: item.agentId, status: item.status });
        }
    }

    /**
     * Removes a tool call from the pending approvals.
     *
     * @param {ActiveRun} active - Active run.
     * @param {string} toolCallId - Tool call.
     * @returns {void}
     */
    private releaseApproval(active: ActiveRun, toolCallId: string): void {
        const pending: string[] = active.state.pendingApprovals || [];
        if (pending.indexOf(toolCallId) > -1) {
            this.settlePhase(active, { pendingApprovals: pending.filter((x: string): boolean => x !== toolCallId) });
        }
    }

    /**
     * Closes parts that are still open when a run or an agent run ends.
     *
     * @param {MessageNode} m - Message copy (mutated).
     * @param {number} now - Current time.
     * @param {string} status - How the run ended: `complete` keeps plan steps as they are; `stopped` and `error` cancel open steps.
     * @param {string[]} pending - Inputs the run still waited for (a proposed diff among them is rejected).
     * @param {Part[]} closed - Receives the agent runs closed here.
     * @returns {void}
     */
    private closeOpenParts(m: MessageNode, now: number, status?: 'complete' | 'stopped' | 'error', pending?: string[], closed?: Part[]): void {
        const ended: boolean = status === 'stopped' || status === 'error';
        for (let index: number = 0; index < m.parts.length; index++) {
            const p: MessagePart = m.parts[index as number];
            if ((p.type === 'tool' || p.type === 'action') && ((p as ToolPart).status === 'running' || (p as ToolPart).status === 'awaiting')) {
                m.parts[index as number] = Object.assign({}, p, { status: 'cancelled' });
            }
            if (p.type === 'reasoning' && !(p as ReasoningPart).done) {
                const result: ReasoningPart = Object.assign({}, p as ReasoningPart, { done: true });
                result.durationMs = Math.round(now - (typeof result.startedAt === 'number' ? result.startedAt : now));
                delete result.startedAt;
                m.parts[index as number] = result;
            }
            if (p.type === 'question' && (p as QuestionPart).status === 'awaiting') {
                m.parts[index as number] = Object.assign({}, p, { status: 'cancelled' });
            }
            if (p.type === 'ui' && (p as UiPart).blocking && (p as UiPart).status === 'active') {
                m.parts[index as number] = Object.assign({}, p, { status: 'cancelled' });
            }
            if (p.type === 'plan') {
                const plan: PlanPart = p as PlanPart;
                if (plan.status === 'proposed') {
                    m.parts[index as number] = Object.assign({}, plan, { status: 'cancelled' });
                } else if (ended && (plan.status === 'active' || plan.status === 'approved')) {
                    // Every step that had not finished is cancelled.
                    m.parts[index as number] = Object.assign({}, plan, {
                        status: 'cancelled',
                        items: plan.items.map((it: PlanItem): PlanItem => it.status === 'in_progress' || it.status === 'pending' ?
                            Object.assign({}, it, { status: 'cancelled' }) : it)
                    });
                }
            }
            if (p.type === 'diff' && (p as DiffPart).status === 'proposed' && pending && pending.indexOf((p as DiffPart).diffId) > -1) {
                // The producer got `false` (RunSink.cancel), so the change was not made.
                m.parts[index as number] = Object.assign({}, p, { status: 'rejected' });
            }
            if (p.type === 'agent' && (p as Part).status === 'running') {
                const inner: MessageNode = { id: '', role: 'assistant', parentId: null, childIds: [], createdAt: 0, parts: (p as Part).parts.slice() };
                this.closeOpenParts(inner, now, status || 'stopped', pending, closed);
                const item: Part = Object.assign({}, p as Part, {
                    status: status === 'complete' ? 'complete' : 'cancelled', parts: inner.parts,
                    durationMs: Math.round(now - ((p as Part).startedAt || now))
                }) as Part;
                m.parts[index as number] = item;
                if (closed) {
                    closed.push(item);
                }
            }
        }
    }

    /**
     * Enforces the response limits of `config.budget` while a response streams; stops it at the limit.
     *
     * @param {ActiveRun} active - Active run.
     * @param {boolean} force - Check now (usage reported) instead of at most every 250 ms.
     * @returns {void}
     */
    private checkBudget(active: ActiveRun, force: boolean): void {
        const entry: Config['budget'] = this.state.config.budget;
        if (!entry || !(entry.maxResponseTokens || entry.maxResponseCost) || active.finished || active.cancelled) {
            return;
        }
        const now: number = this.now();
        if (!force && now - (active.budgetCheckAt || 0) < 250) {
            return;
        }
        active.budgetCheckAt = now;
        const run: RunState = active.state;
        const t: ThreadState = this.state.threads[run.threadId];
        const m: MessageNode = t && t.messages[run.messageId];
        if (!m) {
            return;
        }
        // Usage reported by this run counts; otherwise (also after Continue, which keeps the first run's usage) estimate from the text.
        const reported: boolean = !!m.usage && !!active.usageSeen;
        const output: number = reported ? m.usage.outputTokens + (m.usage.reasoningTokens || 0) : liveOutputTokens(m);
        const usage: Usage = reported ? m.usage : Object.assign({}, estimateUsage(t, m), { outputTokens: output, reasoningTokens: 0 });
        const check: BudgetCheck = checkResponse(entry, output, costOf(usage, this.modelInfo(m.model || this.state.model)));
        if (!check || check.level === active.budgetLevel) {
            return;
        }
        active.budgetLevel = check.level;
        if (check.level === 'warn') {
            this.emitRun(run, 'budgetWarning', { scope: 'response', kind: check.kind, used: check.used, limit: check.limit });
        } else if (check.level === 'exceeded') {
            this.emitRun(run, 'budgetExceeded', { scope: 'response', kind: check.kind, used: check.used, limit: check.limit, messageId: run.messageId });
            this.stopRun('budget', { kind: check.kind as 'tokens' | 'cost', limit: check.limit });
        }
    }

    private applyFallbacks(active: ActiveRun, m: MessageNode, now: number): void {
        const run: RunState = active.state;
        // After continue the message still holds the first run's timing (the same object): add the continued run to it.
        if (!m.timing || (run.priorTiming && m.timing === run.priorTiming)) {
            const prior: Timing = run.priorTiming;
            // Time spent waiting for the user is left out of every value and reported as `waitMs`.
            this.endWait(active, now);
            const waited: number = active.waitedMs || 0;
            // The response clock stops when the answer text stops growing. Follow-up suggestions and a title request
            // run after that and must not stretch the duration the toolbar and the thought label both show.
            // The clock stops when the answer text stops growing. A single text event has not grown past itself, so
            // it runs until the response finishes (a later token, or a reported duration, ends it earlier).
            const ended: number = active.textLength > 0 && active.textEndedAt === run.textStartedAt ? now :
                (active.textEndedAt || now);
            const measured: number = Math.max(0, Math.round(ended - run.startedAt - waited));
            // A provider can report how long the model worked. The local clock only sees the request, so the longer of
            // the two is what the thought label and the details chip both show.
            const duration: number = Math.max(measured, active.reportedMs || 0);
            const ttft: number = run.firstTokenAt !== null ?
                Math.max(0, Math.round(run.firstTokenAt - run.startedAt - (active.waitedAtFirstMs || 0))) : duration;
            const stream: number = run.textStartedAt !== null ?
                Math.max(0, Math.round(ended - run.textStartedAt - (active.waitedStreamMs || 0))) : 0;
            const wait: number = Math.round(waited) + (prior && prior.waitMs ? prior.waitMs : 0);
            m.timing = prior ? { durationMs: prior.durationMs + duration, ttftMs: prior.ttftMs, streamMs: prior.streamMs + stream } :
                { durationMs: duration, ttftMs: ttft, streamMs: stream };
            if (wait) {
                m.timing.waitMs = wait;
            }
        }
        if (!m.usage) {
            const threadState: ThreadState = this.state.threads[run.threadId];
            const probe: ThreadState = cloneThread(threadState);
            probe.messages[m.id] = m;
            m.usage = estimateUsage(probe, m);
        } else if (m.usage.toolCalls === undefined) {
            m.usage = Object.assign({}, m.usage, { toolCalls: (m.parts || []).filter((p: MessagePart): boolean => p.type === 'tool').length });
        }
    }

    private finishRun(active: ActiveRun, status: 'complete' | 'stopped' | 'error', canContinue: boolean): void {
        if (active.finished) {
            return;
        }
        active.finished = true;
        const run: RunState = active.state;
        const now: number = this.now();
        const errored: boolean = !!(run as RunState & { errored?: boolean }).errored;
        let final: MessageNode = null;
        const closedAgents: Part[] = [];
        this.updateMessage(run.threadId, run.messageId, (m: MessageNode): void => {
            m.status = errored ? 'error' : status;
            // An answer cut off by a lost connection can be continued where it ended (any transport).
            m.canContinue = canContinue || (errored && !!m.error && m.error.code === 'connection_lost' &&
                (m.parts || []).some((p: MessagePart): boolean => p.type === 'text' && !!(p as TextPart).text));
            this.closeOpenParts(m, now, errored ? 'error' : status, run.pendingInputs, closedAgents);
            this.applyFallbacks(active, m, now);
            final = m;
        });
        this.emitClosedAgents(closedAgents, run);
        this.touch(run.threadId);
        this.releaseRun(active);
        this.persist(run.threadId);
        if (!errored && final) {
            const u: Usage = final.usage;
            this.emitRun(run, 'runComplete', {
                messageId: run.messageId, ms: final.timing.durationMs, chars: messageText(final).length, input: u.inputTokens,
                cached: u.cachedInputTokens, output: u.outputTokens, reasoning: u.reasoningTokens, estimated: !!u.estimated, status: status
            });
            this.checkConversationBudget(run.threadId);
        }
        // A stopped or failed response pauses its conversation's queue; a completed one sends the next queued message
        // of the open conversation (also when the finished response belonged to another one).
        this.pausedQueues[run.threadId] = errored || status !== 'complete';
        // A limit without a known reset time ends when a response of that model completes.
        const lim: RuntimeState['limit'] = this.state.limit;
        if (!errored && status === 'complete' && lim && !lim.resetsAt && final && lim.model === final.model) {
            this.set({ limit: null });
        }
        this.applyPendingModel();
        if (!errored && status === 'complete') {
            // Prompts written offline go out in order before the message queue.
            // A background conversation keeps its queue until it is opened.
            if (!this.sendNextUnsent(run.threadId, run.messageId) && run.threadId === this.state.activeThreadId) {
                this.drainQueue(run.threadId);
            }
        } else {
            this.resendPending = false;
        }
        if (errored && final && final.error && final.error.code === 'connection_lost') {
            this.connectionLost();
        }
    }

    /**
     * Prompts on the active path of a conversation that could not be sent (offline), oldest first.
     *
     * @param {string} threadId - Thread id.
     * @returns {MessageNode[]} Unsent prompts.
     */
    private unsentPrompts(threadId: string): MessageNode[] {
        return activePath(this.state.threads[threadId as string]).filter((n: MessageNode): boolean => n.role === 'user' && n.sendStatus === 'failed');
    }

    /**
     * Sends the next unsent prompt: one written offline right after the answer that just completed, otherwise (while
     * catching up after reconnecting) the oldest unsent prompt of the open conversation, then of the other conversations.
     *
     * @param {string} threadId - Conversation of the completed answer (optional).
     * @param {string} answeredId - The completed answer (optional).
     * @returns {boolean} True when a prompt was sent.
     */
    private sendNextUnsent(threadId?: string, answeredId?: string): boolean {
        if (!this.state.online) {
            return false;
        }
        const threadState: ThreadState = threadId ? this.state.threads[threadId as string] : null;
        const answered: MessageNode = threadState && answeredId ? threadState.messages[answeredId as string] : null;
        if (answered) {
            const next: MessageNode = activePath(threadState).filter((n: MessageNode): boolean => n.parentId === answered.id)[0];
            if (next && next.role === 'user' && next.sendStatus === 'failed') {
                return this.resendIn(threadState.id, next.id);
            }
        }
        if (!this.resendPending) {
            return false;
        }
        const ids: string[] = [this.state.activeThreadId].concat(Object.keys(this.state.threads)
            .filter((id: string): boolean => id !== this.state.activeThreadId && this.unsentPrompts(id).length > 0)
            .sort((a: string, b: string): number => this.unsentPrompts(a)[0].createdAt - this.unsentPrompts(b)[0].createdAt));
        for (const id of ids) {
            const first: MessageNode = this.unsentPrompts(id)[0];
            if (first && this.resendIn(id, first.id)) {
                return true;
            }
        }
        this.resendPending = false;
        return false;
    }

    /**
     * Sends an unsent prompt (the earliest unsent prompt above it first). Prompts written offline after it move below its
     * answer, so the conversation stays in order; they follow when the answer completes.
     *
     * @param {string} threadId - Thread id.
     * @param {string} userMessageId - Unsent prompt.
     * @returns {boolean} True when the prompt was sent.
     */
    private resendIn(threadId: string, userMessageId: string): boolean {
        const t0: ThreadState = this.state.threads[threadId as string];
        let u: MessageNode = t0 ? t0.messages[userMessageId as string] : null;
        if (!u || u.role !== 'user' || u.sendStatus !== 'failed' || this.runFor(threadId)) {
            return false;
        }
        while (u.parentId && t0.messages[u.parentId] && t0.messages[u.parentId].role === 'user' && t0.messages[u.parentId].sendStatus === 'failed') {
            u = t0.messages[u.parentId];
        }
        const t: ThreadState = cloneThread(t0);
        const model: string = this.state.model;
        const messageNode: MessageNode = this.newAssistant(u.id, model);
        messageNode.createdAt = this.now();
        // Unsent prompts written after this one become children of its answer (the path stays prompt, answer, prompt…).
        const later: string[] = u.childIds.filter((id: string): boolean => t.messages[id as string] && t.messages[id as string].role === 'user' &&
            t.messages[id as string].sendStatus === 'failed');
        const activeLater: string = u.childIds[typeof u.activeChildIndex === 'number' ? u.activeChildIndex : u.childIds.length - 1];
        for (const id of later) {
            t.messages[id as string] = Object.assign({}, t.messages[id as string], { parentId: messageNode.id });
        }
        messageNode.childIds = later;
        if (later.length) {
            messageNode.activeChildIndex = Math.max(0, later.indexOf(activeLater));
        }
        t.messages[messageNode.id] = messageNode;
        const kept: string[] = u.childIds.filter((id: string): boolean => later.indexOf(id) < 0).concat([messageNode.id]);
        t.messages[u.id] = Object.assign({}, u, { sendStatus: null, childIds: kept, activeChildIndex: kept.length - 1 });
        t.updatedAt = this.now();
        this.writeThread(t);
        this.persist(t.id);
        this.emit('resend', { threadId: t.id, messageId: u.id, text: segmentsText(u.segments || [], true), tools: u.tools || [],
            mentions: (u.segments || []).filter((s: Segment): boolean => s.type === 'mention').map((s: Segment): string => s.id),
            attachedFiles: (u.attachedFiles || []).length });
        if (t.id === this.state.activeThreadId) {
            this.emit('anchor', { messageId: u.id });
        }
        this.startRun(t.id, messageNode.id, 'send', this.makeRequest(t, 'send', messageNode.id, t.messages[u.id], model));
        return true;
    }

    /**
     * A run lost its connection: with a connectivity check (`checkConnection`), the view goes offline and the check runs
     * with backoff until the service answers again (then unsent prompts and the cut-off answer go out).
     *
     * @returns {void}
     */
    private connectionLost(): void {
        if (!this.connectivityCheck() || this.disposed) {
            return;
        }
        if (this.state.online) {
            this.probeAttempt = 0;
            this.set({ online: false });
            this.emit('offline', { reason: 'connection_lost' });
        }
        this.scheduleProbe();
    }

    private connectivityCheck(): () => Promise<boolean> {
        const tr: Transport = this.o.transport;
        return this.o.checkConnection || (tr.checkConnection ? (): Promise<boolean> => tr.checkConnection() : null);
    }

    private scheduleProbe(): void {
        clearTimeout(this.probeTimer);
        const check: () => Promise<boolean> = this.connectivityCheck();
        if (!check || this.disposed || this.state.online) {
            return;
        }
        const wait: number = PROBE_WAITS[Math.min(this.probeAttempt, PROBE_WAITS.length - 1)];
        this.probeAttempt++;
        this.probeTimer = window.setTimeout((): void => {
            if (this.disposed || this.state.online) {
                return;
            }
            Promise.resolve().then((): Promise<boolean> => check()).then((ok: boolean): void => {
                if (this.disposed || this.state.online) {
                    return;
                }
                if (ok) {
                    this.setOnline(true);
                } else {
                    this.scheduleProbe();
                }
            }, (): void => this.scheduleProbe());
        }, wait);
    }

    /**
     * Applies a model picked while a response ran.
     *
     * @returns {void}
     */
    private applyPendingModel(): void {
        const id: string = this.pendingModel;
        if (id && !this.runFor() && this.modelKnown(id, this.state.config)) {
            this.pendingModel = null;
            if (id !== this.state.model) {
                this.model.set(id);
            }
        }
    }

    /**
     * Raises `budgetWarning` / `budgetExceeded` for the conversation limits after a response.
     *
     * @param {string} threadId - Thread id.
     * @returns {void}
     */
    private checkConversationBudget(threadId: string): void {
        const c: BudgetCheck = this.budgetStatus(threadId);
        const level: string = c ? c.level : 'ok';
        // Raised once per level, like the response warnings.
        if (level === (this.conversationBudgetLevel[threadId as string] || 'ok')) {
            return;
        }
        this.conversationBudgetLevel[threadId as string] = level;
        if (c && level !== 'ok') {
            this.emit(level === 'exceeded' ? 'budgetExceeded' : 'budgetWarning', { scope: 'conversation', kind: c.kind, used: c.used, limit: c.limit });
        }
    }

    /**
     * Refuses a new response when the conversation reached its token or cost limit.
     *
     * @param {string} threadId - Conversation to check. Defaults to the focused pane.
     * @returns {boolean} True when blocked.
     */
    private budgetBlocks(threadId?: string): boolean {
        const budget: BudgetCheck = this.budgetStatus(threadId);
        if (budget && budget.level === 'exceeded') {
            this.blocked('toast.budgetReached');
            this.emit('budgetExceeded', { scope: 'conversation', kind: budget.kind, used: budget.used, limit: budget.limit });
            return true;
        }
        return false;
    }

    /**
     * Sends the next queued message of a thread when no response runs (after the previous one completes).
     *
     * @param {string} threadId - Thread id.
     * @returns {void}
     */
    private queueFor(threadId: string): QueuedMessage[] {
        const seen: { [id: string]: boolean } = {};
        const out: QueuedMessage[] = [];
        const take: (list: QueuedMessage[]) => void = (list: QueuedMessage[]): void => {
            for (const query of list || []) {
                if (query.threadId === threadId && !seen[query.id]) {
                    seen[query.id] = true;
                    out.push(query);
                }
            }
        };
        take(this.paneQueues[threadId as string]);
        take(this.state.queue);
        for (const id of Object.keys(this.paneQueues)) {
            take(this.paneQueues[id as string]);
        }
        return out;
    }

    private drainQueue(threadId: string): void {
        const listed: QueuedMessage[] = this.queue.list(threadId);
        const next: QueuedMessage = listed[0];
        if (!next || this.runFor(next.threadId) || this.pausedQueues[next.threadId as string]) {
            return;
        }
        // After subscribers saw the finished response.
        setTimeout((): void => {
            if (!this.disposed && !this.runFor(next.threadId) &&
                this.queue.list(next.threadId).some((q: QueuedMessage): boolean => q.id === next.id)) {
                this.sendQueued(next);
            }
        }, 0);
    }

    private sendQueued(q: QueuedMessage): void {
        const thread: ThreadState = this.state.threads[q.threadId as string];
        if (!thread) {
            return;
        }
        const before: string = thread.rootIds.join() + activePath(thread).length;
        this.append(q.segments, {
            tools: q.tools, attachedFiles: q.attachedFiles, quote: q.quote || undefined, quoteSource: q.quoteSource || undefined
        }, q.threadId);
        // A send blocked by a usage or budget limit keeps the message in the queue.
        const updated: ThreadState = this.state.threads[q.threadId as string];
        if (before === updated.rootIds.join() + activePath(updated).length) {
            return;
        }
        const queued: QueuedMessage[] = this.queueFor(q.threadId).filter((x: QueuedMessage): boolean => x.id !== q.id);
        this.paneQueues[q.threadId as string] = queued;
        this.set({
            queue: q.threadId === this.state.activeThreadId ? queued :
                this.state.queue.filter((x: QueuedMessage): boolean => x.id !== q.id)
        });
        this.emit('queuedMessageSent', { queueId: q.id, remaining: this.queue.list(q.threadId).length });
    }

    private failRun(active: ActiveRun, err: TransportError): void {
        if (err.code === 'unauthorized') {
            this.emit('authRequired', { status: err.status || 401 });
        }
        if (err.code === 'quota_exceeded') {
            // The reset time when the server sends one with the error; otherwise unknown (cleared by "Try again" or a later success).
            const resetsAt: string = String((err as TransportError & { resetsAt?: string }).resetsAt || '');
            this.setLimit({ model: this.state.model, resetsAt: isNaN(Date.parse(resetsAt)) ? '' : resetsAt,
                fallbackModel: this.state.config.fallbackModel || null });
        }
        const message: string = err.code === 'connection_lost' ? '' : (err.message || '');
        this.reduce(active, { id: 0, event: 'error', data: { code: err.code, message: message, retryable: err.retryable !== false } });
        this.finishRun(active, 'error', false);
    }

    private touch(threadId: string): void {
        const threadState: ThreadState = cloneThread(this.state.threads[threadId as string]);
        threadState.updatedAt = this.now();
        this.writeThread(threadState);
    }

    private handleAction(active: ActiveRun, d: { [key: string]: unknown }): void {
        const run: RunState = active.state;
        const callId: string = String(d.actionCallId);
        const name: string = String(d.name);
        if (this.actionDenied()) {
            this.emitRun(run, 'actionRequested', { name: name, needsApproval: false, denied: 'interactionMode' });
            return;
        }
        const opts: ActionOptions = this.actionOptions[name as string] || {};
        const ask: boolean = !!opts.requireApproval && !!this.actions[name as string];
        const fromPhase: string = run.phase;
        const part: ActionPart = { type: 'action', actionCallId: callId, name: name, status: ask ? 'awaiting' : 'running', args: d.args,
            description: opts.description };
        this.updateMessage(run.threadId, run.messageId, (m: MessageNode): void => { m.parts.push(part); });
        // Every action request reports the wait, including ones that run immediately. Those leave it on the next turn.
        this.setRun(active, { phase: 'awaiting_action' });
        this.emitRun(run, 'actionRequested', { name: name, actionCallId: callId, needsApproval: ask, fromPhase: fromPhase });
        if (ask) {
            active.actionApprovals = active.actionApprovals || {};
            const approvals: { [actionCallId: string]: (allow: boolean) => void } = {};
            Object.keys(active.actionApprovals).forEach((key: string): void => {
                approvals[key as string] = active.actionApprovals[key as string];
            });
            approvals[callId as string] = (allow: boolean): void => {
                if (this.paneRuns[run.threadId] !== active || active.cancelled) {
                    return;
                }
                this.emitRun(run, 'actionApproval', { name: name, decision: allow ? 'allow' : 'deny' });
                if (allow) {
                    this.patchActionStatus(run, callId, 'running');
                    this.runAction(active, d, callId, name);
                } else {
                    this.patchActionStatus(run, callId, 'denied');
                    this.setRun(active, { phase: 'streaming' });
                    if (this.o.transport.sendActionResult && active.state.runId) {
                        this.safely('sendActionResult', (): void => {
                            this.o.transport.sendActionResult(active.state.runId, callId, { error: 'denied' });
                        });
                    }
                }
            };
            active.actionApprovals = approvals;
            // The run now waits for the user's decision.
            this.trackWait(active);
            return;
        }
        this.runAction(active, d, callId, name);
    }

    private patchActionStatus(run: RunState, callId: string, status: ActionPart['status']): void {
        this.updateMessage(run.threadId, run.messageId, (m: MessageNode): void => {
            this.patchPart(m.parts, (p: MessagePart): boolean => p.type === 'action' && (p as ActionPart).actionCallId === callId, { status: status });
        });
    }

    private runAction(active: ActiveRun, d: { [key: string]: unknown }, callId: string, name: string): void {
        const run: RunState = active.state;
        const handler: ActionHandler = this.actions[name as string];
        const done: (result: unknown, ok: boolean) => void = (result: unknown, ok: boolean): void => {
            if (this.paneRuns[run.threadId] !== active || active.cancelled) {
                return;
            }
            this.updateMessage(run.threadId, run.messageId, (m: MessageNode): void => {
                for (let index: number = 0; index < m.parts.length; index++) {
                    if (m.parts[index as number].type === 'action' && (m.parts[index as number] as ActionPart).actionCallId === callId) {
                        m.parts[index as number] = Object.assign({}, m.parts[index as number], { status: ok ? 'complete' : 'error' });
                    }
                }
            });
            this.setRun(active, { phase: 'streaming' });
            if (this.o.transport.sendActionResult && active.state.runId) {
                this.safely('sendActionResult', (): void => this.o.transport.sendActionResult(active.state.runId, callId, result));
            }
            this.emitRun(run, 'actionCompleted', { name: name, ok: ok });
        };
        if (!handler) {
            done({ error: 'not_supported' }, false);
            return;
        }
        let settled: boolean = false;
        const timer: number = window.setTimeout((): void => {
            if (!settled) {
                settled = true;
                done({ error: 'failed', message: 'timeout' }, false);
            }
        }, 30000);
        Promise.resolve().then((): unknown => handler(d.args, { threadId: run.threadId, messageId: run.messageId }))
            .then((r: unknown): void => {
                if (!settled) { settled = true; clearTimeout(timer); done(r, true); }
            }, (e: Error): void => {
                if (!settled) { settled = true; clearTimeout(timer); done({ error: 'failed', message: e && e.message }, false); }
            });
    }

    private setLimit(limit: RuntimeState['limit']): void {
        this.set({ limit: limit });
        this.emit('usageLimit', { model: limit.model, resetsAt: limit.resetsAt });
        clearTimeout(this.limitTimer);
        const at: number = Date.parse(limit.resetsAt);
        if (at > Date.now()) {
            this.limitTimer = window.setTimeout((): void => this.set({ limit: null }), Math.min(at - Date.now(), 2147483647));
        }
    }

    /**
     * Clears or sets the usage limit (host and demo control).
     *
     * @param {Object} limit - Limit, or null to clear.
     * @returns {void}
     */
    public setUsageLimit(limit: RuntimeState['limit']): void {
        if (limit) {
            this.setLimit(limit);
        } else {
            this.set({ limit: null });
        }
    }

    /**
     * Updates connectivity (AV-RES-01). Back online, every prompt written offline is sent, in order (the open conversation
     * first, then the others, oldest first), and an answer of the open conversation cut off by the lost connection continues.
     * The `online` event carries `resending`: the number of prompts and answers that go out.
     *
     * @param {boolean} online - Online state.
     * @returns {void}
     */
    public setOnline(online: boolean): void {
        if (this.state.online === online) {
            return;
        }
        clearTimeout(this.probeTimer);
        this.probeAttempt = 0;
        this.set({ online: online });
        if (!online) {
            this.resendPending = false;
            this.emit('offline', {});
            return;
        }
        let count: number = 0;
        for (const id of Object.keys(this.state.threads)) {
            count += this.unsentPrompts(id).length;
        }
        const path: MessageNode[] = this.path();
        const last: MessageNode = path[path.length - 1];
        const cutOff: boolean = !!last && last.role === 'assistant' && last.status === 'error' && !!last.error &&
            last.error.code === 'connection_lost' && !count;
        this.emit('online', { resending: count + (cutOff ? 1 : 0) });
        if (this.runFor()) {
            // The prompts follow when the running response completes.
            this.resendPending = count > 0;
            return;
        }
        if (count) {
            this.resendPending = true;
            this.sendNextUnsent();
        } else if (cutOff) {
            if (last.canContinue) {
                this.thread.continue(last.id);
            } else {
                this.thread.retry(last.id);
            }
        }
    }

    // --------------------------------------------------------------- commands

    private makeRequest(t: ThreadState, mode: RunMode, assistantId: string,
                        user: MessageNode, model: string): RunRequest {
        const req: RunRequest = { threadId: t.id, mode: mode, model: model, assistantMessageId: assistantId, temporary: t.temporary };
        if (user && (mode === 'send' || mode === 'edit')) {
            req.userMessage = {
                id: user.id, parentId: user.parentId, segments: user.segments || [], quote: user.quote || null, tools: user.tools || [],
                attachedFiles: (user.attachedFiles || []).filter((a: Attachment): boolean => !!a.fileId)
                    .map((a: Attachment): string => a.fileId)
            };
        }
        if (mode === 'regenerate' && user) {
            req.parentId = user.id;
        }
        req.history = user ? this.historyFor(t, user.id) : [];
        req.connectors = this.state.config.connectors || [];
        req.skills = this.state.config.skills || [];
        // The prompt's composer tools and skills in every mode (also regenerate, retry and continue).
        req.tools = user ? (user.tools || []).slice() : [];
        req.composerTools = this.state.config.composerTools || [];
        const skillIds: string[] = user ? (user.segments || []).filter((s: Segment): boolean => s.type === 'mention' && s.kind === 'skill')
            .map((s: Segment): string => s.id) : [];
        req.activeSkills = req.skills.filter((s: Skill): boolean => skillIds.indexOf(s.id) > -1);
        req.interactionMode = this.state.interactionMode || 'agent';
        req.selectedAgentId = this.state.selectedAgentId || null;
        const custom: CustomAgent = req.selectedAgentId ?
            this.customAgent(req.selectedAgentId) : this.builtInOverride(req.interactionMode);
        if (custom) {
            // Same instruction and tool payload a sub-agent run carries, without turning this into a delegated run.
            req.customAgent = { id: custom.id, name: custom.name, instructions: custom.instructions, tools: custom.tools || [] };
        }
        if (mode === 'continue') {
            const messageNode: MessageNode = t.messages[assistantId as string];
            req.partialResponse = messageNode ? messageText(messageNode) : '';
        }
        if (this.permissionModeEnabled) {
            req.permissionMode = this.permissionMode;
        }
        // Provider settings set on the view (only the set values); providers use them instead of their own options.
        if (this.state.config.settings) {
            req.settings = this.state.config.settings;
        }
        return req;
    }

    private newAssistant(parentId: string, model: string): MessageNode {
        return {
            id: uid(), role: 'assistant', parentId: parentId, childIds: [], createdAt: this.now(), parts: [], status: 'running',
            model: model, sources: [], suggestions: [], error: null, canContinue: false, feedback: null
        };
    }

    private append(input: string | Segment[],
                   opts?: { tools?: string[]; attachedFiles?: Attachment[]; quote?: string; quoteSource?: string;
                       uiResponse?: RunRequest['uiResponse'] }, threadId?: string): void {
        opts = opts || {};
        const targetId: string = threadId || this.state.activeThreadId;
        // A prompt sent while this conversation is still responding waits in its queue and sends when the run ends.
        // Another conversation's response does not block this one. Sending through the composer already queued it.
        if (this.runFor(targetId)) {
            this.blocked('toast.waitForResponse');
            return;
        }
        if (this.isLimited()) {
            this.blocked('toast.limitReached');
            return;
        }
        if (this.budgetBlocks(targetId)) {
            return;
        }
        let segs: Segment[] = typeof input === 'string' ? this.parseMentions(input) : (input || []).slice();
        // Files whose text holds sensitive data that could not be redacted are never sent.
        const atts: Attachment[] = (opts.attachedFiles || []).filter((a: Attachment): boolean => a.status === 'ready' && !(a.sensitive && a.sensitive.length))
            .map((a: Attachment): Attachment => {
                const copy: Attachment = Object.assign({}, a);
                delete copy.sensitive;
                return copy;
            });
        if (!segs.length && atts.length) {
            segs = [{ type: 'text', text: this.o.defaultAttachmentPrompt || 'Summarize the attached file.' }];
        }
        if (!segs.length) {
            return;
        }
        let quote: string = opts.quote ? trimQuote(opts.quote).text : null;
        let redacted: number = 0;
        if (this.o.redactSensitiveData !== false) {
            const result: { segments: Segment[]; count: number } = redactSegments(segs);
            segs = result.segments;
            redacted = result.count;
            if (quote) {
                const rq: { text: string; count: number } = redactText(quote);
                quote = rq.text;
                redacted += rq.count;
            }
        } else if (scanSegments(segs, [quote]).length) {
            this.blocked('toast.removeSensitive');
            return;
        }
        const source: ThreadState = this.state.threads[targetId as string];
        if (!source) {
            return;
        }
        const threadState: ThreadState = cloneThread(source);
        // Sending again (also offline) resumes the conversation's queue.
        this.pausedQueues[threadState.id] = false;
        const path: MessageNode[] = activePath(threadState);
        const parent: string = path.length ? path[path.length - 1].id : null;
        const user: MessageNode = {
            id: uid(), role: 'user', parentId: parent, childIds: [], createdAt: this.now(), segments: segs, attachedFiles: atts,
            quote: quote || null, quoteSource: quote && opts.quoteSource || null,
            tools: normalizeTools(opts.tools || [], this.state.config), redactedCount: redacted, sendStatus: null,
            turnOptions: this.currentTurnOptions()
        };
        this.rememberUploads(atts);
        addMessage(threadState, user);
        const firstSend: boolean = !path.length;
        if (firstSend && !threadState.temporary && !threadState.forkedFrom) {
            threadState.title = titleFromText(segmentsText(segs)) || threadState.title;
        }
        const text: string = segmentsText(segs, true);
        this.emit('send', {
            text: text, mentions: segs.filter((s: Segment): boolean => s.type === 'mention').map((s: Segment): string => s.id),
            tools: user.tools, attachedFiles: atts.length, messageId: user.id, threadId: threadState.id
        });
        if (redacted) {
            this.emit('redacted', { count: redacted });
        }
        if (!this.state.online) {
            user.sendStatus = 'failed';
            threadState.messages[user.id] = user;
            this.writeThread(threadState);
            this.persist(threadState.id);
            this.emit('sendQueued', { reason: 'offline', messageId: user.id });
            this.emit('anchor', { messageId: user.id, threadId: threadState.id });
            return;
        }
        const model: string = this.state.model;
        const messageNode: MessageNode = this.newAssistant(user.id, model);
        addMessage(threadState, messageNode);
        this.writeThread(threadState);
        this.persist(threadState.id);
        this.emit('anchor', { messageId: user.id, threadId: threadState.id });
        const req: RunRequest = this.makeRequest(threadState, 'send', messageNode.id, user, model);
        if (opts.uiResponse) {
            req.uiResponse = opts.uiResponse;
        }
        this.startRun(threadState.id, messageNode.id, 'send', req);
    }

    private bindCommands(): void {
        this.thread = {
            append: (input: string | Segment[],
                     opts?: { tools?: string[]; attachedFiles?: Attachment[]; quote?: string; quoteSource?: string }): void =>
                this.append(input, opts),
            edit: (userMessageId: string, text: string): boolean => {
                if (this.runFor()) {
                    this.blocked('toast.stopToEdit');
                    return false;
                }
                if (this.budgetBlocks()) {
                    return false;
                }
                const threadState: ThreadState = cloneThread(this.activeThread());
                const u: MessageNode = threadState.messages[userMessageId as string];
                const val: string = (text || '').trim();
                if (!u || !val || val === segmentsText(u.segments, true).trim()) {
                    return false;
                }
                // An edited prompt is redacted (or blocked) like a new one.
                let segs: Segment[] = this.parseMentions(val);
                let redacted: number = 0;
                if (this.o.redactSensitiveData !== false) {
                    const result: { segments: Segment[]; count: number } = redactSegments(segs);
                    segs = result.segments;
                    redacted = result.count;
                } else if (scanSegments(segs).length) {
                    this.blocked('toast.removeSensitive');
                    return false;
                }
                const nu: MessageNode = {
                    id: uid(), role: 'user', parentId: u.parentId, childIds: [], createdAt: this.now(), segments: segs,
                    attachedFiles: u.attachedFiles || [], quote: u.quote || null, quoteSource: u.quoteSource || null, tools: u.tools || [],
                    redactedCount: redacted, sendStatus: null, turnOptions: this.currentTurnOptions()
                };
                addMessage(threadState, nu);
                const a: MessageNode = this.newAssistant(nu.id, this.state.model);
                addMessage(threadState, a);
                this.writeThread(threadState);
                this.persist(threadState.id);
                this.emit('edit', {
                    text: segmentsText(segs, true), branch: siblingsOf(threadState, nu).length, messageId: nu.id, tools: nu.tools,
                    mentions: segs.filter((s: Segment): boolean => s.type === 'mention').map((s: Segment): string => s.id),
                    attachedFiles: (nu.attachedFiles || []).length
                });
                if (redacted) {
                    this.emit('redacted', { count: redacted });
                }
                this.emit('anchor', { messageId: nu.id });
                this.startRun(threadState.id, a.id, 'edit', this.makeRequest(threadState, 'edit', a.id, nu, this.state.model));
                return true;
            },
            reload: (assistantMessageId?: string, opts?: { model?: string }): void => {
                if (this.runFor()) {
                    this.blocked('toast.waitForResponse');
                    return;
                }
                if (this.budgetBlocks()) {
                    return;
                }
                const threadState: ThreadState = cloneThread(this.activeThread());
                let target: MessageNode = assistantMessageId ? threadState.messages[assistantMessageId as string] : null;
                if (!target) {
                    const path: MessageNode[] = activePath(threadState);
                    for (let index: number = path.length - 1; index >= 0 && !target; index--) {
                        if (path[index as number].role === 'assistant') {
                            target = path[index as number];
                        }
                    }
                }
                if (!target || !target.parentId) {
                    this.blocked('toast.nothingToRegenerate');
                    return;
                }
                const u: MessageNode = threadState.messages[target.parentId];
                const model: string = (opts && opts.model) || this.state.model;
                const a: MessageNode = this.newAssistant(u.id, model);
                addMessage(threadState, a);
                this.writeThread(threadState);
                // The new branch is stored before the run, like a sent prompt (a reload during the run keeps it).
                this.persist(threadState.id);
                this.emit('reload', {
                    branch: siblingsOf(threadState, a).length, model: model, messageId: u.id, assistantMessageId: a.id,
                    text: segmentsText(u.segments || [], true), tools: u.tools || [],
                    mentions: (u.segments || []).filter((s: Segment): boolean => s.type === 'mention').map((s: Segment): string => s.id),
                    attachedFiles: (u.attachedFiles || []).length
                });
                this.emit('anchor', { messageId: u.id });
                this.startRun(threadState.id, a.id, 'regenerate', this.makeRequest(threadState, 'regenerate', a.id, u, model));
            },
            retry: (assistantMessageId: string): void => {
                if (this.runFor() || this.budgetBlocks()) {
                    return;
                }
                const threadState: ThreadState = this.activeThread();
                const m: MessageNode = threadState.messages[assistantMessageId as string];
                if (!m || m.role !== 'assistant') {
                    return;
                }
                this.updateMessage(threadState.id, m.id, (x: MessageNode): void => {
                    x.parts = []; x.error = null; x.status = 'running'; x.sources = []; x.suggestions = [];
                    x.usage = undefined; x.timing = undefined; x.model = this.state.model; x.stopReason = null; x.budgetStop = null;
                });
                this.emit('retry', { messageId: m.id });
                const t2: ThreadState = this.activeThread();
                this.startRun(t2.id, m.id, 'retry', this.makeRequest(t2, 'retry', m.id, t2.messages[m.parentId], this.state.model));
            },
            resend: (userMessageId: string, threadId?: string): void => {
                if (!this.state.online) {
                    this.blocked('toast.stillOffline');
                    return;
                }
                if (this.runFor(threadId) || this.budgetBlocks(threadId)) {
                    return;
                }
                this.resendIn(threadId || this.state.activeThreadId, userMessageId);
            },
            continue: (assistantMessageId: string): void => {
                if (this.runFor() || this.budgetBlocks()) {
                    return;
                }
                const threadState: ThreadState = this.activeThread();
                const m: MessageNode = threadState.messages[assistantMessageId as string];
                // A stopped answer, or one whose connection was lost.
                const resumable: boolean = !!m && (m.status === 'stopped' || (m.status === 'error' && !!m.error && m.error.code === 'connection_lost'));
                if (!resumable || !m.canContinue) {
                    return;
                }
                this.updateMessage(threadState.id, m.id, (x: MessageNode): void => {
                    x.status = 'running'; x.canContinue = false; x.error = null;
                });
                this.emit('continue', { messageId: m.id });
                const t2: ThreadState = this.activeThread();
                this.startRun(t2.id, m.id, 'continue', this.makeRequest(t2, 'continue', m.id, t2.messages[m.parentId], m.model || this.state.model));
            },
            cancelRun: (reason?: string, event?: Event): void => this.stopRun(null, undefined, reason, undefined, event),
            approve: (toolCallId: string, decision: ApprovalDecision, details?: ApprovalDetails): void => {
                const active: ActiveRun = this.active;
                if (!active) {
                    return;
                }
                const run: RunState = active.state;
                const part: ToolPart = this.findTool(run.threadId, run.messageId, toolCallId);
                if (!part || part.status !== 'awaiting') {
                    return;
                }
                const d: ApprovalDetails = {};
                const edited: boolean = !!details && details.args !== undefined && decision !== 'deny' &&
                    JSON.stringify(details.args) !== JSON.stringify(part.args);
                if (edited) {
                    d.args = details.args;
                }
                const reason: string = details && details.reason ? String(details.reason).trim().slice(0, 2000) : '';
                if (reason) {
                    d.reason = reason;
                }
                if (decision !== 'deny') {
                    const patch: Partial<ToolPart> = { status: 'running', approved: true };
                    if (edited) {
                        patch.args = details.args;
                        patch.edited = true;
                    }
                    this.patchTool(run.threadId, run.messageId, toolCallId, patch);
                } else {
                    // Denied at once (every producer: built-in providers, AASP servers and host tool calls); a later `denied`
                    // result from the producer changes nothing.
                    const denied: Partial<ToolPart> = { status: 'denied' };
                    if (reason) {
                        denied.denyReason = reason;
                    }
                    this.patchTool(run.threadId, run.messageId, toolCallId, denied);
                }
                this.releaseApproval(active, toolCallId);
                if (decision === 'always_allow') {
                    this.connectors.setPermission(part.server, part.tool, 'allow');
                }
                this.emitRun(run, 'toolApproval', {
                    tool: part.server + '.' + part.tool, server: part.server, toolName: part.tool, toolCallId: toolCallId,
                    decision: decision === 'deny' ? 'denied' : decision === 'always_allow' ? 'always allow' : 'allow once',
                    edited: edited, args: edited ? details.args : part.args, reason: reason
                });
                this.safely('approve', (): void => this.o.transport.approve(run.runId, toolCallId, decision, d.args !== undefined || d.reason ? d : undefined));
            },
            approveAll: (decision: ApprovalDecision): void => {
                const active: ActiveRun = this.active;
                for (const id of active ? (active.state.pendingApprovals || []).slice() : []) {
                    this.thread.approve(id, decision);
                }
            },
            decideAction: (actionCallId: string, allow: boolean): void => {
                let active: ActiveRun = this.active;
                let approvals: { [actionCallId: string]: (allow: boolean) => void } = active && active.actionApprovals;
                let callback: (allow: boolean) => void = approvals && approvals[actionCallId as string];
                if (!callback) {
                    for (const id of Object.keys(this.paneRuns)) {
                        active = this.paneRuns[id as string];
                        approvals = active && active.actionApprovals;
                        callback = approvals && approvals[actionCallId as string];
                        if (callback) {
                            break;
                        }
                    }
                }
                if (callback) {
                    delete approvals[actionCallId as string];
                    // The wait for the user ends here (an allowed action then runs as part of the response).
                    this.trackWait(active);
                    callback(allow);
                }
            },
            answer: (questionId: string, answer: QuestionAnswer | null): void => {
                const active: ActiveRun = this.active;
                if (!active) {
                    return;
                }
                const run: RunState = active.state;
                const q: QuestionPart = this.findPart(
                    this.state.threads[run.threadId].messages[run.messageId].parts,
                    (p: MessagePart): boolean => p.type === 'question' && (p as QuestionPart).questionId === questionId
                ) as QuestionPart;
                if (!q || q.status !== 'awaiting') {
                    return;
                }
                const a: QuestionAnswer = answer ? {
                    selected: (answer.selected || []).slice(), text: answer.text ? String(answer.text).slice(0, 4000) : undefined
                } : null;
                this.updateMessage(run.threadId, run.messageId, (m: MessageNode): void => {
                    this.patchPart(m.parts, (p: MessagePart): boolean => p === q, a ? { status: 'answered', answer: a } : { status: 'skipped' });
                });
                this.releaseInput(active, questionId);
                this.emitRun(run, 'questionAnswered', {
                    questionId: questionId, skipped: !a, selected: a ? a.selected : [], text: a && a.text || '',
                    labels: a ? (q.options || []).filter((o: { id: string }): boolean => a.selected.indexOf(o.id) > -1)
                        .map((o: { label: string }): string => o.label) : []
                });
                if (this.o.transport.answerQuestion && run.runId) {
                    this.safely('answerQuestion', (): void => this.o.transport.answerQuestion(run.runId, questionId, a));
                }
            },
            decidePlan: (planId: string, decision: PlanDecision): void => {
                const active: ActiveRun = this.active;
                if (!active) {
                    return;
                }
                const run: RunState = active.state;
                const plan: PlanPart = this.findPart(
                    this.state.threads[run.threadId].messages[run.messageId].parts,
                    (p: MessagePart): boolean => p.type === 'plan' && (p as PlanPart).planId === planId
                ) as PlanPart;
                if (!plan || plan.status !== 'proposed') {
                    return;
                }
                const items: PlanItem[] = decision.items ? decision.items.filter((it: PlanItem): boolean => !!(it.text || '').trim())
                    .map((it: PlanItem, i: number): PlanItem => ({ id: it.id || 'u' + (i + 1), text: it.text.trim(), status: it.status || 'pending' })) :
                    plan.items;
                const feedback: string = decision.feedback ? String(decision.feedback).trim().slice(0, 2000) : '';
                const edited: boolean = !!decision.items && JSON.stringify(items.map((it: PlanItem): string => it.text)) !==
                    JSON.stringify(plan.items.map((it: PlanItem): string => it.text));
                this.updateMessage(run.threadId, run.messageId, (m: MessageNode): void => {
                    this.patchPart(m.parts, (p: MessagePart): boolean => p === plan, {
                        status: decision.approved ? 'approved' : 'rejected', items: items, feedback: feedback || undefined,
                        queuedActions: []
                    });
                });
                this.releaseInput(active, planId);
                this.emitRun(run, 'planDecision', { planId: planId, approved: !!decision.approved, edited: edited, feedback: feedback, mode: decision.mode });
                if (this.o.transport.decidePlan && run.runId) {
                    this.safely('decidePlan', (): void => this.o.transport.decidePlan(run.runId, planId, {
                        approved: !!decision.approved, items: items, feedback: feedback || undefined, mode: decision.mode
                    }));
                }
            },
            submitUi: (messageId: string, uiId: string, actionId: string, values?: { [fieldId: string]: unknown }): boolean => {
                const threadState: ThreadState = this.activeThread();
                const messageNode: MessageNode = threadState.messages[messageId as string];
                const u: UiPart = messageNode
                    ? this.findPart(messageNode.parts, (p: MessagePart): boolean =>
                        p.type === 'ui' && (p as UiPart).uiId === uiId) as UiPart
                    : null;
                if (!u) {
                    return false;
                }
                const tr: (key: string, fallback: string) => string = (key: string, fallback: string): string =>
                    this.o.t ? this.o.t(key) : fallback;
                const actions: { id: string; label: string; url?: string }[] = u.spec.actions && u.spec.actions.length ? u.spec.actions :
                    [{ id: 'submit', label: tr('question.submit', 'Submit') }];
                const action: { id: string; label: string; url?: string } =
                    actions.filter((a: { id: string }): boolean => a.id === actionId)[0] || { id: actionId, label: actionId };
                const vals: { [fieldId: string]: unknown } = Object.assign({}, values || {});
                const payload: { [key: string]: unknown } = {
                    messageId: messageId, uiId: uiId, actionId: actionId, values: vals, type: u.spec.type
                };
                // Link buttons work on a finished interface too; they open once, after the host allowed it.
                if (!action.url && u.status !== 'active') {
                    return false;
                }
                const run: RunState = this.runFor(threadState.id) && this.runFor(threadState.id).state;
                const live: boolean = !!run && run.messageId === messageId && run.threadId === threadState.id && !!u.blocking;
                if (!action.url && !live && run) {
                    // A choice that becomes the next prompt has to wait for the running response.
                    this.blocked('toast.waitForResponse');
                    return false;
                }
                if (!this.hostAllows('uiAction', payload)) {
                    return false;
                }
                if (action.url) {
                    this.emit('uiLink', { url: action.url, uiId: uiId });
                    return true;
                }
                this.updateMessage(threadState.id, messageId, (x: MessageNode): void => {
                    this.patchPart(x.parts, (p: MessagePart): boolean => p === u, { status: 'submitted', actionId: actionId, values: vals });
                });
                this.persist(threadState.id);
                this.emit('uiSubmitted', payload);
                if (live) {
                    if (this.active) {
                        this.releaseInput(this.active, uiId);
                    }
                    if (this.o.transport.submitUi && run.runId) {
                        this.safely('submitUi', (): void => this.o.transport.submitUi(run.runId, uiId, { actionId: actionId, values: vals }));
                    }
                    return true;
                }
                // A choice on a finished response becomes the next prompt: the action, then each answered field with its
                // label (without a model-written "(optional)") and option labels instead of values.
                const summary: string[] = [action.label];
                for (const flag of u.spec.fields || []) {
                    const value2: unknown = vals[flag.id];
                    if (value2 === undefined || value2 === '' || value2 === null || (Array.isArray(value2) && !value2.length)) {
                        continue;
                    }
                    const labelOf: (x: unknown) => string = (x: unknown): string => {
                        const opt: { label: string } = (flag.options || []).filter((o: { value: string }): boolean => o.value === x)[0];
                        return opt ? opt.label : String(x);
                    };
                    const text: string = Array.isArray(value2) ? value2.map(labelOf).join(', ') :
                        typeof value2 === 'boolean' ? (value2 ? tr('ui.yes', 'Yes') : tr('ui.no', 'No')) : labelOf(value2);
                    summary.push(String(flag.label || flag.id).replace(/\s*\((optional|required)\)\s*$/i, '') + ': ' + text);
                }
                this.append(summary.join('\n'), { uiResponse: { messageId: messageId, uiId: uiId, actionId: actionId, values: vals } });
                return true;
            },
            decideDiff: (messageId: string, diffId: string, accept: boolean): void => {
                const threadState: ThreadState = this.activeThread();
                const m: MessageNode = threadState.messages[messageId as string];
                const df: DiffPart = m ? this.findPart(m.parts, (p: MessagePart): boolean => p.type === 'diff' && (p as DiffPart).diffId === diffId) as DiffPart : null;
                if (!df || df.status !== 'proposed') {
                    return;
                }
                this.updateMessage(threadState.id, messageId, (x: MessageNode): void => {
                    this.patchPart(x.parts, (p: MessagePart): boolean => p === df, { status: accept ? 'accepted' : 'rejected' });
                });
                this.persist(threadState.id);
                if (this.active) {
                    this.releaseInput(this.active, diffId);
                }
                this.emit('diffDecision', { messageId: messageId, diffId: diffId, accepted: accept, path: df.path || '' });
                if (this.o.transport.decideDiff) {
                    this.safely('decideDiff', (): void => this.o.transport.decideDiff(diffId, accept, messageId));
                }
            },
            restoreCheckpoint: (messageId: string, checkpointId: string): Promise<boolean> => {
                const threadState: ThreadState = this.activeThread();
                const messageNode: MessageNode = threadState.messages[messageId as string];
                const cp: CheckpointPart = messageNode ? this.findPart(messageNode.parts, (p: MessagePart): boolean => p.type === 'checkpoint' &&
                    (p as CheckpointPart).checkpointId === checkpointId) as CheckpointPart : null;
                if (!cp || cp.status !== 'available') {
                    return Promise.resolve(false);
                }
                if (this.runFor(threadState.id)) {
                    this.blocked('toast.waitForResponse');
                    return Promise.resolve(false);
                }
                const payload: { [key: string]: unknown } = { messageId: messageId, checkpointId: checkpointId, label: cp.label || '' };
                if (!this.hostAllows('checkpointRestore', payload)) {
                    return Promise.resolve(false);
                }
                // A transport that throws instead of rejecting is handled like a rejection.
                const undo: Promise<void> = Promise.resolve().then((): Promise<void> | void =>
                    this.o.transport.restoreCheckpoint ? this.o.transport.restoreCheckpoint(checkpointId) : undefined);
                return undo.then((): boolean => {
                    this.updateMessage(threadState.id, messageId, (x: MessageNode): void => {
                        this.patchPart(x.parts, (p: MessagePart): boolean => p.type === 'checkpoint' && (p as CheckpointPart).checkpointId === checkpointId,
                                       { status: 'restored' });
                        // Later checkpoints of the same response protect changes that are now undone.
                        let after: boolean = false;
                        x.parts = x.parts.map((p: MessagePart): MessagePart => {
                            if (p.type === 'checkpoint' && (p as CheckpointPart).checkpointId === checkpointId) {
                                after = true;
                                return p;
                            }
                            return after && p.type === 'checkpoint' && (p as CheckpointPart).status === 'available' ?
                                Object.assign({}, p, { status: 'unavailable' }) as MessagePart : p;
                        });
                    });
                    this.persist(threadState.id);
                    this.emit('checkpointRestored', payload);
                    return true;
                }, (e: Error): boolean => {
                    this.emit('checkpointRestoreFailed', Object.assign({ message: e && e.message || '' }, payload));
                    this.blocked('toast.restoreFailed');
                    return false;
                });
            },
            rewind: (messageId: string, scope: 'code' | 'chat' | 'both' | 'preview', confirmComposer?: boolean): Promise<{
                ok: boolean; later: number; hasCode: boolean; files: { path: string; added?: number; removed?: number }[];
                tooOld: number; confirmRequired?: boolean; optionsUnavailable?: boolean; composerChanged?: boolean
            }> => this.rewindTo(messageId, scope, confirmComposer),
            summarize: (messageId: string, direction: 'from' | 'upTo', instruction?: string): Promise<boolean> =>
                this.summarizeAt(messageId, direction, instruction),
            recordSnapshot: (messageId: string, label: string): Promise<string> => this.recordSnapshot(messageId, label),
            checkpoints: (): { id: string; text: string; snapshotId: string; noCode: boolean; createdAt: number }[] =>
                this.turnCheckpoints(),
            steer: (text: string): boolean => {
                const active: ActiveRun = this.active;
                let val: string = (text || '').trim();
                if (!active || !val || !this.canSteer()) {
                    return false;
                }
                // Sensitive data is handled as in a normal send.
                if (this.o.redactSensitiveData !== false) {
                    const result: { text: string; count: number } = redactText(val);
                    val = result.text;
                    if (result.count) {
                        this.emit('redacted', { count: result.count });
                    }
                } else if (val && scanSensitive(val).length) {
                    this.blocked('toast.removeSensitive');
                    return false;
                }
                if (!active || !val || !this.canSteer() || !this.safely('steer', (): boolean => this.o.transport.steer(active.state.runId, val))) {
                    return false;
                }
                const run: RunState = active.state;
                this.updateMessage(run.threadId, run.messageId, (m: MessageNode): void => {
                    m.parts.push({ type: 'steer', text: val, createdAt: this.now() } as SteerPart);
                });
                this.emitRun(run, 'steered', { text: val, messageId: run.messageId });
                return true;
            },
            selectBranch: (messageId: string, index: number): void => {
                if (this.runFor()) {
                    this.blocked('toast.stopToSwitchBranch');
                    return;
                }
                const threadState: ThreadState = cloneThread(this.activeThread());
                const messageNode: MessageNode = threadState.messages[messageId as string];
                if (!messageNode) {
                    return;
                }
                const count: number = siblingsOf(threadState, messageNode).length;
                if (index < 0 || index >= count) {
                    return;
                }
                selectBranch(threadState, messageId, index);
                this.writeThread(threadState);
                this.persist(threadState.id);
                this.emit('branchChanged', { index: index, count: count });
            },
            showMessage: (messageId: string): void => {
                const threadState: ThreadState = cloneThread(this.activeThread());
                let messageNode: MessageNode = threadState.messages[messageId as string];
                if (!messageNode || activePath(threadState).some((x: MessageNode): boolean => x.id === messageId)) {
                    return;
                }
                if (this.runFor()) {
                    this.blocked('toast.stopToSwitchBranch');
                    return;
                }
                // Select every ancestor's branch that leads to the message, then the newest version below it.
                while (messageNode) {
                    selectBranch(threadState, messageNode.id, siblingsOf(threadState, messageNode).indexOf(messageNode.id));
                    messageNode = messageNode.parentId ? threadState.messages[messageNode.parentId] : null;
                }
                let leaf: MessageNode = threadState.messages[messageId as string];
                while (leaf && leaf.childIds.length) {
                    const child: MessageNode = threadState.messages[leaf.childIds[leaf.childIds.length - 1]];
                    selectBranch(threadState, child.id, leaf.childIds.length - 1);
                    leaf = child;
                }
                this.writeThread(threadState);
                this.persist(threadState.id);
                this.emit('branchChanged', { messageId: messageId, index: -1, count: this.thread.branches().length });
                this.emit('anchor', { messageId: messageId });
            },
            branches: (): BranchInfo[] => {
                const threadState: ThreadState = this.activeThread();
                const path: MessageNode[] = activePath(threadState);
                const activeLeaf: string = path.length ? path[path.length - 1].id : null;
                const out: BranchInfo[] = [];
                const walk: (ids: string[], chain: MessageNode[]) => void = (ids: string[], chain: MessageNode[]): void => {
                    for (const id of ids) {
                        const messageNode: MessageNode = threadState.messages[id as string];
                        if (!messageNode) {
                            continue;
                        }
                        const next: MessageNode[] = chain.concat([messageNode]);
                        if (messageNode.childIds.length) {
                            walk(messageNode.childIds, next);
                            continue;
                        }
                        let prompt: string = '';
                        let preview: string = '';
                        for (let index2: number = next.length - 1; index2 >= 0 && (!prompt || !preview); index2--) {
                            if (next[index2 as number].role === 'user' && !prompt) {
                                prompt = messageText(next[index2 as number]);
                            } else if (next[index2 as number].role === 'assistant' && !preview && !prompt) {
                                preview = plainPreview(messageText(next[index2 as number])).slice(0, 140);
                            }
                        }
                        out.push({
                            leafId: messageNode.id, prompt: prompt.slice(0, 200), preview: preview, length: next.length,
                            updatedAt: Math.max.apply(null, next.map((x: MessageNode): number => x.createdAt)),
                            active: messageNode.id === activeLeaf
                        });
                    }
                };
                walk(threadState.rootIds, []);
                return out;
            },
            setFeedback: (messageId: string, value: 'positive' | 'negative' | null, reasons?: string[], comment?: string): void => {
                const t: ThreadState = this.activeThread();
                if (!t.messages[messageId as string]) {
                    return;
                }
                // Reasons are stable ids (`notFactual`, …); the event adds their localized labels. Clearing a rating drops them.
                const ids: string[] = value === 'negative' ? (reasons || []).map((r: string): string => String(r)) : [];
                const text: string = value === 'negative' ? String(comment || '') : '';
                const labels: string[] = ids.map((r: string): string =>
                    FEEDBACK_REASONS.indexOf(r) > -1 ? this.tr('feedback.' + r, AGENT_DEFAULT_STRINGS['feedback.' + r] || r) : r);
                this.updateMessage(t.id, messageId, (m: MessageNode): void => {
                    m.feedback = value;
                    m.feedbackReasons = ids.length ? ids : undefined;
                    m.feedbackComment = text || undefined;
                });
                this.persist(t.id);
                // Clearing is reported too (value null), so a server or host can remove the rating.
                if (this.o.transport.sendFeedback) {
                    this.safely('sendFeedback', (): void => this.o.transport.sendFeedback(messageId, value, ids, text));
                }
                this.emit('feedback', { messageId: messageId, threadId: t.id, value: value, reasons: ids, reasonLabels: labels, comment: text });
            },
            messages: (): { id: string; role: string; content: string; status: string; model: string }[] =>
                this.path().map((m: MessageNode): { id: string; role: string; content: string; status: string; model: string } => ({
                    id: m.id, role: m.role, content: messageText(m), status: m.status || 'complete', model: m.model || ''
                }))
        };

        this.composer = {
            setSegments: (segments: Segment[]): void => {
                const prev: ComposerState = this.state.composer;
                const sensitive: ComposerState['sensitive'] = scanSegments(segments, [prev.quote]);
                const changedHits: boolean = JSON.stringify(sensitive) !== JSON.stringify(prev.sensitive);
                const changedText: boolean = segmentsText(segments, true) !== segmentsText(prev.segments, true);
                this.set({ composer: Object.assign({}, prev, { segments: segments, sensitive: sensitive }) });
                if (changedHits && sensitive.length) {
                    this.emit('sensitiveDetected', { types: sensitive.map((h: { id: string }): string => h.id) });
                }
                if (changedText) {
                    this.emit('composerSet', { threadId: this.state.activeThreadId });
                }
                this.scheduleDraft();
            },
            setText: (text: string): void => {
                this.composer.setSegments(text ? this.parseMentions(text) : []);
                this.emit('composerSet', { threadId: this.state.activeThreadId });
            },
            clear: (): void => {
                this.forgetUploads(this.state.composer.attachedFiles, true);
                this.set({ composer: Object.assign({}, EMPTY_COMPOSER, { tools: this.state.composer.tools }) });
                this.revokeUrls();
                this.emit('composerSet', { threadId: this.state.activeThreadId });
                this.scheduleDraft();
            },
            canSend: (threadId?: string): boolean => {
                const tid: string = threadId || this.state.activeThreadId;
                return !this.runFor(tid) && this.composerReady(threadId);
            },
            canQueue: (threadId?: string): boolean => !!this.runFor(threadId) && this.o.allowQueue !== false &&
                this.composerReady(threadId),
            send: (): void => {
                const c: ComposerState = this.state.composer;
                if (c.attachedFiles.some((a: Attachment): boolean => a.status === 'uploading')) {
                    this.blocked('toast.waitForUploads');
                    return;
                }
                // Failed uploads are never dropped silently: the user retries or removes them first.
                if (c.attachedFiles.some((a: Attachment): boolean => a.status === 'error')) {
                    this.blocked('toast.removeFailedUploads');
                    return;
                }
                if (c.attachedFiles.some((a: Attachment): boolean => !!(a.sensitive && a.sensitive.length))) {
                    this.blocked('toast.removeSensitive');
                    return;
                }
                const max: number = this.promptMaxChars();
                if (segmentsText(c.segments).length > max) {
                    this.blocked('toast.promptTooLong', { max: max });
                    return;
                }
                if (this.runFor(this.state.activeThreadId)) {
                    if (!this.composer.canQueue()) {
                        this.blocked('toast.waitForResponse');
                        return;
                    }
                    // A response is running: the message waits in the queue and is sent when the response completes.
                    const q: QueuedMessage = {
                        id: uid(), threadId: this.state.activeThreadId, segments: c.segments,
                        attachedFiles: c.attachedFiles.filter((a: Attachment): boolean => a.status === 'ready'), tools: c.tools.slice(),
                        quote: c.quote || null, quoteSource: c.quoteSource || null, createdAt: this.now()
                    };
                    this.forgetUploads(q.attachedFiles, false);
                    this.set({ queue: this.state.queue.concat([q]), composer: Object.assign({}, EMPTY_COMPOSER, { tools: c.tools }) });
                    this.emit('composerSet', {});
                    this.persistence.saveDraft(this.state.activeThreadId, null);
                    this.emit('messageQueued', { queueId: q.id, text: segmentsText(q.segments, true), position: this.queue.list().length });
                    return;
                }
                if (!this.composer.canSend()) {
                    return;
                }
                const pending: { threadId: string; messageId: string; title: string } = this.state.pendingFork;
                const sent: ComposerState = c;
                if (pending && pending.threadId === this.state.activeThreadId) {
                    const branchTitle: string = 'Branch · ' + pending.title;
                    const forked: string = this.threads.fork(pending.messageId, branchTitle);
                    if (!forked) {
                        return;
                    }
                    this.set({ pendingFork: null });
                }
                const atts: Attachment[] = sent.attachedFiles.filter((a: Attachment): boolean => a.status === 'ready');
                const before: string = this.activeThread().rootIds.join() + this.path().length;
                this.append(sent.segments, {
                    tools: sent.tools, attachedFiles: atts,
                    quote: sent.quote || undefined, quoteSource: sent.quoteSource || undefined
                });
                if (before !== this.activeThread().rootIds.join() + this.path().length) {
                    this.set({ composer: Object.assign({}, EMPTY_COMPOSER, { tools: c.tools }) });
                    this.emit('composerSet', {});
                    this.persistence.saveDraft(this.state.activeThreadId, null);
                }
            },
            addAttachments: (files: File[] | FileList): void => {
                const list: File[] = Array.prototype.slice.call(files || []);
                const lim: { maxFiles: number; maxBytes: number; allowed: string[]; thumbBytes: number } = this.attachmentLimits();
                let countToast: boolean = false;
                for (const f of list) {
                    // Failed uploads do not count toward the maximum (they are retried or removed).
                    const live: number = this.state.composer.attachedFiles.filter((x: Attachment): boolean => x.status !== 'error').length;
                    if (live >= lim.maxFiles) {
                        if (!countToast) {
                            countToast = true;
                            this.blocked('toast.tooManyFiles', { max: lim.maxFiles });
                        }
                        this.emit('attachmentRejected', { name: f.name, size: f.size, reason: 'count' });
                        continue;
                    }
                    if (!fileTypeAllowed(f.name, f.type, lim.allowed)) {
                        this.blocked('toast.fileTypeNotAllowed', { name: f.name, types: fileTypesText(lim.allowed) });
                        this.emit('attachmentRejected', { name: f.name, size: f.size, reason: 'type' });
                        continue;
                    }
                    if (f.size > lim.maxBytes) {
                        this.blocked('toast.fileTooLarge', { name: f.name, size: formatSize(f.size, this.unitFormat()), max: formatSize(lim.maxBytes, this.unitFormat(), true) });
                        this.emit('attachmentRejected', { name: f.name, size: f.size, reason: 'size' });
                        continue;
                    }
                    const attachment: Attachment = { localId: uid(), name: f.name, size: f.size, type: f.type, status: 'uploading' };
                    if (/^image\//.test(f.type) && f.size <= lim.thumbBytes && typeof URL !== 'undefined' && URL.createObjectURL) {
                        attachment.thumbnailUrl = URL.createObjectURL(f);
                        this.objectUrls.push(attachment.thumbnailUrl);
                    }
                    this.uploads[attachment.localId] = { file: f };
                    this.setAttachments(this.state.composer.attachedFiles.concat([attachment]));
                    this.emit('attachmentAdded', { name: f.name, size: f.size });
                    this.prepareUpload(attachment.localId, f);
                }
            },
            removeAttachment: (localId: string, event?: MouseEvent): void => {
                const list: Attachment[] = this.state.composer.attachedFiles;
                const attachment: Attachment = list.filter((x: Attachment): boolean => x.localId === localId)[0];
                if (!attachment) {
                    return;
                }
                const uploadEntry: { file: File; via?: 'host' | 'transport' } = this.uploads[localId as string];
                const rawFile: File = uploadEntry && uploadEntry.file || this.heldFiles[attachment.fileId || attachment.localId];
                const removal: { cancel: boolean; customHeaders: { name: string; value: string }[];
                    customFormData: { [key: string]: Object }[]; postRawFile: boolean; rawFile?: File } =
                    this.o.beforeRemoveAttachment ?
                        this.o.beforeRemoveAttachment(attachment, event || new MouseEvent('click'), rawFile) :
                        { cancel: false, customHeaders: [], customFormData: [], postRawFile: !!rawFile, rawFile: rawFile };
                if (removal.cancel) {
                    return;
                }
                this.setAttachments(list.filter((x: Attachment): boolean => x.localId !== localId));
                this.forgetUploads([attachment], true, removal.customHeaders, removal.customFormData,
                                   removal.rawFile, removal.postRawFile);
                this.revokeUrls();
                this.emit('attachmentRemoved', { name: attachment.name, size: attachment.size });
            },
            retryAttachment: (localId: string): void => {
                const attachment: Attachment = this.state.composer.attachedFiles
                    .filter((x: Attachment): boolean => x.localId === localId)[0];
                const up: { file: File } = this.uploads[localId as string];
                if (!attachment || attachment.status !== 'error' || !up) {
                    return;
                }
                this.patchAttachment(localId, { status: 'uploading', error: undefined });
                this.emit('attachmentRetried', { name: attachment.name, size: attachment.size });
                this.prepareUpload(localId, up.file);
            },
            setQuote: (text: string | null, sourceMessageId?: string): void => {
                const result: { text: string; trimmed: boolean } = trimQuote(text || '');
                const text2: string = result.text || null;
                const prev: ComposerState = this.state.composer;
                const sensitive: ComposerState['sensitive'] = scanSegments(prev.segments, [text2]);
                this.set({
                    composer: Object.assign({}, prev, { quote: text2, quoteSource: text2 && sourceMessageId || null, sensitive: sensitive })
                });
                if (text2) {
                    this.emit('quoteAdded', { chars: text2.length, trimmed: result.trimmed });
                    if (result.trimmed) {
                        this.blocked('toast.quoteTrimmed', { max: QUOTE_MAX_CHARS });
                    }
                }
                if (JSON.stringify(sensitive) !== JSON.stringify(prev.sensitive) && sensitive.length) {
                    this.emit('sensitiveDetected', { types: sensitive.map((h: SensitiveHit): string => h.id) });
                }
                this.scheduleDraft();
            },
            toggleTool: (toolId: string, on?: boolean): void => {
                if ((on === undefined || on) && this.toolForbidden(toolId)) {
                    return;
                }
                const cur: string[] = this.state.composer.tools.slice();
                const has: boolean = cur.indexOf(toolId) > -1;
                const next: boolean = on === undefined ? !has : on;
                const tools: string[] = normalizeTools(next ? cur.filter((x: string): boolean => x !== toolId).concat([toolId]) :
                    cur.filter((x: string): boolean => x !== toolId), this.state.config);
                if (next && tools.indexOf(toolId) < 0) {
                    // Not a configured composer tool.
                    return;
                }
                this.set({ composer: Object.assign({}, this.state.composer, { tools: tools }) });
                this.emit('toolToggled', { tool: toolId, on: next });
                this.scheduleDraft();
            },
            redactNow: (): number => {
                const result2: { segments: Segment[]; count: number } = redactSegments(this.state.composer.segments);
                let count: number = result2.count;
                const text3: string = this.state.composer.quote;
                if (text3) {
                    const rq: { text: string; count: number } = redactText(text3);
                    count += rq.count;
                    if (rq.count) {
                        this.set({ composer: Object.assign({}, this.state.composer, { quote: rq.text }) });
                    }
                }
                this.composer.setSegments(result2.segments);
                this.emit('composerSet', {});
                if (count) {
                    this.emit('redacted', { count: count });
                }
                return count;
            }
        };

        this.queue = {
            list: (threadId?: string): QueuedMessage[] => {
                return this.queueFor(threadId || this.state.activeThreadId);
            },
            remove: (id: string): void => {
                if (this.state.queue.some((q: QueuedMessage): boolean => q.id === id)) {
                    this.set({ queue: this.state.queue.filter((q: QueuedMessage): boolean => q.id !== id) });
                    this.emit('queuedMessageRemoved', { queueId: id });
                }
            },
            edit: (id: string): void => {
                const q: QueuedMessage = this.state.queue.filter((x: QueuedMessage): boolean => x.id === id)[0];
                if (!q) {
                    return;
                }
                const c: ComposerState = this.state.composer;
                const segs: Segment[] = c.segments.length ? c.segments.concat([{ type: 'text', text: '\n' }], q.segments) : q.segments;
                this.set({
                    queue: this.state.queue.filter((x: QueuedMessage): boolean => x.id !== id),
                    composer: Object.assign({}, c, {
                        segments: segs, attachedFiles: c.attachedFiles.concat(q.attachedFiles), quote: c.quote || q.quote,
                        quoteSource: c.quote ? c.quoteSource : q.quoteSource,
                        sensitive: scanSegments(segs, [c.quote || q.quote])
                    })
                });
                this.emit('composerSet', {});
                this.emit('queuedMessageRemoved', { queueId: id, edit: true });
            },
            sendNow: (id: string): void => {
                let query: QueuedMessage = this.state.queue.filter((x: QueuedMessage): boolean => x.id === id)[0];
                if (!query) {
                    const ids: string[] = Object.keys(this.paneQueues);
                    for (let index: number = 0; index < ids.length && !query; index++) {
                        query = (this.paneQueues[ids[index as number]] || []).filter((x: QueuedMessage): boolean => x.id === id)[0];
                    }
                }
                if (!query) {
                    return;
                }
                if (query.threadId !== this.state.activeThreadId) {
                    this.switchToThread(query.threadId);
                }
                this.pausedQueues[query.threadId] = false;
                if (this.runFor(query.threadId)) {
                    this.stopRun(null, undefined, undefined, query.threadId);
                }
                this.sendQueued(query);
            },
            steer: (id: string): boolean => {
                const query2: QueuedMessage = this.state.queue.filter((x: QueuedMessage): boolean => x.id === id)[0];
                // Only text can join the running response: attachedFiles and quotes need a message of their own.
                if (!query2 || query2.attachedFiles.length || query2.quote || !this.thread.steer(segmentsText(query2.segments, true))) {
                    return false;
                }
                this.set({ queue: this.state.queue.filter((x: QueuedMessage): boolean => x.id !== id) });
                return true;
            },
            paused: (threadId?: string): boolean => !!this.pausedQueues[(threadId || this.state.activeThreadId) as string],
            clear: (threadId?: string): void => {
                const tid: string = threadId || this.state.activeThreadId;
                this.set({ queue: this.state.queue.filter((q: QueuedMessage): boolean => q.threadId !== tid) });
                this.emit('queueCleared', { threadId: tid });
            }
        };

        this.threads = {
            list: (): (ThreadSummary & { running: boolean })[] => {
                const out: (ThreadSummary & { running: boolean })[] = [];
                const focused: ThreadState = this.activeThread();
                const hideOthers: boolean = !!(focused && focused.temporary);
                for (const id of Object.keys(this.state.threads)) {
                    if (hideOthers && id !== focused.id) {
                        continue;
                    }
                    const threadState: ThreadState = this.state.threads[id as string];
                    // Only a conversation a prompt was sent in is listed, including the one open now.
                    if (threadState.temporary || !threadState.rootIds.length) {
                        continue;
                    }
                    out.push({
                        id: threadState.id, title: this.threadTitle(threadState), pinned: threadState.pinned,
                        archived: threadState.archived, updatedAt: threadState.updatedAt,
                        running: !!this.runFor(threadState.id)
                    });
                }
                return out;
            },
            create: (): string => {
                const cur: ThreadState = this.activeThread();
                // The conversation being left stays listed only once a prompt was sent; an empty one is not a chat yet.
                if (cur && !cur.temporary && cur.rootIds.length) {
                    this.listedPaneThreads[cur.id] = true;
                }
                if (this.state.temporary) {
                    this.threads.setTemporary(false);
                }
                const now: ThreadState = this.activeThread();
                const onlyThread: boolean = Object.keys(this.state.threads).length === 1;
                // An empty conversation is reused only when it is the only one, unless it was just archived.
                if (onlyThread && now && !now.temporary && !now.archived && !now.rootIds.length &&
                    !this.skipEmptyReuse && !this.runFor(now.id)) {
                    return now.id;
                }
                this.skipEmptyReuse = false;
                const threadState: ThreadState = createThread(uid(), '');
                this.paneComposerLoaded[threadState.id] = true;
                const threads: { [id: string]: ThreadState } = Object.assign({}, this.state.threads);
                threads[threadState.id] = threadState;
                this.saveDraftNow(cur ? cur.id : null);
                const openPanes: string[] = this.state.panes || [this.state.activeThreadId];
                // New chat replaces the focused pane. A running conversation stays beside it only when a pane is already open.
                const panes: string[] = openPanes.length > 1 ?
                    openPanes.map((id: string): string => id === this.state.activeThreadId ? threadState.id : id) :
                    [threadState.id];
                if (this.runFor(this.state.activeThreadId) && panes.indexOf(this.state.activeThreadId) < 0 &&
                    openPanes.length > 1 && panes.length < (this.state.maxPanes || 6)) {
                    panes.unshift(this.state.activeThreadId);
                }
                this.set({
                    threads: threads, activeThreadId: threadState.id, panes: panes,
                    composer: Object.assign({}, EMPTY_COMPOSER, { tools: this.state.composer.tools })
                });
                this.emit('composerSet', {});
                this.emit('threadCreated', { threadId: threadState.id });
                return threadState.id;
            },
            switchTo: (id: string): void => {
                this.switchToThread(id);
            },
            rename: (id: string, title: string): void => {
                const t0: ThreadState = this.state.threads[id as string];
                const text: string = (title || '').trim();
                if (!t0 || !text) {
                    return;
                }
                const threadState: ThreadState = cloneThread(t0);
                threadState.title = text;
                this.writeThread(threadState);
                this.persist(id);
                this.emit('threadRenamed', { threadId: id, title: text });
            },
            pin: (id: string, pinned: boolean): void => {
                const t0: ThreadState = this.state.threads[id as string];
                if (!t0) {
                    return;
                }
                const threadState: ThreadState = cloneThread(t0);
                threadState.pinned = pinned;
                this.writeThread(threadState);
                this.persist(id);
                this.emit('threadPinned', { threadId: id, pinned: pinned });
            },
            archive: (id: string, archived: boolean): void => {
                const t0: ThreadState = this.state.threads[id as string];
                if (!t0) {
                    return;
                }
                const threadState: ThreadState = cloneThread(t0);
                threadState.archived = archived;
                this.writeThread(threadState);
                this.persist(id);
                this.emit(archived ? 'threadArchived' : 'threadUnarchived', { threadId: id, title: this.threadTitle(threadState) });
                if (archived && id === this.state.activeThreadId) {
                    this.skipEmptyReuse = true;
                    this.threads.create();
                }
            },
            delete: (id: string): ThreadState => {
                const threadState: ThreadState = this.state.threads[id as string];
                if (!threadState) {
                    return null;
                }
                if (this.runFor(id)) {
                    this.stopRun(null, undefined, undefined, id);
                }
                const threads: { [id: string]: ThreadState } = Object.assign({}, this.state.threads);
                delete threads[id as string];
                this.releaseHeldFiles(threadState);
                // The replacement of the open conversation is opened in the same state change, so `threadDeleted`
                // handlers already see the conversation that is open now (never the deleted id).
                const fresh: ThreadState = id === this.state.activeThreadId ? createThread(uid(), '') : null;
                if (fresh) {
                    threads[fresh.id] = fresh;
                    this.set({ threads: threads, activeThreadId: fresh.id });
                } else {
                    this.set({ threads: threads });
                }
                this.persistence.deleteThread(id);
                this.emit('threadDeleted', { threadId: id, title: this.threadTitle(threadState) });
                if (fresh) {
                    this.emit('threadCreated', { threadId: fresh.id });
                }
                return threadState;
            },
            restore: (thread: ThreadState): void => {
                this.writeThread(thread);
                this.persist(thread.id);
                this.emit('threadRestored', { threadId: thread.id, title: this.threadTitle(thread) });
            },
            deleteAll: (): void => {
                const running: string[] = Object.keys(this.paneRuns);
                for (let index: number = 0; index < running.length; index++) {
                    this.stopRun(null, undefined, undefined, running[index as number]);
                }
                const fresh: ThreadState = createThread(uid(), '');
                const threads: { [id: string]: ThreadState } = {};
                threads[fresh.id] = fresh;
                // Unsent text belongs to the deleted conversations (or to a temporary chat): it is not kept or saved.
                clearTimeout(this.draftTimer);
                this.draftSeq++;
                this.persistence.deleteAll();
                this.heldFiles = {};
                this.set({
                    threads: threads, activeThreadId: fresh.id, temporary: false,
                    composer: Object.assign({}, EMPTY_COMPOSER, { tools: this.state.composer.tools })
                });
                this.emit('composerSet', {});
                this.emit('threadsCleared', {});
                this.emit('threadCreated', { threadId: fresh.id });
            },
            setTemporary: (on: boolean): void => {
                if (on === this.state.temporary) {
                    return;
                }
                if (on) {
                    const threadState: ThreadState = createThread(uid(), '', true);
                    const threads: { [id: string]: ThreadState } = Object.assign({}, this.state.threads);
                    threads[threadState.id] = threadState;
                    this.saveDraftNow(this.state.activeThreadId);
                    (this as { prevActive?: string }).prevActive = this.state.activeThreadId;
                    // The temporary chat replaces the focused pane, whether or not the view is split.
                    const panes: string[] = (this.state.panes || [this.state.activeThreadId])
                        .map((id: string): string => id === this.state.activeThreadId ? threadState.id : id);
                    this.set({ threads: threads, activeThreadId: threadState.id, panes: panes, temporary: true });
                    this.emit('temporaryChat', { on: true, threadId: threadState.id });
                } else {
                    // Emits `temporaryChat` (`on: false`).
                    this.discardTemporary();
                }
            },
            search: (query: string): { thread: ThreadSummary; snippet: string }[] => {
                const text2: string = (query || '').trim().toLowerCase();
                const out: { thread: ThreadSummary; snippet: string }[] = [];
                const list: ThreadSummary[] = this.threads.list()
                    .sort((a: ThreadSummary, b: ThreadSummary): number => b.updatedAt - a.updatedAt);
                for (const s of list) {
                    if (!text2) {
                        out.push({ thread: s, snippet: '' });
                        continue;
                    }
                    const threadState: ThreadState = this.state.threads[s.id];
                    if (s.title.toLowerCase().indexOf(text2) > -1) {
                        out.push({ thread: s, snippet: '' });
                        continue;
                    }
                    for (const id of Object.keys(threadState.messages)) {
                        const m: MessageNode = threadState.messages[id as string];
                        // Answers are searched and shown as plain text (no Markdown symbols, code blocks or citation marks).
                        const text: string = m.role === 'assistant' ? plainPreview(messageText(m)) : messageText(m).replace(/\s+/g, ' ');
                        const at: number = text.toLowerCase().indexOf(text2);
                        if (at > -1) {
                            const start: number = Math.max(0, at - 30);
                            const end: number = at + text2.length + 60;
                            out.push({ thread: s, snippet: (start > 0 ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '') });
                            break;
                        }
                    }
                }
                return out;
            },
            fork: (messageId?: string, title?: string): string => {
                const src: ThreadState = this.activeThread();
                const path: MessageNode[] = activePath(src);
                let end: number = path.length - 1;
                if (messageId) {
                    end = -1;
                    path.forEach((n: MessageNode, i: number): void => {
                        if (n.id === messageId) {
                            end = i;
                        }
                    });
                }
                if (end < 0 || src.temporary) {
                    return null;
                }
                const running: RunState = this.runFor(src.id) && this.runFor(src.id).state;
                if (running && path.slice(0, end + 1).some((n: MessageNode): boolean => n.id === running.messageId)) {
                    this.blocked('toast.waitForResponse');
                    return null;
                }
                const t: ThreadState = createThread(uid(), title || src.title);
                const forkPoint: string = path[end as number].id;
                t.forkedFrom = { threadId: src.id, messageId: forkPoint, title: this.threadTitle(src) };
                let parent: string = null;
                for (const count of path.slice(0, end + 1)) {
                    const copy: MessageNode = Object.assign({}, count, {
                        id: uid(), parentId: parent, childIds: [], activeChildIndex: undefined
                    });
                    if (count.id === forkPoint) {
                        t.forkedFrom.localMessageId = copy.id;
                    }
                    delete copy.activeChildIndex;
                    if (copy.parts) {
                        copy.parts = copy.parts.slice();
                    }
                    addMessage(t, copy);
                    parent = copy.id;
                }
                t.updatedAt = this.now();
                const threads: { [id: string]: ThreadState } = Object.assign({}, this.state.threads);
                threads[t.id] = t;
                this.saveDraftNow(src.id);
                this.set({
                    threads: threads, activeThreadId: t.id,
                    composer: Object.assign({}, EMPTY_COMPOSER, { tools: this.state.composer.tools })
                });
                this.persist(t.id);
                this.emit('composerSet', {});
                this.emit('threadForked', { threadId: t.id, title: this.threadTitle(t), sourceThreadId: src.id, messageId: path[end as number].id, messages: end + 1 });
                return t.id;
            },
            beginFork: (messageId: string): boolean => {
                const src: ThreadState = this.activeThread();
                if (!src || src.temporary || !messageId || !src.messages[messageId as string]) {
                    return false;
                }
                const running: RunState = this.runFor(src.id) && this.runFor(src.id).state;
                if (running && running.messageId === messageId) {
                    this.blocked('toast.waitForResponse');
                    return false;
                }
                this.set({ pendingFork: { threadId: src.id, messageId: messageId, title: this.threadTitle(src) } });
                return true;
            },
            cancelFork: (): void => {
                if (this.state.pendingFork) {
                    this.set({ pendingFork: null });
                }
            }
        };

        this.model = {
            get: (): ModelInfo => this.currentModel(),
            set: (id: string): boolean => {
                if (!id || !this.modelKnown(id, this.state.config)) {
                    this.emit('modelRejected', { modelId: id || '' });
                    return false;
                }
                if (this.runFor()) {
                    // The running response keeps its model; the new one is used from the next request.
                    this.pendingModel = id === this.state.model ? null : id;
                    if (this.pendingModel) {
                        this.emit('modelChangePending', { model: this.modelInfo(id).name, modelId: id });
                    }
                    return true;
                }
                this.pendingModel = null;
                if (id === this.state.model) {
                    return true;
                }
                this.set({ model: id });
                this.savePrefs({ model: id });
                this.emit('modelChanged', { model: this.modelInfo(id).name, modelId: id });
                return true;
            }
        };

        this.interaction = {
            get: (): RuntimeInteractionMode => this.state.interactionMode || 'agent',
            agentId: (): string => this.state.selectedAgentId || null,
            setMode: (mode: RuntimeInteractionMode): void => {
                const next: RuntimeInteractionMode = mode === 'plan' || mode === 'ask' ? mode : 'agent';
                if (next === this.state.interactionMode && !this.state.selectedAgentId) {
                    return;
                }
                this.set({ interactionMode: next, selectedAgentId: null });
                this.savePrefs({ interactionMode: next, selectedAgentId: null });
                this.emit('interactionModeChanged', this.modePayload(this.modeItem(next), next));
            },
            setAgent: (id: string): boolean => {
                const agent: CustomAgent = this.customAgent(id);
                if (!agent) {
                    return false;
                }
                this.set({ interactionMode: 'agent', selectedAgentId: agent.id });
                this.savePrefs({ interactionMode: 'agent', selectedAgentId: agent.id });
                this.emit('interactionModeChanged', this.modePayload(agent, 'agent'));
                return true;
            }
        };

        this.connectors = {
            setEnabled: (connectorId: string, enabled: boolean): void => {
                this.mapConnector(connectorId, (c: Connector): void => { c.enabled = enabled; });
                if (this.o.transport.setConnectorEnabled) {
                    this.o.transport.setConnectorEnabled(connectorId, enabled);
                }
                this.savePrefs((p: Preferences): Preferences => {
                    const connectors: { [id: string]: boolean } = Object.assign({}, p.connectors || {});
                    connectors[connectorId as string] = enabled;
                    return { connectors: connectors };
                });
                this.emit('connectorToggled', { connector: connectorId, enabled: enabled });
                this.emit('audit', { type: 'connector.toggled', connector: connectorId, enabled: enabled });
            },
            setPermission: (connectorId: string, toolId: string, permission: ToolPermission): void => {
                this.mapConnector(connectorId, (c: Connector): void => {
                    if (!c.tools.some((t: ConnectorTool): boolean => t.id === toolId)) {
                        c.tools = c.tools.concat([{ id: toolId }]);
                    }
                    c.tools = c.tools.map((t: ConnectorTool): ConnectorTool =>
                        t.id === toolId ? Object.assign({}, t, { permission: permission }) : t);
                });
                if (this.o.transport.setPermission) {
                    this.o.transport.setPermission(connectorId, toolId, permission);
                }
                this.savePrefs((p: Preferences): Preferences => {
                    const perms: { [key: string]: string } = Object.assign({}, p.permissions || {});
                    perms[connectorId + '.' + toolId] = permission;
                    return { permissions: perms };
                });
                this.emit('toolPermissionChanged', { tool: connectorId + '.' + toolId, permission: permission });
                this.emit('audit', { type: 'permission.changed', tool: connectorId + '.' + toolId, permission: permission });
            },
            add: (c: { name: string; serverUrl: string; authorization?: string; description?: string }): string => {
                const base: string = (c.name || 'mcp').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'mcp';
                let id: string = base;
                for (let index: number = 2; this.connector(id); index++) {
                    id = base + '_' + index;
                }
                const connector: Connector = {
                    id: id, name: c.name, description: c.description || c.serverUrl, serverUrl: c.serverUrl,
                    authorization: c.authorization || undefined, transport: 'Remote MCP', status: 'connected', enabled: true, custom: true,
                    tools: []
                };
                const list: () => string = (): string => {
                    const all: Connector[] = (this.state.config.connectors || []).concat([connector]);
                    this.set({ config: Object.assign({}, this.state.config, { connectors: all }) });
                    this.saveCustomConnectors();
                    this.emit('connectorAdded', { connector: id, serverUrl: c.serverUrl });
                    return id;
                };
                if (!this.o.customConnectorAdd || this.o.transport.connect) {
                    return list();
                }
                // No `connect` on the transport: the host decides whether and how the server is listed.
                let added: string = null;
                const headers: { [name: string]: string } = {};
                if (c.authorization) {
                    headers['Authorization'] = 'Bearer ' + c.authorization;
                }
                this.o.customConnectorAdd({ name: c.name, url: c.serverUrl, headers: headers },
                                          (r: { status?: 'connected' | 'needs_auth' | 'error'; cancel?: boolean }): void => {
                                              if (this.disposed || (r && r.cancel)) {
                                                  return;
                                              }
                                              const status: string = r && r.status;
                                              connector.status = status === 'needs_auth' || status === 'error' ? status : 'connected';
                                              added = list();
                                          });
                return added;
            },
            remove: (connectorId: string): void => {
                const connector2: Connector = this.connector(connectorId);
                if (!connector2 || !connector2.custom) {
                    return;
                }
                this.set({ config: Object.assign({}, this.state.config, {
                    connectors: (this.state.config.connectors || []).filter((x: Connector): boolean => x.id !== connectorId) }) });
                this.saveCustomConnectors();
                this.emit('connectorRemoved', { connector: connectorId });
            },
            connect: async (connectorId: string): Promise<void> => {
                if (this.o.transport.connect) {
                    await this.o.transport.connect(connectorId);
                }
                this.mapConnector(connectorId, (c: Connector): void => { c.status = 'connected'; c.enabled = true; });
                this.emit('connectorConnected', { connector: connectorId });
            }
        };
    }

    /**
     * Calls an optional transport method; an exception becomes a `transportError` event instead of breaking the runtime.
     *
     * @param {string} method - Transport method name (for the event).
     * @param {Function} fn - The call.
     * @returns {*} The call's result, or undefined when it threw.
     */
    private safely<T>(method: string, fn: () => T): T {
        try {
            return fn();
        } catch (e) {
            this.emit('transportError', { method: method, message: e && e.message ? e.message : String(e) });
            return undefined;
        }
    }

    /**
     * Asks the host whether a user action may go ahead (`uiAction`, `checkpointRestore`). A host handler that throws
     * cancels the action (`hostError` event).
     *
     * @param {string} name - Action name.
     * @param {Object} payload - Event data.
     * @returns {boolean} True when the action may go ahead.
     */
    private hostAllows(name: string, payload: { [key: string]: unknown }): boolean {
        if (!this.o.confirm) {
            return true;
        }
        try {
            return this.o.confirm(name, payload) !== false;
        } catch (e) {
            this.emit('hostError', { event: name, message: e && e.message ? e.message : String(e) });
            return false;
        }
    }

    /**
     * True when the prompt input holds something that may be sent (text or ready files, no upload pending, no blocked
     * sensitive data, within the length, usage and budget limits). Whether a response runs is checked by the caller.
     *
     * @param {string} threadId - Pane to check. Defaults to the focused composer.
     * @returns {boolean} Ready to send or queue.
     */
    private composerReady(threadId?: string): boolean {
        const tid: string = threadId || this.state.activeThreadId;
        const stored: ComposerState = this.paneComposers[tid as string];
        const child: ComposerState = tid === this.state.activeThreadId || !stored ? this.state.composer : stored;
        if (this.isLimited()) {
            return false;
        }
        const budget: BudgetCheck = this.budgetStatus(threadId);
        if (budget && budget.level === 'exceeded') {
            return false;
        }
        if (child.attachedFiles.some((a: Attachment): boolean => a.status === 'uploading')) {
            return false;
        }
        const hasText: boolean = child.segments.some((s: Segment): boolean => s.type === 'mention' || !!(s.text || '').trim());
        const ready: boolean = child.attachedFiles.some((a: Attachment): boolean => a.status === 'ready');
        if (!hasText && !ready) {
            return false;
        }
        if (child.sensitive.length && this.o.redactSensitiveData === false) {
            return false;
        }
        if (child.attachedFiles.some((a: Attachment): boolean => !!(a.sensitive && a.sensitive.length))) {
            return false;
        }
        return segmentsText(child.segments).length <= this.promptMaxChars();
    }

    /**
     * Longest prompt that can be sent (`config.limits.promptMaxChars`, default 32000).
     *
     * @returns {number} Characters.
     */
    public promptMaxChars(): number {
        const index: number = this.state.config.limits && this.state.config.limits.promptMaxChars;
        return index > 0 ? Math.floor(index) : 32000;
    }

    /**
     * Attachment limits from the configuration; values that are not positive use the defaults.
     *
     * @returns {Object} Limits.
     */
    public attachmentLimits(): { maxFiles: number; maxBytes: number; allowed: string[]; thumbBytes: number } {
        const cfg: Config['attachedFiles'] = this.state.config.attachedFiles || {};
        const pos: (v: number, d: number) => number = (v: number, d: number): number => typeof v === 'number' && v > 0 ? Math.floor(v) : d;
        const thumb: number = (cfg as { thumbnailMaxBytes?: number }).thumbnailMaxBytes;
        return {
            maxFiles: pos(cfg.maxFiles, 5), maxBytes: pos(cfg.maxBytes, 20971520), allowed: parseFileTypes(cfg.allowedExtensions || []),
            thumbBytes: typeof thumb === 'number' ? Math.max(0, thumb) : 4194304
        };
    }

    /**
     * Stops the active run (user stop, `sendNow` or a response budget).
     *
     * @param {string} reason - `budget` when a response limit stopped it; null for a user stop.
     * @param {Object} limit - The limit that stopped it (`budget`).
     * @param {string} limit.kind - `tokens` or `cost`.
     * @param {number} limit.limit - The limit value.
     * @param {string} cause - Reported as `runCancelled.reason` for a stop without `reason`: `user` (default), `host`
     * (`promptRequest` cancelled), `rebuild` or `destroy`.
     * @param {string} threadId - Pane whose run stops. Defaults to the focused pane.
     * @param {Event} event - Browser event that started a user stop. Omitted for host, rebuild and destroy.
     * @returns {void}
     */
    private stopRun(reason: 'budget' | null, limit?: { kind: 'tokens' | 'cost'; limit: number },
                    cause?: string, threadId: string = this.state.activeThreadId, event?: Event): void {
        const active: ActiveRun = this.runFor(threadId);
        if (!active || active.finished) {
            return;
        }
        active.cancelled = true;
        if (active.handle) {
            this.safely('abort', (): void => active.handle.abort());
        }
        if (active.state.runId) {
            this.safely('cancel', (): void => this.o.transport.cancel(active.state.runId));
        }
        const run: RunState = active.state;
        const now: number = this.now();
        const closedAgents: Part[] = [];
        this.updateMessage(run.threadId, run.messageId, (m: MessageNode): void => {
            this.closeOpenParts(m, now, 'stopped', run.pendingInputs, closedAgents);
            m.status = 'stopped';
            m.stopReason = reason;
            m.budgetStop = reason === 'budget' && limit ? limit : null;
            m.canContinue = !reason && (m.parts || []).some((p: MessagePart): boolean => p.type === 'text' && !!(p as TextPart).text);
            this.applyFallbacks(active, m, now);
        });
        active.finished = true;
        this.releaseRun(active);
        this.touch(run.threadId);
        this.persist(run.threadId);
        this.pausedQueues[run.threadId] = true;
        this.emitClosedAgents(closedAgents, run);
        const cancelled: { [key: string]: unknown } = { ms: Math.round(now - run.startedAt), reason: reason || cause || 'user' };
        if (event) {
            cancelled.event = event;
        }
        this.emitRun(run, 'runCancelled', cancelled);
        this.checkConversationBudget(run.threadId);
        this.applyPendingModel();
    }

    /**
     * Saves the user's MCP connectors (without tokens and discovered tools).
     *
     * @returns {void}
     */
    private saveCustomConnectors(): void {
        const list: Connector[] = (this.state.config.connectors || []).filter((c: Connector): boolean => !!c.custom)
            .map((c: Connector): Connector => ({
                id: c.id, name: c.name, description: c.description, serverUrl: c.serverUrl, transport: c.transport,
                status: 'connected', enabled: c.enabled, custom: true, tools: []
            }));
        this.savePrefs({ customConnectors: list });
    }

    /**
     * Releases the held files of the attachments of a conversation's messages.
     *
     * @param {ThreadState} t - Conversation.
     * @returns {void}
     */
    private releaseHeldFiles(t: ThreadState): void {
        if (!t) {
            return;
        }
        for (const id of Object.keys(t.messages || {})) {
            for (const item of t.messages[id as string].attachedFiles || []) {
                delete this.heldFiles[item.fileId || item.localId];
            }
        }
    }

    /**
     * The original `File` of an attachment that had no upload route, while it is held (see `PromptRequestEventArgs.files`).
     *
     * @param {string} fileId - File id of the attachment.
     * @returns {File} The file, or null when it is not held (uploaded, reloaded or released).
     */
    public heldFile(fileId: string): File {
        return (fileId && this.heldFiles[fileId as string]) || null;
    }

    private mapConnector(id: string, fn: (c: Connector) => void): void {
        const connectors: Connector[] = (this.state.config.connectors || []).map((c: Connector): Connector => {
            if (c.id !== id) {
                return c;
            }
            const copy: Connector = Object.assign({}, c, { tools: c.tools.slice() });
            fn(copy);
            return copy;
        });
        this.set({ config: Object.assign({}, this.state.config, { connectors: connectors }) });
    }

    private discardTemporary(): void {
        const threads: { [id: string]: ThreadState } = Object.assign({}, this.state.threads);
        const cur: ThreadState = this.activeThread();
        if (cur && cur.temporary) {
            if (this.runFor(cur.id)) {
                this.stopRun(null, undefined, undefined, cur.id);
            }
            this.releaseHeldFiles(cur);
            delete threads[cur.id];
        }
        let back: string = (this as { prevActive?: string }).prevActive;
        if (!back || !threads[back as string]) {
            back = Object.keys(threads)[0];
        }
        if (!back) {
            const threadState: ThreadState = createThread(uid(), '');
            threads[threadState.id] = threadState;
            back = threadState.id;
        }
        // Unsent text of the temporary chat is dropped with it: it must never become the draft of another conversation.
        clearTimeout(this.draftTimer);
        // The temporary chat is gone from state.threads: its split pane must point at the restored
        // conversation instead, or the pane is orphaned (blank title, cannot be focused).
        const tempId: string = cur && cur.temporary ? cur.id : null;
        let panes: string[] = this.state.panes || [this.state.activeThreadId];
        if (tempId && panes.indexOf(tempId) >= 0) {
            panes = panes.map((id: string): string => id === tempId ? back : id)
                .filter((id: string, index: number, all: string[]): boolean => all.indexOf(id) === index);
        }
        this.set({
            threads: threads, activeThreadId: back, panes: panes, temporary: false,
            composer: Object.assign({}, EMPTY_COMPOSER, { tools: this.state.composer.tools })
        });
        this.revokeUrls();
        this.emit('composerSet', {});
        this.loadDraft(back);
        // `discarded`: the temporary chat had messages (they are gone now).
        this.emit('temporaryChat', { on: false, threadId: back, discarded: !!(cur && cur.temporary && cur.rootIds.length) });
    }

    private setAttachments(list: Attachment[]): void {
        this.set({ composer: Object.assign({}, this.state.composer, { attachedFiles: list }) });
    }

    private patchAttachment(localId: string, patch: Partial<Attachment>): void {
        const list: Attachment[] = this.state.composer.attachedFiles.map((a: Attachment): Attachment =>
            a.localId === localId ? Object.assign({}, a, patch) : a);
        this.setAttachments(list);
    }

    /**
     * Reads the text of text files before they are uploaded: sensitive data is redacted from the uploaded copy
     * (`redactSensitiveData`) or the file is held back and marked (the user removes it).
     *
     * @param {string} localId - Attachment id.
     * @param {File} file - File.
     * @returns {void}
     */
    private prepareUpload(localId: string, file: File): void {
        if (!isTextFile(file.name, file.type) || file.size > TEXT_SCAN_MAX_BYTES || typeof FileReader === 'undefined') {
            this.uploadFile(localId, file);
            return;
        }
        const reader: FileReader = new FileReader();
        reader.onload = (): void => {
            if (this.disposed || !this.uploads[localId as string]) {
                return;
            }
            const text: string = String(reader.result || '');
            const hits: SensitiveHit[] = scanSensitive(text);
            if (!hits.length) {
                this.uploadFile(localId, file);
            } else if (this.o.redactSensitiveData !== false) {
                const result2: { text: string; count: number } = redactText(text);
                let copy: File;
                try {
                    copy = new File([result2.text], file.name, { type: file.type || 'text/plain' });
                } catch (e) {
                    copy = file;
                }
                this.patchAttachment(localId, { redactedCount: result2.count });
                this.emit('redacted', { count: result2.count, file: file.name });
                this.uploadFile(localId, copy);
            } else {
                this.patchAttachment(localId, { status: 'ready', sensitive: hits });
                this.emit('sensitiveDetected', { types: hits.map((h: SensitiveHit): string => h.id), file: file.name });
            }
        };
        reader.onerror = (): void => {
            this.uploadFile(localId, file);
        };
        try {
            reader.readAsText(file);
        } catch (e) {
            // Not a readable Blob: upload it as it is.
            this.uploadFile(localId, file);
        }
    }

    private uploadFile(localId: string, file: File): void {
        const host: boolean = !!this.o.upload;
        const up: (f: File) => Promise<{ fileId: string; thumbnailUrl?: string }> =
            this.o.upload || (this.o.transport.upload ?
                (f: File): Promise<{ fileId: string; thumbnailUrl?: string }> => this.o.transport.upload(f) : null);
        if (!up) {
            if (this.o.holdFiles) {
                // No upload route on the host path: the file stays in the browser and the host reads it
                // (`PromptRequestEventArgs.files`).
                this.heldFiles[localId as string] = file;
            }
            this.patchAttachment(localId, { status: 'ready', fileId: localId });
            return;
        }
        const entry: { file: File; via?: 'host' | 'transport' } = this.uploads[localId as string];
        if (entry) {
            entry.via = host ? 'host' : 'transport';
        }
        let call: Promise<{ fileId: string; thumbnailUrl?: string }>;
        try {
            call = up(file);
        } catch (e) {
            call = Promise.reject(e);
        }
        call.then((r: { fileId: string; thumbnailUrl?: string }): void => {
            const fileId: string = r && r.fileId ? String(r.fileId) : localId;
            if (this.removedUploads[localId as string]) {
                // Removed while it was uploading: remove the stored file too.
                const removal: { customHeaders: { name: string; value: string }[];
                    customFormData: { [key: string]: Object }[]; postRawFile: boolean; rawFile?: File } =
                    this.removedUploads[localId as string];
                delete this.removedUploads[localId as string];
                this.removeStored(fileId, host ? 'host' : 'transport', !!(r && r.fileId),
                                  removal.customHeaders, removal.customFormData, removal.rawFile, removal.postRawFile);
                return;
            }
            const cur: Attachment = this.state.composer.attachedFiles
                .filter((a: Attachment): boolean => a.localId === localId)[0];
            if (!cur) {
                return;
            }
            const patch: Partial<Attachment> = { status: 'ready', fileId: fileId };
            if (r && r.thumbnailUrl) {
                // The server's thumbnail replaces the local preview.
                patch.thumbnailUrl = r.thumbnailUrl;
            }
            this.patchAttachment(localId, patch);
            if (r && r.thumbnailUrl && cur.thumbnailUrl && cur.thumbnailUrl !== r.thumbnailUrl) {
                this.revokeUrls();
            }
            if (!(r && r.fileId) && entry) {
                // No id from the uploader: nothing stored to remove later.
                delete entry.via;
            }
        }, (err: Error): void => {
            delete this.removedUploads[localId as string];
            const cur: Attachment = this.state.composer.attachedFiles
                .filter((a: Attachment): boolean => a.localId === localId)[0];
            if (!cur) {
                return;
            }
            this.patchAttachment(localId, { status: 'error', error: this.text('composer.uploadFailed', 'Upload failed') });
            this.blocked('toast.uploadFailed', { name: cur.name });
            // The chip shows a localized message; the cause (for example the HTTP status) goes to the host.
            this.emit('attachmentFailed', { name: cur.name, size: cur.size, reason: err && err.message ? err.message : String(err || '') });
        });
    }

    /**
     * Localized text through `RuntimeOptions.t`, or the English fallback.
     *
     * @param {string} key - String key.
     * @param {string} fallback - English text.
     * @returns {string} Text.
     */
    private text(key: string, fallback: string): string {
        const text2: string = this.o.t ? this.o.t(key) : '';
        return text2 && text2 !== key ? text2 : fallback;
    }

    /**
     * Removes a stored file with the remover of the uploader that stored it.
     *
     * @param {string} fileId - Stored file id.
     * @param {string} via - Uploader: `host` (attachmentSettings.saveUrl) or `transport`.
     * @param {boolean} stored - False when the uploader returned no id (nothing to remove).
     * @param {Object[]} customHeaders - Headers supplied by the removing event.
     * @param {Object[]} customFormData - Form fields supplied by the removing event.
     * @param {File} rawFile - Original file, when the host still holds it.
     * @param {boolean} postRawFile - Send the original file instead of the stored id.
     * @returns {void}
     */
    private removeStored(
        fileId: string, via: 'host' | 'transport', stored: boolean,
        customHeaders: { name: string; value: string }[] = [],
        customFormData: { [key: string]: Object }[] = [],
        rawFile?: File, postRawFile: boolean = false
    ): void {
        if (!fileId || !stored) {
            return;
        }
        if (via === 'host') {
            if (this.o.removeUpload) {
                this.safely('removeUpload', (): void => {
                    this.o.removeUpload(fileId, customHeaders, customFormData, rawFile, postRawFile);
                });
            }
        } else if (this.o.transport.removeUpload) {
            this.safely('removeUpload', (): void => { this.o.transport.removeUpload(fileId); });
        }
    }

    /**
     * Drops the kept files of attachedFiles that left the prompt input; `remove` also removes the stored files.
     *
     * @param {Attachment[]} list - Attachments.
     * @param {boolean} remove - Removed by the user (or cleared) rather than sent or queued.
     * @param {Object[]} customHeaders - Headers supplied by the removing event.
     * @param {Object[]} customFormData - Form fields supplied by the removing event.
     * @param {File} rawFile - Original file, when the host still holds it.
     * @param {boolean} postRawFile - Send the original file instead of the stored id.
     * @returns {void}
     */
    private forgetUploads(
        list: Attachment[], remove: boolean, customHeaders: { name: string; value: string }[] = [],
        customFormData: { [key: string]: Object }[] = [], rawFile?: File,
        postRawFile: boolean = false
    ): void {
        for (const item of list || []) {
            const entry: { file: File; via?: 'host' | 'transport' } = this.uploads[item.localId];
            if (remove) {
                delete this.heldFiles[item.localId];
            }
            if (!remove) {
                if (entry) {
                    // Keep only which uploader stored it (recent files).
                    this.uploads[item.localId] = { file: null, via: entry.via };
                }
                continue;
            }
            if (item.status === 'uploading') {
                this.removedUploads[item.localId] = {
                    customHeaders: customHeaders, customFormData: customFormData,
                    rawFile: rawFile || (entry && entry.file), postRawFile: postRawFile
                };
            } else if (item.status === 'ready' && entry && entry.via) {
                this.removeStored(item.fileId, entry.via, true, customHeaders, customFormData,
                                  rawFile || entry.file, postRawFile);
            }
            delete this.uploads[item.localId];
        }
    }

    /**
     * Adds sent attachedFiles stored by an uploader to the recent files (newest first, without duplicates).
     *
     * @param {Attachment[]} atts - Sent attachedFiles.
     * @returns {void}
     */
    private rememberUploads(atts: Attachment[]): void {
        let changed: boolean = false;
        for (const item2 of atts) {
            const entry: { file: File; via?: 'host' | 'transport' } = this.uploads[item2.localId];
            delete this.uploads[item2.localId];
            if (!entry || !entry.via || !item2.fileId) {
                continue;
            }
            this.recentUploads = [{ id: item2.fileId, name: item2.name, size: item2.size }].concat(
                this.recentUploads.filter((x: RecentFile): boolean => x.id !== item2.fileId)).slice(0, RECENT_FILES_MAX);
            changed = true;
        }
        if (changed) {
            const list: RecentFile[] = this.recentUploads.slice();
            this.savePrefs({ recentFiles: list } as Preferences);
            this.emit('recentFilesChanged', { count: list.length });
        }
    }

    private revokeUrls(): void {
        if (typeof URL !== 'undefined' && URL.revokeObjectURL) {
            // Previews still shown in the prompt input, the queue or sent messages are kept.
            const inUse: string[] = this.state.composer.attachedFiles.map((a: Attachment): string => a.thumbnailUrl)
                .filter((u: string): boolean => !!u);
            for (const query of this.state.queue) {
                for (const item3 of query.attachedFiles) {
                    if (item3.thumbnailUrl) {
                        inUse.push(item3.thumbnailUrl);
                    }
                }
            }
            for (const id of Object.keys(this.state.threads)) {
                const threadState: ThreadState = this.state.threads[id as string];
                for (const mid of Object.keys(threadState.messages)) {
                    for (const item4 of threadState.messages[mid as string].attachedFiles || []) {
                        if (item4.thumbnailUrl) {
                            inUse.push(item4.thumbnailUrl);
                        }
                    }
                }
            }
            this.objectUrls = this.objectUrls.filter((u: string): boolean => {
                if (inUse.indexOf(u) > -1) {
                    return true;
                }
                URL.revokeObjectURL(u);
                return false;
            });
        }
    }

    /**
     * Saves preferences after the writes already queued, merging into what is stored then, so changes made in the same
     * tick never overwrite each other.
     *
     * @param {Preferences | Function} patch - Values to store, or a function of the stored preferences that returns them.
     * @returns {void}
     */
    private savePrefs(patch: Preferences | ((stored: Preferences) => Preferences)): void {
        this.prefsQueue = this.prefsQueue.then((): Promise<Preferences> => this.persistence.loadPreferences())
            .then((p: Preferences): void => {
                const stored: Preferences = p || {};
                const next: Preferences = typeof patch === 'function' ? patch(stored) : patch;
                const merged: Preferences = Object.assign({}, stored, next);
                this.prefs = merged;
                this.persistence.savePreferences(merged);
            }).catch((): void => undefined);
        // Keep the preferences in memory current right away.
        this.prefs = Object.assign({}, this.prefs, typeof patch === 'function' ? patch(this.prefs || {}) : patch);
    }

    private scheduleDraft(): void {
        clearTimeout(this.draftTimer);
        // The user is typing: a draft that is still loading must not replace the new text.
        this.draftSeq++;
        const id: string = this.state.activeThreadId;
        this.draftTimer = window.setTimeout((): void => this.saveDraftNow(id), 500);
    }

    private saveDraftNow(threadId: string): void {
        clearTimeout(this.draftTimer);
        const threadState: ThreadState = threadId ? this.state.threads[threadId as string] : null;
        if (!threadState || threadState.temporary || threadId !== this.state.activeThreadId) {
            return;
        }
        const child: ComposerState = this.state.composer;
        const empty: boolean = !child.segments.length && !child.quote && !child.tools.length;
        this.persistence.saveDraft(threadId, empty ? null : { segments: child.segments, quote: child.quote, tools: child.tools });
    }

    private async loadDraft(threadId: string): Promise<void> {
        const seq: number = ++this.draftSeq;
        const d: Draft = await this.persistence.loadDraft(threadId);
        // A prompt set before render wins over a stored draft of the same conversation.
        if (this.initialPrompt && this.state.activeThreadId === threadId && !this.disposed) {
            this.composer.setText(this.initialPrompt);
            this.initialPrompt = '';
            this.paneComposerLoaded[threadId as string] = true;
            return;
        }
        if (this.state.activeThreadId === threadId && seq === this.draftSeq && !this.disposed) {
            if (d) {
                this.set({
                    composer: Object.assign({}, this.state.composer, {
                        segments: d.segments || [], quote: d.quote || null, tools: normalizeTools(d.tools || [], this.state.config),
                        sensitive: scanSegments(d.segments || [], [d.quote])
                    })
                });
                this.emit('composerSet', {});
            }
            this.paneComposerLoaded[threadId as string] = true;
        }
    }

    /**
     * Seeds threads (EJ-COMPAT-02). Replaces non-temporary threads that have the same ids, except a conversation seeded from
     * the same data (`seedHash`), which keeps what the user added to it. Seeded conversations are saved.
     *
     * @param {ThreadState[]} threads - Threads to add.
     * @param {string} activeId - Thread to select.
     * @param {string[]} drop - Conversations seeded earlier that the new seed no longer contains; they are removed.
     * @returns {void}
     */
    public seed(threads: ThreadState[], activeId?: string, drop?: string[]): void {
        const map: { [id: string]: ThreadState } = Object.assign({}, this.state.threads);
        const cur: ThreadState = this.activeThread();
        if (cur && !cur.rootIds.length && !cur.temporary && threads.length) {
            delete map[cur.id];
        }
        const changed: string[] = [];
        for (const threadState of threads) {
            const old: ThreadState = map[threadState.id];
            if (old && !old.temporary && threadState.seedHash && old.seedHash === threadState.seedHash) {
                continue;
            }
            map[threadState.id] = threadState;
            changed.push(threadState.id);
        }
        const removed: string[] = (drop || []).filter((id: string): boolean => !!map[id as string] && !map[id as string].temporary &&
            !threads.some((threadState: ThreadState): boolean => threadState.id === id) && !this.runFor(id));
        for (const id of removed) {
            this.releaseHeldFiles(map[id as string]);
            delete map[id as string];
        }
        if (!Object.keys(map).length) {
            const empty: ThreadState = createThread(uid(), '');
            map[empty.id] = empty;
        }
        const active: string = activeId && map[activeId as string] ? activeId :
            (map[this.state.activeThreadId] ? this.state.activeThreadId : threads.length ? threads[0].id : Object.keys(map)[0]);
        // The empty conversation seeding replaces is also the open pane, so the pane follows the seeded conversation.
        const panes: string[] = (this.state.panes || []).map((id: string): string => map[id as string] ? id : active)
            .filter((id: string, i: number, all: string[]): boolean => all.indexOf(id) === i);
        this.set({ threads: map, activeThreadId: active, panes: panes.length ? panes : [active] });
        for (const id of removed) {
            this.persistence.deleteThread(id);
        }
        // Seeded conversations are stored like any other, so they survive a reload before the user changes them.
        for (const id of changed) {
            this.persist(id);
        }
        this.reparseSeeded();
    }

    /**
     * Adds a finished answer to a conversation outside a run (host answers given without a running response) and stores it.
     *
     * @param {string} threadId - Conversation id.
     * @param {MessageNode} message - Assistant message; `parentId` is its prompt.
     * @returns {void}
     */
    public addResponse(threadId: string, message: MessageNode): void {
        const t0: ThreadState = this.state.threads[threadId as string];
        if (!t0 || (message.parentId && !t0.messages[message.parentId])) {
            return;
        }
        const threadState: ThreadState = cloneThread(t0);
        addMessage(threadState, message);
        this.writeThread(threadState);
        this.persist(threadState.id);
    }

    /**
     * Parses mentions of seeded prompts again with the current configuration: seeds are created from the host configuration
     * before connectors and skills of the server or provider are known.
     *
     * @returns {void}
     */
    private reparseSeeded(): void {
        let threads: { [id: string]: ThreadState } = null;
        const changed: string[] = [];
        for (const id of Object.keys(this.state.threads)) {
            const threadState: ThreadState = this.state.threads[id as string];
            if (!threadState.seedHash) {
                continue;
            }
            let copy: ThreadState = null;
            for (const mid of Object.keys(threadState.messages)) {
                const messageNode: MessageNode = threadState.messages[mid as string];
                // Only plain-text prompts can gain mentions (prompts sent here were parsed when sent).
                if (messageNode.role !== 'user' || (messageNode.segments || []).some((s: Segment): boolean => s.type !== 'text')) {
                    continue;
                }
                const text: string = segmentsText(messageNode.segments);
                if (!/(^|\s)[@/]/.test(text)) {
                    continue;
                }
                const segs: Segment[] = this.parseMentions(text);
                if (segs.some((s: Segment): boolean => s.type === 'mention')) {
                    copy = copy || cloneThread(threadState);
                    copy.messages[mid as string] = Object.assign({}, messageNode, { segments: segs });
                }
            }
            if (copy) {
                threads = threads || Object.assign({}, this.state.threads);
                threads[copy.id] = copy;
                changed.push(copy.id);
            }
        }
        if (threads) {
            this.set({ threads: threads });
            for (const id of changed) {
                this.persist(id);
            }
        }
    }

    /**
     * Starter prompts from configuration.
     *
     * @returns {StarterPrompt[]} Starter prompts.
     */
    public starterPrompts(): StarterPrompt[] {
        return this.state.config.starterPrompts || [];
    }

    /**
     * Sets the speaking message id (read aloud state shared by every view).
     *
     * @param {string} id - Message id, or null when nothing is speaking.
     * @returns {void}
     */
    public setSpeaking(id: string | null): void {
        this.set({ speakingId: id });
    }

    /**
     * Stored preferences (loaded by `init`).
     *
     * @returns {Preferences} Copy of the preferences.
     */
    public preferences(): Preferences {
        return Object.assign({}, this.prefs || {});
    }

    /**
     * Whether the session permission mode workflow (`enablePermissionMode`) is active.
     *
     * @returns {boolean} Enabled.
     */
    public isPermissionModeEnabled(): boolean {
        return this.permissionModeEnabled;
    }

    /**
     * Enables or disables the session permission mode workflow (`enablePermissionMode`).
     *
     * @param {boolean} enabled - Enabled flag.
     * @returns {void}
     */
    public setPermissionModeEnabled(enabled: boolean): void {
        const next: boolean = !!enabled;
        if (this.permissionModeEnabled === next) {
            return;
        }
        this.permissionModeEnabled = next;
        if (next && this.prefs && this.isValidPermissionMode(this.prefs.permissionMode)) {
            this.permissionMode = this.prefs.permissionMode;
        }
        this.set({});
    }

    /**
     * Current permission mode (`auto`, `manual`, or `bypass`).
     *
     * @returns {PermissionMode} Mode.
     */
    public getPermissionMode(): PermissionMode {
        return this.permissionMode;
    }

    /**
     * Sets the permission mode (`auto`, `manual`, or `bypass`). Stored in preferences when `enablePermissionMode` is true.
     *
     * @param {PermissionMode} mode - Mode to set.
     * @returns {boolean} True when valid.
     */
    public setPermissionMode(mode: PermissionMode): boolean {
        const next: string = String(mode || '').trim().toLowerCase();
        if (!this.isValidPermissionMode(next)) {
            return false;
        }
        this.permissionMode = next as PermissionMode;
        if (this.permissionModeEnabled) {
            this.savePrefs({ permissionMode: this.permissionMode });
        }
        this.emit('permissionModeChanged', { mode: this.permissionMode });
        this.set({});
        return true;
    }

    private isValidPermissionMode(mode: unknown): mode is PermissionMode {
        return mode === 'auto' || mode === 'manual' || mode === 'bypass';
    }

    /**
     * Rejects the proposed Plan and clears its queued actions without running them.
     *
     * @param {string} planId - Optional plan id (defaults to the active proposed plan).
     * @param {string} feedback - Optional rejection reason.
     * @returns {void}
     */
    public rejectPlan(planId?: string, feedback?: string): void {
        const plan: PlanPart = this.proposedPlan(planId);
        if (plan) {
            this.thread.decidePlan(plan.planId, { approved: false, feedback: feedback });
        }
    }

    private proposedPlan(planId?: string): PlanPart {
        const threadState: ThreadState = this.active ? this.state.threads[this.active.state.threadId] : this.activeThread();
        if (!threadState) {
            return null;
        }
        const messageNode: MessageNode = this.active ? threadState.messages[this.active.state.messageId] : null;
        if (messageNode) {
            const part: PlanPart = this.findPart(messageNode.parts || [], (x: MessagePart): boolean =>
                x.type === 'plan' && (x as PlanPart).status === 'proposed' && (!planId || (x as PlanPart).planId === planId)) as PlanPart;
            if (part) {
                return part;
            }
        }
        return null;
    }

    /**
     * Stores preference values, merged into the stored preferences (for example `{ sidebar: 'collapsed' }`).
     *
     * @param {Preferences} patch - Values to store.
     * @returns {void}
     */
    public setPreferences(patch: Preferences): void {
        this.savePrefs(patch);
    }

    /**
     * Clears local persistence (NFR-PRIV-02).
     *
     * @returns {Promise<void>} Resolves immediately.
     */
    public clearLocalData(): Promise<void> {
        this.persistence.deleteAll();
        this.persistence.savePreferences({});
        return Promise.resolve();
    }

    /**
     * Aborts the active run and detaches listeners.
     *
     * @returns {void}
     */
    public dispose(): void {
        for (const id of Object.keys(this.paneRuns)) {
            if (this.runFor(id)) {
                this.stopRun(null, undefined, 'dispose', id);
            }
        }
        this.saveDraftNow(this.state.activeThreadId);
        clearTimeout(this.limitTimer);
        clearTimeout(this.probeTimer);
        this.revokeUrls();
        this.heldFiles = {};
        this.disposed = true;
        this.listeners = [];
        this.eventListeners = {};
    }
}
