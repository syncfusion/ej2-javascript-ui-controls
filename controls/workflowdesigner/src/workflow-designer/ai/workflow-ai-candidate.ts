import { WorkflowDefinition } from '../models/workflow-definition';
import { WorkflowConnection } from '../models/workflow-connection';
import { WorkflowStep } from '../models/workflow-step';
import { WorkflowStickyNote } from '../models/workflow-sticky-note';
import { WorkflowStepType } from '../models/workflow-enums';
import { PortResolver } from '../mapping/port-resolver';
import { NODE_CARD_SIZE } from '../rendering/node-size';
import { createWorkflowAISchema } from './workflow-ai-schema';
import {
    AI_CONNECTION_FIELDS, AI_FORBIDDEN_PROP_KEYS, AI_RESOLVED_STEP_FIELDS, AI_STEP_FIELDS, AI_TARGET_PORT,
    AI_WORKFLOW_FIELDS, AI_WORKFLOW_VERSION, UNSAFE_KEYS
} from './workflow-ai-contract';

/**
 * Pure helpers for the AI candidate pipeline: extract, sanitize, repair, graph validation.
 * Provider output is untrusted `unknown` throughout.
 *
 * @private
 */

/**
 * A recoverable problem found in a candidate. Used only for internal correction requests and developer
 * diagnostics, never rendered to the user.
 *
 * @private
 */
export interface CandidateIssue {
    code: string;
    /** Public property path, for example `workflowConnections[2].sourcePort`. */
    path: string;
    description: string;
    /** Advisory issues ask for a better workflow but never block an otherwise valid one. */
    advisory?: boolean;
}

/**
 * @private
 */
export interface ExtractResult {
    value?: Record<string, unknown>;
    issue?: CandidateIssue;
}

/**
 * @private
 */
export interface SanitizeResult {
    definition: WorkflowDefinition;
    issues: CandidateIssue[];
    /** Property paths removed because they are not part of the public AI contract. */
    removed: string[];
}

/**
 * @private
 */
export interface RepairResult {
    definition: WorkflowDefinition;
    /** Human-readable list of deterministic repairs applied (diagnostics only). */
    repairs: string[];
}

// Built once: the schema is static and enum normalisation runs for every step of every candidate.
const PUBLIC_SCHEMA: ReturnType<typeof createWorkflowAISchema> = createWorkflowAISchema();
// Same id rules the workflow validator enforces (ID_INVALID).
const VALID_ID: RegExp = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const RESERVED_IDS: string[] = ['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty'];
const SUPPORTED_STEP_TYPES: string[] = Object.keys(PUBLIC_SCHEMA.steps);

function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function issue(code: string, path: string, description: string): CandidateIssue {
    return { code, path, description };
}

function isUnsafeKey(key: string): boolean {
    return UNSAFE_KEYS.indexOf(key) !== -1;
}

/**
 * Deep-copies JSON-like data, dropping prototype-sensitive keys, functions and `undefined`.
 *
 * @param {unknown} value Provider value.
 * @returns {unknown} A safe copy.
 * @private
 */
export function cloneJson(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map((entry: unknown) => cloneJson(entry));
    }
    if (isRecord(value)) {
        const copy: Record<string, unknown> = {};
        Object.keys(value).forEach((key: string) => {
            const entry: unknown = value[`${key}`];
            if (isUnsafeKey(key) || entry === undefined || typeof entry === 'function') {
                return;
            }
            copy[`${key}`] = cloneJson(entry);
        });
        return copy;
    }
    return value;
}

/**
 * Counts the top-level JSON objects in free text (string-aware brace matching).
 *
 * @param {string} text Text to scan.
 * @returns {number} The number of balanced top-level objects.
 */
