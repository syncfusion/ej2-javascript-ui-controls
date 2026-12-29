import { Component, INotifyPropertyChanged, NotifyPropertyChanges, Property, Complex, Collection, Event, EmitType } from '@syncfusion/ej2-base';
import { ChildProperty, BaseEventArgs, L10n, compile, isNullOrUndefined as isNOU, getUniqueID, formatUnit, addClass, removeClass } from '@syncfusion/ej2-base';
import { Tooltip } from '@syncfusion/ej2-popups';
import { BeforeUploadEventArgs, FileInfo, RemovingEventArgs } from '@syncfusion/ej2-inputs';
import { AIAssistViewModel, PromptModel, ConversationModel, AssistUserModel, AttachmentSettingsModel } from './ai-assistview-model';
import { TextToSpeechSettingsModel, PromptToolbarSettingsModel, ResponseToolbarSettingsModel } from './ai-assistview-model';
import { SpeechToTextSettingsModel } from '../ai-assist-base/ai-assist-base-model';
import { MentionSelectEventArgs } from '../chat-ui/chat-ui';
import { FieldSettingsModel } from '@syncfusion/ej2-dropdowns';
import { ToolbarItem, ToolbarSettings, ToolbarItemClickedEventArgs } from '../interactive-chat-base/interactive-chat-base';
import { ToolbarItemModel, ToolbarSettingsModel } from '../interactive-chat-base/interactive-chat-base-model';
import { SpeechToTextSettings, ToolbarPosition } from '../ai-assist-base/ai-assist-base';
import { renderAssistMarkdown } from '../ai-assist-base/assist-content';
import { FooterToolbarSettingsModel } from './ai-assistview-model';
import { AssistToolbarItemModel, AssistViewModel, VoiceSettingsModel, BudgetSettingsModel } from './ai-assistview-model';
import { AgentModeSettingsModel, CustomAgentItemModel } from './ai-assistview-model';
import { ContextWindowSettingsModel } from './ai-assistview-model';
import { Runtime, ActionHandler, ActionOptions } from './core/runtime';
import { Transport, AaspTransport, CallbackTransport, RunSink, SubAgentSink, ApprovalResult } from './core/transport';
import { QuestionRequest, PlanRequest, PlanDecision, UiSubmission, Request } from './core/transport';
import { VoiceAdapter, speechLang } from './dom/voice';
import { PersistenceAdapter, MemoryPersistence, LocalPersistence } from './core/persistence';
import { formatMessage } from './core/i18n';
import { AGENT_DEFAULT_STRINGS } from './core/strings';
import { createThread, addMessage, activePath, messageText, segmentsText, titleFromText, MAX_SUGGESTIONS } from './core/thread';
import { uid, formatSize, parseFileTypes, hash } from './core/format';
import { Config, RuntimeState, ThreadState, MessageNode, Segment, Source, ToolPart } from './core/types';
import { RunRequest, StarterPrompt, Usage, Timing, Skill, ModelInfo, Connector, ComposerTool } from './core/types';
import { Attachment, ConnectorTool } from './core/types';
import { Info, BudgetOptions, BranchInfo, QueuedMessage, ConversationUsage, QuestionAnswer, PlanItemStatus, CustomAgent } from './core/types';
import { RuntimeInteractionMode as RuntimeInteractionMode, RunSettings } from './core/types';
import { ProviderTool, ProviderAgent, ProviderText, AGENT_RUN_SETTING_KEYS, buildToolConnectors, providerText } from './providers/base';
import { ToolContext, displayResult } from './providers/base';
import { McpServer, buildOpenAIBuiltInConnectors } from './providers/openai';
import { CompositeTransport, ProviderEntry } from './providers/composite';
import { UiSpec, UiPart, DiffPart, MessagePart, CheckpointPart, ReasoningPart, FilePart } from './core/types';
import { ContextUsage, CONTEXT_DEFAULTS } from './core/usage';
import { MarkdownHydrator, Loaders } from './dom/hydrate';
import { h, icon, iconButton, assistantMark, copyText, isTouch, FocusScope } from './dom/util';
import { Context, ViewOptions, CanvasRequest, CustomItem, ToastAction } from './views/context';
import { Menu } from './views/menu';
import { ThreadView } from './views/thread';
import { ShellView, ShellNavItem, openExportMenu } from './views/shell';
import { exportAgentThread, canExportAgentThread } from './core/export';
import { ConnectorsView } from './views/connectors-view';
import { Announcer, Toaster, Dialogs, Drawers, Popovers, createTooltips, dropOverlay } from './views/overlays';
import { PromptChangedEventArgs, AttachmentRequestHeader } from './ai-assistview-interfaces';
import { BeforeAttachmentUploadEventArgs, AttachmentRemovingEventArgs } from './ai-assistview-interfaces';
import { AttachmentClickEventArgs, PromptRequestEventArgs, PromptFile } from './ai-assistview-interfaces';
import { ResponseWriter, CustomConnectorAddEventArgs, AssistMessageSendEventArgs } from './ai-assistview-interfaces';
import { AssistEventArgs, ResponseEventArgs, StopRespondingEventArgs, ConversationAction } from './ai-assistview-interfaces';
import { ConversationEventArgs, ViewChangeEventArgs, UiActionEventArgs } from './ai-assistview-interfaces';
import { CheckpointRestoreEventArgs, SteerRequestEventArgs, ConversationData } from './ai-assistview-interfaces';
import { ResponseDetails, ConversationStorage, ToolUIConfig } from './ai-assistview-interfaces';
export * from './ai-assistview-interfaces';

/**
 * One prompt/response pair used to seed a thread (EJ-COMPAT-02).
 */
export class Prompt extends ChildProperty<Prompt> {
    /**
     * Specifies the prompt text.
     *
     * @default null
     */
    @Property(null)
    public prompt: string;

    /**
     * Specifies the Markdown response.
     *
     * @default ''
     */
    @Property('')
    public response: string;

    /**
     * Specifies earlier responses for the same prompt; each becomes a sibling branch. An entry is the Markdown response, or an
     * object with its own `reasoning`, `sources`, `suggestions`, rating and metrics (the values of this prompt apply to `response` only).
     *
     * @default null
     * @aspType List<RegeneratedResponse>
     */
    @Property(null)
    public regeneratedResponses: (string | RegeneratedResponse)[];

    /**
     * Specifies the list of files attached within the AI assist view.
     * This property accepts an array of `FileInfo` objects that represent the files to be attached.
     * By providing these files, they will be rendered during the initial rendering of the component.
     *
     * @type {FileInfo}
     * @default null
     */
    @Property(null)
    public attachedFiles: FileInfo[];

    /**
     * Specifies follow-up suggestions of the response.
     *
     * @default []
     */
    @Property([])
    public suggestions: string[];

    /**
     * Specifies the sources cited by the response.
     *
     * @default null
     */
    @Property(null)
    public sources: Source[];

    /**
     * Specifies whether the response was rated helpful (true), unhelpful (false) or not rated (null).
     *
     * @default null
     */
    @Property(null)
    public isResponseHelpful: boolean;

    /**
     * Specifies the reasons of an unhelpful rating: `notFactual`, `didntFollow`, `wrongTool`, `tooLong`, `formatting`.
     *
     * @default null
     */
    @Property(null)
    public feedbackReasons: string[];

    /**
     * Specifies the comment of an unhelpful rating.
     *
     * @default null
     */
    @Property(null)
    public feedbackComment: string;

    /**
     * Specifies the reasoning summary (Markdown) shown above the response.
     *
     * @default null
     */
    @Property(null)
    public reasoning: string;

    /**
     * Specifies how long the model reasoned, in milliseconds (the reasoning reads "Thought" when it is not set).
     *
     * @default null
     */
    @Property(null)
    public reasoningDuration: number;

    /**
     * Specifies the token usage of the response, shown in the response details.
     *
     * @default null
     */
    @Property(null)
    public usage: Usage;

    /**
     * Specifies the timing of the response (`durationMs`, `ttftMs`, `streamMs`), shown in the response details.
     *
     * @default null
     */
    @Property(null)
    public timing: Timing;

    /**
     * Specifies the model that wrote the response (model id).
     *
     * @default null
     */
    @Property(null)
    public model: string;
}

/** An earlier version of a seeded response (`Prompt.regeneratedResponses`) with its own details. */
export interface RegeneratedResponse {
    /**
     * Specifies the Markdown text of this response version.
     * This is the answer shown when the version is selected.
     *
     * @type {string}
     */
    response: string;

    /**
     * Sanitized HTML of `response` when it was already converted. Not stored.
     *
     * @hidden
     */
    html?: string;

    /**
     * Specifies the reasoning summary for this response version.
     * Accepts Markdown. When omitted, no reasoning is stored.
     *
     * @type {string}
     */
    reasoning?: string;

    /**
     * Specifies how long the model reasoned, in milliseconds.
     * When omitted, no duration is stored for this version.
     *
     * @type {number}
     */
    reasoningDuration?: number;

    /**
     * Specifies the sources cited by this response version.
     * Each item is a `Source` shown with the answer.
     *
     * @type {Source[]}
     */
    sources?: Source[];

    /**
     * Specifies the follow-up suggestions for this response version.
     * Each item is the text of one suggestion.
     *
     * @type {string[]}
     */
    suggestions?: string[];

    /**
     * Specifies whether the user marked this response version as helpful.
     * `true` when helpful, `false` when not, omitted when not rated.
     *
     * @type {boolean}
     */
    isResponseHelpful?: boolean;

    /**
     * Specifies the reasons the user selected for the feedback.
     * Each item is one selected reason.
     *
     * @type {string[]}
     */
    feedbackReasons?: string[];

    /**
     * Specifies the free-text feedback comment for this response version.
     * When omitted, no comment is stored.
     *
     * @type {string}
     */
    feedbackComment?: string;

    /**
     * Specifies the token usage recorded for this response version.
     * Holds the `Usage` counts reported with the answer.
     *
     * @type {Usage}
     */
    usage?: Usage;

    /**
     * Specifies the timing recorded for this response version.
     * Holds the `Timing` values reported with the answer.
     *
     * @type {Timing}
     */
    timing?: Timing;

    /**
     * Specifies the model id that produced this response version.
     * When omitted, no model is stored.
     *
     * @type {string}
     */
    model?: string;
}

/** One prompt of a stored conversation (`ConversationData.prompts`), in the shape of `Prompt`. */
export interface ConversationPromptData extends RegeneratedResponse {
    /**
     * Specifies the prompt text of this stored turn.
     * The open answer is `response`; earlier versions are `regeneratedResponses`.
     *
     * @type {string}
     */
    prompt: string;
    /** The other versions of the response, oldest first (the open one is `response`). */
    regeneratedResponses?: (string | RegeneratedResponse)[];
    /** The files shown with this prompt (`FileInfo[]`); they are displayed only and never uploaded. */
    attachedFiles?: FileInfo[];
}

/**
 * A saved conversation used to seed the thread list (EJ-COMPAT-02).
 */
export class Conversation extends ChildProperty<Conversation> {
    /**
     * Specifies the conversation id.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Specifies the title.
     *
     * @default ''
     */
    @Property('')
    public title: string;

    /**
     * Specifies the last activity time (ISO string or timestamp).
     *
     * @default ''
     */
    @Property('')
    public time: string;

    /**
     * Specifies whether the conversation is pinned.
     *
     * @default false
     */
    @Property(false)
    public isPinned: boolean;

    /**
     * Specifies whether the conversation is archived.
     *
     * @default false
     */
    @Property(false)
    public isArchived: boolean;

    /**
     * Specifies the prompts of the conversation.
     *
     * @default []
     */
    @Collection<PromptModel>([], Prompt)
    public prompts: PromptModel[];
}

/**
 * The signed-in user.
 */
export class AssistUser extends ChildProperty<AssistUser> {
    /**
     * Specifies the display name used in the greeting and user menu.
     *
     * @default ''
     */
    @Property('')
    public userName: string;

    /**
     * Specifies the avatar initials.
     *
     * @default ''
     */
    @Property('')
    public initials: string;

    /**
     * Specifies the subtitle under the name (organization, plan).
     *
     * @default ''
     */
    @Property('')
    public organization: string;

    /**
     * Specifies the user's mark in the sidebar: an image URL (http(s), `data:image/`, `blob:` or a path such as
     * `./me.png`) or icon CSS classes such as `e-icons e-assist-user`. When empty, the initials are shown.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;
}

/**
 * Attachment settings (AV-CMP-02).
 */
export class AttachmentSettings extends ChildProperty<AttachmentSettings> {
    /**
     * Specifies the EJ2 Uploader-compatible URL for multipart POST uploads (field `UploadFiles`).
     * A JSON response may provide `fileId`, `fileName`, or `FileName`; otherwise the filename is used.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public saveUrl: string;

    /**
     * Specifies the EJ2 Uploader-compatible URL called with a multipart POST when a file is removed.
     * The `UploadFiles` field contains the raw file when available, otherwise its stored identifier or filename.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public removeUrl: string;

    /**
     * Specifies the allowed file types as a comma-separated list of extensions, MIME types, or patterns.
     * Use `*` to allow any type. An empty value uses the built-in list. The file picker uses the same value for `accept`, and a rejected file's message lists the allowed types.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public allowedFileTypes: string;

    /**
     * Specifies the maximum size of one file in bytes. Values that are not positive use the default.
     *
     * @default 20971520
     */
    @Property(20971520)
    public maxFileSize: number;

    /**
     * Specifies the maximum number of files per message (failed uploads do not count). Values that are not positive use the default.
     *
     * @default 5
     */
    @Property(5)
    public maximumCount: number;

    /**
     * Specifies the largest image (bytes) that gets a preview thumbnail in the prompt input before it is uploaded. 0 shows no
     * local previews (a thumbnail returned by the upload is still shown).
     *
     * @default 4194304
     */
    @Property(4194304)
    public thumbnailMaxFileSize: number;

    /**
     * Fires when the user clicks an attachment in the composer or a sent message.
     * The callback receives the file and originating click event.
     *
     * @param {AttachmentClickEventArgs} args - Contains the clicked file and originating click event.
     * @event attachmentClick
     */
    @Event()
    public attachmentClick: EmitType<AttachmentClickEventArgs>;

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
    @Property('')
    public attachmentTemplate: string | Function;
}

/**
 * Context window indicator settings (AV-CMP-05).
 */
export class ContextWindowSettings extends ChildProperty<ContextWindowSettings> {
    /**
     * Specifies whether the prompt input shows how much of the model's context window the conversation uses.
     * When set to `true`, the behavior is enabled. When set to `false`, it is disabled.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public enable: boolean;

    /**
     * Specifies the share of the context window (0–1) from which the indicator warns that the chat is getting long.
     *
     * @default 0.7
     */
    @Property(0.7)
    public warningThreshold: number;

    /**
     * Specifies the share of the context window (0–1) from which the chat counts as almost full.
     *
     * @default 0.9
     */
    @Property(0.9)
    public nearFullThreshold: number;

    /**
     * Specifies the context window (tokens) used for models without `contextWindow`.
     *
     * @default 128000
     */
    @Property(128000)
    public defaultContextWindow: number;
}

/**
 * Read-aloud settings (AV-CONV-08).
 */
export class TextToSpeechSettings extends ChildProperty<TextToSpeechSettings> {
    /**
     * Specifies the speech language.
     *
     * @default 'en-US'
     */
    @Property('en-US')
    public language: string;

    /**
     * Specifies the pitch (0–2).
     *
     * @default 1
     */
    @Property(1)
    public speechPitch: number;

    /**
     * Specifies the rate (0.1–10).
     *
     * @default 1
     */
    @Property(1)
    public speechRate: number;

    /**
     * Specifies the text content to be converted into speech. Accepts plain string input for synthesis.
     *
     * @default ''
     */
    @Property('')
    public inputText: string;

    /**
     * Specifies the volume (0–1).
     *
     * @default 1
     */
    @Property(1)
    public volume: number;

    /**
     * Specifies the voice.
     *
     * @default null
     */
    @Property(null)
    public voice: SpeechSynthesisVoice;
}

/**
 * One custom agent offered in the composer mode menu.
 */
export class CustomAgentItem extends ChildProperty<CustomAgentItem> {
    /**
     * Specifies the agent id.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Specifies the name shown in the mode menu.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Specifies the description shown under the name.
     *
     * @default ''
     */
    @Property('')
    public description: string;

    /**
     * Specifies CSS classes for the agent's icon. The Agent mode icon is used when empty.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * Specifies tool ids this agent may call. Empty means no tools.
     *
     * @default []
     */
    @Property([])
    public tools: string[];

    /**
     * Specifies system instructions of the agent.
     *
     * @default ''
     */
    @Property('')
    public instructions: string;
}

/**
 * Built-in agent interaction modes. A custom agent name may also be assigned to `selectedMode`.
 */
export enum InteractionMode {
    /**
     * Answers questions without editing files or running commands.
     */
    Ask = 'Ask',
    /**
     * Executes tasks, edits files, and runs commands.
     */
    Agent = 'Agent',
    /**
     * Researches and designs an approach before making changes.
     */
    Plan = 'Plan'
}

/**
 * Agent mode settings: whether the mode button is shown, which mode is selected, and the custom agents in the menu.
 */
export class AgentModeSettings extends ChildProperty<AgentModeSettings> {
    /**
     * Specifies whether the agent mode button is shown and mode selection works. When false, the assistant stays in the
     * default agent behavior. The plan function stays available in Agent and Plan.
     *
     * @default false
     */
    @Property(false)
    public enable: boolean;

    /**
     * Specifies custom agents offered in the mode menu. Each item has `id`, `name`, `description`, `iconCss`,
     * `tools` and `instructions`. A name of Agent, Ask or Plan replaces that built-in item.
     *
     * @default []
     */
    @Collection<CustomAgentItemModel>([], CustomAgentItem)
    public customAgents: CustomAgentItemModel[];

    /**
     * Specifies the selected mode: `InteractionMode`, or the name of a custom agent. A custom agent name matches
     * without regard to case. Ids are not accepted.
     *
     * @isenumeration true
     * @default InteractionMode.Agent
     * @aspDefaultValue InteractionMode.Agent
     * @aspType InteractionMode
     */
    @Property(InteractionMode.Agent)
    public selectedMode: InteractionMode | string;
}

/**
 * Voice mode settings (live voice conversation).
 */
export class VoiceSettings extends ChildProperty<VoiceSettings> {
    /**
     * Specifies whether the prompt input offers voice mode: a live voice conversation that listens,
     * answers aloud and listens again.
     *
     * @default false
     */
    @Property(false)
    public enable: boolean;

    /**
     * Specifies the language of recognition and speech (BCP 47). Empty uses the browser language,
     * so Tamil, English, or any other language the browser reports is accepted. `en-US` is only
     * the last fallback when the browser reports no language.
     *
     * @default ''
     */
    @Property('')
    public language: string;

    /**
     * Specifies the speech rate (0.1–10).
     *
     * @default 1
     */
    @Property(1)
    public speechRate: number;

    /**
     * Specifies the speech pitch (0–2).
     *
     * @default 1
     */
    @Property(1)
    public speechPitch: number;

    /**
     * Specifies the name of the `speechSynthesis` voice. Empty uses the default voice of the language.
     *
     * @default ''
     */
    @Property('')
    public voiceName: string;

    /**
     * Specifies the pause, in milliseconds, after which what the user said is sent.
     *
     * @default 1200
     */
    @Property(1200)
    public silenceTimeout: number;

    /**
     * Specifies whether speaking while the assistant talks interrupts it. Use with headphones; speakers can trigger it.
     *
     * @default false
     */
    @Property(false)
    public allowBargeIn: boolean;

    /**
     * Specifies a custom speech adapter (`VoiceAdapter`: `supported`, `listen`, `stopListening`, `speak`, `stopSpeaking`),
     * for example for a realtime speech service. When null, the browser's Web Speech API is used.
     *
     * @default null
     */
    @Property(null)
    public adapter: VoiceAdapter;
}

/**
 * Token and cost limits. A limit of 0 is not enforced. Costs need `pricing` on the models.
 */
export class BudgetSettings extends ChildProperty<BudgetSettings> {
    /**
     * Specifies the output tokens of one response; the response stops when it reaches them.
     *
     * @default 0
     */
    @Property(0)
    public maxResponseTokens: number;

    /**
     * Specifies the cost of one response; the response stops when it reaches it.
     *
     * @default 0
     */
    @Property(0)
    public maxResponseCost: number;

    /**
     * Specifies the tokens of a conversation; sending is blocked when it reaches them.
     *
     * @default 0
     */
    @Property(0)
    public maxConversationTokens: number;

    /**
     * Specifies the cost of a conversation; sending is blocked when it reaches it.
     *
     * @default 0
     */
    @Property(0)
    public maxConversationCost: number;

    /**
     * Specifies the share (0–1) of a limit at which a warning shows.
     *
     * @default 0.8
     */
    @Property(0.8)
    public warnAt: number;

    /**
     * Specifies the currency symbol shown with costs.
     *
     * @default '$'
     */
    @Property('$')
    public currency: string;
}

/**
 * A custom action-bar button.
 */
export class AssistToolbarItem extends ChildProperty<AssistToolbarItem> {
    /**
     * Specifies the item id passed to `itemClicked`.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Specifies the icon CSS classes of the toolbar item.
     * Classes that match a default item (`e-icons e-assist-copy`, `e-icons e-assist-audio` and the like) keep that item's action.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * Specifies the tooltip and accessible name.
     *
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * Specifies extra CSS classes.
     *
     * @default ''
     */
    @Property('')
    public cssClass: string;

    /**
     * Specifies whether the toolbar item is visible.
     * Indicates if the toolbar item should be displayed.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public visible: boolean;
}

/**
 * The promptToolbarSettings property maps the list of the prompt toolbar items and binds the data to the prompt.
 */
export class PromptToolbarSettings extends ChildProperty<PromptToolbarSettings> {
    /**
     * Specifies the width of the prompt toolbar in the AIAssistView component.
     * Represents the width of the toolbar, which can be set using a string value such as 'auto', '100%', or other CSS width values.
     *
     * @type {string}
     * @default '100%'
     * @aspType string
     */
    @Property('100%')
    public width: string | number;

    /**
     * Specifies the collection of toolbar items in the prompt toolbar of the AIAssistView component.
     * Represents the list of items to be displayed in the toolbar.
     *
     * @default []
     */
    @Collection<AssistToolbarItemModel>([], AssistToolbarItem)
    public items: AssistToolbarItemModel[];

    /**
     * Event raised when a toolbar item is clicked in the prompt toolbar of the AIAssistView component.
     *
     * @event itemClicked
     */
    @Event()
    public itemClicked: EmitType<ToolbarItemClickedEventArgs>;
}

/**
 * The footerToolbarSettings property renders the prompt footer controls in a toolbar and adds custom items to it.
 */
export class FooterToolbarSettings extends ChildProperty<FooterToolbarSettings> {
    /**
     * Specifies the position of the footer toolbar.
     * `Bottom` keeps the multiline input on its own row with the toolbar below it. `Inline` uses one row (input between
     * the left and right items) until attachments, a quote, tool pills, a narrow width, a line break or overflowing text expand it.
     *
     * @isenumeration true
     * @default ToolbarPosition.Bottom
     * @asptype ToolbarPosition
     */
    @Property('Bottom')
    public toolbarPosition: ToolbarPosition | string;

    /**
     * Specifies the custom footer toolbar items. Items with `align` Left are placed after the add button; the others
     * before the built-in right controls.
     *
     * @default []
     */
    @Collection<ToolbarItemModel>([], ToolbarItem)
    public items: ToolbarItemModel[];

    /**
     * Event raised when a footer toolbar item (custom or built-in) is clicked. Set `cancel` to stop the built-in action.
     *
     * @event itemClick
     */
    @Event()
    public itemClick: EmitType<ToolbarItemClickedEventArgs>;
}

/**
 * The responseToolbarSettings property maps the list of the response toolbar items and binds the data to the output items.
 */
export class ResponseToolbarSettings extends ChildProperty<ResponseToolbarSettings> {
    /**
     * Specifies the width of the response toolbar in the AIAssistView component.
     * Represents the width of the toolbar, which can be defined using various CSS units and values such as 'auto', '100%', or pixel-based measurements.
     *
     * @type {string}
     * @default '100%'
     * @aspType string
     */
    @Property('100%')
    public width: string | number;

    /**
     * Specifies the collection of toolbar items in the response toolbar of the AIAssistView component.
     * Represents an array of items that are rendered in the toolbar, allowing for customization and interaction within the response section.
     *
     * @default []
     */
    @Collection<AssistToolbarItemModel>([], AssistToolbarItem)
    public items: AssistToolbarItemModel[];

    /**
     * Event raised when a toolbar item is clicked in the response toolbar of the AIAssistView component.
     *
     * @event itemClicked
     */
    @Event()
    public itemClicked: EmitType<ToolbarItemClickedEventArgs>;
}

/**
 * Specifies the type of assist view.
 */
export enum AssistViewType {
    /**
     * Represents the default assist view type.
     */
    Assist = 'Assist',
    /**
     * Represents a custom assist view type.
     */
    Custom = 'Custom'
}

/**
 * A custom view shown from the sidebar navigation (EJ-VIEW-01).
 */
export class AssistView extends ChildProperty<AssistView> {
    /**
     * Specifies the type of the assist view.
     *
     * @isenumeration true
     * @default AssistViewType.Assist
     * @aspType AssistViewType
     */
    @Property('Assist')
    public type: string | AssistViewType;

    /**
     * Specifies the navigation label.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Specifies a built-in icon name or icon CSS classes.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * Specifies the content template.
     *
     * @default ''
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property('')
    public viewTemplate: string | Function;
}

/**
 * Tab-title signal shared by every AIAssistView of the page, so the prefixes of several controls never stack:
 * `base` is the page's own title, `written` the prefixed title last written, `kind` the signal shown, `owners` the controls
 * that signalled and `kinds` the last signal of each of them ("input" of one control wins over "ready" of another).
 */
const TITLE_SIGNAL: { base: string; written: string; kind: string; owners: string[]; kinds: { [owner: string]: string } } =
    { base: '', written: '', kind: '', owners: [], kinds: {} };

/**
 * Prefixes the tab title. The title the page shows now is the base unless it is still the one written here, so a
 * title the application set in the meantime is kept (and prefixed) instead of being overwritten later.
 *
 * @param {string} owner - Control id.
 * @param {string} kind - `ready` or `input`.
 * @param {string} prefix - Localized prefix of that kind.
 * @returns {void}
 * @private
 */
function setTitleSignal(owner: string, kind: 'ready' | 'input', prefix: string): void {
    const state: typeof TITLE_SIGNAL = TITLE_SIGNAL;
    if (!state.written || document.title !== state.written) {
        state.base = document.title;
        state.kind = '';
        state.owners = [];
        state.kinds = {};
    }
    if (state.owners.indexOf(owner) < 0) {
        state.owners.push(owner);
    }
    // A response that finished replaces its own control's "input needed" (the input was given), but not another's.
    state.kinds[owner as string] = kind;
    const waiting: boolean = state.owners.some((o: string): boolean => o !== owner && state.kinds[o as string] === 'input');
    if (kind === 'ready' && waiting) {
        return;
    }
    state.kind = kind;
    state.written = prefix + state.base;
    document.title = state.written;
}

/**
 * Removes the tab-title prefix: when the page becomes visible (no owner), or when a control is destroyed and no other
 * control still signals. The title is restored only when it still is the one written here.
 *
 * @param {string} owner - Control id, or omitted when the page became visible.
 * @returns {void}
 * @private
 */
function clearTitleSignal(owner?: string): void {
    const state2: typeof TITLE_SIGNAL = TITLE_SIGNAL;
    if (owner) {
        const at: number = state2.owners.indexOf(owner);
        if (at < 0) {
            return;
        }
        state2.owners.splice(at, 1);
        delete state2.kinds[owner as string];
        if (state2.owners.length) {
            return;
        }
    }
    if (state2.written && document.title === state2.written) {
        document.title = state2.base;
    }
    state2.base = '';
    state2.written = '';
    state2.kind = '';
    state2.owners = [];
    state2.kinds = {};
}

/** State of one host-driven response (see `PromptRequestEventArgs.responseWriter`). */
interface HostRun {
    sink: RunSink;
    /** Agent runs of the response, by id. */
    agentSinks: { [agentRunId: string]: SubAgentSink };
    /** Sources already added (JSON by index), so repeated details add nothing. */
    sources: { [index: number]: string };
}

/**
 * Deep copy of plain data (seed data from properties, never class instances).
 *
 * @param {*} v - Value.
 * @returns {*} Copy, or undefined.
 */
function plainCopy<T>(v: T): T {
    return v === null || v === undefined ? undefined : JSON.parse(JSON.stringify(v));
}

/**
 * Plain data of a `Prompt` (seeding and its change detection).
 *
 * @param {PromptModel} p - Prompt.
 * @returns {ConversationPromptData} Data.
 */
function promptData(p: PromptModel): ConversationPromptData {
    const x: { [key: string]: unknown } = (p || {}) as {} as { [key: string]: unknown };
    const out: ConversationPromptData = { prompt: String(x.prompt || ''), response: String(x.response || '') };
    const keys: string[] = ['regeneratedResponses', 'attachedFiles', 'reasoning', 'reasoningDuration', 'sources', 'suggestions', 'isResponseHelpful', 'feedbackReasons',
        'feedbackComment', 'usage', 'timing', 'model'];
    for (const key2 of keys) {
        if (x[key2 as string] !== null && x[key2 as string] !== undefined) {
            (out as {} as { [key: string]: unknown })[key2 as string] = plainCopy(x[key2 as string]);
        }
    }
    return out;
}

/**
 * Assistant message of a seeded (or host-added) response with its own reasoning, sources, suggestions, rating and metrics.
 *
 * @param {RegeneratedResponse} v - Response data.
 * @param {string} parentId - Prompt id.
 * @param {number} createdAt - Time stamp.
 * @returns {MessageNode} Message.
 */
function seededResponse(v: RegeneratedResponse, parentId: string, createdAt: number): MessageNode {
    const parts: MessagePart[] = [];
    if (v.reasoning) {
        const result: ReasoningPart = { type: 'reasoning', text: String(v.reasoning), done: true };
        if (typeof v.reasoningDuration === 'number' && v.reasoningDuration > 0) {
            result.durationMs = v.reasoningDuration;
        }
        parts.push(result);
    }
    if (v.response) {
        parts.push({ type: 'text', text: String(v.response), html: v.html || renderAssistMarkdown(String(v.response)) });
    }
    const negative: boolean = v.isResponseHelpful === false;
    const messageNode: MessageNode = {
        id: uid(), role: 'assistant', parentId: parentId, childIds: [], createdAt: createdAt, parts: parts, status: 'complete',
        sources: (plainCopy(v.sources) || []).filter((s: Source): boolean => !!s),
        suggestions: (plainCopy(v.suggestions) || []).slice(0, MAX_SUGGESTIONS),
        feedback: v.isResponseHelpful === true ? 'positive' : negative ? 'negative' : null
    };
    if (negative && v.feedbackReasons && v.feedbackReasons.length) {
        messageNode.feedbackReasons = v.feedbackReasons.slice();
    }
    if (negative && v.feedbackComment) {
        messageNode.feedbackComment = String(v.feedbackComment);
    }
    if (v.usage) {
        messageNode.usage = plainCopy(v.usage);
    }
    if (v.timing) {
        messageNode.timing = plainCopy(v.timing);
    }
    if (v.model) {
        messageNode.model = String(v.model);
    }
    return messageNode;
}

/**
 * Stored shape of an answer (`ConversationData`): its text and only the details it has.
 *
 * @param {MessageNode} m - Assistant message.
 * @returns {RegeneratedResponse} Data.
 */
/**
 * Response text and reasoning of a regenerated answer.
 *
 * @param {MessageNode} m - Assistant message.
 * @returns {RegeneratedResponse} Response payload.
 */
function responseData(m: MessageNode): RegeneratedResponse {
    const out: RegeneratedResponse = { response: messageText(m) };
    const reasoning: ReasoningPart[] = (m.parts || []).filter((p: MessagePart): boolean => p.type === 'reasoning') as ReasoningPart[];
    if (reasoning.length) {
        out.reasoning = reasoning.map((p: ReasoningPart): string => p.text).join('\n\n');
        const ms: number = reasoning.reduce((sum: number, p: ReasoningPart): number => sum + (p.durationMs || 0), 0);
        if (ms > 0) {
            out.reasoningDuration = ms;
        }
    }
    const sources: Source[] = (m.sources || []).filter((s: Source): boolean => !!s);
    if (sources.length) {
        out.sources = sources;
    }
    if (m.suggestions && m.suggestions.length) {
        out.suggestions = m.suggestions.slice();
    }
    if (m.feedback) {
        out.isResponseHelpful = m.feedback === 'positive';
    }
    if (m.feedback === 'negative' && m.feedbackReasons && m.feedbackReasons.length) {
        out.feedbackReasons = m.feedbackReasons.slice();
    }
    if (m.feedback === 'negative' && m.feedbackComment) {
        out.feedbackComment = m.feedbackComment;
    }
    if (m.usage) {
        out.usage = m.usage;
    }
    if (m.timing) {
        out.timing = m.timing;
    }
    if (m.model) {
        out.model = m.model;
    }
    return out;
}

/**
 * AIAssistView: an AI chat control with threads, branches, streaming Markdown, tools with approvals, sources,
 * attachedFiles, dictation and four themes (docs/ai-assistview/).
 * ```html
 * <div id="assistView"></div>
 * ```
 * ```typescript
 * let view: AIAssistView = new AIAssistView({ provider: new OpenAIProvider({ url: '/ai/openai/responses' }) });
 * view.appendTo('#assistView');
 * ```
 */
@NotifyPropertyChanges
export class AIAssistView extends Component<HTMLElement> implements INotifyPropertyChanged {
    /**
     * Specifies the base URL of an AIAssistView Stream Protocol (AASP) server. Used when `provider` is not set; when both are empty, prompts raise `promptRequest`.
     *
     * @default ''
     */
    @Property('')
    public serverUrl: string;

