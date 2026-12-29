import { ExecutionStatus, WaitReason } from '../common/status';
import { formatDuration } from '../common/format';

/**
 * DOM-free core of the AgentActivity primitive: elapsed time, the clock and duration text, the activity line,
 * progress, the active step, the actions each state allows, and whether the clock ticks.
 */

/**
 * State of one step in an agent run. The public alias is `AgentStepStatus` on the control module.
 * ```props
 * Pending :- The step has not started.
 * Active :- The step is in progress.
 * Completed :- The step finished successfully.
 * Failed :- The step ended with an error.
 * Skipped :- The step was skipped and counts as done.
 * Cancelled :- The step was cancelled.
 * ```
 */
type AgentStepStatus = 'Pending' | 'Active' | 'Completed' | 'Failed' | 'Skipped' | 'Cancelled';

/**
 * A step as the core reads it. Only the fields the pure functions use.
 */
export interface AgentActivityStepLike {
    /**
     * The step label.
     */
    label?: string;
    /**
     * The step status.
     */
    status?: AgentStepStatus | string;
}

/**
 * The time and lifecycle fields the elapsed and activity functions read.
 */
export interface AgentActivityTimeLike {
    /**
     * The execution status.
     */
    status?: ExecutionStatus | string;
    /**
     * Why a waiting run is blocked.
     */
    waitReason?: WaitReason | string;
    /**
     * The waiting message, used instead of the default waiting sentence.
     */
    waitMessage?: string;
    /**
     * The app's activity override.
     */
    activity?: string;
    /**
     * The error text shown after a failure.
     */
    errorText?: string;
    /**
     * The position in the queue, when queued.
     */
    queuePosition?: number;
    /**
     * The length of the queue, when queued.
     */
    queueLength?: number;
    /**
     * The start time in epoch milliseconds.
     */
    startedAt?: number;
    /**
     * The time the run was paused, in epoch milliseconds.
     */
    pausedAt?: number;
    /**
     * Paused time already excluded, in milliseconds.
     */
    pausedTotalMs?: number;
    /**
     * The final duration in milliseconds. It wins when set.
     */
    durationMs?: number;
}

/**
 * Localized sentences used by the activity line. Callers pass the component's `L10n` strings.
 */
export interface AgentActivityLineStrings {
    /**
     * Queued with no position: "Queued".
     */
    queued: string;
    /**
     * Queued with a position: "Queued · position {0} of {1}".
     */
    queuedPosition: string;
    /**
     * Waiting for an approval.
     */
    waitingApproval: string;
    /**
     * Waiting for input.
     */
    waitingInput: string;
    /**
     * Paused with no active step: "Paused".
     */
    paused: string;
    /**
     * Paused at a step: "Paused at '{0}'".
     */
    pausedAt: string;
    /**
     * Failed with a duration and an error: "Failed after {0}: {1}".
     */
    failedAfter: string;
    /**
     * Failed with a duration and no error: "Failed after {0}".
     */
    failedAfterDuration: string;
    /**
     * Completed: "Worked for {0}".
     */
    workedFor: string;
    /**
     * Cancelled: "Stopped after {0}".
     */
    stoppedAfter: string;
}

/**
 * Flags that decide which run actions are offered.
 */
export interface AgentActivityAllowFlags {
    /**
     * Whether Pause and Resume may be shown.
     */
    pause?: boolean;
    /**
     * Whether Stop may be shown.
     */
    stop?: boolean;
    /**
     * Whether Retry may be shown.
     */
    retry?: boolean;
}

/**
 * The actions the current state offers.
 */
export interface AgentActivityActions {
    /**
     * Whether Pause is shown.
     */
    pause: boolean;
    /**
     * Whether Resume is shown.
     */
    resume: boolean;
    /**
     * Whether Stop is shown.
     */
    stop: boolean;
    /**
     * Whether Retry is shown.
     */
    retry: boolean;
}

/**
 * Resolved progress, returned by `progressOf`.
 */
