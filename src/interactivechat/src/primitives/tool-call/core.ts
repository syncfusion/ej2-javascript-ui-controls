import { ExecutionStatus } from '../common/status';
import { PrimitiveIconName } from '../common/icons';

/**
 * DOM-free core of the ToolCall primitive: the status set aligned with the AI SDK tool states, the mapping to the
 * shared execution statuses, and the pure rules for the approval view, retry, cancel, duration and progress.
 */

/**
 * State of a tool call. The first seven values follow the AI SDK tool part states; `Cancelled` is an extension.
 * ```props
 * Pending :- The input is streaming or the call has not started (`input-streaming`).
 * AwaitingApproval :- The call waits for a human approval (`approval-requested`).
 * Responded :- The approval was answered and the call has not started yet (`approval-responded`).
 * Running :- The call is executing (`input-available`).
 * Completed :- The call returned its output (`output-available`).
 * Error :- The call failed (`output-error`).
 * Denied :- The approval was rejected and the call did not run (`output-denied`).
 * Cancelled :- The call was cancelled.
 * ```
 */
export type ToolCallStatus = 'Pending' | 'AwaitingApproval' | 'Responded' | 'Running' | 'Completed' | 'Error' | 'Denied' | 'Cancelled';

/**
 * Form of the inline approval panel.
 * ```props
 * request :- The call awaits approval; the panel shows the message and the Reject and Accept buttons.
 * accepted :- The approval was accepted.
 * rejected :- The approval was rejected.
 * ```
 */
export type ToolCallApprovalView = 'request' | 'accepted' | 'rejected';

/**
 * The part of an approval that decides its view.
 */
export interface ToolCallApprovalLike {
    /**
     * `true` when accepted, `false` when rejected, `null` or `undefined` when not answered yet.
     */
    approved?: boolean;
}

/**
 * Resolved state of the progress bar, returned by `progressState`.
 */
export interface ToolCallProgressState {
    /**
     * Whether the progress bar is shown.
     */
    visible: boolean;
    /**
     * Whether the bar is indeterminate (only `progressText` is set).
     */
    indeterminate: boolean;
    /**
     * The value clamped to 0–100, or `null` when indeterminate or hidden.
     */
    value: number;
    /**
     * The progress text, or an empty string.
     */
    text: string;
}

/**
 * Every `ToolCallStatus`, in lifecycle order.
 */
export const TOOL_CALL_STATUSES: ToolCallStatus[] = ['Pending', 'AwaitingApproval', 'Responded', 'Running', 'Completed', 'Error',
    'Denied', 'Cancelled'];

const AI_SDK_STATES: { [state: string]: ToolCallStatus } = {
    'input-streaming': 'Pending',
    'approval-requested': 'AwaitingApproval',
    'approval-responded': 'Responded',
    'input-available': 'Running',
    'output-available': 'Completed',
    'output-error': 'Error',
    'output-denied': 'Denied'
};

const EXECUTION_STATUSES: { [status: string]: ExecutionStatus } = {
    'Pending': 'Queued',
    'AwaitingApproval': 'Waiting',
    'Responded': 'Queued',
    'Running': 'Running',
    'Completed': 'Completed',
    'Error': 'Failed',
    'Denied': 'Cancelled',
    'Cancelled': 'Cancelled'
};

const STATUS_ICONS: { [status: string]: PrimitiveIconName } = {
    'Pending': 'circle',
    'AwaitingApproval': 'clock',
    'Responded': 'status-completed',
    'Running': 'clock',
    'Completed': 'status-completed',
    'Error': 'status-failed',
    'Denied': 'status-failed',
    'Cancelled': 'status-cancelled'
};

/**
 * Tells whether a value is one of the eight `ToolCallStatus` values.
 *
 * @param {string} status - The value.
 * @returns {boolean} `true` for a known status.
 */
export function isToolCallStatus(status: string): boolean {
    return TOOL_CALL_STATUSES.indexOf(status as ToolCallStatus) !== -1;
}

/**
 * Returns a known status unchanged and `Pending` for any other value.
 *
 * @param {string} status - The value.
 * @returns {ToolCallStatus} The status.
 */
export function normalizeToolStatus(status: string): ToolCallStatus {
    return isToolCallStatus(status) ? status as ToolCallStatus : 'Pending';
}

/**
 * Converts an AI SDK tool part state (`input-streaming`, `approval-requested`, `approval-responded`,
 * `input-available`, `output-available`, `output-error`, `output-denied`) to a `ToolCallStatus`.
 *
 * @param {string} state - The AI SDK state.
 * @returns {ToolCallStatus} The status, or `null` for any other value.
 */
export function fromAiSdkState(state: string): ToolCallStatus {
    return typeof state === 'string' && Object.prototype.hasOwnProperty.call(AI_SDK_STATES, state) ?
        AI_SDK_STATES[state as string] : null;
}

/**
 * Maps a tool call status to the shared `ExecutionStatus`: Pending and Responded → Queued, AwaitingApproval →
 * Waiting (for an approval), Running → Running, Completed → Completed, Error → Failed, Denied and Cancelled →
 * Cancelled. An unknown value maps like `Pending`.
 *
 * @param {ToolCallStatus} status - The tool call status.
 * @returns {ExecutionStatus} The shared execution status.
 */
