/**
 * Conversation orchestration for AI Assist: intent, generation readiness, follow-up questions and the
 * confirmed-requirement memory. Everything here is internal; none of it is ever written into workflow JSON.
 *
 * @private
 */

/**
 * @private
 */
export type AIIntent =
    | 'CreateWorkflow' | 'ModifyWorkflow' | 'AddStep' | 'RemoveStep' | 'ReplaceStep' | 'ConfigureStep' | 'ModifyBranch'
    | 'ExplainWorkflow' | 'CapabilityQuestion' | 'ProvideInformation' | 'ConfirmInterpretation' | 'RejectInterpretation'
    | 'CancelRequest' | 'UnsupportedRequest' | 'Unrelated';

/**
 * `ready` generates, `needsInput` asks the user, `conversational` only answers in chat.
 *
 * @private
 */
export type AIReadiness = 'ready' | 'needsInput' | 'conversational';

/**
 * @private
 */
export type QuestionKind = 'select' | 'multi-select' | 'text';

/**
 * @private
 */
export interface OrchestrationQuestion {
    id: string;
    label: string;
    kind: QuestionKind;
    options: string[];
    required: boolean;
}

/**
 * @private
 */
export interface OrchestrationResult {
    intent: AIIntent;
    readiness: AIReadiness;
    interpretedIntent: string;
    confirmedRequirements: string[];
    unresolvedRequirements: string[];
    assumptions: string[];
    questions: OrchestrationQuestion[];
    /** User-visible conversational text (answers, explanations, refusals). */
    reply: string;
    /** Whether the list in `confirmedRequirements` was supplied by the provider. */
    requirementsSupplied: boolean;
}

/** Intents that may lead to workflow generation once nothing essential is missing. */
const GENERATING_INTENTS: AIIntent[] = [
    'CreateWorkflow', 'ModifyWorkflow', 'AddStep', 'RemoveStep', 'ReplaceStep', 'ConfigureStep', 'ModifyBranch',
    'ProvideInformation', 'ConfirmInterpretation', 'RejectInterpretation'
];
const ALL_INTENTS: AIIntent[] = GENERATING_INTENTS.concat([
    'ExplainWorkflow', 'CapabilityQuestion', 'CancelRequest', 'UnsupportedRequest', 'Unrelated'
]);

/**
 * Maximum follow-up questions in a single turn.
 *
 * @private
 */
export const MAX_FOLLOW_UP_QUESTIONS: number = 3;

const MAX_REQUIREMENTS: number = 30;
const MAX_TEXT: number = 300;

