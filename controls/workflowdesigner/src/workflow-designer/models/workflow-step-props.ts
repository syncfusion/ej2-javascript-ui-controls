/**
 * Typed `props` contracts shared by the property editors.
 */

import {
    WorkflowApprovalDecision,
    WorkflowAuthMode,
    WorkflowHttpMethod,
    WorkflowResponseMode,
    WorkflowVariableOperator,
    WorkflowVariableValueType
} from './workflow-enums';
import { ConditionRule, WorkflowInputFieldModel } from './workflow-shared-types';

/**
 * Webhook Trigger start step props. Defines the webhook endpoint contract.
 *
 * This interface stores the configuration that a workflow author defines for a webhook trigger.
 * The Workflow Designer UI allows users to specify HTTP method, path, and authentication requirements.
 * Actual enforcement of these requirements (method validation, authentication, authorization)
 * is handled exclusively by the backend before the event reaches the browser runtime.
 *
 * ## Frontend Configuration Role
 *
 * The Workflow Designer allows users to define:
 * - `method`: HTTP method the endpoint accepts (GET, POST, PUT, PATCH, DELETE)
 * - `path`: Relative URL path for this webhook (e.g., "expenses/created")
 * - `authMode`: Authentication strategy (None, Basic, ApiKeyHeader, Bearer, HmacSha256, Custom)
 * - `authRef`: Reference to backend authentication configuration (never a secret)
 * - `payloadSchema`: Schema describing expected webhook payload structure
 * - `responseMode`: Whether to respond immediately (Immediate only in v1) or after processing
 * - `responseCode`: HTTP status code for webhook response
 * - `responseBody`: Optional response body template
 *
 * ## Backend Enforcement Role
 *
 * The backend:
 * - Maps the configured `path` to this workflow and trigger
 * - Validates incoming HTTP `method` matches the configured method; returns 405 if mismatch
 * - Enforces `authMode` (Basic, Bearer, ApiKeyHeader, HmacSha256, or Custom)
 * - Looks up secrets/credentials using `authRef`; rejects unauthorized requests with 401/403
 * - Validates payload against `payloadSchema` if strict validation is enabled
 * - Returns appropriate HTTP status code and response body
 * - Forwards the event to the page (through any transport, such as SignalR or WebSocket) only after
 *   authentication and validation succeed, where the host calls `triggerWebhook()`
 *
 * ## Transport Configuration (Not Stored Here)
 *
 * The workflow does NOT store:
 * - Transport endpoints such as a SignalR hub URL (part of the host application, not the workflow)
 * - Workflow ID (part of component configuration, not workflow definition)
 * - Deployment environment settings (belong in app config)
 *
 * The host owns the transport and passes each verified message to `triggerWebhook()`:
 * ```typescript
 * const designer = new WorkflowDesigner({ workflowId: 'expense-workflow' });
 * connection.on('WorkflowWebhookTriggered', (message) => designer.triggerWebhook(message));
 * ```
 *
 * ## Example Workflow Definition
 *
 * ```json
 * {
 *   "id": "webhookTrigger",
 *   "stepType": "WebhookTrigger",
 *   "props": {
 *     "method": "POST",
 *     "path": "expenses/created",
 *     "authMode": "ApiKeyHeader",
 *     "authRef": "expense-webhook-key",
 *     "responseMode": "Immediate",
 *     "responseCode": 202,
 *     "payloadSchema": [...]
 *   }
 * }
 * ```
 *
 * ## Backend Configuration Reference
 *
 * The backend uses `authRef` to look up secrets:
 * ```json
 * {
 *   "WebhookCredentials": {
 *     "expense-webhook-key": {
 *       "Type": "ApiKeyHeader",
 *       "HeaderName": "X-Webhook-Key",
 *       "SecretRef": "expense-webhook-secret"
 *     }
 *   }
 * }
 * ```
 *
 * The secret itself is stored securely (environment variable, Key Vault, Secrets Manager).
 *
 * @private
 */
export interface WebhookTriggerStepProps {
    /**
     * HTTP method that the webhook endpoint accepts.
     * Supported values: GET, POST, PUT, PATCH, DELETE.
     *
     * Backend validates that the incoming HTTP request method matches this value.
     * Requests with mismatched methods are rejected with 405 Method Not Allowed.
     * Required field.
     */
    method: WorkflowHttpMethod;

    /**
     * Relative URL path for the webhook endpoint.
     * Example: "expenses/created" or "orders/{id}/webhook"
     *
     * Should be URL-safe (alphanumeric, forward slashes, hyphens, underscores, curly braces).
     * Frontend normalizes by removing leading/trailing slashes.
     * Backend maps this path to trigger location.
     *
     * Not the full URL:
     * ❌ "https://api.example.com/webhooks/expenses"
     * ✓ "expenses"
     * ✓ "orders/created"
     * ✓ "integrations/slack/events"
     *
     * Required field.
     */
    path: string;

    /**
     * Authentication strategy enforced by the backend for incoming webhook requests.
     * Supported values: None, Basic, ApiKeyHeader, Bearer, HmacSha256, Custom.
     * Default: None
     *
     * - `None`: No authentication required.
     * - `Basic`: HTTP Basic Authentication (Authorization: Basic <base64>).
     * - `ApiKeyHeader`: Custom header with API key (authRef specifies credential ID, authHeaderName specifies header).
     * - `Bearer`: Bearer token (Authorization: Bearer <token>, authRef specifies credential ID).
     * - `HmacSha256`: HMAC-SHA256 signature (authRef specifies credential ID, authSignatureHeaderName specifies signature header).
     * - `Custom`: Delegated to custom authentication handler.
     *
     * Frontend stores only the mode; backend handles validation.
     * Optional field (defaults to None).
     */
    authMode?: WorkflowAuthMode;