    /**
     * Specifies the AI provider that answers prompts, for example `new OpenAIProvider({ url })`, or a custom `CallbackTransport`. Ignored when
     * `providers` is not empty.
     *
     * @default null
     */
    @Property(null)
    public provider: Transport;

    /**
     * Specifies several providers, each with an `id` (`{ id: 'openai', provider: new OpenAIProvider({ url }) }`). When not
     * empty, `provider` and `serverUrl` are ignored: the model picker lists the models of every provider (in this order,
     * unless `models` is set) and each request goes to the provider of the selected model: the model's `providerId`, else
     * the first provider that lists the model, else the first provider. A model id listed by two providers is offered once,
     * for the first of them (an error is written to the console). Changing it rebuilds the control.
     *
     * @default []
     */
    @Property([])
    public providers: ProviderEntry[];

    /**
     * Specifies the system instructions sent to the model. Same as the provider option `instructions`, which it overrides
     * when set. Formatting guidance for the view is added automatically. Empty uses the provider option.
     *
     * @default ''
     */
    @Property('')
    public instructions: string;

    /**
     * Specifies the functions the model can call; they run in the browser (`{ name, description, parameters, connector,
     * effect, permission, execute }`). Same as the provider option `tools`, which it replaces when set (lists are not merged).
     * Tools without a connector are listed in the Tools connector of the Skills & connectors view.
     *
     * @default []
     */
    @Property([])
    public tools: ProviderTool[];

    /**
     * Specifies the agents the model can delegate tasks to (built-in `delegate_to_agent` function). Same as the provider
     * option `subAgents`, which it replaces when set. Their names and badges are added to `agents` for display.
     *
     * @default []
     */
    @Property([])
    public subAgents: ProviderAgent[];

    /**
     * Specifies the remote MCP servers the model can use (`{ id, name, url, description, authorization, headers }`). Same as
     * the provider option `mcpServers`, which it replaces when set. Used by providers that support MCP servers (OpenAI).
     *
     * @default []
     */
    @Property([])
    public mcpServers: McpServer[];

    /**
     * Specifies whether the model can ask the user a clarifying question (built-in `ask_user` function). Same as the provider
     * option `askUser`, which it overrides when set. Null uses the provider option.
     *
     * @default null
     */
    @Property(null)
    public askUser: boolean;

    /**
     * Specifies whether the model keeps a plan for multi-step work (built-in `update_plan` function); `{ approval: true }`
     * waits for the user to approve the first plan. Same as the provider option `planning`, which it overrides when set.
     * Null uses the provider option.
     *
     * @default null
     * @aspType object
     */
    @Property(null)
    public planning: boolean | { approval?: boolean };

    /**
     * Specifies whether the model can show cards, forms and buttons (built-in `show_ui` function). Same as the provider
     * option `generativeUi`, which it overrides when set. Null uses the provider option.
     *
     * @default null
     */
    @Property(null)
    public generativeUi: boolean;

    /**
     * Specifies whether messages sent while a response runs join it at the next model turn. Same as the provider option
     * `steering`, which it overrides when set. Null uses the provider option (on by default). `allowMessageQueue` decides
     * whether messages that do not join a response wait in the queue.
     *
     * @default null
     */
    @Property(null)
    public steering: boolean;

    /**
     * Specifies the maximum number of tool-call rounds per answer. Same as the provider option `maxToolRounds`, which it
     * overrides when set. Null uses the provider option (default 6).
     *
     * @default null
     */
    @Property(null)
    public maxToolRounds: number;

    /**
     * Specifies the sampling temperature sent to the model. Same as the provider option `temperature`, which it overrides
     * when set. Null uses the provider option.
     *
     * @default null
     */
    @Property(null)
    public temperature: number;

    /**
     * Specifies the maximum number of output tokens sent to the model. Same as the provider option `maxTokens`, which it
     * overrides when set. Null uses the provider option. `budgetSettings.maxResponseTokens` is a separate budget limit.
     *
     * @default null
     */
    @Property(null)
    public maxTokens: number;

    /**
     * Specifies whether the model thinks before answering: `true` or a token budget. Same as the provider option
     * `reasoning`, which it overrides when set. Null uses the provider option.
     *
     * @default null
     * @aspType object
     */
    @Property(null)
    public reasoning: boolean | number;

    /**
     * Specifies the top-K sampling value. Used by the Chrome AI provider only. Same as its option `topK`, which it
     * overrides when set. Null uses the provider option.
     *
     * @default null
     */
    @Property(null)
    public topK: number;

    /**
     * Specifies the reasoning effort of reasoning models: `minimal`, `low`, `medium` or `high`. Same as the OpenAI provider
     * option `reasoningEffort`, which it overrides when set. Null uses the provider option.
     *
     * @default null
     */
    @Property(null)
    public reasoningEffort: string;

    /**
     * Specifies whether the model can search the web (OpenAI built-in tool); answers cite their sources. Same as the
     * provider option `webSearch`, which it overrides when set. When true, the Web search connector is listed.
     * Null uses the provider option.
     *
     * @default null
     */
    @Property(null)
    public webSearch: boolean;

    /**
     * Specifies whether the model can create images (OpenAI built-in tool). An object is sent as the tool's own settings,
     * for example `{ quality: 'high' }`. Same as the provider option `imageGeneration`, which it overrides when set.
     * Null uses the provider option.
     *
     * @default null
     * @aspType object
     */
    @Property(null)
    public imageGeneration: boolean | { [setting: string]: unknown };

    /**
     * Specifies whether the model is asked for three follow-up questions after each answer (one extra, small request).
     * Same as the OpenAI provider option `followUpSuggestions`, which it overrides when set. Null uses the provider option.
     * `showFollowUpSuggestions` controls whether suggestions are shown.
     *
     * @default null
     */
    @Property(null)
    public followUpSuggestions: boolean;

    /**
     * Specifies a callback that returns a bearer token before every request. A change applies to the next request.
     *
     * @default null
     */
    @Property(null)
    public getAuthToken: () => Promise<string>;

    /**
     * Specifies a callback that resolves true when the assistant service can be reached. After a response loses its
     * connection, the view goes offline and calls it with backoff (2 s up to 30 s); when it resolves true, the view is back
     * online and sends the prompts written meanwhile. When null, the provider's or `serverUrl`'s own check is used
     * (`serverUrl`: `GET /config`); without one, only the browser's online and offline events change the state.
     *
     * @default null
     */
    @Property(null)
    public connectivityCheck: () => Promise<boolean>;

    /**
     * Specifies where conversations are kept.
     * `Memory` is cleared on reload. `LocalStorage` keeps them in this browser. `Auto` uses `LocalStorage`.
     *
     * @isenumeration true
     * @default ConversationStorage.Auto
     * @aspType ConversationStorage
     */
    @Property('Auto')
    public conversationStorage: ConversationStorage | string;

    /**
     * Specifies your own storage for conversations, drafts and preferences (for example IndexedDB or your server),
     * as an object with the `PersistenceAdapter` methods `loadThreads`, `saveThread`, `deleteThread`, `deleteAll`,
     * `loadPreferences`, `savePreferences`, `loadDraft` and `saveDraft`. When set, `conversationStorage` is ignored.
     * Temporary chats are never passed to it.
     *
     * @default null
     */
    @Property(null)
    public persistenceAdapter: PersistenceAdapter;

    /**
     * Specifies the models offered in the model picker of the prompt input (`{ id, name, description, reasoning, contextWindow }`).
     * When empty, the provider's models are used.
     *
     * @default []
     */
    @Property([])
    public models: ModelInfo[];

    /**
     * Specifies the connectors (tool groups) the assistant can use. They appear in the `@` menu and in the
     * Skills & connectors view, where users enable them and set tool permissions. When empty, the provider's connectors are used.
     *
     * @default []
     */
    @Property([])
    public connectors: Connector[];

    /**
     * Specifies the skills offered with `/` in the prompt input (`{ id, name, description, instructions }`).
     *
     * @default []
     */
    @Property([])
    public skills: Skill[];

    /**
     * Specifies the toggles of the prompt input + menu (`{ id, name, icon, description }`). Selected tool ids are sent with the prompt.
     *
     * @default []
     */
    @Property([])
    public composerTools: ComposerTool[];

    /**
     * Specifies whether users can add their own remote MCP servers in the Skills & connectors view
     * (the provider must support MCP, as `OpenAIProvider` does).
     *
     * @default false
     */
    @Property(false)
    public allowCustomConnectors: boolean;

    /**
     * Specifies whether the three-mode permission button (`Auto`, `Manual`, `Plan`) is shown at the right end of the
     * disclaimer row.
     *
     * @default false
     */
    @Property(false)
    public enablePermissionMode: boolean;

    /**
     * Specifies domains whose links open without the external-link confirmation.
     *
     * @default []
     */
    @Property([])
    public trustedLinkDomains: string[];

    /**
     * Specifies prompt/response pairs that load the open conversation.
     *
     * @default []
     */
    @Collection<PromptModel>([], Prompt)
    public prompts: PromptModel[];

    /**
     * Specifies earlier conversations shown in the conversation history panel.
     *
     * @default []
     */
    @Collection<ConversationModel>([], Conversation)
    public conversationHistory: ConversationModel[];

    /**
     * Specifies the id of the open conversation (updated when the user opens another).
     *
     * @default ''
     */
    @Property('')
    public activeConversationId: string;

    /**
     * Specifies the prompt suggestions shown under the prompt input when a conversation is empty (up to five).
     * Items are strings or `{ label, prompt, icon }`.
     *
     * @default null
     * @aspType List<StarterPrompt>
     */
    @Property(null)
    public promptSuggestions: (string | StarterPrompt)[];

    /**
     * Specifies the heading shown above the prompt suggestions. Rendered only when suggestions are shown
     * and this value is a non-empty string.
     *
     * @default ''
     */
    @Property('')
    public promptSuggestionsHeader: string;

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
    @Property('')
    public promptSuggestionItemTemplate: string | Function;

    /**
     * Specifies the signed-in user.
     *
     * @default null
     */
    @Complex<AssistUserModel>({}, AssistUser)
    public user: AssistUserModel;

    /**
     * Specifies the assistant name.
     *
     * @default 'Assistant'
     */
    @Property('Assistant')
    public assistantName: string;

    /**
     * Specifies the assistant's icon in the sidebar, popup header, response avatars and Skills & connectors view:
     * an image URL (http(s), `data:image/`, `blob:` or a path such as `./logo.svg`) or icon CSS classes such as
     * `e-icons e-assist-ai-chat`. When empty, the default icon is shown.
     *
     * @default ''
     */
    @Property('')
    public assistantIcon: string;

    /**
     * Specifies the id of the selected model (updated when the user picks another model).
     *
     * @default ''
     */
    @Property('')
    public selectedModel: string;

    /**
     * Specifies the layout: 'Full' (conversation panel, header and conversation), 'Embedded' (conversation only) or 'Modal' (launcher button and popup).
     *
     * @default 'Full'
     */
    @Property('Full')
    public layout: string;

    /**
     * Specifies the width.
     *
     * @type {string | number}
     * @default '100%'
     * @aspType string
     */
    @Property('100%')
    public width: string | number;

    /**
     * Specifies the height.
     *
     * @type {string | number}
     * @default '100%'
     * @aspType string
     */
    @Property('100%')
    public height: string | number;

    /**
     * Specifies extra CSS classes on the root element.
     *
     * @default ''
     */
    @Property('')
    public cssClass: string;

    /**
     * Specifies the current text of the prompt input.
     * A value set before render, or assigned later, is written into the input with the caret at the end.
     * Typing updates this property, and sending the prompt clears it.
     *
     * @default ''
     */
    @Property('')
    public prompt: string;

    /**
     * Specifies the placeholder of the prompt input. Empty shows the localized default (`composer.placeholder`, "Ask anything...").
     *
     * @default 'Ask anything...'
     */
    @Property('Ask anything...')
    public promptPlaceholder: string;

    /**
     * Specifies whether a button that clears the prompt input is shown beside Send.
     * It appears only while the prompt has text, and hides again when the prompt is empty.
     * Hidden when `footerTemplate` replaces the composer.
     *
     * @default false
     */
    @Property(false)
    public showClearButton: boolean;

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
    @Property('')
    public footerTemplate: string | Function;

    /**
     * Specifies the longest prompt (characters) that can be sent. Longer text shows a message and Send stays disabled.
     * 0 uses the server's limit (`limits.promptMaxChars`), or 32000.
     *
     * @default 0
     */
    @Property(0)
    public promptMaxLength: number;

    /**
     * Specifies whether the conversation history panel (new chat, search and the list of conversations) is shown.
     *
     * @default false
     */
    @Property(false)
    public showConversationHistory: boolean;

    /**
     * Specifies whether the header with the conversation title and actions is shown.
     * The title opens the Pin, Rename, Archive and Delete menu only when `showConversationHistory` is enabled and the
     * layout is `Full`; otherwise it is plain text.
     *
     * @default true
     */
    @Property(true)
    public showHeader: boolean;

    /**
     * Specifies whether the assistant avatar is shown next to responses.
     *
     * @default true
     */
    @Property(true)
    public showResponseAvatar: boolean;

    /**
     * Specifies whether the model's reasoning summary is shown above the answer.
     *
     * @default true
     */
    @Property(true)
    public showReasoning: boolean;

    /**
     * Specifies whether tool calls (web search, functions) are shown as cards in the response.
     *
     * @default true
     */
    @Property(true)
    public showToolCalls: boolean;

    /**
     * Specifies whether `[n]` source references in responses render as citation chips.
     *
     * @default true
     */
    @Property(true)
    public showCitations: boolean;

    /**
     * Specifies whether follow-up suggestions are shown after a response.
     *
     * @default true
     */
    @Property(true)
    public showFollowUpSuggestions: boolean;

    /**
     * Specifies whether the response duration and token usage details are shown under each response.
     *
     * @default true
     */
    @Property(true)
    public showResponseMetrics: boolean;

    /**
     * Specifies whether the prompt input shows how much of the model's context window the conversation uses
     * (`enable`, default `true`), and the thresholds of that indicator.
     *
     * @default {}
     */
    @Complex<ContextWindowSettingsModel>({}, ContextWindowSettings)
    public contextWindowSettings: ContextWindowSettingsModel;

    /**
     * Specifies whether the browser tab title signals a response that completes while the page is hidden.
     *
     * @default true
     */
    @Property(true)
    public notifyOnBackgroundCompletion: boolean;

    /**
     * Specifies whether users can rate responses (good / bad, with reasons).
     *
     * @default true
     */
    @Property(true)
    public enableFeedback: boolean;

    /**
     * Specifies whether the disclaimer is shown under the prompt input.
     *
     * @default true
     */
    @Property(true)
    public showDisclaimer: boolean;


    /**
     * Specifies whether a conversation can be exported as Markdown or JSON from the header.
     *
     * @default true
     */
    @Property(true)
    public allowConversationExport: boolean;

    /**
     * Specifies whether users can start a temporary conversation that is not saved.
     *
     * @default true
     */
    @Property(true)
    public allowTemporaryChat: boolean;

    /**
     * Specifies the CSS class for the prompter avatar in the AIAssistView component. Allows custom styling for the prompt avatar.
     *
     * @type {string}
     * @default null
     */
    @Property(null)
    public promptIconCss: string;

    /**
     * Specifies whether responses render while they stream. When false, a response appears when it completes.
     *
     * @default true
     */
    @Property(true)
    public enableStreaming: boolean;

    /**
     * Specifies whether the toolbars of earlier messages stay hidden until hovered or focused.
     *
     * @default true
     */
    @Property(true)
    public autoHideMessageToolbar: boolean;

    /**
     * Specifies whether card numbers, keys and secrets in prompts are redacted before sending.
     *
     * @default true
     */
    @Property(true)
    public redactSensitiveData: boolean;

    /**
     * Specifies whether opening a link to another site asks for confirmation.
     *
     * @default true
     */
    @Property(true)
    public confirmExternalLinks: boolean;

    /**
     * Specifies whether files can be attached to prompts (button, paste or drop).
     *
     * @default true
     */
    @Property(true)
    public enableAttachments: boolean;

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
    @Property(true)
    public enableScrollToBottom: boolean;

    /**
     * Specifies the disclaimer text. Empty uses the default string.
     *
     * @default ''
     */
    @Property('')
    public disclaimerContent: string;

    /**
     * Specifies attachment settings.
     *
     * @default {}
     */
    @Complex<AttachmentSettingsModel>({}, AttachmentSettings)
    public attachmentSettings: AttachmentSettingsModel;

    /**
     * Specifies speech-to-text (dictation) settings. `enable` shows the composer microphone.
     *
     * @default { enable: true }
     */
    @Complex<SpeechToTextSettingsModel>({ enable: true }, SpeechToTextSettings)
    public speechToTextSettings: SpeechToTextSettingsModel;

    /**
     * Specifies read-aloud (text-to-speech) settings.
     *
     * @default {}
     */
    @Complex<TextToSpeechSettingsModel>({}, TextToSpeechSettings)
    public textToSpeechSettings: TextToSpeechSettingsModel;

    /**
     * Specifies the settings of the prompt footer toolbar: its position, custom items and click event.
     *
     * @type {FooterToolbarSettingsModel}
     * @default { toolbarPosition: 'Bottom', items: [] }
     */
    @Complex<FooterToolbarSettingsModel>({ toolbarPosition: 'Bottom', items: [] }, FooterToolbarSettings)
    public footerToolbarSettings: FooterToolbarSettingsModel;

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
    @Complex<ResponseToolbarSettingsModel>({width: null, items: [] }, ResponseToolbarSettings)
    public responseToolbarSettings: ResponseToolbarSettingsModel;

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
    @Complex<PromptToolbarSettingsModel>({ width: null, items: [] }, PromptToolbarSettings)
    public promptToolbarSettings: PromptToolbarSettingsModel;

    /**
     * Specifies the toolbar items and the click handler.
     * Omit `items` to keep the default header actions, including when only
     * `itemClicked` is set. An `items` collection, including an empty one, renders only those items.
     * A custom item whose `iconCss` matches a default icon (`e-icons e-export`,
     * `e-icons e-expand`) keeps that default action. The same default icon is rendered once.
     *
     * @default {}
     */
    @Complex<ToolbarSettingsModel>({}, ToolbarSettings)
    public toolbarSettings: ToolbarSettingsModel;

    /**
     * Specifies custom views listed in the conversation history panel.
     *
     * @default []
     */
    @Collection<AssistViewModel>([], AssistView)
    public views: AssistViewModel[];

    /**
     * Specifies the active view: 0 is the conversation, 1… are `views`.
     *
     * @type {number}
     * @aspType int
     * @default 0
     */
    @Property(0)
    public activeView : number;

    /**
     * Specifies the welcome template shown in an empty conversation (replaces the greeting and hint).
     *
     * @default ''
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property('')
    public bannerTemplate: string | Function;

    /**
     * Specifies the prompt bubble template. Context: `{ message, prompt }`.
     *
     * @default ''
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property('')
    public promptItemTemplate: string | Function;

    /**
     * Specifies the response body template. Context: `{ message, response, running }`.
     *
     * @default ''
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property('')
    public responseItemTemplate: string | Function;

    /**
     * Specifies the waiting template shown before the first part of a running response.
     * Context: `{ message, running: true }`. When empty, or when the template returns no nodes or throws,
     * the built-in pulse indicator is shown. While waiting, this template is shown even if `responseItemTemplate` is set.
     * After the first part, `responseItemTemplate` replaces the body.
     *
     * @default ''
     * @aspType string
     */
    @Property('')
    public responseAnimationTemplate: string | Function;

    /**
     * Specifies custom renderers for tool results, keyed by `connector.tool` (for example `weather.get_weather`). Context: `{ part, message, result }`.
     *
     * @default null
     */
    @Property(null)
    public toolResultTemplates: { [serverTool: string]: string | Function };

    /**
     * Specifies how KaTeX and Mermaid are loaded (defaults: AMD `require` or globals).
     *
     * @default null
     */
    @Property(null)
    public libraryLoaders: Loaders;

    /**
     * Specifies functions the server can ask the browser to run (frontend actions).
     *
     * @default null
     */
    @Property(null)
    public clientActions: { [name: string]: ActionHandler };

    /**
     * Specifies the agents of multi-agent responses (`{ id, name, description, glyph, color }`): agent runs and handoffs show
     * their name and badge.
     *
     * @default []
     */
    @Property([])
    public agents: Info[];

    /**
     * Specifies agent mode: `enable` shows the mode button, `customAgents` fills the menu, and `selectedMode` is
     * `InteractionMode` or a custom agent name. When `enable` is false the button is hidden. Plan and Agent still
     * offer the plan function.
     *
     * @default { enable: false, customAgents: [], selectedMode: InteractionMode.Agent }
     */
    @Complex<AgentModeSettingsModel>({ enable: false, selectedMode: InteractionMode.Agent }, AgentModeSettings)
    public agentModeSettings: AgentModeSettingsModel;

    /**
     * Specifies whether messages sent while a response runs wait in a queue and are sent when it completes. When false,
     * sending waits until the response finishes.
     *
     * @default true
     */
    @Property(true)
    public allowMessageQueue: boolean;

    /**
     * Specifies whether users can edit the arguments of a tool call before they approve it.
     *
     * @default true
     */
    @Property(true)
    public allowToolArgumentEditing: boolean;

    /**
     * Specifies whether users can branch a conversation into a new one (Branch in new chat) and list its branches.
     *
     * @default true
     */
    @Property(true)
    public allowConversationBranching: boolean;

    /**
     * Specifies voice mode settings. `enable` shows the voice mode button in the prompt input.
     *
     * @default {}
     */
    @Complex<VoiceSettingsModel>({}, VoiceSettings)
    public voiceSettings: VoiceSettingsModel;

    /**
     * Specifies token and cost limits per response and per conversation.
     *
     * @default {}
     */
    @Complex<BudgetSettingsModel>({}, BudgetSettings)
    public budgetSettings: BudgetSettingsModel;

    /**
     * Specifies whether the progress of the current plan stays visible above the prompt input.
     *
     * @default true
     */
    @Property(true)
    public showPlanProgress: boolean;

    /**
     * Specifies whether checkpoints are shown in responses with Restore.
     *
     * @default false
     */
    @Property(false)
    public showCheckpoints: boolean;

    /**
     * Specifies renderers for generated interfaces of your own types, keyed by `UiSpec.type`. Context: `{ part, message, spec, data }`.
     * Buttons in the template with `data-assist-action="ui-action"` and `data-action="<id>"` answer the interface.
     *
     * @default null
     */
    @Property(null)
    public uiTemplates: { [type: string]: string | Function };

    /**
     * Specifies whether a system notification is shown when a response completes or needs input while the page is hidden
     * (the browser asks for permission on the first prompt).
     *
     * @default false
     */
    @Property(false)
    public enableSystemNotifications: boolean;

    /**
     * Fires when a prompt is sent and neither `provider` nor `serverUrl` is set; answer with `addPromptResponse`.
     *
     * @event promptRequest
     */
    @Event()
    public promptRequest: EmitType<PromptRequestEventArgs>;

    /**
     * Fires when the user changes the prompt input text.
     *
     * @event promptChanged
     */
    @Event()
    public promptChanged: EmitType<PromptChangedEventArgs>;

    /**
     * Fires before the component sends a file to `attachmentSettings.saveUrl`.
     * Cancel the event to stop the upload or add custom headers and form data.
     *
     * @param {BeforeAttachmentUploadEventArgs} args - Contains the file and mutable upload options.
     * @event beforeAttachmentUpload
     */
    @Event()
    public beforeAttachmentUpload: EmitType<BeforeAttachmentUploadEventArgs>;

    /**
     * Fires after an attachment is uploaded successfully to `attachmentSettings.saveUrl`.
     * The arguments contain `file`, `operation`, `statusText` (`'File uploaded successfully'`), `fileId`, `e`, and `response`.
     * The `response` contains `statusCode`, `headers`, `readyState`, `statusText`, `withCredentials`, and `response`.
     *
     * @param {Object} args - Contains the uploaded file, the response event, and the operation result.
     * @event attachmentUploadSuccess
     */
    @Event()
    public attachmentUploadSuccess: EmitType<object>;

    /**
     * Fires when an upload to `attachmentSettings.saveUrl` fails.
     * The arguments contain `file`, `operation`, `statusText` (`'File failed to upload'`), `error`, `e`, and `response`.
     * The `response` contains `statusCode`, `headers`, `readyState`, `statusText`, `withCredentials`, and `response`.
     *
     * @param {Object} args - Contains the failed file, the response event, and the error details.
     * @event attachmentUploadFailure
     */
    @Event()
    public attachmentUploadFailure: EmitType<object>;

    /**
     * Fires before the component removes an attachment from the composer.
     * Cancel the event to keep it or add custom headers and form data to the removal request.
     *
     * @param {AttachmentRemovingEventArgs} args - Contains the attachment and mutable removal options.
     * @event attachmentRemoving
     */
    @Event()
    public attachmentRemoving: EmitType<AttachmentRemovingEventArgs>;

    /**
     * Fires after the configured `attachmentSettings.removeUrl` request completes, whether it succeeds or fails.
     * The arguments contain `file`, `fileId`, `operation`, `statusText` (`'File removed successfully'` or `'Unable to remove file'`), `e`, `event`, and `response`.
     * The `response` contains `statusCode`, `headers`, `readyState`, `statusText`, `withCredentials`, and `response`.
     *
     * @param {Object} args - Contains the removed file, the response event, and the operation result.
     * @event attachmentRemoved
     */
    @Event()
    public attachmentRemoved: EmitType<object>;

    /**
     * Fires when the user sends a message.
     *
     * @event messageSend
     */
    @Event()
    public messageSend: EmitType<AssistMessageSendEventArgs>;

    /**
     * Fires when a response starts.
     *
     * @event responseStart
     */
    @Event()
    public responseStart: EmitType<ResponseEventArgs>;

    /**
     * Fires when a response completes.
     *
     * @event responseComplete
     */
    @Event()
    public responseComplete: EmitType<ResponseEventArgs>;

    /**
     * Fires when the user stops a response.
     *
     * @event stopRespondingClick
     */
    @Event()
    public stopRespondingClick: EmitType<StopRespondingEventArgs>;

    /**
     * Fires when a response fails.
     *
     * @event responseError
     */
    @Event()
    public responseError: EmitType<ResponseEventArgs>;

    /**
     * Fires for tool approval decisions.
     *
     * @event toolApproval
     */
    @Event()
    public toolApproval: EmitType<AssistEventArgs>;

    /**
     * Fires when the user rates a response.
     *
     * @event responseFeedback
     */
    @Event()
    public responseFeedback: EmitType<AssistEventArgs>;

    /**
     * Fires when a conversation is created, opened, deleted, renamed, pinned or archived
     * (`args.action`: `created`, `selected`, `deleted`, `renamed`, `pinned`, `archived`).
     * Pin and archive also set `args.isPinned` and `args.isArchived`. Saving and clearing all
     * conversations are not included; use `conversationSave` and `conversationsCleared`.
     *
     * @event conversationChanged
     */
    @Event()
    public conversationChanged: EmitType<ConversationEventArgs>;