const SECRET_PATTERNS: RegExp[] = [
    /\bsk-[A-Za-z0-9_-]{8,}/g,
    /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
    /\b(?:api[_-]?key|access[_-]?token|secret|password|passwd|token|authorization)\b\s*(?:is|are|[:=])?\s*['"]?[^\s'",;]{4,}/gi,
    /\b[A-Za-z0-9+/=_-]{40,}\b/g
];

/**
 * Masks anything that looks like a credential so it never reaches memory, prompts or logs.
 *
 * @param {string} text Text to mask.
 * @returns {string} The masked text.
 * @private
 */
export function redactSecrets(text: string): string {
    return SECRET_PATTERNS.reduce((value: string, pattern: RegExp) => value.replace(pattern, '[redacted]'), text);
}

function cleanText(value: unknown, limit: number = MAX_TEXT): string {
    return typeof value === 'string' ? redactSecrets(value.replace(/\s+/g, ' ').trim()).slice(0, limit) : '';
}

function cleanList(value: unknown, limit: number): string[] {
    if (!Array.isArray(value)) {
        return [];
    }
    const out: string[] = [];
    value.forEach((entry: unknown) => {
        const text: string = cleanText(entry);
        if (text && out.indexOf(text) === -1 && out.length < limit) {
            out.push(text);
        }
    });
    return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeQuestions(value: unknown): OrchestrationQuestion[] {
    const questions: OrchestrationQuestion[] = [];
    const seen: { [id: string]: boolean } = Object.create(null);
    (Array.isArray(value) ? value : []).forEach((item: unknown, index: number) => {
        if (!isRecord(item) || questions.length >= MAX_FOLLOW_UP_QUESTIONS) {
            return;
        }
        const label: string = typeof item.label === 'string' ? item.label.trim() : '';
        if (!label) {
            return;
        }
        let id: string = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : 'question_' + String(index + 1);
        if (seen[`${id}`]) {
            id += '_' + String(index + 1);
        }
        seen[`${id}`] = true;
        const options: string[] = Array.isArray(item.options)
            ? item.options.filter((option: unknown): option is string => typeof option === 'string' && Boolean(option.trim()))
                .map((option: string) => option.trim()).slice(0, 8)
            : [];
        let kind: QuestionKind = item.kind === 'multi-select' ? 'multi-select' : item.kind === 'text' ? 'text' : 'select';
        if (kind !== 'text' && !options.length) {
            kind = 'text';
        }
        questions.push({ id, label, kind, options, required: item.required !== false });
    });
    return questions;
}

/**
 * Turns the provider's analysis of a chat turn into a trusted orchestration result. Readiness is decided
 * here, from the intent and the open questions, not by trusting the provider's own verdict.
 *
 * @param {unknown} value Parsed provider JSON.
 * @param {string} prompt The user's message, used as the interpretation fallback.
 * @returns {OrchestrationResult} The normalized result.
 * @private
 */
export function normalizeOrchestration(value: unknown, prompt: string): OrchestrationResult {
    const record: Record<string, unknown> = isRecord(value) ? value : {};
    const intent: AIIntent = ALL_INTENTS.indexOf(record.intent as AIIntent) !== -1
        ? record.intent as AIIntent
        : 'CreateWorkflow';
    const questions: OrchestrationQuestion[] = GENERATING_INTENTS.indexOf(intent) !== -1 ? normalizeQuestions(record.questions) : [];
    const blocking: boolean = questions.some((question: OrchestrationQuestion) => question.required);
    const readiness: AIReadiness = GENERATING_INTENTS.indexOf(intent) === -1
        ? 'conversational'
        : (blocking ? 'needsInput' : 'ready');
    return {
        intent,
        readiness,
        interpretedIntent: cleanText(record.interpretedIntent, 600) || cleanText(prompt, 600),
        confirmedRequirements: cleanList(record.confirmedRequirements, MAX_REQUIREMENTS),
        unresolvedRequirements: cleanList(record.unresolvedRequirements, 10),
        assumptions: cleanList(record.assumptions, 10),
        questions,
        reply: typeof record.reply === 'string' ? record.reply.trim() : '',
        requirementsSupplied: Array.isArray(record.confirmedRequirements)
    };
}

/**
 * Confirmed workflow requirements for the active conversation. Holds short, secret-free statements only.
 *
 * @private
 */
export class RequirementMemory {
    private items: string[] = [];

    /**
     * Applies one analyzed turn. The provider returns the complete, corrected list of confirmed requirements
     * (so a later correction replaces an earlier instruction); when it does not, the user's message is
     * appended for turns that carry requirements.
     *
     * @param {OrchestrationResult} result The analyzed turn.
     * @param {string} userMessage The user's message.
     * @returns {void}
     */
    public update(result: OrchestrationResult, userMessage: string): void {
        if (GENERATING_INTENTS.indexOf(result.intent) === -1) {
            return;
        }
        if (result.requirementsSupplied) {
            this.items = result.confirmedRequirements.slice(0, MAX_REQUIREMENTS);
            return;
        }
        const text: string = cleanText(userMessage);
        if (result.intent === 'CreateWorkflow') {
            this.items = text ? [text] : [];
        } else if (text && this.items.indexOf(text) === -1) {
            this.items = this.items.concat([text]).slice(-MAX_REQUIREMENTS);
        }
    }

    /**
     * Records an answer the user gave to a follow-up question.
     *
     * @param {string} question The question label.
     * @param {string} answer The answer text.
     * @returns {void}
     */
    public recordAnswer(question: string, answer: string): void {
        const text: string = cleanText(question, 150) + ' ' + cleanText(answer, 150);
        if (text.trim() && this.items.indexOf(text) === -1) {
            this.items = this.items.concat([text]).slice(-MAX_REQUIREMENTS);
        }
    }

    /**
     * @returns {string[]} A copy of the confirmed requirements.
     */
    public snapshot(): string[] {
        return this.items.slice();
    }

    /**
     * Forgets everything (new chat, cancellation, disposal).
     *
     * @returns {void}
     */
    public clear(): void {
        this.items = [];
    }
}