export interface AgentActivityProgress {
    /**
     * The value from 0 to 100, or `null` when the bar is hidden.
     */
    value: number;
    /**
     * Steps counted as done (`Completed` and `Skipped`).
     */
    done: number;
    /**
     * The number of steps.
     */
    total: number;
    /**
     * The progress text, or an empty string when there is nothing to show.
     */
    text: string;
}

/**
 * Default English sentences for the activity line. The control merges these into its `L10n` defaults.
 */
export const AGENT_ACTIVITY_LINE_STRINGS: AgentActivityLineStrings = {
    queued: 'Queued',
    queuedPosition: 'Queued · position {0} of {1}',
    waitingApproval: 'Waiting for approval',
    waitingInput: 'Waiting for input',
    paused: 'Paused',
    pausedAt: 'Paused at \'{0}\'',
    failedAfter: 'Failed after {0}: {1}',
    failedAfterDuration: 'Failed after {0}',
    workedFor: 'Worked for {0}',
    stoppedAfter: 'Stopped after {0}'
};

/**
 * Returns the elapsed time of a run.
 *
 * `durationMs` wins when it is set. Otherwise, when `startedAt` is set, the value is
 * `(pausedAt ?? now) − startedAt − pausedTotalMs`, never below 0. With neither, there is no value.
 *
 * @param {AgentActivityTimeLike} state - The time fields.
 * @param {number} now - The current time in epoch milliseconds.
 * @returns {number} The elapsed time in milliseconds, or `null` when there is none.
 */
export function elapsed(state: AgentActivityTimeLike, now: number): number {
    const source: AgentActivityTimeLike = state || {};
    if (isFiniteNumber(source.durationMs)) {
        return Math.max(0, source.durationMs);
    }
    if (!isFiniteNumber(source.startedAt)) {
        return null;
    }
    const end: number = isFiniteNumber(source.pausedAt) ? source.pausedAt : finiteOr(now, source.startedAt);
    const paused: number = isFiniteNumber(source.pausedTotalMs) ? source.pausedTotalMs : 0;
    return Math.max(0, end - source.startedAt - paused);
}

/**
 * Formats a clock value: `m:ss` below one hour and `h:mm:ss` from one hour.
 *
 * @param {number} ms - The duration in milliseconds.
 * @returns {string} The clock text, or an empty string for a negative or non-finite value.
 */
export function clockText(ms: number): string {
    if (!isFiniteNumber(ms) || ms < 0) {
        return '';
    }
    const totalSeconds: number = Math.floor(ms / 1000);
    const seconds: number = totalSeconds % 60;
    const minutes: number = Math.floor(totalSeconds / 60) % 60;
    const hours: number = Math.floor(totalSeconds / 3600);
    if (hours > 0) {
        return hours + ':' + padTwo(minutes) + ':' + padTwo(seconds);
    }
    return minutes + ':' + padTwo(seconds);
}

/**
 * Formats a duration for a sentence, such as "48s" or "2m 13s".
 *
 * @param {number} ms - The duration in milliseconds.
 * @param {string} locale - Optional locale for the numbers.
 * @returns {string} The sentence duration, or an empty string when there is no duration.
 */
export function durationText(ms: number, locale?: string): string {
    return formatDuration(ms, locale).replace(/ ms$/, 'ms').replace(/ s$/, 's').replace(/ min$/, 'm').replace(/ min /g, 'm ').replace(/ h$/, 'h').replace(/ h /g, 'h ');
}

/**
 * Returns the activity line for a run.
 *
 * The app's `activity` text wins for every state. Otherwise a running run uses the active step label
 * followed by an ellipsis, and every other state uses its sentence.
 *
 * @param {AgentActivityTimeLike} state - The lifecycle fields.
 * @param {AgentActivityStepLike[]} steps - The steps.
 * @param {AgentActivityLineStrings} strings - The localized sentences.
 * @param {number} now - The current time in epoch milliseconds.
 * @param {string} locale - Optional locale for the duration numbers.
 * @returns {string} The activity line.
 */
