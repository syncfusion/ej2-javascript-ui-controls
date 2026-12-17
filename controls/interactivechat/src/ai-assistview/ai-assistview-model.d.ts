import { Component, INotifyPropertyChanged, NotifyPropertyChanges, Property, Complex, Collection, Event, EmitType } from '@syncfusion/ej2-base';import { ChildProperty, BaseEventArgs, L10n, compile, isNullOrUndefined as isNOU, getUniqueID, formatUnit, SanitizeHtmlHelper, addClass, removeClass } from '@syncfusion/ej2-base';import { Tooltip } from '@syncfusion/ej2-popups';import { BeforeUploadEventArgs, FileInfo, RemovingEventArgs } from '@syncfusion/ej2-inputs';import { SpeechToTextSettingsModel } from '../ai-assist-base/ai-assist-base-model';import { MentionSelectEventArgs } from '../chat-ui/chat-ui';import { FieldSettingsModel } from '@syncfusion/ej2-dropdowns';import { ToolbarItem, ToolbarSettings, ToolbarItemClickedEventArgs } from '../interactive-chat-base/interactive-chat-base';import { ToolbarItemModel, ToolbarSettingsModel } from '../interactive-chat-base/interactive-chat-base-model';import { SpeechToTextSettings, ToolbarPosition } from '../ai-assist-base/ai-assist-base';import { renderAssistMarkdown } from '../ai-assist-base/assist-content';import { Runtime, ActionHandler, ActionOptions } from './core/runtime';import { Transport, AaspTransport, CallbackTransport, RunSink, SubAgentSink, ApprovalResult } from './core/transport';import { QuestionRequest, PlanRequest, PlanDecision, UiSubmission, Request } from './core/transport';import { VoiceAdapter, speechLang } from './dom/voice';import { PersistenceAdapter, MemoryPersistence, LocalPersistence } from './core/persistence';import { formatMessage } from './core/i18n';import { AGENT_DEFAULT_STRINGS } from './core/strings';import { createThread, addMessage, activePath, messageText, segmentsText, titleFromText, MAX_SUGGESTIONS } from './core/thread';import { uid, formatSize, parseFileTypes, hash } from './core/format';import { Config, RuntimeState, ThreadState, MessageNode, Segment, Source, ToolPart } from './core/types';import { RunRequest, StarterPrompt, Usage, Timing, Skill, ModelInfo, Connector, ComposerTool } from './core/types';import { Attachment, ConnectorTool } from './core/types';import { Info, BudgetOptions, BranchInfo, QueuedMessage, ConversationUsage, QuestionAnswer, PlanItemStatus, CustomAgent } from './core/types';import { RuntimeInteractionMode as RuntimeInteractionMode, RunSettings } from './core/types';import { ProviderTool, ProviderAgent, ProviderText, AGENT_RUN_SETTING_KEYS, buildToolConnectors, providerText } from './providers/base';import { ToolContext, displayResult } from './providers/base';import { McpServer, buildOpenAIBuiltInConnectors } from './providers/openai';import { CompositeTransport, ProviderEntry } from './providers/composite';import { UiSpec, UiPart, DiffPart, MessagePart, CheckpointPart, ReasoningPart, FilePart } from './core/types';import { ContextUsage, CONTEXT_DEFAULTS } from './core/usage';import { MarkdownHydrator, Loaders } from './dom/hydrate';import { h, icon, iconButton, assistantMark, copyText, isTouch, FocusScope } from './dom/util';import { Context, ViewOptions, CanvasRequest, CustomItem, ToastAction } from './views/context';import { Menu } from './views/menu';import { ThreadView } from './views/thread';import { ShellView, ShellNavItem, openExportMenu } from './views/shell';import { exportAgentThread, canExportAgentThread } from './core/export';import { ConnectorsView } from './views/connectors-view';import { Announcer, Toaster, Dialogs, Drawers, Popovers, createTooltips, dropOverlay } from './views/overlays';import { PromptChangedEventArgs, AttachmentRequestHeader } from './ai-assistview-interfaces';import { BeforeAttachmentUploadEventArgs, AttachmentRemovingEventArgs } from './ai-assistview-interfaces';import { AttachmentClickEventArgs, PromptRequestEventArgs, PromptFile } from './ai-assistview-interfaces';import { ResponseWriter, CustomConnectorAddEventArgs, AssistMessageSendEventArgs } from './ai-assistview-interfaces';import { AssistEventArgs, ResponseEventArgs, StopRespondingEventArgs, ConversationAction } from './ai-assistview-interfaces';import { ConversationEventArgs, ViewChangeEventArgs, UiActionEventArgs } from './ai-assistview-interfaces';import { CheckpointRestoreEventArgs, SteerRequestEventArgs, ConversationData } from './ai-assistview-interfaces';import { ResponseDetails, ConversationStorage, ToolUIConfig } from './ai-assistview-interfaces';
import {RegeneratedResponse,InteractionMode,AssistViewType} from "./ai-assistview";
import {ComponentModel} from '@syncfusion/ej2-base';

/**
 * Interface for a class Prompt
 */
export interface PromptModel {

    /**
     * Specifies the prompt text.
     *
     * @default null
     */
    prompt?: string;

    /**
     * Specifies the Markdown response.
     *
     * @default ''
     */
    response?: string;

    /**
     * Specifies earlier responses for the same prompt; each becomes a sibling branch. An entry is the Markdown response, or an
     * object with its own `reasoning`, `sources`, `suggestions`, rating and metrics (the values of this prompt apply to `response` only).
     *
     * @default null
     * @aspType List<RegeneratedResponse>
     */
    regeneratedResponses?: (string | RegeneratedResponse)[];

    /**
     * Specifies the list of files attached within the AI assist view.
     * This property accepts an array of `FileInfo` objects that represent the files to be attached.
     * By providing these files, they will be rendered during the initial rendering of the component.
     *
     * @type {FileInfo}
     * @default null
     */
    attachedFiles?: FileInfo[];

    /**
     * Specifies follow-up suggestions of the response.
     *
     * @default []
     */
    suggestions?: string[];

    /**
     * Specifies the sources cited by the response.
     *
     * @default null
     */
    sources?: Source[];

    /**
     * Specifies whether the response was rated helpful (true), unhelpful (false) or not rated (null).
     *
     * @default null
     */
    isResponseHelpful?: boolean;

    /**
     * Specifies the reasons of an unhelpful rating: `notFactual`, `didntFollow`, `wrongTool`, `tooLong`, `formatting`.
     *
     * @default null
     */
    feedbackReasons?: string[];

