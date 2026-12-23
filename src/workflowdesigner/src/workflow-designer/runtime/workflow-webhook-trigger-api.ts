/**
 * Defines the message passed to `triggerWebhook`. Your backend receives the HTTP webhook, verifies
 * it (authentication, signature, authorization), and forwards this message to the page over its
 * own transport, such as SignalR, WebSocket or server-sent events.
 *
 * Only `workflowId` and `triggerId` are needed to find the trigger. `payload` is your own data;
 * the run reads it as `$.input.response`, so the next steps can use it.
 */
export interface WorkflowWebhookTriggerMessage {
    /** Specifies the ID of the loaded workflow. It must match the workflow's `id`. */
    workflowId: string;

    /** Specifies the ID of the WebhookTrigger step to start. */
    triggerId: string;

    /** Specifies your own data for the run. Steps read it through `$.input.response`. */
    payload?: unknown;

    /**
     * Set to `true` by the host after it has verified the request against the
     * trigger's `authMode` (signature, API key, bearer token...). Required when
     * the WebhookTrigger step's `authMode` is anything other than `'None'`.
     */
    authenticated?: boolean;
}