    /**
     * Fires when a conversation is stored: after each prompt and answer, a rename, pin, archive or undo of a delete.
     * `args.conversation` is the conversation in the `conversationHistory` shape, ready to save to your database.
     *
     * @event conversationSave
     */
    @Event()
    public conversationSave: EmitType<ConversationEventArgs>;

    /**
     * Fires when the user deletes all conversations.
     *
     * @event conversationsCleared
     */
    @Event()
    public conversationsCleared: EmitType<Object>;

    /**
     * Fires when the model changes.
     *
     * @event modelChange
     */
    @Event()
    public modelChange: EmitType<AssistEventArgs>;

    /**
     * Fires when the user selects a built-in mode or a custom agent (`payload`: `threadId`, `agentMode`, `agentId`).
     * Built-in ids are `agent`, `ask` and `plan`.
     *
     * @event agentModeChange
     */
    @Event()
    public agentModeChange: EmitType<AssistEventArgs>;

    /**
     * Fires when the user answers or skips a clarifying question (`payload`: `questionId`, `selected`, `labels`, `text`, `skipped`).
     *
     * @event questionAnswered
     */
    @Event()
    public questionAnswered: EmitType<AssistEventArgs>;

    /**
     * Fires when a plan is created, updated, approved, edited or rejected (`eventName`: `planUpdated` or `planDecision`).
     *
     * @event planChanged
     */
    @Event()
    public planChanged: EmitType<AssistEventArgs>;

    /**
     * Fires when an agent run starts or ends, or the conversation is handed off
     * (`eventName`: `agentStarted`, `agentCompleted` or `agentHandoff`).
     *
     * @event agentActivity
     */
    @Event()
    public agentActivity: EmitType<AssistEventArgs>;

    /**
     * Fires when the user chooses an action of a generated card or form. Set `cancel` to handle it yourself.
     *
     * @event uiAction
     */
    @Event()
    public uiAction: EmitType<UiActionEventArgs>;

    /**
     * Fires when the user accepts or rejects a proposed change (`payload`: `messageId`, `diffId`, `accepted`, `path`).
     *
     * @event diffDecision
     */
    @Event()
    public diffDecision: EmitType<AssistEventArgs>;

    /**
     * Fires before a checkpoint is restored. Undo your changes here (or in `provider.restoreCheckpoint`); set `cancel` to keep them.
     *
     * @event checkpointRestore
     */
    @Event()
    public checkpointRestore: EmitType<CheckpointRestoreEventArgs>;

    /**
     * Fires when a conversation is branched into a new one.
     *
     * @event conversationForked
     */
    @Event()
    public conversationForked: EmitType<ConversationEventArgs>;

    /**
     * Fires when a message is queued while a response runs (`payload`: `queueId`, `text`, `position`).
     *
     * @event messageQueued
     */
    @Event()
    public messageQueued: EmitType<AssistEventArgs>;

    /**
     * Fires when the user sends a message to the running response (your own backend only; without a handler such messages are queued).
     *
     * @event steerRequest
     */
    @Event()
    public steerRequest: EmitType<SteerRequestEventArgs>;

    /**
     * Fires when a token or cost limit is reached (`payload`: `scope` `response` or `conversation`, `kind`, `used`, `limit`).
     *
     * @event budgetExceeded
     */
    @Event()
    public budgetExceeded: EmitType<AssistEventArgs>;

    /**
     * Fires when voice mode starts or ends (`payload.active`).
     *
     * @event voiceModeChange
     */
    @Event()
    public voiceModeChange: EmitType<AssistEventArgs>;

    /**
     * Fires when another view is shown: the conversation, Skills & connectors or a custom view (from the
     * conversation history panel, a new chat, a selected conversation or `activeView`). `activeView` is already updated.
     *
     * @event viewChange
     */
    @Event()
    public viewChange: EmitType<ViewChangeEventArgs>;


    /**
     * Fires when the user adds a remote MCP server (`allowCustomConnectors`) and the provider has no `connect` method (no
     * provider, or one without MCP sign-in). The connector is listed with `args.status` unless `args.cancel` is set.
     *
     * @event customConnectorAdd
     */
    @Event()
    public customConnectorAdd: EmitType<CustomConnectorAddEventArgs>;

    /**
     * Fires for every runtime event.
     *
     * @event assistEvent
     */
    @Event()
    public assistEvent: EmitType<AssistEventArgs>;

    /**
     * Fires after the control renders.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Event>;

    /**
     * Triggers when a skill, tool or connector mention is selected. Set `cancel` to `true` to stop the selection.
     *
     * @event mentionSelect
     */
    @Event()
    public mentionSelect: EmitType<MentionSelectEventArgs>;

    private runtime: Runtime;
    /** Nested `agentModeSettings` value seen by `onPropertyChanged` before the parent setter writes it. */
    private pendingMode: AgentModeSettingsModel;
    private ctx: Context;
    private l10n: L10n;
    private portal: HTMLElement;
    private menu: Menu;
    private shell: ShellView;
    private threadView: ThreadView;
    /** Thread views by thread id. The focused one is also threadView. */
    private panes: { [threadId: string]: ThreadView } = {};
    private paneGrid: HTMLElement;
    private singlePaneThreadId: string = null;
    private connectorsView: ConnectorsView;
    private customViews: { [index: number]: HTMLElement } = {};
    private viewName: string = 'chat';
    private chatSection: HTMLElement;
    private hydrator: MarkdownHydrator;
    private announcer: Announcer;
    /** Pending approval already announced, so a re-render does not repeat the interrupt. */
    private announcedApprovalId: string = '';
    private toaster: Toaster;
    private tooltips: Tooltip[] = [];
    private registeredTools: Map<string, ToolUIConfig> = new Map();
    private dialogs: Dialogs;
    private drawers: Drawers;
    private popovers: Popovers;
    private dropEl: HTMLElement;
    private modalPanel: HTMLElement;
    /** Temporary-chat toggle of the Modal header. */
    private modalTempBtn: HTMLElement;
    private launcher: HTMLElement;
    /** Keeps Tab inside the open Modal panel. */
    private modalScope: FocusScope;
    private unsubs: (() => void)[] = [];
    private globalHandlers: { target: EventTarget; type: string; fn: EventListener; capture?: boolean }[] = [];
    private renderPending: boolean = false;
    /** Pane ids rendered into the split view, so a pane change renders before the caller continues. */
    private renderedPanes: string = '';
    private hostSink: RunSink = null;
    /** State of the latest host-driven response: its sink, agent runs and the sources already added. */
    private hostRun: HostRun = { sink: null, agentSinks: {}, sources: {} };
    private hostTransport: CallbackTransport;
    /** Transport in use (`resolveTransport`). */
    private activeTransport: Transport;
    private dragDepth: number = 0;
    /** Watches ancestors for `e-dark-mode` (see `observeDarkHost`). */
    private darkObserver: MutationObserver;

    /**
     * Constructor for creating the component.
     *
     * @param {AIAssistViewModel} options - Component options.
     * @param {string | HTMLElement} element - Element or selector.
     */
    constructor(options?: AIAssistViewModel, element?: string | HTMLElement) {
        super(options, element);
        const initial: { items?: ToolbarItemModel[] } = options && options.toolbarSettings;
        this.headerItemsSet = !!(initial && Object.prototype.hasOwnProperty.call(initial, 'items'));
    }

    protected getModuleName(): string {
        return 'aiassistview';
    }

    protected getPersistData(): string {
        return this.addOnPersist(['selectedModel']);
    }

    protected getDirective(): string {
        return 'EJS-AIASSISTVIEW';
    }

    protected preRender(): void {
        if (!this.element.id) {
            this.element.id = getUniqueID('e-aiassistview');
        }
        this.l10n = new L10n('aiassistview', AGENT_DEFAULT_STRINGS, this.locale);
    }

    /**
     * Translates a string key.
     *
     * @param {string} key - String key.
     * @param {Object} args - Placeholder values.
     * @returns {string} Localized text, or the key when no string exists.
     */
    private t(key: string, args?: { [key: string]: string | number }): string {
        let text: string = this.l10n ? this.l10n.getConstant(key) : '';
        if (!text) {
            text = AGENT_DEFAULT_STRINGS[key as string] || key;
        }
        return formatMessage(text, args, this.locale || (typeof navigator !== 'undefined' ? navigator.language : 'en'));
    }

    protected render(): void {
        this.element.classList.add('e-assist-root');
        this.setRootAttributes();
        this.portal = h('div', 'e-aiassistview e-assist-root e-assist-portal');
        document.body.appendChild(this.portal);
        this.syncPortal();
        this.announcer = new Announcer(this.element);
        this.hydrator = new MarkdownHydrator((k: string, a?: { [key: string]: string | number }): string => this.t(k, a),
                                             this.libraryLoaders, (): string => this.themeKey(), (): HTMLElement => this.element);
        // A math or diagram library that cannot be loaded is reported once (`assistEvent` `renderError`).
        this.hydrator.onLoadError = (lib: 'katex' | 'mermaid'): void => {
            if (this.runtime) {
                this.runtime.emit('renderError', { partType: lib === 'katex' ? 'math' : 'diagram', library: lib, reason: 'load' });
            }
        };
        this.createRuntime();
        this.ctx = this.createContext();
        this.menu = new Menu(this.portal);
        this.toaster = new Toaster(this.portal, this.announcer, (el: HTMLElement): void => this.decorate(el));
        this.dialogs = new Dialogs(this.ctx, (): void => this.newChat());
        this.drawers = new Drawers(this.ctx);
        this.popovers = new Popovers(this.ctx, (): ContextUsage => this.threadView ? this.threadView.composer.usage() : null);
        this.renderDropOverlay();
        this.renderLayout();
        this.tooltips.push(createTooltips(this.element, (el: HTMLElement): void => this.decorate(el)));
        this.tooltips.push(createTooltips(this.portal, (el: HTMLElement): void => this.decorate(el)));
        this.bindGlobal();
        this.observeDarkHost();
        this.seed();
        this.runtime.init().then((): void => {
            if (this.shell && this.runtime) {
                // The docked sidebar opens collapsed or expanded as the user left it.
                this.shell.restoreSidebar(this.runtime.preferences().sidebar);
            }
            this.scheduleUpdate();
        });
        this.renderComplete();
        this.trigger('created');
    }

    // ------------------------------------------------------------------ setup

    private setRootAttributes(): void {
        const el: HTMLElement = this.element;
        el.style.width = formatUnit(this.width);
        el.style.height = formatUnit(this.height);
        el.setAttribute('data-assist-layout', this.layoutMode().toLowerCase());
        el.setAttribute('data-assist-avatars', this.showResponseAvatar ? 'on' : 'off');
        el.setAttribute('data-assist-auto-hide', this.autoHideMessageToolbar ? 'on' : 'off');
        el.setAttribute('dir', this.enableRtl ? 'rtl' : 'ltr');
        if (this.cssClass) {
            for (const child of this.cssClass.split(' ')) {
                if (child) {
                    el.classList.add(child);
                }
            }
        }
    }

    private syncPortal(): void {
        if (!this.portal) {
            return;
        }
        this.portal.setAttribute('dir', this.element.getAttribute('dir'));
        this.portal.setAttribute('data-assist-avatars', this.element.getAttribute('data-assist-avatars'));
        const dark: boolean = !!this.element.closest('.e-dark-mode');
        this.portal.classList[dark ? 'add' : 'remove']('e-assist-dark-host');
        // Overlays rendered outside the portal (dialogs, toasts, tooltips) follow the portal.
        const owned: HTMLElement[] = Array.prototype.slice.call(document.querySelectorAll('[data-assist-owner="' + this.element.id + '"]'));
        for (const el of owned) {
            el.classList[dark ? 'add' : 'remove']('e-assist-dark-host');
        }
    }

    /**
     * Watches the control and its ancestors for an `e-dark-mode` class added or removed after render (an app that
     * switches the Syncfusion dark mode on `body`), so the portal, the overlays and the diagrams follow it.
     *
     * @returns {void}
     */
    private observeDarkHost(): void {
        // The observer of the element's own window: a control rendered into an iframe has nodes of that document.
        const win: Window = this.element.ownerDocument && this.element.ownerDocument.defaultView || (typeof window !== 'undefined' ? window : null);
        const MO: typeof MutationObserver = win ? (win as { MutationObserver?: typeof MutationObserver }).MutationObserver : null;
        if (!MO) {
            return;
        }
        let dark: boolean = !!this.element.closest('.e-dark-mode');
        this.darkObserver = new MO((): void => {
            const now: boolean = !!this.element.closest('.e-dark-mode');
            if (now === dark || !this.portal) {
                return;
            }
            dark = now;
            this.syncPortal();
            this.retheme();
        });
        for (let element2: HTMLElement = this.element; element2; element2 = element2.parentElement) {
            this.darkObserver.observe(element2, { attributes: true, attributeFilter: ['class'] });
        }
    }

    /**
     * Copies the theme attributes to an element rendered outside the control.
     *
     * @param {HTMLElement} el - Element.
     * @returns {void}
     */
    private decorate(el: HTMLElement): void {
        if (!el || !this.portal) {
            return;
        }
        el.classList.add('e-assist-root');
        el.setAttribute('data-assist-owner', this.element.id);
        el.classList[this.element.closest('.e-dark-mode') ? 'add' : 'remove']('e-assist-dark-host');
        if (this.enableRtl) {
            el.setAttribute('dir', 'rtl');
        }
    }

    private themeKey(): string {
        const dark: boolean = !!this.element.closest('.e-dark-mode');
        // The primary and background colors identify the loaded theme stylesheet (light or dark), so diagrams
        // re-render after the app swaps the theme CSS.
        const style: CSSStyleDeclaration = getComputedStyle(this.element);
        const primary: string = style.getPropertyValue('--e-assist-primary-color').trim();
        const bg: string = style.getPropertyValue('--e-assist-bg-color').trim();
        return primary + ':' + bg + ':' + (dark ? 'dark' : 'light');
    }

    /** Last `conversationSave` payload per conversation (skips saves without changes). */
    private lastSaved: { [id: string]: string } = {};
    /** Word-by-word reveal started by `addPromptResponse` while `enableStreaming` is on (not used by a provider run). */
    private hostStreamTimer: number = 0;
    /** True after a partial `addPromptResponse` (`isFinalUpdate: false`): the caller owns the chunks, so the final call is not revealed again. */
    private hostChunked: boolean = false;
    /** Final host answer to type into the view after it was stored. Null once the typing starts. */
    private pendingHostReveal: { sink: RunSink; run: HostRun; text: string; details?: ResponseDetails } = null;

    /** Conversation the `prompts` property is seeded into when `activeConversationId` is not set. */
    private seededPromptsId: string = null;
    /** Conversations seeded from the current `conversationHistory` value. */
    private seededHistoryIds: string[] = [];

    /**
     * A conversation in the `conversationHistory` shape (open version of each prompt).
     *
     * @param {ThreadState} t - Thread.
     * @returns {ConversationData} Conversation.
     */
    private conversationData(t: ThreadState): ConversationData {
        const prompts: ConversationPromptData[] = [];
        const path: MessageNode[] = activePath(t);
        for (const count of path) {
            if (count.role === 'user' && !(count as MessageNode & { promptless?: boolean }).promptless) {
                const prompt: string = (count.segments || [])
                    .map((s: Segment): string => s.text || (s.label ? (s.kind === 'skill' ? '/' : '@') + s.label : '')).join('');
                const entry: ConversationPromptData = { prompt: prompt, response: '' };
                // The other versions of the answer (regenerated), oldest first; the open one is `response`.
                const others: (string | RegeneratedResponse)[] = count.childIds
                    .map((id: string): MessageNode => t.messages[id as string])
                    .filter((m: MessageNode): boolean => !!m && m.role === 'assistant' && path.indexOf(m) < 0)
                    .map((m: MessageNode): string | RegeneratedResponse => {
                        const value: RegeneratedResponse = responseData(m);
                        return Object.keys(value).length === 1 ? value.response : value;
                    });
                if (others.length) {
                    entry.regeneratedResponses = others;
                }
                prompts.push(entry);
            } else if ((prompts.length && count.parentId && t.messages[count.parentId] && t.messages[count.parentId].role === 'assistant') ||
                (count.parentId && t.messages[count.parentId] &&
                    (t.messages[count.parentId] as MessageNode & { promptless?: boolean }).promptless)) {
                // An extra answer added after an answer (addPromptResponse outside a request) is an entry without a prompt.
                prompts.push(Object.assign({ prompt: '' }, responseData(count)));
            } else if (prompts.length) {
                const last: ConversationPromptData = prompts[prompts.length - 1];
                prompts[prompts.length - 1] = Object.assign({ prompt: last.prompt }, responseData(count), last.regeneratedResponses ?
                    { regeneratedResponses: last.regeneratedResponses } : {});
            }
        }
        return {
            id: t.id, title: this.runtime ? this.runtime.threadTitle(t) : t.title, time: new Date(t.updatedAt || Date.now()).toISOString(),
            isPinned: !!t.pinned, isArchived: !!t.archived,
            prompts: prompts
        };
    }

    private resolvePersistence(): PersistenceAdapter {
        if (this.persistenceAdapter) {
            return this.persistenceAdapter;
        }
        const text2: string = String(this.conversationStorage || ConversationStorage.Auto).toLowerCase();
        if (text2 === 'memory') {
            return new MemoryPersistence();
        }
        return new LocalPersistence((this.user && this.user.userName ? this.user.userName : 'anonymous') + ':' + this.element.id);
    }

    private resolveTransport(): Transport {
        let transport: Transport;
        this.hostTransport = null;
        const entries: ProviderEntry[] = this.providerEntries();
        if (entries.length) {
            // Several providers: routed by the selected model.
            transport = new CompositeTransport(entries, {
                selectedModel: (): string => this.runtime ? this.runtime.getState().model : this.selectedModel || '',
                models: (): ModelInfo[] => this.runtime ? this.runtime.getState().config.models || [] : this.models || []
            });
        } else if (this.provider) {
            transport = this.provider;
        } else if (this.serverUrl) {
            transport = new AaspTransport({
                endpoint: this.serverUrl,
                getAuthToken: (): Promise<string> => this.getAuthToken ? this.getAuthToken() : Promise.resolve('')
            });
        } else {
            this.hostTransport = new CallbackTransport((req: RunRequest, sink: RunSink): void => this.onHostRun(req, sink));
            transport = this.hostTransport;
        }
        // Connector names and tool results written by the provider follow the control's locale.
        if (transport.setLocalizer) {
            transport.setLocalizer((key: string, args?: { [key: string]: string | number }): string => this.t(key, args));
        }
        // Settings set on the view replace the provider options in what the provider lists (connectors, agents).
        if (transport.setSettings) {
            transport.setSettings(this.providerSettings() || null);
        }
        this.activeTransport = transport;
        return transport;
    }

    /**
     * Entries of `providers` that have a provider.
     *
     * @returns {ProviderEntry[]} Entries.
     */
    private providerEntries(): ProviderEntry[] {
        return (this.providers || []).filter((e: ProviderEntry): boolean => !!(e && e.provider));
    }

    /**
     * Shows a connector listed by the transport unless it is marked with a capability (`Connector.capability`: Web
     * search, Image generation, MCP servers) that the provider of the selected model does not support. Unmarked connectors
     * and transports without `supportedCapabilities` show every connector.
     *
     * @param {Connector} c - Connector.
     * @returns {boolean} Shown.
     */
    private connectorVisible(c: Connector): boolean {
        const transport: Transport = this.activeTransport;
        if (!transport || !transport.supportedCapabilities || !c || c.custom || !c.capability) {
            return true;
        }
        return (transport.supportedCapabilities() || []).indexOf(c.capability) > -1;
    }

    /**
     * Provider settings set on the view: the view properties that override the provider options of the same name, with
     * only the set values (not null, undefined, '' or an empty list).
     *
     * @returns {RunSettings} Set values, or undefined when none is set.
     */
    private providerSettings(): RunSettings {
        const out: { [key: string]: unknown } = {};
        for (const key of AGENT_RUN_SETTING_KEYS) {
            const value: unknown = (this as unknown as { [key: string]: unknown })[key as string];
            if (value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length)) {
                continue;
            }
            out[key as string] = value;
        }
        return Object.keys(out).length ? out as RunSettings : undefined;
    }

    /**
     * True when the view itself lists the connectors of its settings: on the host path and with a custom transport that has
     * no `setSettings` (built-in providers list them from the settings pushed to them; a `serverUrl` server lists its own).
     *
     * @returns {boolean} The view lists them.
     */
    private viewListsSettingsConnectors(): boolean {
        const entries: ProviderEntry[] = this.providerEntries();
        if (entries.length) {
            return !entries.some((e: ProviderEntry): boolean => !!e.provider.setSettings);
        }
        if (this.provider) {
            return !this.provider.setSettings;
        }
        return !this.serverUrl;
    }

    /**
     * The view's connectors with the connectors of its settings (`webSearch`, `imageGeneration`, `mcpServers`, `tools`) when
     * the view lists them (`viewListsSettingsConnectors`): the same entries the providers list for these options. A tool
     * whose `connector` names one of `connectors` is added to that connector's tools (a copy; the property is not changed);
     * a tool whose `connector` names no connector is not listed, as with the providers.
     *
     * @param {Connector[]} base - Connectors of the `connectors` property.
     * @param {RunSettings} settings - Set values of the view.
     * @returns {Connector[]} Connectors.
     */
    private withSettingsConnectors(base: Connector[], settings: RunSettings): Connector[] {
        if (!settings || !this.viewListsSettingsConnectors()) {
            return base;
        }
        const localizer: (key: string, args?: { [key: string]: string | number }) => string =
            (key: string, args?: { [key: string]: string | number }): string => this.t(key, args);
        const text: ProviderText = (key: string, args?: { [key: string]: string | number }): string =>
            providerText(localizer, key, args);
        const tools: ProviderTool[] = settings.tools || [];
        const list: Connector[] = (base || []).map((c: Connector): Connector => {
            // The tools grouped under this connector, built as the providers build a connector group.
            const own: ConnectorTool[] = tools.length && c && c.id ?
                buildToolConnectors(tools, [{ id: c.id, name: c.name || c.id }], text)[0].tools : [];
            const extra: ConnectorTool[] = own.filter((t: ConnectorTool): boolean =>
                !(c.tools || []).some((x: ConnectorTool): boolean => x.id === t.id));
            return extra.length ? Object.assign({}, c, { tools: (c.tools || []).concat(extra) }) : c;
        });
        const added: Connector[] = buildOpenAIBuiltInConnectors(!!settings.webSearch, settings.imageGeneration,
                                                                settings.mcpServers, text)
            .concat(buildToolConnectors(tools, [], text))
            .filter((c: Connector): boolean => !list.some((x: Connector): boolean => x.id === c.id));
        return list.concat(added);
    }

    private hostConfig(): Config {
        const cfg: Config = {};
        if (this.models && this.models.length) {
            cfg.models = this.models;
        }
        if (this.connectors && this.connectors.length) {
            cfg.connectors = this.connectors;
        }
        const settings: RunSettings = this.providerSettings();
        if (settings) {
            cfg.settings = settings;
        }
        // On the host path (or a custom transport without `setSettings`), the view lists the connectors of its own settings
        // after its `connectors`.
        const listed: Connector[] = this.withSettingsConnectors(cfg.connectors || [], settings);
        if (listed.length) {
            cfg.connectors = listed;
        }
        if (this.skills && this.skills.length) {
            cfg.skills = this.skills;
        }
        if (this.composerTools && this.composerTools.length) {
            cfg.composerTools = this.composerTools;
        }
        if (this.trustedLinkDomains && this.trustedLinkDomains.length) {
            cfg.trustedDomains = this.trustedLinkDomains;
        }
        cfg.assistant = Object.assign({ name: this.assistantName }, cfg.assistant || {});
        if (this.user && (this.user.userName || this.user.initials || this.user.iconCss)) {
            cfg.user = Object.assign({}, cfg.user || {}, {
                name: this.user.userName, initials: this.user.initials, organization: this.user.organization,
                avatarUrl: this.user.iconCss || ''
            });
        }
        // Starter prompts of the host replace the provider's or server's only when the host gives some.
        if (this.promptSuggestions && this.promptSuggestions.length) {
            cfg.starterPrompts = this.promptSuggestions.map((s: string | StarterPrompt): StarterPrompt =>
                typeof s === 'string' ? { label: s, prompt: s } : s);
        }
        const att: { maxBytes: number; maxFiles: number; thumbBytes: number; allowed: string[] } = this.attachmentOptions();
        // "*" allows every type (an empty list); an empty property keeps the built-in list.
        cfg.attachedFiles = Object.assign({}, cfg.attachedFiles || {},
                                          { maxBytes: att.maxBytes, maxFiles: att.maxFiles, thumbnailMaxBytes: att.thumbBytes },
                                          att.allowed.length ? { allowedExtensions: att.allowed.indexOf('*') > -1 ? [] : att.allowed } : {});
        if (this.promptMaxLength > 0) {
            cfg.limits = Object.assign({}, cfg.limits || {}, { promptMaxChars: Math.floor(this.promptMaxLength) });
        }
        if (this.selectedModel) {
            cfg.defaultModel = this.selectedModel;
        }
        const modeSettings: AgentModeSettingsModel = this.agentModeSettings || {};
        const builtIn: RuntimeInteractionMode = this.builtInMode(modeSettings.selectedMode);
        if (modeSettings.enable && builtIn) {
            cfg.defaultInteractionMode = builtIn;
        }
        if (this.subAgents && this.subAgents.length) {
            // Names and badges of the sub-agents are shown like `agents`; `agents` stays display-only.
            const list: Info[] = (this.agents || []).slice();
            for (const item of this.subAgents) {
                if (!list.some((x: Info): boolean => x.id === item.id)) {
                    list.push({ id: item.id, name: item.name, description: item.description, color: item.color, glyph: item.glyph });
                }
            }
            cfg.agents = list;
        } else if (this.agents && this.agents.length) {
            cfg.agents = this.agents;
        }
        const custom: CustomAgent[] = this.agentList();
        if (custom.length) {
            cfg.customAgents = custom;
        }
        const entry: BudgetSettingsModel = this.budgetSettings || {};
        if (entry.maxResponseTokens || entry.maxResponseCost || entry.maxConversationTokens || entry.maxConversationCost) {
            const budget: BudgetOptions = { warnAt: isNOU(entry.warnAt) ? 0.8 : entry.warnAt, currency: entry.currency || '$' };
            for (const key2 of ['maxResponseTokens', 'maxResponseCost', 'maxConversationTokens', 'maxConversationCost']) {
                const index: number = (entry as { [key: string]: number })[key2 as string];
                if (index > 0) {
                    (budget as { [key: string]: number })[key2 as string] = index;
                }
            }
            cfg.budget = budget;
        }
        return cfg;
    }

    /**
     * Attachment settings with invalid values replaced by the defaults.
     *
     * @returns {Object} Limits and allowed types.
     */
    private attachmentOptions(): { maxBytes: number; maxFiles: number; thumbBytes: number; allowed: string[] } {
        const att: AttachmentSettingsModel = this.attachmentSettings || {};
        const pos: (v: number, d: number) => number = (v: number, d: number): number => typeof v === 'number' && v > 0 ? Math.floor(v) : d;
        const thumb: number = att.thumbnailMaxFileSize;
        return {
            maxBytes: pos(att.maxFileSize, 20971520), maxFiles: pos(att.maximumCount, 5),
            thumbBytes: typeof thumb === 'number' && thumb >= 0 ? Math.floor(thumb) : 4194304, allowed: parseFileTypes(att.allowedFileTypes || '')
        };
    }

    /**
     * Headers of requests to `saveUrl` and `removeUrl`: event-provided headers plus the bearer token of `getAuthToken`.
     *
     * @param {AttachmentRequestHeader[]} customHeaders - Headers supplied by the attachment event.
     * @param {Object[]} currentRequestHeaders - Header maps supplied by the attachment event.
     * @returns {Promise<Object>} Headers.
     */
    private uploadHeaders(
        customHeaders: AttachmentRequestHeader[] = [],
        currentRequestHeaders: { [key: string]: string }[] = []
    ): Promise<{ [key: string]: string }> {
        const headers: { [key: string]: string } = {};
        for (const currentRequestHeader of currentRequestHeaders) {
            const entry: { [key: string]: string } = currentRequestHeader || {};
            for (const name of Object.keys(entry)) {
                headers[`${name}`] = entry[`${name}`];
            }
        }
        for (const header of customHeaders) {
            headers[header.name] = header.value;
        }
        if (!this.getAuthToken) {
            return Promise.resolve(headers);
        }
        return Promise.resolve(this.getAuthToken()).then((token: string): { [key: string]: string } => {
            if (token) {
                headers['Authorization'] = 'Bearer ' + token;
            }
            return headers;
        });
    }

    private attachmentFileInfo(attachment: Attachment, rawFile: File | string = ''): FileInfo {
        return {
            name: attachment.name, rawFile: rawFile, size: attachment.size, type: attachment.type || '',
            status: attachment.status, validationMessages: {}, statusCode: attachment.status, id: attachment.localId
        };
    }

    private uploader(): (file: File) => Promise<{ fileId: string }> {
        if (!(this.attachmentSettings && this.attachmentSettings.saveUrl)) {
            return null;
        }
        return (file: File): Promise<{ fileId: string }> => {
            // The URL in effect now (it may change after the control was created).
            const url: string = this.attachmentSettings && this.attachmentSettings.saveUrl;
            const fileData: FileInfo = this.attachmentFileInfo({
                localId: uid(), name: file.name, size: file.size, type: file.type, status: 'uploading'
            }, file);
            const args: BeforeAttachmentUploadEventArgs = {
                cancel: false, customFormData: [], currentRequest: [], file: file, fileData: fileData, customHeaders: []
            };
            this.trigger('beforeAttachmentUpload', args);
            if (args.cancel) {
                return Promise.reject(new Error('Attachment upload canceled.'));
            }
            const body: FormData = new FormData();
            body.append('UploadFiles', file, file.name);
            for (const fields of args.customFormData || []) {
                for (const name of Object.keys(fields || {})) {
                    const value: Object = fields[name as string];
                    if (value instanceof Blob) {
                        body.append(name, value);
                    } else {
                        body.append(name, String(value));
                    }
                }
            }
            return this.uploadHeaders(args.customHeaders, args.currentRequest).then(
                (headers: { [key: string]: string }): Promise<{ fileId: string; response: Response; failed?: boolean }> =>
                    this.postAttachment(url, body, headers, file)
            ).then((result: { fileId: string; response: Response; failed?: boolean }): { fileId: string } => {
                if (result.failed) {
                    const failedFile: FileInfo = this.attachmentFileInfo({
                        localId: fileData.id, name: file.name, size: file.size, type: file.type, status: 'error'
                    }, file);
                    failedFile.status = failedFile.statusCode = 'File failed to upload';
                    const message: string = String(result.response.status);
                    this.trigger('attachmentUploadFailure', {
                        file: failedFile, operation: 'upload', statusText: 'File failed to upload', error: message,
                        e: result.response, response: this.attachmentResponse(result.response)
                    });
                    throw new Error(message);
                }
                const uploadedFile: FileInfo = this.attachmentFileInfo({
                    localId: fileData.id, name: file.name, size: file.size, type: file.type, status: 'ready',
                    fileId: result.fileId
                }, file);
                uploadedFile.status = uploadedFile.statusCode = 'File uploaded successfully';
                const responseArgs: {
                    statusCode: number; headers: string; readyState: number; statusText: string;
                    withCredentials: boolean; response: Response;
                } = this.attachmentResponse(result.response);
                this.trigger('attachmentUploadSuccess', {
                    file: uploadedFile, operation: 'upload', statusText: 'File uploaded successfully', fileId: result.fileId,
                    e: result.response, response: responseArgs
                });
                return { fileId: result.fileId };
            });
        };
    }