function countTopLevelObjects(text: string): number {
    let depth: number = 0;
    let count: number = 0;
    let inString: boolean = false;
    let escaped: boolean = false;
    for (let i: number = 0; i < text.length; i++) {
        const ch: string = text.charAt(i);
        if (inString) {
            if (escaped) {
                escaped = false;
            } else if (ch === '\\') {
                escaped = true;
            } else if (ch === '"') {
                inString = false;
            }
        } else if (ch === '"') {
            inString = true;
        } else if (ch === '{') {
            depth++;
        } else if (ch === '}' && depth > 0) {
            depth--;
            if (depth === 0) {
                count++;
            }
        }
    }
    return count;
}

function stripFence(text: string): string {
    const fenced: RegExpMatchArray | null = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    return (fenced ? fenced[1] : text).trim();
}

/**
 * Extracts exactly one workflow object from provider output (plain JSON, fenced JSON, or provider result
 * envelopes carrying `response` / `content`).
 *
 * @param {unknown} raw Provider output.
 * @param {number} depth Envelope nesting guard.
 * @returns {ExtractResult} The object, or the reason it could not be extracted.
 * @private
 */
export function extractWorkflowCandidate(raw: unknown, depth: number = 0): ExtractResult {
    if (depth > 3) {
        return { issue: issue('MALFORMED_RESPONSE', '$', 'Response is nested too deeply.') };
    }
    if (typeof raw === 'string') {
        const text: string = stripFence(raw);
        if (!text) {
            return { issue: issue('EMPTY_RESPONSE', '$', 'The response was empty.') };
        }
        let parsed: unknown;
        try {
            parsed = JSON.parse(text) as unknown;
        } catch (error) {
            return countTopLevelObjects(text) > 1
                ? { issue: issue('MULTIPLE_CANDIDATES', '$', 'Return exactly one workflow object.') }
                : { issue: issue('MALFORMED_JSON', '$', 'The response is not valid JSON.') };
        }
        return extractWorkflowCandidate(parsed, depth + 1);
    }
    if (Array.isArray(raw)) {
        return { issue: issue('NOT_AN_OBJECT', '$', 'Return one workflow object, not an array.') };
    }
    if (!isRecord(raw)) {
        return { issue: issue(raw === null || raw === undefined ? 'EMPTY_RESPONSE' : 'NOT_AN_OBJECT', '$', 'No workflow object was returned.') };
    }
    if (raw.workflowSteps === undefined) {
        const wrapper: string[] = ['response', 'content', 'workflow', 'definition'].filter((key: string) => raw[`${key}`] !== undefined);
        if (wrapper.length === 1) {
            return extractWorkflowCandidate(raw[`${wrapper[0]}`], depth + 1);
        }
    }
    return { value: raw };
}

function stripProps(props: unknown, stepType: string, path: string, removed: string[]): Record<string, unknown> {
    const source: Record<string, unknown> = isRecord(props) ? cloneJson(props) as Record<string, unknown> : {};
    Object.keys(source).forEach((key: string) => {
        if (key.charAt(0) === '_' || key.charAt(0) === '$' || (stepType === 'AI' && AI_FORBIDDEN_PROP_KEYS.indexOf(key) !== -1)) {
            delete source[`${key}`];
            removed.push(path + '.' + key);
        }
    });
    return source;
}

function canonicalStepType(value: unknown): string {
    if (typeof value !== 'string') {
        return '';
    }
    const trimmed: string = value.trim();
    const match: string[] = SUPPORTED_STEP_TYPES.filter((type: string) => type.toLowerCase() === trimmed.toLowerCase());
    return match.length ? match[0] : trimmed;
}

