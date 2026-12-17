// eslint-disable-next-line @typescript-eslint/triple-slash-reference
///<reference path='../common/base-model.d.ts'/>
import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Collection, ChildProperty } from '@syncfusion/ej2-base';
import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { ProgressBar } from '@syncfusion/ej2-progressbar';
import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';
import { ExecutionStatus, WaitReason } from '../common/status';
import { renderIcon, PrimitiveIconName } from '../common/icons';
import { setTokens } from '../common/dom';
import { openFloating, FloatingHandle, FloatingMode } from '../common/floating';
import { AgentActivityStepLike, AgentActivityActions, AgentActivityProgress, AgentActivityLineStrings } from './core';
import { elapsed, clockText, durationText, activityLine, progressOf, activeStep, allowedActions, ticks } from './core';
import { AgentActivityPrimitiveModel, AgentActivityStepModel } from './agent-activity-model';

/**
 * Arguments of the `pause`, `resume`, `stop`, `retry` and `review` events.
 */
export interface AgentActivityActionEventArgs {
    /**
     * The run id echoed from the control.
     */
    runId: string;
    /**
     * The status when the action was requested.
     */
    status: ExecutionStatus;
    /**
     * Set to `true` to cancel. The control never changes `status` itself.
     */
    cancel: boolean;
}

/**
 * Arguments of the `statusChange` event.
 */
export interface AgentActivityStatusEventArgs {
    /**
     * The run id echoed from the control.
     */
    runId: string;
    /**
     * The status before the change.
     */
    previousStatus: ExecutionStatus;
    /**
     * The new status.
     */
    status: ExecutionStatus;
}

/**
 * Arguments of the `expandedChange` event, raised before the steps list expands or collapses.
 */
export interface AgentActivityExpandEventArgs {
    /**
     * The new expanded state.
     */
    expanded: boolean;
    /**
     * `true` when the user toggled the steps, `false` for a method call.
     */
    isInteracted: boolean;
    /**
     * Set to `true` to keep the current expanded state.
     */
    cancel: boolean;
}

/**
 * Layout of the AgentActivity control.
 * ```props
 * Card :- The full card, for a response or a docked placement.
 * Compact :- A one-line chip that opens the card in the shared floating surface.
 * ```
 */
export type AgentActivityLayout = 'Card' | 'Compact';

/**
 * State of one step in an agent run.
 * ```props
 * Pending :- The step has not started.
 * Active :- The step is in progress.
 * Completed :- The step finished successfully.
 * Failed :- The step ended with an error.
 * Skipped :- The step was skipped and counts as done.
 * Cancelled :- The step was cancelled.
 * ```
 */
export type AgentStepStatus = 'Pending' | 'Active' | 'Completed' | 'Failed' | 'Skipped' | 'Cancelled';

/**
 * One step of an agent run, shown in the steps list.
 */
export class AgentActivityStep extends ChildProperty<AgentActivityStep> {
    /**
     * Specifies the identifier of the step.
     * The value is echoed in template data and is not shown.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Specifies the label of the step in the AgentActivity control.
     * The label is written as text. An empty label shows an empty step.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public label: string;

    /**
     * Specifies the detail shown under the label once the step has started.
     * A pending step does not show its detail.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public detail: string;

    /**
     * Specifies the status of the step.
     * The accepted values are `Pending`, `Active`, `Completed`, `Failed`, `Skipped` and `Cancelled`.
     *
     * @type {AgentStepStatus}
     * @default 'Pending'
     * @isenumeration true
     * @asptype AgentStepStatus
     */
    @Property('Pending')
    public status: AgentStepStatus;

    /**
     * Specifies the duration of the step in milliseconds.
     * A `null` value hides the step duration.
     *
     * @type {number}
     * @default null
     */
    @Property(null)
    public durationMs: number;
}

const STATUSES: ExecutionStatus[] = ['Queued', 'Running', 'Waiting', 'Paused', 'Failed', 'Completed', 'Cancelled'];
const STEP_STATUSES: AgentStepStatus[] = ['Pending', 'Active', 'Completed', 'Failed', 'Skipped', 'Cancelled'];
const STATUS_ICONS: { [status: string]: PrimitiveIconName } = {
    'Queued': 'status-queued',
    'Running': 'status-running',
    'Waiting': 'status-waiting',
    'Paused': 'status-paused',
    'Failed': 'status-failed',
    'Completed': 'status-completed',
    'Cancelled': 'status-cancelled'
};
const STEP_ICONS: { [status: string]: PrimitiveIconName } = {
    'Pending': 'circle',
    'Active': 'status-running',
    'Completed': 'status-completed',
    'Failed': 'status-failed',
    'Skipped': 'chevron',
    'Cancelled': 'status-cancelled'
};
const NARROW_DEFAULT: number = 480;
const ANNOUNCE_GAP: number = 5000;
const REGIONS: string[] = ['state', 'header', 'activity', 'progress', 'attention', 'steps', 'footer', 'chip', 'clock'];

/**
 * Regions a property change must patch. A clock tick is not a property change: it updates one text node.
 */
const PROP_REGIONS: { [prop: string]: string[] } = {
    status: ['state', 'header', 'activity', 'progress', 'attention', 'steps', 'footer', 'chip', 'clock'],
    waitReason: ['state', 'activity', 'attention', 'chip'],
    waitMessage: ['activity', 'attention', 'chip'],
    activity: ['activity', 'chip'],
    errorText: ['activity', 'attention', 'footer', 'chip'],
    agentName: ['header', 'chip'],
    agentIconCss: ['header', 'chip'],
    statusIconCss: ['header', 'chip'],
    queuePosition: ['activity', 'chip'],
    queueLength: ['activity', 'chip'],
    startedAt: ['clock', 'chip'],
    pausedAt: ['clock', 'activity', 'footer', 'chip'],
    pausedTotalMs: ['clock', 'activity', 'footer', 'chip'],
    durationMs: ['clock', 'activity', 'footer', 'chip'],
    progress: ['progress', 'header', 'chip'],
    progressText: ['progress'],
    showProgress: ['progress'],
    steps: ['header', 'activity', 'progress', 'steps', 'chip'],
    showSteps: ['header', 'steps'],
    showStepDurations: ['steps'],
    stepIconCss: ['steps'],
    expanded: ['state', 'header', 'steps'],
    allowPause: ['header'],
    allowStop: ['header'],
    allowRetry: ['header'],
    pauseIconCss: ['header'],
    resumeIconCss: ['header'],
    stopIconCss: ['header'],
    retryIconCss: ['header'],
    layout: ['state', 'chip'],
    popupMode: [],
    popupContainer: [],
    runId: [],
    locale: REGIONS,
    enableRtl: ['header', 'progress', 'attention'],
    cssClass: ['state'],
    headerTemplate: ['header'],
    activityTemplate: ['activity'],
    stepTemplate: ['steps'],
    attentionTemplate: ['attention'],
    footerTemplate: ['footer'],
    compactTemplate: ['chip']
};

interface ActionButton {
    name: string;
    button: Button;
    element: HTMLButtonElement;
    label: Text;
    handler: () => void;
}

interface SizeObserver {
    observe(target: Element): void;
    disconnect(): void;
}

