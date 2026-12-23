// eslint-disable-next-line @typescript-eslint/triple-slash-reference
///<reference path='../common/base-model.d.ts'/>
import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Complex, ChildProperty } from '@syncfusion/ej2-base';
import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';
import { RedactionSettings, redactValue, redactSecretsInText } from '../common/redact';
import { renderJson } from '../common/json-view';
import { renderIcon, PrimitiveIconName } from '../common/icons';
import { formatDuration } from '../common/format';
import { setTokens } from '../common/dom';
import { ToolCallStatus, ToolCallApprovalView, ToolCallProgressState, normalizeToolStatus, toolStatusAttribute } from './core';
import { toolStatusIcon, approvalView, isTerminalToolStatus, canRetry, canCancel, durationOf, progressState } from './core';
import { ToolCallPrimitiveModel, ToolCallApprovalModel } from './tool-call-model';

/**
 * Arguments of the `approvalResponse` event, raised when Accept or Reject is clicked.
 */
export interface ToolCallApprovalEventArgs {
    /**
     * `true` for Accept, `false` for Reject.
     */
    approved: boolean;
    /**
     * The `approval.id` from the backend.
     */
    approvalId: string;
    /**
     * The tool name.
     */
    toolName: string;
    /**
     * The redacted input (a copy; the property is never passed).
     */
    input: object;
    /**
     * Set to `true` to cancel. The control never changes `status` or `approval` itself, so cancelling only tells
     * other listeners that the response was handled.
     */
    cancel: boolean;
}

/**
 * Arguments of the `retry` and `cancel` events.
 */
export interface ToolCallActionEventArgs {
    /**
     * The tool name.
     */
    toolName: string;
    /**
     * The redacted input (a copy; the property is never passed).
     */
    input: object;
    /**
     * The status when the action was requested.
     */
    status: ToolCallStatus;
    /**
     * Set to `true` to cancel. The control never changes `status` itself.
     */
    cancel: boolean;
}

/**
 * Arguments of the `expandedChange` event, raised before the body expands or collapses.
 */
export interface ToolCallExpandEventArgs {
    /**
     * The new expanded state.
     */
    expanded: boolean;
    /**
     * Set to `true` to keep the current state.
     */
    cancel: boolean;
    /**
     * `true` when the user toggled the header (or a template action), `false` for a method call or an automatic
     * expand on a status transition.
     */
    isInteracted: boolean;
}

/**
 * Arguments of the `statusChange` event.
 */
export interface ToolCallStatusEventArgs {
    /**
     * The status before the change.
     */
    previousStatus: ToolCallStatus;
    /**
     * The new status.
     */
    status: ToolCallStatus;
}

/**
 * The human approval of a tool call, shown in the inline approval panel.
 */
export class ToolCallApproval extends ChildProperty<ToolCallApproval> {
    /**
     * The approval id from the backend, echoed as `approvalId` in the `approvalResponse` event.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * The approval message, shown as text in the request view
     * (for example 'This tool will execute a query on the production database.').
     *
     * @default ''
     */
    @Property('')
    public message: string;

    /**
     * The answer: `true` accepted, `false` rejected, `null` not answered yet.
     *
     * @default null
     */
    @Property(null)
    public approved: boolean;

    /**
     * The rejection reason, shown as 'Rejected: {reason}'.
     *
     * @default ''
     */
    @Property('')
    public reason: string;
}

const STATUS_KEYS: { [status: string]: string } = {
    'Pending': 'status.pending',
    'AwaitingApproval': 'status.awaitingApproval',
    'Responded': 'status.responded',
    'Running': 'status.running',
    'Completed': 'status.completed',
    'Error': 'status.error',
    'Denied': 'status.denied',
    'Cancelled': 'status.cancelled'
};

// Regions in update order.
const ALL_REGIONS: string[] = ['state', 'header', 'progress', 'input', 'approval', 'output', 'error', 'footer', 'timer'];

// The regions each property affects (design T-4).
const PROP_REGIONS: { [prop: string]: string[] } = {
    status: ['state', 'header', 'progress', 'approval', 'output', 'error', 'footer', 'timer'],
    untrusted: ['state', 'header'],
    toolName: ['header', 'approval'],
    title: ['header', 'approval'],
    approval: ['state', 'approval'],
    showApproval: ['state', 'approval'],
    enableRtl: ['approval', 'footer'],
    progress: ['progress'],
    progressText: ['progress'],
    startedAt: ['header', 'timer'],
    durationMs: ['header', 'timer'],
    showDuration: ['header', 'timer'],
    allowRetry: ['footer'],
    allowCancel: ['footer'],
    retryIconCss: ['footer'],
    cancelIconCss: ['footer'],
    headerTemplate: ['header', 'timer'],
    inputTemplate: ['input'],
    outputTemplate: ['output'],
    errorTemplate: ['error'],
    approvalTemplate: ['approval'],
    footerTemplate: ['footer'],
    serverName: ['header'],
    resultSummary: ['header'],
    toolIconCss: ['header'],
    statusIconCss: ['header'],
    input: ['input'],
    output: ['output'],
    errorText: ['error'],
    redactionSettings: ['header', 'input', 'output', 'error'],
    showInput: ['input'],
    showOutput: ['output'],
    locale: ['header', 'input', 'approval', 'output', 'error', 'footer']
};

// Properties in the template context ({ data, state }): a change re-renders every templated region.
const TEMPLATE_DATA_PROPS: string[] = ['toolName', 'title', 'serverName', 'input', 'output', 'errorText', 'resultSummary', 'progress',
    'progressText', 'durationMs', 'approval', 'status', 'expanded', 'untrusted', 'redactionSettings', 'showApproval'];

// The template property of each region.
const REGION_TEMPLATES: { [region: string]: string } = {
    header: 'headerTemplate',
    input: 'inputTemplate',
    approval: 'approvalTemplate',
    output: 'outputTemplate',
    error: 'errorTemplate',
    footer: 'footerTemplate'
};