function sanitizeStep(
    raw: unknown,
    index: number,
    seen: { [id: string]: boolean },
    issues: CandidateIssue[],
    removed: string[]
): WorkflowStep | null {
    const path: string = 'workflowSteps[' + String(index) + ']';
    if (!isRecord(raw)) {
        issues.push(issue('STEP_NOT_AN_OBJECT', path, 'Each step must be an object.'));
        return null;
    }
    Object.keys(raw).forEach((key: string) => {
        if (AI_STEP_FIELDS.indexOf(key) === -1) {
            removed.push(path + '.' + key + (AI_RESOLVED_STEP_FIELDS.indexOf(key) !== -1 ? ' (resolved by designer defaults)' : ''));
        }
    });
    const stepType: string = canonicalStepType(raw.stepType);
    const id: string = typeof raw.id === 'string' ? raw.id.trim() : '';
    if (!id) {
        issues.push(issue('STEP_ID_MISSING', path + '.id', 'Every step needs a unique non-empty id.'));
    } else if (seen[`${id}`]) {
        issues.push(issue('STEP_ID_DUPLICATE', path + '.id', 'Step ids must be unique.'));
    }
    seen[`${id}`] = true;
    if (SUPPORTED_STEP_TYPES.indexOf(stepType) === -1) {
        issues.push(issue('STEP_TYPE_UNSUPPORTED', path + '.stepType', 'stepType must be one of: ' + SUPPORTED_STEP_TYPES.join(', ') + '.'));
    }
    const step: WorkflowStep = { id, stepType: stepType as WorkflowStepType, props: stripProps(raw.props, stepType, path + '.props', removed) };
    if (typeof raw.label === 'string') {
        step.label = raw.label.trim();
    }
    if (typeof raw.customStepId === 'string' && raw.customStepId) {
        step.customStepId = raw.customStepId;
    }
    if (isRecord(raw.customProps)) {
        step.customProps = cloneJson(raw.customProps) as Record<string, unknown>;
    }
    if (isRecord(raw.errorHandling)) {
        step.errorHandling = cloneJson(raw.errorHandling) as WorkflowStep['errorHandling'];
    }
    const position: unknown = raw.position;
    if (isRecord(position) && typeof position.x === 'number' && typeof position.y === 'number'
        && isFinite(position.x) && isFinite(position.y)) {
        step.position = { x: Math.round(position.x), y: Math.round(position.y) };
    } else if (position !== undefined) {
        removed.push(path + '.position');
    }
    return step;
}

function sanitizeConnection(raw: unknown, index: number, issues: CandidateIssue[], removed: string[]): WorkflowConnection | null {
    const path: string = 'workflowConnections[' + String(index) + ']';
    if (!isRecord(raw)) {
        issues.push(issue('CONNECTION_NOT_AN_OBJECT', path, 'Each connection must be an object.'));
        return null;
    }
    const connection: Record<string, unknown> = {};
    Object.keys(raw).forEach((key: string) => {
        if (AI_CONNECTION_FIELDS.indexOf(key) === -1) {
            removed.push(path + '.' + key);
        } else if (typeof raw[`${key}`] === 'string') {
            connection[`${key}`] = (raw[`${key}`] as string).trim();
        } else {
            removed.push(path + '.' + key);
        }
    });
    return connection as WorkflowConnection;
}

/**
 * Projects a candidate onto the public AI contract. Unknown top-level, step and connection properties are
 * stripped (and listed in `removed`); size, appearance and state appearance are always dropped. Structural
 * defects that cannot be fixed without guessing are returned as issues.
 *
 * @param {Record<string, unknown>} candidate The extracted candidate object.
 * @param {WorkflowDefinition} [current] The current workflow; unchanged steps get their layout back from it.
 * @returns {SanitizeResult} The sanitized definition, issues and removed paths.
 * @private
 */