    /**
     * Reference to authentication credential configuration.
     * This identifies WHICH credential to use, not the credential itself or its header name.
     *
     * Examples:
     * - "expense-webhook-api-key" → backend looks up this credential in store
     * - "slack-verification-token" → backend retrieves this credential
     *
     * Frontend must never store actual secrets here.
     * ✓ authRef: "expense-webhook-credential"
     *
     * Required if authMode is not 'None'.
     * Optional field (only needed when authMode is set).
     */
    authRef?: string;

    /**
     * HTTP header name for ApiKeyHeader authentication mode.
     * Only meaningful when authMode === 'ApiKeyHeader'.
     *
     * Examples:
     * - "X-API-Key"
     * - "X-Webhook-Key"
     * - "Authorization" (not recommended - use Bearer mode instead)
     *
     * Backend uses this header name when validating incoming requests.
     * Frontend displays this in property panel only when authMode is 'ApiKeyHeader'.
     *
     * Optional field (only needed when authMode === 'ApiKeyHeader').
     */
    authHeaderName?: string;

    /**
     * HTTP header name for HMAC-SHA256 signature.
     * Only meaningful when authMode === 'HmacSha256'.
     *
     * Examples:
     * - "X-Webhook-Signature"
     * - "X-Hub-Signature"
     * - "X-Signature-Sha256"
     *
     * Backend uses this header name when computing and validating HMAC signatures.
     * Frontend displays this in property panel only when authMode is 'HmacSha256'.
     *
     * Optional field (only needed when authMode === 'HmacSha256').
     */
    authSignatureHeaderName?: string;

    /**
     * HTTP response mode for the webhook request.
     * Supported values: Immediate, LastNode (LastNode not fully supported in v1).
     * Default: Immediate
     *
     * - `Immediate`: Return HTTP response immediately (202 Accepted).
     *   Workflow executes asynchronously. Best for most use cases.
     * - `LastNode`: Not reliably supported yet. Scheduled for v2 with server-side execution.
     *
     * For v1, only Immediate is recommended.
     * Optional field (defaults to Immediate).
     */
    responseMode?: WorkflowResponseMode;

    /**
     * HTTP status code for webhook response.
     * Common values: 200, 202, 204, 400, 401, 403, 500.
     * Default: 202 (Accepted)
     *
     * - 202 (Accepted): Recommended. Indicates async processing.
     * - 200 (OK): Use only if response body contains meaningful data.
     *
     * Optional field (defaults to 202).
     */
    responseCode?: number;

    /**
     * Optional response body to return in webhook HTTP response.
     * Example:
     * ```json
     * {
     *   "status": "accepted",
     *   "executionId": "{executionId}",
     *   "workflowId": "{workflowId}"
     * }
     * ```
     *
     * Supports template variables:
     * - {executionId}: Unique ID for this webhook execution
     * - {workflowId}: Workflow identifier
     * - {triggerId}: Trigger step identifier
     * - {receivedAt}: ISO 8601 timestamp
     *
     * Optional field.
     */
    responseBody?: unknown;

    /**
     * Schema definition describing expected webhook payload structure.
     * Defines fields that external systems should send in the request body.
     *
     * Used by:
     * - Frontend: Display in property panel, used for data mapping hints
     * - Backend: Optionally validate payload structure
     * - Workflow: Reference fields in subsequent steps via $.input.response.fieldName
     *
     * Example:
     * ```typescript
     * [
     *   { name: 'expenseId', type: 'string', required: true },
     *   { name: 'amount', type: 'number', required: true },
     *   { name: 'description', type: 'string' }
     * ]
     * ```
     *
     * Optional field.
     */
    payloadSchema?: WorkflowInputFieldModel[];
}

/**
 * A single variable assignment for the Set Variable step.
 *
 * @private
 */
export interface WorkflowVariableAssignment {
    variableName: string;
    value?: unknown;
    /** How `value` is interpreted. Defaults to `'Auto'`. */
    valueType?: WorkflowVariableValueType;
    isMathOperation?: boolean;
    firstValue?: unknown;
    secondValue?: unknown;
    operator?: WorkflowVariableOperator;
}

/**
 * A single branch rule for the Switch step.
 *
 * @private
 */
export interface BranchRule {
    branchName: string;
    condition: ConditionRule;
}

/**
 * A reviewer reference for the Approve step. The host application resolves
 * user/role/group references into actual approvers; `Email` is sent directly
 * to the address. Expression-style review routing is supported through
 * templated `value` (e.g. `'{{$.input.response.managerEmail}}'`).
 *
 * @private
 */
export interface ReviewerRef {
    type: 'User' | 'Role' | 'Group' | 'Email';
    value: string;
}

/**
 * A single read-only row the reviewer sees in the approval popup.
 * Replaces the legacy `ReviewContentField` and `contentToReview` shape so
 * authors can dynamically compose any request from expressions — no fixed
 * host-side schema required.
 *
 * @private
 */
export interface ApprovalRequestField {
    /** Display label (e.g. "Amount", "Customer name"). */
    label: string;
    /**
     * Expression-capable value (e.g. `"{{$.input.response.amount}}"`) shown
     * in the approval popup. Resolved at popup-open time against the
     * current runtime context.
     */
    value: string;
}

/**
 * An approval decision result returned by the approval popup.
 *
 * @private
 */
export interface ApprovalDecisionResult {
    decision: WorkflowApprovalDecision;
    comments?: string;
    reviewedBy?: string;
    reviewedAt?: Date | string;
}