interface ToolCallButton {
    group: string;
    button: Button;
    element: HTMLElement;
    label: Text;
    handler: () => void;
}

interface ToolCallButtonOptions {
    primary?: boolean;
    outline?: boolean;
    iconCss?: string;
    iconName?: PrimitiveIconName;
}

/**
 * The ToolCall primitive shows one tool call of an AI agent: the tool, its status, the redacted parameters, an inline
 * approval, the result or the error, and optional progress, duration, Retry and Cancel. It is a controlled control:
 * the application sets `status`, `input`, `output`, `errorText` and `approval`, and Accept, Reject, Retry and Cancel
 * only raise cancelable events.
 * ```html
 * <div id="call"></div>
 * ```
 * ```typescript
 * <script>
 *   var call = new ToolCallPrimitive({ toolName: 'database_query', status: 'Running', input: { limit: 10 } });
 *   call.appendTo('#call');
 * </script>
 * ```
 */
@NotifyPropertyChanges
export class ToolCallPrimitive extends PrimitiveBase implements INotifyPropertyChanged {
    /**
     * The tool name, shown in the header when `title` is empty.
     *
     * @default ''
     */
    @Property('')
    public toolName: string;

    /**
     * A display title, shown in the header instead of `toolName` when set.
     *
     * @default ''
     */
    @Property('')
    public title: string;

    /**
     * The status of the call. Set by the application; the control never changes it.
     *
     * @isenumeration true
     * @default 'Pending'
     * @asptype ToolCallStatus
     */
    @Property('Pending')
    public status: ToolCallStatus;

    /**
     * The tool input, shown as PARAMETERS after redaction. `null` shows `{}` (the input is still streaming).
     *
     * @default null
     */
    @Property(null)
    public input: object;

    /**
     * The tool output, shown as RESULT when the status is `Completed`. An object or array is shown as JSON; a string,
     * number or boolean as plain text. It is redacted first.
     *
     * @default null
     */
    @Property(null)
    public output: object | string | number | boolean;

    /**
     * The error message, shown as ERROR when the status is `Error`.
     *
     * @default ''
     */
    @Property('')
    public errorText: string;

    /**
     * The human approval: `id`, `message`, `approved` and `reason`.
     *
     * @default {}
     */
    @Complex<ToolCallApprovalModel>({}, ToolCallApproval)
    public approval: ToolCallApprovalModel;

    /**
     * The name of the server (for example the MCP server) that provides the tool, shown in the header when set.
     *
     * @default ''
     */
    @Property('')
    public serverName: string;

    /**
     * Marks the tool as coming from an untrusted source: the header shows an "External" badge.
     *
     * @default false
     */
    @Property(false)
    public untrusted: boolean;

    /**
     * A one-line summary of the result, shown in the header when the status is `Completed`.
     *
     * @default ''
     */
    @Property('')
    public resultSummary: string;

    /**
     * The progress from 0 to 100, shown as a progress bar while the status is `Running`. It is clamped to 0–100.
     *
     * @default null
     */
    @Property(null)
    public progress: number;

    /**
     * The progress text, shown under the progress bar while the status is `Running`. Alone it makes the bar
     * indeterminate.
     *
     * @default ''
     */
    @Property('')
    public progressText: string;

    /**
     * The start time in epoch milliseconds. While `durationMs` is not set and the status is not terminal, the header
     * shows the live elapsed time.
     *
     * @default null
     */
    @Property(null)
    public startedAt: number;

    /**
     * The final duration in milliseconds, shown in the header.
     *
     * @default null
     */
    @Property(null)
    public durationMs: number;

    /**
     * Whether the body (PARAMETERS, approval, RESULT, ERROR) is expanded.
     *
     * @default false
     */
    @Property(false)
    public expanded: boolean;

    /**
     * Expands the body when the status changes to `AwaitingApproval`.
     *
     * @default true
     */
    @Property(true)
    public expandOnApproval: boolean;

    /**
     * Expands the body when the status changes to `Error`.
     *
     * @default true
     */
    @Property(true)
    public expandOnError: boolean;

    /**
     * Expands the body when the status changes to `Completed`.
     *
     * @default false
     */
    @Property(false)
    public expandOnComplete: boolean;

    /**
     * Shows a Retry button when the status is `Error` or `Cancelled`.
     *
     * @default false
     */
    @Property(false)
    public allowRetry: boolean;

    /**
     * Shows a Cancel button when the status is `Pending` or `Running`.
     *
     * @default false
     */
    @Property(false)
    public allowCancel: boolean;

    /**
     * Redaction applied to `input` and `output` before they reach the DOM, templates and event arguments.
     * When `null`, the default key matcher and mask are used.
     *
     * @default null
     */
    @Property(null)
    public redactionSettings: RedactionSettings;

    /**
     * Shows the PARAMETERS section.
     *
     * @default true
     */
    @Property(true)
    public showInput: boolean;

    /**
     * Shows the RESULT section.
     *
     * @default true
     */
    @Property(true)
    public showOutput: boolean;

    /**
     * Shows the inline approval panel.
     *
     * @default true
     */
    @Property(true)
    public showApproval: boolean;

    /**
     * Shows the duration in the header.
     *
     * @default true
     */
    @Property(true)
    public showDuration: boolean;

    /**
     * CSS classes of the tool icon. Empty shows the built-in wrench.
     *
     * @default ''
     */
    @Property('')
    public toolIconCss: string;

    /**
     * CSS classes of the status icons by status (for example `{ Running: 'e-icons e-refresh' }`). A status that is not
     * listed shows its built-in icon.
     *
     * @default null
     */
    @Property(null)
    public statusIconCss: { [status: string]: string };