/**
 * Displays one agent run: its status, current activity, elapsed time, progress, steps and the actions the app allows.
 * ```html
 * <div id="run"></div>
 * ```
 * ```typescript
 * let activity: AgentActivityPrimitive = new AgentActivityPrimitive({ agentName: 'Support agent' }, '#run');
 * ```
 */
@NotifyPropertyChanges
export class AgentActivityPrimitive extends PrimitiveBase implements INotifyPropertyChanged {
    /**
     * Specifies the name of the agent shown in the card header.
     * The name is written as text. An empty value hides the name.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public agentName: string;

    /**
     * Specifies the CSS classes of the agent icon.
     * An empty value shows the built-in agent glyph.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public agentIconCss: string;

    /**
     * Specifies the identifier of the run.
     * The value is echoed in every action and status event.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public runId: string;

    /**
     * Specifies the execution status of the run.
     * The control never changes this value itself. The app sets it after handling an action event.
     *
     * @type {ExecutionStatus}
     * @default 'Queued'
     * @isenumeration true
     * @asptype ExecutionStatus
     */
    @Property('Queued')
    public status: ExecutionStatus;

    /**
     * Specifies why a waiting run is blocked.
     * `Approval` and `Input` choose the waiting sentence when `waitMessage` is empty. `null` uses the approval sentence.
     *
     * @type {WaitReason}
     * @default null
     */
    @Property(null)
    public waitReason: WaitReason;

    /**
     * Specifies the waiting message shown instead of the default waiting sentence.
     * An empty value uses the sentence for `waitReason`.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public waitMessage: string;

    /**
     * Specifies the current activity text.
     * A non-empty value replaces the activity line in every state.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public activity: string;

    /**
     * Specifies the error text shown when the status is `Failed`.
     * The text is written as text, never as HTML.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public errorText: string;

    /**
     * Specifies the position of a queued run.
     * With `queueLength`, the queued line reads "Queued · position {p} of {n}".
     *
     * @type {number}
     * @default null
     */
    @Property(null)
    public queuePosition: number;

    /**
     * Specifies the length of the queue for a queued run.
     * A `null` value hides the position from the queued line.
     *
     * @type {number}
     * @default null
     */
    @Property(null)
    public queueLength: number;

    /**
     * Specifies the start time of the run in epoch milliseconds.
     * The clock uses it while `durationMs` is not set.
     *
     * @type {number}
     * @default null
     */
    @Property(null)
    public startedAt: number;

    /**
     * Specifies the time the run was paused, in epoch milliseconds.
     * While set, the clock stays frozen at this time.
     *
     * @type {number}
     * @default null
     */
    @Property(null)
    public pausedAt: number;

    /**
     * Specifies the paused time already excluded from the elapsed clock, in milliseconds.
     * Resume adds the paused span to this value and clears `pausedAt`.
     *
     * @type {number}
     * @default 0
     */
    @Property(0)
    public pausedTotalMs: number;

    /**
     * Specifies the final duration of the run in milliseconds.
     * When set, it wins over the live clock and the clock stops.
     *
     * @type {number}
     * @default null
     */
    @Property(null)
    public durationMs: number;

    /**
     * Specifies the steps of the run.
     * An empty collection hides the steps list and derives no progress.
     *
     * @type {AgentActivityStep[]}
     * @default []
     */
    @Collection<AgentActivityStepModel>([], AgentActivityStep)
    public steps: AgentActivityStepModel[];

    /**
     * Specifies an explicit progress percentage from 0 to 100.
     * A `null` value derives the percentage from the steps. A value outside 0–100 is clamped.
     *
     * @type {number}
     * @default null
     */
    @Property(null)
    public progress: number;

    /**
     * Specifies the progress text shown beside the progress bar.
     * An empty value uses "{done} of {total} steps".
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public progressText: string;

    /**
     * Specifies whether the control renders the card or the compact chip.
     * `Compact` opens the card through the shared floating surface.
     *
     * @type {AgentActivityLayout}
     * @default 'Card'
     * @isenumeration true
     * @asptype AgentActivityLayout
     */
    @Property('Card')
    public layout: AgentActivityLayout;

    /**
     * Specifies whether the steps list is expanded.
     * `null` expands on a wide control and collapses on a narrow one.
     *
     * @type {boolean}
     * @default null
     */
    @Property(null)
    public expanded: boolean;

    /**
     * Specifies whether Pause and Resume can be shown.
     * Pause is shown while running or waiting. Resume is shown while paused.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public allowPause: boolean;

    /**
     * Specifies whether Stop can be shown.
     * Stop is shown while the run is queued, running, waiting or paused.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public allowStop: boolean;

    /**
     * Specifies whether Retry can be shown.
     * Retry is shown only after the run has failed or been cancelled.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public allowRetry: boolean;

    /**
     * Specifies whether the steps list is available.
     * A `false` value hides the list and its toggle even when steps exist.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public showSteps: boolean;

    /**
     * Specifies whether the progress bar and progress text are shown.
     * A `false` value hides both even when progress is known.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public showProgress: boolean;

    /**
     * Specifies whether each started step shows its duration.
     * A `false` value hides every step duration.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public showStepDurations: boolean;

    /**
     * Specifies how the compact chip opens the card.
     * `Auto` uses a sheet on a narrow viewport and a popover otherwise.
     *
     * @type {FloatingMode}
     * @default 'Auto'
     * @isenumeration true
     * @asptype FloatingMode
     */
    @Property('Auto')
    public popupMode: FloatingMode;

    /**
     * Specifies the element or selector the compact surface is appended to.
     * A `null` value appends the surface to `document.body`.
     *
     * @type {string | HTMLElement}
     * @default null
     * @aspType string
     */
    @Property(null)
    public popupContainer: string | HTMLElement;

    /**
     * Specifies the CSS classes of the status icon by status.
     * A status that is not listed shows its built-in icon.
     *
     * @type {Object}
     * @default null
     */
    @Property(null)
    public statusIconCss: { [status: string]: string };

    /**
     * Specifies the CSS classes of the step icon by step status.
     * A status that is not listed shows its built-in icon.
     *
     * @type {Object}
     * @default null
     */
    @Property(null)
    public stepIconCss: { [status: string]: string };

    /**
     * Specifies the CSS classes of the Pause icon.
     * An empty value shows the built-in pause icon.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public pauseIconCss: string;

    /**
     * Specifies the CSS classes of the Resume icon.
     * An empty value shows the built-in check icon.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public resumeIconCss: string;

    /**
     * Specifies the CSS classes of the Stop icon.
     * An empty value shows the built-in cancel icon.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public stopIconCss: string;

    /**
     * Specifies the CSS classes of the Retry icon.
     * An empty value shows the built-in retry icon.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public retryIconCss: string;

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
    @Property(null)
    public headerTemplate: string | Function;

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
    @Property(null)
    public activityTemplate: string | Function;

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
    @Property(null)
    public stepTemplate: string | Function;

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
    @Property(null)
    public attentionTemplate: string | Function;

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
    @Property(null)
    public compactTemplate: string | Function;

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
    @Property(null)
    public footerTemplate: string | Function;

    /**
     * Event triggered after the control is created.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Object>;

    /**
     * Event triggered when Pause is clicked.
     * Set `cancel` to `true` to tell other listeners the request was handled. The control does not change `status`.
     *
     * @event pause
     * @param {AgentActivityActionEventArgs} args - The run id, status and cancel flag.
     */
    @Event()
    public pause: EmitType<AgentActivityActionEventArgs>;