    /**
     * Specifies the comment of an unhelpful rating.
     *
     * @default null
     */
    feedbackComment?: string;

    /**
     * Specifies the reasoning summary (Markdown) shown above the response.
     *
     * @default null
     */
    reasoning?: string;

    /**
     * Specifies how long the model reasoned, in milliseconds (the reasoning reads "Thought" when it is not set).
     *
     * @default null
     */
    reasoningDuration?: number;

    /**
     * Specifies the token usage of the response, shown in the response details.
     *
     * @default null
     */
    usage?: Usage;

    /**
     * Specifies the timing of the response (`durationMs`, `ttftMs`, `streamMs`), shown in the response details.
     *
     * @default null
     */
    timing?: Timing;

    /**
     * Specifies the model that wrote the response (model id).
     *
     * @default null
     */
    model?: string;

}

/**
 * Interface for a class Conversation
 */
export interface ConversationModel {

    /**
     * Specifies the conversation id.
     *
     * @default ''
     */
    id?: string;

    /**
     * Specifies the title.
     *
     * @default ''
     */
    title?: string;

    /**
     * Specifies the last activity time (ISO string or timestamp).
     *
     * @default ''
     */
    time?: string;

    /**
     * Specifies whether the conversation is pinned.
     *
     * @default false
     */
    isPinned?: boolean;

    /**
     * Specifies whether the conversation is archived.
     *
     * @default false
     */
    isArchived?: boolean;

    /**
     * Specifies the prompts of the conversation.
     *
     * @default []
     */
    prompts?: PromptModel[];

}

/**
 * Interface for a class AssistUser
 */
export interface AssistUserModel {

    /**
     * Specifies the display name used in the greeting and user menu.
     *
     * @default ''
     */
    userName?: string;

    /**
     * Specifies the avatar initials.
     *
     * @default ''
     */
    initials?: string;

    /**
     * Specifies the subtitle under the name (organization, plan).
     *
     * @default ''
     */
    organization?: string;

    /**
     * Specifies the user's mark in the sidebar: an image URL (http(s), `data:image/`, `blob:` or a path such as
     * `./me.png`) or icon CSS classes such as `e-icons e-assist-user`. When empty, the initials are shown.
     *
     * @default ''
     */
    iconCss?: string;

}

/**
 * Interface for a class AttachmentSettings
 */
export interface AttachmentSettingsModel {

    /**
     * Specifies the EJ2 Uploader-compatible URL for multipart POST uploads (field `UploadFiles`).
     * A JSON response may provide `fileId`, `fileName`, or `FileName`; otherwise the filename is used.
     *
     * @type {string}
     * @default ''
     */
    saveUrl?: string;

    /**
     * Specifies the EJ2 Uploader-compatible URL called with a multipart POST when a file is removed.
     * The `UploadFiles` field contains the raw file when available, otherwise its stored identifier or filename.
     *
     * @type {string}
     * @default ''
     */
    removeUrl?: string;

    /**
     * Specifies the allowed file types as a comma-separated list of extensions, MIME types, or patterns.
     * Use `*` to allow any type. An empty value uses the built-in list. The file picker uses the same value for `accept`, and a rejected file's message lists the allowed types.
     *
     * @type {string}
     * @default ''
     */
    allowedFileTypes?: string;

    /**
     * Specifies the maximum size of one file in bytes. Values that are not positive use the default.
     *
     * @default 20971520
     */
    maxFileSize?: number;

    /**
     * Specifies the maximum number of files per message (failed uploads do not count). Values that are not positive use the default.
     *
     * @default 5
     */
    maximumCount?: number;

    /**
     * Specifies the largest image (bytes) that gets a preview thumbnail in the prompt input before it is uploaded. 0 shows no
     * local previews (a thumbnail returned by the upload is still shown).
     *
     * @default 4194304
     */
    thumbnailMaxFileSize?: number;

    /**
     * Fires when the user clicks an attachment in the composer or a sent message.
     * The callback receives the file and originating click event.
     *
     * @param {AttachmentClickEventArgs} args - Contains the clicked file and originating click event.
     * @event attachmentClick
     */
    attachmentClick?: EmitType<AttachmentClickEventArgs>;

    /**
     * Specifies a custom template for rendering attachments in the footer and in sent messages.
     * Accepts a string or a function. An empty value renders the default attachment.
     * The template context is `{ selectedFile }`, an `Attachment` with `name`, `size`, `type`, `status`, `fileId`, `thumbnailUrl`, and `error`.
     *
     * @default ''
     * @angularType string | object | HTMLElement
     * @reactType string | function | JSX.Element | HTMLElement
     * @vueType string | function | HTMLElement
     * @aspType string
     */
    attachmentTemplate?: string | Function;

}

/**
 * Interface for a class ContextWindowSettings
 */
export interface ContextWindowSettingsModel {

    /**
     * Specifies whether the prompt input shows how much of the model's context window the conversation uses.
     * When set to `true`, the behavior is enabled. When set to `false`, it is disabled.
     *
     * @type {boolean}
     * @default true
     */
    enable?: boolean;

    /**
     * Specifies the share of the context window (0–1) from which the indicator warns that the chat is getting long.
     *
     * @default 0.7
     */
    warningThreshold?: number;

    /**
     * Specifies the share of the context window (0–1) from which the chat counts as almost full.
     *
     * @default 0.9
     */
    nearFullThreshold?: number;

    /**
     * Specifies the context window (tokens) used for models without `contextWindow`.
     *
     * @default 128000
     */
    defaultContextWindow?: number;

}

/**
 * Interface for a class TextToSpeechSettings
 */
export interface TextToSpeechSettingsModel {

    /**
     * Specifies the speech language.
     *
     * @default 'en-US'
     */
    language?: string;

    /**
     * Specifies the pitch (0–2).
     *
     * @default 1
     */
    speechPitch?: number;

    /**
     * Specifies the rate (0.1–10).
     *
     * @default 1
     */
    speechRate?: number;

    /**
     * Specifies the text content to be converted into speech. Accepts plain string input for synthesis.
     *
     * @default ''
     */
    inputText?: string;

    /**
     * Specifies the volume (0–1).
     *
     * @default 1
     */
    volume?: number;

    /**
     * Specifies the voice.
     *
     * @default null
     */
    voice?: SpeechSynthesisVoice;

}

/**
 * Interface for a class CustomAgentItem
 */
export interface CustomAgentItemModel {

    /**
     * Specifies the agent id.
     *
     * @default ''
     */
    id?: string;

    /**
     * Specifies the name shown in the mode menu.
     *
     * @default ''
     */
    name?: string;