export function sanitizeWorkflowCandidate(candidate: Record<string, unknown>, current?: WorkflowDefinition): SanitizeResult {
    const issues: CandidateIssue[] = [];
    const removed: string[] = [];
    Object.keys(candidate).forEach((key: string) => {
        if (AI_WORKFLOW_FIELDS.indexOf(key) === -1) {
            removed.push(key);
        }
    });
    const version: unknown = candidate.schemaVersion !== undefined ? candidate.schemaVersion : candidate.version;
    if (version !== undefined && version !== AI_WORKFLOW_VERSION) {
        issues.push(issue('WORKFLOW_VERSION', 'schemaVersion', 'schemaVersion must be "' + AI_WORKFLOW_VERSION + '".'));
    }
    const definition: WorkflowDefinition = {
        schemaVersion: AI_WORKFLOW_VERSION as WorkflowDefinition['schemaVersion'],
        workflowSteps: [],
        workflowConnections: [],
        stickyNotes: []
    };
    if (typeof candidate.id === 'string') {
        definition.id = candidate.id;
    }
    if (typeof candidate.name === 'string') {
        definition.name = candidate.name;
    }
    if (!Array.isArray(candidate.workflowSteps) || !candidate.workflowSteps.length) {
        issues.push(issue('STEPS_MISSING', 'workflowSteps', 'workflowSteps must be a non-empty array.'));
    } else {
        const seen: { [id: string]: boolean } = Object.create(null);
        candidate.workflowSteps.forEach((raw: unknown, index: number) => {
            const step: WorkflowStep | null = sanitizeStep(raw, index, seen, issues, removed);
            if (step) {
                definition.workflowSteps.push(step);
            }
        });
    }
    if (!Array.isArray(candidate.workflowConnections)) {
        issues.push(issue('CONNECTIONS_MISSING', 'workflowConnections', 'workflowConnections must be an array.'));
    } else {
        candidate.workflowConnections.forEach((raw: unknown, index: number) => {
            const connection: WorkflowConnection | null = sanitizeConnection(raw, index, issues, removed);
            if (connection) {
                definition.workflowConnections.push(connection);
            }
        });
    }
    restoreFromCurrent(definition, current);
    return { definition, issues, removed };
}

/**
 * Unchanged steps (same id and type as in the current workflow) keep their size and appearance and sticky
 * notes are kept as they are; the model never decides them.
 *
 * @param {WorkflowDefinition} definition The sanitized definition to update.
 * @param {WorkflowDefinition} [current] The current workflow to restore unchanged step properties from.
 * @returns {void} Nothing.
 */
function restoreFromCurrent(definition: WorkflowDefinition, current?: WorkflowDefinition): void {
    if (!current) {
        return;
    }
    const existing: { [id: string]: WorkflowStep } = Object.create(null);
    (current.workflowSteps || []).forEach((step: WorkflowStep) => {
        if (step.id) {
            existing[`${step.id}`] = step;
        }
    });
    definition.workflowSteps.forEach((step: WorkflowStep) => {
        const before: WorkflowStep | undefined = step.id ? existing[`${step.id}`] : undefined;
        if (!before || before.stepType !== step.stepType) {
            return;
        }
        ['size', 'appearance', 'stateAppearance'].forEach((key: string) => {
            const value: unknown = (before as unknown as Record<string, unknown>)[`${key}`];
            if (value !== undefined) {
                (step as unknown as Record<string, unknown>)[`${key}`] = cloneJson(value);
            }
        });
    });
    definition.stickyNotes = (current.stickyNotes || []).map((note: WorkflowStickyNote) => cloneJson(note) as WorkflowStickyNote);
}

function stepIndex(definition: WorkflowDefinition): { [id: string]: WorkflowStep } {
    const map: { [id: string]: WorkflowStep } = Object.create(null);
    definition.workflowSteps.forEach((step: WorkflowStep) => {
        if (step.id) {
            map[`${step.id}`] = step;
        }
    });
    return map;
}

function signature(connection: WorkflowConnection): string {
    return [connection.sourceStepId, connection.sourcePort, connection.targetStepId, connection.targetPort].join('|');
}