    /**
     * Posts one attachment and reads the stored file id.
     *
     * @param {string} url - The save URL.
     * @param {FormData} body - Multipart body.
     * @param {Object} headers - Request headers.
     * @param {File} file - The file being uploaded.
     * @returns {Promise<Object>} File id and the fetch result.
     */
    private postAttachment(
        url: string, body: FormData, headers: { [key: string]: string }, file: File
    ): Promise<{ fileId: string; response: Response; failed?: boolean }> {
        return fetch(url, { method: 'POST', body: body, headers: headers }).then(
            (r: Response): Promise<{ fileId: string; response: Response; failed?: boolean }> => {
                if (!r.ok) {
                    return Promise.resolve({ fileId: '', response: r, failed: true });
                }
                const fallback: { fileId: string; response: Response } = { fileId: file.name, response: r };
                return r.clone().json().then(
                    (result: { fileId?: string; fileName?: string; FileName?: string }): { fileId: string; response: Response } => ({
                        fileId: result && (result.fileId || result.fileName || result.FileName) || file.name,
                        response: r
                    }), (): { fileId: string; response: Response } => fallback);
            });
    }

    /**
     * Uploader-compatible response details for an attachment request.
     *
     * @param {Response} response - Fetch result.
     * @returns {Object} Status, header text, and the response.
     */
    private attachmentResponse(response: Response): {
        statusCode: number; headers: string; readyState: number; statusText: string; withCredentials: boolean; response: Response;
    } {
        const lines: string[] = [];
        if (response && response.headers) {
            response.headers.forEach((value: string, name: string): void => {
                lines.push(name + ': ' + value);
            });
        }
        return {
            statusCode: response ? response.status : 0, headers: lines.join('\n'), readyState: 4,
            statusText: response && response.statusText ? response.statusText : '', withCredentials: false, response: response
        };
    }

    /**
     * Removes a file stored through `saveUrl` using an EJ2 Uploader-compatible multipart POST to `removeUrl`.
     *
     * @returns {Function} Remover, or null without `removeUrl`.
     */
    private remover(): (
        fileId: string, customHeaders?: AttachmentRequestHeader[],
        customFormData?: { [key: string]: Object }[], rawFile?: File, postRawFile?: boolean
    ) => void {
        return (
            fileId: string, customHeaders?: AttachmentRequestHeader[],
            customFormData?: { [key: string]: Object }[], rawFile?: File, postRawFile: boolean = false
        ): void => {
            const url: string = this.attachmentSettings && this.attachmentSettings.removeUrl;
            if (!url || !fileId) {
                return;
            }
            const body: FormData = new FormData();
            if (postRawFile && rawFile) {
                body.append('UploadFiles', rawFile, rawFile.name);
            } else {
                body.append('UploadFiles', fileId);
            }
            for (const fields of customFormData || []) {
                for (const name of Object.keys(fields || {})) {
                    const value: Object = fields[name as string];
                    if (value instanceof Blob) {
                        body.append(name, value);
                    } else {
                        body.append(name, String(value));
                    }
                }
            }
            const removedFile: FileInfo = this.attachmentFileInfo({
                localId: fileId, name: rawFile ? rawFile.name : fileId, size: rawFile ? rawFile.size : 0,
                type: rawFile ? rawFile.type : '', status: 'ready', fileId: fileId
            }, rawFile || '');
            removedFile.status = removedFile.statusCode = 'File removed successfully';
            this.uploadHeaders(customHeaders).then((headers: { [key: string]: string }): Promise<Response> =>
                fetch(url, { method: 'POST', headers: headers, body: body }))
                .then((r: Response): void => {
                    const responseArgs: {
                        statusCode: number; headers: string; readyState: number; statusText: string;
                        withCredentials: boolean; response: Response;
                    } = this.attachmentResponse(r);
                    if (!r.ok) {
                        removedFile.status = removedFile.statusCode = 'Unable to remove file';
                        if (this.runtime) {
                            this.runtime.emit('transportError', { method: 'removeUpload', message: String(r.status) });
                        }
                        this.trigger('attachmentRemoved', {
                            fileId: fileId, operation: 'remove', statusText: 'Unable to remove file', file: removedFile,
                            e: r, event: r, response: responseArgs
                        });
                    } else {
                        this.trigger('attachmentRemoved', {
                            fileId: fileId, operation: 'remove', statusText: 'File removed successfully', file: removedFile,
                            e: r, event: r, response: responseArgs
                        });
                    }
                }, (e: Error): void => {
                    if (this.runtime) {
                        this.runtime.emit('transportError', { method: 'removeUpload', message: e && e.message ? e.message : String(e) });
                    }
                    removedFile.status = removedFile.statusCode = 'Unable to remove file';
                    this.trigger('attachmentRemoved', {
                        fileId: fileId, operation: 'remove', statusText: 'Unable to remove file',
                        file: removedFile, e: e, event: e, response: this.attachmentResponse(undefined)
                    });
                });
        };
    }

    /**
     * Drop overlay with the current attachment limits (rebuilt when `attachmentSettings` changes).
     *
     * @returns {void}
     */
    private renderDropOverlay(): void {
        const hidden: boolean = this.dropEl ? this.dropEl.hidden : true;
        if (this.dropEl && this.dropEl.parentNode) {
            this.dropEl.parentNode.removeChild(this.dropEl);
        }
        const att: { maxBytes: number; maxFiles: number } = this.attachmentOptions();
        this.dropEl = dropOverlay(this.ctx, att.maxFiles, formatSize(att.maxBytes, this.ctx, true));
        this.dropEl.hidden = hidden;
    }

    /**
     * Custom agents from `agentModeSettings`, dropping items with no id.
     *
     * @returns {CustomAgent[]} Agents.
     */
    private agentList(): CustomAgent[] {
        const list: CustomAgentItemModel[] = (this.agentModeSettings && this.agentModeSettings.customAgents) || [];
        return list.filter((a: CustomAgentItemModel): boolean => !!(a && a.id))
            .map((a: CustomAgentItemModel): CustomAgent => ({
                id: a.id, name: a.name, description: a.description, iconCss: a.iconCss, tools: a.tools, instructions: a.instructions
            }));
    }

    /**
     * Applies `selectedMode`: a custom agent name, or Ask, Plan, or Agent.
     *
     * @param {boolean} initial - True during creation, so the default does not raise `agentModeChange`.
     * @returns {void}
     */
    private applySelectedMode(initial: boolean): void {
        const settings: AgentModeSettingsModel = this.pendingMode || this.agentModeSettings || {};
        this.pendingMode = null;
        if (!settings.enable) {
            if (this.runtime.getState().interactionMode !== 'agent' || this.runtime.getState().selectedAgentId) {
                this.runtime.interaction.setMode('agent');
            }
            return;
        }
        const selected: string = String(settings.selectedMode || InteractionMode.Agent);
        const builtInMode: RuntimeInteractionMode = this.builtInMode(selected);
        if (builtInMode && !this.findCustomAgent(settings, selected)) {
            if (initial && builtInMode === 'agent' && !this.runtime.getState().selectedAgentId) {
                return;
            }
            this.runtime.interaction.setMode(builtInMode);
            return;
        }
        const agent: CustomAgentItemModel = this.findCustomAgent(settings, selected);
        if ((!agent || !this.runtime.interaction.setAgent(agent.id)) && !initial) {
            return;
        }
    }

    /**
     * Built-in mode from an enum value or name. A custom agent name is not a built-in mode.
     *
     * @param {string} value - Selected mode.
     * @returns {RuntimeInteractionMode} Mode, or null.
     */
    private builtInMode(value: string): RuntimeInteractionMode {
        const key: string = String(value || '').trim().toLowerCase();
        if (key === 'ask') {
            return 'ask';
        }
        if (key === 'plan') {
            return 'plan';
        }
        if (key === 'agent') {
            return 'agent';
        }
        return null;
    }

    /**
     * Custom agent matched by name, ignoring case. Ids are not used.
     *
     * @param {AgentModeSettingsModel} settings - Agent mode settings.
     * @param {string} value - Agent name.
     * @returns {CustomAgentItemModel} Agent, or null.
     */
    private findCustomAgent(settings: AgentModeSettingsModel, value: string): CustomAgentItemModel {
        const agents: CustomAgentItemModel[] = (settings && settings.customAgents) || [];
        const key: string = String(value || '').trim().toLowerCase();
        return agents.filter((a: CustomAgentItemModel): boolean => !!(a && a.name && a.name.trim().toLowerCase() === key))[0] || null;
    }

    private createRuntime(): void {
        const transport: Transport = this.resolveTransport();
        this.runtime = new Runtime({
            transport: transport, persistence: this.resolvePersistence(), config: this.hostConfig(),
            redactSensitiveData: this.redactSensitiveData, defaultAttachmentPrompt: this.t('composer.defaultAttachmentPrompt'),
            upload: this.uploader(), removeUpload: this.remover(),
            beforeRemoveAttachment: (
                attachment: Attachment, event: MouseEvent, rawFile?: File
            ): {
                cancel: boolean; customHeaders: AttachmentRequestHeader[];
                customFormData: { [key: string]: Object }[];
                postRawFile: boolean; rawFile?: File
            } => {
                const held: File | string = rawFile ||
                    this.runtime.heldFile(attachment.fileId || attachment.localId) || '';
                const args: AttachmentRemovingEventArgs = {
                    cancel: false, customFormData: [], event: event,
                    filesData: [this.attachmentFileInfo(attachment, held)],
                    postRawFile: !!rawFile, attachment: attachment, customHeaders: []
                };
                this.trigger('attachmentRemoving', args);
                const fileData: FileInfo = args.filesData[0];
                return {
                    cancel: args.cancel, customHeaders: args.customHeaders, customFormData: args.customFormData,
                    postRawFile: args.postRawFile, rawFile: fileData && fileData.rawFile instanceof File ? fileData.rawFile : rawFile
                };
            },
            actions: this.clientActions || {}, allowQueue: this.allowMessageQueue,
            confirm: (name: string, payload: { [key: string]: unknown }): boolean => this.confirmAction(name, payload),
            t: (key: string, args?: { [key: string]: string | number }): string => this.t(key, args),
            locale: this.locale || (typeof navigator !== 'undefined' ? navigator.language : 'en'),
            enablePermissionMode: this.enablePermissionMode,
            initialPrompt: this.prompt || '',
            checkConnection: this.connectivityCheck ? (): Promise<boolean> => this.connectivityCheck() : undefined,
            // Capability connectors are hidden only by a transport that says what it supports (built-in providers, `providers`).
            connectorVisible: transport.supportedCapabilities ? (c: Connector): boolean => this.connectorVisible(c) : undefined,
            // Files with no upload route stay readable by the host (`PromptRequestEventArgs.files`) only on the host path.
            holdFiles: !!this.hostTransport && transport === this.hostTransport,
            customConnectorAdd: (c: { name: string; url: string; headers: { [name: string]: string } },
                                 done: (r: CustomConnectorAddEventArgs) => void): void => {
                const args: CustomConnectorAddEventArgs = {
                    connectorName: c.name, url: c.url, headers: c.headers, status: 'connected', cancel: false
                };
                this.trigger('customConnectorAdd', args, done);
            }
        });
        if (this.selectedModel && !this.runtime.model.set(this.selectedModel)) {
            // Not in the model list: the property shows the model in use.
            this.setProperties({ selectedModel: this.runtime.getState().model || '' }, true);
        }
        this.applySelectedMode(true);
        this.unsubs.push(this.runtime.subscribe((): void => this.scheduleUpdate()));
        this.unsubs.push(this.runtime.on('*', (name: string, payload: { [key: string]: unknown }): void => this.onRuntimeEvent(name, payload)));
        // The input is created empty; write a prompt already set (including one applied before this view existed).
        const initial: string = this.prompt || segmentsText(this.runtime.getState().composer.segments, true);
        if (initial) {
            this.applyPrompt(initial, false);
        }
    }

    /**
     * Footer toolbar position. Anything other than inline stays on the bottom default.
     *
     * @returns {'Inline' | 'Bottom'} Position.
     */
    private toolbarPositionMode(): 'Inline' | 'Bottom' {
        const s: FooterToolbarSettingsModel = this.footerToolbarSettings;
        return String((s && s.toolbarPosition) || '').trim().toLowerCase() === 'inline' ? 'Inline' : 'Bottom';
    }

    /**
     * The layout, whatever the case of the `layout` value ('full', 'MODAL' …). Unknown values give 'Full'.
     *
     * @returns {string} 'Full', 'Embedded' or 'Modal'.
     */
    private layoutMode(): ViewOptions['layout'] {
        const text: string = String(this.layout || '').trim().toLowerCase();
        return text === 'modal' ? 'Modal' : text === 'embedded' ? 'Embedded' : 'Full';
    }

    /**
     * Custom disclaimer text with `{assistant}` replaced by the assistant name; '' uses the default string.
     *
     * @returns {string} Text.
     */
    private disclaimerText(): string {
        const runtimeState: RuntimeState = this.runtime.getState();
        const name: string = (runtimeState.config.assistant && runtimeState.config.assistant.name) || this.assistantName || '';
        return (this.disclaimerContent || '').split('{assistant}').join(name);
    }

    /**
     * Header tabs when the sidebar is absent and `views` has entries. The first Assist item
     * (the default type) is the original chat tab. Each Custom item is an extra tab.
     * Empty otherwise, so the history-on sidebar stays the only navigator.
     *
     * @returns {Object[]} View tabs with `id`, `label` and `icon`, or [] when none apply.
     */
    private headerViewItems(): { id: string; label: string; icon: string }[] {
        if (this.showConversationHistory || this.layoutMode() === 'Modal' || !(this.views || []).length) {
            return [];
        }
        const tabs: { id: string; label: string; icon: string }[] = [];
        let assistTaken: boolean = false;
        (this.views || []).forEach((viewItem: AssistViewModel, index: number): void => {
            const kind: string = String(viewItem.type || 'Assist').toLowerCase();
            if (kind === 'assist') {
                if (assistTaken) {
                    return;
                }
                assistTaken = true;
                tabs.unshift({
                    id: 'chat',
                    label: viewItem.name || this.t('views.assist'),
                    icon: viewItem.iconCss || 'e-assist-ai-chat'
                });
            } else if (kind === 'custom') {
                tabs.push({
                    id: 'custom-' + (index + 1),
                    label: viewItem.name || '',
                    icon: viewItem.iconCss || ''
                });
            }
        });
        if (!assistTaken) {
            tabs.unshift({ id: 'chat', label: this.t('views.assist'), icon: 'e-assist-ai-chat' });
        }
        return tabs;
    }

    /** Set only when the consumer assigns `toolbarSettings.items`, including `[]`. */
    private headerItemsSet: boolean;

    private view(): ViewOptions {
        const st: RuntimeState = this.runtime.getState();
        const userNode: Config['user'] = st.config.user || {};
        return {
            layout: this.layoutMode(),
            assistantName: (st.config.assistant && st.config.assistant.name) || this.assistantName,
            assistantIcon: this.assistantIcon || '',
            userName: userNode.name || '', userInitials: userNode.initials || '', userSubtitle: userNode.organization || '',
            userIcon: userNode.avatarUrl || '',
            promptIconCss: (this.promptIconCss || '').trim(),
            showAvatars: this.showResponseAvatar, showReasoning: this.showReasoning, showToolCalls: this.showToolCalls,
            showInlineCitations: this.showCitations, showSuggestions: this.showFollowUpSuggestions,
            suggestionsHeader: (this.promptSuggestionsHeader || '').trim(),
            suggestionItemTemplate: !!this.promptSuggestionItemTemplate,
            suggestionTemplateStamp: typeof this.promptSuggestionItemTemplate === 'function' ?
                'fn' : String(this.promptSuggestionItemTemplate || ''),
            showResponseDetails: this.showResponseMetrics,
            showContextUsage: !this.contextWindowSettings || this.contextWindowSettings.enable !== false,
            showFeedback: this.enableFeedback, showDisclaimer: this.showDisclaimer, showSidebar: this.showConversationHistory,
            showHeader: this.showHeader, showExportMenu: this.allowConversationExport, showTemporaryChat: this.allowTemporaryChat,
            autoHideActionBar: this.autoHideMessageToolbar, redactSensitiveData: this.redactSensitiveData,
            confirmExternalLinks: this.confirmExternalLinks, enableAttachments: this.enableAttachments,
            enableScrollToBottom: this.enableScrollToBottom,
            allowCustomConnectors: this.allowCustomConnectors,
            enableDictation: !!(this.speechToTextSettings && this.speechToTextSettings.enable),
            speechToText: this.speechToTextOptions(),
            placeholder: this.promptPlaceholder, toolbarPosition: this.toolbarPositionMode(),
            showClearButton: !!this.showClearButton, footerTemplate: !!this.footerTemplate,
            footerSelector: typeof this.footerTemplate === 'string' && this.footerTemplate.charAt(0) === '#' ? this.footerTemplate : '',
            disclaimer: this.disclaimerText(), compact: this.layoutMode() === 'Modal', trustedDomains: st.config.trustedDomains || [],
            dictationLang: this.speechToTextSettings && this.speechToTextSettings.lang || 'en-US',
            allowQueue: this.allowMessageQueue, allowArgumentEditing: this.allowToolArgumentEditing,
            allowBranching: this.allowConversationBranching,
            enableVoiceMode: !!(this.voiceSettings && this.voiceSettings.enable),
            showPlanProgress: this.showPlanProgress, showCheckpoints: this.showCheckpoints,
            enablePermissionMode: this.enablePermissionMode,
            toolbarSettings: this.toolbarSettings ? {
                items: this.headerItemsSet ? this.toolbarSettings.items : undefined,
                itemClicked: this.toolbarSettings.itemClicked
            } : undefined,
            headerViews: this.headerViewItems(),
            enableAgentMode: !!(this.agentModeSettings && this.agentModeSettings.enable),
            customAgents: this.agentList(),
            voice: this.voiceOptions(),
            contextWindow: this.contextWindowSettings ? {
                warningThreshold: this.contextWindowSettings.warningThreshold,
                nearFullThreshold: this.contextWindowSettings.nearFullThreshold,
                defaultContextWindow: this.contextWindowSettings.defaultContextWindow
            } : CONTEXT_DEFAULTS
        };
    }

    /**
     * Speech-to-text settings the composer applies to the microphone.
     *
     * @returns {Object} Settings, or undefined when speech-to-text is unset.
     */
    private speechToTextOptions(): ViewOptions['speechToText'] {
        const settings: SpeechToTextSettingsModel = this.speechToTextSettings;
        if (!settings) {
            return undefined;
        }
        const buttonSettings: SpeechToTextSettingsModel['buttonSettings'] = settings.buttonSettings || {};
        const tooltipSettings: SpeechToTextSettingsModel['tooltipSettings'] = settings.tooltipSettings || {};
        return {
            allowInterimResults: settings.allowInterimResults !== false,
            disabled: !!settings.disabled,
            showTooltip: settings.showTooltip !== false,
            cssClass: settings.cssClass || '',
            buttonSettings: {
                content: buttonSettings.content, stopContent: buttonSettings.stopContent,
                iconCss: buttonSettings.iconCss, stopIconCss: buttonSettings.stopIconCss,
                iconPosition: buttonSettings.iconPosition,
                isPrimary: buttonSettings.isPrimary
            },
            tooltipSettings: {
                content: tooltipSettings.content, stopContent: tooltipSettings.stopContent, position: tooltipSettings.position
            }
        };
    }

    private voiceOptions(): ViewOptions['voice'] {
        const v: VoiceSettingsModel = this.voiceSettings || {};
        return {
            lang: speechLang(v.language || (this.speechToTextSettings && this.speechToTextSettings.lang)),
            rate: isNOU(v.speechRate) ? 1 : v.speechRate,
            pitch: isNOU(v.speechPitch) ? 1 : v.speechPitch, voiceName: v.voiceName || '', silenceTimeout: v.silenceTimeout || 1200,
            bargeIn: !!v.allowBargeIn, adapter: v.adapter || undefined
        };
    }

    /**
     * Raises the cancellable event of a user action with effects outside the conversation.
     *
     * @param {string} name - `uiAction` or `checkpointRestore`.
     * @param {Object} payload - Event data.
     * @returns {boolean} False when a handler cancelled it.
     */
    private confirmAction(name: string, payload: { [key: string]: unknown }): boolean {
        const args: { cancel?: boolean } = Object.assign({ cancel: false }, payload);
        this.trigger(name, args);
        return !args.cancel;
    }

    private createContext(): Context {
        return {
            runtime: this.runtime,
            owner: this,
            t: (k: string, a?: { [key: string]: string | number }): string => this.t(k, a),
            locale: this.locale || (typeof navigator !== 'undefined' ? navigator.language : 'en'),
            root: this.element, portal: this.portal, hydrator: this.hydrator,
            view: (): ViewOptions => this.view(),
            scrollToBottomEnabled: (): boolean => this.enableScrollToBottom !== false,
            attachmentClick: (attachment: Attachment, event: Event): void => {
                const settings: AttachmentSettings = this.attachmentSettings as AttachmentSettings;
                const clickArgs: AttachmentClickEventArgs = {
                    event: event,
                    file: this.attachmentFileInfo(attachment, this.runtime.heldFile(attachment.fileId || attachment.localId) || '')
                };
                this.trigger('attachmentClick', clickArgs);
                if (settings && settings.attachmentClick) {
                    settings.attachmentClick.call(this, clickArgs);
                }
            },
            attachmentTemplate: (data: Object, target: HTMLElement): boolean => {
                const settings: AttachmentSettings = this.attachmentSettings as AttachmentSettings;
                const tpl: string | Function = settings && settings.attachmentTemplate;
                return !!tpl && this.applyTemplate(tpl, data, target, 'attachmentTemplate');
            },
            promptChanged: (value: string, previousValue: string, event?: Event, element?: HTMLElement): void => {
                this.trigger('promptChanged', { value: value, previousValue: previousValue, event: event, element: element });
            },
            rtl: (): boolean => !!this.enableRtl,
            mentionSelect: (itemData: Object, event?: Event): boolean => {
                const mentionArgs: MentionSelectEventArgs = {
                    cancel: false,
                    event: event as MouseEvent | KeyboardEvent | TouchEvent,
                    isInteracted: !!event,
                    itemData: itemData as FieldSettingsModel
                };
                this.trigger('mentionSelect', mentionArgs);
                return !!mentionArgs.cancel;
            },
            toast: (m: string, kind?: 'ok' | 'err' | '', action?: ToastAction): void => this.toaster.show(m, kind || '', action),
            announce: (text: string, alert?: boolean): void => this.announcer.say(text, alert),
            copy: (text: string, toastText?: string): Promise<boolean> => copyText(text).then((ok: boolean): boolean => {
                if (!ok) {
                    this.toaster.show(this.t('toast.clipboardBlocked'), 'err');
                } else if (toastText) {
                    this.toaster.show(toastText, 'ok');
                }
                return ok;
            }),
            openLink: (url: string): void => this.dialogs.openLink(url),
            openSources: (m: MessageNode, hl?: number): void => this.drawers.openSources(m, hl),
            openCanvas: (r: CanvasRequest): void => this.drawers.openCanvas(r),
            openImage: (src: string, alt: string): void => this.dialogs.openImage(src, alt),
            openFilePreview: (file: FilePart): void => this.drawers.openFilePreview(file),
            closeFilePreview: (): void => { this.drawers.closeAll(); },
            openSearch: (): void => this.dialogs.openSearch(),
            openShortcuts: (): void => this.dialogs.openShortcuts(),
            confirmDeleteAll: (): void => this.dialogs.confirmDeleteAll((): void => this.runtime.threads.deleteAll()),
            setView: (v: string): void => this.setView(v),
            canShowView: (v: string): boolean => this.canShowView(v),
            speak: (m: MessageNode): void => this.speak(m),
            showCitation: (b: HTMLElement, s: Source): void => this.popovers.showCitation(b, s),
            hideCitation: (): void => this.popovers.hideCitation(),
            showStat: (a: HTMLElement, kind: 'usage' | 'context', id?: string, pin?: boolean): void => this.popovers.showStat(a, kind, id, !!pin),
            hideStat: (): void => this.popovers.hideStat(),
            customItems: (role: 'user' | 'assistant'): CustomItem[] => {
                const state: PromptToolbarSettingsModel | ResponseToolbarSettingsModel = role === 'user' ? this.promptToolbarSettings :
                    this.responseToolbarSettings;
                return ((state && state.items) || []).map((it: AssistToolbarItemModel, i: number): CustomItem =>
                    ({ id: it.id || 'e-assist-item-' + i, iconCss: it.iconCss, tooltip: it.tooltip, cssClass: it.cssClass, visible: it.visible }));
            },
            toolbarWidth: (role: 'user' | 'assistant'): string | number => {
                const state2: PromptToolbarSettingsModel | ResponseToolbarSettingsModel = role === 'user' ? this.promptToolbarSettings :
                    this.responseToolbarSettings;
                return state2 && state2.width != null ? state2.width : '100%';
            },
            toolbarItems: (role: 'user' | 'assistant'): AssistToolbarItemModel[] => {
                const state3: PromptToolbarSettingsModel | ResponseToolbarSettingsModel = role === 'user' ? this.promptToolbarSettings :
                    this.responseToolbarSettings;
                if (!state3 || !state3.items || !state3.items.length) {
                    // The built-in items 35.2.12 uses when none are configured (plain objects, safe to serialise).
                    return role === 'user' ? [{ iconCss: 'e-icons e-assist-edit', tooltip: 'Edit' }, { iconCss: 'e-icons e-assist-copy', tooltip: 'Copy' }] :
                        [{ iconCss: 'e-icons e-assist-copy', tooltip: 'Copy', cssClass: 'check' }, { iconCss: 'e-icons e-assist-like', tooltip: 'Like' },
                            { iconCss: 'e-icons e-assist-dislike', tooltip: 'Dislike' }];
                }
                // Plain copies: the collection items reference the component, so templates cannot serialise them.
                return state3.items.map((it: AssistToolbarItemModel): AssistToolbarItemModel =>
                    ({ id: it.id, iconCss: it.iconCss, tooltip: it.tooltip, cssClass: it.cssClass, visible: it.visible }));
            },
            footerItems: (): ToolbarItemModel[] => (this.footerToolbarSettings && this.footerToolbarSettings.items) || [],
            footerItemClick: (args: ToolbarItemClickedEventArgs): void => {
                const s: FooterToolbarSettingsModel = this.footerToolbarSettings;
                if (s && s.itemClick) {
                    (s.itemClick as Function).call(this, args);
                }
            },
            customItemClick: (role: 'user' | 'assistant', id: string, m: MessageNode, e: Event): boolean => {
                const s: PromptToolbarSettingsModel | ResponseToolbarSettingsModel = role === 'user' ? this.promptToolbarSettings :
                    this.responseToolbarSettings;
                const item: AssistToolbarItemModel = ((s && s.items) || []).filter((x: AssistToolbarItemModel, i: number): boolean =>
                    (x.id || 'e-assist-item-' + i) === id)[0];
                const builtIn: { [action: string]: string } = { copy: 'e-assist-copy', edit: 'e-assist-edit', reload: 'e-assist-regenerate',
                    speak: 'e-assist-audio', 'feedback-positive': 'e-assist-like', 'feedback-negative': 'e-assist-dislike' };
                // A built-in button with no configured item raises itemClicked with an item describing the button.
                const raised: ToolbarItemModel = item ? item as ToolbarItemModel :
                    builtIn[id as string] ? { id: id, iconCss: 'e-icons ' + builtIn[id as string] } as ToolbarItemModel : undefined;
                const path: MessageNode[] = this.runtime.path();
                let dataIndex: number = -1;
                for (let index: number = 0; index < path.length; index++) {
                    if (path[index as number].role === 'user') {
                        dataIndex++;
                    }
                    if (path[index as number].id === m.id) {
                        break;
                    }
                }
                const args: ToolbarItemClickedEventArgs = {
                    item: raised, messageId: m.id, role: role, event: e, cancel: false, dataIndex: dataIndex
                };
                if (s && s.itemClicked) {
                    (s.itemClicked as Function).call(this, args);
                }
                return !args.cancel;
            },
            renderTemplate: (name: string, data: Object, target: HTMLElement): boolean => this.renderTemplate(name, data, target),
            toolTemplate: (part: ToolPart, m: MessageNode, target: HTMLElement): boolean => {
                const tpl: string | Function = this.toolResultTemplates && this.toolResultTemplates[part.server + '.' + part.tool];
                return !!tpl && this.applyTemplate(tpl, { part: part, message: m, result: part.result }, target, 'toolTemplates');
            },
            uiTemplate: (part: UiPart, m: MessageNode, target: HTMLElement): boolean => {
                const tpl: string | Function = this.uiTemplates && part.spec && this.uiTemplates[part.spec.type];
                return !!tpl && this.applyTemplate(tpl, { part: part, message: m, spec: part.spec, data: part.spec.data }, target, 'uiTemplates');
            },
            agent: (id: string): Info =>
                (this.runtime.getState().config.agents || []).filter((a: Info): boolean => a.id === id)[0] || { id: id, name: id },
            fork: (messageId: string): void => {
                this.forkConversation(messageId);
            },
            now: (): number => Date.now(),
            beginFork: (messageId: string): boolean => this.runtime.threads.beginFork(messageId),
            cancelFork: (): void => this.runtime.threads.cancelFork(),
            openBranches: (): void => this.dialogs.openBranches(),
            startVoice: (): void => this.startVoiceMode(),
            trigger: (name: string, args: Object): void => this.runtime.emit(name, args as { [key: string]: unknown }),
            panelHost: (): HTMLElement => this.modalPanel || this.element,
            decorate: (el: HTMLElement): void => this.decorate(el)
        };
    }