export function activityLine(
    state: AgentActivityTimeLike, steps: AgentActivityStepLike[], strings: AgentActivityLineStrings,
    now: number, locale?: string): string {
    const source: AgentActivityTimeLike = state || {};
    const text: AgentActivityLineStrings = strings || AGENT_ACTIVITY_LINE_STRINGS;
    if (typeof source.activity === 'string' && source.activity !== '') {
        return source.activity;
    }
    const status: string = source.status || 'Queued';
    if (status === 'Running' || status === 'Waiting') {
        const step: AgentActivityStepLike = activeStep(steps);
        if (step && step.label) {
            return step.label + '…';
        }
        if (status === 'Waiting') {
            return stateSentence(source, steps, text, now, locale);
        }
        return '';
    }
    return stateSentence(source, steps, text, now, locale);
}

/**
 * Resolves the progress bar and its text.
 *
 * An explicit `progress` is clamped to 0–100. Otherwise the value is `done / total × 100`, where `done`
 * counts `Completed` and `Skipped` steps. With no steps and no `progress`, `value` is `null` and the text is empty.
 *
 * @param {AgentActivityStepLike[]} steps - The steps.
 * @param {number} progress - The explicit percentage, or null.
 * @param {string} progressText - The explicit text, or empty.
 * @returns {AgentActivityProgress} The progress.
 */
export function progressOf(steps: AgentActivityStepLike[], progress: number, progressText: string): AgentActivityProgress {
    const list: AgentActivityStepLike[] = steps || [];
    const counts: { done: number, total: number } = stepCounts(list);
    const text: string = typeof progressText === 'string' && progressText !== '' ?
        progressText : defaultProgressText(counts.done, counts.total);
    if (isFiniteNumber(progress)) {
        return { value: Math.min(100, Math.max(0, progress)), done: counts.done, total: counts.total, text: text };
    }
    if (counts.total === 0) {
        return { value: null, done: 0, total: 0, text: '' };
    }
    return {
        value: Math.round(counts.done / counts.total * 100),
        done: counts.done,
        total: counts.total,
        text: text
    };
}

/**
 * Returns the first `Active` step, otherwise the first `Pending` step, otherwise `null`.
 *
 * @param {AgentActivityStepLike[]} steps - The steps.
 * @returns {AgentActivityStepLike} The active step, or `null`.
 */
export function activeStep(steps: AgentActivityStepLike[]): AgentActivityStepLike {
    const list: AgentActivityStepLike[] = steps || [];
    const active: AgentActivityStepLike = findStep(list, 'Active');
    return active || findStep(list, 'Pending');
}

/**
 * Returns the actions the current state offers.
 *
 * Pause is offered while running, Resume while paused, Stop while the run has not finished,
 * and Retry after a failure or a cancel. Each one also needs its flag.
 *
 * @param {ExecutionStatus} status - The status.
 * @param {AgentActivityAllowFlags} allow - The flags.
 * @returns {AgentActivityActions} The offered actions.
 */
export function allowedActions(status: ExecutionStatus, allow: AgentActivityAllowFlags): AgentActivityActions {
    const flags: AgentActivityAllowFlags = allow || {};
    return {
        pause: flags.pause === true && status === 'Running',
        resume: flags.pause === true && status === 'Paused',
        stop: flags.stop === true && (status === 'Queued' || status === 'Running' || status === 'Waiting' || status === 'Paused'),
        retry: flags.retry === true && (status === 'Failed' || status === 'Cancelled')
    };
}

/**
 * Tells whether the clock should tick: the status is `Running` or `Waiting`, `startedAt` is set and
 * `durationMs` is not.
 *
 * @param {ExecutionStatus} status - The status.
 * @param {AgentActivityTimeLike} state - The time fields.
 * @returns {boolean} `true` when a one-second interval should run.
 */
export function ticks(status: ExecutionStatus, state: AgentActivityTimeLike): boolean {
    const source: AgentActivityTimeLike = state || {};
    return (status === 'Running' || status === 'Waiting') && isFiniteNumber(source.startedAt) && !isFiniteNumber(source.durationMs);
}