    /**
     * CSS classes of the Retry icon. Empty shows the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public retryIconCss: string;

    /**
     * CSS classes of the Cancel icon. Empty shows the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public cancelIconCss: string;

    /**
     * Template of the header content. The header button and its ARIA attributes are kept.
     * Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public headerTemplate: string | Function;

    /**
     * Template of the PARAMETERS content. Receives `{ data, state, actions }` with the redacted input.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public inputTemplate: string | Function;

    /**
     * Template of the RESULT content. Receives `{ data, state, actions }` with the redacted output.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public outputTemplate: string | Function;

    /**
     * Template of the ERROR content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public errorTemplate: string | Function;

    /**
     * Template of the approval panel content in the request view. `actions.accept()` and `actions.reject()` raise
     * `approvalResponse`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public approvalTemplate: string | Function;

    /**
     * Template of the footer content (instead of Retry and Cancel). `actions.retry()` and `actions.cancel()` raise
     * the same events as the buttons.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public footerTemplate: string | Function;

    /**
     * Triggers when the control is rendered.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Object>;

    /**
     * Triggers when Accept or Reject is clicked. The control does not change `status` or `approval`.
     *
     * @event approvalResponse
     */
    @Event()
    public approvalResponse: EmitType<ToolCallApprovalEventArgs>;

    /**
     * Triggers when Retry is clicked. The control does not change `status`.
     *
     * @event retry
     */
    @Event()
    public retry: EmitType<ToolCallActionEventArgs>;

    /**
     * Triggers when Cancel is clicked. The control does not change `status`.
     *
     * @event cancel
     */
    @Event()
    public cancel: EmitType<ToolCallActionEventArgs>;

    /**
     * Triggers before the body expands or collapses. Set `cancel` to keep the current state.
     *
     * @event expandedChange
     */
    @Event()
    public expandedChange: EmitType<ToolCallExpandEventArgs>;

    /**
     * Triggers after `status` changes.
     *
     * @event statusChange
     */
    @Event()
    public statusChange: EmitType<ToolCallStatusEventArgs>;

    private idPrefix: string;
    private headerEl: HTMLButtonElement;
    private progressEl: HTMLElement;
    private progressBarEl: HTMLElement;
    private bodyEl: HTMLElement;
    private inputSection: HTMLElement;
    private inputTitle: HTMLElement;
    private inputHost: HTMLElement;
    private approvalEl: HTMLElement;
    private outputSection: HTMLElement;
    private outputTitle: HTMLElement;
    private outputHost: HTMLElement;
    private errorSection: HTMLElement;
    private errorTitle: HTMLElement;
    private errorHost: HTMLElement;
    private footerEl: HTMLElement;
    private descriptionEl: HTMLElement;
    private buttons: ToolCallButton[];
    private progressTextEl: HTMLElement;
    private durationEl: HTMLElement;
    private timerId: number;
    private stoppedAt: number;
    private actions: { [name: string]: Function };
    private lastStatus: ToolCallStatus;
    private approvalKey: string;
    private inputCache: { value: object };
    private outputCache: { value: object | string | number | boolean };
    private footerKey: string;

    /**
     * Constructor for creating the ToolCall primitive.
     *
     * @param {ToolCallPrimitiveModel} options - The ToolCall model.
     * @param {string | HTMLElement} element - The element or selector to render the ToolCall on.
     */
    public constructor(options?: ToolCallPrimitiveModel, element?: string | HTMLElement) {
        super(options, element);
    }

    /**
     * Expands the body. Raises `expandedChange` with `isInteracted: false`.
     *
     * @returns {void}
     */
    public expand(): void {
        this.setExpanded(true, false);
    }

    /**
     * Collapses the body. Raises `expandedChange` with `isInteracted: false`.
     *
     * @returns {void}
     */
    public collapse(): void {
        this.setExpanded(false, false);
    }

    /**
     * Toggles the body. Raises `expandedChange` with `isInteracted: false`.
     *
     * @returns {void}
     */
    public toggle(): void {
        this.setExpanded(!this.expanded, false);
    }

    /**
     * Returns the component name.
     *
     * @returns {string} `toolcall`.
     * @private
     */
    protected getComponentName(): string {
        return 'toolcall';
    }

    /**
     * Returns the persisted state: `expanded`.
     *
     * @returns {string} The persisted data.
     * @private
     */
    protected getPersistData(): string {
        return this.addOnPersist(['expanded']);
    }

    /**
     * Returns the default English strings of the `toolcall` L10n namespace.
     *
     * @returns {Object} The strings by key.
     * @private
     */
    protected defaultLocale(): { [key: string]: string } {
        return {
            'status.pending': 'Pending',
            'status.awaitingApproval': 'Awaiting Approval',
            'status.responded': 'Responded',
            'status.running': 'Running',
            'status.completed': 'Completed',
            'status.error': 'Error',
            'status.denied': 'Denied',
            'status.cancelled': 'Cancelled',
            tool: 'Tool',
            parameters: 'Parameters',
            result: 'Result',
            error: 'Error',
            errorGeneric: 'The tool call failed.',
            accept: 'Accept',
            reject: 'Reject',
            accepted: 'Accepted',
            rejected: 'Rejected',
            rejectedReason: 'Rejected: {0}',
            needsApproval: '{0} needs approval',
            retry: 'Retry',
            cancel: 'Cancel',
            external: 'External',
            expand: 'Expand',
            collapse: 'Collapse',
            showMore: 'Show more'
        };
    }