export function toExecutionStatus(status: ToolCallStatus): ExecutionStatus {
    return EXECUTION_STATUSES[normalizeToolStatus(status) as string];
}

/**
 * Returns the `data-status` value of a status: `AwaitingApproval` → `awaiting-approval`, `Running` → `running`.
 * An unknown value gives `pending`.
 *
 * @param {ToolCallStatus} status - The status.
 * @returns {string} The attribute value.
 */
export function toolStatusAttribute(status: ToolCallStatus): string {
    return normalizeToolStatus(status).replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}

/**
 * Returns the built-in icon of a status: an empty circle (Pending), a clock (AwaitingApproval, Running), a check
 * circle (Responded, Completed), an x circle (Error, Denied) or a slashed circle (Cancelled).
 *
 * @param {ToolCallStatus} status - The status.
 * @returns {PrimitiveIconName} The icon name.
 */
export function toolStatusIcon(status: ToolCallStatus): PrimitiveIconName {
    return STATUS_ICONS[normalizeToolStatus(status) as string];
}

/**
 * Tells whether a status is final: `Completed`, `Error`, `Denied` or `Cancelled`.
 *
 * @param {ToolCallStatus} status - The status.
 * @returns {boolean} `true` for a terminal status.
 */
export function isTerminalToolStatus(status: ToolCallStatus): boolean {
    return status === 'Completed' || status === 'Error' || status === 'Denied' || status === 'Cancelled';
}

/**
 * Tells whether Retry is offered: `allow` is true and the status is `Error` or `Cancelled`.
 *
 * @param {ToolCallStatus} status - The status.
 * @param {boolean} allow - The `allowRetry` setting.
 * @returns {boolean} `true` when Retry is shown.
 */
export function canRetry(status: ToolCallStatus, allow: boolean): boolean {
    return allow === true && (status === 'Error' || status === 'Cancelled');
}

/**
 * Tells whether Cancel is offered: `allow` is true and the status is `Pending` or `Running`.
 *
 * @param {ToolCallStatus} status - The status.
 * @param {boolean} allow - The `allowCancel` setting.
 * @returns {boolean} `true` when Cancel is shown.
 */
export function canCancel(status: ToolCallStatus, allow: boolean): boolean {
    return allow === true && (status === 'Pending' || status === 'Running');
}

/**
 * Returns the view of the inline approval panel:
 * - `request` while the status is `AwaitingApproval`
 * - `accepted` when `approved === true` and the status is Responded, Running, Completed or Error
 * - `rejected` when `approved === false` and the status is Responded or Denied
 * - `null` otherwise
 *
 * @param {ToolCallStatus} status - The status.
 * @param {ToolCallApprovalLike} approval - The approval, or null.
 * @returns {ToolCallApprovalView} The view, or `null` when the panel is hidden.
 */
export function approvalView(status: ToolCallStatus, approval: ToolCallApprovalLike): ToolCallApprovalView {
    if (status === 'AwaitingApproval') {
        return 'request';
    }
    const approved: boolean = approval ? approval.approved : null;
    if (approved === true && (status === 'Responded' || status === 'Running' || status === 'Completed' || status === 'Error')) {
        return 'accepted';
    }
    if (approved === false && (status === 'Responded' || status === 'Denied')) {
        return 'rejected';
    }
    return null;
}

/**
 * Returns the duration to show: `durationMs` when it is a finite, non-negative number, otherwise the time elapsed
 * since `startedAt` (never negative), otherwise `null`.
 *
 * @param {number} startedAt - Start time in epoch milliseconds, or null.
 * @param {number} durationMs - Final duration in milliseconds, or null.
 * @param {number} now - The current time in epoch milliseconds.
 * @returns {number} The duration in milliseconds, or `null` when there is none.
 */
export function durationOf(startedAt: number, durationMs: number, now: number): number {
    if (isFiniteNumber(durationMs) && durationMs >= 0) {
        return durationMs;
    }
    if (isFiniteNumber(startedAt)) {
        return Math.max(0, now - startedAt);
    }
    return null;
}

/**
 * Resolves the progress bar. It is visible only while the status is `Running` and `progress` or `progressText`
 * is set. With a numeric `progress` the value is clamped to 0–100; with only `progressText` it is indeterminate.
 *
 * @param {ToolCallStatus} status - The status.
 * @param {number} progress - The progress (0–100), or null.
 * @param {string} progressText - The progress text, or empty.
 * @returns {ToolCallProgressState} The progress state.
 */
export function progressState(status: ToolCallStatus, progress: number, progressText: string): ToolCallProgressState {
    const hasValue: boolean = isFiniteNumber(progress);
    const text: string = typeof progressText === 'string' ? progressText : '';
    const visible: boolean = status === 'Running' && (hasValue || text !== '');
    return {
        visible: visible,
        indeterminate: visible && !hasValue,
        value: visible && hasValue ? Math.min(100, Math.max(0, progress)) : null,
        text: visible ? text : ''
    };
}

/**
 * Tells whether a value is a finite number.
 *
 * @param {number} value - The value.
 * @returns {boolean} `true` for a finite number.
 */
function isFiniteNumber(value: number): boolean {
    return typeof value === 'number' && isFinite(value);
}
