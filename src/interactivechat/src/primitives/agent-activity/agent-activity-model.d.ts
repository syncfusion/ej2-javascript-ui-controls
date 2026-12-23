import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Collection, ChildProperty } from '@syncfusion/ej2-base';import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';import { Button } from '@syncfusion/ej2-buttons';import { ProgressBar } from '@syncfusion/ej2-progressbar';import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';import { ExecutionStatus, WaitReason } from '../common/status';import { renderIcon, PrimitiveIconName } from '../common/icons';import { setTokens } from '../common/dom';import { openFloating, FloatingHandle, FloatingMode } from '../common/floating';import { AgentActivityStepLike, AgentActivityActions, AgentActivityProgress, AgentActivityLineStrings } from './core';import { elapsed, clockText, durationText, activityLine, progressOf, activeStep, allowedActions, ticks } from './core';
import {AgentStepStatus,AgentActivityLayout,AgentActivityActionEventArgs,AgentActivityStatusEventArgs,AgentActivityExpandEventArgs} from "./agent-activity";
import {PrimitiveBaseModel} from "../common/base-model";

/**
 * Interface for a class AgentActivityStep
 */
export interface AgentActivityStepModel {

    /**
     * Specifies the identifier of the step.
     * The value is echoed in template data and is not shown.
     *
     * @type {string}
     * @default ''
     */
    id?: string;

    /**
     * Specifies the label of the step in the AgentActivity control.
     * The label is written as text. An empty label shows an empty step.
     *
     * @type {string}
     * @default ''
     */
    label?: string;

    /**
     * Specifies the detail shown under the label once the step has started.
     * A pending step does not show its detail.
     *
     * @type {string}
     * @default ''
     */
    detail?: string;

    /**
     * Specifies the status of the step.
     * The accepted values are `Pending`, `Active`, `Completed`, `Failed`, `Skipped` and `Cancelled`.
     *
     * @type {AgentStepStatus}
     * @default 'Pending'
     * @isenumeration true
     * @asptype AgentStepStatus
     */
    status?: AgentStepStatus;

    /**
     * Specifies the duration of the step in milliseconds.
     * A `null` value hides the step duration.
     *
     * @type {number}
     * @default null
     */
    durationMs?: number;

}

/**
 * Interface for a class AgentActivityPrimitive
 */
export interface AgentActivityPrimitiveModel extends PrimitiveBaseModel{

    /**
     * Specifies the name of the agent shown in the card header.
     * The name is written as text. An empty value hides the name.
     *
     * @type {string}
     * @default ''
     */
    agentName?: string;

    /**
     * Specifies the CSS classes of the agent icon.
     * An empty value shows the built-in agent glyph.
     *
     * @type {string}
     * @default ''
     */
    agentIconCss?: string;

    /**
     * Specifies the identifier of the run.
     * The value is echoed in every action and status event.
     *
     * @type {string}
     * @default ''
     */
    runId?: string;

    /**
     * Specifies the execution status of the run.
     * The control never changes this value itself. The app sets it after handling an action event.
     *
     * @type {ExecutionStatus}
     * @default 'Queued'
     * @isenumeration true
     * @asptype ExecutionStatus
     */
    status?: ExecutionStatus;

    /**
     * Specifies why a waiting run is blocked.
     * `Approval` and `Input` choose the waiting sentence when `waitMessage` is empty. `null` uses the approval sentence.
     *
     * @type {WaitReason}
     * @default null
     */
    waitReason?: WaitReason;

    /**
     * Specifies the waiting message shown instead of the default waiting sentence.
     * An empty value uses the sentence for `waitReason`.
     *
     * @type {string}
     * @default ''
     */
    waitMessage?: string;

    /**
     * Specifies the current activity text.
     * A non-empty value replaces the activity line in every state.
     *
     * @type {string}
     * @default ''
     */
    activity?: string;

    /**
     * Specifies the error text shown when the status is `Failed`.
     * The text is written as text, never as HTML.
     *
     * @type {string}
     * @default ''
     */
    errorText?: string;

    /**
     * Specifies the position of a queued run.
     * With `queueLength`, the queued line reads "Queued · position {p} of {n}".
     *
     * @type {number}
     * @default null
     */
    queuePosition?: number;

    /**
     * Specifies the length of the queue for a queued run.
     * A `null` value hides the position from the queued line.
     *
     * @type {number}
     * @default null
     */
    queueLength?: number;

    /**
     * Specifies the start time of the run in epoch milliseconds.
     * The clock uses it while `durationMs` is not set.
     *
     * @type {number}
     * @default null
     */
    startedAt?: number;