    /**
     * Registers a custom tool UI for rendering AI-generated tool responses.
     * Use this method to define how specific tool blocks should be rendered in the AIAssistView.
     *
     * @param {ToolUIConfig} tool - Configuration object containing toolName, template, and optional handler callback
     * @returns {void}
     *
     */
    public registerToolUI(tool: ToolUIConfig): void {
        if (tool.toolName) {
            const name: string = tool.toolName.toLowerCase();
            this.registeredTools.set(name, { toolName: name, template: tool.template, handler: tool.handler });
        }
    }

    private applyTemplate(tpl: string | Function, data: Object, target: HTMLElement, propName: string): boolean {
        try {
            // As in the hotfix branch: drop the React templates of this name before the footer is rendered again.
            if (this.isReact) { this.clearTemplate([propName]); }
            // A function may return elements or an HTML string. compile() parses the string into nodes.
            const callback: (data: Object, component?: Object, propName?: string) => NodeList = compile(tpl as string);
            const nodes: NodeList = callback(data, this, propName);
            const list: Node[] = nodes instanceof Node ? [nodes] : (nodes ? Array.prototype.slice.call(nodes) : []);
            if (!list.length) {
                return false;
            }
            for (const count of list) {
                if (count) {
                    target.appendChild(count);
                }
            }
            this.renderReactTemplates();
            return true;
        } catch (e) {
            return false;
        }
    }

    private renderTemplate(name: string, data: Object, target: HTMLElement): boolean {
        const tpl: string | Function = (this as unknown as { [k: string]: string | Function })[name as string];
        if (typeof tpl === 'string' && tpl.charAt(0) === '#') {
            const html: string = this.footerSelectorHtml(tpl);
            return !!html && this.applyTemplate(html, data, target, name);
        }
        // As in the hotfix: a plain string template is inserted as HTML on JS, TS and Angular, and compiled only on React and Vue.
        if (typeof tpl === 'string' && !this.isReact && !this.isVue) {
            if (tpl) { target.innerHTML = tpl; }
            return !!tpl;
        }
        return !!tpl && this.applyTemplate(tpl, data, target, name);
    }

    /**
     * Template source of a `#id` selector: a script's text, or the element itself. Empty when it is not mounted.
     *
     * @param {string} selector - The `#id` selector of the footer template.
     * @returns {string} The template source, or an empty string.
     */
    private footerSelectorHtml(selector: string): string {
        const el: HTMLElement = document.getElementById(selector.substring(1));
        if (!el) {
            return '';
        }
        return el.tagName === 'SCRIPT' ? el.innerHTML : el.outerHTML;
    }

    private renderLayout(): void {
        const layout: string = this.layoutMode();
        this.threadView = new ThreadView(this.ctx, this.menu);
        this.panes = {};
        this.panes[this.runtime.getState().activeThreadId] = this.threadView;
        this.singlePaneThreadId = this.runtime.getState().activeThreadId;
        // One conversation keeps the plain chat DOM. The split grid appears only when a second pane opens.
        this.paneGrid = null;
        if (layout === 'Modal') {
            this.renderModal();
            return;
        }
        const nav: ShellNavItem[] = [];
        // Shown by the shell once there are connectors or skills (the provider's list loads asynchronously).
        nav.push({ id: 'connectors', label: this.t('app.skillsAndConnectors'), icon: 'connector' });
        (this.views || []).forEach((v: AssistViewModel, i: number): void => {
            nav.push({ id: 'custom-' + (i + 1), label: v.name || this.t('views.untitled', { index: i + 1 }), icon: v.iconCss || 'grid' });
        });
        this.shell = new ShellView(this.ctx, this.menu, nav, (): void => this.newChat(), this);
        this.chatSection = h('div', 'e-assist-view-chat', { 'data-view': 'chat' }, [this.threadView.element]);
        this.bindSplitDrop(this.chatSection);
        this.shell.content.appendChild(this.chatSection);
        this.element.appendChild(this.shell.element);
        this.shell.mount();
        if (this.activeView) {
            this.setView(this.viewForActiveIndex(this.activeView));
        }
    }

    private renderModal(): void {
        const t: (k: string) => string = (k: string): string => this.t(k);
        this.launcher = h('button', 'e-assist-modal-launcher', { type: 'button', 'aria-label': t('modal.open'), 'aria-expanded': 'false' }, [icon('chat', 'lg')]);
        const close: HTMLElement = iconButton('close', t('modal.close'), { 'data-assist-action': 'close-modal' }, 'e-assist-icon-sm');
        // The popup has no conversation header, so its export menu sits next to the close button.
        const exportBtn: HTMLElement = this.allowConversationExport ?
            iconButton('export', t('app.export'), { 'data-assist-action': 'export', 'aria-haspopup': 'menu', 'aria-expanded': 'false' },
                       'e-assist-icon-sm') : null;
        // Same toggle as the Full header: a conversation that is not saved.
        this.modalTempBtn = this.allowTemporaryChat ? iconButton('temporary-chat', t('app.temporaryChat'),
                                                                 { 'data-assist-action': 'temporary', 'aria-pressed': 'false' }, 'e-assist-icon-sm') : null;
        this.modalPanel = h('div', 'e-assist-modal-panel', {
            role: 'dialog', 'aria-modal': 'true', 'aria-label': this.view().assistantName, hidden: true
        }, [
            h('div', 'e-assist-modal-header', null, [assistantMark(this.assistantIcon, 'e-assist-mark'), h('span', 'e-assist-grow', null, [this.view().assistantName]),
                this.modalTempBtn, exportBtn, close]),
            this.threadView.element
        ]);
        this.element.appendChild(h('div', 'e-assist-modal', { 'data-state': 'closed' }, [this.launcher, this.modalPanel]));
        this.modalScope = new FocusScope(this.modalPanel);
        this.launcher.addEventListener('click', (): void => this.openModal());
        close.addEventListener('click', (): void => this.closeModal());
        if (exportBtn) {
            exportBtn.addEventListener('click', (): void => openExportMenu(this.ctx, this.menu, exportBtn));
        }
        if (this.modalTempBtn) {
            this.modalTempBtn.addEventListener('click', (): void => {
                this.drawers.closeAll();
                this.runtime.threads.setTemporary(!this.runtime.getState().temporary);
            });
        }
    }

    /**
     * Opens the assistant modal (layout 'Modal').
     *
     * @returns {void}
     */
    public openModal(): void {
        if (!this.modalPanel) {
            return;
        }
        this.modalPanel.hidden = false;
        this.launcher.hidden = true;
        this.launcher.setAttribute('aria-expanded', 'true');
        (this.modalPanel.parentElement as HTMLElement).setAttribute('data-state', 'open');
        // Tab and Shift+Tab stay in the panel until it closes (focus then returns to the launcher).
        this.modalScope.activate(this.launcher);
        this.threadView.refresh();
        this.threadView.composer.focus();
        this.runtime.emit('modalOpened', {});
    }

    /**
     * Closes the assistant modal.
     *
     * @returns {void}
     */
    public closeModal(): void {
        if (!this.modalPanel || this.modalPanel.hidden) {
            return;
        }
        this.modalPanel.hidden = true;
        this.launcher.hidden = false;
        this.launcher.setAttribute('aria-expanded', 'false');
        (this.modalPanel.parentElement as HTMLElement).setAttribute('data-state', 'closed');
        this.modalScope.release(false);
        this.launcher.focus();
        this.runtime.emit('modalClosed', {});
    }

    /**
     * True when `setView` can show the view: every view with the conversation panel; in the Modal layout the chat and the
     * Skills & connectors view (a sub-page of the popup).
     *
     * @param {string} v - View.
     * @returns {boolean} Can show.
     */
    private canShowView(v: string): boolean {
        return !!this.shell || (!!this.modalPanel && (v === 'chat' || v === 'connectors'));
    }

    /**
     * Modal layout: shows the Skills & connectors view in place of the conversation inside the popup, with Back to chat.
     *
     * @param {string} v - `chat` or `connectors`.
     * @returns {void}
     */
    private setModalView(v: string): void {
        if (v === 'connectors' && !this.connectorsView) {
            this.connectorsView = new ConnectorsView(this.ctx, (s: Skill): void => {
                this.setModalView('chat');
                this.runtime.threads.create();
                this.runtime.composer.setSegments([{ type: 'mention', kind: 'skill', id: s.id, label: s.name }, { type: 'text', text: ' ' + (s.sample || '') }]);
                this.runtime.emit('composerSet', {});
                this.threadView.composer.focus();
            }, (): void => {
                this.setModalView('chat');
                this.threadView.composer.focus();
            });
            this.connectorsView.element.classList.add('e-assist-modal-view');
            this.modalPanel.appendChild(this.connectorsView.element);
        }
        const previous: string = this.viewName || 'chat';
        this.viewName = v;
        this.threadView.element.hidden = v === 'connectors';
        if (this.connectorsView) {
            this.connectorsView.element.hidden = v !== 'connectors';
        }
        if (v === 'connectors') {
            this.connectorsView.render();
            this.connectorsView.focusHeading();
        }
        if (v !== previous) {
            this.runtime.emit('viewChanged', { view: v, previousView: previous });
        }
    }

    private setView(v: string): void {
        if (!this.shell) {
            if (this.canShowView(v)) {
                this.setModalView(v);
            }
            return;
        }
        // A view number without a view (out of range or not a whole number) or an unknown name shows the conversation.
        if (v !== 'connectors' && !this.viewIndex(v)) {
            v = 'chat';
        }
        const previous: string = this.viewName;
        this.viewName = v;
        this.shell.activeView = v;
        this.chatSection.hidden = v !== 'chat';
        if (v === 'connectors') {
            if (!this.connectorsView) {
                this.connectorsView = new ConnectorsView(this.ctx, (s: Skill): void => {
                    this.newChat();
                    this.runtime.composer.setSegments([{ type: 'mention', kind: 'skill', id: s.id, label: s.name }, { type: 'text', text: ' ' + (s.sample || '') }]);
                    this.runtime.emit('composerSet', {});
                    this.threadView.composer.focus();
                });
                this.shell.content.appendChild(this.connectorsView.element);
            }
            this.connectorsView.render();
        }
        if (this.connectorsView) {
            this.connectorsView.element.hidden = v !== 'connectors';
        }
        const custom: number = this.viewIndex(v);
        for (const key of Object.keys(this.customViews)) {
            this.customViews[+key].hidden = +key !== custom;
        }
        if (custom && !this.customViews[custom as number]) {
            const def: AssistViewModel = (this.views || [])[custom - 1];
            if (def) {
                const element: HTMLElement = h('section', 'e-assist-view', { 'data-view': 'custom',
                    'aria-label': def.name || this.t('views.untitled', { index: custom }) });
                this.applyTemplate(def.viewTemplate, { view: def }, element, 'views');
                this.customViews[custom as number] = element;
                this.shell.content.appendChild(element);
            }
        }
        this.setProperties({ activeView: this.activeIndexFor(v) }, true);
        this.shell.update(this.runtime.getState());
        if (v !== previous) {
            // Raised as `viewChange` and `assistEvent`; nothing is raised when the view stays the same.
            this.runtime.emit('viewChanged', { view: v, previousView: previous });
        }
    }

    /**
     * `activeView` number of a view name: n for `custom-n` when that view exists, else 0.
     *
     * @param {string} v - View name (`chat`, `connectors` or `custom-n`).
     * @returns {number} View number.
     */
    /**
     * The view name for an `activeView` number. With header tabs, the number counts the tabs
     * (0 = chat). Without them, the number is the `views` index, as before.
     *
     * @param {number} index - Value of `activeView`.
     * @returns {string} View name, such as `chat` or `custom-1`.
     */
    private viewForActiveIndex(index: number): string {
        const tabs: { id: string }[] = this.headerViewItems();
        if (tabs.length) {
            return index >= 0 && index < tabs.length ? tabs[index as number].id : 'chat';
        }
        return index ? 'custom-' + index : 'chat';
    }

    /**
     * The `activeView` number for a view name. Inverse of `viewForActiveIndex`.
     *
     * @param {string} v - View name.
     * @returns {number} Tab index with header tabs, otherwise the `views` index.
     */
    private activeIndexFor(v: string): number {
        const tabs: { id: string }[] = this.headerViewItems();
        if (tabs.length) {
            const tabIndex: number = tabs.findIndex((tab: { id: string }): boolean => tab.id === v);
            return tabIndex < 0 ? 0 : tabIndex;
        }
        return this.viewIndex(v);
    }

    private viewIndex(v: string): number {
        const index2: number = v && v.indexOf('custom-') === 0 ? Number(v.slice(7)) : 0;
        return index2 >= 1 && index2 <= (this.views || []).length && Math.floor(index2) === index2 ? index2 : 0;
    }

    private newChat(): void {
        if (this.drawers) {
            this.drawers.closeAll();
        }
        this.setView('chat');
        this.runtime.threads.create();
        if (!isTouch()) {
            this.threadView.composer.focus();
        }
    }

    // ----------------------------------------------------------------- seeding

    /**
     * Seeds conversations from `conversationHistory` and `prompts`.
     *
     * @param {string} changed - Property that changed (none on the first seeding).
     * @returns {void}
     */
    private seed(changed?: string): void {
        const threads: ThreadState[] = [];
        const toThread: (id: string, title: string, prompts: ConversationPromptData[], time: number) => ThreadState =
            (id: string, title: string, prompts: ConversationPromptData[], time: number): ThreadState => {
                // An untitled conversation (or one saved with the "New chat" placeholder) shows the localized placeholder.
                const untitled: boolean = !title || title === 'New chat' || title === this.t('app.newChat');
                const threadState: ThreadState = createThread(id || uid(), untitled ? '' : title);
                let parent: string = null;
                let stamp: number = time || Date.now();
                for (const part of prompts || []) {
                    if (!(part.prompt || '').trim() && parent && threadState.messages[parent as string].role === 'assistant') {
                        // An entry without a prompt after an answer is an extra answer to it (as conversationSave writes it).
                        const extra: MessageNode = seededResponse(part, parent, stamp);
                        addMessage(threadState, extra);
                        parent = extra.id;
                        stamp += 2;
                        continue;
                    }
                    const messageNode: MessageNode = {
                        id: uid(), role: 'user', parentId: parent, childIds: [], createdAt: stamp,
                        segments: this.runtime.parseMentions(part.prompt || '')
                    };
                    const files: Attachment[] = (Array.isArray(part.attachedFiles) ? part.attachedFiles : [])
                        .filter((f: FileInfo): boolean => !!f && !!f.name)
                        .map((f: FileInfo): Attachment => ({
                            localId: f.id ? String(f.id) : uid(), name: String(f.name), size: Number(f.size) || 0,
                            type: f.type || '', status: 'ready'
                        }));
                    if (files.length) {
                        messageNode.attachedFiles = files;
                    }
                    addMessage(threadState, messageNode);
                    // Earlier versions carry only their own details; a version given as text keeps the prompt's sources so its
                    // citations still resolve, but not the rating or the suggestions of the open response.
                    const versions: RegeneratedResponse[] = (part.regeneratedResponses || [])
                        .map((v: string | RegeneratedResponse): RegeneratedResponse =>
                            typeof v === 'string' ? { response: v, sources: part.sources } : v || { response: '' });
                    versions.push(part);
                    let last: MessageNode = null;
                    for (const value of versions) {
                        last = seededResponse(value, messageNode.id, stamp + 1);
                        addMessage(threadState, last);
                    }
                    parent = last ? last.id : messageNode.id;
                    stamp += 2;
                }
                if (untitled) {
                    // Same rule as the title of a new conversation: at most 40 characters, cut at a word, with an ellipsis when cut.
                    threadState.title = prompts && prompts[0] && prompts[0].prompt ? titleFromText(prompts[0].prompt) : '';
                }
                threadState.updatedAt = time || Date.now();
                return threadState;
            };
        const historyIds: string[] = [];
        const history: ConversationModel[] = this.conversationHistory || [];
        for (let hi: number = 0; hi < history.length; hi++) {
            const c: ConversationModel = history[hi as number];
            const time: number = c.time
                ? (isNaN(+c.time) ? Date.parse(c.time) : +c.time)
                : Date.now();
            const data: ConversationPromptData[] = (c.prompts || []).map(
                (p: PromptModel): ConversationPromptData => promptData(p));
            const t: ThreadState = toThread(c.id, c.title, data, time);
            t.pinned = !!c.isPinned;
            t.archived = !!c.isArchived;
            t.seedHash = hash(JSON.stringify({ id: c.id || '', title: c.title || '', time: c.time || '', isPinned: !!c.isPinned, isArchived: !!c.isArchived,
                prompts: data }));
            historyIds.push(t.id);
            threads.push(t);
        }
        if (this.prompts && this.prompts.length) {
            // Without `activeConversationId` the prompts go to one stable conversation, so seeding again (a new `prompts` value
            // or a page reload) replaces it instead of adding another one.
            // The first seeding uses `activeConversationId` when the host set it; later values of `prompts` go to the same
            // conversation (`activeConversationId` follows the open conversation
            // afterwards).
            const id: string = this.seededPromptsId || (!changed && this.activeConversationId) || 'prompts-' + (this.element.id || 'assist');
            this.seededPromptsId = id;
            const data: ConversationPromptData[] = this.prompts.map(
                (p: PromptModel): ConversationPromptData => promptData(p));
            const threadState: ThreadState = toThread(id, null, data, Date.now());
            threadState.seedHash = hash(JSON.stringify({ id: id, prompts: data }));
            threads.push(threadState);
        }
        // Conversations seeded from an earlier `conversationHistory` value that the new value no longer has are removed.
        const drop: string[] = this.seededHistoryIds.filter((id: string): boolean => historyIds.indexOf(id) < 0);
        this.seededHistoryIds = historyIds;
        if (threads.length || drop.length) {
            // The first seeding opens `activeConversationId` (else the prompts); new `prompts` open their conversation; a new
            // `conversationHistory` keeps the open conversation.
            const active: string = changed === 'conversationHistory' ? null : changed === 'prompts' ? this.seededPromptsId :
                this.activeConversationId || (this.prompts && this.prompts.length ? this.seededPromptsId : null);
            // Seeding stores the conversations; the host already has this data, so no `conversationSave` is raised for it.
            for (const t of threads) {
                this.lastSaved[t.id] = JSON.stringify(this.conversationData(t));
            }
            this.runtime.seed(threads, active, drop);
            // The bound value names the conversation that is open after seeding (no event: seeding is not a user choice).
            this.setProperties({ activeConversationId: this.runtime.getState().activeThreadId }, true);
        }
    }

    // ------------------------------------------------------------- host runs

    private onHostRun(req: RunRequest, sink: RunSink): void {
        this.hostSink = sink;
        const run: HostRun = { sink: sink, agentSinks: {}, sources: {} };
        this.hostRun = run;
        if (this.steerRequest) {
            // Messages sent during the response go to `steerRequest` instead of the queue.
            sink.onSteer((text: string): void => {
                this.trigger('steerRequest', { text: text, messageId: req.assistantMessageId } as SteerRequestEventArgs);
            });
        }
        // The prompt being answered: the new one (send, edit) or the one answered again (regenerate, retry, continue).
        const threadState: ThreadState = this.runtime.getState().threads[req.threadId];
        const answer: MessageNode = threadState ? threadState.messages[req.assistantMessageId] : null;
        const user: MessageNode = threadState && answer && answer.parentId ? threadState.messages[answer.parentId] : null;
        const segs: Segment[] = req.userMessage ? req.userMessage.segments : (user && user.segments) || [];
        const files: string[] = req.userMessage ? req.userMessage.attachedFiles : ((user && user.attachedFiles) || [])
            .filter((a: { fileId?: string }): boolean => !!a.fileId).map((a: { fileId?: string }): string => a.fileId);
        const args: PromptRequestEventArgs = {
            prompt: segmentsText(segs, true), segments: segs,
            mentions: segs.filter((s: Segment): boolean => s.type === 'mention').map((s: Segment): string => s.id),
            tools: req.userMessage ? req.userMessage.tools : (req.tools || []), attachedFiles: files,
            quote: req.userMessage ? req.userMessage.quote : (user && user.quote) || null, messages: req.history || [], model: req.model,
            mode: req.mode, conversationId: req.threadId, messageId: req.assistantMessageId, cancel: false,
            interactionMode: req.interactionMode, selectedAgentId: req.selectedAgentId || null,
            activeSkills: req.activeSkills || [],
            enabledConnectors: (req.connectors || []).filter((c: Connector): boolean => c.enabled !== false)
                .map((c: Connector): string => c.id),
            settings: req.settings ? Object.assign({}, req.settings) : {},
            files: this.promptFiles(files, user), responseWriter: this.responseWriter(run),
            responseToolbarItems: this.responseToolbarSettings.items, promptSuggestions: this.promptSuggestions
        };
        if (req.mode === 'continue') {
            args.partialResponse = req.partialResponse || '';
        }
        this.trigger('promptRequest', args, (a: PromptRequestEventArgs): void => {
            if (a.cancel && !sink.cancelled && this.runtime && this.runtime.isRunning(req.threadId) &&
                this.runtime.getState().run.messageId === req.assistantMessageId) {
                // No answer: the response ends as stopped, like Stop (stopRespondingClick, reason `host`).
                this.runtime.thread.cancelRun('host');
            }
            // A synchronous handler stores its reveal and returns; start it only after the handler, so a cancel in the
            // same call is seen first. An awaited handler calls addPromptResponse later, and that call starts its own reveal.
            if (this.pendingHostReveal) {
                this.hostStreamTimer = window.requestAnimationFrame((): void => this.startPendingHostReveal());
            }
        });
    }

    /**
     * Starts the stored word-by-word reveal on the next frame, unless one is already waiting.
     *
     * @returns {void}
     */
    private scheduleHostReveal(): void {
        if (!this.pendingHostReveal || this.hostStreamTimer) {
            return;
        }
        this.hostStreamTimer = window.requestAnimationFrame((): void => this.startPendingHostReveal());
    }

    /**
     * Attached files of the prompt being answered, with the original `File` while the runtime holds it.
     *
     * @param {string[]} ids - File ids, in attachment order.
     * @param {MessageNode} user - The prompt message (names, types and sizes of its attachments).
     * @returns {PromptFile[]} Files.
     */
    private promptFiles(ids: string[], user: MessageNode): PromptFile[] {
        const records: Attachment[] = (user && user.attachedFiles) || [];
        return (ids || []).map((id: string): PromptFile => {
            const attachment: Attachment = records.filter((x: Attachment): boolean => x.fileId === id)[0];
            const file: File = this.runtime.heldFile(id);
            return {
                id: id, name: attachment ? attachment.name : (file ? file.name : ''), type: (attachment && attachment.type) || (file ? file.type : '') || '',
                size: attachment ? attachment.size : (file ? file.size : 0), file: file
            };
        });
    }

    /**
     * Writer of one host-driven response: the host methods bound to that response's sink.
     *
     * @param {HostRun} run - The response.
     * @returns {ResponseWriter} Writer.
     */
    private responseWriter(run: HostRun): ResponseWriter {
        const live: () => RunSink = (): RunSink => run.sink.isOpen() ? run.sink : null;
        return {
            addPromptResponse: (response: string | Object, isFinalUpdate: boolean = true,
                                details?: ResponseDetails): void => {
                const runSink: RunSink = live();
                if (runSink) {
                    this.writeResponse(runSink, run, response, isFinalUpdate, details);
                }
            },
            appendResponseText: (delta: string): void => this.writeText(live(), delta),
            addToolCall: (part: { toolCallId?: string; server: string; tool: string; args?: unknown; untrusted?: boolean },
                          needsApproval?: boolean): Promise<string> => this.writeToolCall(live(), part, needsApproval),
            updateToolCall: (toolCallId: string, patch: { status: string; result?: unknown; error?: string; durationMs?: number }): void =>
                this.writeToolResult(live(), toolCallId, patch),
            requestToolApproval: (part: { toolCallId?: string; server: string; tool: string; args?: unknown }):
            Promise<ApprovalResult> => this.writeApproval(live(), part),
            askQuestion: (question: QuestionRequest): Promise<QuestionAnswer | null> => {
                const runSink2: RunSink = live();
                return runSink2 ? runSink2.askQuestion(question) : Promise.resolve(null);
            },
            updatePlan: (plan: PlanRequest): string => {
                const runSink3: RunSink = live();
                return runSink3 ? runSink3.updatePlan(plan) : null;
            },
            updatePlanItem: (planId: string, itemId: string, status: PlanItemStatus, detail?: string): void => {
                const runSink4: RunSink = live();
                if (runSink4) {
                    runSink4.planItem(planId, itemId, status, detail);
                }
            },
            proposePlan: (plan: PlanRequest): Promise<PlanDecision> => {
                const runSink5: RunSink = live();
                return runSink5 ? runSink5.proposePlan(plan) : Promise.resolve({ approved: false } as PlanDecision);
            },
            startAgentRun: (agent: Request): string => this.writeAgentStart(live(), run, agent),
            appendAgentText: (agentRunId: string, delta: string): void => this.writeAgentText(live(), run, agentRunId, delta),
            addAgentToolCall: (agentRunId: string, part: { toolCallId?: string; server: string; tool: string; args?: unknown }): string =>
                this.writeAgentToolCall(live(), run, agentRunId, part),
            completeAgentRun: (agentRunId: string, status?: 'complete' | 'error' | 'cancelled', summary?: string): void =>
                this.writeAgentEnd(live(), run, agentRunId, status, summary),
            handoffTo: (agentId: string, reason?: string): void => {
                const runSink6: RunSink = live();
                if (runSink6) {
                    runSink6.handoff(agentId, reason);
                }
            },
            setResponseAgent: (agentId: string): void => {
                const runSink7: RunSink = live();
                if (runSink7) {
                    runSink7.setSpeaker(agentId);
                }
            },
            showUi: (spec: UiSpec, blocking?: boolean): Promise<UiSubmission | null> => {
                const runSink: RunSink = live();
                return runSink ? runSink.ui(spec, blocking) : Promise.resolve(null);
            },
            addDiff: (diff: Partial<DiffPart>): string => {
                const runSink8: RunSink = live();
                return runSink8 ? runSink8.diff(diff) : null;
            },
            addCheckpoint: (label?: string, checkpointId?: string): string => {
                const runSink9: RunSink = live();
                return runSink9 ? runSink9.checkpoint(label, checkpointId) : null;
            },
            completeResponse: (details?: ResponseDetails): void => this.writeComplete(live(), details),
            failResponse: (message: string): void => this.writeFailure(live(), message),
            executeTool: (name: string, args?: { [key: string]: unknown }): Promise<unknown> => this.runHostTool(live(), name, args)
        };
    }

    private sink(): RunSink {
        const runSink10: RunSink = this.hostSink;
        return runSink10 && !runSink10.cancelled ? runSink10 : null;
    }

    /**
     * Your own backend: sets the answer of the running prompt. `response` is the full text so far; `isFinalUpdate` completes it.
     * An object may be `{ response }` or `{ prompt, response }` (35.1.37). `prompt` in the object is the prompt that is stored:
     * it replaces the prompt typed in the input when they differ. With no `prompt`, the typed prompt is kept.
     *
     * @param {string | Object} response - Markdown text, `{ response }`, or `{ prompt, response }`.
     * @param {boolean} isFinalUpdate - Completes the response when
     * true.
     * @param {ResponseDetails} details - Optional reasoning, sources, suggestions, usage and timing.
     * @returns {void}
     */
    public addPromptResponse(response: string | Object, isFinalUpdate: boolean = true,
                             details?: ResponseDetails): void {
        const runSink2: RunSink = this.sink();
        if (!runSink2) {
            // Late calls of a response the user stopped (or the handler cancelled) are ignored. Otherwise, with no response
            // running, the text is added as an answer to the last prompt (a host message outside a prompt).
            if (!(this.hostSink && this.hostSink.cancelled) && !this.runtime.isRunning()) {
                const text: string = typeof response === 'string' ? response :
                    (response && (response as { response?: string }).response) || '';
                this.appendStandaloneResponse(text, details, this.responsePrompt(response));
                this.syncPromptsArray();
            }
            return;
        }
        this.applyResponsePrompt(response);
        // A provider run streams through its own events. A single final `addPromptResponse` (the 35.1.37 host sample) reveals
        // that full text word by word. Calls that already pass `isFinalUpdate: false` are the caller's own chunks: they replace
        // the text so far and stay immediate, so a later final call is not revealed again.
        if (!isFinalUpdate) {
            this.hostChunked = true;
        }
        this.stopHostReveal();
        const text: string = typeof response === 'string' ? response :
            (response && (response as { response?: string }).response) || '';
        // The answer is stored at once, so a handler that reads it or cancels the run in the same call sees the finished
        // text. When streaming is on and this is the one final call (the 35.1.37 sample), the view then types it word by word.
        // The view only repaints a running response, so a single final call stays running while its text is typed and
        // finishes on the last word. The stored `prompts` answer is the full text from the first word.
        const typing: boolean = this.enableStreaming && isFinalUpdate && !this.hostChunked && !!text;
        this.writeResponse(runSink2, this.hostRun, typing ? '' : response, isFinalUpdate && !typing, details);
        this.syncPromptsArray();
        if (typing) {
            this.pendingHostReveal = { sink: runSink2, run: this.hostRun, text: text, details: details };
            // promptRequest's callback starts the reveal when the handler returns. An awaited handler calls this after
            // that callback, so the same word-by-word reveal has to start here or the answer stays blank.
            this.scheduleHostReveal();
        }
    }

    /**
     * Types the stored host answer into the view, unless a later call already replaced it or the response was stopped.
     *
     * @returns {void}
     */
    private startPendingHostReveal(): void {
        const pending: { sink: RunSink; run: HostRun; text: string; details?: ResponseDetails } = this.pendingHostReveal;
        this.pendingHostReveal = null;
        this.hostStreamTimer = 0;
        if (pending && this.enableStreaming && !this.hostChunked) {
            this.revealHostResponse(pending.sink, pending.run, pending.text, pending.details);
        }
    }

    /**
     * Prompt carried by an `addPromptResponse` object, or null when the argument has none (the typed prompt is kept).
     *
     * @param {string | Object} response - Method argument.
     * @returns {string | null} Prompt text, or null.
     */
    private responsePrompt(response: string | Object): string | null {
        if (!response || typeof response !== 'object' || !Object.prototype.hasOwnProperty.call(response, 'prompt')) {
            return null;
        }
        const prompt: string = (response as { prompt?: string }).prompt;
        return prompt == null ? '' : String(prompt);
    }