    /**
     * Event triggered when Resume is clicked.
     * Set `cancel` to `true` to tell other listeners the request was handled. The control does not change `status`.
     *
     * @event resume
     * @param {AgentActivityActionEventArgs} args - The run id, status and cancel flag.
     */
    @Event()
    public resume: EmitType<AgentActivityActionEventArgs>;

    /**
     * Event triggered when Stop is clicked.
     * Set `cancel` to `true` to tell other listeners the request was handled. The control does not change `status`.
     *
     * @event stop
     * @param {AgentActivityActionEventArgs} args - The run id, status and cancel flag.
     */
    @Event()
    public stop: EmitType<AgentActivityActionEventArgs>;

    /**
     * Event triggered when Retry is clicked.
     * Set `cancel` to `true` to tell other listeners the request was handled. The control does not change `status`.
     *
     * @event retry
     * @param {AgentActivityActionEventArgs} args - The run id, status and cancel flag.
     */
    @Event()
    public retry: EmitType<AgentActivityActionEventArgs>;

    /**
     * Event triggered when Review is clicked on a waiting run.
     * The app uses it to show an approval card or an input form. The control does not change `status`.
     *
     * @event review
     * @param {AgentActivityActionEventArgs} args - The run id, status and cancel flag.
     */
    @Event()
    public review: EmitType<AgentActivityActionEventArgs>;

    /**
     * Event triggered when `status` changes.
     * The arguments carry the previous status and the new status.
     *
     * @event statusChange
     * @param {AgentActivityStatusEventArgs} args - The run id and both statuses.
     */
    @Event()
    public statusChange: EmitType<AgentActivityStatusEventArgs>;

    /**
     * Event triggered before the steps list expands or collapses.
     * Set `cancel` to `true` to keep the current expanded state.
     *
     * @event expandedChange
     * @param {AgentActivityExpandEventArgs} args - The requested expanded state and cancel flag.
     */
    @Event()
    public expandedChange: EmitType<AgentActivityExpandEventArgs>;

    /**
     * Event triggered when the compact surface opens.
     *
     * @event opened
     */
    @Event()
    public opened: EmitType<Object>;

    /**
     * Event triggered when the compact surface closes.
     *
     * @event closed
     */
    @Event()
    public closed: EmitType<Object>;

    private idPrefix: string;
    private cardEl: HTMLElement;
    private headerEl: HTMLElement;
    private indicatorEl: HTMLElement;
    private nameEl: HTMLElement;
    private badgeEl: HTMLElement;
    private clockEl: HTMLElement;
    private countEl: HTMLElement;
    private actionsEl: HTMLElement;
    private toggleEl: HTMLButtonElement;
    private activityEl: HTMLElement;
    private progressEl: HTMLElement;
    private progressHostEl: HTMLElement;
    private progressTextEl: HTMLElement;
    private progressBar: ProgressBar;
    private attentionEl: HTMLElement;
    private stepsEl: HTMLElement;
    private footerEl: HTMLElement;
    private chipEl: HTMLButtonElement;
    private floatCard: HTMLElement;
    private floatHandle: FloatingHandle | null;
    private buttons: ActionButton[];
    private actions: { [name: string]: Function };
    private timerId: number | null;
    private announceTimer: number | null;
    private pendingAnnouncement: string | null;
    private lastActivity: string;
    private lastStatus: ExecutionStatus;
    private size: 'wide' | 'narrow';
    private coarse: boolean;
    private resizeObserver: SizeObserver | null;
    private narrowQuery: MediaQueryList;
    private coarseQuery: MediaQueryList;

    /**
     * Constructor for creating the AgentActivity control.
     *
     * @param {AgentActivityPrimitiveModel} options - The control model.
     * @param {string | HTMLElement} element - The element or selector to render the control on.
     */
    public constructor(options?: AgentActivityPrimitiveModel, element?: string | HTMLElement) {
        super(options, element);
    }

    /**
     * Opens the compact surface.
     * Does nothing when the layout is `Card` or the surface is already open.
     *
     * @returns {void}
     */
    public open(): void {
        this.openSurface();
    }

    /**
     * Closes the compact surface.
     * Does nothing when the surface is not open.
     *
     * @returns {void}
     */
    public close(): void {
        this.closeSurface();
    }

    /**
     * Expands the steps list.
     * Fires the cancelable `expandedChange` event before the list expands.
     *
     * @returns {void}
     */
    public expand(): void {
        this.setExpanded(true, false);
    }

    /**
     * Collapses the steps list.
     * Fires the cancelable `expandedChange` event before the list collapses.
     *
     * @returns {void}
     */
    public collapse(): void {
        this.setExpanded(false, false);
    }

    /**
     * Returns the current elapsed time in milliseconds.
     * Returns `null` when neither `durationMs` nor `startedAt` is set.
     *
     * @returns {number} The elapsed time, or `null`.
     */
    public elapsedMs(): number | null {
        return elapsed(this.timeState(), Date.now());
    }

    /**
     * Returns the EJ2 ProgressBar value, or `null` when the bar is not shown.
     *
     * @returns {number} The progress value.
     */
    public progressBarValue(): number {
        return this.progressBar ? this.progressBar.value : null;
    }

    protected getComponentName(): string {
        return 'agentactivity';
    }

    protected getPersistData(): string {
        return this.addOnPersist(['expanded']);
    }

    protected defaultLocale(): { [key: string]: string } {
        return {
            queuedPosition: 'Queued · position {0} of {1}',
            queued: 'Queued',
            waitingApproval: 'Waiting for approval',
            waitingInput: 'Waiting for input',
            pausedAt: 'Paused at \'{0}\'',
            paused: 'Paused',
            failedAfter: 'Failed after {0}: {1}',
            failedAfterPlain: 'Failed after {0}',
            workedFor: 'Worked for {0}',
            stoppedAfter: 'Stopped after {0}',
            stepsProgress: '{0} of {1} steps',
            showSteps: 'Show steps',
            hideSteps: 'Hide steps',
            pause: 'Pause',
            resume: 'Resume',
            stop: 'Stop',
            retry: 'Retry',
            review: 'Review',
            close: 'Close',
            stepPending: 'Pending',
            stepActive: 'Active',
            stepCompleted: 'Completed',
            stepFailed: 'Failed',
            stepSkipped: 'Skipped',
            stepCancelled: 'Cancelled',
            clockEmpty: '—'
        };
    }

    /**
     * Builds the card and chip once. Later property changes patch only the regions they affect.
     *
     * @returns {void}
     * @private
     */
    protected render(): void {
        this.idPrefix = this.element.id || getUniqueID('e-agentactivity');
        this.buttons = [];
        this.timerId = null;
        this.announceTimer = null;
        this.pendingAnnouncement = null;
        this.lastActivity = null;
        this.lastStatus = this.getStatus();
        this.size = 'wide';
        this.coarse = false;
        this.floatHandle = null;
        this.actions = {
            pause: (): void => this.raiseAction('pause'),
            resume: (): void => this.raiseAction('resume'),
            stop: (): void => this.raiseAction('stop'),
            retry: (): void => this.raiseAction('retry'),
            review: (): void => this.raiseAction('review'),
            expand: (): void => this.setExpanded(true, true),
            collapse: (): void => this.setExpanded(false, true),
            open: (): void => this.openSurface(),
            close: (): void => this.closeSurface()
        };
        this.cardEl = this.createElement('div', { className: 'e-agentactivity-card', id: this.idPrefix + '_card' });
        this.buildCard(this.cardEl, false);
        this.chipEl = this.createElement('button', {
            className: 'e-agentactivity-chip',
            attrs: { type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }
        }) as HTMLButtonElement;
        this.element.appendChild(this.cardEl);
        this.element.appendChild(this.chipEl);
        this.moveLiveRegion();
        EventHandler.add(this.chipEl, 'click', this.onChipClick, this);
        this.observeSize();
        this.updateRegions(REGIONS);
        this.updateTimer();
        this.trigger('created', {});
    }