    /**
     * Builds the DOM skeleton once: header button, progress, body (PARAMETERS, approval, RESULT, ERROR), footer and
     * the live region. The region wrappers stay in place in every state.
     *
     * @returns {void}
     * @private
     */
    protected render(): void {
        this.idPrefix = this.element.id || getUniqueID('e-toolcall');
        this.buttons = [];
        this.approvalKey = null;
        this.inputCache = null;
        this.outputCache = null;
        this.footerKey = null;
        this.timerId = null;
        this.stoppedAt = null;
        this.progressTextEl = null;
        this.durationEl = null;
        this.actions = {
            toggle: (): void => this.setExpanded(!this.expanded, true),
            accept: (): void => this.respond(true),
            reject: (): void => this.respond(false),
            retry: (): void => this.onRetry(),
            cancel: (): void => this.onCancel()
        };
        this.headerEl = this.createElement('button', {
            className: 'e-toolcall-header', id: this.idPrefix + '_header',
            attrs: { type: 'button', 'aria-controls': this.idPrefix + '_body' }
        }) as HTMLButtonElement;
        this.progressEl = this.createElement('div', {
            className: 'e-toolcall-progress', attrs: { role: 'progressbar', 'aria-labelledby': this.idPrefix + '_header' }
        });
        this.progressBarEl = this.createElement('div', { className: 'e-toolcall-progress-bar' });
        this.progressEl.appendChild(this.progressBarEl);
        this.bodyEl = this.createElement('div', {
            className: 'e-toolcall-body', id: this.idPrefix + '_body',
            attrs: { role: 'region', 'aria-labelledby': this.idPrefix + '_header' }
        });
        this.inputSection = this.createSection('input');
        this.inputTitle = this.inputSection.firstChild as HTMLElement;
        this.inputHost = this.inputSection.lastChild as HTMLElement;
        this.approvalEl = this.createElement('div', { className: 'e-toolcall-approval' });
        this.outputSection = this.createSection('output');
        this.outputTitle = this.outputSection.firstChild as HTMLElement;
        this.outputHost = this.outputSection.lastChild as HTMLElement;
        this.errorSection = this.createSection('error');
        this.errorTitle = this.errorSection.firstChild as HTMLElement;
        this.errorHost = this.errorSection.lastChild as HTMLElement;
        this.bodyEl.appendChild(this.inputSection);
        this.bodyEl.appendChild(this.approvalEl);
        this.bodyEl.appendChild(this.outputSection);
        this.bodyEl.appendChild(this.errorSection);
        this.footerEl = this.createElement('div', { className: 'e-toolcall-footer' });
        // Hidden, but still read through aria-describedby: server name, External and the summary, which the header name omits.
        this.descriptionEl = this.createElement('span', {
            className: 'e-toolcall-description', id: this.idPrefix + '_description', attrs: { hidden: '' }
        });
        this.element.appendChild(this.headerEl);
        this.element.appendChild(this.progressEl);
        this.element.appendChild(this.bodyEl);
        this.element.appendChild(this.footerEl);
        this.element.appendChild(this.descriptionEl);
        const live: HTMLElement = findChild(this.element, 'e-primitive-live');
        if (live) {
            live.classList.add('e-toolcall-live');
            this.element.appendChild(live);
        }
        EventHandler.add(this.headerEl, 'click', this.onHeaderClick, this);
        this.stoppedAt = isTerminalToolStatus(this.getStatus()) ? Date.now() : null;
        this.updateRegions(ALL_REGIONS);
        this.updateExpanded();
        this.lastStatus = this.status;
    }