    /**
     * Replaces the prompt being answered when the object prompt differs from the prompt typed in the input.
     * The object prompt wins; the `prompts` value follows the conversation.
     *
     * @param {string | Object} response - Method argument.
     * @returns {void}
     */
    private applyResponsePrompt(response: string | Object): void {
        const prompt: string = this.responsePrompt(response);
        if (prompt === null) {
            return;
        }
        const threadState: ThreadState = this.runtime.activeThread();
        const run: { messageId?: string } = this.runtime.paneState(threadState && threadState.id).run;
        const answer: MessageNode = threadState && run && threadState.messages[run.messageId];
        const user: MessageNode = answer && answer.parentId ? threadState.messages[answer.parentId] : null;
        if (!user || user.role !== 'user' || segmentsText(user.segments, true) === prompt) {
            return;
        }
        // The argument prompt replaces the prompt typed in the input. Written on the message already shown so the
        // streaming answer is not rebuilt. `syncPromptsArray` stores it in `prompts`.
        user.segments = this.runtime.parseMentions(prompt);
    }

    /**
     * Writes the open conversation into `prompts`: each prompt and its answer (host `addPromptResponse` and provider runs).
     *
     * @returns {void}
     */
    private syncPromptsArray(): void {
        const threadState: ThreadState = this.runtime.activeThread();
        if (!threadState) {
            return;
        }
        const data: ConversationData = this.conversationData(threadState);
        const current: PromptModel[] = this.prompts || [];
        const next: PromptModel[] = (data.prompts || []).map((item: ConversationPromptData, i: number): PromptModel => {
            const previous: PromptModel = current[i as number] || {};
            return Object.assign({}, previous, item);
        });
        this.setProperties({ prompts: next }, true);
    }

    /**
     * Types a stored host answer one word at a time (35.1.37 `streamText`). The text is already the response, so each
     * step only replaces what the view shows; the last step does not finish the response again. A later `addPromptResponse`
     * replaces it. Stop ends it. Provider runs never call this.
     *
     * @param {RunSink} s - Sink of the response.
     * @param {HostRun} run - The response.
     * @param {string} text - Full answer.
     * @param {ResponseDetails} details - Optional details, written when the reveal finishes.
     * @returns {void}
     */
    private revealHostResponse(s: RunSink, run: HostRun, text: string, details?: ResponseDetails): void {
        this.stopHostReveal();
        // Convert once before streaming. Tags and spaces are separate tokens, so no step shows half a tag.
        const tokens: string[] = text ? (renderAssistMarkdown(text).match(/<[^>]*>|\s+|[^<\s]+/g) || []) : [];
        let index: number = 0;
        let shown: string = '';
        const step: () => void = (): void => {
            this.hostStreamTimer = 0;
            if (!s.isOpen() || s.cancelled) {
                return;
            }
            // 35.1.37 typed one word every 15ms; one word per frame is the same pace a browser paints.
            if (index < tokens.length) {
                // Take tags and spaces up to and including the next word.
                let added: boolean = false;
                while (index < tokens.length && !added) {
                    const token: string = tokens[index as number];
                    shown += token;
                    added = token.charAt(0) !== '<' && /\S/.test(token);
                    index++;
                }
                const last: boolean = index >= tokens.length;
                if (last) {
                    this.writeResponse(s, run, text, true, details, false);
                } else {
                    // The stored prompt keeps the response as the user gave it; only the view gets the converted HTML.
                    s.emit('text.set', { text: text, html: shown });
                }
                this.syncPromptsArray();
                if (!last) {
                    this.hostStreamTimer = window.requestAnimationFrame(step);
                }
            }
        };
        this.hostStreamTimer = window.requestAnimationFrame(step);
    }

    /**
     * Stops a host word-by-word reveal without completing the response.
     *
     * @returns {void}
     */
    private stopHostReveal(): void {
        if (this.hostStreamTimer) {
            window.cancelAnimationFrame(this.hostStreamTimer);
            this.hostStreamTimer = 0;
        }
    }

    /**
     * Writes the answer text (and details) of a host-driven response.
     *
     * @param {RunSink} s - Sink of the response.
     * @param {HostRun} run - The response.
     * @param {string | Object} response - Markdown text, or `{ response }`.
     * @param {boolean} isFinalUpdate - Completes the response.
     * @param {ResponseDetails} details - Optional details.
     * @param {boolean} source - When false, store rendered HTML with the Markdown source.
     * @returns {void}
     */
    private writeResponse(s: RunSink, run: HostRun, response: string | Object, isFinalUpdate: boolean,
                          details?: ResponseDetails, source?: boolean): void {
        const text: string = typeof response === 'string' ? response :
            (response && (response as { response?: string }).response) || '';
        if (details && details.reasoning) {
            // The reasoning so far (repeated calls replace it); it is done once the answer text starts or at the end.
            const ms: number = (details as ResponseDetails & { reasoningDurationMs?: number }).reasoningDurationMs;
            const data: { [key: string]: unknown } = { text: details.reasoning, done: !!text || isFinalUpdate };
            if (typeof ms === 'number') {
                data.durationMs = ms;
            }
            s.emit('reasoning.set', data);
        }
        if (details && details.sources) {
            details.sources.forEach((src: Source, i: number): void => {
                const json: string = JSON.stringify(src);
                if (run.sources[i + 1] !== json) {
                    run.sources[i + 1] = json;
                    s.source(Object.assign({ index: i + 1 }, src));
                }
            });
        }
        if (this.enableStreaming || isFinalUpdate) {
            const hasMathOrDiagram: boolean = /\$\$|\\\[|\\\(|```mermaid/i.test(text);
            s.emit('text.set', source || hasMathOrDiagram ? { text: text } : { text: text, html: renderAssistMarkdown(text) });
        }
        if (isFinalUpdate) {
            this.writeComplete(s, details);
        }
    }

    /**
     * Appends a response when no run is active (seeding helpers, legacy calls).
     *
     * @param {string} text - Response text.
     * @param {ResponseDetails} details - Optional sources and suggestions.
     * @param {string} prompt - Prompt from a `{ prompt, response }` argument. Null keeps the last prompt.
     * @returns {void}
     */
    private appendStandaloneResponse(text: string, details?: ResponseDetails, prompt?: string): void {
        const threadState: ThreadState = this.runtime.activeThread();
        if (!threadState) {
            return;
        }
        const path: MessageNode[] = activePath(threadState);
        const last: MessageNode = path[path.length - 1];
        // A `{ prompt, response }` call stores that prompt under the last message (or as a root in an empty chat).
        // A string call does not invent a prompt. On an empty chat the answer is a root. A later string call hangs
        // off the previous answer, so it stays on the path and no empty prompt bubble is shown.
        const promptText: string = prompt == null ? '' : String(prompt);
        let parentId: string = last ? last.id : null;
        if (promptText) {
            const user: MessageNode = {
                id: uid(), role: 'user', parentId: parentId, childIds: [], createdAt: Date.now(),
                segments: this.runtime.parseMentions(promptText), status: 'complete'
            };
            this.runtime.addResponse(threadState.id, user);
            parentId = user.id;
        } else if (!parentId) {
            // An empty chat has no message to hang the answer on. The empty parent is only a path anchor and is not shown.
            const anchor: MessageNode = {
                id: uid(), role: 'user', parentId: null, childIds: [], createdAt: Date.now(), segments: [], status: 'complete'
            };
            (anchor as MessageNode & { promptless?: boolean }).promptless = true;
            this.runtime.addResponse(threadState.id, anchor);
            parentId = anchor.id;
        }
        // The answer keeps every detail given (reasoning, sources, suggestions, usage, timing) and is stored like any answer.
        const data2: ResponseDetails = details || {};
        const messageNode: MessageNode = seededResponse({
            response: text, html: renderAssistMarkdown(text), reasoning: data2.reasoning,
            reasoningDuration: data2.reasoningDurationMs, sources: data2.sources,
            suggestions: data2.suggestions,
            usage: data2.usage, timing: data2.timing
        }, parentId, Date.now());
        // A prompt-less answer is a root. Give each call its own id, or a second call replaces the first root.
        if (!parentId) {
            messageNode.id = uid();
        }
        if (data2.status === 'stopped' || data2.status === 'error') {
            messageNode.status = data2.status;
        }
        this.runtime.addResponse(threadState.id, messageNode);
    }

    /**
     * Sets the connection state when your app detects it itself (the view also follows the browser's online and offline
     * events and `connectivityCheck`). Back online, the prompts written offline are sent in order.
     *
     * @param {boolean} online - True when the assistant service can be reached.
     * @returns {void}
     */
    public setOnline(online: boolean): void {
        if (this.runtime) {
            this.runtime.setOnline(!!online);
        }
    }

    /**
     * Appends a text delta to the running response.
     *
     * @param {string} delta - Text.
     * @returns {void}
     */
    private appendResponseText(delta: string): void {
        this.writeText(this.sink(), delta);
    }

    private writeText(s: RunSink, delta: string): void {
        if (s) {
            s.text(delta);
        }
    }

    /**
     * Adds a generated file to the running response.
     *
     * @param {Partial<FilePart>} file - Name, size, and url.
     * @returns {void}
     */
    public addResponseFile(file: Partial<FilePart>): void {
        const s: RunSink = this.sink();
        if (s && file) {
            s.file(file);
        }
    }

    /**
     * Adds a tool call to the running response.
     *
     * @param {Object} part - Tool call.
     * @param {string} [part.toolCallId] - Tool call id (generated when omitted).
     * @param {string} part.server - Server name.
     * @param {string} part.tool - Tool name.
     * @param {*} [part.args] - Tool arguments.
     * @param {boolean} [part.untrusted] - Marks the tool output as untrusted.
     * @param {boolean} needsApproval - Pause for a human decision.
     * @returns {Promise<string>} The decision ('allow_once', 'always_allow', 'deny') or 'allow_once' when no approval is needed.
     */
    private addToolCall(part: { toolCallId?: string; server: string; tool: string; args?: unknown; untrusted?: boolean },
                        needsApproval?: boolean): Promise<string> {
        return this.writeToolCall(this.sink(), part, needsApproval);
    }

    private writeToolCall(s: RunSink, part: { toolCallId?: string; server: string; tool: string; args?: unknown; untrusted?: boolean },
                          needsApproval?: boolean): Promise<string> {
        if (!s) {
            return Promise.resolve('deny');
        }
        const id: string = part.toolCallId || uid();
        s.toolCall(Object.assign({}, part, { toolCallId: id }));
        return needsApproval ? s.requestApproval(id) : Promise.resolve('allow_once');
    }

    /**
     * Completes a tool call of the running response.
     *
     * @param {string} toolCallId - Tool call id.
     * @param {Object} patch - Tool result.
     * @param {string} patch.status - Status.
     * @param {*} [patch.result] - Result value.
     * @param {string} [patch.error] - Error message.
     * @param {number} [patch.durationMs] - Duration in milliseconds.
     * @returns {void}
     */
    private updateToolCall(toolCallId: string, patch: { status: string; result?: unknown; error?: string; durationMs?: number }): void {
        this.writeToolResult(this.sink(), toolCallId, patch);
    }

    private writeToolResult(s: RunSink, toolCallId: string,
                            patch: { status: string; result?: unknown; error?: string; durationMs?: number }): void {
        if (s) {
            s.toolResult(Object.assign({ toolCallId: toolCallId }, patch));
        }
    }

    /**
     * Completes the running response.
     *
     * @param {ResponseDetails} details - Optional suggestions, usage, timing, status.
     * @returns {void}
     */
    private completeResponse(details?: ResponseDetails): void {
        this.writeComplete(this.sink(), details);
    }

    private writeComplete(s: RunSink, details?: ResponseDetails): void {
        if (!s) {
            return;
        }
        if (details && details.suggestions) {
            s.suggestions(details.suggestions);
        }
        if (details && details.usage) {
            s.usage(details.usage);
        }
        if (details && details.timing) {
            s.timing(details.timing);
        }
        this.stopHostReveal();
        this.hostChunked = false;
        s.finish((details && details.status) || 'complete', false);
        if (this.hostSink === s) {
            this.hostSink = null;
        }
    }

    /**
     * Fails the running response with a user-facing message.
     *
     * @param {string} message - Message.
     * @returns {void}
     */
    public failResponse(message: string): void {
        this.writeFailure(this.sink(), message);
    }

    private writeFailure(s: RunSink, message: string): void {
        if (s) {
            this.stopHostReveal();
            s.error(message);
            s.finish('error');
            if (this.hostSink === s) {
                this.hostSink = null;
            }
        }
    }

    /**
     * Your own backend: adds a tool call that waits for approval; the result carries arguments edited by the user and the reason
     * of a denial.
     *
     * @param {Object} part - Tool call (`server`, `tool`, `args`, optional `toolCallId`).
     * @param {string} part.server - Connector id.
     * @param {string} part.tool - Tool name.
     * @param {*} [part.args] - Arguments.
     * @param {string} [part.toolCallId] - Tool call id (generated when omitted).
     * @returns {Promise<ApprovalResult>} `{ decision, args?, reason? }`; `deny` when no response is running.
     */
    private requestToolApproval(part: { toolCallId?: string; server: string; tool: string; args?: unknown }): Promise<ApprovalResult> {
        return this.writeApproval(this.sink(), part);
    }

    private writeApproval(s: RunSink,
                          part: { toolCallId?: string; server: string; tool: string; args?: unknown }): Promise<ApprovalResult> {
        if (!s) {
            return Promise.resolve({ decision: 'deny' } as ApprovalResult);
        }
        const id: string = part.toolCallId || uid();
        s.toolCall(Object.assign({}, part, { toolCallId: id }));
        return s.requestApprovalDetails(id);
    }

    /**
     * Your own backend: runs a function of the `tools` property in the running response. The tool card shows the call, and
     * the tool's current permission in the Skills & connectors view (the user's choice, else the tool's `permission`, else
     * `allow`) applies: `allow` runs `execute`, `ask` shows the approval card and runs it only when approved (with the
     * arguments the user edited), `block` does not run it. `execute` gets the same context as with a provider (`signal`,
     * `cancelled`, `askQuestion`, `showUi`, `proposeChange`, `showChange`, `checkpoint`).
     *
     * @param {string} name - Tool name (`ProviderTool.name`).
     * @param {Object} args - Arguments for `execute`.
     * @returns {Promise<*>} The result of `execute`, or `{ error: 'denied' }`, `{ error: 'blocked' }` or `{ error: message }`
     * when `execute` threw. Rejects when no host-driven response is running, a `provider` or `providers` is set, or no
     * tool has that name.
     */
    public executeTool(name: string, args?: { [key: string]: unknown }): Promise<unknown> {
        const runSink: RunSink = this.sink();
        return this.runHostTool(runSink && runSink.isOpen() ? runSink : null, name, args);
    }

    private runHostTool(s: RunSink, name: string, args?: { [key: string]: unknown }): Promise<unknown> {
        if (this.provider || (this.providers && this.providers.length)) {
            return Promise.reject(new Error('executeTool runs on the host path only; a provider runs the tools itself.'));
        }
        if (!s) {
            return Promise.reject(new Error('executeTool needs a running host-driven response (call it from promptRequest).'));
        }
        const tool: ProviderTool = (this.tools || []).filter((t: ProviderTool): boolean => t && t.name === name)[0];
        if (!tool) {
            return Promise.reject(new Error('No tool named "' + name + '" in tools.'));
        }
        const server: string = tool.connector || 'tools';
        const id: string = uid();
        let input: { [key: string]: unknown } = args || {};
        s.toolCall({ toolCallId: id, server: server, tool: name, args: input });
        const permission: string = this.toolPermission(tool);
        if (permission === 'block') {
            s.toolResult({ toolCallId: id, status: 'denied' });
            return Promise.resolve({ error: 'blocked' });
        }
        const decided: Promise<ApprovalResult> = permission === 'ask' ? s.requestApprovalDetails(id) : Promise.resolve(null);
        return decided.then((r: ApprovalResult): unknown => {
            if (r && r.decision === 'deny') {
                s.toolResult({ toolCallId: id, status: 'denied' });
                return { error: 'denied' };
            }
            if (r && r.args && typeof r.args === 'object') {
                input = r.args as { [key: string]: unknown };
            }
            const started: number = Date.now();
            const run: Promise<unknown> = Promise.resolve().then((): unknown => tool.execute(input, this.hostToolContext(s, id)));
            return run.then((value: unknown): unknown => {
                s.toolResult({ toolCallId: id, status: 'complete', durationMs: Date.now() - started, result: displayResult(value) });
                return value;
            }, (e: Error): unknown => {
                const message: string = e && e.message ? e.message : String(e);
                s.toolResult({ toolCallId: id, status: 'error', durationMs: Date.now() - started, error: message });
                return { error: message };
            });
        });
    }

    /**
     * Current permission of a page tool: the user's choice in the Skills & connectors view, else its `permission`, else `allow`.
     *
     * @param {ProviderTool} tool - Tool.
     * @returns {string} `allow`, `ask` or `block`.
     */
    private toolPermission(tool: ProviderTool): string {
        const id: string = tool.connector || 'tools';
        const connector2: Connector = (this.runtime.getState().config.connectors || []).filter((x: Connector): boolean => x.id === id)[0];
        const t: ConnectorTool = connector2
            ? (connector2.tools || []).filter((x: ConnectorTool): boolean => x.id === tool.name)[0]
            : null;
        return (t && t.permission) || tool.permission || 'allow';
    }

    /**
     * Context passed to `execute` by `executeTool` (same shape as with a provider).
     *
     * @param {RunSink} s - Sink of the response.
     * @param {string} toolCallId - Tool call id.
     * @returns {ToolContext} Context.
     */
    private hostToolContext(s: RunSink, toolCallId: string): ToolContext {
        const controller: AbortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
        s.onCancel((): void => {
            if (controller) {
                controller.abort();
            }
        });
        return {
            toolCallId: toolCallId,
            signal: controller ? controller.signal : null,
            cancelled: (): boolean => s.cancelled,
            proposeChange: (d: Partial<DiffPart>): Promise<boolean> => s.proposeDiff(d),
            showChange: (d: Partial<DiffPart>): void => {
                s.diff(Object.assign({}, d, { actionable: false }));
            },
            checkpoint: (label?: string, cid?: string): string => s.checkpoint(label, cid),
            askQuestion: (q: QuestionRequest): Promise<QuestionAnswer | null> => s.askQuestion(q),
            showUi: (spec: UiSpec, blocking?: boolean): Promise<UiSubmission | null> => s.ui(spec, blocking)
        };
    }

    /**
     * Your own backend: asks the user a clarifying question; the response waits for the answer.
     *
     * @param {QuestionRequest} question - `prompt`, `options` (strings or `{ id, label, description }`), `multiSelect`, `allowText`, `header`.
     * @returns {Promise<QuestionAnswer>} `{ selected, text }`, or null when skipped or stopped.
     */
    private askQuestion(question: QuestionRequest): Promise<QuestionAnswer | null> {
        const runSink: RunSink = this.sink();
        return runSink ? runSink.askQuestion(question) : Promise.resolve(null);
    }

    /**
     * Your own backend: shows or replaces the plan (todo list) of the running response.
     *
     * @param {PlanRequest} plan - `title`, `items` (strings or `{ id, text, status, detail }`), optional `planId`.
     * @returns {string} Plan id.
     */
    private updatePlan(plan: PlanRequest): string {
        const runSink2: RunSink = this.sink();
        return runSink2 ? runSink2.updatePlan(plan) : null;
    }

    /**
     * Your own backend: sets the status of one step of a plan.
     *
     * @param {string} planId - Plan id.
     * @param {string} itemId - Step id.
     * @param {PlanItemStatus} status - `pending`, `in_progress`, `complete`, `failed`, `skipped` or `cancelled`.
     * @param {string} detail - Note under the step.
     * @returns {void}
     */
    private updatePlanItem(planId: string, itemId: string, status: PlanItemStatus, detail?: string): void {
        const runSink3: RunSink = this.sink();
        if (runSink3) {
            runSink3.planItem(planId, itemId, status, detail);
        }
    }

    /**
     * Your own backend: proposes a plan and waits until the user approves, edits or rejects it.
     *
     * @param {PlanRequest} plan - Plan.
     * @returns {Promise<PlanDecision>} `{ approved, items, feedback }`.
     */
    private proposePlan(plan: PlanRequest): Promise<PlanDecision> {
        const runSink4: RunSink = this.sink();
        return runSink4 ? runSink4.proposePlan(plan) : Promise.resolve({ approved: false } as PlanDecision);
    }

    /**
     * Your own backend: starts an agent run; its output renders in its own card.
     *
     * @param {Request} agent - `agentId` (from `agents`), `task`, optional `agentRunId`.
     * @returns {string} Agent run id.
     */
    private startAgentRun(agent: Request): string {
        return this.writeAgentStart(this.sink(), this.hostRun, agent);
    }

    private writeAgentStart(s: RunSink, run: HostRun, agent: Request): string {
        if (!s) {
            return null;
        }
        const item: SubAgentSink = s.startAgent(agent);
        run.agentSinks[item.agentRunId] = item;
        return item.agentRunId;
    }

    /**
     * Your own backend: appends text to an agent run.
     *
     * @param {string} agentRunId - Agent run id.
     * @param {string} delta - Text.
     * @returns {void}
     */
    private appendAgentText(agentRunId: string, delta: string): void {
        this.writeAgentText(this.sink(), this.hostRun, agentRunId, delta);
    }

    private writeAgentText(s: RunSink, run: HostRun, agentRunId: string, delta: string): void {
        const item2: SubAgentSink = s ? run.agentSinks[agentRunId as string] : null;
        if (item2) {
            item2.text(delta);
        }
    }

    /**
     * Your own backend: adds a tool call to an agent run.
     *
     * @param {string} agentRunId - Agent run id.
     * @param {Object} part - Tool call (`server`, `tool`, `args`, optional `toolCallId`).
     * @param {string} part.server - Connector id.
     * @param {string} part.tool - Tool name.
     * @param {*} [part.args] - Arguments.
     * @param {string} [part.toolCallId] - Tool call id.
     * @returns {string} Tool call id (complete it with `updateToolCall`).
     */
    private addAgentToolCall(agentRunId: string, part: { toolCallId?: string; server: string; tool: string; args?: unknown }): string {
        return this.writeAgentToolCall(this.sink(), this.hostRun, agentRunId, part);
    }

    private writeAgentToolCall(s: RunSink, run: HostRun, agentRunId: string,
                               part: { toolCallId?: string; server: string; tool: string; args?: unknown }): string {
        const item3: SubAgentSink = s ? run.agentSinks[agentRunId as string] : null;
        if (!item3) {
            return null;
        }
        const id: string = part.toolCallId || uid();
        item3.toolCall(Object.assign({}, part, { toolCallId: id }));
        return id;
    }

    /**
     * Your own backend: ends an agent run.
     *
     * @param {string} agentRunId - Agent run id.
     * @param {string} status - `complete` (default), `error` or `cancelled`.
     * @param {string} summary - Result summary shown on the card.
     * @returns {void}
     */
    private completeAgentRun(agentRunId: string, status?: 'complete' | 'error' | 'cancelled', summary?: string): void {
        this.writeAgentEnd(this.sink(), this.hostRun, agentRunId, status, summary);
    }

    private writeAgentEnd(s: RunSink, run: HostRun, agentRunId: string, status?: 'complete' | 'error' | 'cancelled',
                          summary?: string): void {
        const item4: SubAgentSink = s ? run.agentSinks[agentRunId as string] : null;
        if (item4) {
            item4.end(status, summary);
            delete run.agentSinks[agentRunId as string];
        }
    }

    /**
     * Your own backend: hands the response over to another agent (it becomes the speaker).
     *
     * @param {string} agentId - Agent id.
     * @param {string} reason - Why.
     * @returns {void}
     */
    private handoffTo(agentId: string, reason?: string): void {
        const runSink: RunSink = this.sink();
        if (runSink) {
            runSink.handoff(agentId, reason);
        }
    }

    /**
     * Your own backend: sets the agent that answers the running response, without a handoff note.
     *
     * @param {string} agentId - Agent id.
     * @returns {void}
     */
    private setResponseAgent(agentId: string): void {
        const runSink2: RunSink = this.sink();
        if (runSink2) {
            runSink2.setSpeaker(agentId);
        }
    }

    /**
     * Your own backend: shows a card, form or buttons. A blocking interface pauses the response until the user answers.
     *
     * @param {UiSpec} spec - Interface.
     * @param {boolean} blocking - Wait for the user's choice.
     * @returns {Promise<UiSubmission>} The choice (blocking), or null.
     */
    private showUi(spec: UiSpec, blocking?: boolean): Promise<UiSubmission | null> {
        const runSink3: RunSink = this.sink();
        return runSink3 ? runSink3.ui(spec, blocking) : Promise.resolve(null);
    }

    /**
     * Your own backend: shows a proposed or applied change as a diff.
     *
     * @param {Object} diff - `before` / `after` or `patch`, `path`, `title`, `language`, `actionable` (Accept / Reject).
     * @returns {string} Diff id.
     */
    private addDiff(diff: Partial<DiffPart>): string {
        const runSink4: RunSink = this.sink();
        return runSink4 ? runSink4.diff(diff) : null;
    }

    /**
     * Your own backend: records a checkpoint (restore point) in the running response.
     *
     * @param {string} label - What the checkpoint protects.
     * @param {string} checkpointId - Id passed to `checkpointRestore` (generated when omitted).
     * @returns {string} Checkpoint id.
     */
    private addCheckpoint(label?: string, checkpointId?: string): string {
        const runSink5: RunSink = this.sink();
        return runSink5 ? runSink5.checkpoint(label, checkpointId) : null;
    }

    // ------------------------------------------------------------ public API

    /**
     * Sends a prompt (mentions in `@Name` / `/skill` form are parsed).
     *
     * @param {string} prompt - Prompt text or segments.
     * @returns {void}
     */
    public executePrompt(prompt: string | Segment[]): void {
        this.setView('chat');
        const text: string = typeof prompt === 'string' ? prompt : segmentsText(prompt || [], true);
        const current: string = segmentsText(this.runtime.getState().composer.segments, true);
        this.runtime.thread.append(prompt, { tools: this.runtime.getState().composer.tools });
        // Sending the text that is in the prompt input clears that input and the bound property.
        if (text && text === current) {
            this.runtime.composer.clear();
            this.syncPromptProperty('');
        }
    }

    /**
     * Stops the running response.
     *
     * @returns {void}
     */
    public stopResponse(): void {
        this.runtime.thread.cancelRun();
    }

    /**
     * Regenerates a response (default: the latest).
     *
     * @param {string} messageId - Assistant message id.
     * @returns {void}
     */
    public regenerateResponse(messageId?: string): void {
        this.runtime.thread.reload(messageId);
    }

    /**
     * Starts a new conversation.
     *
     * @returns {string} Thread id.
     */
    public createConversation(): string {
        this.newChat();
        return this.runtime.getState().activeThreadId;
    }

    /**
     * Opens a conversation.
     *
     * @param {string} id - Thread id.
     * @returns {void}
     */
    public selectConversation(id: string): void {
        if (this.drawers) {
            this.drawers.closeAll();
        }
        this.setView('chat');
        this.runtime.threads.switchTo(id);
    }

    /**
     * Deletes a conversation without asking (raises `conversationChanged` with `action` `deleted`). Deleting the open conversation opens a new one.
     *
     * @param {string} id - Thread id.
     * @returns {boolean} True when the conversation existed.
     */
    public deleteConversation(id: string): boolean {
        return !!this.runtime.threads.delete(id);
    }

    /**
     * Deletes every conversation and its draft without asking (raises `conversationsCleared`) and opens a new conversation.
     * The conversation history panel offers the same with a confirmation in its user menu.
     *
     * @returns {void}
     */
    public deleteAllConversations(): void {
        this.runtime.threads.deleteAll();
    }

    /**
     * Sets the text of the prompt input.
     *
     * @param {string} text - Text (mentions parsed).
     * @returns {void}
     */
    public setPromptText(text: string): void {
        this.applyPrompt(text, true);
    }

    /**
     * Writes `prompt` into the prompt input and keeps the bound property in step.
     * Dynamic updates place the caret at the end of the text.
     *
     * @param {string} text - Prompt text.
     * @param {boolean} focus - Focus the input with the caret at the end.
     * @returns {void}
     */
    private applyPrompt(text: string, focus: boolean): void {
        const value: string = text || '';
        if (this.prompt !== value) {
            this.setProperties({ prompt: value }, true);
        }
        if (!this.runtime) {
            return;
        }
        const current: string = segmentsText(this.runtime.getState().composer.segments, true);
        if (current !== value) {
            this.runtime.composer.setText(value);
        } else if (focus && this.threadView) {
            this.threadView.composer.focus();
        }
    }

    /**
     * Stores the prompt input text on the `prompt` property without raising `onPropertyChanged`.
     *
     * @param {string} text - Current input text.
     * @returns {void}
     */
    private syncPromptProperty(text: string): void {
        const value: string = text || '';
        if (this.prompt !== value) {
            this.setProperties({ prompt: value }, true);
        }
    }

    /**
     * Focuses the prompt input.
     *
     * @returns {void}
     */
    public focusPromptInput(): void {
        this.threadView.composer.focus();
    }

    /**
     * Sets or clears the quote in reply. Quotes longer than 800 characters are shortened (ending with "…").
     *
     * @param {string} text - Quote or null.
     * @param {string} sourceMessageId - Id of the answer the quote comes from (the quote then links back to it).
     * @returns {void}
     */
    public setQuotedText(text: string | null, sourceMessageId?: string): void {
        const threadState: ThreadState = this.runtime.activeThread();
        const source: string = sourceMessageId && threadState && threadState.messages[sourceMessageId as string]
            ? sourceMessageId : undefined;
        this.runtime.composer.setQuote(text, source);
    }

    /**
     * Attaches files to the next prompt (ignored when `enableAttachments` is false).
     *
     * @param {File[]} files - Files.
     * @returns {void}
     */
    public addAttachments(files: File[] | FileList): void {
        if (!this.enableAttachments) {
            return;
        }
        this.runtime.composer.addAttachments(files);
    }

    /**
     * Scrolls to the latest message.
     *
     * @returns {void}
     */
    public scrollToBottom(): void {
        this.threadView.scroll.jump();
    }

    /**
     * Messages on the active path.
     *
     * @returns {Object[]} `{ id, role, content, status, model }`.
     */
    public getMessages(): { id: string; role: string; content: string; status: string; model: string }[] {
        return this.runtime.thread.messages();
    }

    /**
     * Exports the open conversation as Markdown (`md`: the open version, with localized labels) or JSON (`json`: the
     * whole message tree, including every version), in every layout. Returns an empty string while nothing was sent.
     *
     * @param {string} format - 'md' or 'json'.
     * @returns {string} Export text, or '' for an empty conversation.
     */
    public exportConversation(format: string): string {
        const th: ThreadState = this.runtime.activeThread();
        if (!canExportAgentThread(th)) {
            return '';
        }
        return exportAgentThread(th, format === 'md' ? 'md' : 'json', { t: (k: string, a?: { [key: string]: string | number }): string => this.t(k, a),
            title: this.runtime.threadTitle(th), assistantName: this.view().assistantName });
    }

    /**
     * Registers a function the server can ask the browser to run (frontend action).
     *
     * @param {string} name - Action name.
     * @param {ActionHandler} handler - Handler.
     * @param {ActionOptions} options - `requireApproval` asks the user before the action runs; `description` explains it.
     * @returns {Function} Unregister function.
     */
    public registerClientAction(name: string, handler: ActionHandler, options?: ActionOptions): () => void {
        return this.runtime.registerAction(name, handler, options);
    }

    /**
     * The headless runtime (advanced composition, tests).
     *
     * @returns {Runtime} Runtime.
     */
    public getRuntime(): Runtime {
        return this.runtime;
    }

    /**
     * Shows a toast inside the control's theme.
     *
     * @param {string} message - Text.
     * @param {string} kind - 'ok' | 'err' | ''.
     * @returns {void}
     */
    private showToast(message: string, kind?: 'ok' | 'err' | ''): void {
        this.toaster.show(message, kind || '');
    }

    /**
     * Copies the open conversation up to a message (default: the latest) into a new conversation and opens it.
     *
     * @param {string} messageId - Last message of the branch.
     * @returns {string} Id of the new conversation, or null when it could not be branched.
     */
    public forkConversation(messageId?: string): string {
        const title: string = this.runtime.threadTitle();
        const id: string = this.runtime.threads.fork(messageId, this.t('branch.title', { title: title }));
        if (id) {
            this.setView('chat');
            this.toaster.show(this.t('branch.forkedFrom', { title: title }), 'ok');
        }
        return id;
    }

    /**
     * Branches (versions created by Regenerate and Edit) of the open conversation.
     *
     * @returns {BranchInfo[]} `{ leafId, prompt, preview, length, updatedAt, active }` per branch.
     */
    public getBranches(): BranchInfo[] {
        return this.runtime.thread.branches();
    }

    /**
     * Shows the branch that contains a message.
     *
     * @param {string} messageId - Message id (a `leafId` of `getBranches`).
     * @returns {void}
     */
    private showBranch(messageId: string): void {
        this.setView('chat');
        this.runtime.thread.showMessage(messageId);
    }

    /**
     * Opens the list of branches of the open conversation.
     *
     * @returns {void}
     */
    public openBranchList(): void {
        this.dialogs.openBranches();
    }

    /**
     * Starts voice mode (needs `voiceSettings.enable`).
     *
     * @returns {void}
     */
    public startVoiceMode(): void {
        if (this.threadView && this.voiceSettings && this.voiceSettings.enable) {
            this.setView('chat');
            this.threadView.composer.startVoice();
        }
    }

    /**
     * Ends voice mode.
     *
     * @returns {void}
     */
    public stopVoiceMode(): void {
        if (this.threadView) {
            this.threadView.composer.stopVoice();
        }
    }

    /**
     * Messages of the open conversation waiting for the running response.
     *
     * @returns {QueuedMessage[]} Queued messages.
     */
    private getQueuedMessages(): QueuedMessage[] {
        return this.runtime.queue.list();
    }

    /**
     * Removes the queued messages of the open conversation.
     *
     * @returns {void}
     */
    public clearQueue(): void {
        this.runtime.queue.clear();
    }

    /**
     * Tokens and cost of the open conversation.
     *
     * @returns {ConversationUsage} `{ inputTokens, outputTokens, totalTokens, cost, responses }`.
     */
    public getConversationUsage(): ConversationUsage {
        return this.runtime.conversationUsage();
    }

    /**
     * Restores a checkpoint of the open conversation (raises `checkpointRestore`).
     *
     * @param {string} checkpointId - Checkpoint id.
     * @returns {Promise<boolean>} True when restored.
     */
    public restoreCheckpoint(checkpointId: string): Promise<boolean> {
        const threadState: ThreadState = this.runtime.activeThread();
        for (const id of Object.keys(threadState.messages)) {
            const has: boolean = (threadState.messages[id as string].parts || []).some((p: MessagePart): boolean =>
                p.type === 'checkpoint' && (p as CheckpointPart).checkpointId === checkpointId);
            if (has) {
                return this.runtime.thread.restoreCheckpoint(id, checkpointId);
            }
        }
        return Promise.resolve(false);
    }

    /**
     * Answers the clarifying question the running response waits for.
     *
     * @param {string} questionId - Question id.
     * @param {QuestionAnswer} answer - `{ selected, text }`, or null to skip.
     * @returns {void}
     */
    private answerQuestion(questionId: string, answer: QuestionAnswer | null): void {
        this.runtime.thread.answer(questionId, answer);
    }

    // ------------------------------------------------------------- behaviour

    private retheme(): void {
        if (this.threadView) {
            this.threadView.retheme();
        }
        if (this.connectorsView) {
            this.hydrator.retheme(this.connectorsView.element);
        }
    }

    private speak(m: MessageNode): void {
        const ss: SpeechSynthesis = window.speechSynthesis;
        if (!ss) {
            this.toaster.show(this.t('toast.readAloudUnavailable'));
            return;
        }
        const runtimeState: RuntimeState = this.runtime.getState();
        ss.cancel();
        if (runtimeState.speakingId === m.id) {
            this.runtime.setSpeaking(null);
            return;
        }
        const tts: TextToSpeechSettingsModel = this.textToSpeechSettings || {};
        // Citation markers ([1]) are not read.
        const plain: string = tts.inputText ? tts.inputText : messageText(m).replace(/[ \t]*\[\d+\]/g, '').replace(/```[\s\S]*?```/g, ' ' + this.t('message.spokenCodeBlock') + ' ')
            .replace(/\$\$[\s\S]*?\$\$/g, ' ' + this.t('message.spokenEquation') + ' ')
            .replace(/[#*>`|_$\\[\]]/g, ' ').slice(0, 3000);
        const userNode: SpeechSynthesisUtterance = new SpeechSynthesisUtterance(plain);
        userNode.lang = tts.language || 'en-US';
        userNode.pitch = isNOU(tts.speechPitch) ? 1 : tts.speechPitch;
        userNode.rate = isNOU(tts.speechRate) ? 1 : tts.speechRate;
        userNode.volume = isNOU(tts.volume) ? 1 : tts.volume;
        if (tts.voice) {
            userNode.voice = tts.voice;
        }
        userNode.onend = userNode.onerror = (): void => {
            if (this.runtime && this.runtime.getState().speakingId === m.id) {
                this.runtime.setSpeaking(null);
            }
        };
        this.runtime.setSpeaking(m.id);
        try {
            ss.speak(userNode);
            this.runtime.emit('speak', {});
        } catch (e) {
            this.runtime.setSpeaking(null);
        }
    }

    /**
     * Announces one interrupt when an active run pauses for a tool, plan, or action approval.
     *
     * @param {string} kind - tool, plan, or action.
     * @param {string} name - Tool, plan title, or action name.
     * @param {string} id - Pending id. The same id is not announced twice.
     * @param {string} fromPhase - Phase before the pause. Empty when the view attaches to an existing wait.
     * @returns {void}
     */
    private announceInterrupt(kind: string, name: string, id: string, fromPhase: string): void {
        const active: boolean = fromPhase === 'streaming' || fromPhase === 'requesting' || fromPhase === '';
        if (!active || (id && id === this.announcedApprovalId)) {
            return;
        }
        this.announcedApprovalId = id;
        this.announcer.say(this.t('a11y.approvalInterrupt', {
            kind: this.t('a11y.kind.' + kind), name: name
        }), true);
    }

    private onRuntimeEvent(name: string, payload: { [key: string]: unknown }): void {
        const p: { [key: string]: unknown } = payload || {};
        switch (name) {
        case 'blocked':
            this.toaster.show(this.t(String(p.reason), p.args as { [key: string]: string | number }), /tooMany|fileTooLarge|fileType|removeSensitive|restoreFailed|uploadFailed|removeFailedUploads|promptTooLong/
                .test(String(p.reason)) ? 'err' : '');
            break;
        case 'redacted':
            this.toaster.show(this.t('toast.redacted', { count: Number(p.count) }), 'ok');
            break;
        case 'composerSet':
            this.syncPromptProperty(segmentsText(this.runtime.getState().composer.segments, true));
            break;
        case 'send':
        case 'edit':
        case 'reload':
        case 'resend': {
            if (name === 'send') {
                this.syncPromptProperty('');
            }
            // A prompt goes to the assistant: a new one, an edited one, one answered again or one written offline.
            const modes: { [runtimeEvent: string]: string } = { send: 'send', edit: 'edit', reload: 'regenerate', resend: 'resend' };
            this.trigger('messageSend', {
                text: p.text, mentions: p.mentions || [], tools: p.tools || [], attachedFiles: p.attachedFiles || 0,
                mode: modes[name as string],
                messageId: String(p.messageId || ''), conversationId: String(p.threadId || '')
            } as AssistMessageSendEventArgs);
            if (name !== 'send') {
                break;
            }
            // Ask for the notification permission on a user action (the first prompt).
            if (this.enableSystemNotifications && typeof Notification !== 'undefined' && Notification.permission === 'default') {
                try {
                    const asked: Promise<NotificationPermission> = Notification.requestPermission() as Promise<NotificationPermission>;
                    if (asked && asked.catch) {
                        asked.catch((): void => undefined);
                    }
                } catch (e) {
                    // Older browsers take a callback only; notifications stay off.
                }
            }
            break;
        }
        case 'questionAsked':
            this.announcer.say(this.t('a11y.questionAsked', { assistant: this.view().assistantName, prompt: String(p.prompt || '') }), true);
            this.notifyHidden('input');
            break;
        case 'questionAnswered':
            this.trigger('questionAnswered', { eventName: name, payload: p } as AssistEventArgs);
            break;
        case 'planUpdated':
        case 'planDecision':
            if (p.proposed) {
                this.announceInterrupt('plan', String(p.title || this.t('plan.title')), String(p.planId || ''), String(p.fromPhase || ''));
                this.notifyHidden('input');
            }
            this.trigger('planChanged', { eventName: name, payload: p } as AssistEventArgs);
            break;
        case 'agentStarted':
        case 'agentCompleted':
        case 'agentHandoff':
            this.trigger('agentActivity', { eventName: name, payload: p } as AssistEventArgs);
            break;
        case 'uiRendered':
            if (p.blocking) {
                this.announcer.say(this.t('a11y.inputNeeded', { assistant: this.view().assistantName }), true);
                this.notifyHidden('input');
            }
            break;
        case 'actionRequested':
            if (p.needsApproval) {
                // A request that interrupted a running response gets the interrupt announcement; one raised with no
                // active run (or after it already paused) keeps the action prompt the view announced before.
                if (p.fromPhase === 'streaming' || p.fromPhase === 'requesting') {
                    this.announceInterrupt('action', String(p.name || ''), String(p.actionCallId || p.name || ''), String(p.fromPhase || ''));
                } else {
                    this.announcer.say(this.t('action.approvalPrompt', { assistant: this.view().assistantName, action: String(p.name || '') }), true);
                }
                this.notifyHidden('input');
            }
            break;
        case 'uiLink':
            this.dialogs.openLink(String(p.url));
            break;
        case 'diffDecision':
            this.trigger('diffDecision', { eventName: name, payload: p } as AssistEventArgs);
            break;
        case 'threadForked': {
            const args: ConversationEventArgs = { conversationId: String(p.threadId), title: String(p.title || ''),
                sourceConversationId: String(p.sourceThreadId || ''), messageId: String(p.messageId || '') };
            this.trigger('conversationForked', args);
            this.setProperties({ activeConversationId: this.runtime.getState().activeThreadId }, true);
            break;
        }
        case 'messageQueued':
            this.trigger('messageQueued', { eventName: name, payload: p } as AssistEventArgs);
            break;
        case 'budgetExceeded':
            this.trigger('budgetExceeded', { eventName: name, payload: p } as AssistEventArgs);
            break;
        case 'temporaryChat':
            if (p.on === false && p.discarded) {
                // A temporary chat is throwaway: no confirmation and no Undo, only a note that it is gone.
                this.toaster.show(this.t('app.temporaryChatDiscarded'));
            }
            break;
        case 'voiceModeChange':
            this.trigger('voiceModeChange', { eventName: name, payload: p } as AssistEventArgs);
            break;
        case 'voiceError':
            if (p.code === 'not-allowed') {
                this.toaster.show(this.t('toast.voiceMicBlocked'), 'err');
            }
            break;
        case 'runStart':
        case 'runComplete':
        case 'runCancelled':
        case 'runError': {
            let eventName: string = '';
            if (name === 'runStart') {
                eventName = 'responseStart';
            } else if (name === 'runComplete') {
                eventName = 'responseComplete';
            } else if (name === 'runCancelled') {
                eventName = 'stopRespondingClick';
            } else {
                eventName = 'responseError';
            }
            if (name === 'runCancelled') {
                const threadId: string = String(p.threadId || '');
                const path: MessageNode[] = this.runtime.path(threadId) || [];
                let promptIndex: number = -1;
                let promptText: string = '';
                const assistantId: string = String(p.messageId || '');
                for (let index: number = 0; index < path.length; index++) {
                    if (path[index as number].role === 'user') {
                        promptIndex++;
                        promptText = messageText(path[index as number]);
                    }
                    if (path[index as number].id === assistantId && path[index as number].role !== 'user') {
                        break;
                    }
                }
                if (promptIndex < 0 && path.length) {
                    const users: MessageNode[] = path.filter((item: MessageNode): boolean => item.role === 'user');
                    promptIndex = users.length ? users.length - 1 : -1;
                    promptText = promptIndex >= 0 ? messageText(users[promptIndex as number]) : '';
                }
                const stopArgs: StopRespondingEventArgs = {
                    messageId: assistantId,
                    conversationId: threadId,
                    payload: p,
                    prompt: promptText,
                    dataIndex: promptIndex
                };
                const stopEvent: Event = p.event as Event;
                if (stopEvent) {
                    stopArgs.event = stopEvent;
                }
                this.trigger(eventName, stopArgs);
            } else {
                this.trigger(eventName, { messageId: String(p.messageId || ''), conversationId: String(p.threadId || ''), payload: p } as ResponseEventArgs);
            }
            if (name === 'runComplete') {
                this.notifyHidden('ready');
                // Provider and host responses both land in `prompts` once the answer is finished.
                this.syncPromptsArray();
            }
            break;
        }
        case 'approvalRequested':
            this.announceInterrupt('tool', String(p.toolName || p.tool || ''), String(p.toolCallId || ''), String(p.fromPhase || ''));
            this.notifyHidden('input');
            if (p.destructive) {
                const id: string = String(p.toolCallId || '');
                this.dialogs.openApproval(id, String(p.toolName || p.tool || ''), String(p.connector || ''), (decision: string): void => {
                    if (this.threadView) {
                        this.threadView.decideApproval(id, decision, true);
                    }
                });
            }
            break;
        case 'toolApproval':
            this.trigger('toolApproval', { eventName: name, payload: p } as AssistEventArgs);
            break;
        case 'feedback':
            this.trigger('responseFeedback', { eventName: name, payload: p } as AssistEventArgs);
            break;
        case 'threadCreated':
        case 'threadSwitched':
        case 'threadDeleted':
        case 'threadRenamed':
        case 'threadPinned':
        case 'threadArchived':
        case 'threadUnarchived':
        case 'threadRestored':
        case 'threadSaved': {
            const actions: { [runtimeEvent: string]: ConversationAction } = { threadCreated: 'created', threadSwitched: 'selected',
                threadDeleted: 'deleted', threadRenamed: 'renamed', threadPinned: 'pinned', threadArchived: 'archived',
                threadUnarchived: 'archived' };
            const eventName: string = actions[name as string] ? 'conversationChanged' : 'conversationSave';
            const th: ThreadState = this.runtime.getState().threads[String(p.threadId)];
            const args: ConversationEventArgs = { conversationId: String(p.threadId || ''), title: String(p.title || (th && th.title) || '') };
            if (actions[name as string]) {
                args.action = actions[name as string];
            }
            if (name === 'threadPinned') {
                args.isPinned = !!p.pinned;
            } else if (name === 'threadArchived' || name === 'threadUnarchived') {
                args.isArchived = name === 'threadArchived';
            } else if (eventName === 'conversationSave' && th) {
                args.conversation = this.conversationData(th);
            }
            if (name === 'threadSaved' && this.lastSaved[th ? th.id : ''] === JSON.stringify(args.conversation)) {
                break;
            }
            if (name === 'threadSaved' && th) {
                this.lastSaved[th.id] = JSON.stringify(args.conversation);
            }
            // Updated before the event, so handlers read the conversation that is open now.
            this.setProperties({ activeConversationId: this.runtime.getState().activeThreadId }, true);
            this.trigger(eventName, args);
            if (name === 'threadSwitched') {
                this.popovers.hideStat(true);
                this.announcer.say(this.t('a11y.paneFocused', { title: args.title }));
            }
            break;
        }
        case 'paneClosed':
            this.announcer.say(this.t('a11y.paneClosed', { title: String(p.title || '') }));
            break;
        case 'threadsCleared':
            this.lastSaved = {};
            this.setProperties({ activeConversationId: this.runtime.getState().activeThreadId }, true);
            this.trigger('conversationsCleared', {});
            break;
        case 'viewChanged':
            this.trigger('viewChange', {
                view: String(p.view || 'chat'), previousView: String(p.previousView || 'chat'),
                activeView: this.activeIndexFor(String(p.view || '')), previousActiveView: this.activeIndexFor(String(p.previousView || ''))
            } as ViewChangeEventArgs);
            break;
        case 'modelChanged':
            this.setProperties({ selectedModel: String(p.modelId || '') }, true);
            // Connectors of capabilities the provider of the new model does not support are hidden (several providers).
            this.runtime.refreshConnectors();
            this.trigger('modelChange', { eventName: name, payload: p } as AssistEventArgs);
            break;
        case 'interactionModeChanged': {
            this.setProperties({ agentModeSettings: Object.assign({}, this.agentModeSettings, {
                selectedMode: (p.agentId as string) || (p.mode as string) || 'agent'
            }) }, true);
            const builtIn: { [key: string]: { name: string; iconCss: string; description: string } } = {
                agent: { name: 'Agent', iconCss: 'e-icons e-assist-agent-icon', description: 'Execute tasks, edit files, and run commands to build, test, and ship.' },
                ask: { name: 'Ask', iconCss: 'e-icons e-assist-circle-info', description: 'Understand code, troubleshoot issues, explore concepts, and answer questions.' },
                plan: { name: 'Plan', iconCss: 'e-icons e-assist-checklist', description: 'Research and design an approach before making changes.' }
            };
            const modeId: string = String(p.mode || p.agentId || 'agent');
            const known: { name: string; iconCss: string; description: string } = builtIn[modeId as string];
            this.trigger('agentModeChange', { eventName: name, payload: {
                agentId: p.agentId || modeId,
                iconCss: p.iconCss || (known ? known.iconCss : ''),
                agentMode: p.agentMode || (known ? known.name : modeId),
                description: p.description || (known ? known.description : ''),
                instructions: p.instructions || ''
            } } as AssistEventArgs);
            break;
        }
        case 'modelRejected':
            // An id that is not in the model list: the property goes back to the model in use.
            this.setProperties({ selectedModel: this.runtime.getState().model || '' }, true);
            break;
        case 'configError':
            this.toaster.show(this.t('app.configError'), 'err');
            break;
        case 'authRequired':
            this.toaster.show(this.t('app.authRequired'), 'err');
            break;
        case 'offline':
            this.announcer.say(this.t('a11y.offline'));
            break;
        case 'online': {
            // Mentions sending only when prompts written offline (or a cut-off answer) go out now.
            const index: number = Number(p.resending || 0);
            this.toaster.show(index ? this.t('toast.backOnlineSending', { count: index }) : this.t('toast.backOnline'), 'ok');
            break;
        }
        default:
            break;
        }
        this.trigger('assistEvent', { eventName: name, payload: p } as AssistEventArgs);
    }

    /**
     * Signals, while the page is hidden, that a response is ready or needs input: tab title prefix and, with
     * `enableSystemNotifications`, a system notification.
     *
     * @param {string} kind - `ready` or `input`.
     * @returns {void}
     */
    private notifyHidden(kind: 'ready' | 'input'): void {
        if (!this.notifyOnBackgroundCompletion || typeof document === 'undefined' || !document.hidden) {
            return;
        }
        setTitleSignal(this.element.id, kind, this.t(kind === 'ready' ? 'notify.titleReady' : 'notify.titleInput'));
        if (this.enableSystemNotifications && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
                const count2: Notification = new Notification(kind === 'ready' ? this.t('notify.ready') :
                    this.t('notify.inputNeeded', { assistant: this.view().assistantName }), {
                    body: this.runtime.threadTitle(), tag: this.element.id
                });
                count2.onclick = (): void => {
                    window.focus();
                    count2.close();
                };
            } catch (e) {
                // Some browsers allow notifications only from a service worker.
            }
        }
        this.runtime.emit('backgroundNotified', { kind: kind });
    }

