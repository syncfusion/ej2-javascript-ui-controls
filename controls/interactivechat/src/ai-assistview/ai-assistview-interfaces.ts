import { Event } from '@syncfusion/ej2-base';
import { BaseEventArgs } from '@syncfusion/ej2-base';
import { BeforeUploadEventArgs, FileInfo, RemovingEventArgs } from '@syncfusion/ej2-inputs';
import { ApprovalResult } from './core/transport';
import { QuestionRequest, PlanRequest, PlanDecision, UiSubmission, Request } from './core/transport';
import { Segment, Source, StarterPrompt } from './core/types';
import { AssistToolbarItemModel } from './ai-assistview-model';
import { Usage, Timing, Skill } from './core/types';
import { Attachment } from './core/types';
import { QuestionAnswer, PlanItemStatus } from './core/types';
import { RunSettings } from './core/types';
import { UiSpec, DiffPart } from './core/types';
import { ConversationPromptData } from './ai-assistview';

/**
 * Event arguments, interfaces and enums of AIAssistView. Re-exported by
 * ai-assistview.ts; import them from there or from the package index.
 */
/**
 * Arguments of `promptChanged`.
 */
export interface PromptChangedEventArgs extends BaseEventArgs {
    /**
     * Specifies the current value of the prompt.
     * Represents the updated text or data of the prompt after the change has occurred.
     *
     * @type {string}
     * @default null
     */
    value?: string;
    /**
     * Specifies the previous value of the prompt before the change.
     *
     * @type {string}
     * @default null
     */
    previousValue?: string;
    /**
     * Specifies the event object associated with the prompt change.
     * Represents the underlying event that triggered the prompt change, useful for additional event details or handling.
     *
     * @type {Event}
     */
    event?: Event;
    /**
     * Specifies the HTML element of the text area container.
     * Represents the DOM element that contains the text area, allowing for direct manipulation or reference.
     *
     * @type {HTMLElement}
     */
    element?: HTMLElement;
}

/**
 * Represents a header added by an attachment upload or removal callback.
 */
export interface AttachmentRequestHeader {
    /**
     * Specifies the HTTP header name.
     * This name is added to the configured attachment request.
     *
     * @type {string}
     */
    name: string;

    /**
     * Specifies the HTTP header value.
     * This value is sent with the configured attachment request.
     *
     * @type {string}
     */
    value: string;
}

/**
 * Represents arguments provided before an attachment upload request.
 * `cancel` stops the upload. `customFormData` and `customHeaders` are sent with the request.
 */
export interface BeforeAttachmentUploadEventArgs extends BeforeUploadEventArgs {
    /**
     * Specifies the browser file selected for upload.
     * This file is sent to the configured `saveUrl`.
     *
     * @type {Object}
     */
    file: File;

    /**
     * Represents EJ2 Uploader-compatible metadata for the selected file.
     * The metadata includes the file name, size, type, status, and raw file.
     *
     * @type {Object}
     */
    fileData: FileInfo;

    /**
     * Specifies headers to add to the upload request.
     * Add name/value pairs before the request is sent.
     *
     * @type {Object[]}
     * @default []
     */
    customHeaders: AttachmentRequestHeader[];
}

/**
 * Represents arguments provided before an attachment is removed.
 * `cancel` keeps the attachment. `customFormData`, `customHeaders`, and `postRawFile` apply to the removal request.
 */
export interface AttachmentRemovingEventArgs extends RemovingEventArgs {
    /**
     * Represents the attachment selected for removal.
     * Its metadata identifies the file currently shown in the composer.
     *
     * @type {Object}
     */
    attachment: Attachment;

    /**
     * Specifies headers to add to the removal request.
     * Add name/value pairs before the request is sent.
     *
     * @type {Object[]}
     * @default []
     */
    customHeaders: AttachmentRequestHeader[];
}

/**
 * Represents arguments provided when an attachment is clicked in the composer or in a sent message.
 */
export interface AttachmentClickEventArgs extends BaseEventArgs {
    /**
     * Specifies the originating browser click event.
     * Use it to inspect the click that selected the attachment.
     *
     * @type {Event}
     */
    event?: Event;

