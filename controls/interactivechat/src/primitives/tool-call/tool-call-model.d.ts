import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Complex, ChildProperty } from '@syncfusion/ej2-base';import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';import { Button } from '@syncfusion/ej2-buttons';import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';import { RedactionSettings, redactValue, redactSecretsInText } from '../common/redact';import { renderJson } from '../common/json-view';import { renderIcon, PrimitiveIconName } from '../common/icons';import { formatDuration } from '../common/format';import { setTokens } from '../common/dom';import { ToolCallStatus, ToolCallApprovalView, ToolCallProgressState, normalizeToolStatus, toolStatusAttribute } from './core';import { toolStatusIcon, approvalView, isTerminalToolStatus, canRetry, canCancel, durationOf, progressState } from './core';
import {ToolCallApprovalEventArgs,ToolCallActionEventArgs,ToolCallExpandEventArgs,ToolCallStatusEventArgs} from "./tool-call";
import {PrimitiveBaseModel} from "../common/base-model";

/**
 * Interface for a class ToolCallApproval
 */
export interface ToolCallApprovalModel {

    /**
     * The approval id from the backend, echoed as `approvalId` in the `approvalResponse` event.
     *
     * @default ''
     */
    id?: string;

    /**
     * The approval message, shown as text in the request view
     * (for example 'This tool will execute a query on the production database.').
     *
     * @default ''
     */
    message?: string;

    /**
     * The answer: `true` accepted, `false` rejected, `null` not answered yet.
     *
     * @default null
     */
    approved?: boolean;

    /**
     * The rejection reason, shown as 'Rejected: {reason}'.
     *
     * @default ''
     */
    reason?: string;

}

/**
 * Interface for a class ToolCallPrimitive
 */
export interface ToolCallPrimitiveModel extends PrimitiveBaseModel{

    /**
     * The tool name, shown in the header when `title` is empty.
     *
     * @default ''
     */
    toolName?: string;

    /**
     * A display title, shown in the header instead of `toolName` when set.
     *
     * @default ''
     */
    title?: string;

    /**
     * The status of the call. Set by the application; the control never changes it.
     *
     * @isenumeration true
     * @default 'Pending'
     * @asptype ToolCallStatus
     */
    status?: ToolCallStatus;

    /**
     * The tool input, shown as PARAMETERS after redaction. `null` shows `{}` (the input is still streaming).
     *
     * @default null
     */
    input?: object;

    /**
     * The tool output, shown as RESULT when the status is `Completed`. An object or array is shown as JSON; a string,
     * number or boolean as plain text. It is redacted first.
     *
     * @default null
     */
    output?: object | string | number | boolean;

    /**
     * The error message, shown as ERROR when the status is `Error`.
     *
     * @default ''
     */
    errorText?: string;

    /**
     * The human approval: `id`, `message`, `approved` and `reason`.
     *
     * @default {}
     */
    approval?: ToolCallApprovalModel;

    /**
     * The name of the server (for example the MCP server) that provides the tool, shown in the header when set.
     *
     * @default ''
     */
    serverName?: string;

    /**
     * Marks the tool as coming from an untrusted source: the header shows an "External" badge.
     *
     * @default false
     */
    untrusted?: boolean;

    /**
     * A one-line summary of the result, shown in the header when the status is `Completed`.
     *
     * @default ''
     */
    resultSummary?: string;

    /**
     * The progress from 0 to 100, shown as a progress bar while the status is `Running`. It is clamped to 0–100.
     *
     * @default null
     */
    progress?: number;

    /**
     * The progress text, shown under the progress bar while the status is `Running`. Alone it makes the bar
     * indeterminate.
     *
     * @default ''
     */
    progressText?: string;

    /**
     * The start time in epoch milliseconds. While `durationMs` is not set and the status is not terminal, the header
     * shows the live elapsed time.
     *
     * @default null
     */
    startedAt?: number;

    /**
     * The final duration in milliseconds, shown in the header.
     *
     * @default null
     */
    durationMs?: number;

    /**
     * Whether the body (PARAMETERS, approval, RESULT, ERROR) is expanded.
     *
     * @default false
     */
    expanded?: boolean;

    /**
     * Expands the body when the status changes to `AwaitingApproval`.
     *
     * @default true
     */
    expandOnApproval?: boolean;

    /**
     * Expands the body when the status changes to `Error`.
     *
     * @default true
     */
    expandOnError?: boolean;

    /**
     * Expands the body when the status changes to `Completed`.
     *
     * @default false
     */
    expandOnComplete?: boolean;

    /**
     * Shows a Retry button when the status is `Error` or `Cancelled`.
     *
     * @default false
     */
    allowRetry?: boolean;

    /**
     * Shows a Cancel button when the status is `Pending` or `Running`.
     *
     * @default false
     */
    allowCancel?: boolean;

    /**
     * Redaction applied to `input` and `output` before they reach the DOM, templates and event arguments.
     * When `null`, the default key matcher and mask are used.
     *
     * @default null
     */
    redactionSettings?: RedactionSettings;

    /**
     * Shows the PARAMETERS section.
     *
     * @default true
     */
    showInput?: boolean;

    /**
     * Shows the RESULT section.
     *
     * @default true
     */
    showOutput?: boolean;

    /**
     * Shows the inline approval panel.
     *
     * @default true
     */
    showApproval?: boolean;

    /**
     * Shows the duration in the header.
     *
     * @default true
     */
    showDuration?: boolean;

    /**
     * CSS classes of the tool icon. Empty shows the built-in wrench.
     *
     * @default ''
     */
    toolIconCss?: string;

    /**
     * CSS classes of the status icons by status (for example `{ Running: 'e-icons e-refresh' }`). A status that is not
     * listed shows its built-in icon.
     *
     * @default null
     */
    statusIconCss?: { [status: string]: string };

    /**
     * CSS classes of the Retry icon. Empty shows the built-in icon.
     *
     * @default ''
     */
    retryIconCss?: string;

    /**
     * CSS classes of the Cancel icon. Empty shows the built-in icon.
     *
     * @default ''
     */
    cancelIconCss?: string;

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
    headerTemplate?: string | Function;

    /**
     * Template of the PARAMETERS content. Receives `{ data, state, actions }` with the redacted input.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    inputTemplate?: string | Function;

    /**
     * Template of the RESULT content. Receives `{ data, state, actions }` with the redacted output.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    outputTemplate?: string | Function;

    /**
     * Template of the ERROR content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    errorTemplate?: string | Function;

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
    approvalTemplate?: string | Function;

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
    footerTemplate?: string | Function;

    /**
     * Triggers when the control is rendered.
     *
     * @event created
     */
    created?: EmitType<Object>;

    /**
     * Triggers when Accept or Reject is clicked. The control does not change `status` or `approval`.
     *
     * @event approvalResponse
     */
    approvalResponse?: EmitType<ToolCallApprovalEventArgs>;

    /**
     * Triggers when Retry is clicked. The control does not change `status`.
     *
     * @event retry
     */
    retry?: EmitType<ToolCallActionEventArgs>;

    /**
     * Triggers when Cancel is clicked. The control does not change `status`.
     *
     * @event cancel
     */
    cancel?: EmitType<ToolCallActionEventArgs>;

    /**
     * Triggers before the body expands or collapses. Set `cancel` to keep the current state.
     *
     * @event expandedChange
     */
    expandedChange?: EmitType<ToolCallExpandEventArgs>;

    /**
     * Triggers after `status` changes.
     *
     * @event statusChange
     */
    statusChange?: EmitType<ToolCallStatusEventArgs>;

}