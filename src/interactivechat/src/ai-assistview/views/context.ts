/**
 * Context shared by every view (docs/ai-assistview/02-architecture.md §3).
 */
import { Runtime } from '../core/runtime';
import { MarkdownHydrator } from '../dom/hydrate';
import { VoiceOptions } from '../dom/voice';
import { Source, MessageNode, ToolPart, UiPart, Info, FilePart, Attachment } from '../core/types';
import { ContextSettings } from '../core/usage';
import { ToolbarItemModel, ToolbarSettingsModel } from '../../interactive-chat-base/interactive-chat-base-model';
import { AssistToolbarItemModel } from '../ai-assistview-model';
import { ToolbarItemClickedEventArgs } from '../../interactive-chat-base/interactive-chat-base';

/**
 * Header toolbar settings the shell can render without depending on AIAssistView.
 * `itemClicked` is called with the component as `this` when the shell was given an owner.
 */
export interface HeaderToolbarSettings {
    items?: ToolbarSettingsModel['items'];
    itemClicked?: (this: Object, args: ToolbarItemClickedEventArgs) => void;
}

export type Translate = (key: string, args?: { [key: string]: string | number }) => string;

/** View flags resolved from AIAssistView properties. */
export interface ViewOptions {
    layout: 'Full' | 'Embedded' | 'Modal';
    assistantName: string;
    /** Assistant mark: image URL or icon CSS classes ('' for the default sparkle). */
    assistantIcon: string;
    userName: string;
    userInitials: string;
    userSubtitle: string;
    /** Sidebar user mark: image URL or icon CSS classes ('' for initials). */
    userIcon: string;
    /** Prompter avatar classes (`promptIconCss`). Empty renders no prompt icon. */
    promptIconCss?: string;
    showAvatars: boolean;
    showReasoning: boolean;
    showToolCalls: boolean;
    showInlineCitations: boolean;
    showSuggestions: boolean;
    /** Heading above starter prompts; empty or omitted when none should be shown. */
    suggestionsHeader?: string;
    /** True when `promptSuggestionItemTemplate` should replace the built-in starter buttons. */
    suggestionItemTemplate?: boolean;
    /** Changes when the suggestion template value changes, so starters re-render. */
    suggestionTemplateStamp?: string;
    showResponseDetails: boolean;
    showContextUsage: boolean;
    showFeedback: boolean;
    showDisclaimer: boolean;
    showSidebar: boolean;
    showHeader: boolean;
    showExportMenu: boolean;
    showTemporaryChat: boolean;
    autoHideActionBar: boolean;
    redactSensitiveData: boolean;
    confirmExternalLinks: boolean;
    enableAttachments: boolean;
    /** False hides the scroll-to-latest button and stops its indicator from updating. */
    enableScrollToBottom?: boolean;
    enableDictation: boolean;
    /** Configured speech-to-text settings (`speechToTextSettings`). */
    speechToText?: {
        allowInterimResults?: boolean;
        disabled?: boolean;
        showTooltip?: boolean;
        cssClass?: string;
        buttonSettings?: {
            content?: string;
            stopContent?: string;
            iconCss?: string;
            stopIconCss?: string;
            iconPosition?: string;
            isPrimary?: boolean;
        };
        tooltipSettings?: {
            content?: string;
            stopContent?: string;
            position?: string;
        };
    };
    placeholder: string;
    /** Prompt footer toolbar position: Bottom (default, input on its own row) or Inline (one row until content needs two). */
    toolbarPosition?: 'Inline' | 'Bottom';
    /** Clear button beside Send (`showClearButton`). */
    showClearButton?: boolean;
    /** True when `footerTemplate` replaces the built-in composer. */
    footerTemplate?: boolean;
    /** The `#id` of a `footerTemplate` selector; empty for a function or an HTML string. */
    footerSelector?: string;
    disclaimer: string;
    compact: boolean;
    trustedDomains: string[];
    dictationLang: string;
    allowCustomConnectors?: boolean;
    /** Messages sent while a response runs are queued (`allowMessageQueue`). */
    allowQueue?: boolean;
    /** Tool arguments can be edited on the approval card (`allowToolArgumentEditing`). */
    allowArgumentEditing?: boolean;
    /** Branch in new chat and the branches list (`allowConversationBranching`). */
    allowBranching?: boolean;
    /** Voice mode button in the prompt input (`voiceSettings.enable`). */
    enableVoiceMode?: boolean;
    /** Voice mode options (`voiceSettings`). */
    voice?: VoiceOptions;
    /** Sticky plan progress above the prompt input (`showPlanProgress`). */
    showPlanProgress?: boolean;
    /** Custom agents for the composer mode menu. */
    customAgents?: { id: string; name: string; description?: string; tools?: string[] }[];
    /** Mode button and mode selection (`agentModeSettings.enable`). */
    enableAgentMode?: boolean;
    /** Checkpoint markers with Restore (`showCheckpoints`). */
    showCheckpoints?: boolean;
    /** Three-mode permission button at the right of the disclaimer row (`enablePermissionMode`). */
    enablePermissionMode?: boolean;
    /** Thresholds and fallback window of the context indicator (`contextWindowSettings`). */
    contextWindow?: ContextSettings;
    /** Header toolbar items (`toolbarSettings`). Undefined keeps defaults; a provided list replaces them. */
    toolbarSettings?: HeaderToolbarSettings;
    /**
     * Custom views for the header tab bar. Set only when the sidebar is hidden
     * and `views` is non-empty.
     */
    headerViews?: { id: string; label: string; icon: string }[];
}