    /**
     * Represents the clicked file and its Uploader-compatible metadata.
     * The value is available for attachments in the composer and sent messages.
     *
     * @type {FileInfo}
     */
    file?: FileInfo;
}

/** Arguments of `promptRequest`. */
export interface PromptRequestEventArgs extends BaseEventArgs {
    /**
     * Specifies the prompt text being sent.
     * Mentions are written as `@Name` or `/skill`, and quoted text is excluded (see `quote`). For regenerate, retry, and continue, this is the prompt being answered again.
     *
     * @type {string}
     */
    prompt?: string;
    /**
     * Specifies the prompt segments.
     * Each item is one `Segment` of the prompt.
     *
     * @type {Segment[]}
     */
    segments?: Segment[];
    /**
     * Specifies the mentioned connector, skill, and file ids.
     * Each item is one mention id from the prompt.
     *
     * @type {string[]}
     */
    mentions?: string[];
    /**
     * Specifies the composer tools that are active for this prompt.
     * Each item is one tool id.
     *
     * @type {string[]}
     */
    tools?: string[];
    /**
     * Specifies the ids of the files attached to this prompt.
     * Each item matches one entry of `files`.
     *
     * @type {string[]}
     */
    attachedFiles?: string[];
    /**
     * Specifies the quoted text included with the prompt.
     * The quote is not part of `prompt`; it is added to the message content.
     *
     * @type {string}
     */
    quote?: string;
    /**
     * Specifies the conversation on the active path, including this prompt.
     * Each item has `role` and `content`. A quote is part of the prompt content as `> quote`, the form a model reads.
     *
     * @type {Object[]}
     */
    messages?: { role: string; content: string }[];
    /**
     * Specifies the selected model id.
     * This is the model the host should use for the response.
     *
     * @type {string}
     */
    model?: string;
    /**
     * Specifies how this prompt is being run.
     * One of `send`, `edit`, `regenerate`, `retry`, or `continue`.
     *
     * @type {string}
     */
    mode?: string;
    /**
     * Specifies the text of the stopped answer when `mode` is `continue`.
     * Send only the continuation with `addPromptResponse`, or the full text when it starts with this value.
     *
     * @type {string}
     */
    partialResponse?: string;
    /**
     * Specifies the conversation id of the prompt.
     * Identifies the thread the answer belongs to.
     *
     * @type {string}
     */
    conversationId?: string;
    /**
     * Specifies the id of the assistant message that receives the answer.
     * Use this id with the response writer.
     *
     * @type {string}
     */
    messageId?: string;
    /**
     * Specifies whether the prompt should be canceled.
     * Set to `true` to write no answer. The response then ends as stopped, and `stopRespondingClick` reports `payload.reason` as `host`.
     *
     * @type {boolean}
     * @default false
     */
    cancel?: boolean;
    /**
     * Specifies the interaction mode of the prompt.
     * One of `ask`, `plan`, or `agent`. A custom agent keeps `agent`; see `selectedAgentId`.
     *
     * @type {string}
     */
    interactionMode?: string;
    /**
     * Specifies the id of the selected custom agent (`agentModeSettings.customAgents`).
     * `null` when no custom agent is selected.
     *
     * @type {string}
     * @default null
     */
    selectedAgentId?: string | null;
    /**
     * Specifies the skills this prompt uses (`/skill`), including their instructions.
     * Empty when the prompt uses no skills.
     *
     * @type {Skill[]}
     */
    activeSkills?: Skill[];
    /**
     * Specifies the ids of the connectors the user has turned on.
     * These are the connectors enabled in the Skills & connectors view.
     *
     * @type {string[]}
     */
    enabledConnectors?: string[];
    /**
     * Specifies the view-level provider settings that are set.
     * Keys match the properties, such as `temperature`, `instructions`, and `tools`. `{}` when none are set.
     *
     * @type {RunSettings}
     */
    settings?: RunSettings;
    /**
     * Specifies the files attached to the prompt, in attachment order.
     * `id` is the entry of `attachments`. `file` is the original `File` while the view holds it, and `null` after a reload or when the file was uploaded through `saveUrl`.
     *
     * @type {PromptFile[]}
     */
    files?: PromptFile[];
    /**
     * Specifies the writer for this response only (`messageId`).
     * It exposes the host methods of AIAssistView plus `executeTool`. Once the response has ended, its calls are ignored.
     *
     * @type {ResponseWriter}
     */
    responseWriter?: ResponseWriter;
    /**
     * Specifies the toolbar items for the output view in the AIAssistView component.
     * Represents the collection of toolbar items that are displayed alongside the output view, allowing for additional interactions.
     *
     * @type {AssistToolbarItemModel[]}
     * @default null
     */
    responseToolbarItems?: AssistToolbarItemModel[];
    /**
     * Specifies the list of prompt suggestions.
     * Represents an array of suggested prompts (strings or `StarterPrompt` objects) that can assist the user.
     *
     * @type {(string | StarterPrompt)[]}
     * @default null
     */
    promptSuggestions?: (string | StarterPrompt)[];
}

