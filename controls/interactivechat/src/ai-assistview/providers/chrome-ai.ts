/**
 * Provider for Chrome's built-in model (Prompt API, `LanguageModel`): runs on the device, needs no server or key.
 * Available in Chrome versions and devices that support built-in AI; elsewhere the response fails with a clear message.
 */
import { RunRequest, Config, HistoryEntry, RunSettings } from '../core/types';
import { CallbackTransport, RunSink, Localizer } from '../core/transport';
import { formatMessage } from '../core/i18n';
import { AGENT_DEFAULT_STRINGS } from '../core/strings';
import { CONTINUE_PROMPT } from './base';

export interface ChromeAIProviderOptions {
    /**
     * System instructions.
     *
     * @deprecated Use the AIAssistView `instructions` property, which overrides this option when set.
     */
    instructions?: string;
    /**
     * Sampling temperature.
     *
     * @deprecated Use the AIAssistView `temperature` property, which overrides this option when set.
     */
    temperature?: number;
    /**
     * Top-K sampling.
     *
     * @deprecated Use the AIAssistView `topK` property, which overrides this option when set.
     */
    topK?: number;
}

interface LanguageModelSession {
    promptStreaming: (input: { role: string; content: string }[], options?: { signal?: AbortSignal }) => ReadableStream;
    destroy: () => void;
}

interface LanguageModelApi {
    availability: (options?: {}) => Promise<string>;
    create: (options: {
        initialPrompts?: { role: string; content: string }[]; temperature?: number; topK?: number; signal?: AbortSignal
    }) => Promise<LanguageModelSession>;
}

/**
 * Streams answers from Chrome's built-in model.
 * ```typescript
 * new AIAssistView({ provider: new ChromeAIProvider({ instructions: 'Be brief.' }) });
 * ```
 */
export class ChromeAIProvider extends CallbackTransport {
    private options: ChromeAIProviderOptions;
    private localizer: Localizer = null;
    /** Provider settings set on the view (`setSettings`). */
    private viewSettingValues: RunSettings = null;

    constructor(options?: ChromeAIProviderOptions) {
        super(null);
        this.options = options || {};
        this.callback = (request: RunRequest, sink: RunSink): Promise<void> => this.run(request, sink);
    }

    /**
     * True when the browser offers the built-in model (it may still need to download).
     *
     * @returns {boolean} Supported.
     */
    public static isSupported(): boolean {
        return typeof window !== 'undefined' && !!(window as unknown as { LanguageModel?: LanguageModelApi }).LanguageModel;
    }

    /**
     * Uses the view's localized text for the model name and error messages. AIAssistView calls it.
     *
     * @param {Localizer} t - Returns the text of a `provider.*` key.
     * @returns {void}
     */
    public setLocalizer(t: Localizer): void {
        this.localizer = t;
    }

    /**
     * Receives the provider settings set on the view. AIAssistView calls it; requests carry the same values in `settings`.
     *
     * @param {RunSettings} settings - Set values of the view, or null.
     * @returns {void}
     */
    public setSettings(settings: RunSettings): void {
        this.viewSettingValues = settings || null;
    }

    /**
     * Built-in capabilities (`webSearch`, `imageGeneration`, `mcpServers`): none.
     *
     * @returns {string[]} Capabilities.
     */
    public supportedCapabilities(): string[] {
        return [];
    }

    /**
     * Value of a setting: the request's view setting, else the view setting given to `setSettings`, else the option.
     *
     * @param {RunRequest} req - Request.
     * @param {string} key - `instructions`, `temperature` or `topK`.
     * @returns {*} Value.
     */
    private resolveSetting(req: RunRequest, key: 'instructions' | 'temperature' | 'topK'): string | number {
        const sources: { [key: string]: string | number }[] = [
            req ? req.settings as unknown as { [key: string]: string | number } : null,
            this.viewSettingValues as unknown as { [key: string]: string | number },
            this.options as unknown as { [key: string]: string | number }
        ];
        for (const state of sources) {
            if (state && state[key as string] !== undefined) {
                return state[key as string];
            }
        }
        return undefined;
    }

    private text(key: string): string {
        const text2: string = this.localizer ? this.localizer(key) : '';
        return text2 && text2 !== key ? text2 : formatMessage(AGENT_DEFAULT_STRINGS[key as string] || key);
    }

    public getConfig(): Promise<Config> {
        return Promise.resolve({ models: [{ id: 'chrome-built-in', name: this.text('provider.chromeModel'), description: this.text('provider.chromeModelDescription') }],
            defaultModel: 'chrome-built-in' });
    }

    private async run(req: RunRequest, sink: RunSink): Promise<void> {
        const api: LanguageModelApi = (window as unknown as { LanguageModel?: LanguageModelApi }).LanguageModel;
        if (!api) {
            throw new Error(this.text('provider.chromeUnavailableBrowser'));
        }
        if (await api.availability() === 'unavailable') {
            throw new Error(this.text('provider.chromeUnavailableDevice'));
        }
        const controller: AbortController = new AbortController();
        sink.onCancel((): void => controller.abort());
        // Continue: the stopped answer and an instruction to go on from it.
        const history: HistoryEntry[] = (req.history || []).concat(req.mode === 'continue' && req.partialResponse ?
            [{ role: 'assistant', content: req.partialResponse }, { role: 'user', content: CONTINUE_PROMPT }] : []);
        const instructions: string = this.resolveSetting(req, 'instructions') as string;
        const initial: { role: string; content: string }[] = instructions ? [{ role: 'system', content: instructions }] : [];
        for (const host of history.slice(0, -1)) {
            initial.push({ role: host.role === 'user' ? 'user' : 'assistant', content: host.content || '' });
        }
        const last: HistoryEntry = history[history.length - 1];
        const session: LanguageModelSession = await api.create({ initialPrompts: initial,
            temperature: this.resolveSetting(req, 'temperature') as number,
            topK: this.resolveSetting(req, 'topK') as number, signal: controller.signal });
        try {
            const reader: ReadableStreamDefaultReader = session.promptStreaming([{ role: 'user', content: last ? last.content : '' }],
                                                                                { signal: controller.signal }).getReader();
            for (;;) {
                const chunk: { done: boolean; value?: string } = await reader.read();
                if (chunk.done || sink.cancelled) {
                    break;
                }
                sink.text(String(chunk.value || ''));
            }
        } finally {
            session.destroy();
        }
        if (!sink.cancelled) {
            sink.finish('complete');
        }
    }
}