    /**
     * Specifies the description shown under the name.
     *
     * @default ''
     */
    description?: string;

    /**
     * Specifies CSS classes for the agent's icon. The Agent mode icon is used when empty.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * Specifies tool ids this agent may call. Empty means no tools.
     *
     * @default []
     */
    tools?: string[];

    /**
     * Specifies system instructions of the agent.
     *
     * @default ''
     */
    instructions?: string;

}

/**
 * Interface for a class AgentModeSettings
 */
export interface AgentModeSettingsModel {

    /**
     * Specifies whether the agent mode button is shown and mode selection works. When false, the assistant stays in the
     * default agent behavior. The plan function stays available in Agent and Plan.
     *
     * @default false
     */
    enable?: boolean;

    /**
     * Specifies custom agents offered in the mode menu. Each item has `id`, `name`, `description`, `iconCss`,
     * `tools` and `instructions`. A name of Agent, Ask or Plan replaces that built-in item.
     *
     * @default []
     */
    customAgents?: CustomAgentItemModel[];

    /**
     * Specifies the selected mode: `InteractionMode`, or the name of a custom agent. A custom agent name matches
     * without regard to case. Ids are not accepted.
     *
     * @isenumeration true
     * @default InteractionMode.Agent
     * @aspDefaultValue InteractionMode.Agent
     * @aspType InteractionMode
     */
    selectedMode?: InteractionMode | string;

}

/**
 * Interface for a class VoiceSettings
 */
export interface VoiceSettingsModel {

    /**
     * Specifies whether the prompt input offers voice mode: a live voice conversation that listens,
     * answers aloud and listens again.
     *
     * @default false
     */
    enable?: boolean;

    /**
     * Specifies the language of recognition and speech (BCP 47). Empty uses the browser language,
     * so Tamil, English, or any other language the browser reports is accepted. `en-US` is only
     * the last fallback when the browser reports no language.
     *
     * @default ''
     */
    language?: string;

    /**
     * Specifies the speech rate (0.1–10).
     *
     * @default 1
     */
    speechRate?: number;

    /**
     * Specifies the speech pitch (0–2).
     *
     * @default 1
     */
    speechPitch?: number;

    /**
     * Specifies the name of the `speechSynthesis` voice. Empty uses the default voice of the language.
     *
     * @default ''
     */
    voiceName?: string;

    /**
     * Specifies the pause, in milliseconds, after which what the user said is sent.
     *
     * @default 1200
     */
    silenceTimeout?: number;

    /**
     * Specifies whether speaking while the assistant talks interrupts it. Use with headphones; speakers can trigger it.
     *
     * @default false
     */
    allowBargeIn?: boolean;

    /**
     * Specifies a custom speech adapter (`VoiceAdapter`: `supported`, `listen`, `stopListening`, `speak`, `stopSpeaking`),
     * for example for a realtime speech service. When null, the browser's Web Speech API is used.
     *
     * @default null
     */
    adapter?: VoiceAdapter;

}

/**
 * Interface for a class BudgetSettings
 */
export interface BudgetSettingsModel {

    /**
     * Specifies the output tokens of one response; the response stops when it reaches them.
     *
     * @default 0
     */
    maxResponseTokens?: number;

    /**
     * Specifies the cost of one response; the response stops when it reaches it.
     *
     * @default 0
     */
    maxResponseCost?: number;

    /**
     * Specifies the tokens of a conversation; sending is blocked when it reaches them.
     *
     * @default 0
     */
    maxConversationTokens?: number;

    /**
     * Specifies the cost of a conversation; sending is blocked when it reaches it.
     *
     * @default 0
     */
    maxConversationCost?: number;

    /**
     * Specifies the share (0–1) of a limit at which a warning shows.
     *
     * @default 0.8
     */
    warnAt?: number;

    /**
     * Specifies the currency symbol shown with costs.
     *
     * @default '$'
     */
    currency?: string;

}

/**
 * Interface for a class AssistToolbarItem
 */
export interface AssistToolbarItemModel {

    /**
     * Specifies the item id passed to `itemClicked`.
     *
     * @default ''
     */
    id?: string;

    /**
     * Specifies the icon CSS classes of the toolbar item.
     * Classes that match a default item (`e-icons e-assist-copy`, `e-icons e-assist-audio` and the like) keep that item's action.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * Specifies the tooltip and accessible name.
     *
     * @default ''
     */
    tooltip?: string;

    /**
     * Specifies extra CSS classes.
     *
     * @default ''
     */
    cssClass?: string;

}

/**
 * Interface for a class PromptToolbarSettings
 */
export interface PromptToolbarSettingsModel {

    /**
     * Specifies the width of the prompt toolbar in the AIAssistView component.
     * Represents the width of the toolbar, which can be set using a string value such as 'auto', '100%', or other CSS width values.
     *
     * @type {string}
     * @default '100%'
     * @aspType string
     */
    width?: string | number;

    /**
     * Specifies the collection of toolbar items in the prompt toolbar of the AIAssistView component.
     * Represents the list of items to be displayed in the toolbar.
     *
     * @default []
     */
    items?: AssistToolbarItemModel[];

    /**
     * Event raised when a toolbar item is clicked in the prompt toolbar of the AIAssistView component.
     *
     * @event itemClicked
     */
    itemClicked?: EmitType<ToolbarItemClickedEventArgs>;

}

/**
 * Interface for a class FooterToolbarSettings
 */
export interface FooterToolbarSettingsModel {

    /**
     * Specifies the position of the footer toolbar.
     * `Bottom` keeps the multiline input on its own row with the toolbar below it. `Inline` uses one row (input between
     * the left and right items) until attachments, a quote, tool pills, a narrow width, a line break or overflowing text expand it.
     *
     * @isenumeration true
     * @default ToolbarPosition.Bottom
     * @asptype ToolbarPosition
     */
    toolbarPosition?: ToolbarPosition | string;

    /**
     * Specifies the custom footer toolbar items. Items with `align` Left are placed after the add button; the others
     * before the built-in right controls.
     *
     * @default []
     */
    items?: ToolbarItemModel[];

    /**
     * Event raised when a footer toolbar item (custom or built-in) is clicked. Set `cancel` to stop the built-in action.
     *
     * @event itemClick
     */
    itemClick?: EmitType<ToolbarItemClickedEventArgs>;

}

/**
 * Interface for a class ResponseToolbarSettings
 */
export interface ResponseToolbarSettingsModel {

    /**
     * Specifies the width of the response toolbar in the AIAssistView component.
     * Represents the width of the toolbar, which can be defined using various CSS units and values such as 'auto', '100%', or pixel-based measurements.
     *
     * @type {string}
     * @default '100%'
     * @aspType string
     */
    width?: string | number;