/** An attached file of the prompt being answered (`PromptRequestEventArgs.files`). */
export interface PromptFile {
    /**
     * Specifies the file id.
     * This is the matching entry of `PromptRequestEventArgs.attachedFiles`.
     *
     * @type {string}
     */
    id: string;

    /**
     * Specifies the file name shown for the attachment.
     * This is the name reported with the original file.
     *
     * @type {string}
     */
    name: string;

    /**
     * Specifies the MIME type of the file.
     * When unknown, this may be an empty string.
     *
     * @type {string}
     */
    type: string;

    /**
     * Specifies the file size in bytes.
     * This is the size reported with the original file.
     *
     * @type {number}
     */
    size: number;

    /**
     * Specifies the original file while the view holds it.
     * `null` after a reload, or when the file was uploaded through `saveUrl`.
     *
     * @type {File}
     * @default null
     */
    file: File | null;
}

/**
 * Writes one host-driven response (`PromptRequestEventArgs.responseWriter`). Every method has the signature and result of the
 * AIAssistView method of the same name but applies only to the response it was created for. Once that response ended
 * (complete, stopped, error), calls are ignored: methods return null, promises resolve as the view methods do with no
 * response running (`addToolCall` 'deny', `requestToolApproval` `{ decision: 'deny' }`, `askQuestion` and `showUi` null,
 * `proposePlan` `{ approved: false }`) and `executeTool` rejects.
 */
export interface ResponseWriter {
    /**
     * Adds or replaces the response text. See `AIAssistView.addPromptResponse`.
     * No answer is added once the response has ended.
     *
     * @type {Function}
     */
    addPromptResponse: (response: string | Object, isFinalUpdate?: boolean, details?: ResponseDetails) => void;

    /**
     * Appends a text delta to the response. See `AIAssistView.appendResponseText`.
     * Ignored once the response has ended.
     *
     * @type {Function}
     */
    appendResponseText: (delta: string) => void;

    /**
     * Adds a tool call to this response. See `AIAssistView.addToolCall`.
     * Resolves `'deny'` once the response has ended.
     *
     * @type {Function}
     */
    addToolCall: (
        part: { toolCallId?: string; server: string; tool: string; args?: unknown; untrusted?: boolean }, needsApproval?: boolean
    ) => Promise<string>;
    /**
     * Updates a tool call of this response. See `AIAssistView.updateToolCall`.
     * Ignored once the response has ended.
     *
     * @type {Function}
     */
    updateToolCall: (toolCallId: string, patch: { status: string; result?: unknown; error?: string; durationMs?: number }) => void;

    /**
     * Asks the user to approve a tool call of this response. See `AIAssistView.requestToolApproval`.
     * Resolves with a deny decision once the response has ended.
     *
     * @type {Function}
     */
    requestToolApproval: (part: { toolCallId?: string; server: string; tool: string; args?: unknown }) => Promise<ApprovalResult>;

    /**
     * Asks the user a question in this response. See `AIAssistView.askQuestion`.
     * Resolves `null` once the response has ended.
     *
     * @type {Function}
     */
    askQuestion: (question: QuestionRequest) => Promise<QuestionAnswer | null>;

    /**
     * Adds or replaces the plan of this response. See `AIAssistView.updatePlan`.
     * Returns the plan id, or `null` once the response has ended.
     *
     * @type {Function}
     */
    updatePlan: (plan: PlanRequest) => string;