    /**
     * Applies a property change by patching only the regions that property affects.
     *
     * @param {AgentActivityPrimitiveModel} newProp - The new values.
     * @param {AgentActivityPrimitiveModel} oldProp - The old values.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: AgentActivityPrimitiveModel, oldProp: AgentActivityPrimitiveModel): void {
        super.onPropertyChanged(newProp, oldProp);
        const changed: (name: string) => boolean = (name: string): boolean => Object.prototype.hasOwnProperty.call(newProp, name);
        if (changed('layout')) {
            if (this.getLayout() !== 'Compact') {
                this.closeSurface();
            }
        }
        if (changed('locale')) {
            this.refreshStrings();
        }
        const dirty: string[] = [];
        for (const prop of Object.keys(newProp)) {
            for (const region of PROP_REGIONS[prop as string] || []) {
                if (dirty.indexOf(region) === -1) {
                    dirty.push(region);
                }
            }
        }
        this.updateRegions(dirty);
        this.updateTimer();
        // A clock tick is not a property change. Any real change rebuilds the open card from the inline card.
        if (this.floatHandle && dirty.length) {
            this.syncFloating();
        }
        if (changed('status') && this.getStatus() !== this.lastStatus) {
            const previous: ExecutionStatus = this.lastStatus;
            this.lastStatus = this.getStatus();
            this.announceStatus();
            this.trigger('statusChange', { runId: this.runId || '', previousStatus: previous, status: this.getStatus() });
        } else if (changed('activity') || changed('steps') || changed('waitMessage') || changed('errorText')) {
            this.announceActivity();
        }
    }

    /**
     * Destroys the control, its clock, observer, surface and buttons, and restores the host.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.stopTimer();
        this.clearAnnounceTimer();
        this.closeSurface();
        this.destroyProgressBar();
        this.destroyButtons();
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        if (this.chipEl) {
            EventHandler.remove(this.chipEl, 'click', this.onChipClick);
        }
        if (this.toggleEl) {
            EventHandler.remove(this.toggleEl, 'click', this.onToggle);
        }
        super.destroy();
        for (const part of [this.cardEl, this.chipEl]) {
            if (part && part.parentNode) {
                part.parentNode.removeChild(part);
            }
        }
        this.cardEl = this.chipEl = this.headerEl = this.activityEl = this.progressEl = null;
        this.attentionEl = this.stepsEl = this.footerEl = this.clockEl = null;
    }

    private buildCard(root: HTMLElement, floating: boolean): void {
        if (floating) {
            this.floatCard = root;
        }
        this.headerEl = this.createElement('div', { className: 'e-agentactivity-header' });
        this.indicatorEl = this.createElement('span', { className: 'e-agentactivity-indicator' });
        this.nameEl = this.createElement('span', { className: 'e-agentactivity-name' });
        this.badgeEl = this.createElement('span', { className: 'e-agentactivity-badge' });
        this.clockEl = this.createElement('span', { className: 'e-agentactivity-clock' });
        this.countEl = this.createElement('span', { className: 'e-agentactivity-count' });
        this.actionsEl = this.createElement('div', { className: 'e-agentactivity-actions' });
        this.toggleEl = this.createElement('button', {
            className: 'e-agentactivity-toggle',
            attrs: { type: 'button', 'aria-controls': this.idPrefix + '_steps', 'aria-expanded': 'false' }
        }) as HTMLButtonElement;
        this.headerEl.appendChild(this.indicatorEl);
        this.headerEl.appendChild(this.nameEl);
        this.headerEl.appendChild(this.badgeEl);
        this.headerEl.appendChild(this.clockEl);
        this.headerEl.appendChild(this.countEl);
        this.headerEl.appendChild(this.toggleEl);
        this.activityEl = this.createElement('div', { className: 'e-agentactivity-activity' });
        this.progressEl = this.createElement('div', {
            className: 'e-agentactivity-progress',
            attrs: { 'aria-valuemin': '0', 'aria-valuemax': '100' }
        });
        this.progressHostEl = this.createElement('div', { className: 'e-agentactivity-progress-host' });
        this.progressTextEl = this.createElement('span', { className: 'e-agentactivity-progress-text' });
        this.progressEl.appendChild(this.progressHostEl);
        this.progressEl.appendChild(this.progressTextEl);
        this.attentionEl = this.createElement('div', { className: 'e-agentactivity-attention' });
        this.stepsEl = this.createElement('ul', {
            className: 'e-agentactivity-steps', id: this.idPrefix + '_steps', attrs: { role: 'list' }
        });
        this.footerEl = this.createElement('div', { className: 'e-agentactivity-footer' });
        root.appendChild(this.headerEl);
        root.appendChild(this.activityEl);
        root.appendChild(this.progressEl);
        root.appendChild(this.attentionEl);
        root.appendChild(this.stepsEl);
        root.appendChild(this.actionsEl);
        root.appendChild(this.footerEl);
        EventHandler.add(this.toggleEl, 'click', this.onToggle, this);
        if (floating) {
            this.floatCard = root;
        }
    }

    private updateRegions(regions: string[]): void {
        for (const region of regions) {
            switch (region) {
            case 'state':
                this.updateState();
                break;
            case 'header':
                this.renderHeader();
                break;
            case 'activity':
                this.renderActivity();
                break;
            case 'progress':
                this.renderProgress();
                break;
            case 'attention':
                this.renderAttention();
                break;
            case 'steps':
                this.renderSteps();
                break;
            case 'footer':
                this.renderFooter();
                break;
            case 'chip':
                this.renderChip();
                break;
            case 'clock':
                this.updateClock();
                break;
            }
        }
    }

    private updateState(): void {
        const status: ExecutionStatus = this.getStatus();
        this.setState({
            status: status.toLowerCase(),
            layout: this.getLayout() === 'Compact' ? 'compact' : 'card',
            expanded: this.isExpanded(),
            size: this.size,
            coarse: this.coarse ? true : null,
            wait: status === 'Waiting' ? (this.waitReason === 'Input' ? 'input' : 'approval') : null,
            open: this.getLayout() === 'Compact' ? !!this.floatHandle : null
        });
        toggleHidden(this.cardEl, this.getLayout() === 'Compact');
        toggleHidden(this.chipEl, this.getLayout() !== 'Compact');
    }

    private renderHeader(): void {
        this.renderRegion(this.headerEl, this.headerTemplate, this.contextFor(this.headerTemplate), 'headerTemplate',
                          (): void => this.renderHeaderContent());
        this.syncFloatingHeader();
    }

    private renderHeaderContent(): void {
        const status: ExecutionStatus = this.getStatus();
        clearChildren(this.indicatorEl);
        this.indicatorEl.appendChild(this.statusIcon(status));
        this.indicatorEl.setAttribute('title', this.getLocaleString(STATUS_KEYS[status as string]));
        this.nameEl.textContent = this.agentName || '';
        toggleHidden(this.nameEl, !this.agentName);
        this.badgeEl.textContent = this.getLocaleString(STATUS_KEYS[status as string]);
        this.updateClock();
        const progress: AgentActivityProgress = this.getProgress();
        this.countEl.textContent = progress.value === null ? '' : progress.done + '/' + progress.total;
        toggleHidden(this.countEl, progress.value === null);
        this.renderActions();
        this.updateToggle();
    }

    private renderActions(): void {
        const flags: AgentActivityActions = this.actionFlags();
        const specs: { name: string, show: boolean, icon: PrimitiveIconName, css: string, primary: boolean }[] = [
            { name: 'pause', show: flags.pause, icon: 'pause', css: this.pauseIconCss, primary: false },
            { name: 'resume', show: flags.resume, icon: 'play', css: this.resumeIconCss, primary: false },
            { name: 'stop', show: flags.stop, icon: 'stop', css: this.stopIconCss, primary: false },
            { name: 'retry', show: flags.retry, icon: 'retry', css: this.retryIconCss, primary: false }
        ];
        if (this.sameActions(specs)) {
            return;
        }
        this.destroyButtons('actions');
        clearChildren(this.actionsEl);
        for (const spec of specs) {
            if (!spec.show) {
                continue;
            }
            this.addAction(this.actionsEl, 'actions', 'e-agentactivity-' + spec.name, spec.name, spec.icon, spec.css, spec.primary);
        }
    }

    private sameActions(specs: { name: string, show: boolean }[]): boolean {
        const wanted: string[] = [];
        for (const spec of specs) {
            if (spec.show) {
                wanted.push(spec.name);
            }
        }
        const current: string[] = [];
        for (const entry of this.buttons) {
            if (entry.name.indexOf('actions:') === 0) {
                current.push(entry.name.substring('actions:'.length));
            }
        }
        return wanted.join(',') === current.join(',');
    }

    private updateToggle(): void {
        const visible: boolean = !!this.showSteps && this.stepViews().length > 0;
        toggleHidden(this.toggleEl, !visible);
        if (!visible) {
            return;
        }
        const expanded: boolean = this.isExpanded();
        this.toggleEl.setAttribute('aria-expanded', String(expanded));
        this.toggleEl.setAttribute('aria-label', this.getLocaleString(expanded ? 'hideSteps' : 'showSteps'));
        if (!this.toggleEl.querySelector('.e-agentactivity-toggle-icon')) {
            clearChildren(this.toggleEl);
            this.toggleEl.appendChild(partIcon('', 'chevron', 'e-agentactivity-toggle-icon'));
        }
        this.toggleEl.classList.toggle('e-agentactivity-toggle-expanded', expanded);
    }

    private renderActivity(): void {
        this.renderRegion(this.activityEl, this.activityTemplate, this.contextFor(this.activityTemplate), 'activityTemplate',
                          (): void => {
                              clearChildren(this.activityEl);
                              this.activityEl.appendChild(this.textPart('span', 'e-agentactivity-activity-text', this.getActivityText()));
                          });
    }

    private renderProgress(): void {
        const progress: AgentActivityProgress = this.getProgress();
        const visible: boolean = !!this.showProgress && progress.value !== null && !!this.progressHostEl;
        toggleHidden(this.progressEl, !visible);
        if (!visible || (this.progressBar && !this.progressHostEl.contains(this.progressBar.element))) {
            this.destroyProgressBar();
        }
        if (!visible) {
            return;
        }
        this.progressEl.setAttribute('aria-valuenow', String(progress.value));
        this.progressEl.setAttribute('aria-valuetext', progress.text);
        setTokens(this.progressEl, { '--e-agentactivity-progress': progress.value + '%' });
        this.progressTextEl.textContent = progress.text;
        this.ensureProgressBar(progress.value);
    }

    /**
     * Creates or updates the EJ2 ProgressBar. The fill and track colors come from the primitive status tokens.
     *
     * @param {number} value - The clamped percentage.
     * @returns {void}
     */
    private ensureProgressBar(value: number): void {
        const colors: { fill: string, track: string } = this.progressColors();
        if (!this.progressBar || this.progressBar.element !== this.progressHostEl) {
            this.destroyProgressBar();
            this.progressBar = new ProgressBar({
                type: 'Linear', value: value, minimum: 0, maximum: 100,
                width: '100%', height: '100%', animation: { enable: false },
                showProgressValue: false, labelOnTrack: false, cornerRadius: 'Round',
                progressColor: colors.fill, trackColor: colors.track, enableRtl: !!this.enableRtl
            });
            this.progressBar.appendTo(this.progressHostEl);
            return;
        }
        this.progressBar.value = value;
        this.progressBar.progressColor = colors.fill;
        this.progressBar.trackColor = colors.track;
        this.progressBar.enableRtl = !!this.enableRtl;
        this.progressBar.dataBind();
        this.progressBar.refresh();
    }