    /**
     * Specifies the collection of toolbar items in the response toolbar of the AIAssistView component.
     * Represents an array of items that are rendered in the toolbar, allowing for customization and interaction within the response section.
     *
     * @default []
     */
    items?: AssistToolbarItemModel[];

    /**
     * Event raised when a toolbar item is clicked in the response toolbar of the AIAssistView component.
     *
     * @event itemClicked
     */
    itemClicked?: EmitType<ToolbarItemClickedEventArgs>;

}

/**
 * Interface for a class AssistView
 */
export interface AssistViewModel {

    /**
     * Specifies the type of the assist view.
     *
     * @isenumeration true
     * @default AssistViewType.Assist
     * @aspType AssistViewType
     */
    type?: string | AssistViewType;

    /**
     * Specifies the navigation label.
     *
     * @default ''
     */
    name?: string;

    /**
     * Specifies a built-in icon name or icon CSS classes.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * Specifies the content template.
     *
     * @default ''
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    viewTemplate?: string | Function;

}

/**
 * Interface for a class AIAssistView
 */
export interface AIAssistViewModel extends ComponentModel{

    /**
     * Specifies the base URL of an AIAssistView Stream Protocol (AASP) server. Used when `provider` is not set; when both are empty, prompts raise `promptRequest`.
     *
     * @default ''
     */
    serverUrl?: string;

    /**
     * Specifies the AI provider that answers prompts, for example `new OpenAIProvider({ url })`, or a custom `CallbackTransport`. Ignored when
     * `providers` is not empty.
     *
     * @default null
     */
    provider?: Transport;

    /**
     * Specifies several providers, each with an `id` (`{ id: 'openai', provider: new OpenAIProvider({ url }) }`). When not
     * empty, `provider` and `serverUrl` are ignored: the model picker lists the models of every provider (in this order,
     * unless `models` is set) and each request goes to the provider of the selected model: the model's `providerId`, else
     * the first provider that lists the model, else the first provider. A model id listed by two providers is offered once,
     * for the first of them (an error is written to the console). Changing it rebuilds the control.
     *
     * @default []
     */
    providers?: ProviderEntry[];

    /**
     * Specifies the system instructions sent to the model. Same as the provider option `instructions`, which it overrides
     * when set. Formatting guidance for the view is added automatically. Empty uses the provider option.
     *
     * @default ''
     */
    instructions?: string;

    /**
     * Specifies the functions the model can call; they run in the browser (`{ name, description, parameters, connector,
     * effect, permission, execute }`). Same as the provider option `tools`, which it replaces when set (lists are not merged).
     * Tools without a connector are listed in the Tools connector of the Skills & connectors view.
     *
     * @default []
     */
    tools?: ProviderTool[];

    /**
     * Specifies the agents the model can delegate tasks to (built-in `delegate_to_agent` function). Same as the provider
     * option `subAgents`, which it replaces when set. Their names and badges are added to `agents` for display.
     *
     * @default []
     */
    subAgents?: ProviderAgent[];

    /**
     * Specifies the remote MCP servers the model can use (`{ id, name, url, description, authorization, headers }`). Same as
     * the provider option `mcpServers`, which it replaces when set. Used by providers that support MCP servers (OpenAI).
     *
     * @default []
     */
    mcpServers?: McpServer[];

    /**
     * Specifies whether the model can ask the user a clarifying question (built-in `ask_user` function). Same as the provider
     * option `askUser`, which it overrides when set. Null uses the provider option.
     *
     * @default null
     */
    askUser?: boolean;

    /**
     * Specifies whether the model keeps a plan for multi-step work (built-in `update_plan` function); `{ approval: true }`
     * waits for the user to approve the first plan. Same as the provider option `planning`, which it overrides when set.
     * Null uses the provider option.
     *
     * @default null
     * @aspType object
     */
    planning?: boolean | { approval?: boolean };

    /**
     * Specifies whether the model can show cards, forms and buttons (built-in `show_ui` function). Same as the provider
     * option `generativeUi`, which it overrides when set. Null uses the provider option.
     *
     * @default null
     */
    generativeUi?: boolean;

    /**
     * Specifies whether messages sent while a response runs join it at the next model turn. Same as the provider option
     * `steering`, which it overrides when set. Null uses the provider option (on by default). `allowMessageQueue` decides
     * whether messages that do not join a response wait in the queue.
     *
     * @default null
     */
    steering?: boolean;

    /**
     * Specifies the maximum number of tool-call rounds per answer. Same as the provider option `maxToolRounds`, which it
     * overrides when set. Null uses the provider option (default 6).
     *
     * @default null
     */
    maxToolRounds?: number;

    /**
     * Specifies the sampling temperature sent to the model. Same as the provider option `temperature`, which it overrides
     * when set. Null uses the provider option.
     *
     * @default null
     */
    temperature?: number;

    /**
     * Specifies the maximum number of output tokens sent to the model. Same as the provider option `maxTokens`, which it
     * overrides when set. Null uses the provider option. `budgetSettings.maxResponseTokens` is a separate budget limit.
     *
     * @default null
     */
    maxTokens?: number;

    /**
     * Specifies whether the model thinks before answering: `true` or a token budget. Same as the provider option
     * `reasoning`, which it overrides when set. Null uses the provider option.
     *
     * @default null
     * @aspType object
     */
    reasoning?: boolean | number;

    /**
     * Specifies the top-K sampling value. Used by the Chrome AI provider only. Same as its option `topK`, which it
     * overrides when set. Null uses the provider option.
     *
     * @default null
     */
    topK?: number;

    /**
     * Specifies the reasoning effort of reasoning models: `minimal`, `low`, `medium` or `high`. Same as the OpenAI provider
     * option `reasoningEffort`, which it overrides when set. Null uses the provider option.
     *
     * @default null
     */
    reasoningEffort?: string;

    /**
     * Specifies whether the model can search the web (OpenAI built-in tool); answers cite their sources. Same as the
     * provider option `webSearch`, which it overrides when set. When true, the Web search connector is listed.
     * Null uses the provider option.
     *
     * @default null
     */
    webSearch?: boolean;

    /**
     * Specifies whether the model can create images (OpenAI built-in tool). An object is sent as the tool's own settings,
     * for example `{ quality: 'high' }`. Same as the provider option `imageGeneration`, which it overrides when set.
     * Null uses the provider option.
     *
     * @default null
     * @aspType object
     */
    imageGeneration?: boolean | { [setting: string]: unknown };