    /**
     * Updates one item of a plan in this response. See `AIAssistView.updatePlanItem`.
     * Ignored once the response has ended.
     *
     * @type {Function}
     */
    updatePlanItem: (planId: string, itemId: string, status: PlanItemStatus, detail?: string) => void;

    /**
     * Proposes a plan and waits for the user's decision. See `AIAssistView.proposePlan`.
     * Resolves as not approved once the response has ended.
     *
     * @type {Function}
     */
    proposePlan: (plan: PlanRequest) => Promise<PlanDecision>;

    /**
     * Starts a sub-agent run in this response. See `AIAssistView.startAgentRun`.
     * Returns the agent-run id, or `null` once the response has ended.
     *
     * @type {Function}
     */
    startAgentRun: (agent: Request) => string;

    /**
     * Appends text to a sub-agent run of this response. See `AIAssistView.appendAgentText`.
     * Ignored once the response has ended.
     *
     * @type {Function}
     */
    appendAgentText: (agentRunId: string, delta: string) => void;

    /**
     * Adds a tool call to a sub-agent run of this response. See `AIAssistView.addAgentToolCall`.
     * Returns the tool-call id, or `null` once the response has ended.
     *
     * @type {Function}
     */
    addAgentToolCall: (agentRunId: string, part: { toolCallId?: string; server: string; tool: string; args?: unknown }) => string;

    /**
     * Completes a sub-agent run of this response. See `AIAssistView.completeAgentRun`.
     * Ignored once the response has ended.
     *
     * @type {Function}
     */
    completeAgentRun: (agentRunId: string, status?: 'complete' | 'error' | 'cancelled', summary?: string) => void;
    /**
     * Hands this response to another agent. See `AIAssistView.handoffTo`.
     * Ignored once the response has ended.
     *
     * @type {Function}
     */
    handoffTo: (agentId: string, reason?: string) => void;

    /**
     * Sets the agent shown for this response. See `AIAssistView.setResponseAgent`.
     * Ignored once the response has ended.
     *
     * @type {Function}
     */
    setResponseAgent: (agentId: string) => void;

    /**
     * Shows a generated interface in this response. See `AIAssistView.showUi`.
     * Resolves `null` once the response has ended.
     *
     * @type {Function}
     */
    showUi: (spec: UiSpec, blocking?: boolean) => Promise<UiSubmission | null>;

    /**
     * Adds a diff part to this response. See `AIAssistView.addDiff`.
     * Returns the diff id, or `null` once the response has ended.
     *
     * @type {Function}
     */
    addDiff: (diff: Partial<DiffPart>) => string;

    /**
     * Adds a checkpoint to this response. See `AIAssistView.addCheckpoint`.
     * Returns the checkpoint id, or `null` once the response has ended.
     *
     * @type {Function}
     */
    addCheckpoint: (label?: string, checkpointId?: string) => string;

    /**
     * Marks this response complete. See `AIAssistView.completeResponse`.
     * Ignored once the response has already ended.
     *
     * @type {Function}
     */
    completeResponse: (details?: ResponseDetails) => void;

    /**
     * Marks this response as failed. See `AIAssistView.failResponse`.
     * Ignored once the response has already ended.
     *
     * @type {Function}
     */
    failResponse: (message: string) => void;

    /**
     * Runs a registered client tool for this response. See `AIAssistView.executeTool`.
     * Rejects once the response has ended.
     *
     * @type {Function}
     */
    executeTool: (name: string, args?: { [key: string]: unknown }) => Promise<unknown>;
}

/**
 * Arguments of `customConnectorAdd`: the user added a remote MCP server in the Skills & connectors view and the provider has
 * no `connect` method.
 */
export interface CustomConnectorAddEventArgs extends BaseEventArgs {
    /**
     * Specifies the connector name the user entered.
     * This is not `name`: every event argument's `name` is the event name, set by the component.
     *
     * @type {string}
     */
    connectorName?: string;

    /**
     * Specifies the server URL the user entered.
     * The host uses this URL to reach the remote MCP server.
     *
     * @type {string}
     */
    url?: string;

    /**
     * Specifies the request headers for the server.
     * Includes `Authorization: Bearer <token>` when the user entered an access token.
     *
     * @type {Object}
     */
    headers?: { [name: string]: string };