    private progressColors(): { fill: string, track: string } {
        const styles: CSSStyleDeclaration = window.getComputedStyle(this.element);
        return {
            fill: (styles.getPropertyValue('--e-agentactivity-status-color') || '').trim(),
            track: (styles.getPropertyValue('--e-agentactivity-progress-track') || '').trim()
        };
    }

    private destroyProgressBar(): void {
        if (this.progressBar && !this.progressBar.isDestroyed) {
            this.progressBar.destroy();
        }
        this.progressBar = null;
    }

    private renderAttention(): void {
        const waiting: boolean = this.getStatus() === 'Waiting';
        const failed: boolean = this.getStatus() === 'Failed' && !!this.errorText;
        toggleHidden(this.attentionEl, !waiting && !failed && !this.attentionTemplate);
        if (this.attentionEl.hasAttribute('hidden')) {
            return;
        }
        this.renderRegion(this.attentionEl, this.attentionTemplate, this.contextFor(this.attentionTemplate),
                          'attentionTemplate', (): void => this.renderAttentionContent());
    }

    private renderAttentionContent(): void {
        clearChildren(this.attentionEl);
        if (this.getStatus() === 'Failed') {
            if (this.errorText) {
                this.attentionEl.appendChild(this.textPart('span', 'e-agentactivity-attention-text', this.errorText));
            }
            return;
        }
        if (this.getStatus() !== 'Waiting') {
            return;
        }
        const text: string = this.waitMessage || this.getLocaleString(this.waitReason === 'Input' ? 'waitingInput' : 'waitingApproval');
        const row: HTMLElement = this.createElement('div', { className: 'e-agentactivity-attention-row' });
        row.appendChild(this.textPart('span', 'e-agentactivity-attention-text', text));
        this.attentionEl.appendChild(row);
        this.addAction(row, 'attention', 'e-agentactivity-review', 'review', 'arrow-right', '', true, true);
    }

    private renderSteps(): void {
        const steps: AgentActivityStepModel[] = this.stepViews();
        const hasSteps: boolean = !!this.showSteps && steps.length > 0;
        toggleHidden(this.stepsEl, !hasSteps || !this.isExpanded());
        clearChildren(this.stepsEl);
        if (!hasSteps) {
            return;
        }
        const current: AgentActivityStepLike | null = activeStep(this.stepLikes());
        for (const step of steps) {
            this.stepsEl.appendChild(this.renderStep(step, current));
        }
    }