/**
 * Returns the state sentence for every status except a running activity override.
 *
 * @param {AgentActivityTimeLike} state - The lifecycle fields.
 * @param {AgentActivityStepLike[]} steps - The steps.
 * @param {AgentActivityLineStrings} strings - The localized sentences.
 * @param {number} now - The current time.
 * @param {string} locale - Optional locale.
 * @returns {string} The sentence.
 */
function stateSentence(
    state: AgentActivityTimeLike, steps: AgentActivityStepLike[], strings: AgentActivityLineStrings,
    now: number, locale?: string): string {
    const status: string = state.status || 'Queued';
    if (status === 'Queued') {
        if (isFiniteNumber(state.queuePosition) && isFiniteNumber(state.queueLength)) {
            return fill(strings.queuedPosition, String(state.queuePosition), String(state.queueLength));
        }
        return strings.queued;
    }
    if (status === 'Waiting') {
        if (typeof state.waitMessage === 'string' && state.waitMessage !== '') {
            return state.waitMessage;
        }
        return state.waitReason === 'Input' ? strings.waitingInput : strings.waitingApproval;
    }
    if (status === 'Paused') {
        const step: AgentActivityStepLike = activeStep(steps);
        return step && step.label ? fill(strings.pausedAt, step.label) : strings.paused;
    }
    const duration: string = durationText(elapsed(state, now), locale);
    if (status === 'Failed') {
        return state.errorText ? fill(strings.failedAfter, duration, state.errorText) : fill(strings.failedAfterDuration, duration);
    }
    if (status === 'Completed') {
        return fill(strings.workedFor, duration);
    }
    if (status === 'Cancelled') {
        return fill(strings.stoppedAfter, duration);
    }
    return '';
}

/**
 * Counts done and total steps. Done is `Completed` plus `Skipped`.
 *
 * @param {AgentActivityStepLike[]} steps - The steps.
 * @returns {Object} The counts.
 */
function stepCounts(steps: AgentActivityStepLike[]): { done: number, total: number } {
    let done: number = 0;
    for (let index: number = 0; index < steps.length; index++) {
        const status: string = steps[index as number] && steps[index as number].status;
        if (status === 'Completed' || status === 'Skipped') {
            done++;
        }
    }
    return { done: done, total: steps.length };
}

/**
 * Returns the default progress text, or an empty string when there are no steps.
 *
 * @param {number} done - Steps counted as done.
 * @param {number} total - The number of steps.
 * @returns {string} The text.
 */
function defaultProgressText(done: number, total: number): string {
    return total > 0 ? done + ' of ' + total + ' steps' : '';
}

/**
 * Returns the first step with the given status.
 *
 * @param {AgentActivityStepLike[]} steps - The steps.
 * @param {string} status - The status.
 * @returns {AgentActivityStepLike} The step, or `null`.
 */
function findStep(steps: AgentActivityStepLike[], status: string): AgentActivityStepLike {
    for (let index: number = 0; index < steps.length; index++) {
        if (steps[index as number] && steps[index as number].status === status) {
            return steps[index as number];
        }
    }
    return null;
}

/**
 * Replaces `{0}` and `{1}` in a sentence.
 *
 * @param {string} template - The sentence.
 * @param {string} first - The first value.
 * @param {string} second - The second value.
 * @returns {string} The filled sentence.
 */
function fill(template: string, first: string, second?: string): string {
    return (template || '').replace('{0}', first == null ? '' : first).replace('{1}', second == null ? '' : second);
}

/**
 * Pads a number to two digits.
 *
 * @param {number} value - The number.
 * @returns {string} The padded text.
 */
function padTwo(value: number): string {
    return (value < 10 ? '0' : '') + value;
}

/**
 * Returns a finite number, or the fallback.
 *
 * @param {number} value - The value.
 * @param {number} fallback - The fallback.
 * @returns {number} The finite value.
 */
function finiteOr(value: number, fallback: number): number {
    return isFiniteNumber(value) ? value : fallback;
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