/**
 * Deterministic, semantics-preserving repairs only:
 * - `targetPort` becomes the sole public input port;
 * - a port name that differs from the real port only by case is canonicalised;
 * - a missing `sourcePort` becomes the step's only output port (never chosen among several);
 * - exact duplicate connections are removed;
 * - connections into a trigger or out of a terminal step are removed.
 * Everything else (fan-out, dangling references, wrong ports, branch collapse, unreachable steps) is left
 * for validation and internal regeneration, because fixing it would mean guessing the user's intent.
 *
 * @param {WorkflowDefinition} definition A sanitized definition (not mutated).
 * @returns {RepairResult} The repaired copy and the list of repairs.
 * @private
 */
export function repairWorkflowCandidate(definition: WorkflowDefinition): RepairResult {
    const repairs: string[] = [];
    const steps: { [id: string]: WorkflowStep } = stepIndex(definition);
    const seen: { [key: string]: boolean } = Object.create(null);
    const connections: WorkflowConnection[] = [];
    definition.workflowConnections.forEach((original: WorkflowConnection, index: number) => {
        const connection: WorkflowConnection = { ...original };
        const source: WorkflowStep | undefined = connection.sourceStepId ? steps[`${connection.sourceStepId}`] : undefined;
        const target: WorkflowStep | undefined = connection.targetStepId ? steps[`${connection.targetStepId}`] : undefined;
        const label: string = 'workflowConnections[' + String(index) + ']';
        if (connection.targetPort !== AI_TARGET_PORT) {
            connection.targetPort = AI_TARGET_PORT;
            repairs.push(label + '.targetPort set to input');
        }
        if (source) {
            const ports: string[] = PortResolver.getOutputPorts(source);
            if (!ports.length) {
                repairs.push(label + ' removed (terminal step has no outgoing connections)');
                return;
            }
            const matched: string[] = ports.filter((port: string) => port.toLowerCase() === String(connection.sourcePort || '').toLowerCase());
            if (matched.length === 1 && matched[0] !== connection.sourcePort) {
                connection.sourcePort = matched[0];
                repairs.push(label + '.sourcePort canonicalised');
            } else if (!connection.sourcePort && ports.length === 1) {
                connection.sourcePort = ports[0];
                repairs.push(label + '.sourcePort set to the only output port');
            }
        }
        if (target && PortResolver.isTrigger(target.stepType)) {
            repairs.push(label + ' removed (trigger cannot have incoming connections)');
            return;
        }
        const key: string = signature(connection);
        if (seen[`${key}`]) {
            repairs.push(label + ' removed (exact duplicate)');
            return;
        }
        seen[`${key}`] = true;
        connections.push(connection);
    });
    // Missing or clashing connection ids are structural, so they are generated rather than sent back for correction.
    const used: { [id: string]: boolean } = Object.create(null);
    definition.workflowSteps.forEach((step: WorkflowStep) => { if (step.id) { used[`${step.id}`] = true; } });
    (definition.stickyNotes || []).forEach((note: { id?: string }) => { if (note.id) { used[`${note.id}`] = true; } });
    connections.forEach((connection: WorkflowConnection, index: number) => {
        if (connection.id && VALID_ID.test(connection.id) && RESERVED_IDS.indexOf(connection.id) === -1 && !used[`${connection.id}`]) {
            used[`${connection.id}`] = true;
            return;
        }
        const base: string = ('conn_' + [connection.sourceStepId, connection.sourcePort, connection.targetStepId].join('_')).replace(/[^A-Za-z0-9_-]/g, '_');
        let candidate: string = base;
        for (let n: number = 2; used[`${candidate}`]; n++) {
            candidate = base + '_' + String(n);
        }
        used[`${candidate}`] = true;
        repairs.push('workflowConnections[' + String(index) + '].id ' + (connection.id ? 'replaced (invalid or duplicate)' : 'generated'));
        connection.id = candidate;
    });
    return { definition: { ...definition, workflowConnections: connections }, repairs };
}

