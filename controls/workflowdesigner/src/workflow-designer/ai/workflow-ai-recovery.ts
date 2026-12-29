import { WorkflowDefinition } from '../models/workflow-definition';
import { CandidateIssue, cloneJson, extractWorkflowCandidate, repairWorkflowCandidate, sanitizeWorkflowCandidate, validateCandidateGraph } from './workflow-ai-candidate';
import { UNSAFE_KEYS } from './workflow-ai-contract';

/**
 * Bounded internal recovery for generated workflow candidates.
 *
 * @private
 */

/**
 * The number of internal correction requests allowed after the initial generation. This is a hard ceiling.
 *
 * @private
 */
export const MAX_INTERNAL_CORRECTIONS: number = 2;

/**
 * Clamps a requested correction count into `[0, MAX_INTERNAL_CORRECTIONS]`. Missing or non-numeric values
 * use the default of two; negative values mean none.
 *
 * @param {unknown} value Requested count.
 * @returns {number} A safe count.
 * @private
 */
export function resolveMaxCorrections(value?: unknown): number {
    if (typeof value !== 'number' || isNaN(value)) {
        return MAX_INTERNAL_CORRECTIONS;
    }
    return Math.max(0, Math.min(MAX_INTERNAL_CORRECTIONS, Math.floor(value)));
}

/**
 * @private
 */
export interface ProcessHooks {
    /** The current workflow, used to restore layout of unchanged steps. */
    current?: WorkflowDefinition;
    /** Safe per-step normalization applied after sanitizing and before repair. */
    normalize: (definition: WorkflowDefinition) => void;
    /** Serializer round-trip; throws when the public import path would reject the definition. */
    deserialize: (definition: WorkflowDefinition) => WorkflowDefinition;
    /** Final adjustments that depend on host configuration (for example the server URL on AI steps). */
    finalize: (definition: WorkflowDefinition) => void;
    /** The repository validator, reduced to issues (errors only). */
    validate: (definition: WorkflowDefinition) => CandidateIssue[];
    /** Optional advisory checks on an otherwise valid definition (step usage, positions). */
    advise?: (definition: WorkflowDefinition) => CandidateIssue[];
}

/**
 * @private
 */
export interface ProcessResult {
    definition?: WorkflowDefinition;
    issues: CandidateIssue[];
    /** Advisory findings on a valid definition; they trigger a correction while attempts remain. */
    advisories?: CandidateIssue[];
    /** The sanitized candidate (public fields only), available for correction requests when parsing got that far. */
    candidate?: WorkflowDefinition;
    removed: string[];
    repairs: string[];
}

/**
 * Runs one candidate through every stage: extract, sanitize, normalize, repair, strict graph validation,
 * public import path, repository validation. `definition` is set only when all of them pass.
 *
 * @param {unknown} raw Provider output.
 * @param {ProcessHooks} hooks Stage hooks.
 * @returns {ProcessResult} The outcome.
 * @private
 */
export function processWorkflowCandidate(raw: unknown, hooks: ProcessHooks): ProcessResult {
    const extracted: ReturnType<typeof extractWorkflowCandidate> = extractWorkflowCandidate(raw);
    if (!extracted.value) {
        return { issues: extracted.issue ? [extracted.issue] : [], removed: [], repairs: [] };
    }
    const sanitized: ReturnType<typeof sanitizeWorkflowCandidate> = sanitizeWorkflowCandidate(extracted.value, hooks.current);
    if (sanitized.issues.length) {
        return { issues: sanitized.issues, candidate: sanitized.definition, removed: sanitized.removed, repairs: [] };
    }
    hooks.normalize(sanitized.definition);
    const repaired: ReturnType<typeof repairWorkflowCandidate> = repairWorkflowCandidate(sanitized.definition);
    const result: ProcessResult = { issues: [], candidate: repaired.definition, removed: sanitized.removed, repairs: repaired.repairs };
    result.issues = validateCandidateGraph(repaired.definition);
    if (result.issues.length) {
        return result;
    }
    let definition: WorkflowDefinition;
    try {
        definition = hooks.deserialize(repaired.definition);
    } catch (error) {
        result.issues = [{ code: 'SERIALIZER_REJECTED', path: '$', description: 'The workflow could not be imported by the public JSON importer.' }];
        return result;
    }
    hooks.finalize(definition);
    result.issues = hooks.validate(definition);
    if (!result.issues.length) {
        result.definition = definition;
        result.advisories = hooks.advise ? hooks.advise(definition) : [];
    }
    return result;
}

const SENSITIVE_KEY: RegExp = /^(?:credential|credentialRef|apiKey|api_key|secret|password|token|authorization|authRef)$/i;

/**
 * Copies a candidate for a correction request with credentials removed: secret-looking props, and header
 * values (headers may carry tokens).
 *
 * @param {unknown} value A public workflow candidate.
 * @returns {unknown} A copy without secrets.
 * @private
 */