    /**
     * Applies property changes. Only the regions a property affects are updated; the skeleton is never rebuilt.
     *
     * @param {ToolCallPrimitiveModel} newProp - The new values.
     * @param {ToolCallPrimitiveModel} oldProp - The old values.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: ToolCallPrimitiveModel, oldProp: ToolCallPrimitiveModel): void {
        super.onPropertyChanged(newProp, oldProp);
        const dirty: string[] = [];
        const changed: (name: string) => boolean = (name: string): boolean => Object.prototype.hasOwnProperty.call(newProp, name);
        if (changed('status') || changed('startedAt')) {
            this.updateStoppedAt(changed('startedAt'));
        }
        if (changed('input') || changed('redactionSettings')) {
            this.inputCache = null;
        }
        if (changed('output') || changed('redactionSettings')) {
            this.outputCache = null;
        }
        for (const prop of Object.keys(newProp)) {
            for (const region of PROP_REGIONS[prop as string] || []) {
                if (dirty.indexOf(region) === -1) {
                    dirty.push(region);
                }
            }
            if (prop === 'expanded' || prop === 'locale') {
                this.updateExpanded();
            }
            if (TEMPLATE_DATA_PROPS.indexOf(prop) !== -1) {
                for (const region of this.getTemplatedRegions()) {
                    if (dirty.indexOf(region) === -1) {
                        dirty.push(region);
                    }
                }
            }
        }
        this.updateRegions(dirty);
        // setProperties reports a property even when its value did not change, so compare with the last rendered status.
        const previousStatus: ToolCallStatus = this.lastStatus;
        this.lastStatus = this.status;
        if (Object.prototype.hasOwnProperty.call(newProp, 'status') && this.getStatus() !== normalizeToolStatus(previousStatus)) {
            this.onStatusChanged(previousStatus);
        }
    }

    /**
     * Destroys the control and restores the host.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.stopTimer();
        this.destroyButtons();
        if (this.headerEl) {
            EventHandler.remove(this.headerEl, 'click', this.onHeaderClick);
        }
        super.destroy();
        this.removeProgressText();
        for (const part of [this.headerEl, this.progressEl, this.bodyEl, this.footerEl, this.descriptionEl]) {
            if (part && part.parentNode) {
                part.parentNode.removeChild(part);
            }
        }
        this.headerEl = this.progressEl = this.progressBarEl = this.bodyEl = this.footerEl = this.descriptionEl = null;
        this.inputSection = this.inputTitle = this.inputHost = this.approvalEl = null;
        this.outputSection = this.outputTitle = this.outputHost = null;
        this.errorSection = this.errorTitle = this.errorHost = null;
    }

    private createSection(name: string): HTMLElement {
        const section: HTMLElement = this.createElement('div', { className: 'e-toolcall-section', attrs: { 'data-section': name } });
        section.appendChild(this.createElement('div', { className: 'e-toolcall-section-title' }));
        section.appendChild(this.createElement('div', { className: 'e-toolcall-' + name }));
        return section;
    }

    private updateRegions(regions: string[]): void {
        for (const region of ALL_REGIONS) {
            if (regions.indexOf(region) === -1) {
                continue;
            }
            switch (region) {
            case 'state':
                this.updateState();
                break;
            case 'header':
                this.renderHeader();
                break;
            case 'input':
                this.renderInput();
                break;
            case 'approval':
                this.renderApproval();
                break;
            case 'output':
                this.renderOutput();
                break;
            case 'error':
                this.renderError();
                break;
            case 'progress':
                this.renderProgress();
                break;
            case 'footer':
                this.renderFooter();
                break;
            case 'timer':
                this.updateTimer();
                break;
            }
        }
    }

    private onStatusChanged(previousStatus: ToolCallStatus): void {
        const status: ToolCallStatus = this.getStatus();
        if (status === 'AwaitingApproval') {
            this.announce(this.format('needsApproval', this.getDisplayTitle()), true);
        } else {
            this.announce(this.getStatusText(), status === 'Error');
        }
        const args: ToolCallStatusEventArgs = { previousStatus: previousStatus, status: this.status };
        this.trigger('statusChange', args);
        if (this.isDestroyed || this.getStatus() !== status) {
            // A statusChange handler changed the status again; that change handled its own auto-expand.
            return;
        }
        if ((status === 'AwaitingApproval' && this.expandOnApproval) || (status === 'Error' && this.expandOnError) ||
            (status === 'Completed' && this.expandOnComplete)) {
            this.setExpanded(true, false);
        }
    }

    private getTemplatedRegions(): string[] {
        const regions: string[] = [];
        for (const region of Object.keys(REGION_TEMPLATES)) {
            if ((this as unknown as { [prop: string]: unknown })[REGION_TEMPLATES[region as string]]) {
                regions.push(region);
            }
        }
        return regions;
    }

    // The context (with the redacted data) is built only for a region that renders a template.
    private contextFor(template: string | Function): PrimitiveTemplateContext {
        return template ? this.getContext() : null;
    }

    private getContext(): PrimitiveTemplateContext {
        const approval: ToolCallApprovalModel = this.approval;
        return {
            data: {
                toolName: this.toolName,
                title: this.title,
                serverName: this.serverName,
                input: this.getRedactedInput(),
                output: this.getRedactedOutput(),
                errorText: this.scrub(this.errorText),
                resultSummary: this.scrub(this.resultSummary),
                progress: this.progress,
                progressText: this.progressText,
                durationMs: this.durationMs,
                approval: { id: approval.id, message: approval.message, approved: approval.approved, reason: approval.reason }
            },
            state: {
                status: this.status,
                expanded: !!this.expanded,
                untrusted: !!this.untrusted,
                approvalView: this.getApprovalView()
            },
            actions: this.actions
        };
    }

    private getStatus(): ToolCallStatus {
        return normalizeToolStatus(this.status);
    }

    private getStatusText(): string {
        return this.getLocaleString(STATUS_KEYS[this.getStatus() as string]);
    }

    private getDisplayTitle(): string {
        return this.title || this.toolName || this.getLocaleString('tool');
    }

    private format(key: string, value: string): string {
        return this.getLocaleString(key).split('{0}').join(value);
    }

    // The redacted copies are memoized and rebuilt only when input, output or redactionSettings change.
    private getRedactedInput(): object {
        if (!this.inputCache) {
            this.inputCache = {
                value: this.input === null || this.input === undefined ? null :
                    redactValue(this.input, this.redactionSettings || undefined) as object
            };
        }
        return this.inputCache.value;
    }

    private getRedactedOutput(): object | string | number | boolean {
        if (!this.outputCache) {
            this.outputCache = {
                value: this.output === null || this.output === undefined ? null :
                    redactValue(this.output, this.redactionSettings || undefined) as object | string | number | boolean
            };
        }
        return this.outputCache.value;
    }

    /**
     * Masks bearer tokens and provider keys in free text (errorText, resultSummary) unless redaction is disabled.
     *
     * @param {string} text - The text.
     * @returns {string} The text with secrets masked.
     */
    private scrub(text: string): string {
        const settings: RedactionSettings = this.redactionSettings || {};
        if (typeof text !== 'string' || !text || settings.enabled === false) {
            return text;
        }
        return redactSecretsInText(text, settings.mask);
    }

    private updateState(): void {
        this.setState({
            status: toolStatusAttribute(this.status),
            expanded: !!this.expanded,
            untrusted: this.untrusted ? true : null,
            approval: this.getApprovalView()
        });
    }

    private renderHeader(): void {
        const header: HTMLElement = this.headerEl;
        header.setAttribute('aria-label', this.getDisplayTitle() + ', ' + this.getStatusText());
        this.updateDescription();
        this.durationEl = null;
        this.renderRegion(header, this.headerTemplate, this.contextFor(this.headerTemplate), 'headerTemplate', (): void => this.renderHeaderContent());
    }

    private updateDescription(): void {
        const parts: string[] = [];
        if (this.serverName) {
            parts.push(this.serverName);
        }
        if (this.untrusted) {
            parts.push(this.getLocaleString('external'));
        }
        if (this.getStatus() === 'Completed' && this.resultSummary) {
            parts.push(this.scrub(this.resultSummary));
        }
        this.descriptionEl.textContent = parts.join(', ');
        if (parts.length) {
            this.headerEl.setAttribute('aria-describedby', this.descriptionEl.id);
        } else {
            this.headerEl.removeAttribute('aria-describedby');
        }
    }