/**
 * Strict graph-integrity validation for AI candidates. Stricter than the interactive validator on purpose
 * (unreachable steps are errors here); the editor keeps accepting incomplete temporary states.
 *
 * @param {WorkflowDefinition} definition A sanitized, repaired definition.
 * @returns {CandidateIssue[]} Every graph problem found.
 * @private
 */
export function validateCandidateGraph(definition: WorkflowDefinition): CandidateIssue[] {
    const issues: CandidateIssue[] = [];
    const steps: { [id: string]: WorkflowStep } = stepIndex(definition);
    const outgoing: { [id: string]: string[] } = Object.create(null);
    const portUse: { [key: string]: number } = Object.create(null);
    const targetsBySource: { [id: string]: { [port: string]: string } } = Object.create(null);
    const seen: { [key: string]: boolean } = Object.create(null);
    definition.workflowConnections.forEach((connection: WorkflowConnection, index: number) => {
        const path: string = 'workflowConnections[' + String(index) + ']';
        const source: WorkflowStep | undefined = connection.sourceStepId ? steps[`${connection.sourceStepId}`] : undefined;
        const target: WorkflowStep | undefined = connection.targetStepId ? steps[`${connection.targetStepId}`] : undefined;
        if (!source) {
            issues.push(issue('CONNECTION_SOURCE_MISSING', path + '.sourceStepId', 'sourceStepId must reference an existing step.'));
        }
        if (!target) {
            issues.push(issue('CONNECTION_TARGET_MISSING', path + '.targetStepId', 'targetStepId must reference an existing step.'));
        }
        if (!source || !target) {
            return;
        }
        if (source === target) {
            issues.push(issue('CONNECTION_SELF', path, 'A step cannot connect to itself.'));
        }
        const ports: string[] = PortResolver.getOutputPorts(source);
        const port: string = connection.sourcePort || '';
        if (ports.indexOf(port) === -1) {
            issues.push(issue('SOURCE_PORT_INVALID', path + '.sourcePort', 'sourcePort for ' + source.stepType + ' step "' + source.id + '" must be one of: '
                + (ports.length ? ports.join(', ') : 'none (terminal step)') + '.'));
        }
        if (connection.targetPort !== AI_TARGET_PORT) {
            issues.push(issue('TARGET_PORT_INVALID', path + '.targetPort', 'targetPort must be "input".'));
        }
        if (PortResolver.isTrigger(target.stepType)) {
            issues.push(issue('TRIGGER_INCOMING', path + '.targetStepId', 'Trigger steps cannot have incoming connections.'));
        }
        const key: string = signature(connection);
        if (seen[`${key}`]) {
            issues.push(issue('CONNECTION_DUPLICATE', path, 'Duplicate connection.'));
        }
        seen[`${key}`] = true;
        const useKey: string = source.id + '|' + port;
        portUse[`${useKey}`] = (portUse[`${useKey}`] || 0) + 1;
        if (portUse[`${useKey}`] === 2 && !PortResolver.allowsFanOut(source, port)) {
            issues.push(issue('FANOUT', path + '.sourcePort', 'Output port "' + port + '" of step "' + source.id
                + '" already has a connection; each output port may have only one outgoing connection. Route parallel work through distinct ports or chain the steps.'));
        }
        if (!outgoing[`${source.id}`]) {
            outgoing[`${source.id}`] = [];
            targetsBySource[`${source.id}`] = Object.create(null);
        }
        (outgoing[`${source.id}`] as string[]).push(String(target.id));
        targetsBySource[`${source.id}`][`${port}`] = String(target.id);
    });
    Object.keys(targetsBySource).forEach((sourceId: string) => {
        const source: WorkflowStep = steps[`${sourceId}`];
        if (!PortResolver.isMultiOutputStep(source)) {
            return;
        }
        const targets: string[] = Object.keys(targetsBySource[`${sourceId}`]).map((port: string) => targetsBySource[`${sourceId}`][`${port}`]);
        if (targets.length > 1 && targets.every((target: string) => target === targets[0])) {
            issues.push(issue('BRANCH_COLLAPSE', 'workflowSteps[id=' + sourceId + ']', 'The branches of ' + source.stepType + ' step "' + sourceId
                + '" all lead to the same step; give each branch its own route.'));
        }
    });
    const triggers: WorkflowStep[] = definition.workflowSteps.filter((step: WorkflowStep) => PortResolver.isTrigger(step.stepType));
    if (!triggers.length) {
        issues.push(issue('TRIGGER_REQUIRED', 'workflowSteps', 'The workflow needs at least one trigger step.'));
    }
    const reachable: { [id: string]: boolean } = Object.create(null);
    const queue: string[] = triggers.map((step: WorkflowStep) => String(step.id));
    queue.forEach((id: string) => { reachable[`${id}`] = true; });
    while (queue.length) {
        const current: string = queue.shift() as string;
        (outgoing[`${current}`] || []).forEach((next: string) => {
            if (!reachable[`${next}`]) {
                reachable[`${next}`] = true;
                queue.push(next);
            }
        });
    }
    definition.workflowSteps.forEach((step: WorkflowStep, index: number) => {
        if (!PortResolver.isTrigger(step.stepType) && step.id && !reachable[`${step.id}`]) {
            issues.push(issue('UNREACHABLE_STEP', 'workflowSteps[' + String(index) + ']', 'Step "' + step.id
                + '" is not reachable from a trigger; connect it into the flow or remove it.'));
        }
    });
    return issues;
}