export function redactForCorrection(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map((entry: unknown) => redactForCorrection(entry));
    }
    if (value !== null && typeof value === 'object') {
        const source: Record<string, unknown> = value as Record<string, unknown>;
        const copy: Record<string, unknown> = {};
        Object.keys(source).forEach((key: string) => {
            if (UNSAFE_KEYS.indexOf(key) !== -1) {
                return;
            }
            if (SENSITIVE_KEY.test(key)) {
                copy[`${key}`] = '';
            } else if (key === 'headers' && Array.isArray(source[`${key}`])) {
                copy[`${key}`] = (source[`${key}`] as unknown[]).map((header: unknown) =>
                    header && typeof header === 'object' ? { ...(header as Record<string, unknown>), value: '' } : header);
            } else {
                copy[`${key}`] = redactForCorrection(source[`${key}`]);
            }
        });
        return copy;
    }
    return value;
}

/**
 * The internal request that asks the provider for one complete corrected workflow.
 *
 * @private
 */
export interface CorrectionRequest {
    attempt: number;
    candidate: unknown;
    issues: CandidateIssue[];
}

/**
 * Builds the correction payload. Issues carry codes, public property paths and rule descriptions only.
 *
 * @param {ProcessResult} outcome The failed outcome.
 * @param {number} attempt One-based correction number.
 * @returns {CorrectionRequest} The request data.
 * @private
 */
export function buildCorrectionRequest(outcome: ProcessResult, attempt: number): CorrectionRequest {
    return {
        attempt,
        candidate: outcome.candidate ? redactForCorrection(cloneJson(outcome.candidate)) : null,
        issues: outcome.issues.map((entry: CandidateIssue) => ({ code: entry.code, path: entry.path, description: entry.description }))
    };
}

/**
 * @private
 */
export interface RecoveryHooks {
    /** Initial provider call; provider/transport errors must propagate (they are never corrected). */
    generate: () => Promise<unknown>;
    /** One internal correction call; asked for a complete corrected workflow. */
    correct: (request: CorrectionRequest) => Promise<unknown>;
    process: (raw: unknown) => ProcessResult;
    /** False once the request was cancelled, superseded or the component was destroyed. */
    isActive: () => boolean;
}

/**
 * @private
 */
export interface RecoveryResult {
    status: 'success' | 'exhausted' | 'superseded';
    definition?: WorkflowDefinition;
    /** Issues of the last candidate (exhausted only), for developer diagnostics. */
    issues: CandidateIssue[];
    /** Provider calls made: 1 initial + corrections. */
    attempts: number;
}

/**
 * Generates a workflow and silently corrects recoverable invalid candidates, at most
 * `MAX_INTERNAL_CORRECTIONS` times after the initial attempt.
 *
 * @param {RecoveryHooks} hooks Provider and validation hooks.
 * @param {number} maxCorrections Requested correction count (clamped).
 * @returns {Promise<RecoveryResult>} Success, exhaustion or supersession.
 * @private
 */
export async function generateWithRecovery(hooks: RecoveryHooks, maxCorrections?: number): Promise<RecoveryResult> {
    const limit: number = resolveMaxCorrections(maxCorrections);
    let attempts: number = 1;
    let raw: unknown = await hooks.generate();
    let outcome: ProcessResult = { issues: [], removed: [], repairs: [] };
    // The latest valid definition that still has advisory findings; used if no better one arrives.
    let fallback: WorkflowDefinition | undefined;
    for (let correction: number = 0; ; correction++) {
        if (!hooks.isActive()) {
            return { status: 'superseded', issues: [], attempts };
        }
        outcome = hooks.process(raw);
        let request: ProcessResult = outcome;
        if (outcome.definition) {
            if (!outcome.advisories || !outcome.advisories.length) {
                return { status: 'success', definition: outcome.definition, issues: [], attempts };
            }
            fallback = outcome.definition;
            request = { ...outcome, candidate: outcome.definition, issues: outcome.advisories };
        }
        if (correction >= limit) {
            return fallback
                ? { status: 'success', definition: fallback, issues: [], attempts }
                : { status: 'exhausted', issues: outcome.issues, attempts };
        }
        attempts++;
        raw = await hooks.correct(buildCorrectionRequest(request, correction + 1));
    }
}

/**
 * Raised when every internal attempt failed; carries diagnostics for developers, never shown to users.
 *
 * @private
 */
export class GenerationExhaustedError extends Error {
    public readonly issues: CandidateIssue[];

    public constructor(issues: CandidateIssue[]) {
        super('AI_WORKFLOW_INVALID');
        Object.setPrototypeOf(this, GenerationExhaustedError.prototype);
        this.issues = issues;
    }
}

/**
 * Raised when a request was cancelled, superseded or its component destroyed; surfaces nothing to the user.
 *
 * @private
 */
export class GenerationSupersededError extends Error {
    public constructor() {
        super('AI_REQUEST_SUPERSEDED');
        Object.setPrototypeOf(this, GenerationSupersededError.prototype);
    }
}