    private renderHeaderContent(): void {
        const header: HTMLElement = this.headerEl;
        clearChildren(header);
        const status: ToolCallStatus = this.getStatus();
        header.appendChild(partIcon(this.toolIconCss, 'tool', 'e-toolcall-icon'));
        header.appendChild(this.textPart('span', 'e-toolcall-title', this.getDisplayTitle()));
        if (this.serverName) {
            header.appendChild(this.textPart('span', 'e-toolcall-server', this.serverName));
        }
        if (this.untrusted) {
            header.appendChild(this.textPart('span', 'e-toolcall-badge-external', this.getLocaleString('external')));
        }
        // The summary fills the space after the title; the status pill and the duration sit at the end, next to the chevron.
        if (status === 'Completed' && this.resultSummary) {
            header.appendChild(this.textPart('span', 'e-toolcall-summary', this.scrub(this.resultSummary)));
        }
        const pill: HTMLElement = this.createElement('span', { className: 'e-toolcall-status' });
        pill.appendChild(partIcon(this.getStatusIconCss(status), toolStatusIcon(status), 'e-toolcall-status-icon'));
        pill.appendChild(this.textPart('span', 'e-toolcall-status-text', this.getStatusText()));
        header.appendChild(pill);
        const duration: number = this.showDuration ? this.currentDuration() : null;
        if (duration !== null) {
            this.durationEl = this.textPart('span', 'e-toolcall-duration', formatDuration(duration, this.locale));
            this.durationEl.setAttribute('aria-hidden', 'true');
            header.appendChild(this.durationEl);
        }
        header.appendChild(partIcon('', 'chevron', 'e-toolcall-chevron'));
    }

    private getStatusIconCss(status: ToolCallStatus): string {
        const map: { [status: string]: string } = this.statusIconCss;
        if (map && typeof map === 'object' && Object.prototype.hasOwnProperty.call(map, status) &&
            typeof map[status as string] === 'string') {
            return map[status as string];
        }
        return '';
    }

    private textPart(tag: string, className: string, text: string): HTMLElement {
        const element: HTMLElement = this.createElement(tag, { className: className });
        element.textContent = text;
        return element;
    }

