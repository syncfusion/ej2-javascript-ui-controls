/**
 * Shared status vocabulary of the AI primitives.
 */

/**
 * Execution state of a unit of work shown by a primitive (a tool call, a step, a run).
 * ```props
 * Queued :- The work is waiting to start.
 * Running :- The work is in progress.
 * Waiting :- The work waits for input or an approval (see `WaitReason`).
 * Paused :- The work was paused.
 * Failed :- The work ended with an error.
 * Completed :- The work ended successfully.
 * Cancelled :- The work was cancelled or denied.
 * ```
 */
export type ExecutionStatus = 'Queued' | 'Running' | 'Waiting' | 'Paused' | 'Failed' | 'Completed' | 'Cancelled';

/**
 * Why a `Waiting` unit of work is blocked.
 * ```props
 * Input :- It needs input from the user.
 * Approval :- It needs an approval from the user.
 * ```
 */
export type WaitReason = 'Input' | 'Approval';

/**
 * State of a human approval.
 * ```props
 * Pending :- No decision has been made yet.
 * Approved :- The request was approved as is.
 * Rejected :- The request was rejected.
 * Edited :- The request was approved with edits.
 * ```
 */
export type ApprovalState = 'Pending' | 'Approved' | 'Rejected' | 'Edited';

/**
 * Risk level of an action.
 * ```props
 * Low :- Low risk.
 * Medium :- Medium risk.
 * High :- High risk.
 * Critical :- Critical risk.
 * ```
 */
export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

/**
 * Default labels of the shared status and risk values. Every primitive merges them into its own `L10n` defaults,
 * so `status.<status>` and `risk.<level>` can be overridden per component.
 */
export const PRIMITIVE_STATUS_STRINGS: { [key: string]: string } = {
    'status.queued': 'Queued',
    'status.running': 'Running',
    'status.waiting': 'Waiting',
    'status.paused': 'Paused',
    'status.failed': 'Failed',
    'status.completed': 'Completed',
    'status.cancelled': 'Cancelled',
    'risk.low': 'Low risk',
    'risk.medium': 'Medium risk',
    'risk.high': 'High risk',
    'risk.critical': 'Critical risk'
};

/**
 * Tells whether a status is final, i.e. the work cannot change any more.
 *
 * @param {ExecutionStatus} status - The status to check.
 * @returns {boolean} `true` for `Failed`, `Completed` and `Cancelled`, otherwise `false`.
 */
export function isTerminal(status: ExecutionStatus): boolean {
    return status === 'Failed' || status === 'Completed' || status === 'Cancelled';
}