    private scheduleUpdate(): void {
        // Pane changes render now, so the split view matches the state before the caller continues.
        const panes: string[] = this.runtime ? (this.runtime.getState().panes || []) : [];
        if (this.renderedPanes !== panes.join('\u0001')) {
            this.renderedPanes = panes.join('\u0001');
            this.syncPanes(this.runtime.getState());
        }
        if (this.renderPending) {
            return;
        }
        this.renderPending = true;
        requestAnimationFrame((): void => {
            this.renderPending = false;
            if (!this.runtime) {
                return;
            }
            const st: RuntimeState = this.runtime.getState();
            this.syncPanes(st);
            this.syncPaneHeaders(st);
            if (this.paneGrid) {
                // Every pane, including the original one, renders from its own thread id.
                const ids: string[] = Object.keys(this.panes);
                let pi: number = 0;
                for (pi = 0; pi < ids.length; pi++) {
                    this.panes[ids[pi as number] as string].update(st);
                }
            } else if (this.threadView) {
                this.threadView.update(st);
            }
            if (this.shell) {
                this.shell.update(st);
            }
            if (this.modalTempBtn) {
                this.modalTempBtn.setAttribute('aria-pressed', String(st.temporary));
            }
            if (this.connectorsView && this.viewName === 'connectors') {
                // Re-renders only when connectors or skills changed; focus inside the view is kept.
                this.connectorsView.update(st);
            }
        });
    }

    private listen(target: EventTarget, type: string, fn: EventListener, capture?: boolean): void {
        target.addEventListener(type, fn, capture);
        this.globalHandlers.push({ target: target, type: type, fn: fn, capture: capture });
    }

    private focusInside(): boolean {
        const a: Element = document.activeElement;
        return !a || a === document.body || a === document.documentElement || this.element.contains(a) || this.portal.contains(a);
    }

    private bindGlobal(): void {
        this.listen(window, 'online', (): void => this.runtime.setOnline(true));
        this.listen(window, 'offline', (): void => this.runtime.setOnline(false));
        this.listen(document, 'visibilitychange', (): void => {
            if (!document.hidden) {
                clearTitleSignal();
            }
        });
        this.listen(document, 'keydown', (e: Event): void => this.onKeydown(e as KeyboardEvent));
        this.listen(document, 'keydown', (e: Event): void => {
            if ((e as KeyboardEvent).key === 'Escape' && this.popovers.statAnchor) {
                const element2: HTMLElement = this.popovers.statAnchor;
                const active: Element = document.activeElement;
                const inside: boolean = this.popovers.contains(active);
                const nowhere: boolean = !active || active === document.body || active === document.documentElement;
                this.popovers.hideStat(true);
                // Focus goes back to the anchor when it was in the popover or nowhere (a popover opened by hover leaves focus
                // on another control where it is); the mark tells the anchor's focus handlers not to reopen the popover.
                if (inside || nowhere) {
                    element2.setAttribute('data-assist-refocus', 'true');
                    element2.focus();
                    element2.removeAttribute('data-assist-refocus');
                }
                e.stopImmediatePropagation();
            }
        }, true);
        this.listen(document, 'mousedown', (e: Event): void => {
            if (this.popovers.statAnchor && !this.popovers.contains(e.target as Node) &&
                !this.popovers.statAnchor.contains(e.target as Node)) {
                this.popovers.hideStat(true);
            }
        }, true);
        this.listen(window, 'resize', (): void => this.menu.close(false));
        this.listen(document, 'mousedown', (): void => {
            for (const tip of this.tooltips) {
                tip.close();
            }
        }, true);
        const hasFiles: (e: DragEvent) => boolean = (e: DragEvent): boolean => {
            const types: string[] = e.dataTransfer ? Array.prototype.slice.call(e.dataTransfer.types || []) : [];
            return types.indexOf('Files') > -1 && this.enableAttachments && this.dropActive();
        };
        this.listen(window, 'dragenter', (e: Event): void => {
            if (!hasFiles(e as DragEvent)) {
                return;
            }
            e.preventDefault();
            this.dragDepth++;
            this.dropEl.hidden = false;
            this.threadView.composer.element.setAttribute('data-dragging', 'true');
        });
        this.listen(window, 'dragover', (e: Event): void => {
            if (hasFiles(e as DragEvent)) {
                e.preventDefault();
            }
        });
        this.listen(window, 'dragleave', (): void => {
            if (--this.dragDepth <= 0) {
                this.dragDepth = 0;
                this.dropEl.hidden = true;
                this.threadView.composer.element.removeAttribute('data-dragging');
            }
        });
        this.listen(window, 'drop', (e: Event): void => {
            const de: DragEvent = e as DragEvent;
            if (!de.dataTransfer || !de.dataTransfer.files || !de.dataTransfer.files.length || !this.dropActive()) {
                return;
            }
            e.preventDefault();
            this.dragDepth = 0;
            this.dropEl.hidden = true;
            this.threadView.composer.element.removeAttribute('data-dragging');
            this.runtime.composer.addAttachments(de.dataTransfer.files);
            this.threadView.composer.focus();
        });
    }

    private dropActive(): boolean {
        if (this.modalPanel) {
            return !this.modalPanel.hidden && this.viewName !== 'connectors';
        }
        return this.viewName === 'chat' && this.element.offsetParent !== null;
    }

    /**
     * Approval shortcuts. Active only while an approval is pending and focus is not in a text field.
     *
     * @param {KeyboardEvent} e - Key event.
     * @param {boolean} mod - Ctrl or Meta.
     * @param {string} k - Lower-case key.
     * @returns {boolean} True when the key was consumed.
     */
    private applyApprovalShortcut(e: KeyboardEvent, mod: boolean, k: string): boolean {
        const pending: { kind: string; id: string; destructive: boolean } = this.pendingApproval();
        if (!pending || !this.threadView) {
            return false;
        }
        if (mod && e.shiftKey && k === 'a') {
            e.preventDefault();
            if (pending.destructive && this.dialogs.isOpen('approval')) {
                const deny: HTMLElement = this.element.querySelector('.e-dialog [data-decision="deny"]') as HTMLElement;
                if (deny) {
                    deny.focus();
                }
            } else {
                this.threadView.focusApproval(pending.id);
            }
            return true;
        }
        if (mod || e.altKey) {
            return false;
        }
        if (k === 'a' && !e.shiftKey) {
            e.preventDefault();
            if (pending.kind === 'tool') {
                this.threadView.decideApproval(pending.id, 'allow_once', pending.destructive && this.dialogs.isOpen('approval'));
            } else if (pending.kind === 'plan') {
                this.runtime.thread.decidePlan(pending.id, { approved: true });
            }
            return true;
        }
        if (k === 'a' && e.shiftKey) {
            e.preventDefault();
            if (pending.kind === 'tool') {
                this.threadView.decideApproval(pending.id, 'always_allow', pending.destructive && this.dialogs.isOpen('approval'));
            }
            return true;
        }
        if (k === 'd') {
            e.preventDefault();
            if (pending.kind === 'tool') {
                this.threadView.decideApproval(pending.id, 'deny', true);
            } else if (pending.kind === 'plan') {
                const reject: HTMLElement = this.threadView.element.querySelector('[data-assist-action="plan-reject"][data-id="' + pending.id + '"]') as HTMLElement;
                if (reject) {
                    reject.click();
                }
            }
            return true;
        }
        if (k === 'e' && pending.kind === 'tool' && !pending.destructive) {
            e.preventDefault();
            const edit: HTMLElement = this.threadView.element.querySelector('[data-assist-action="edit-args"][data-id="' + pending.id + '"]') as HTMLElement;
            if (edit) {
                edit.click();
            }
            return true;
        }
        return false;
    }

    private pendingApproval(): { kind: string; id: string; destructive: boolean } {
        const run: { phase?: string; pendingApprovalToolCallId?: string; pendingInputId?: string } = this.runtime.getState().run;
        if (!run) {
            return null;
        }
        if (run.phase === 'awaiting_approval' && run.pendingApprovalToolCallId) {
            const id: string = run.pendingApprovalToolCallId;
            const card: HTMLElement = this.threadView ? this.threadView.element.querySelector('.e-assist-tool[data-tool-call-id="' + id + '"]') as HTMLElement : null;
            return { kind: 'tool', id: id, destructive: !!(card && card.getAttribute('data-destructive') === 'true') };
        }
        if (run.phase === 'awaiting_plan' && run.pendingInputId) {
            return { kind: 'plan', id: run.pendingInputId, destructive: false };
        }
        return null;
    }

