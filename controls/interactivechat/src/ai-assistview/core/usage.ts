/**
 * Client-side fallbacks for usage and timing (source spec 12-core-runtime.md §3.6, §3.7) and context usage (AV-CMP-05).
 */
import { ThreadState, MessageNode, Usage, MessagePart, ToolPart, ReasoningPart, ModelInfo } from './types';
import { messageText } from './thread';

/**
 * Estimated tokens of a string (characters ÷ 4, rounded up).
 *
 * @param {string} s - Text.
 * @returns {number} Tokens.
 */
export function tokens(s: string): number {
    return Math.ceil((s || '').length / 4);
}

/**
 * Estimated tokens of a message (user messages add the quote and 900 per attachment).
 *
 * @param {MessageNode} n - Message.
 * @returns {number} Tokens.
 */
function tokensOf(n: MessageNode): number {
    if (n.role === 'user') {
        return tokens(messageText(n) + (n.quote || '')) + 900 * (n.attachedFiles || []).length;
    }
    return tokens(messageText(n));
}

/**
 * Estimated usage of an assistant message when the server sends no `usage` event.
 *
 * @param {ThreadState} t - Thread.
 * @param {MessageNode} a - Assistant message.
 * @returns {Usage} Estimated usage.
 */
export function estimateUsage(t: ThreadState, a: MessageNode): Usage {
    const chain: MessageNode[] = [];
    let messageNode: MessageNode = a.parentId ? t.messages[a.parentId] : null;
    while (messageNode) {
        chain.unshift(messageNode);
        messageNode = messageNode.parentId ? t.messages[messageNode.parentId] : null;
    }
    const prompt: number = chain.length ? tokensOf(chain[chain.length - 1]) : 0;
    let history: number = 0;
    for (const count of chain.slice(0, -1)) {
        history += tokensOf(count);
    }
    const parts: MessagePart[] = a.parts || [];
    const tools: ToolPart[] = parts.filter((x: MessagePart): boolean => x.type === 'tool') as ToolPart[];
    const servers: string[] = [];
    let done: number = 0;
    for (const x of tools) {
        if (servers.indexOf(x.server) < 0) {
            servers.push(x.server);
        }
        if (x.status === 'complete') {
            done++;
        }
    }
    const textAll: string = parts.filter((x: MessagePart): boolean => x.type === 'text').map((x: MessagePart): string => (x as { text: string }).text).join('');
    const reasonAll: string = parts.filter((x: MessagePart): boolean => x.type === 'reasoning')
        .map((x: MessagePart): string => (x as ReasoningPart).text).join('');
    const hasEarlierAssistant: boolean = chain.some((count: MessageNode): boolean => count.role === 'assistant');
    return {
        inputTokens: 1850 + 260 * servers.length + history + prompt + 340 * done,
        cachedInputTokens: hasEarlierAssistant ? 1850 + history : 0,
        outputTokens: Math.max(1, tokens(textAll)),
        reasoningTokens: Math.round(tokens(reasonAll) * 2.6),
        toolCalls: tools.length,
        estimated: true
    };
}

export interface ContextUsage {
    used: number;
    max: number;
    input: number;
    /** Cached part of `input` (already included in it). */
    cached: number;
    output: number;
    draft: number;
    model: string;
    percent: number;
    level: 'normal' | 'warn' | 'full';
    /** True when any part of the count is a client-side estimate (no server usage, or text still being typed). */
    estimated?: boolean;
    /** True when the last request's input and output are a client-side estimate (no server `usage` event). */
    usageEstimated?: boolean;
}

/** What the prompt input holds (counted as the next request's prompt). */
export interface ContextDraft {
    text: string;
    quote?: string;
    /** Number of attachedFiles (900 tokens each, as for sent messages). */
    attachedFiles?: number;
}

/** Thresholds of the context indicator (`contextWindowSettings`). */
export interface ContextSettings {
    /** Share of the window (0–1) from which the indicator warns. Default 0.7. */
    warningThreshold?: number;
    /** Share of the window (0–1) from which the window counts as almost full. Default 0.9. */
    nearFullThreshold?: number;
    /** Window size used for models without `contextWindow`. Default 128000. */
    defaultContextWindow?: number;
}

/** Built-in thresholds and fallback window. */
export const CONTEXT_DEFAULTS: { warningThreshold: number; nearFullThreshold: number; defaultContextWindow: number } = {
    warningThreshold: 0.7, nearFullThreshold: 0.9, defaultContextWindow: 128000
};

/**
 * Valid thresholds: values out of range fall back to the defaults, and `nearFullThreshold` is never below `warningThreshold`.
 *
 * @param {ContextSettings} s - Settings.
 * @returns {Object} Thresholds and window.
 */
export function contextSettings(s?: ContextSettings): {
    warningThreshold: number; nearFullThreshold: number; defaultContextWindow: number
} {
    s = s || {};
    const share: (v: number, d: number) => number = (v: number, d: number): number => typeof v === 'number' && v > 0 && v <= 1 ? v : d;
    const warningThreshold: number = share(s.warningThreshold, CONTEXT_DEFAULTS.warningThreshold);
    const nearFullThreshold: number = Math.max(warningThreshold, share(s.nearFullThreshold, CONTEXT_DEFAULTS.nearFullThreshold));
    const win: number = typeof s.defaultContextWindow === 'number' && s.defaultContextWindow > 0 ? Math.floor(s.defaultContextWindow) :
        CONTEXT_DEFAULTS.defaultContextWindow;
    return { warningThreshold: warningThreshold, nearFullThreshold: nearFullThreshold, defaultContextWindow: win };
}

/**
 * Context usage of the next request (AV-CMP-05): the last server-reported request (input, which includes cached input,
 * plus output) and the estimated draft (text, quote and attachedFiles).
 *
 * @param {MessageNode[]} path - Active path.
 * @param {string | ContextDraft} draft - Composer text, or the whole draft.
 * @param {ModelInfo} model - Selected model.
 * @param {ContextSettings} settings - Thresholds and fallback window.
 * @returns {ContextUsage} Usage.
 */
export function contextUsage(path: MessageNode[], draft: string | ContextDraft, model: ModelInfo,
                             settings?: ContextSettings): ContextUsage {
    let last: MessageNode = null;
    for (let index: number = path.length - 1; index >= 0; index--) {
        if (path[index as number].role === 'assistant' && path[index as number].usage) {
            last = path[index as number];
            break;
        }
    }
    const u: Usage = last ? last.usage : null;
    const data: ContextDraft = typeof draft === 'string' || !draft ? { text: (draft as string) || '' } : draft;
    const draftTokens: number = tokens((data.text || '').trim()) + tokens((data.quote || '').trim()) + 900 * (data.attachedFiles || 0);
    const input: number = u ? u.inputTokens : 0;
    const output: number = u ? u.outputTokens : 0;
    const cfg: { warningThreshold: number; nearFullThreshold: number; defaultContextWindow: number } = contextSettings(settings);
    const max: number = (model && model.contextWindow) || cfg.defaultContextWindow;
    const used: number = input + output + draftTokens;
    const percent: number = Math.min(100, used / max * 100);
    return {
        used: used, max: max, input: input, cached: u ? Math.min(u.cachedInputTokens || 0, input) : 0, output: output, draft: draftTokens,
        model: model ? model.name : '', percent: percent,
        level: percent >= cfg.nearFullThreshold * 100 ? 'full' : percent >= cfg.warningThreshold * 100 ? 'warn' : 'normal',
        estimated: (u ? !!u.estimated : false) || draftTokens > 0, usageEstimated: u ? !!u.estimated : false
    };
}