    /**
     * Specifies the status the connector is listed with.
     * One of `connected` (default), `needs_auth`, or `error`.
     *
     * @type {string}
     * @default 'connected'
     */
    status?: 'connected' | 'needs_auth' | 'error';

    /**
     * Specifies whether adding the connector should be canceled.
     * Set to `true` to keep the connector out of the list.
     *
     * @type {boolean}
     * @default false
     */
    cancel?: boolean;
}

/** Arguments of `messageSend`: a prompt goes to the assistant. */
export interface AssistMessageSendEventArgs extends BaseEventArgs {
    /**
     * Specifies the prompt text being sent.
     * This is the text of the user message.
     *
     * @type {string}
     */
    text?: string;

    /**
     * Specifies the mentioned connector, skill, and file ids.
     * Each item is one mention id from the prompt.
     *
     * @type {string[]}
     */
    mentions?: string[];

    /**
     * Specifies the composer tools that are active for this prompt.
     * Each item is one tool id.
     *
     * @type {string[]}
     */
    tools?: string[];

    /**
     * Specifies how many files are attached to the prompt.
     * This is a count, not the file ids.
     *
     * @type {number}
     */
    attachedFiles?: number;
    /**
     * Specifies how the message is being sent.
     * One of `send` (a new prompt), `edit` (an edited prompt), `regenerate` (the prompt is answered again), or `resend` (a prompt written offline is sent now).
     *
     * @type {string}
     */
    mode?: string;

    /**
     * Specifies the id of the user message.
     * Identifies the prompt this event describes.
     *
     * @type {string}
     */
    messageId?: string;

    /**
     * Specifies the conversation id.
     * Identifies the thread the message belongs to.
     *
     * @type {string}
     */
    conversationId?: string;
}

/** Arguments of the generic `assistEvent`. */
export interface AssistEventArgs extends BaseEventArgs {
    /**
     * Specifies the runtime event name.
     * This is the source event named in the API reference.
     *
     * @type {string}
     */
    eventName?: string;

    /**
     * Specifies the event payload.
     * The fields depend on `eventName`.
     *
     * @type {Object}
     */
    payload?: { [key: string]: unknown };
}

/**
 * Arguments of `stopRespondingClick`.
 * Matches the hotfix `StopRespondingEventArgs` fields and keeps the current lifecycle fields.
 */
export interface StopRespondingEventArgs extends BaseEventArgs {
    /**
     * Specifies the event object associated with the stop responding action.
     * Represents the underlying event that triggered the action.
     *
     * @type {Event}
     * @default null
     */
    event?: Event;

    /**
     * Specifies the prompt text associated with the request.
     * Represents the input prompt for which the response was being generated.
     *
     * @type {string}
     * @default ''
     */
    prompt?: string;

    /**
     * Specifies the index of the prompt in the prompt list.
     * Represents the position of the prompt in the stored collection.
     *
     * @type {number}
     * @default -1
     */
    dataIndex?: number;

    /**
     * Specifies the id of the assistant message.
     * Identifies the response these arguments describe.
     *
     * @type {string}
     */
    messageId?: string;

    /**
     * Specifies the conversation of the response.
     *
     * @type {string}
     */
    conversationId?: string;

    /**
     * Specifies extra data for the stop event.
     * `reason` says why the response stopped.
     *
     * @type {Object}
     */
    payload?: { [key: string]: unknown };
}

/** Arguments of the response lifecycle events (responseStart, responseComplete, responseError). */
export interface ResponseEventArgs extends BaseEventArgs {
    /**
     * Specifies the id of the assistant message.
     * Identifies the response these arguments describe.
     *
     * @type {string}
     */
    messageId?: string;

    /**
     * Specifies the conversation of the response.
     * The response may keep running in the background while another conversation is open.
     *
     * @type {string}
     */
    conversationId?: string;

    /**
     * Specifies extra data for the lifecycle event.
     * `reason` is not set on these events. `stopRespondingClick` uses `StopRespondingEventArgs`.
     *
     * @type {Object}
     */
    payload?: { [key: string]: unknown };
}

/**
 * Conversation action carried by `conversationChanged`.
 * Saving and clearing stay on `conversationSave` and `conversationsCleared`.
 */