    /**
     * Specifies whether the model is asked for three follow-up questions after each answer (one extra, small request).
     * Same as the OpenAI provider option `followUpSuggestions`, which it overrides when set. Null uses the provider option.
     * `showFollowUpSuggestions` controls whether suggestions are shown.
     *
     * @default null
     */
    followUpSuggestions?: boolean;

    /**
     * Specifies a callback that returns a bearer token before every request. A change applies to the next request.
     *
     * @default null
     */
    getAuthToken?: () => Promise<string>;

    /**
     * Specifies a callback that resolves true when the assistant service can be reached. After a response loses its
     * connection, the view goes offline and calls it with backoff (2 s up to 30 s); when it resolves true, the view is back
     * online and sends the prompts written meanwhile. When null, the provider's or `serverUrl`'s own check is used
     * (`serverUrl`: `GET /config`); without one, only the browser's online and offline events change the state.
     *
     * @default null
     */
    connectivityCheck?: () => Promise<boolean>;

    /**
     * Specifies where conversations are kept.
     * `Memory` is cleared on reload. `LocalStorage` keeps them in this browser. `Auto` uses `LocalStorage`.
     *
     * @isenumeration true
     * @default ConversationStorage.Auto
     * @aspType ConversationStorage
     */
    conversationStorage?: ConversationStorage | string;

    /**
     * Specifies your own storage for conversations, drafts and preferences (for example IndexedDB or your server),
     * as an object with the `PersistenceAdapter` methods `loadThreads`, `saveThread`, `deleteThread`, `deleteAll`,
     * `loadPreferences`, `savePreferences`, `loadDraft` and `saveDraft`. When set, `conversationStorage` is ignored.
     * Temporary chats are never passed to it.
     *
     * @default null
     */
    persistenceAdapter?: PersistenceAdapter;

    /**
     * Specifies the models offered in the model picker of the prompt input (`{ id, name, description, reasoning, contextWindow }`).
     * When empty, the provider's models are used.
     *
     * @default []
     */
    models?: ModelInfo[];

    /**
     * Specifies the connectors (tool groups) the assistant can use. They appear in the `@` menu and in the
     * Skills & connectors view, where users enable them and set tool permissions. When empty, the provider's connectors are used.
     *
     * @default []
     */
    connectors?: Connector[];

    /**
     * Specifies the skills offered with `/` in the prompt input (`{ id, name, description, instructions }`).
     *
     * @default []
     */
    skills?: Skill[];

    /**
     * Specifies the toggles of the prompt input + menu (`{ id, name, icon, description }`). Selected tool ids are sent with the prompt.
     *
     * @default []
     */
    composerTools?: ComposerTool[];

    /**
     * Specifies whether users can add their own remote MCP servers in the Skills & connectors view
     * (the provider must support MCP, as `OpenAIProvider` does).
     *
     * @default false
     */
    allowCustomConnectors?: boolean;

    /**
     * Specifies whether the three-mode permission button (`Auto`, `Manual`, `Plan`) is shown at the right end of the
     * disclaimer row.
     *
     * @default false
     */
    enablePermissionMode?: boolean;

    /**
     * Specifies domains whose links open without the external-link confirmation.
     *
     * @default []
     */
    trustedLinkDomains?: string[];

    /**
     * Specifies prompt/response pairs that load the open conversation.
     *
     * @default []
     */
    prompts?: PromptModel[];

    /**
     * Specifies earlier conversations shown in the conversation history panel.
     *
     * @default []
     */
    conversationHistory?: ConversationModel[];

    /**
     * Specifies the id of the open conversation (updated when the user opens another).
     *
     * @default ''
     */
    activeConversationId?: string;

    /**
     * Specifies the prompt suggestions shown under the prompt input when a conversation is empty (up to five).
     * Items are strings or `{ label, prompt, icon }`.
     *
     * @default null
     * @aspType List<StarterPrompt>
     */
    promptSuggestions?: (string | StarterPrompt)[];

    /**
     * Specifies the heading shown above the prompt suggestions. Rendered only when suggestions are shown
     * and this value is a non-empty string.
     *
     * @default ''
     */
    promptSuggestionsHeader?: string;

    /**
     * Specifies the template for each prompt suggestion shown when the conversation is empty.
     * A string (element id or markup) or a function. The template context is `{ index, promptSuggestion }`,
     * where `promptSuggestion` is the suggestion text (an object's `label`, or the string item).
     * When set, it replaces the built-in suggestion button content; choosing an item still sends that suggestion.
     *
     * @default ''
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    promptSuggestionItemTemplate?: string | Function;

    /**
     * Specifies the signed-in user.
     *
     * @default null
     */
    user?: AssistUserModel;

    /**
     * Specifies the assistant name.
     *
     * @default 'Assistant'
     */
    assistantName?: string;

    /**
     * Specifies the assistant's icon in the sidebar, popup header, response avatars and Skills & connectors view:
     * an image URL (http(s), `data:image/`, `blob:` or a path such as `./logo.svg`) or icon CSS classes such as
     * `e-icons e-assist-ai-chat`. When empty, the default icon is shown.
     *
     * @default ''
     */
    assistantIcon?: string;

    /**
     * Specifies the id of the selected model (updated when the user picks another model).
     *
     * @default ''
     */
    selectedModel?: string;

    /**
     * Specifies the layout: 'Full' (conversation panel, header and conversation), 'Embedded' (conversation only) or 'Modal' (launcher button and popup).
     *
     * @default 'Full'
     */
    layout?: string;

    /**
     * Specifies the color scheme: 'Light', 'Dark' or 'System'. An ancestor `.e-dark-mode` also selects dark.
     *
     * @default 'Light'
     */
    colorScheme?: string;

    /**
     * Specifies the width.
     *
     * @type {string | number}
     * @default '100%'
     * @aspType string
     */
    width?: string | number;

    /**
     * Specifies the height.
     *
     * @type {string | number}
     * @default '100%'
     * @aspType string
     */
    height?: string | number;

    /**
     * Specifies extra CSS classes on the root element.
     *
     * @default ''
     */
    cssClass?: string;

    /**
     * Specifies the current text of the prompt input.
     * A value set before render, or assigned later, is written into the input with the caret at the end.
     * Typing updates this property, and sending the prompt clears it.
     *
     * @default ''
     */
    prompt?: string;

    /**
     * Specifies the placeholder of the prompt input. Empty shows the localized default (`composer.placeholder`, "Ask anything...").
     *
     * @default 'Ask anything...'
     */
    promptPlaceholder?: string;