    /**
     * Specifies the time the run was paused, in epoch milliseconds.
     * While set, the clock stays frozen at this time.
     *
     * @type {number}
     * @default null
     */
    pausedAt?: number;

    /**
     * Specifies the paused time already excluded from the elapsed clock, in milliseconds.
     * Resume adds the paused span to this value and clears `pausedAt`.
     *
     * @type {number}
     * @default 0
     */
    pausedTotalMs?: number;

    /**
     * Specifies the final duration of the run in milliseconds.
     * When set, it wins over the live clock and the clock stops.
     *
     * @type {number}
     * @default null
     */
    durationMs?: number;

    /**
     * Specifies the steps of the run.
     * An empty collection hides the steps list and derives no progress.
     *
     * @type {AgentActivityStep[]}
     * @default []
     */
    steps?: AgentActivityStepModel[];

    /**
     * Specifies an explicit progress percentage from 0 to 100.
     * A `null` value derives the percentage from the steps. A value outside 0–100 is clamped.
     *
     * @type {number}
     * @default null
     */
    progress?: number;

    /**
     * Specifies the progress text shown beside the progress bar.
     * An empty value uses "{done} of {total} steps".
     *
     * @type {string}
     * @default ''
     */
    progressText?: string;

    /**
     * Specifies whether the control renders the card or the compact chip.
     * `Compact` opens the card through the shared floating surface.
     *
     * @type {AgentActivityLayout}
     * @default 'Card'
     * @isenumeration true
     * @asptype AgentActivityLayout
     */
    layout?: AgentActivityLayout;

    /**
     * Specifies whether the steps list is expanded.
     * `null` expands on a wide control and collapses on a narrow one.
     *
     * @type {boolean}
     * @default null
     */
    expanded?: boolean;

    /**
     * Specifies whether Pause and Resume can be shown.
     * Pause is shown while running or waiting. Resume is shown while paused.
     *
     * @type {boolean}
     * @default false
     */
    allowPause?: boolean;

    /**
     * Specifies whether Stop can be shown.
     * Stop is shown while the run is queued, running, waiting or paused.
     *
     * @type {boolean}
     * @default false
     */
    allowStop?: boolean;

    /**
     * Specifies whether Retry can be shown.
     * Retry is shown only after the run has failed or been cancelled.
     *
     * @type {boolean}
     * @default false
     */
    allowRetry?: boolean;

    /**
     * Specifies whether the steps list is available.
     * A `false` value hides the list and its toggle even when steps exist.
     *
     * @type {boolean}
     * @default true
     */
    showSteps?: boolean;

    /**
     * Specifies whether the progress bar and progress text are shown.
     * A `false` value hides both even when progress is known.
     *
     * @type {boolean}
     * @default false
     */
    showProgress?: boolean;

    /**
     * Specifies whether each started step shows its duration.
     * A `false` value hides every step duration.
     *
     * @type {boolean}
     * @default true
     */
    showStepDurations?: boolean;

    /**
     * Specifies how the compact chip opens the card.
     * `Auto` uses a sheet on a narrow viewport and a popover otherwise.
     *
     * @type {FloatingMode}
     * @default 'Auto'
     * @isenumeration true
     * @asptype FloatingMode
     */
    popupMode?: FloatingMode;

    /**
     * Specifies the element or selector the compact surface is appended to.
     * A `null` value appends the surface to `document.body`.
     *
     * @type {string | HTMLElement}
     * @default null
     * @aspType string
     */
    popupContainer?: string | HTMLElement;

    /**
     * Specifies the CSS classes of the status icon by status.
     * A status that is not listed shows its built-in icon.
     *
     * @type {Object}
     * @default null
     */
    statusIconCss?: { [status: string]: string };

    /**
     * Specifies the CSS classes of the step icon by step status.
     * A status that is not listed shows its built-in icon.
     *
     * @type {Object}
     * @default null
     */
    stepIconCss?: { [status: string]: string };

    /**
     * Specifies the CSS classes of the Pause icon.
     * An empty value shows the built-in pause icon.
     *
     * @type {string}
     * @default ''
     */
    pauseIconCss?: string;

    /**
     * Specifies the CSS classes of the Resume icon.
     * An empty value shows the built-in check icon.
     *
     * @type {string}
     * @default ''
     */
    resumeIconCss?: string;

    /**
     * Specifies the CSS classes of the Stop icon.
     * An empty value shows the built-in cancel icon.
     *
     * @type {string}
     * @default ''
     */
    stopIconCss?: string;

    /**
     * Specifies the CSS classes of the Retry icon.
     * An empty value shows the built-in retry icon.
     *
     * @type {string}
     * @default ''
     */
    retryIconCss?: string;

