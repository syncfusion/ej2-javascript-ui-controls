import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Collection, ChildProperty } from '@syncfusion/ej2-base';import { Internationalization, getUniqueID, EventHandler } from '@syncfusion/ej2-base';import { Button, ChipList, ChipModel, ClickEventArgs } from '@syncfusion/ej2-buttons';import { Splitter } from '@syncfusion/ej2-layouts';import { Tab, TabItemModel } from '@syncfusion/ej2-navigations';import { Message, Skeleton } from '@syncfusion/ej2-notifications';import { Tooltip, TooltipEventArgs } from '@syncfusion/ej2-popups';import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';import { ExecutionStatus, ApprovalState } from '../common/status';import { RedactionSettings } from '../common/redact';import { formatDuration } from '../common/format';import { renderIcon, PrimitiveIconName } from '../common/icons';import { el, setTokens } from '../common/dom';import { openFloating, FloatingHandle } from '../common/floating';import { renderJson } from '../common/json-view';import { AgentTraceSpanKind, AgentTraceSpanLike, AgentTraceNode, AgentTraceTree, TraceTotals, TraceBounds, TraceFilter } from './core';import { BarGeometry, RulerTick, AGENT_TRACE_KINDS } from './core';import { buildTree, traceStatus, traceTotals, traceBounds, redactSpan, normalizeKind, spanStatus, isOpenSpan, isFailed } from './core';import { nextErrorId, filterTree, barGeometry, rulerTicks } from './core';import { renderTraceIcon, AgentTraceLocalIconName } from './icons';
import {AgentTraceSelectEventArgs,AgentTraceExpandEventArgs,AgentTraceFilterEventArgs,AgentTraceStatusEventArgs} from "./agent-trace";
import {PrimitiveBaseModel} from "../common/base-model";

/**
 * Interface for a class AgentTraceSpan
 */
export interface AgentTraceSpanModel {

    /**
     * Specifies the identifier of the span. It is required and unique in the trace.
     *
     * @type {string}
     * @default ''
     */
    id?: string;

    /**
     * Specifies the id of the parent span. An empty value makes the span a top-level row.
     *
     * @type {string}
     * @default ''
     */
    parentId?: string;

    /**
     * Specifies the name shown in the row. It is written as text.
     *
     * @type {string}
     * @default ''
     */
    name?: string;

    /**
     * Specifies the kind of the span.
     * The accepted values are `Model`, `Tool`, `Retrieval`, `Handoff`, `Approval`, `Agent` and `Custom`.
     * An unknown value renders as `Custom`.
     *
     * @type {AgentTraceSpanKind}
     * @default 'Custom'
     * @isenumeration true
     * @asptype AgentTraceSpanKind
     */
    kind?: AgentTraceSpanKind;

    /**
     * Specifies the status of the span.
     *
     * @type {ExecutionStatus}
     * @default 'Completed'
     * @isenumeration true
     * @asptype ExecutionStatus
     */
    status?: ExecutionStatus;

    /**
     * Specifies the start time in epoch milliseconds.
     *
     * @type {number}
     * @default null
     */
    startTime?: number;

    /**
     * Specifies the end time in epoch milliseconds. A `null` value marks an open span.
     *
     * @type {number}
     * @default null
     */
    endTime?: number;

    /**
     * Specifies the input of the span, shown in the detail panel after redaction.
     *
     * @type {object | string}
     * @default null
     */
    input?: object | string;

    /**
     * Specifies the output of the span, shown in the detail panel after redaction.
     *
     * @type {object | string}
     * @default null
     */
    output?: object | string;

    /**
     * Specifies the error text of a failed span.
     *
     * @type {string}
     * @default ''
     */
    errorText?: string;

    /**
     * Specifies the model name of a `Model` span.
     *
     * @type {string}
     * @default ''
     */
    model?: string;

    /**
     * Specifies the provider of a `Model` span.
     *
     * @type {string}
     * @default ''
     */
    provider?: string;

    /**
     * Specifies the number of input tokens.
     *
     * @type {number}
     * @default null
     */
    inputTokens?: number;

    /**
     * Specifies the number of output tokens.
     *
     * @type {number}
     * @default null
     */
    outputTokens?: number;

    /**
     * Specifies the cost of the span in the control's `currency`.
     *
     * @type {number}
     * @default null
     */
    cost?: number;

    /**
     * Specifies the agent name of an `Agent` span, or the source agent of a `Handoff`.
     *
     * @type {string}
     * @default ''
     */
    agentName?: string;

    /**
     * Specifies the target agent of a `Handoff` span.
     *
     * @type {string}
     * @default ''
     */
    targetAgentName?: string;

    /**
     * Specifies the approval state of an `Approval` span.
     *
     * @type {ApprovalState}
     * @default null
     * @isenumeration true
     * @asptype ApprovalState
     */
    approval?: ApprovalState;

    /**
     * Specifies who approved an `Approval` span.
     *
     * @type {string}
     * @default ''
     */
    approvedBy?: string;

    /**
     * Specifies free key and value pairs shown under ATTRIBUTES in the detail panel.
     *
     * @type {object}
     * @default null
     */
    attributes?: object;

}

/**
 * Interface for a class AgentTracePrimitive
 */
export interface AgentTracePrimitiveModel extends PrimitiveBaseModel{