    private renderStep(step: AgentActivityStepModel, current: AgentActivityStepLike | null): HTMLElement {
        const item: HTMLElement = this.createElement('li', {
            className: 'e-agentactivity-step',
            attrs: { 'data-status': (step.status || 'Pending').toLowerCase() }
        });
        if (current && current.label && step.label === current.label && this.normalizeStep(step.status) === current.status) {
            item.setAttribute('aria-current', 'step');
        }
        const context: PrimitiveTemplateContext = this.stepTemplate ? {
            data: { id: step.id, label: step.label, detail: step.detail, status: step.status, durationMs: step.durationMs },
            state: { status: this.getStatus(), expanded: this.isExpanded() },
            actions: this.actions
        } : { data: {}, state: {}, actions: this.actions };
        this.renderRegion(item, this.stepTemplate, context, 'stepTemplate', (): void => {
            const status: AgentStepStatus = this.normalizeStep(step.status);
            item.appendChild(this.stepIcon(status));
            const body: HTMLElement = this.createElement('div', { className: 'e-agentactivity-step-body' });
            body.appendChild(this.textPart('span', 'e-agentactivity-step-label', step.label || ''));
            if (status !== 'Pending' && step.detail) {
                body.appendChild(this.textPart('span', 'e-agentactivity-step-detail', step.detail));
            }
            item.appendChild(body);
            if (this.showStepDurations && isNumber(step.durationMs) && step.durationMs >= 0 && status !== 'Pending') {
                item.appendChild(this.textPart('span', 'e-agentactivity-step-duration', durationText(step.durationMs, this.locale)));
            }
        });
        return item;
    }

    private renderFooter(): void {
        toggleHidden(this.footerEl, !this.footerTemplate);
        this.renderRegion(this.footerEl, this.footerTemplate, this.contextFor(this.footerTemplate), 'footerTemplate',
                          (): void => clearChildren(this.footerEl));
    }

    private renderChip(): void {
        if (this.getLayout() !== 'Compact') {
            return;
        }
        const open: boolean = !!this.floatHandle;
        this.chipEl.setAttribute('aria-expanded', String(open));
        this.renderRegion(this.chipEl, this.compactTemplate, this.contextFor(this.compactTemplate), 'compactTemplate',
                          (): void => this.renderChipContent());
    }

    private renderChipContent(): void {
        clearChildren(this.chipEl);
        this.chipEl.appendChild(this.statusIcon(this.getStatus()));
        const activity: HTMLElement = this.textPart('span', 'e-agentactivity-chip-activity', this.getActivityText());
        if (this.size === 'narrow') {
            activity.setAttribute('hidden', '');
        }
        this.chipEl.appendChild(activity);
        this.chipEl.appendChild(this.textPart('span', 'e-agentactivity-chip-clock', this.clockLabel()));
        const progress: AgentActivityProgress = this.getProgress();
        if (progress.value !== null) {
            this.chipEl.appendChild(this.textPart('span', 'e-agentactivity-chip-count', progress.done + '/' + progress.total));
        }
    }

    private updateClock(): void {
        if (this.clockEl) {
            this.clockEl.textContent = this.clockLabel();
        }
        const chipClock: HTMLElement = this.chipEl && this.chipEl.getElementsByClassName('e-agentactivity-chip-clock')[0] as HTMLElement;
        if (chipClock) {
            chipClock.textContent = this.clockLabel();
        }
    }

    private clockLabel(): string {
        const value: number = this.elapsedMs();
        return value === null ? this.getLocaleString('clockEmpty') : clockText(value);
    }

    private getActivityText(): string {
        return activityLine(this.timeState(), this.stepLikes(), this.lineStrings(), Date.now(), this.locale);
    }

    private lineStrings(): AgentActivityLineStrings {
        return {
            queued: this.getLocaleString('queued'),
            queuedPosition: this.getLocaleString('queuedPosition'),
            waitingApproval: this.getLocaleString('waitingApproval'),
            waitingInput: this.getLocaleString('waitingInput'),
            paused: this.getLocaleString('paused'),
            pausedAt: this.getLocaleString('pausedAt'),
            failedAfter: this.getLocaleString('failedAfter'),
            failedAfterDuration: this.getLocaleString('failedAfterPlain'),
            workedFor: this.getLocaleString('workedFor'),
            stoppedAfter: this.getLocaleString('stoppedAfter')
        };
    }

    private getProgress(): AgentActivityProgress {
        return progressOf(this.stepLikes(), this.progress, this.progressText);
    }

    private stepLikes(): AgentActivityStepLike[] {
        const steps: AgentActivityStepLike[] = [];
        for (const step of this.stepViews()) {
            steps.push({ label: step.label, status: this.normalizeStep(step.status) });
        }
        return steps;
    }

    private actionFlags(): AgentActivityActions {
        return allowedActions(this.getStatus(), {
            pause: !!this.allowPause, stop: !!this.allowStop, retry: !!this.allowRetry
        });
    }

    private stepViews(): AgentActivityStepModel[] {
        return this.steps || [];
    }

    private contextFor(template: string | Function): PrimitiveTemplateContext {
        if (!template) {
            return { data: {}, state: {}, actions: this.actions };
        }
        const progress: AgentActivityProgress = this.getProgress();
        return {
            data: {
                agentName: this.agentName, runId: this.runId, status: this.getStatus(), activity: this.getActivityText(),
                errorText: this.errorText, waitMessage: this.waitMessage, progress: progress.value,
                steps: this.stepLikes(), elapsedMs: this.elapsedMs()
            },
            state: { status: this.getStatus(), expanded: this.isExpanded(), layout: this.getLayout(), size: this.size },
            actions: this.actions
        };
    }

    private isExpanded(): boolean {
        if (this.expanded === true || this.expanded === false) {
            return this.expanded;
        }
        return this.size !== 'narrow';
    }