    /**
     * Specifies the template that replaces the header content.
     * The template receives `{ data, state, actions }` and keeps the header wrapper.
     *
     * @type {string | Function}
     * @default null
     * @angularType string | object
     * @reactType string | function
     * @vueType string | function
     * @aspType string
     */
    headerTemplate?: string | Function;

    /**
     * Specifies the template that replaces the activity line content.
     * The template receives `{ data, state, actions }` and keeps the activity wrapper.
     *
     * @type {string | Function}
     * @default null
     * @angularType string | object
     * @reactType string | function
     * @vueType string | function
     * @aspType string
     */
    activityTemplate?: string | Function;

    /**
     * Specifies the template that replaces each step's content.
     * The template receives the step as `data` and keeps the step wrapper.
     *
     * @type {string | Function}
     * @default null
     * @angularType string | object
     * @reactType string | function
     * @vueType string | function
     * @aspType string
     */
    stepTemplate?: string | Function;

    /**
     * Specifies the template that replaces the attention content.
     * The template receives `{ data, state, actions }` and keeps the attention wrapper.
     *
     * @type {string | Function}
     * @default null
     * @angularType string | object
     * @reactType string | function
     * @vueType string | function
     * @aspType string
     */
    attentionTemplate?: string | Function;

    /**
     * Specifies the template that replaces the compact chip content.
     * The template receives `{ data, state, actions }` and keeps the chip button.
     *
     * @type {string | Function}
     * @default null
     * @angularType string | object
     * @reactType string | function
     * @vueType string | function
     * @aspType string
     */
    compactTemplate?: string | Function;

    /**
     * Specifies the template that replaces the footer content.
     * The template receives `{ data, state, actions }` and keeps the footer wrapper.
     *
     * @type {string | Function}
     * @default null
     * @angularType string | object
     * @reactType string | function
     * @vueType string | function
     * @aspType string
     */
    footerTemplate?: string | Function;

    /**
     * Event triggered after the control is created.
     *
     * @event created
     */
    created?: EmitType<Object>;

    /**
     * Event triggered when Pause is clicked.
     * Set `cancel` to `true` to tell other listeners the request was handled. The control does not change `status`.
     *
     * @event pause
     * @param {AgentActivityActionEventArgs} args - The run id, status and cancel flag.
     */
    pause?: EmitType<AgentActivityActionEventArgs>;

    /**
     * Event triggered when Resume is clicked.
     * Set `cancel` to `true` to tell other listeners the request was handled. The control does not change `status`.
     *
     * @event resume
     * @param {AgentActivityActionEventArgs} args - The run id, status and cancel flag.
     */
    resume?: EmitType<AgentActivityActionEventArgs>;

    /**
     * Event triggered when Stop is clicked.
     * Set `cancel` to `true` to tell other listeners the request was handled. The control does not change `status`.
     *
     * @event stop
     * @param {AgentActivityActionEventArgs} args - The run id, status and cancel flag.
     */
    stop?: EmitType<AgentActivityActionEventArgs>;

    /**
     * Event triggered when Retry is clicked.
     * Set `cancel` to `true` to tell other listeners the request was handled. The control does not change `status`.
     *
     * @event retry
     * @param {AgentActivityActionEventArgs} args - The run id, status and cancel flag.
     */
    retry?: EmitType<AgentActivityActionEventArgs>;

    /**
     * Event triggered when Review is clicked on a waiting run.
     * The app uses it to show an approval card or an input form. The control does not change `status`.
     *
     * @event review
     * @param {AgentActivityActionEventArgs} args - The run id, status and cancel flag.
     */
    review?: EmitType<AgentActivityActionEventArgs>;

    /**
     * Event triggered when `status` changes.
     * The arguments carry the previous status and the new status.
     *
     * @event statusChange
     * @param {AgentActivityStatusEventArgs} args - The run id and both statuses.
     */
    statusChange?: EmitType<AgentActivityStatusEventArgs>;

    /**
     * Event triggered before the steps list expands or collapses.
     * Set `cancel` to `true` to keep the current expanded state.
     *
     * @event expandedChange
     * @param {AgentActivityExpandEventArgs} args - The requested expanded state and cancel flag.
     */
    expandedChange?: EmitType<AgentActivityExpandEventArgs>;

    /**
     * Event triggered when the compact surface opens.
     *
     * @event opened
     */
    opened?: EmitType<Object>;

    /**
     * Event triggered when the compact surface closes.
     *
     * @event closed
     */
    closed?: EmitType<Object>;

}