    /**
     * Specifies whether a button that clears the prompt input is shown beside Send.
     * It appears only while the prompt has text, and hides again when the prompt is empty.
     * Hidden when `footerTemplate` replaces the composer.
     *
     * @default false
     */
    showClearButton?: boolean;

    /**
     * Specifies the template that replaces the prompt composer (the input, toolbar and send button).
     * A string (element id or markup) or a function. The template context is empty.
     * The host reads and sends the prompt itself (for example with `executePrompt`).
     *
     * @default ''
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    footerTemplate?: string | Function;

    /**
     * Specifies the longest prompt (characters) that can be sent. Longer text shows a message and Send stays disabled.
     * 0 uses the server's limit (`limits.promptMaxChars`), or 32000.
     *
     * @default 0
     */
    promptMaxLength?: number;

    /**
     * Specifies whether the conversation history panel (new chat, search and the list of conversations) is shown.
     *
     * @default false
     */
    showConversationHistory?: boolean;

    /**
     * Specifies whether the header with the conversation title and actions is shown.
     * The title opens the Pin, Rename, Archive and Delete menu only when `showConversationHistory` is enabled and the
     * layout is `Full`; otherwise it is plain text.
     *
     * @default true
     */
    showHeader?: boolean;

    /**
     * Specifies whether the assistant avatar is shown next to responses.
     *
     * @default true
     */
    showResponseAvatar?: boolean;

    /**
     * Specifies whether the model's reasoning summary is shown above the answer.
     *
     * @default true
     */
    showReasoning?: boolean;

    /**
     * Specifies whether tool calls (web search, functions) are shown as cards in the response.
     *
     * @default true
     */
    showToolCalls?: boolean;

    /**
     * Specifies whether `[n]` source references in responses render as citation chips.
     *
     * @default true
     */
    showCitations?: boolean;

    /**
     * Specifies whether follow-up suggestions are shown after a response.
     *
     * @default true
     */
    showFollowUpSuggestions?: boolean;

    /**
     * Specifies whether the response duration and token usage details are shown under each response.
     *
     * @default true
     */
    showResponseMetrics?: boolean;

    /**
     * Specifies whether the prompt input shows how much of the model's context window the conversation uses
     * (`enable`, default `true`), and the thresholds of that indicator.
     *
     * @default {}
     */
    contextWindowSettings?: ContextWindowSettingsModel;

    /**
     * Specifies whether the browser tab title signals a response that completes while the page is hidden.
     *
     * @default true
     */
    notifyOnBackgroundCompletion?: boolean;

    /**
     * Specifies whether users can rate responses (good / bad, with reasons).
     *
     * @default true
     */
    enableFeedback?: boolean;

    /**
     * Specifies whether the disclaimer is shown under the prompt input.
     *
     * @default true
     */
    showDisclaimer?: boolean;

    /**
     * Specifies whether a conversation can be exported as Markdown or JSON from the header.
     *
     * @default true
     */
    allowConversationExport?: boolean;

    /**
     * Specifies whether users can start a temporary conversation that is not saved.
     *
     * @default true
     */
    allowTemporaryChat?: boolean;

    /**
     * Specifies the CSS class for the prompter avatar in the AIAssistView component. Allows custom styling for the prompt avatar.
     *
     * @type {string}
     * @default null
     */
    promptIconCss?: string;

    /**
     * Specifies whether responses render while they stream. When false, a response appears when it completes.
     *
     * @default true
     */
    enableStreaming?: boolean;

    /**
     * Specifies whether the toolbars of earlier messages stay hidden until hovered or focused.
     *
     * @default true
     */
    autoHideMessageToolbar?: boolean;

    /**
     * Specifies whether card numbers, keys and secrets in prompts are redacted before sending.
     *
     * @default true
     */
    redactSensitiveData?: boolean;

    /**
     * Specifies whether opening a link to another site asks for confirmation.
     *
     * @default true
     */
    confirmExternalLinks?: boolean;

    /**
     * Specifies whether files can be attached to prompts (button, paste or drop).
     *
     * @default true
     */
    enableAttachments?: boolean;

    /**
     * Specifies whether to show a scroll-to-bottom indicator (typically a floating icon/button) when the user has scrolled up away from the latest message in the AI AssistView.
     *
     * By default, when enabled (`true`), the button appears automatically when the scroll position is not at the bottom. Clicking on it scrolls smoothly to the bottom and hides the button.
     *
     * When disabled (`false`), the users must manually scroll back down to see the latest messages/responses.
     *
     * @type {boolean}
     * @default true
     */
    enableScrollToBottom?: boolean;

    /**
     * Specifies the disclaimer text. Empty uses the default string.
     *
     * @default ''
     */
    disclaimerContent?: string;

    /**
     * Specifies attachment settings.
     *
     * @default {}
     */
    attachmentSettings?: AttachmentSettingsModel;

    /**
     * Specifies speech-to-text (dictation) settings. `enable` shows the composer microphone.
     *
     * @default { enable: true }
     */
    speechToTextSettings?: SpeechToTextSettingsModel;

    /**
     * Specifies read-aloud (text-to-speech) settings.
     *
     * @default {}
     */
    textToSpeechSettings?: TextToSpeechSettingsModel;

    /**
     * Specifies the settings of the prompt footer toolbar: its position, custom items and click event.
     *
     * @type {FooterToolbarSettingsModel}
     * @default { toolbarPosition: 'Bottom', items: [] }
     */
    footerToolbarSettings?: FooterToolbarSettingsModel;

    /**
     * Specifies the settings for the response toolbar in the AIAssistView component.
     * Represents the configuration for the toolbar associated with response items.
     * Omit `items` to keep the default response actions. An `items` collection, including an empty one,
     * renders only those items. A custom item whose `iconCss` matches a default icon (`e-icons e-assist-copy`,
     * `e-icons e-assist-audio`) keeps that default action. `itemClicked` can set `cancel` to stop it.
     *
     * {% codeBlock src='ai-assistview/responseToolbarSettings/index.md' %}{% endcodeBlock %}
     *
     * @default []
     */
    responseToolbarSettings?: ResponseToolbarSettingsModel;

    /**
     * Specifies the settings for the prompt toolbar in the AIAssistView component.
     * Represents the configuration for the toolbar associated with prompt items.
     * Omit `items` to keep the default prompt actions. An `items` collection, including an empty one,
     * renders only those items. A custom item whose `iconCss` matches a default icon (`e-icons e-assist-copy`,
     * `e-icons e-assist-edit`) keeps that default action. `itemClicked` can set `cancel` to stop it.
     *
     * {% codeBlock src='ai-assistview/promptToolbarSettings/index.md' %}{% endcodeBlock %}
     *
     * @default null
     */
    promptToolbarSettings?: PromptToolbarSettingsModel;