    /**
     * Specifies the trace id, echoed in every event.
     *
     * @type {string}
     * @default ''
     */
    traceId?: string;

    /**
     * Specifies the header title. An empty value shows the name of the first top-level span.
     *
     * @type {string}
     * @default ''
     */
    title?: string;

    /**
     * Specifies the spans of the trace as a flat list linked by `parentId`.
     *
     * @type {AgentTraceSpanModel[]}
     * @default []
     */
    spans?: AgentTraceSpanModel[];

    /**
     * Specifies whether the trace is still being written.
     *
     * @type {boolean}
     * @default false
     */
    live?: boolean;

    /**
     * Specifies whether the trace is loading. It shows a skeleton before data and a progress strip after.
     *
     * @type {boolean}
     * @default false
     */
    loading?: boolean;

    /**
     * Specifies the ISO 4217 currency code used to format cost.
     *
     * @type {string}
     * @default 'USD'
     */
    currency?: string;

    /**
     * Specifies the id of the selected span. An empty value selects nothing.
     *
     * @type {string}
     * @default ''
     */
    selectedSpanId?: string;

    /**
     * Specifies the ids of the expanded spans. A `null` value expands every span.
     *
     * @type {string[]}
     * @default null
     */
    expandedSpanIds?: string[];

    /**
     * Specifies the selected kind chips. A `null` or empty value selects none.
     *
     * @type {AgentTraceSpanKind[]}
     * @default null
     */
    kindFilter?: AgentTraceSpanKind[];

    /**
     * Specifies the selected status chips. A `null` value selects none.
     *
     * @type {ExecutionStatus[]}
     * @default null
     */
    statusFilter?: ExecutionStatus[];

    /**
     * Specifies whether a new span is scrolled into view while the trace is live.
     *
     * @type {boolean}
     * @default true
     */
    followLive?: boolean;

    /**
     * Specifies the number of visible rows above which rows are virtualized.
     *
     * @type {number}
     * @default 200
     */
    virtualizationThreshold?: number;

    /**
     * Specifies how input, output, attributes and error text are redacted before they are shown or raised in events.
     *
     * @type {RedactionSettings}
     * @default null
     */
    redactionSettings?: RedactionSettings;

    /**
     * Specifies whether the header and the totals strip are shown.
     *
     * @type {boolean}
     * @default true
     */
    showHeader?: boolean;

    /**
     * Specifies whether the filter toolbar is shown.
     *
     * @type {boolean}
     * @default true
     */
    showToolbar?: boolean;

    /**
     * Specifies whether the toolbar and body are shown. The header chevron changes it.
     *
     * @type {boolean}
     * @default true
     */
    expanded?: boolean;

    /**
     * Specifies whether the waterfall column is shown.
     *
     * @type {boolean}
     * @default true
     */
    showTimeline?: boolean;

    /**
     * Specifies whether the detail panel opens for a selected span.
     *
     * @type {boolean}
     * @default true
     */
    showDetail?: boolean;

    /**
     * Specifies whether token counts are shown.
     *
     * @type {boolean}
     * @default true
     */
    showTokens?: boolean;

    /**
     * Specifies whether cost is shown.
     *
     * @type {boolean}
     * @default true
     */
    showCost?: boolean;

    /**
     * Specifies icon CSS classes by kind, for example `{ Tool: 'my-tool-icon' }`. A missing kind uses the built-in SVG.
     *
     * @type {Object}
     * @default null
     */
    kindIconCss?: { [kind: string]: string };

    /**
     * Specifies icon CSS classes by status. A missing status uses the built-in SVG.
     *
     * @type {Object}
     * @default null
     */
    statusIconCss?: { [status: string]: string };

    /**
     * Specifies the CSS classes of the expand chevron. An empty value shows the built-in SVG.
     *
     * @type {string}
     * @default ''
     */
    expandIconCss?: string;

    /**
     * Specifies a template that replaces the header.
     *
     * @type {string | Function}
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    headerTemplate?: string | Function;

    /**
     * Specifies a template that replaces the name cell of each row.
     *
     * @type {string | Function}
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    spanTemplate?: string | Function;

    /**
     * Specifies a template that replaces the detail panel body.
     *
     * @type {string | Function}
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    detailTemplate?: string | Function;

    /**
     * Specifies a template that replaces the empty state.
     *
     * @type {string | Function}
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    emptyTemplate?: string | Function;

    /**
     * Triggers when the control is rendered.
     *
     * @event created
     */
    created?: EmitType<Object>;

    /**
     * Triggers before a span is selected. Set `cancel` to keep the current selection.
     *
     * @event spanSelect
     */
    spanSelect?: EmitType<AgentTraceSelectEventArgs>;

    /**
     * Triggers before a span expands or collapses. Set `cancel` to keep the current state.
     *
     * @event spanExpand
     */
    spanExpand?: EmitType<AgentTraceExpandEventArgs>;

    /**
     * Triggers before the filter changes. Set `cancel` to keep the current filter.
     *
     * @event filterChange
     */
    filterChange?: EmitType<AgentTraceFilterEventArgs>;

    /**
     * Triggers after the trace status changes.
     *
     * @event traceStatusChange
     */
    traceStatusChange?: EmitType<AgentTraceStatusEventArgs>;

}