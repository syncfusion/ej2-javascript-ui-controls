import { ChildProperty, Complex, Property } from '@syncfusion/ej2-base';import { Connector, ModelInfo, PersistenceAdapter, Skill, Transport } from '@syncfusion/ej2-interactive-chat';import { AIQuickAction } from '../../common/interface';

/**
 * Interface for a class AIAttachmentSettings
 */
export interface AIAttachmentSettingsModel {

    /**
     * Shows "Add photos & files" in the prompt `+` menu and allows pasting or dropping files into the prompt input.
     *
     * @type {boolean}
     * @default true
     */
    enable?: boolean;

    /**
     * Allowed file types, comma-separated: extensions (`.pdf,.png`), MIME types or patterns (`image/*`).
     * When empty, the built-in list of the AI AssistView is used.
     *
     * @default ''
     */
    allowedFileTypes?: string;

    /**
     * Largest file, in bytes.
     *
     * @type {number}
     * @default 20971520
     */
    maxFileSize?: number;

    /**
     * Most files per prompt.
     *
     * @type {number}
     * @default 5
     */
    maximumCount?: number;

}

/**
 * Interface for a class AIAssistSettings
 */
export interface AIAssistSettingsModel {

    /**
     * AI provider that answers prompts, for example `new AgentOpenAIProvider({ url })` or an
     * `CallbackTransport` that calls your own service.
     *
     * @type {Transport}
     * @default null
     */
    provider?: Transport;

    /**
     * Models offered in the model picker of the prompt input. When empty, the picker is hidden.
     *
     * @type {ModelInfo[]}
     * @default []
     */
    models?: ModelInfo[];

    /**
     * Id of the model selected by default. When empty, the provider default is used.
     *
     * @type {string}
     * @default ''
     */
    selectedModel?: string;

    /**
     * Skills shown in the prompt `+` menu and the Skills & connectors view.
     *
     * @type {Skill[]}
     * @default []
     */
    skills?: Skill[];

    /**
     * Connectors (tool groups) shown in the prompt `+` menu and the Skills & connectors view.
     *
     * @type {Connector[]}
     * @default []
     */
    connectors?: Connector[];

    /**
     * Lets users add their own remote MCP servers in the Skills & connectors view.
     *
     * @type {boolean}
     * @default false
     */
    allowCustomConnectors?: boolean;

    /**
     * Suggestions shown in an empty conversation. `null` uses the editor defaults
     * (Summarize, Translate, Analyze and Create a task tracker); `[]` shows none.
     *
     * @type {string[]}
     * @default null
     */
    promptSuggestions?: string[];

    /**
     * Placeholder of the prompt input. When empty, the localized default is used.
     *
     * @type {string}
     * @default ''
     */
    promptPlaceholder?: string;

    /**
     * Shows the History button and view of the AI Chat sidebar.
     *
     * @type {boolean}
     * @default true
     */
    enableHistory?: boolean;

    /**
     * Storage for conversations, drafts and preferences, for example your server.
     * When `null`, they are kept in the browser storage.
     *
     * @type {PersistenceAdapter}
     * @default null
     */
    persistenceAdapter?: PersistenceAdapter;

    /**
     * Shows the dictation button in the prompt input.
     *
     * @type {boolean}
     * @default false
     */
    enableSpeechToText?: boolean;

    /**
     * Text shown under the prompt input. When empty, the localized default is used.
     *
     * @type {string}
     * @default ''
     */
    disclaimerContent?: string;

    /**
     * Actions of the `AIQuickActions` toolbar dropdown. Each action sends its prompt with the editor
     * content and shows the response in the AI Chat sidebar. `null` uses the editor defaults;
     * `[]` shows an empty dropdown.
     *
     * @type {AIQuickAction[]}
     * @default null
     */
    quickActions?: AIQuickAction[];

    /**
     * Files attached to prompts.
     *
     * @default { enable: true, allowedFileTypes: '', maxFileSize: 20971520, maximumCount: 5 }
     */
    attachmentSettings?: AIAttachmentSettingsModel;

}