/**
 * Token and cost accounting for budgets (BudgetSettings) and the cost rows of the response details.
 */
import { MessageNode, ModelInfo, Usage, ConversationUsage, BudgetOptions, MessagePart, TextPart, ReasoningPart } from './types';
import { tokens } from './usage';
import { UnitFormat, formatDecimal } from './format';

/**
 * Cost of one response.
 *
 * @param {Usage} u - Token usage.
 * @param {ModelInfo} model - Model with `pricing` (per million tokens).
 * @returns {number} Cost, or null when the model has no pricing.
 */
export function costOf(u: Usage, model: ModelInfo): number | null {
    const part: ModelInfo['pricing'] = model && model.pricing;
    if (!part || !u) {
        return null;
    }
    const cached: number = Math.min(u.cachedInputTokens || 0, u.inputTokens || 0);
    const cachedPrice: number = part.cachedInput !== undefined ? part.cachedInput : part.input;
    return (((u.inputTokens || 0) - cached) * part.input + cached * cachedPrice +
        ((u.outputTokens || 0) + (u.reasoningTokens || 0)) * part.output) / 1e6;
}

/**
 * Tokens and cost of the responses on a path.
 *
 * @param {MessageNode[]} path - Messages (the active path of a conversation).
 * @param {Function} modelInfo - Model by id.
 * @returns {ConversationUsage} Totals.
 */
export function conversationUsage(path: MessageNode[], modelInfo: (id: string) => ModelInfo): ConversationUsage {
    const out: ConversationUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0, cost: 0, responses: 0 };
    for (const node of path) {
        if (node.role !== 'assistant' || !node.usage) {
            continue;
        }
        out.responses++;
        out.inputTokens += node.usage.inputTokens || 0;
        out.outputTokens += (node.usage.outputTokens || 0) + (node.usage.reasoningTokens || 0);
        const index: number = costOf(node.usage, modelInfo(node.model || ''));
        out.cost = index === null || out.cost === null ? null : out.cost + index;
    }
    out.totalTokens = out.inputTokens + out.outputTokens;
    return out;
}

/**
 * Output tokens generated so far by a running response (estimated from its text and reasoning).
 *
 * @param {MessageNode} m - Running assistant message.
 * @returns {number} Estimated tokens.
 */
export function liveOutputTokens(m: MessageNode): number {
    let index2: number = 0;
    const count: (parts: MessagePart[]) => void = (parts: MessagePart[]): void => {
        for (const part2 of parts || []) {
            if (part2.type === 'text') {
                index2 += tokens((part2 as TextPart).text);
            } else if (part2.type === 'reasoning') {
                index2 += tokens((part2 as ReasoningPart).text);
            } else if (part2.type === 'agent') {
                count((part2 as { parts: MessagePart[] }).parts);
            }
        }
    };
    count(m.parts);
    return index2;
}

/** State of one budget limit. */
export interface BudgetCheck {
    scope: 'response' | 'conversation';
    kind: 'tokens' | 'cost';
    used: number;
    limit: number;
    /** `warn` from `warnAt` of the limit, `exceeded` at the limit. */
    level: 'ok' | 'warn' | 'exceeded';
}

/**
 * Checks the conversation limits.
 *
 * @param {BudgetOptions} b - Limits.
 * @param {ConversationUsage} u - Conversation totals.
 * @returns {BudgetCheck} The most severe limit, or null when no limit is set.
 */
export function checkConversation(b: BudgetOptions, u: ConversationUsage): BudgetCheck {
    const list: BudgetCheck[] = [];
    if (b && b.maxConversationTokens) {
        list.push(level(b, 'conversation', 'tokens', u.totalTokens, b.maxConversationTokens));
    }
    if (b && b.maxConversationCost && u.cost !== null) {
        list.push(level(b, 'conversation', 'cost', u.cost, b.maxConversationCost));
    }
    return worst(list);
}

/**
 * Checks the response limits.
 *
 * @param {BudgetOptions} b - Limits.
 * @param {number} outputTokens - Output tokens of the response so far.
 * @param {number} cost - Cost of the response so far, or null.
 * @returns {BudgetCheck} The most severe limit, or null when no limit is set.
 */
export function checkResponse(b: BudgetOptions, outputTokens: number, cost: number | null): BudgetCheck {
    const list: BudgetCheck[] = [];
    if (b && b.maxResponseTokens) {
        list.push(level(b, 'response', 'tokens', outputTokens, b.maxResponseTokens));
    }
    if (b && b.maxResponseCost && cost !== null) {
        list.push(level(b, 'response', 'cost', cost, b.maxResponseCost));
    }
    return worst(list);
}

/**
 * Checks one limit.
 *
 * @param {BudgetOptions} b - Budget settings.
 * @param {string} scope - `response` or `conversation`.
 * @param {string} kind - `tokens` or `cost`.
 * @param {number} used - Amount used.
 * @param {number} limit - The limit.
 * @returns {BudgetCheck} Result.
 */
function level(b: BudgetOptions, scope: 'response' | 'conversation', kind: 'tokens' | 'cost', used: number, limit: number): BudgetCheck {
    const warnAt: number = b.warnAt !== undefined ? b.warnAt : 0.8;
    return { scope: scope, kind: kind, used: used, limit: limit, level: used >= limit ? 'exceeded' : used >= limit * warnAt ? 'warn' : 'ok' };
}

/**
 * The most severe check (on a tie, the one closest to its limit).
 *
 * @param {BudgetCheck[]} list - Checks.
 * @returns {BudgetCheck} The worst check, or null for none.
 */
function worst(list: BudgetCheck[]): BudgetCheck {
    const rank: { [level: string]: number } = { ok: 0, warn: 1, exceeded: 2 };
    let best: BudgetCheck = null;
    for (const child of list) {
        if (!best || rank[child.level] > rank[best.level] ||
            (rank[child.level] === rank[best.level] && child.used / child.limit > best.used / best.limit)) {
            best = child;
        }
    }
    return best;
}

/**
 * Formats a cost: two decimals from 0.01, four below.
 *
 * @param {number} cost - Cost.
 * @param {string} currency - Currency symbol. Default `$`.
 * @param {UnitFormat} fmt - Locale of the number and the `unit.cost` pattern (`{currency}{value}`); English without it.
 * @returns {string} Text such as `$0.0123`.
 */
export function formatAgentCost(cost: number, currency?: string, fmt?: UnitFormat): string {
    const text2: string = currency || '$';
    if (cost === null || cost === undefined || isNaN(cost)) {
        return '—';
    }
    const digits: number = cost >= 0.01 || cost === 0 ? 2 : 4;
    if (!fmt) {
        return text2 + cost.toFixed(digits);
    }
    const value: string = formatDecimal(cost, digits, digits, fmt.locale);
    const text: string = fmt.t ? fmt.t('unit.cost', { currency: text2, value: value }) : '';
    return text && text !== 'unit.cost' ? text : text2 + value;
}