    /**
     * Specifies the toolbar items and the click handler.
     * Omit `items` to keep the default header actions, including when only
     * `itemClicked` is set. An `items` collection, including an empty one, renders only those items.
     * A custom item whose `iconCss` matches a default icon (`e-icons e-export`,
     * `e-icons e-expand`) keeps that default action. The same default icon is rendered once.
     *
     * @default {}
     */
    toolbarSettings?: ToolbarSettingsModel;

    /**
     * Specifies custom views listed in the conversation history panel.
     *
     * @default []
     */
    views?: AssistViewModel[];

    /**
     * Specifies the active view: 0 is the conversation, 1… are `views`.
     *
     * @type {number}
     * @aspType int
     * @default 0
     */
    activeView?: number;

    /**
     * Specifies the welcome template shown in an empty conversation (replaces the greeting and hint).
     *
     * @default ''
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    bannerTemplate?: string | Function;

    /**
     * Specifies the prompt bubble template. Context: `{ message, prompt }`.
     *
     * @default ''
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    promptItemTemplate?: string | Function;

    /**
     * Specifies the response body template. Context: `{ message, response, running }`.
     *
     * @default ''
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    responseItemTemplate?: string | Function;

    /**
     * Specifies the waiting template shown before the first part of a running response.
     * Context: `{ message, running: true }`. When empty, or when the template returns no nodes or throws,
     * the built-in pulse indicator is shown. While waiting, this template is shown even if `responseItemTemplate` is set.
     * After the first part, `responseItemTemplate` replaces the body.
     *
     * @default ''
     * @aspType string
     */
    responseAnimationTemplate?: string | Function;

    /**
     * Specifies custom renderers for tool results, keyed by `connector.tool` (for example `weather.get_weather`). Context: `{ part, message, result }`.
     *
     * @default null
     */
    toolResultTemplates?: { [serverTool: string]: string | Function };

    /**
     * Specifies how KaTeX and Mermaid are loaded (defaults: AMD `require` or globals).
     *
     * @default null
     */
    libraryLoaders?: Loaders;

    /**
     * Specifies functions the server can ask the browser to run (frontend actions).
     *
     * @default null
     */
    clientActions?: { [name: string]: ActionHandler };

    /**
     * Specifies the agents of multi-agent responses (`{ id, name, description, glyph, color }`): agent runs and handoffs show
     * their name and badge.
     *
     * @default []
     */
    agents?: Info[];

    /**
     * Specifies agent mode: `enable` shows the mode button, `customAgents` fills the menu, and `selectedMode` is
     * `InteractionMode` or a custom agent name. When `enable` is false the button is hidden. Plan and Agent still
     * offer the plan function.
     *
     * @default { enable: false, customAgents: [], selectedMode: InteractionMode.Agent }
     */
    agentModeSettings?: AgentModeSettingsModel;

    /**
     * Specifies whether messages sent while a response runs wait in a queue and are sent when it completes. When false,
     * sending waits until the response finishes.
     *
     * @default true
     */
    allowMessageQueue?: boolean;

    /**
     * Specifies whether users can edit the arguments of a tool call before they approve it.
     *
     * @default true
     */
    allowToolArgumentEditing?: boolean;

    /**
     * Specifies whether users can branch a conversation into a new one (Branch in new chat) and list its branches.
     *
     * @default true
     */
    allowConversationBranching?: boolean;

    /**
     * Specifies voice mode settings. `enable` shows the voice mode button in the prompt input.
     *
     * @default {}
     */
    voiceSettings?: VoiceSettingsModel;

    /**
     * Specifies token and cost limits per response and per conversation.
     *
     * @default {}
     */
    budgetSettings?: BudgetSettingsModel;

    /**
     * Specifies whether the progress of the current plan stays visible above the prompt input.
     *
     * @default true
     */
    showPlanProgress?: boolean;

    /**
     * Specifies whether checkpoints are shown in responses with Restore.
     *
     * @default false
     */
    showCheckpoints?: boolean;

    /**
     * Specifies renderers for generated interfaces of your own types, keyed by `UiSpec.type`. Context: `{ part, message, spec, data }`.
     * Buttons in the template with `data-assist-action="ui-action"` and `data-action="<id>"` answer the interface.
     *
     * @default null
     */
    uiTemplates?: { [type: string]: string | Function };

    /**
     * Specifies whether a system notification is shown when a response completes or needs input while the page is hidden
     * (the browser asks for permission on the first prompt).
     *
     * @default false
     */
    enableSystemNotifications?: boolean;

    /**
     * Fires when a prompt is sent and neither `provider` nor `serverUrl` is set; answer with `addPromptResponse`.
     *
     * @event promptRequest
     */
    promptRequest?: EmitType<PromptRequestEventArgs>;

    /**
     * Fires when the user changes the prompt input text.
     *
     * @event promptChanged
     */
    promptChanged?: EmitType<PromptChangedEventArgs>;

    /**
     * Fires before the component sends a file to `attachmentSettings.saveUrl`.
     * Cancel the event to stop the upload or add custom headers and form data.
     *
     * @param {BeforeAttachmentUploadEventArgs} args - Contains the file and mutable upload options.
     * @event beforeAttachmentUpload
     */
    beforeAttachmentUpload?: EmitType<BeforeAttachmentUploadEventArgs>;

    /**
     * Fires after an attachment is uploaded successfully to `attachmentSettings.saveUrl`.
     * The arguments contain `file`, `operation`, `statusText` (`'File uploaded successfully'`), `fileId`, `e`, and `response`.
     * The `response` contains `statusCode`, `headers`, `readyState`, `statusText`, `withCredentials`, and `response`.
     *
     * @param {Object} args - Contains the uploaded file, the response event, and the operation result.
     * @event attachmentUploadSuccess
     */
    attachmentUploadSuccess?: EmitType<object>;

    /**
     * Fires when an upload to `attachmentSettings.saveUrl` fails.
     * The arguments contain `file`, `operation`, `statusText` (`'File failed to upload'`), `error`, `e`, and `response`.
     * The `response` contains `statusCode`, `headers`, `readyState`, `statusText`, `withCredentials`, and `response`.
     *
     * @param {Object} args - Contains the failed file, the response event, and the error details.
     * @event attachmentUploadFailure
     */
    attachmentUploadFailure?: EmitType<object>;

    /**
     * Fires before the component removes an attachment from the composer.
     * Cancel the event to keep it or add custom headers and form data to the removal request.
     *
     * @param {AttachmentRemovingEventArgs} args - Contains the attachment and mutable removal options.
     * @event attachmentRemoving
     */
    attachmentRemoving?: EmitType<AttachmentRemovingEventArgs>;