function normalizeBySchema(value: unknown, node: unknown): unknown {
    if (!isRecord(node)) {
        return value;
    }
    if (Array.isArray(node.enum) && typeof value === 'string') {
        const matches: unknown[] = node.enum.filter((option: unknown) => typeof option === 'string' && option.toLowerCase() === value.trim().toLowerCase());
        return matches.length === 1 ? matches[0] : value;
    }
    if (isRecord(node.properties) && isRecord(value)) {
        const properties: Record<string, unknown> = node.properties;
        Object.keys(value).forEach((key: string) => {
            if (Object.prototype.hasOwnProperty.call(properties, key)) {
                value[`${key}`] = normalizeBySchema(value[`${key}`], properties[`${key}`]);
            }
        });
        return value;
    }
    if (isRecord(node.items) && Array.isArray(value)) {
        return value.map((entry: unknown) => normalizeBySchema(entry, node.items));
    }
    return value;
}

/**
 * Canonicalises enum casing in a step's props using the public AI schema (for example `get` -> `GET`).
 * Values that match no enum option are left for validation.
 *
 * @param {WorkflowStep} step A sanitized step.
 * @returns {Record<string, unknown>} The step props with canonical enum casing.
 * @private
 */
export function normalizeStepEnums(step: WorkflowStep): Record<string, unknown> {
    const props: Record<string, unknown> = isRecord(step.props) ? step.props : {};
    const spec: unknown = PUBLIC_SCHEMA.steps[`${String(step.stepType)}`];
    if (!isRecord(spec) || !isRecord(spec.properties)) {
        return props;
    }
    return normalizeBySchema(props, { properties: spec.properties }) as Record<string, unknown>;
}

const APPROVAL_REQUEST: RegExp = /\b(approv\w*|sign[- ]?off|authori[sz]\w*|manager review|review and decide)\b/i;
const BRANCH_REQUEST: RegExp = /\b(if|otherwise|else|unless|depending|based on|abnormal|exceptions?|missing|invalid|reject\w*|fail\w*|escalat\w*|threshold|compare\w*|either|per category|by (status|type|region|priority))\b/i;
const DISPLAY_REQUEST: RegExp = /\b(details?|display|show|summary|report|preview|overview|results?)\b/i;