    private onKeydown(e: KeyboardEvent): void {
        if (!this.focusInside() || (this.modalPanel && this.modalPanel.hidden && e.key !== 'Escape')) {
            return;
        }
        const mod: boolean = e.ctrlKey || e.metaKey;
        const text: string = (e.key || '').toLowerCase();
        const target: HTMLElement = e.target as HTMLElement;
        const typing: boolean = !!(target && target.closest && target.closest('input, textarea, [contenteditable="true"]'));
        const rt: Runtime = this.runtime;
        if (mod && e.shiftKey && text === 'o') {
            e.preventDefault();
            this.newChat();
        } else if (mod && !e.shiftKey && text === 'k' && this.shell) {
            e.preventDefault();
            this.dialogs.openSearch();
        } else if (mod && e.shiftKey && text === 's' && this.shell) {
            e.preventDefault();
            // Same breakpoint as the layout: the control's width decides between the docked sidebar and the drawer.
            if (this.shell.isDocked) {
                this.shell.toggleSidebar();
            } else {
                this.shell.openDrawer();
            }
        } else if (mod && e.shiftKey && text === 'c') {
            const path: MessageNode[] = rt.path();
            for (let index: number = path.length - 1; index >= 0; index--) {
                if (path[index as number].role === 'assistant') {
                    e.preventDefault();
                    this.ctx.copy(messageText(path[index as number]), this.t('code.copied'));
                    return;
                }
            }
            e.preventDefault();
            this.toaster.show(this.t('toast.nothingToCopy'));
        } else if (mod && e.key === 'ArrowDown') {
            e.preventDefault();
            this.threadView.scroll.jump();
        } else if (e.shiftKey && e.key === 'Escape') {
            e.preventDefault();
            this.threadView.composer.focus();
        } else if (e.key === 'Escape') {
            if (this.menu.isOpen || e.defaultPrevented) {
                return;
            }
            if (this.drawers.closeAll()) {
                return;
            }
            if (this.shell && this.shell.closeDrawer()) {
                return;
            }
            if (this.modalPanel && !this.modalPanel.hidden && !typing) {
                this.closeModal();
                return;
            }
            // A destructive approval dialog consumes Escape without a decision and without stopping the run.
            if (this.dialogs && this.dialogs.isOpen('approval')) {
                return;
            }
            // Only a response of the open conversation (one running in another conversation is stopped there).
            if (rt.isRunning() && !typing && rt.getState().run.threadId === rt.getState().activeThreadId) {
                rt.thread.cancelRun();
            }
        } else if (!typing && this.applyApprovalShortcut(e, mod, text)) {
            return;
        } else if (e.key === '?' && !typing && this.shell) {
            e.preventDefault();
            this.dialogs.openShortcuts();
        }
    }

    /**
     * Handles property changes.
     *
     * @param {AIAssistViewModel} newProp - New properties.
     * @param {AIAssistViewModel} oldProp - Old properties.
     * @returns {void}
     * @private
     */
    /**
     * Updates existing prompt avatars when `promptIconCss` changes, matching hotfix `updateIcons`.
     *
     * @param {string} newCss - New prompt icon classes.
     * @returns {void}
     */
    private updatePromptIcons(newCss: string): void {
        if (!this.element) {
            return;
        }
        const elements: NodeListOf<Element> = this.element.querySelectorAll('.e-prompt-icon');
        const classes: string = ('e-prompt-icon e-icons ' + (newCss || '')).trim();
        for (let index: number = 0; index < elements.length; index++) {
            const iconElement: Element = elements[index as number];
            removeClass([iconElement], iconElement.classList.toString().trim().split(' '));
            addClass([iconElement], classes.split(' '));
        }
    }

    public onPropertyChanged(newProp: AIAssistViewModel, oldProp?: AIAssistViewModel): void {
        let rebuild: boolean = false;
        let refresh: boolean = false;
        let settingsChanged: boolean = false;
        let listedChanged: boolean = false;
        for (const prop of Object.keys(newProp)) {
            switch (prop) {
            case 'serverUrl':
            case 'provider':
            case 'providers':
            case 'conversationStorage':
            case 'persistenceAdapter':
            case 'layout':
            case 'views':
            case 'enableRtl':
                rebuild = true;
                break;
            case 'locale':
                this.l10n = new L10n('aiassistview', AGENT_DEFAULT_STRINGS, this.locale);
                rebuild = true;
                break;
            case 'assistantIcon':
                // The icon is drawn in the shell, the popup header and every response: rebuild.
                rebuild = true;
                break;
            case 'user':
                // The sidebar's user button is part of the shell: rebuild with the new user.
                this.runtime.update(this.hostConfig());
                rebuild = true;
                break;
            case 'models':
            case 'connectors':
            case 'skills':
            case 'composerTools':
            case 'trustedLinkDomains':
            case 'allowCustomConnectors':
            case 'assistantName':
            case 'promptSuggestions':
            case 'promptSuggestionsHeader':
            case 'promptSuggestionItemTemplate':
            case 'agents':
            case 'budgetSettings':
                this.runtime.update(this.hostConfig());
                refresh = true;
                break;
            case 'instructions':
            case 'tools':
            case 'subAgents':
            case 'mcpServers':
            case 'askUser':
            case 'planning':
            case 'generativeUi':
            case 'steering':
            case 'maxToolRounds':
            case 'temperature':
            case 'maxTokens':
            case 'reasoning':
            case 'topK':
            case 'reasoningEffort':
            case 'webSearch':
            case 'imageGeneration':
            case 'followUpSuggestions':
                // The next request carries the new values; no rebuild. Connectors and agents of the provider follow them.
                settingsChanged = true;
                listedChanged = listedChanged || ['tools', 'subAgents', 'mcpServers', 'webSearch', 'imageGeneration'].indexOf(prop) > -1;
                refresh = true;
                break;
            case 'enablePermissionMode':
                this.runtime.setPermissionModeEnabled(this.enablePermissionMode);
                if (this.threadView) {
                    this.threadView.refresh();
                }
                refresh = true;
                break;
            case 'allowMessageQueue':
                this.runtime.setOptions({ allowQueue: this.allowMessageQueue });
                refresh = true;
                break;
            case 'attachmentSettings':
            case 'promptMaxLength':
                // Validation, the upload URL, the file picker and the drop overlay follow the new settings.
                this.runtime.update(this.hostConfig());
                this.runtime.setOptions({ upload: this.uploader() });
                this.renderDropOverlay();
                refresh = true;
                break;
            case 'contextWindowSettings':
                refresh = true;
                break;
            case 'voiceSettings':
                // The voice button and session are created with the prompt input.
                rebuild = true;
                break;
            case 'enableSystemNotifications':
                break;
            case 'getAuthToken':
                // Read before every request (`resolveTransport` or an attachment request).
                break;
            case 'connectivityCheck':
                this.runtime.setOptions({
                    checkConnection: this.connectivityCheck ?
                        (): Promise<boolean> => this.connectivityCheck() : undefined
                });
                break;
            case 'agentModeSettings': {
                const child: { properties: AgentModeSettingsModel } =
                    this.agentModeSettings as unknown as { properties: AgentModeSettingsModel };
                const stored: AgentModeSettingsModel = child.properties || {};
                const incoming: AgentModeSettingsModel = Object.assign({}, newProp.agentModeSettings || {}, stored);
                this.pendingMode = Object.assign({}, this.agentModeSettings, incoming);
                (this.agentModeSettings as { properties: AgentModeSettingsModel }).properties =
                    Object.assign({}, (this.agentModeSettings as { properties: AgentModeSettingsModel }).properties, this.pendingMode);
                this.runtime.update(this.hostConfig());
                // The runtime raises agentModeChange when the mode changes, and the composer repaints the mode button
                // from the runtime state on refresh.
                this.applySelectedMode(false);
                if (this.threadView) {
                    this.threadView.refresh();
                }
                refresh = true;
                break;
            }
            case 'selectedModel':
                // Unknown ids are refused (the property goes back); during a response the model applies when it ends.
                if (this.selectedModel && this.selectedModel !== this.runtime.getState().model) {
                    this.runtime.model.set(this.selectedModel);
                }
                break;
            case 'prompts':
            case 'conversationHistory':
                this.seed(prop);
                refresh = true;
                break;
            case 'activeConversationId':
                if (this.activeConversationId && this.activeConversationId !== this.runtime.getState().activeThreadId) {
                    if (this.drawers) {
                        this.drawers.closeAll();
                    }
                    this.runtime.threads.switchTo(this.activeConversationId);
                }
                break;
            case 'activeView':
                this.setView(this.viewForActiveIndex(this.activeView));
                break;
            case 'redactSensitiveData':
                this.runtime.setOptions({ redactSensitiveData: this.redactSensitiveData });
                refresh = true;
                break;
            case 'clientActions':
                this.runtime.setOptions({ actions: this.clientActions || {} });
                break;
            case 'libraryLoaders':
                rebuild = true;
                break;
            case 'width':
            case 'height':
            case 'cssClass':
            case 'showResponseAvatar':
            case 'autoHideMessageToolbar':
                if (prop === 'cssClass' && oldProp && oldProp.cssClass) {
                    for (const child2 of oldProp.cssClass.split(' ')) {
                        if (child2) {
                            this.element.classList.remove(child2);
                        }
                    }
                }
                this.setRootAttributes();
                this.syncPortal();
                break;
            case 'toolbarSettings':
                if (newProp.toolbarSettings && Object.prototype.hasOwnProperty.call(newProp.toolbarSettings, 'items')) {
                    this.headerItemsSet = true;
                }
                rebuild = true;
                break;
            case 'showConversationHistory':
            case 'showHeader':
            case 'allowConversationExport':
            case 'allowTemporaryChat':
            case 'enableAttachments':
            case 'speechToTextSettings':
                rebuild = true;
                break;
            case 'promptPlaceholder':
            case 'footerToolbarSettings':
            case 'showClearButton':
            case 'footerTemplate':
                rebuild = true;
                break;
            case 'enableScrollToBottom':
                Object.keys(this.panes).forEach((id: string): void => { this.panes[id as string].scroll.updateIndicator(true); });
                break;
            case 'promptIconCss':
                this.updatePromptIcons(newProp.promptIconCss);
                if (this.threadView) {
                    this.threadView.refresh();
                }
                break;
            case 'prompt':
                this.applyPrompt(this.prompt, true);
                // onPropertyChanged runs before the browser paints the new input, so focus on the next frame.
                if (this.threadView && this.threadView.composer) {
                    const focusInput: () => void = (): void => {
                        if (this.threadView && this.threadView.composer) {
                            this.threadView.composer.focus();
                        }
                    };
                    if (typeof requestAnimationFrame === 'function') {
                        requestAnimationFrame(focusInput);
                    } else {
                        setTimeout(focusInput, 0);
                    }
                }
                break;
            default:
                refresh = true;
                break;
            }
        }
        if (rebuild) {
            this.teardown(false);
            this.render();
            return;
        }
        if (settingsChanged) {
            this.applyProviderSettings(listedChanged);
        }
        if (refresh && this.threadView) {
            this.threadView.refresh();
            if (this.shell) {
                this.shell.update(this.runtime.getState());
            }
        }
    }

    /**
     * Applies a change of the provider settings set on the view: the transport lists its connectors and agents with them,
     * and the next request carries them.
     *
     * @param {boolean} reload - A setting that the provider lists (tools, sub-agents, MCP servers, built-in tools) changed.
     * @returns {void}
     */
    private applyProviderSettings(reload: boolean): void {
        const tr: Transport = this.activeTransport;
        if (tr && tr.setSettings) {
            tr.setSettings(this.providerSettings() || null);
        }
        if (!this.runtime) {
            return;
        }
        this.runtime.update(this.hostConfig());
        if (reload && tr && tr.setSettings) {
            // Connectors and agents of the provider depend on the settings: ask for its configuration again.
            this.runtime.reloadConfig();
        }
    }

    private teardown(full: boolean): void {
        // A running response stops while the events are still connected, so `stopRespondingClick` fires (reason `rebuild` or
        // `destroy`) and the partial answer is saved.
        if (this.runtime && this.runtime.isRunning()) {
            this.runtime.thread.cancelRun(full ? 'destroy' : 'rebuild');
        }
        for (const userNode of this.unsubs) {
            userNode();
        }
        this.unsubs = [];
        for (const group of this.globalHandlers) {
            group.target.removeEventListener(group.type, group.fn, group.capture);
        }
        this.globalHandlers = [];
        if (this.darkObserver) {
            this.darkObserver.disconnect();
            this.darkObserver = null;
        }
        if (window.speechSynthesis && this.runtime && this.runtime.getState().speakingId) {
            window.speechSynthesis.cancel();
        }
        if (this.runtime) {
            this.runtime.dispose();
            this.runtime = null;
        }
        // The transport belongs to the runtime just disposed (a rebuild resolves a new one); drop files the composite keeps.
        if (this.activeTransport instanceof CompositeTransport) {
            this.activeTransport.dispose();
        }
        this.activeTransport = null;
        this.hostTransport = null;
        for (const tip of this.tooltips) {
            tip.destroy();
        }
        this.tooltips = [];
        const parts: { destroy: () => void }[] = [];
        for (const id of Object.keys(this.panes)) {
            parts.push(this.panes[id as string]);
        }
        if (this.threadView && parts.indexOf(this.threadView) < 0) {
            parts.push(this.threadView);
        }
        parts.push(this.shell, this.connectorsView, this.menu, this.toaster, this.dialogs, this.drawers, this.popovers, this.hydrator);
        for (const part of parts) {
            if (part) {
                part.destroy();
            }
        }
        this.panes = {};
        this.paneGrid = null;
        this.threadView = null;
        this.shell = null;
        this.connectorsView = null;
        this.customViews = {};
        this.viewName = 'chat';
        this.modalPanel = null;
        this.modalTempBtn = null;
        this.launcher = null;
        if (this.portal && this.portal.parentNode) {
            this.portal.parentNode.removeChild(this.portal);
        }
        this.portal = null;
        clearTitleSignal(this.element.id);
        this.clearTemplate();
        this.element.innerHTML = '';
        if (full) {
            this.element.classList.remove('e-assist-root');
            for (const a of ['data-assist-layout', 'data-assist-avatars', 'data-assist-auto-hide', 'dir', 'style']) {
                this.element.removeAttribute(a);
            }
        }
    }

    /**
     * Destroys the component: aborts the active run, removes listeners and child controls.
     *
     * @returns {void}
     */
    /**
     * Shows one thread view per open pane. One pane keeps the plain chat DOM; a second pane builds the split grid.
     *
     * @param {RuntimeState} st - Current state.
     * @returns {void}
     */
    private syncPanes(st: RuntimeState): void {
        if (!this.chatSection) {
            return;
        }
        const ids: string[] = st.panes && st.panes.length ? st.panes : [st.activeThreadId];
        if (ids.length < 2) {
            this.singlePaneThreadId = ids[0];
            this.collapseSplit(ids[0]);
            return;
        }
        if (!this.paneGrid && this.threadView) {
            // The open conversation becomes the first pane. Its thread view stays the same node.
            const previousView: ThreadView = this.threadView;
            const firstId: string = this.singlePaneThreadId || previousView.threadId || ids[0];
            previousView.threadId = firstId;
            this.panes = {};
            this.panes[firstId as string] = previousView;
            this.threadView = null;
        }
        if (this.shell) {
            this.shell.setSplitView(true);
        }
        this.ensureSplit(ids);
        this.singlePaneThreadId = null;
        const known: { [id: string]: boolean } = {};
        let index: number = 0;
        for (index = 0; index < ids.length; index++) {
            const id: string = ids[index as number];
            known[id as string] = true;
            if (!this.panes[id as string]) {
                this.panes[id as string] = this.paneView(id);
            }
        }
        const open: string[] = Object.keys(this.panes);
        for (index = 0; index < open.length; index++) {
            const id: string = open[index as number];
            if (!known[id as string]) {
                const view: ThreadView = this.panes[id as string];
                const pane: HTMLElement = view.element.parentElement;
                view.destroy();
                if (view.element.parentElement) {
                    view.element.parentElement.removeChild(view.element);
                }
                if (pane && pane.parentElement === this.paneGrid) {
                    pane.parentElement.removeChild(pane);
                }
                delete this.panes[id as string];
            }
        }
        this.threadView = this.panes[st.activeThreadId as string] || this.threadView;
        this.paneGrid.setAttribute('data-panes', String(ids.length));
        for (index = 0; index < ids.length; index++) {
            const view: ThreadView = this.panes[ids[index as number] as string];
            view.threadId = ids[index as number];
            const pane: HTMLElement = view.element.parentElement;
            const hasPaneCard: boolean = !!pane && pane.parentElement === this.paneGrid &&
                pane.classList.contains('e-assist-split-pane') &&
                pane.getAttribute('data-pane') === ids[index as number] &&
                !!pane.querySelector('.e-assist-header .e-assist-header-title') &&
                !!pane.querySelector('.e-assist-header [data-assist-action="close-pane"]');
            if (!hasPaneCard) {
                if (pane && pane.parentElement === this.paneGrid && pane.classList.contains('e-assist-split-pane')) {
                    this.paneGrid.removeChild(pane);
                }
                this.paneGrid.appendChild(this.paneCard(ids[index as number], view));
            }
            const currentPane: HTMLElement = view.element.parentElement;
            currentPane.hidden = false;
            currentPane.setAttribute('data-split-focus', ids[index as number] === st.activeThreadId ? 'true' : 'false');
            const current: HTMLElement = this.paneGrid.children[index as number] as HTMLElement;
            if (current !== currentPane) {
                this.paneGrid.insertBefore(currentPane, current || null);
            }
        }
        this.syncPaneHeaders(st);
    }

    /**
     * Builds the split grid the first time a second pane opens, creating each pane fresh.
     *
     * @param {string[]} ids - Open pane ids.
     * @returns {void}
     */
    private ensureSplit(ids: string[]): void {
        if (this.paneGrid) {
            return;
        }
        this.paneGrid = h('div', 'e-assist-split', { 'data-panes': String(ids.length) });
        this.chatSection.appendChild(this.paneGrid);
        let index2: number = 0;
        for (index2 = 0; index2 < ids.length; index2++) {
            const id: string = ids[index2 as number];
            if (!this.panes[id as string]) {
                this.panes[id as string] = this.paneView(id);
            }
            const view: ThreadView = this.panes[id as string];
            const pane: HTMLElement = view.element.parentElement;
            if (!pane || !pane.classList.contains('e-assist-split-pane') || pane.getAttribute('data-pane') !== id) {
                this.paneGrid.appendChild(this.paneCard(id, view));
            }
        }
    }

    /**
     * Returns to the plain chat DOM when the last extra pane closes.
     *
     * @param {string} id - The conversation that stays open.
     * @returns {void}
     */
    private collapseSplit(id: string): void {
        const keep: ThreadView = (id && this.panes[id as string]) || this.threadView;
        const gone: string[] = Object.keys(this.panes);
        let index3: number = 0;
        for (index3 = 0; index3 < gone.length; index3++) {
            const pid: string = gone[index3 as number];
            if (this.panes[pid as string] !== keep) {
                const view: ThreadView = this.panes[pid as string];
                view.destroy();
                if (view.element.parentElement) {
                    view.element.parentElement.removeChild(view.element);
                }
            }
        }
        const nextPanes: { [paneId: string]: ThreadView } = {};
        if (keep) {
            keep.threadId = null;
            nextPanes[id as string] = keep;
            this.threadView = keep;
        }
        this.panes = nextPanes;
        if (this.paneGrid && this.paneGrid.parentElement) {
            this.paneGrid.parentElement.removeChild(this.paneGrid);
        }
        this.paneGrid = null;
        if (keep && this.chatSection && keep.element.parentElement !== this.chatSection) {
            this.chatSection.appendChild(keep.element);
        }
        if (this.shell) {
            this.shell.setSplitView(false);
        }
    }

    /**
     * A thread view bound to one conversation.
     *
     * @param {string} id - Conversation id.
     * @returns {ThreadView} The view.
     */
    private paneView(id: string): ThreadView {
        const view: ThreadView = new ThreadView(this.ctx, this.menu);
        view.threadId = id;
        view.update(this.runtime.getState(), true);
        return view;
    }

    /**
     * Pane card: the same header as the main chat (title menu, toolbar) plus the conversation.
     *
     * @param {string} id - Conversation id.
     * @param {ThreadView} view - The conversation.
     * @returns {HTMLElement} Pane element.
     */
    private paneCard(id: string, view: ThreadView): HTMLElement {
        const pane: HTMLElement = h('div', 'e-assist-split-pane', { 'data-pane': id });
        if (this.paneGrid && this.paneGrid.childElementCount) {
            pane.setAttribute('data-entering', 'true');
            requestAnimationFrame((): void => {
                requestAnimationFrame((): void => pane.removeAttribute('data-entering'));
            });
        }
        const st: RuntimeState = this.runtime.getState();
        const th: ThreadState = st.threads[id as string];
        const title: HTMLElement = h('span', 'e-assist-header-title-text', null, [th ? this.runtime.threadTitle(th) : '']);
        const titleBtn: HTMLElement = h('button', 'e-assist-header-title', {
            type: 'button', 'data-assist-action': 'title-menu', 'aria-haspopup': 'menu', 'aria-expanded': 'false'
        }, [title, icon('chevron-down', 'sm')]);
        const openThisPane: () => void = (): void => {
            if (this.runtime.getState().activeThreadId !== id) {
                this.runtime.focusPane(id);
            }
        };
        titleBtn.addEventListener('click', (ev: MouseEvent): void => {
            ev.stopPropagation();
            openThisPane();
            this.shell.openThreadMenu(titleBtn, id);
        });
        const close: HTMLElement = iconButton('close', this.t('threadList.closePane'), { 'data-assist-action': 'close-pane' });
        close.addEventListener('pointerdown', (ev: PointerEvent): void => {
            ev.preventDefault();
            ev.stopPropagation();
        });
        close.addEventListener('click', (ev: MouseEvent): void => {
            ev.stopPropagation();
            this.runtime.closePane(id);
        });
        const tools: HTMLElement[] = [h('span', 'e-assist-grow')];
        if (this.view().showTemporaryChat) {
            const temp: HTMLElement = iconButton('temporary-chat', this.t('app.temporaryChat'), { 'data-assist-action': 'temporary', 'aria-pressed': 'false' });
            temp.addEventListener('click', (ev: MouseEvent): void => {
                ev.stopPropagation();
                openThisPane();
                this.drawers.closeAll();
                this.runtime.threads.setTemporary(!this.runtime.getState().temporary);
            });
            tools.push(temp);
        }
        if (this.view().showExportMenu) {
            const exp: HTMLElement = iconButton('export', this.t('app.export'), { 'data-assist-action': 'export', 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
            exp.addEventListener('click', (ev: MouseEvent): void => {
                ev.stopPropagation();
                openThisPane();
                openExportMenu(this.ctx, this.menu, exp);
            });
            tools.push(exp);
        }
        tools.push(close);
        const header: HTMLElement = h('header', 'e-assist-header', null, [titleBtn].concat(tools));
        pane.addEventListener('pointerdown', (ev: PointerEvent): void => {
            if (!(ev.target as HTMLElement).closest('button, a, input, textarea, [data-assist-action]')) {
                openThisPane();
            }
        });
        pane.addEventListener('focusin', (): void => openThisPane());
        pane.appendChild(header);
        pane.appendChild(view.element);
        return pane;
    }

    /**
     * Refreshes the title of every pane card from its conversation.
     *
     * @param {RuntimeState} st - Current state.
     * @returns {void}
     */
    private syncPaneHeaders(st: RuntimeState): void {
        if (!this.paneGrid) {
            return;
        }
        const cards: HTMLElement[] = Array.prototype.slice.call(this.paneGrid.querySelectorAll('.e-assist-split-pane'));
        let index: number = 0;
        for (index = 0; index < cards.length; index++) {
            const card: HTMLElement = cards[index as number];
            const paneId: string = card.getAttribute('data-pane');
            const th: ThreadState = paneId ? st.threads[paneId as string] : null;
            const header: HTMLElement = card.firstElementChild as HTMLElement;
            const text: HTMLElement = header ? header.querySelector('.e-assist-header-title-text') as HTMLElement : null;
            const title: string = th ? this.runtime.threadTitle(th) : '';
            if (text && text.textContent !== title) {
                text.textContent = title;
            }
        }
    }

    /**
     * Opens a history-list chat beside the pane where its row is dropped.
     *
     * @param {HTMLElement} grid - Pane grid, or the single chat before a split exists.
     * @returns {void}
     */
    private bindSplitDrop(grid: HTMLElement): void {
        const highlight: HTMLElement = h('div', 'e-assist-split-drop', { 'data-edge': '', 'aria-hidden': 'true', hidden: true }, [
            h('span', 'e-assist-split-drop-label', null, [this.t('threadList.splitView')])
        ]);
        const surface: () => HTMLElement = (): HTMLElement => this.chatSection;
        const over: { edge: 'left' | 'right' | 'bottom'; before: string; place: 'before' | 'after' } = {
            edge: 'right', before: null, place: 'after'
        };
        const hide: () => void = (): void => {
            highlight.hidden = true;
            over.edge = 'right';
            over.before = null;
            over.place = 'after';
        };
        grid.addEventListener('dragover', (e: DragEvent): void => {
            const transfer: DataTransfer = e.dataTransfer;
            if (!transfer || !transfer.types || transfer.types.indexOf('text/plain') < 0) {
                return;
            }
            e.preventDefault();
            const dropSurface: HTMLElement = surface();
            if (highlight.parentElement !== dropSurface) {
                dropSurface.appendChild(highlight);
            }
            const surfaceBox: ClientRect = dropSurface.getBoundingClientRect();
            const paneIds: string[] = (this.runtime.getState().panes || [this.runtime.getState().activeThreadId]).slice();
            if (this.paneGrid && paneIds.length >= 3) {
                const gridBox: ClientRect = this.paneGrid.getBoundingClientRect();
                const bottomHeight: number = gridBox.height / 2;
                if (paneIds.length === 3 || e.clientY >= gridBox.bottom - bottomHeight) {
                    over.edge = 'bottom';
                    over.before = null;
                    over.place = 'after';
                    highlight.hidden = false;
                    highlight.setAttribute('data-edge', over.edge);
                    highlight.style.left = (gridBox.left - surfaceBox.left) + 'px';
                    highlight.style.top = (gridBox.bottom - surfaceBox.top - bottomHeight) + 'px';
                    highlight.style.width = gridBox.width + 'px';
                    highlight.style.height = bottomHeight + 'px';
                    return;
                }
            }
            let targetBox: ClientRect = surfaceBox;
            let rowIds: string[] = paneIds;
            if (this.paneGrid && this.paneGrid.childElementCount) {
                const cards: HTMLElement[] = Array.prototype.slice.call(this.paneGrid.querySelectorAll('.e-assist-split-pane'));
                const rows: { top: number; bottom: number; left: number; right: number; items: { id: string; left: number }[] }[] = [];
                let index: number;
                for (index = 0; index < cards.length; index++) {
                    const card: HTMLElement = cards[index as number];
                    const rect: ClientRect = card.getBoundingClientRect();
                    let row: { top: number; bottom: number; left: number; right: number; items: { id: string; left: number }[] } = null;
                    let index2: number;
                    for (index2 = 0; index2 < rows.length; index2++) {
                        if (Math.abs(rows[index2 as number].top - rect.top) < 1) {
                            row = rows[index2 as number];
                            break;
                        }
                    }
                    if (!row) {
                        row = { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, items: [] };
                        rows.push(row);
                    }
                    row.top = Math.min(row.top, rect.top);
                    row.bottom = Math.max(row.bottom, rect.bottom);
                    row.left = Math.min(row.left, rect.left);
                    row.right = Math.max(row.right, rect.right);
                    row.items.push({ id: card.getAttribute('data-pane'), left: rect.left });
                }
                if (rows.length) {
                    const target: HTMLElement = e.target as HTMLElement;
                    const pane: HTMLElement = target && target.closest ? target.closest('.e-assist-split-pane') as HTMLElement : null;
                    let selected: typeof rows[0] = null;
                    if (pane && this.paneGrid.contains(pane)) {
                        const paneTop: number = pane.getBoundingClientRect().top;
                        for (index = 0; index < rows.length; index++) {
                            if (Math.abs(rows[index as number].top - paneTop) < 1) {
                                selected = rows[index as number];
                                break;
                            }
                        }
                    }
                    if (!selected) {
                        let distance: number = Number.MAX_VALUE;
                        for (index = 0; index < rows.length; index++) {
                            const candidate: typeof rows[0] = rows[index as number];
                            const nextDistance: number = e.clientY < candidate.top ? candidate.top - e.clientY :
                                e.clientY > candidate.bottom ? e.clientY - candidate.bottom : 0;
                            if (nextDistance < distance) {
                                selected = candidate;
                                distance = nextDistance;
                            }
                        }
                    }
                    selected.items.sort((a: { id: string; left: number }, b: { id: string; left: number }): number => a.left - b.left);
                    targetBox = {
                        left: selected.left, top: selected.top, right: selected.right, bottom: selected.bottom,
                        width: selected.right - selected.left, height: selected.bottom - selected.top
                    } as ClientRect;
                    rowIds = selected.items.map((item: { id: string; left: number }): string => item.id);
                }
            }
            const x: number = (e.clientX - targetBox.left) / (targetBox.width || 1);
            over.edge = x < 0.5 ? 'left' : 'right';
            over.before = over.edge === 'left' ? rowIds[0] : rowIds[rowIds.length - 1];
            over.place = over.edge === 'left' ? 'before' : 'after';
            highlight.hidden = false;
            highlight.setAttribute('data-edge', over.edge);
            highlight.style.left = (targetBox.left - surfaceBox.left + (over.edge === 'right' ? targetBox.width / 2 : 0)) + 'px';
            highlight.style.top = (targetBox.top - surfaceBox.top) + 'px';
            highlight.style.width = (targetBox.width / 2) + 'px';
            highlight.style.height = targetBox.height + 'px';
        });
        grid.addEventListener('dragleave', (e: DragEvent): void => {
            if (!surface().contains(e.relatedTarget as Node)) {
                hide();
            }
        });
        grid.addEventListener('drop', (e: DragEvent): void => {
            const transfer: DataTransfer = e.dataTransfer;
            const id: string = transfer ? transfer.getData('text/plain') : '';
            const state: RuntimeState = this.runtime.getState();
            const existingId: string = state.panes && state.panes.length ? state.panes[0] :
                this.singlePaneThreadId || state.activeThreadId;
            const panes: string[] = state.panes && state.panes.length ? state.panes : (existingId ? [existingId] : []);
            const edge: 'left' | 'right' | 'bottom' = over.edge;
            const beside: string = edge === 'bottom' ? undefined : over.before && panes.indexOf(over.before) >= 0 ? over.before :
                edge === 'left' ? panes[0] : panes[panes.length - 1];
            const place: 'before' | 'after' = over.place;
            hide();
            if (id && this.runtime.getState().threads[id as string]) {
                e.preventDefault();
                if (!this.runtime.openPane(id, beside, place)) {
                    this.toaster.show(this.t('threadList.splitViewFull'));
                }
            }
        });
    }

    public destroy(): void {
        this.registeredTools.clear();
        this.teardown(true);
        super.destroy();
    }
}