    private codeBlock(value: unknown): HTMLElement {
        let pre: HTMLElement;
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
            pre = this.textPart('pre', 'e-primitive-code', String(value));
        } else {
            pre = renderJson(value, { t: (key: string): string => this.getLocaleString(key) });
        }
        pre.classList.add('e-toolcall-code');
        return pre;
    }

    private renderInput(): void {
        this.inputTitle.textContent = this.getLocaleString('parameters');
        toggleHidden(this.inputSection, !this.showInput);
        const template: string | Function = this.showInput ? this.inputTemplate : null;
        this.renderPart(this.inputHost, template, 'inputTemplate', (): void => {
            clearChildren(this.inputHost);
            if (this.showInput) {
                const input: object = this.getRedactedInput();
                this.inputHost.appendChild(this.codeBlock(input === null ? {} : input));
            }
        });
    }

    private isOutputVisible(): boolean {
        return this.getStatus() === 'Completed' && this.output !== null && this.output !== undefined && !!this.showOutput;
    }

    private renderOutput(): void {
        this.outputTitle.textContent = this.getLocaleString('result');
        const visible: boolean = this.isOutputVisible();
        toggleHidden(this.outputSection, !visible);
        this.renderPart(this.outputHost, visible ? this.outputTemplate : null, 'outputTemplate', (): void => {
            clearChildren(this.outputHost);
            if (visible) {
                this.outputHost.appendChild(this.codeBlock(this.getRedactedOutput()));
            }
        });
    }

    private renderError(): void {
        this.errorTitle.textContent = this.getLocaleString('error');
        const visible: boolean = this.getStatus() === 'Error';
        toggleHidden(this.errorSection, !visible);
        this.renderPart(this.errorHost, visible ? this.errorTemplate : null, 'errorTemplate', (): void => {
            clearChildren(this.errorHost);
            if (visible) {
                this.errorHost.appendChild(this.textPart('pre', 'e-primitive-code e-toolcall-code',
                                                         this.scrub(this.errorText) || this.getLocaleString('errorGeneric')));
            }
        });
    }

    private getApprovalView(): ToolCallApprovalView {
        return this.showApproval ? approvalView(this.getStatus(), this.approval) : null;
    }

    private renderApproval(): void {
        const view: ToolCallApprovalView = this.getApprovalView();
        const panel: HTMLElement = this.approvalEl;
        toggleHidden(panel, !view);
        if (view) {
            panel.setAttribute('data-approval', view);
        } else {
            panel.removeAttribute('data-approval');
        }
        panel.removeAttribute('role');
        panel.removeAttribute('aria-labelledby');
        panel.removeAttribute('aria-label');
        const message: string = view === 'request' ? this.approval.message || '' : '';
        const template: string | Function = view === 'request' ? this.approvalTemplate : null;
        if (view === 'request') {
            panel.setAttribute('role', 'group');
            if (message && !template) {
                panel.setAttribute('aria-labelledby', this.idPrefix + '_approval_message');
            } else {
                panel.setAttribute('aria-label', message || this.format('needsApproval', this.getDisplayTitle()));
            }
        }
        const key: string = view === 'request' && !template ? 'request' : null;
        if (key && key === this.approvalKey) {
            // The same Reject and Accept stay: update the text in place, so a focused button keeps focus.
            const messageEl: HTMLElement = panel.getElementsByClassName('e-toolcall-approval-message')[0] as HTMLElement;
            messageEl.textContent = message;
            toggleHidden(messageEl, !message);
            this.updateButtons('approval', [this.getLocaleString('reject'), this.getLocaleString('accept')]);
            return;
        }
        const focus: string = this.captureFocus(panel);
        this.destroyButtons('approval');
        this.renderRegion(panel, template, this.contextFor(template), 'approvalTemplate', (): void => this.renderApprovalContent(view, message));
        this.approvalKey = key;
        this.restoreFocus(panel, focus);
    }

    private renderApprovalContent(view: ToolCallApprovalView, text: string): void {
        const panel: HTMLElement = this.approvalEl;
        clearChildren(panel);
        const message: HTMLElement = this.textPart('p', 'e-toolcall-approval-message', text);
        message.id = this.idPrefix + '_approval_message';
        toggleHidden(message, !text);
        const actions: HTMLElement = this.createElement('div', { className: 'e-toolcall-approval-actions' });
        panel.appendChild(message);
        panel.appendChild(actions);
        if (view === 'request') {
            this.addButton(actions, 'approval', 'e-toolcall-reject', this.getLocaleString('reject'), { outline: true }, this.onReject);
            this.addButton(actions, 'approval', 'e-toolcall-accept', this.getLocaleString('accept'), { primary: true }, this.onAccept);
        } else if (view) {
            const accepted: boolean = view === 'accepted';
            const reason: string = this.approval.reason;
            let label: string = this.getLocaleString('accepted');
            if (!accepted) {
                label = reason ? this.format('rejectedReason', reason) : this.getLocaleString('rejected');
            }
            actions.appendChild(partIcon('', accepted ? 'check' : 'cancel', 'e-toolcall-approval-icon'));
            actions.appendChild(this.textPart('span', 'e-toolcall-approval-text', label));
        }
    }

    private addButton(parent: HTMLElement, group: string, className: string, label: string, options: ToolCallButtonOptions,
                      handler: () => void): void {
        const element: HTMLButtonElement = this.createElement('button', {
            className: className, attrs: { type: 'button' }
        }) as HTMLButtonElement;
        if (options.iconName) {
            element.appendChild(partIcon(options.iconCss, options.iconName, 'e-toolcall-button-icon'));
        }
        // The label is a text node: Button gets no `content`, so nothing is parsed as HTML.
        const text: Text = document.createTextNode(label);
        element.appendChild(text);
        parent.appendChild(element);
        const button: Button = new Button({
            isPrimary: !!options.primary, cssClass: options.outline ? 'e-outline' : '', enableRtl: this.enableRtl
        }, element);
        EventHandler.add(element, 'click', handler, this);
        this.buttons.push({ group: group, button: button, element: element, label: text, handler: handler });
    }

    private updateButtons(group: string, labels: string[]): void {
        let index: number = 0;
        for (const entry of this.buttons) {
            if (entry.group !== group) {
                continue;
            }
            entry.label.textContent = labels[index++];
            if (entry.button.enableRtl !== !!this.enableRtl) {
                entry.button.enableRtl = !!this.enableRtl;
                entry.button.dataBind();
            }
        }
    }

    /**
     * Returns the part class (or first class) of the focused element when focus is inside `host`, otherwise null.
     *
     * @param {HTMLElement} host - The region.
     * @returns {string} The class to restore focus to, or null.
     */
    private captureFocus(host: HTMLElement): string {
        const active: Element = document.activeElement;
        if (!active || active === host || !host.contains(active)) {
            return null;
        }
        const classes: string[] = (active.getAttribute('class') || '').split(/\s+/).filter((name: string): boolean => !!name);
        const part: string[] = classes.filter((name: string): boolean => name.indexOf('e-toolcall-') === 0);
        return part[0] || classes[0] || '';
    }

    /**
     * After a region re-render, moves focus that was inside it to the new element with the same class, or to the header.
     *
     * @param {HTMLElement} host - The region.
     * @param {string} className - The value from `captureFocus`.
     * @returns {void}
     */
    private restoreFocus(host: HTMLElement, className: string): void {
        if (className === null) {
            return;
        }
        const active: Element = document.activeElement;
        if (active && active !== document.body && host.contains(active)) {
            return;
        }
        const target: HTMLElement = className ? host.getElementsByClassName(className)[0] as HTMLElement : null;
        if (target && !host.hasAttribute('hidden') && typeof target.focus === 'function') {
            target.focus();
        }
        if (document.activeElement !== target) {
            this.headerEl.focus();
        }
    }

    private renderPart(host: HTMLElement, template: string | Function, templateName: string, fallback: () => void): void {
        const focus: string = this.captureFocus(host);
        this.renderRegion(host, template, this.contextFor(template), templateName, fallback);
        this.restoreFocus(host, focus);
    }

    private destroyButtons(group?: string): void {
        const kept: ToolCallButton[] = [];
        for (const entry of this.buttons || []) {
            if (group && entry.group !== group) {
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

    private onAccept(): void {
        this.respond(true);
    }

    private onReject(): void {
        this.respond(false);
    }

    private respond(approved: boolean): void {
        if (this.getApprovalView() !== 'request') {
            return;
        }
        const args: ToolCallApprovalEventArgs = {
            approved: approved, approvalId: this.approval.id || '', toolName: this.toolName, input: this.getRedactedInput(),
            cancel: false
        };
        this.trigger('approvalResponse', args);
    }

    /**
     * Records when the call ended: set on the transition into a terminal status (or when `startedAt` changes while
     * terminal), cleared when the call leaves a terminal status.
     *
     * @param {boolean} restarted - `startedAt` changed.
     * @returns {void}
     */
    private updateStoppedAt(restarted: boolean): void {
        const terminal: boolean = isTerminalToolStatus(this.getStatus());
        const wasTerminal: boolean = isTerminalToolStatus(normalizeToolStatus(this.lastStatus));
        if (!terminal) {
            this.stoppedAt = null;
        } else if (!wasTerminal || restarted || this.stoppedAt === null) {
            this.stoppedAt = Date.now();
        }
    }

    private currentDuration(): number {
        // Read-only: a terminal call shows the time elapsed until it ended.
        const now: number = isTerminalToolStatus(this.getStatus()) && this.stoppedAt !== null ? this.stoppedAt : Date.now();
        return durationOf(this.startedAt, this.durationMs, now);
    }

    private updateTimer(): void {
        // Ticks only update the built-in duration text, so no interval runs when it is hidden or the header is a template.
        const live: boolean = isNumber(this.startedAt) && !(isNumber(this.durationMs) && this.durationMs >= 0) &&
            !isTerminalToolStatus(this.getStatus()) && !!this.showDuration && !this.headerTemplate;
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
        if (this.durationEl) {
            this.durationEl.textContent = formatDuration(this.currentDuration(), this.locale);
        }
    }

    private renderProgress(): void {
        const state: ToolCallProgressState = progressState(this.getStatus(), this.progress, this.progressText);
        const bar: HTMLElement = this.progressEl;
        toggleHidden(bar, !state.visible);
        if (state.indeterminate) {
            bar.setAttribute('data-indeterminate', 'true');
        } else {
            bar.removeAttribute('data-indeterminate');
        }
        if (state.value === null) {
            bar.removeAttribute('aria-valuenow');
            bar.removeAttribute('aria-valuemin');
            bar.removeAttribute('aria-valuemax');
            setTokens(bar, { '--e-toolcall-progress': null });
        } else {
            bar.setAttribute('aria-valuenow', String(state.value));
            bar.setAttribute('aria-valuemin', '0');
            bar.setAttribute('aria-valuemax', '100');
            setTokens(bar, { '--e-toolcall-progress': state.value + '%' });
        }
        if (state.text) {
            bar.setAttribute('aria-valuetext', state.text);
            if (!this.progressTextEl) {
                this.progressTextEl = this.createElement('div', { className: 'e-toolcall-progress-text' });
                // The label sits above the bar, so the two read as one progress row under the header.
                this.element.insertBefore(this.progressTextEl, this.progressEl);
            }
            this.progressTextEl.textContent = state.text;
        } else {
            bar.removeAttribute('aria-valuetext');
            this.removeProgressText();
        }
    }

    private removeProgressText(): void {
        if (this.progressTextEl && this.progressTextEl.parentNode) {
            this.progressTextEl.parentNode.removeChild(this.progressTextEl);
        }
        this.progressTextEl = null;
    }

    private renderFooter(): void {
        const status: ToolCallStatus = this.getStatus();
        const set: string[] = [];
        const labels: string[] = [];
        if (canRetry(status, this.allowRetry)) {
            set.push('retry:' + this.retryIconCss);
            labels.push(this.getLocaleString('retry'));
        }
        if (canCancel(status, this.allowCancel)) {
            set.push('cancel:' + this.cancelIconCss);
            labels.push(this.getLocaleString('cancel'));
        }
        const key: string = this.footerTemplate ? null : set.join('|');
        if (key !== null && key === this.footerKey) {
            // The same buttons stay visible: update them in place, so a focused button keeps focus.
            this.updateButtons('footer', labels);
            return;
        }
        const focus: string = this.captureFocus(this.footerEl);
        this.destroyButtons('footer');
        this.renderRegion(this.footerEl, this.footerTemplate, this.contextFor(this.footerTemplate), 'footerTemplate', (): void => this.renderFooterContent());
        this.footerKey = key;
        this.restoreFocus(this.footerEl, focus);
    }

    private renderFooterContent(): void {
        clearChildren(this.footerEl);
        const status: ToolCallStatus = this.getStatus();
        if (canRetry(status, this.allowRetry)) {
            this.addButton(this.footerEl, 'footer', 'e-toolcall-retry', this.getLocaleString('retry'),
                           { outline: true, iconCss: this.retryIconCss, iconName: 'retry' }, this.onRetry);
        }
        if (canCancel(status, this.allowCancel)) {
            this.addButton(this.footerEl, 'footer', 'e-toolcall-cancel', this.getLocaleString('cancel'),
                           { outline: true, iconCss: this.cancelIconCss, iconName: 'cancel' }, this.onCancel);
        }
    }

    private onRetry(): void {
        this.requestAction('retry', canRetry(this.getStatus(), this.allowRetry));
    }

    private onCancel(): void {
        this.requestAction('cancel', canCancel(this.getStatus(), this.allowCancel));
    }

    private requestAction(eventName: string, allowed: boolean): void {
        if (!allowed) {
            return;
        }
        const args: ToolCallActionEventArgs = {
            toolName: this.toolName, input: this.getRedactedInput(), status: this.status, cancel: false
        };
        this.trigger(eventName, args);
    }

    private onHeaderClick(): void {
        this.setExpanded(!this.expanded, true);
    }

    private setExpanded(value: boolean, isInteracted: boolean): void {
        if (!!this.expanded === value) {
            return;
        }
        const args: ToolCallExpandEventArgs = { expanded: value, cancel: false, isInteracted: isInteracted };
        this.trigger('expandedChange', args, (eventArgs: ToolCallExpandEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed) {
                return;
            }
            this.setProperties({ expanded: value }, true);
            this.updateExpanded();
            this.updateRegions(this.getTemplatedRegions());
        });
    }

    private updateExpanded(): void {
        const expanded: boolean = !!this.expanded;
        this.headerEl.setAttribute('aria-expanded', String(expanded));
        this.headerEl.setAttribute('title', this.getLocaleString(expanded ? 'collapse' : 'expand'));
        toggleHidden(this.bodyEl, !expanded);
        // Retry and Cancel belong to the expanded card; a collapsed card shows only its header.
        toggleHidden(this.footerEl, !expanded);
        this.setState({ expanded: expanded });
    }
}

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
    icon.setAttribute('class', icon.getAttribute('class') + ' ' + className);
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
    for (let index: number = 0; index < parent.children.length; index++) {
        if (parent.children[index as number].classList.contains(className)) {
            return parent.children[index as number] as HTMLElement;
        }
    }
    return null;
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
    if (hide) {
        element.setAttribute('hidden', '');
    } else {
        element.removeAttribute('hidden');
    }
}