export type ConversationAction = 'created' | 'selected' | 'deleted' | 'renamed' | 'pinned' | 'archived';

/** Arguments of thread events. */
export interface ConversationEventArgs extends BaseEventArgs {
    /**
     * Which action happened (`conversationChanged`).
     * Absent on `conversationSave` and `conversationForked`.
     *
     * @type {ConversationAction}
     */
    action?: ConversationAction;

    /**
     * Specifies the conversation id.
     * Identifies the thread this event describes.
     *
     * @type {string}
     */
    conversationId?: string;

    /**
     * Specifies the conversation title.
     * This is the title shown for the thread.
     *
     * @type {string}
     */
    title?: string;
    /**
     * Specifies the pinned state of the conversation.
     * Raised with `conversationChanged` when `action` is `pinned`.
     *
     * @type {boolean}
     */
    isPinned?: boolean;

    /**
     * Specifies the archived state of the conversation.
     * Raised with `conversationChanged` when `action` is `archived`.
     *
     * @type {boolean}
     */
    isArchived?: boolean;
    /**
     * Specifies the conversation in the `conversationHistory` shape.
     * Raised with `conversationSave`. Store it and pass it back through `conversationHistory` to restore it.
     *
     * @type {ConversationData}
     */
    conversation?: ConversationData;

    /**
     * Specifies the conversation the new one was branched from.
     * Raised with `conversationForked`.
     *
     * @type {string}
     */
    sourceConversationId?: string;

    /**
     * Specifies the message the branch ends with, in the source conversation.
     * Raised with `conversationForked`.
     *
     * @type {string}
     */
    messageId?: string;
}

/** Arguments of `viewChange`: another view is shown. */
export interface ViewChangeEventArgs extends BaseEventArgs {
    /**
     * Specifies the new active view index.
     * `0` is the conversation and the Skills & connectors view. `n` is the n-th custom view.
     *
     * @type {number}
     */
    activeView?: number;

    /**
     * Specifies the active view index before the change.
     * Compare this with `activeView` to see which view was left.
     *
     * @type {number}
     */
    previousActiveView?: number;

    /**
     * Specifies the name of the new view.
     * One of `chat`, `connectors`, or `custom-<n>`.
     *
     * @type {string}
     */
    view?: string;

    /**
     * Specifies the name of the view before the change.
     * One of `chat`, `connectors`, or `custom-<n>`.
     *
     * @type {string}
     */
    previousView?: string;
}

/** Arguments of `uiAction`: the user chose an action of a generated card or form. */
export interface UiActionEventArgs extends BaseEventArgs {
    /**
     * Specifies the assistant message that owns the interface.
     * Identifies the response the card or form belongs to.
     *
     * @type {string}
     */
    messageId?: string;

    /**
     * Specifies the id of the generated interface.
     * Matches the interface created by `showUi` or a response part.
     *
     * @type {string}
     */
    uiId?: string;

    /**
     * Specifies the interface type.
     * One of `card`, `form`, `buttons`, or a `uiTemplates` type.
     *
     * @type {string}
     */
    type?: string;

    /**
     * Specifies the id of the action the user chose.
     * This is the action id defined on the card, form, or button.
     *
     * @type {string}
     */
    actionId?: string;

    /**
     * Specifies the field values submitted with the action.
     * Keys are field ids and values are the submitted field values.
     *
     * @type {Object}
     */
    values?: { [fieldId: string]: unknown };

    /**
     * Specifies whether the host handles the action.
     * Set to `true` to keep the action from being sent to the assistant.
     *
     * @type {boolean}
     * @default false
     */
    cancel?: boolean;
}

/** Arguments of `checkpointRestore`: the user restores a checkpoint. */
export interface CheckpointRestoreEventArgs extends BaseEventArgs {
    /**
     * Specifies the assistant message that owns the checkpoint.
     * Identifies the response the user is restoring.
     *
     * @type {string}
     */
    messageId?: string;

    /**
     * Specifies the checkpoint id being restored.
     * Matches the id returned by `addCheckpoint`.
     *
     * @type {string}
     */
    checkpointId?: string;

    /**
     * Specifies the label shown for the checkpoint.
     * This is the text the user selected.
     *
     * @type {string}
     */
    label?: string;

