import { CURRENT_WORKFLOW_SCHEMA_VERSION } from '../models/workflow-definition';

/**
 * Public workflow contract used by AI Assist.
 *
 * Everything here is derived from the public exported workflow JSON that
 * `WorkflowJsonSerializer.serialize` emits and `deserialize` accepts. The
 * workflow format version is the serializer's own constant; AI Assist has no
 * version of its own inside workflow JSON.
 *
 * @private
 */
export const AI_WORKFLOW_VERSION: string = CURRENT_WORKFLOW_SCHEMA_VERSION;

/**
 * Top-level properties a generated workflow may carry.
 * `version` (legacy import alias) is deliberately absent.
 *
 * @private
 */
export const AI_WORKFLOW_FIELDS: string[] = ['schemaVersion', 'id', 'name', 'workflowSteps', 'workflowConnections', 'stickyNotes'];

/**
 * Step properties the model may author, including the node `position` (the model lays the workflow out).
 * `customProps`, `size`, `appearance` and `stateAppearance` are exported by the serializer but resolved
 * internally (custom step schema snapshot, designer defaults), so the model never sets them.
 *
 * @private
 */
export const AI_STEP_FIELDS: string[] = ['id', 'stepType', 'label', 'props', 'customStepId', 'position', 'errorHandling'];

/**
 * Step properties exported by the serializer that AI output must not set (they are restored from the
 * current workflow for unchanged steps, otherwise resolved by the standard defaults path).
 *
 * @private
 */
export const AI_RESOLVED_STEP_FIELDS: string[] = ['customProps', 'size', 'appearance', 'stateAppearance'];

/**
 * Connection properties the model may author; connector styling is resolved by connection defaults.
 *
 * @private
 */
export const AI_CONNECTION_FIELDS: string[] = ['id', 'sourceStepId', 'targetStepId', 'sourcePort', 'targetPort', 'label'];

/**
 * Step props keys that are never legitimate model output (secrets and internal switches).
 *
 * @private
 */
export const AI_FORBIDDEN_PROP_KEYS: string[] = ['credential', 'apiKey', 'mode'];

/**
 * Keys that must never be copied from provider output into designer objects.
 *
 * @private
 */
export const UNSAFE_KEYS: string[] = ['__proto__', 'constructor', 'prototype'];

/**
 * The only target port a connection may use.
 *
 * @private
 */
export const AI_TARGET_PORT: string = 'input';
