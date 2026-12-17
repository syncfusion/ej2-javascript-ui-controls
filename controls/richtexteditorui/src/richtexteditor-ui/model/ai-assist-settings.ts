import { ChildProperty, Complex, Property } from '@syncfusion/ej2-base';
import { Connector, ModelInfo, PersistenceAdapter, Skill, Transport } from '@syncfusion/ej2-interactive-chat';
import { AIQuickAction } from '../../common/interface';
import { AIAttachmentSettingsModel } from './ai-assist-settings-model';

/**
 * Configures files attached to AI prompts in the AI Chat sidebar. Attached files are handled by the
 * `provider` (its `upload` and `removeUpload`); the built-in providers send them with the prompt.
 */
export class AIAttachmentSettings extends ChildProperty<AIAttachmentSettings> {
    /**
     * Shows "Add photos & files" in the prompt `+` menu and allows pasting or dropping files into the prompt input.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public enable: boolean;

    /**
     * Allowed file types, comma-separated: extensions (`.pdf,.png`), MIME types or patterns (`image/*`).
     * When empty, the built-in list of the AI AssistView is used.
     *
     * @default ''
     */
    @Property('')
    public allowedFileTypes: string;

    /**
     * Largest file, in bytes.
     *
     * @type {number}
     * @default 20971520
     */
    @Property(20971520)
    public maxFileSize: number;

    /**
     * Most files per prompt.
     *
     * @type {number}
     * @default 5
     */
    @Property(5)
    public maximumCount: number;
}

/**
 * Configures the AI AssistView shown in the editor sidebar. Read when `aiAssistExtension` is loaded.
 *
 * - `provider` - AI provider that answers prompts. Required.
 * - `models`, `selectedModel` - Model picker of the prompt input.
 * - `skills`, `connectors`, `allowCustomConnectors` - Items of the prompt `+` menu and the Skills & connectors view.
 * - `quickActions` - Items of the `AIQuickActions` toolbar dropdown.
 */
export class AIAssistSettings extends ChildProperty<AIAssistSettings> {
    /**
     * AI provider that answers prompts, for example `new AgentOpenAIProvider({ url })` or an
     * `CallbackTransport` that calls your own service.
     *
     * @type {Transport}
     * @default null
     */
    @Property(null)
    public provider: Transport;

    /**
     * Models offered in the model picker of the prompt input. When empty, the picker is hidden.
     *
     * @type {ModelInfo[]}
     * @default []
     */
    @Property([])
    public models: ModelInfo[];

    /**
     * Id of the model selected by default. When empty, the provider default is used.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public selectedModel: string;

    /**
     * Skills shown in the prompt `+` menu and the Skills & connectors view.
     *
     * @type {Skill[]}
     * @default []
     */
    @Property([])
    public skills: Skill[];

    /**
     * Connectors (tool groups) shown in the prompt `+` menu and the Skills & connectors view.
     *
     * @type {Connector[]}
     * @default []
     */
    @Property([])
    public connectors: Connector[];

    /**
     * Lets users add their own remote MCP servers in the Skills & connectors view.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public allowCustomConnectors: boolean;

    /**
     * Suggestions shown in an empty conversation. `null` uses the editor defaults
     * (Summarize, Translate, Analyze and Create a task tracker); `[]` shows none.
     *
     * @type {string[]}
     * @default null
     */
    @Property(null)
    public promptSuggestions: string[];

    /**
     * Placeholder of the prompt input. When empty, the localized default is used.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public promptPlaceholder: string;

    /**
     * Shows the History button and view of the AI Chat sidebar.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public enableHistory: boolean;

    /**
     * Storage for conversations, drafts and preferences, for example your server.
     * When `null`, they are kept in the browser storage.
     *
     * @type {PersistenceAdapter}
     * @default null
     */
    @Property(null)
    public persistenceAdapter: PersistenceAdapter;

    /**
     * Shows the dictation button in the prompt input.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public enableSpeechToText: boolean;

    /**
     * Text shown under the prompt input. When empty, the localized default is used.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public disclaimerContent: string;

    /**
     * Actions of the `AIQuickActions` toolbar dropdown. Each action sends its prompt with the editor
     * content and shows the response in the AI Chat sidebar. `null` uses the editor defaults;
     * `[]` shows an empty dropdown.
     *
     * @type {AIQuickAction[]}
     * @default null
     */
    @Property(null)
    public quickActions: AIQuickAction[];

    /**
     * Files attached to prompts.
     *
     * @default { enable: true, allowedFileTypes: '', maxFileSize: 20971520, maximumCount: 5 }
     */
    @Complex<AIAttachmentSettingsModel>({}, AIAttachmentSettings)
    public attachmentSettings: AIAttachmentSettingsModel;
}
