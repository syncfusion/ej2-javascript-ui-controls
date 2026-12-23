import { GenerationExhaustedError, GenerationSupersededError } from './workflow-ai-recovery';

/**
 * Classifies AI Assist failures so each one gets its own short, safe message. Raw provider text, headers and
 * stack traces are never part of a classified message.
 *
 * @private
 */
export type AIFailureKind =
    | 'cancelled' | 'timeout' | 'cors' | 'network' | 'auth' | 'rateLimit' | 'provider' | 'empty'
    | 'invalidResponse' | 'validation' | 'import' | 'superseded' | 'unknown';

/**
 * Locale key of the message shown for each failure kind (`unknown` and `superseded` have none).
 *
 * @private
 */
export const FAILURE_CAPTION_KEYS: { [kind: string]: string } = {
    cancelled: 'aiAssistErrorCancelled',
    timeout: 'aiAssistErrorTimeout',
    cors: 'aiAssistErrorCors',
    network: 'aiAssistErrorNetwork',
    auth: 'aiAssistHintAuth',
    rateLimit: 'aiAssistHintRateLimit',
    provider: 'aiAssistErrorProvider',
    empty: 'aiAssistErrorEmpty',
    invalidResponse: 'aiAssistErrorInvalidResponse',
    validation: 'aiAssistErrorValidation',
    import: 'aiAssistErrorImport'
};

const EMPTY_CODES: string[] = ['EMPTY_RESPONSE'];
const RESPONSE_CODES: string[] = ['EMPTY_RESPONSE', 'MALFORMED_JSON', 'MULTIPLE_CANDIDATES', 'NOT_AN_OBJECT'];
const CORS_PATTERN: RegExp = /failed to fetch|networkerror|load failed|cors|cross-origin/i;

function readString(error: unknown, key: string): string {
    if (error && typeof error === 'object') {
        const value: unknown = (error as { [name: string]: unknown })[`${key}`];
        return typeof value === 'string' ? value : '';
    }
    return '';
}

/**
 * @param {unknown} error The rejection.
 * @param {string} transport The active AI Assist transport (`Direct` calls the provider from the browser).
 * @returns {AIFailureKind} The failure kind.
 * @private
 */
export function classifyFailure(error: unknown, transport: 'Direct' | 'Server'): AIFailureKind {
    if (error instanceof GenerationSupersededError) {
        return 'superseded';
    }
    if (error instanceof GenerationExhaustedError) {
        const codes: string[] = error.issues.map((entry: { code: string }) => entry.code);
        if (codes.indexOf('IMPORT_FAILED') !== -1) {
            return 'import';
        }
        const onlyResponseProblems: boolean = codes.length > 0 && codes.every((code: string) => RESPONSE_CODES.indexOf(code) !== -1);
        if (onlyResponseProblems) {
            return codes.every((code: string) => EMPTY_CODES.indexOf(code) !== -1) ? 'empty' : 'invalidResponse';
        }
        return 'validation';
    }
    const code: string = readString(error, 'code');
    const name: string = readString(error, 'name');
    const message: string = readString(error, 'message');
    if (code === 'AI_TIMEOUT' || name === 'TimeoutError') {
        return 'timeout';
    }
    if (code === 'AI_CANCELLED' || code === 'AI_ABORTED' || name === 'AbortError' || /\baborted\b/i.test(message)) {
        return 'cancelled';
    }
    if (code === 'AI_HTTP_401' || code === 'AI_HTTP_403') {
        return 'auth';
    }
    if (code === 'AI_HTTP_429') {
        return 'rateLimit';
    }
    if (/^AI_HTTP_\d+$/.test(code) || code === 'AI_BLOCKED') {
        return 'provider';
    }
    if (code === 'AI_RESPONSE_READ') {
        return transport === 'Direct' ? 'cors' : 'network';
    }
    if (code === 'AI_NETWORK') {
        return transport === 'Direct' && CORS_PATTERN.test(message) ? 'cors' : 'network';
    }
    return 'unknown';
}