export interface ToastAction {
    label: string;
    run: () => void;
}

export interface CanvasRequest {
    title: string;
    code?: string;
    language?: string;
    diagramId?: string;
}

export interface CustomItem {
    id: string;
    iconCss?: string;
    tooltip?: string;
    cssClass?: string;
    visible?: boolean;
}

/** Services provided by AIAssistView to its views. */
export interface Context {
    runtime: Runtime;
    /** Component instance, so view events can raise settings callbacks. */
    owner?: Object;
    t: Translate;
    locale: string;
    root: HTMLElement;
    portal: HTMLElement;
    hydrator: MarkdownHydrator;
    /** Last streaming answer element, so the next render can keep its height and not flash empty. */
    streamingMarkdown?: HTMLElement;
    view: () => ViewOptions;
    /** Current value of `enableScrollToBottom`, read without building the view options. */
    scrollToBottomEnabled?: () => boolean;
    /** Raised when a composer or sent-message attachment is clicked. */
    attachmentClick?: (attachment: Attachment, event: Event) => void;
    /**
     * Renders `attachmentSettings.attachmentTemplate` into `target`.
     * Returns false when the template is unbound, empty, or throws so the caller keeps the default chip.
     */
    attachmentTemplate?: (data: Object, target: HTMLElement) => boolean;
    rtl: () => boolean;
    /** Raises `mentionSelect` for a selected skill, tool or connector; returns true when the handler cancelled it. */
    mentionSelect?: (itemData: Object, event?: Event) => boolean;
    toast: (message: string, kind?: 'ok' | 'err' | '', action?: ToastAction) => void;
    announce: (text: string, alert?: boolean) => void;
    copy: (text: string, toastText?: string) => Promise<boolean>;
    openLink: (url: string) => void;
    openSources: (message: MessageNode, highlight?: number) => void;
    openCanvas: (req: CanvasRequest) => void;
    openImage: (src: string, alt: string) => void;
    /** Opens an in-chat preview of a generated file when the type is supported. */
    openFilePreview: (file: FilePart) => void;
    /** Restores the thread and removes the file preview before the conversation changes. */
    closeFilePreview?: () => void;
    openSearch: () => void;
    openShortcuts: () => void;
    confirmDeleteAll: () => void;
    setView: (view: string) => void;
    /** True when `setView` can show the view (a view that cannot open is not offered). */
    canShowView?: (view: string) => boolean;
    speak: (message: MessageNode) => void;
    showCitation: (button: HTMLElement, source: Source) => void;
    hideCitation: () => void;
    showStat: (anchor: HTMLElement, kind: 'usage' | 'context', messageId?: string, pin?: boolean) => void;
    hideStat: () => void;
    customItems: (role: 'user' | 'assistant') => CustomItem[];
    /** CSS width of the prompt or response action bar (`PromptToolbarSettings.width` / `ResponseToolbarSettings.width`). */
    toolbarWidth?: (role: 'user' | 'assistant') => string | number;
    /** Raw items of the prompt or response action bar, passed to the item templates (`promptToolbarSettings.items` / `responseToolbarSettings.items`). */
    toolbarItems: (role: 'user' | 'assistant') => AssistToolbarItemModel[];
    /** Custom items of the prompt footer toolbar (`footerToolbarSettings.items`). */
    footerItems?: () => ToolbarItemModel[];
    /** Raised when a prompt footer toolbar item is clicked (`footerToolbarSettings.itemClick`); `cancel` stops the built-in action. */
    footerItemClick?: (args: ToolbarItemClickedEventArgs) => void;
    /** Raised when the user edits the prompt input. */
    promptChanged?: (value: string, previousValue: string, event?: Event, element?: HTMLElement) => void;
    /** Raises `itemClicked`. Returns false when the handler set `cancel` and the default action must not run. */
    customItemClick: (role: 'user' | 'assistant', itemId: string, message: MessageNode, event: Event) => boolean;
    renderTemplate: (name: string, data: Object, target: HTMLElement) => boolean;
    toolTemplate: (part: ToolPart, message: MessageNode, target: HTMLElement) => boolean;
    /** Renders a generated interface of a host type with `uiTemplates`; false when there is no template. */
    uiTemplate: (part: UiPart, message: MessageNode, target: HTMLElement) => boolean;
    /** Agent by id (from `agents`), or a placeholder named after the id. */
    agent: (id: string) => Info;
    /** Current time, so tests can pin the clock. */
    now: () => number;
    /** Copies the conversation up to a message into a new conversation. */
    fork: (messageId: string) => void;
    /** Shows the branch banner now; the conversation is created when the next message is sent. */
    beginFork: (messageId: string) => boolean;
    /** Removes a branch banner that has not been sent yet. */
    cancelFork: () => void;
    /** Opens the list of branches of the open conversation. */
    openBranches: () => void;
    /** Starts voice mode. */
    startVoice: () => void;
    trigger: (name: string, args: Object) => void;
    /** Element that hosts the Sources and Canvas panels: the control, or its popup in the Modal layout. */
    panelHost: () => HTMLElement;
    /** Copies the theme attributes of the control to an element rendered outside it (EJ2 Toast, Tooltip, Dialog). */
    decorate: (el: HTMLElement) => void;
}