    /**
     * Specifies whether the restore should be canceled.
     * Set to `true` to keep the current state.
     *
     * @type {boolean}
     * @default false
     */
    cancel?: boolean;
}

/** Arguments of `steerRequest`: the user sent a message to the running response (your own backend). */
export interface SteerRequestEventArgs extends BaseEventArgs {
    /**
     * Specifies the message the user sent to the running response.
     * The host forwards this text to its own backend.
     *
     * @type {string}
     */
    text?: string;

    /**
     * Specifies the assistant message that is still running.
     * Identifies the response being steered.
     *
     * @type {string}
     */
    messageId?: string;
}

/** A stored conversation: the shape of `conversationHistory` items. */
export interface ConversationData {
    /**
     * Specifies the conversation id.
     * Use this id to restore or select the conversation.
     *
     * @type {string}
     */
    id: string;

    /**
     * Specifies the conversation title.
     * This is the title shown in the thread list.
     *
     * @type {string}
     */
    title: string;

    /**
     * Specifies when the conversation was last updated.
     * An ISO 8601 date-time string.
     *
     * @type {string}
     */
    time: string;

    /**
     * Specifies whether the conversation is pinned.
     * Pinned conversations stay at the top of the thread list.
     *
     * @type {boolean}
     */
    isPinned: boolean;

    /**
     * Specifies whether the conversation is archived.
     * Archived conversations are kept out of the active list.
     *
     * @type {boolean}
     */
    isArchived: boolean;
    /**
     * Prompts of the open version of the conversation with their answers: the open answer as `response` (with its reasoning,
     * sources, suggestions, rating and metrics) and the other versions as `regeneratedResponses`.
     */
    prompts: ConversationPromptData[];
}

/** Details of a host-driven response (EJ-COMPAT-01). */
export interface ResponseDetails {
    /**
     * Specifies the reasoning summary, as Markdown.
     * A later call replaces the summary already stored.
     *
     * @type {string}
     */
    reasoning?: string;
    /**
     * How long the model reasoned, in milliseconds. When omitted, reasoning that opens the response is measured from the start of
     * the response to the call that completes it.
     */
    reasoningDurationMs?: number;
    /**
     * Specifies the sources to show with the response.
     * Repeated details do not add a source that is already present.
     *
     * @type {Source[]}
     */
    sources?: Source[];

    /**
     * Specifies the follow-up suggestions for the response.
     * Each item is the text of one suggestion.
     *
     * @type {string[]}
     */
    suggestions?: string[];

    /**
     * Specifies the token usage to record for the response.
     * Holds the `Usage` counts reported by the host.
     *
     * @type {Usage}
     */
    usage?: Usage;

    /**
     * Specifies the timing to record for the response.
     * Holds the `Timing` values reported by the host.
     *
     * @type {Timing}
     */
    timing?: Timing;

    /**
     * Specifies how the response ended.
     * One of `complete`, `stopped`, or `error`.
     *
     * @type {string}
     */
    status?: 'complete' | 'stopped' | 'error';
}

/**
 * Specifies where conversations, drafts and preferences are kept.
 */
export enum ConversationStorage {
    /**
     * Cleared when the page reloads.
     */
    Memory = 'Memory',
    /**
     * Kept in this browser (`localStorage`).
     */
    LocalStorage = 'LocalStorage',
    /**
     * Same as `LocalStorage`.
     */
    Auto = 'Auto'
}

/**
 * Configuration for registering a custom tool UI in AIAssistView.
 * Allows to define how a tool UI should be rendered and interactive.
 */
export interface ToolUIConfig {
    /**
     * Specifies the unique name of the tool.
     * Responses that name this tool use the registered UI.
     *
     * @type {string}
     */
    toolName: string;

    /**
     * Template function that returns HTML string for rendering the tool.
     * Receives the tool UI arguments (props) and should return an HTML string.
     *
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    template: string | Function;

    /**
     * Optional callback invoked after the tool UI is rendered into the DOM.
     * Use this to attach event listeners or perform post-render setup.
     *
     * @param {HTMLElement} container - The DOM element containing the rendered tool.
     * @param {Object} args - The tool UI arguments passed from the response.
     */
    handler?: (container: HTMLElement, args: Object) => void;
}