    /**
     * Fires after the configured `attachmentSettings.removeUrl` request completes, whether it succeeds or fails.
     * The arguments contain `file`, `fileId`, `operation`, `statusText` (`'File removed successfully'` or `'Unable to remove file'`), `e`, `event`, and `response`.
     * The `response` contains `statusCode`, `headers`, `readyState`, `statusText`, `withCredentials`, and `response`.
     *
     * @param {Object} args - Contains the removed file, the response event, and the operation result.
     * @event attachmentRemoved
     */
    attachmentRemoved?: EmitType<object>;

    /**
     * Fires when the user sends a message.
     *
     * @event messageSend
     */
    messageSend?: EmitType<AssistMessageSendEventArgs>;

    /**
     * Fires when a response starts.
     *
     * @event responseStart
     */
    responseStart?: EmitType<ResponseEventArgs>;

    /**
     * Fires when a response completes.
     *
     * @event responseComplete
     */
    responseComplete?: EmitType<ResponseEventArgs>;

    /**
     * Fires when the user stops a response.
     *
     * @event stopRespondingClick
     */
    stopRespondingClick?: EmitType<StopRespondingEventArgs>;

    /**
     * Fires when a response fails.
     *
     * @event responseError
     */
    responseError?: EmitType<ResponseEventArgs>;

    /**
     * Fires for tool approval decisions.
     *
     * @event toolApproval
     */
    toolApproval?: EmitType<AssistEventArgs>;

    /**
     * Fires when the user rates a response.
     *
     * @event responseFeedback
     */
    responseFeedback?: EmitType<AssistEventArgs>;

    /**
     * Fires when a conversation is created, opened, deleted, renamed, pinned or archived
     * (`args.action`: `created`, `selected`, `deleted`, `renamed`, `pinned`, `archived`).
     * Pin and archive also set `args.isPinned` and `args.isArchived`. Saving and clearing all
     * conversations are not included; use `conversationSave` and `conversationsCleared`.
     *
     * @event conversationChanged
     */
    conversationChanged?: EmitType<ConversationEventArgs>;

    /**
     * Fires when a conversation is stored: after each prompt and answer, a rename, pin, archive or undo of a delete.
     * `args.conversation` is the conversation in the `conversationHistory` shape, ready to save to your database.
     *
     * @event conversationSave
     */
    conversationSave?: EmitType<ConversationEventArgs>;

    /**
     * Fires when the user deletes all conversations.
     *
     * @event conversationsCleared
     */
    conversationsCleared?: EmitType<Object>;

    /**
     * Fires when the model changes.
     *
     * @event modelChange
     */
    modelChange?: EmitType<AssistEventArgs>;

    /**
     * Fires when the user selects a built-in mode or a custom agent (`payload`: `threadId`, `agentMode`, `agentId`).
     * Built-in ids are `agent`, `ask` and `plan`.
     *
     * @event agentModeChange
     */
    agentModeChange?: EmitType<AssistEventArgs>;

    /**
     * Fires when the user answers or skips a clarifying question (`payload`: `questionId`, `selected`, `labels`, `text`, `skipped`).
     *
     * @event questionAnswered
     */
    questionAnswered?: EmitType<AssistEventArgs>;

    /**
     * Fires when a plan is created, updated, approved, edited or rejected (`eventName`: `planUpdated` or `planDecision`).
     *
     * @event planChanged
     */
    planChanged?: EmitType<AssistEventArgs>;

    /**
     * Fires when an agent run starts or ends, or the conversation is handed off
     * (`eventName`: `agentStarted`, `agentCompleted` or `agentHandoff`).
     *
     * @event agentActivity
     */
    agentActivity?: EmitType<AssistEventArgs>;

    /**
     * Fires when the user chooses an action of a generated card or form. Set `cancel` to handle it yourself.
     *
     * @event uiAction
     */
    uiAction?: EmitType<UiActionEventArgs>;

    /**
     * Fires when the user accepts or rejects a proposed change (`payload`: `messageId`, `diffId`, `accepted`, `path`).
     *
     * @event diffDecision
     */
    diffDecision?: EmitType<AssistEventArgs>;

    /**
     * Fires before a checkpoint is restored. Undo your changes here (or in `provider.restoreCheckpoint`); set `cancel` to keep them.
     *
     * @event checkpointRestore
     */
    checkpointRestore?: EmitType<CheckpointRestoreEventArgs>;

    /**
     * Fires when a conversation is branched into a new one.
     *
     * @event conversationForked
     */
    conversationForked?: EmitType<ConversationEventArgs>;

    /**
     * Fires when a message is queued while a response runs (`payload`: `queueId`, `text`, `position`).
     *
     * @event messageQueued
     */
    messageQueued?: EmitType<AssistEventArgs>;

    /**
     * Fires when the user sends a message to the running response (your own backend only; without a handler such messages are queued).
     *
     * @event steerRequest
     */
    steerRequest?: EmitType<SteerRequestEventArgs>;

    /**
     * Fires when a token or cost limit is reached (`payload`: `scope` `response` or `conversation`, `kind`, `used`, `limit`).
     *
     * @event budgetExceeded
     */
    budgetExceeded?: EmitType<AssistEventArgs>;

    /**
     * Fires when voice mode starts or ends (`payload.active`).
     *
     * @event voiceModeChange
     */
    voiceModeChange?: EmitType<AssistEventArgs>;

    /**
     * Fires when another view is shown: the conversation, Skills & connectors or a custom view (from the
     * conversation history panel, a new chat, a selected conversation or `activeView`). `activeView` is already updated.
     *
     * @event viewChange
     */
    viewChange?: EmitType<ViewChangeEventArgs>;

    /**
     * Fires when the user adds a remote MCP server (`allowCustomConnectors`) and the provider has no `connect` method (no
     * provider, or one without MCP sign-in). The connector is listed with `args.status` unless `args.cancel` is set.
     *
     * @event customConnectorAdd
     */
    customConnectorAdd?: EmitType<CustomConnectorAddEventArgs>;

    /**
     * Fires for every runtime event.
     *
     * @event assistEvent
     */
    assistEvent?: EmitType<AssistEventArgs>;

    /**
     * Fires after the control renders.
     *
     * @event created
     */
    created?: EmitType<Event>;

    /**
     * Triggers when a skill, tool or connector mention is selected. Set `cancel` to `true` to stop the selection.
     *
     * @event mentionSelect
     */
    mentionSelect?: EmitType<MentionSelectEventArgs>;

}