/**
 * Advisory checks that make the model use the available step types: approvals become Approve steps, decisions
 * become Condition or Switch branches, and results shown to people go through a Formatter. They only fire when
 * the request itself asks for it, and they never block a workflow that is otherwise valid.
 *
 * @param {WorkflowDefinition} definition A valid definition.
 * @param {string} requestText The user's request and confirmed requirements.
 * @returns {CandidateIssue[]} Advisory issues.
 * @private
 */
export function validateStepUsage(definition: WorkflowDefinition, requestText: string): CandidateIssue[] {
    const types: string[] = definition.workflowSteps.map((entry: WorkflowStep) => String(entry.stepType));
    const has: (type: string) => boolean = (type: string): boolean => types.indexOf(type) !== -1;
    const issues: CandidateIssue[] = [];
    if (APPROVAL_REQUEST.test(requestText) && !has('Approve')) {
        issues.push({
            code: 'USAGE_APPROVE', path: 'workflowSteps', advisory: true,
            description: 'The request needs a human approval: add an Approve step and route '
                + 'approved and declined separately.'
        });
    }
    if (BRANCH_REQUEST.test(requestText) && !has('Condition') && !has('Switch') && !has('Approve') && types.length > 3) {
        issues.push({
            code: 'USAGE_BRANCH', path: 'workflowSteps', advisory: true,
            description: 'The request contains a decision or exception path: use a Condition (two outcomes) '
                + 'or Switch (several cases) with a separate route for each outcome instead of one straight line.'
        });
    }
    if (DISPLAY_REQUEST.test(requestText) && types.length > 3 && !has('Formatter')) {
        issues.push({
            code: 'USAGE_FORMATTER', path: 'workflowSteps', advisory: true,
            description: 'Details are shown to people: add a Formatter step after the step that produces them '
                + '(inputSource PreviousStep, format Text/Markdown/Table).'
        });
    }
    return issues;
}

/**
 * Advisory check on the model's coordinates: every step needs a position and nodes must not overlap.
 *
 * @param {WorkflowDefinition} definition A valid definition.
 * @returns {CandidateIssue[]} Advisory issues.
 * @private
 */
export function validateStepPositions(definition: WorkflowDefinition): CandidateIssue[] {
    const issues: CandidateIssue[] = [];
    const missing: string[] = definition.workflowSteps
        .filter((entry: WorkflowStep) => !entry.position)
        .map((entry: WorkflowStep) => String(entry.id));
    if (missing.length) {
        issues.push({
            code: 'POSITION_MISSING', path: 'workflowSteps[id=' + missing[0] + '].position', advisory: true,
            description: 'Every step needs a position {x, y} (node centre).'
        });
        return issues;
    }
    const half: (entry: WorkflowStep) => { w: number; h: number } = (entry: WorkflowStep) => ({
        w: NODE_CARD_SIZE / 2,
        h: (entry.stepType === 'Switch' ? PortResolver.getSwitchNodeHeight(entry) : NODE_CARD_SIZE) / 2
    });
    const steps: WorkflowStep[] = definition.workflowSteps;
    for (let i: number = 0; i < steps.length; i++) {
        for (let j: number = i + 1; j < steps.length; j++) {
            const a: WorkflowStep = steps[parseInt(i.toString(), 10)];
            const b: WorkflowStep = steps[parseInt(j.toString(), 10)];
            const ha: { w: number; h: number } = half(a);
            const hb: { w: number; h: number } = half(b);
            if (Math.abs((a.position as { x: number }).x - (b.position as { x: number }).x) < ha.w + hb.w
                && Math.abs((a.position as { y: number }).y - (b.position as { y: number }).y) < ha.h + hb.h) {
                issues.push({
                    code: 'POSITION_OVERLAP',
                    path: 'workflowSteps[id=' + String(a.id) + '].position',
                    advisory: true,
                    description: 'Steps "' + String(a.id) + '" and "' + String(b.id)
                        + '" overlap; keep at least 120 between node edges.'
                });
                return issues;
            }
        }
    }
    return issues;
}