    private setExpanded(value: boolean, isInteracted: boolean): void {
        if (this.isExpanded() === value && (this.expanded === true || this.expanded === false)) {
            return;
        }
        const args: AgentActivityExpandEventArgs = { expanded: value, isInteracted: isInteracted, cancel: false };
        this.trigger('expandedChange', args, (eventArgs: AgentActivityExpandEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed) {
                return;
            }
            this.setProperties({ expanded: value }, true);
            this.updateRegions(['state', 'steps', 'header']);
            this.syncFloating();
        });
    }

    private raiseAction(name: string): void {
        const flags: AgentActivityActions = this.actionFlags();
        if (name !== 'review' && !flags[name as keyof AgentActivityActions]) {
            return;
        }
        if (name === 'review' && this.getStatus() !== 'Waiting') {
            return;
        }
        this.trigger(name, { runId: this.runId || '', status: this.getStatus(), cancel: false });
    }

    private openSurface(): void {
        if (this.getLayout() !== 'Compact' || this.floatHandle || this.isDestroyed) {
            return;
        }
        const card: HTMLElement = this.createElement('div', { className: 'e-agentactivity-card' });
        this.useCard(card);
        this.updateRegions(['header', 'activity', 'progress', 'attention', 'steps', 'footer']);
        this.floatCard = card;
        this.floatHandle = openFloating({
            anchor: this.chipEl, content: card, mode: this.popupMode, container: this.popupContainer,
            label: this.agentName || this.getActivityText(), cssClass: this.cssClass,
            closeLabel: this.getLocaleString('close'),
            onClose: (): void => this.onSurfaceClosed()
        });
        this.chipEl.setAttribute('aria-expanded', 'true');
        this.trigger('opened', {});
    }

    /**
     * Points the card fields at a card element and rebuilds its skeleton.
     *
     * @param {HTMLElement} card - The card to render into.
     * @returns {void}
     */
    private useCard(card: HTMLElement): void {
        if (this.toggleEl) {
            EventHandler.remove(this.toggleEl, 'click', this.onToggle);
        }
        this.destroyButtons('actions');
        this.destroyButtons('attention');
        clearChildren(card);
        this.buildCard(card, !!this.floatHandle && card !== this.inlineCard());
        this.cardEl = this.inlineCard() || card;
    }

    private inlineCard(): HTMLElement | null {
        for (let index: number = 0; index < this.element.children.length; index++) {
            const child: HTMLElement = this.element.children[index as number] as HTMLElement;
            if (child.classList.contains('e-agentactivity-card')) {
                return child;
            }
        }
        return null;
    }

    private closeSurface(): void {
        if (this.floatHandle) {
            const handle: FloatingHandle = this.floatHandle;
            this.floatHandle = null;
            handle.close('Api');
        }
    }

    private onSurfaceClosed(): void {
        if (this.toggleEl) {
            EventHandler.remove(this.toggleEl, 'click', this.onToggle);
        }
        this.destroyButtons('actions');
        this.destroyButtons('attention');
        this.floatHandle = null;
        this.floatCard = null;
        const inline: HTMLElement = this.inlineCard();
        if (inline) {
            this.useCard(inline);
            this.updateRegions(['header', 'activity', 'progress', 'attention', 'steps', 'footer']);
        }
        if (this.chipEl) {
            this.chipEl.setAttribute('aria-expanded', 'false');
        }
        this.trigger('closed', {});
        this.updateRegions(REGIONS);
    }

    private syncFloating(): void {
        if (!this.floatHandle || !this.floatCard) {
            return;
        }
        this.useCard(this.floatCard);
        this.updateRegions(['header', 'activity', 'progress', 'attention', 'steps', 'footer', 'clock']);
    }

    private restoreInlineCard(inline: HTMLElement): void {
        if (!inline || inline === this.floatCard) {
            return;
        }
        this.headerEl = findChild(inline, 'e-agentactivity-header');
        this.indicatorEl = findPart(inline, 'e-agentactivity-indicator');
        this.nameEl = findPart(inline, 'e-agentactivity-name');
        this.badgeEl = findPart(inline, 'e-agentactivity-badge');
        this.clockEl = findPart(inline, 'e-agentactivity-clock');
        this.countEl = findPart(inline, 'e-agentactivity-count');
        this.actionsEl = findPart(inline, 'e-agentactivity-actions');
        this.toggleEl = findPart(inline, 'e-agentactivity-toggle') as HTMLButtonElement;
        this.activityEl = findChild(inline, 'e-agentactivity-activity');
        this.progressEl = findChild(inline, 'e-agentactivity-progress');
        this.progressHostEl = findPart(inline, 'e-agentactivity-progress-host');
        this.progressTextEl = findPart(inline, 'e-agentactivity-progress-text');
        this.attentionEl = findChild(inline, 'e-agentactivity-attention');
        this.stepsEl = findChild(inline, 'e-agentactivity-steps');
        this.footerEl = findChild(inline, 'e-agentactivity-footer');
        this.cardEl = inline;
    }

    private syncFloatingHeader(): void {
        // The floating card is rebuilt by syncFloating when it is open.
    }

    private observeSize(): void {
        const observer: { new (callback: () => void): SizeObserver } = (window as unknown as {
            ResizeObserver: { new (callback: () => void): SizeObserver }
        }).ResizeObserver;
        if (observer) {
            this.resizeObserver = new observer((): void => this.readSize());
            this.resizeObserver.observe(this.element);
        }
        if (window.matchMedia) {
            this.narrowQuery = window.matchMedia('(max-width: 480px)');
            this.coarseQuery = window.matchMedia('(pointer: coarse)');
            this.bindQuery(this.narrowQuery);
            this.bindQuery(this.coarseQuery);
        }
        this.readSize();
    }

    private bindQuery(query: MediaQueryList): void {
        if (!query) {
            return;
        }
        const onChange: () => void = (): void => this.readSize();
        if (query.addEventListener) {
            query.addEventListener('change', onChange);
        }
    }

    private readSize(): void {
        const limit: number = this.narrowLimit();
        const width: number = this.element.getBoundingClientRect ? this.element.getBoundingClientRect().width : limit + 1;
        const narrow: boolean = width <= limit || !!(this.narrowQuery && this.narrowQuery.matches && width === 0);
        const coarse: boolean = !!(this.coarseQuery && this.coarseQuery.matches);
        const size: 'wide' | 'narrow' = narrow ? 'narrow' : 'wide';
        if (size === this.size && coarse === this.coarse) {
            return;
        }
        this.size = size;
        this.coarse = coarse;
        this.updateRegions(['state', 'header', 'steps', 'chip']);
    }

    private narrowLimit(): number {
        const styles: CSSStyleDeclaration | null = window.getComputedStyle ? window.getComputedStyle(this.element) : null;
        const token: string = styles ? styles.getPropertyValue('--e-agentactivity-narrow') : '';
        const parsed: number = parseFloat(token);
        return isFinite(parsed) && parsed >= 0 ? parsed : NARROW_DEFAULT;
    }

    private announceStatus(): void {
        const name: string = this.agentName ? this.agentName + ' ' : '';
        const assertive: boolean = this.getStatus() === 'Failed' || this.getStatus() === 'Waiting';
        this.announce(name + this.getLocaleString(STATUS_KEYS[this.getStatus() as string]), assertive);
    }

    private announceActivity(): void {
        const text: string = this.getActivityText();
        if (!text || text === this.lastActivity) {
            return;
        }
        this.lastActivity = text;
        this.announce(text, false);
        if (this.announceTimer !== null) {
            this.pendingAnnouncement = text;
            return;
        }
        this.announceTimer = window.setTimeout((): void => this.flushAnnouncement(), ANNOUNCE_GAP);
    }

    private flushAnnouncement(): void {
        this.announceTimer = null;
        if (this.pendingAnnouncement && !this.isDestroyed) {
            const text: string = this.pendingAnnouncement;
            this.pendingAnnouncement = null;
            this.announce(text, false);
            this.announceTimer = window.setTimeout((): void => this.flushAnnouncement(), ANNOUNCE_GAP);
        }
    }

    private clearAnnounceTimer(): void {
        if (this.announceTimer !== null && this.announceTimer !== undefined) {
            window.clearTimeout(this.announceTimer);
        }
        this.announceTimer = null;
    }

    private updateTimer(): void {
        const live: boolean = ticks(this.getStatus(), this.timeState());
        if (live && this.timerId === null) {
            this.timerId = window.setInterval(this.onTick.bind(this), 1000);
        } else if (!live) {
            this.stopTimer();
        }
    }

    private stopTimer(): void {
        if (this.timerId !== null && this.timerId !== undefined) {
            window.clearInterval(this.timerId);
        }
        this.timerId = null;
    }

    private onTick(): void {
        const label: string = this.clockLabel();
        if (this.clockEl) {
            this.clockEl.textContent = label;
        }
        const chipClock: HTMLElement = this.chipEl && this.chipEl.getElementsByClassName('e-agentactivity-chip-clock')[0] as HTMLElement;
        if (chipClock) {
            chipClock.textContent = label;
        }
        if (this.floatCard) {
            const clock: HTMLElement = findPart(this.floatCard, 'e-agentactivity-clock');
            if (clock) {
                clock.textContent = label;
            }
        }
    }

    private onChipClick(): void {
        if (this.floatHandle) {
            this.closeSurface();
        } else {
            this.openSurface();
        }
    }

    private onToggle(): void {
        this.setExpanded(!this.isExpanded(), true);
    }

    private addAction(parent: HTMLElement, group: string, className: string, name: string, icon: PrimitiveIconName,
                      iconCss: string, primary: boolean, trailing?: boolean): void {
        const element: HTMLButtonElement = this.createElement('button', {
            className: className, attrs: { type: 'button' }
        }) as HTMLButtonElement;
        const iconEl: Element = partIcon(iconCss, icon, 'e-agentactivity-button-icon');
        if (trailing) {
            iconEl.classList.add('e-agentactivity-button-icon-end');
        }
        const label: Text = document.createTextNode(this.getLocaleString(name));
        if (trailing) {
            element.appendChild(label);
            element.appendChild(iconEl);
        } else {
            element.appendChild(iconEl);
            element.appendChild(label);
        }
        parent.appendChild(element);
        const button: Button = new Button({ isPrimary: primary, cssClass: primary ? '' : 'e-outline', enableRtl: this.enableRtl }, element);
        const handler: () => void = (): void => this.raiseAction(name);
        EventHandler.add(element, 'click', handler, this);
        this.buttons.push({ name: group + ':' + name, button: button, element: element, label: label, handler: handler });
    }

    private destroyButtons(group?: string): void {
        const kept: ActionButton[] = [];
        for (const entry of this.buttons || []) {
            if (group && entry.name.indexOf(group + ':') !== 0) {
                kept.push(entry);
                continue;
            }
            EventHandler.remove(entry.element, 'click', entry.handler);
            entry.button.destroy();
            if (entry.element.parentNode) {
                entry.element.parentNode.removeChild(entry.element);
            }
        }
        this.buttons = kept;
    }

    private statusIcon(status: ExecutionStatus): Element {
        const css: string = this.statusIconCss ? this.statusIconCss[status as string] : '';
        return partIcon(css, STATUS_ICONS[status as string], 'e-agentactivity-status-icon');
    }

    private stepIcon(status: AgentStepStatus): Element {
        const css: string = this.stepIconCss ? this.stepIconCss[status as string] : '';
        return partIcon(css, STEP_ICONS[status as string], 'e-agentactivity-step-icon');
    }

    private moveLiveRegion(): void {
        const live: HTMLElement = findChild(this.element, 'e-primitive-live');
        if (live) {
            live.classList.add('e-agentactivity-live');
            this.element.appendChild(live);
        }
    }

    private refreshStrings(): void {
        this.updateRegions(REGIONS);
    }

    private timeState(): {
        startedAt: number, pausedAt: number, pausedTotalMs: number, durationMs: number, status: ExecutionStatus,
        activity: string, queuePosition: number, queueLength: number, waitReason: WaitReason, waitMessage: string,
        errorText: string
    } {
        return {
            startedAt: this.startedAt, pausedAt: this.pausedAt, pausedTotalMs: this.pausedTotalMs,
            durationMs: this.durationMs, status: this.getStatus(), activity: this.activity,
            queuePosition: this.queuePosition, queueLength: this.queueLength,
            waitReason: this.waitReason, waitMessage: this.waitMessage, errorText: this.errorText
        };
    }

    private getStatus(): ExecutionStatus {
        return STATUSES.indexOf(this.status) === -1 ? 'Queued' : this.status;
    }

    private getLayout(): AgentActivityLayout {
        return this.layout === 'Compact' ? 'Compact' : 'Card';
    }

    private normalizeStep(status: string): AgentStepStatus {
        return STEP_STATUSES.indexOf(status as AgentStepStatus) === -1 ? 'Pending' : status as AgentStepStatus;
    }

    private textPart(tag: string, className: string, text: string): HTMLElement {
        const element: HTMLElement = this.createElement(tag, { className: className });
        element.textContent = text;
        return element;
    }

    private format(key: string, first: string, second?: string): string {
        let text: string = this.getLocaleString(key).split('{0}').join(first);
        if (second !== undefined) {
            text = text.split('{1}').join(second);
        }
        return text;
    }
}

const STATUS_KEYS: { [status: string]: string } = {
    'Queued': 'queued',
    'Running': 'stepActive',
    'Waiting': 'waitingApproval',
    'Paused': 'paused',
    'Failed': 'stepFailed',
    'Completed': 'stepCompleted',
    'Cancelled': 'stepCancelled'
};

/**
 * Tells whether a value is a finite number.
 *
 * @param {number} value - The value.
 * @returns {boolean} `true` for a finite number.
 */
function isNumber(value: number): boolean {
    return typeof value === 'number' && isFinite(value);
}

/**
 * Renders an icon slot with a part class.
 *
 * @param {string} iconCss - Custom icon classes, or empty for the built-in SVG.
 * @param {PrimitiveIconName} name - The built-in icon.
 * @param {string} className - The part class.
 * @returns {Element} The icon.
 */
function partIcon(iconCss: string, name: PrimitiveIconName, className: string): Element {
    const icon: Element = renderIcon(iconCss, name);
    icon.setAttribute('class', ((icon.getAttribute('class') || '') + ' ' + className).trim());
    return icon;
}

/**
 * Returns the first direct child with a class.
 *
 * @param {HTMLElement} parent - The parent.
 * @param {string} className - The class.
 * @returns {HTMLElement} The child, or null.
 */
function findChild(parent: HTMLElement, className: string): HTMLElement {
    if (!parent) {
        return null;
    }
    for (let index: number = 0; index < parent.children.length; index++) {
        if (parent.children[index as number].classList.contains(className)) {
            return parent.children[index as number] as HTMLElement;
        }
    }
    return null;
}

/**
 * Returns the first descendant with a class.
 *
 * @param {HTMLElement} parent - The parent.
 * @param {string} className - The class.
 * @returns {HTMLElement} The element, or null.
 */
function findPart(parent: HTMLElement, className: string): HTMLElement {
    return parent ? parent.getElementsByClassName(className)[0] as HTMLElement : null;
}

/**
 * Removes every child node of an element.
 *
 * @param {HTMLElement} element - The element.
 * @returns {void}
 */
function clearChildren(element: HTMLElement): void {
    while (element.firstChild) {
        element.removeChild(element.firstChild);
    }
}

/**
 * Sets or removes the `hidden` attribute.
 *
 * @param {HTMLElement} element - The element.
 * @param {boolean} hide - `true` to hide.
 * @returns {void}
 */
function toggleHidden(element: HTMLElement, hide: boolean): void {
    if (!element) {
        return;
    }
    if (hide) {
        element.setAttribute('hidden', '');
    } else {
        element.removeAttribute('hidden');
    }
}
