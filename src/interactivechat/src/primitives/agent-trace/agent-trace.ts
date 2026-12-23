// eslint-disable-next-line @typescript-eslint/triple-slash-reference
///<reference path='../common/base-model.d.ts'/>
import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Collection, ChildProperty } from '@syncfusion/ej2-base';
import { Internationalization, getUniqueID, EventHandler } from '@syncfusion/ej2-base';
import { Button, ChipList, ChipModel, ClickEventArgs } from '@syncfusion/ej2-buttons';
import { Splitter } from '@syncfusion/ej2-layouts';
import { Tab, TabItemModel } from '@syncfusion/ej2-navigations';
import { Message, Skeleton } from '@syncfusion/ej2-notifications';
import { Tooltip, TooltipEventArgs } from '@syncfusion/ej2-popups';
import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';
import { ExecutionStatus, ApprovalState } from '../common/status';
import { RedactionSettings } from '../common/redact';
import { formatDuration } from '../common/format';
import { renderIcon, PrimitiveIconName } from '../common/icons';
import { el, setTokens } from '../common/dom';
import { openFloating, FloatingHandle } from '../common/floating';
import { renderJson } from '../common/json-view';
import { AgentTraceSpanKind, AgentTraceSpanLike, AgentTraceNode, AgentTraceTree, TraceTotals, TraceBounds, TraceFilter } from './core';
import { BarGeometry, RulerTick, AGENT_TRACE_KINDS } from './core';
import { buildTree, traceStatus, traceTotals, traceBounds, redactSpan, normalizeKind, spanStatus, isOpenSpan, isFailed } from './core';
import { nextErrorId, filterTree, barGeometry, rulerTicks } from './core';
import { renderTraceIcon, AgentTraceLocalIconName } from './icons';
import { AgentTracePrimitiveModel, AgentTraceSpanModel } from './agent-trace-model';

/**
 * Arguments of the `spanSelect` event.
 */
export interface AgentTraceSelectEventArgs {
    /**
     * The trace id echoed from the control.
     */
    traceId: string;
    /**
     * The redacted span that will be selected.
     */
    span: AgentTraceSpanModel;
    /**
     * The id of the span that was selected before.
     */
    previousSpanId: string;
    /**
     * `true` when the user acted, `false` for a method call.
     */
    isInteracted: boolean;
    /**
     * Set to `true` to keep the current selection.
     */
    cancel: boolean;
}

/**
 * Arguments of the `spanExpand` event.
 */
export interface AgentTraceExpandEventArgs {
    /**
     * The trace id echoed from the control.
     */
    traceId: string;
    /**
     * The id of the span that expands or collapses.
     */
    spanId: string;
    /**
     * The new expanded state.
     */
    expanded: boolean;
    /**
     * The ids of the expanded spans after the change.
     */
    expandedSpanIds: string[];
    /**
     * `true` when the user acted, `false` for a method call.
     */
    isInteracted: boolean;
    /**
     * Set to `true` to keep the current state.
     */
    cancel: boolean;
}

/**
 * Arguments of the `filterChange` event.
 */
export interface AgentTraceFilterEventArgs {
    /**
     * The trace id echoed from the control.
     */
    traceId: string;
    /**
     * The kind chips that will be selected.
     */
    kindFilter: AgentTraceSpanKind[];
    /**
     * The status chips that will be selected.
     */
    statusFilter: ExecutionStatus[];
    /**
     * Set to `true` to keep the current filter.
     */
    cancel: boolean;
}

/**
 * Arguments of the `traceStatusChange` event.
 */
export interface AgentTraceStatusEventArgs {
    /**
     * The trace id echoed from the control.
     */
    traceId: string;
    /**
     * The trace status before the change.
     */
    previousStatus: ExecutionStatus;
    /**
     * The new trace status.
     */
    status: ExecutionStatus;
}

/**
 * One span of a trace.
 */
export class AgentTraceSpan extends ChildProperty<AgentTraceSpan> {
    /**
     * Specifies the identifier of the span. It is required and unique in the trace.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Specifies the id of the parent span. An empty value makes the span a top-level row.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public parentId: string;

    /**
     * Specifies the name shown in the row. It is written as text.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public name: string;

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
    @Property('Custom')
    public kind: AgentTraceSpanKind;

    /**
     * Specifies the status of the span.
     *
     * @type {ExecutionStatus}
     * @default 'Completed'
     * @isenumeration true
     * @asptype ExecutionStatus
     */
    @Property('Completed')
    public status: ExecutionStatus;

    /**
     * Specifies the start time in epoch milliseconds.
     *
     * @type {number}
     * @default null
     */
    @Property(null)
    public startTime: number;

    /**
     * Specifies the end time in epoch milliseconds. A `null` value marks an open span.
     *
     * @type {number}
     * @default null
     */
    @Property(null)
    public endTime: number;

    /**
     * Specifies the input of the span, shown in the detail panel after redaction.
     *
     * @type {object | string}
     * @default null
     */
    @Property(null)
    public input: object | string;

    /**
     * Specifies the output of the span, shown in the detail panel after redaction.
     *
     * @type {object | string}
     * @default null
     */
    @Property(null)
    public output: object | string;

    /**
     * Specifies the error text of a failed span.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public errorText: string;

    /**
     * Specifies the model name of a `Model` span.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public model: string;

    /**
     * Specifies the provider of a `Model` span.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public provider: string;

    /**
     * Specifies the number of input tokens.
     *
     * @type {number}
     * @default null
     */
    @Property(null)
    public inputTokens: number;

    /**
     * Specifies the number of output tokens.
     *
     * @type {number}
     * @default null
     */
    @Property(null)
    public outputTokens: number;

    /**
     * Specifies the cost of the span in the control's `currency`.
     *
     * @type {number}
     * @default null
     */
    @Property(null)
    public cost: number;

    /**
     * Specifies the agent name of an `Agent` span, or the source agent of a `Handoff`.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public agentName: string;

    /**
     * Specifies the target agent of a `Handoff` span.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public targetAgentName: string;

    /**
     * Specifies the approval state of an `Approval` span.
     *
     * @type {ApprovalState}
     * @default null
     * @isenumeration true
     * @asptype ApprovalState
     */
    @Property(null)
    public approval: ApprovalState;

    /**
     * Specifies who approved an `Approval` span.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public approvedBy: string;

    /**
     * Specifies free key and value pairs shown under ATTRIBUTES in the detail panel.
     *
     * @type {object}
     * @default null
     */
    @Property(null)
    public attributes: object;
}

const SPAN_FIELDS: string[] = ['id', 'parentId', 'name', 'kind', 'status', 'startTime', 'endTime', 'input', 'output', 'errorText',
    'model', 'provider', 'inputTokens', 'outputTokens', 'cost', 'agentName', 'targetAgentName', 'approval', 'approvedBy', 'attributes'];

const LOCAL_ICONS: { [kind: string]: AgentTraceLocalIconName } = {
    Model: 'model', Retrieval: 'retrieval', Handoff: 'handoff', Agent: 'agent'
};

const SHARED_ICONS: { [kind: string]: PrimitiveIconName } = { Tool: 'tool', Approval: 'shield', Custom: 'code' };

const FOLLOW_PAUSE: number = 5000;
const HEADROOM: number = 1.2;
const DEFAULT_ROW_HEIGHT: number = 36;
const DEFAULT_ROW_HEIGHT_NARROW: number = 60;
const DEFAULT_VIEWPORT: number = 400;
const OVERSCAN: number = 10;
const TYPE_AHEAD_RESET: number = 700;
const ANNOUNCE_MS: number = 5000;
const SKELETON_ROWS: number = 6;
const DEFAULT_MOTION: number = 200;
const TICK_MS: number = 1000;
const DEFAULT_NARROW: number = 480;
const DEFAULT_MEDIUM: number = 768;

interface SizeObserver {
    observe(target: Element): void;
    disconnect(): void;
}

interface ChipDef {
    key: string;
    label: string;
    count: number;
    kind?: AgentTraceSpanKind;
    status?: string;
}

/**
 * The AgentTrace primitive shows one agent trace: a chronological tree of spans (model calls, tool calls,
 * retrievals, handoffs and approvals) with a header and a totals strip.
 * ```html
 * <div id="trace"></div>
 * ```
 * ```typescript
 * let trace: AgentTracePrimitive = new AgentTracePrimitive({ traceId: 't1', spans: [] });
 * trace.appendTo('#trace');
 * ```
 */
@NotifyPropertyChanges
export class AgentTracePrimitive extends PrimitiveBase implements INotifyPropertyChanged {
    /**
     * Specifies the trace id, echoed in every event.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public traceId: string;

    /**
     * Specifies the header title. An empty value shows the name of the first top-level span.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public title: string;

    /**
     * Specifies the spans of the trace as a flat list linked by `parentId`.
     *
     * @type {AgentTraceSpanModel[]}
     * @default []
     */
    @Collection<AgentTraceSpanModel>([], AgentTraceSpan)
    public spans: AgentTraceSpanModel[];

    /**
     * Specifies whether the trace is still being written.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public live: boolean;

    /**
     * Specifies whether the trace is loading. It shows a skeleton before data and a progress strip after.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public loading: boolean;

    /**
     * Specifies the ISO 4217 currency code used to format cost.
     *
     * @type {string}
     * @default 'USD'
     */
    @Property('USD')
    public currency: string;

    /**
     * Specifies the id of the selected span. An empty value selects nothing.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public selectedSpanId: string;

    /**
     * Specifies the ids of the expanded spans. A `null` value expands every span.
     *
     * @type {string[]}
     * @default null
     */
    @Property(null)
    public expandedSpanIds: string[];

    /**
     * Specifies the selected kind chips. A `null` or empty value selects none.
     *
     * @type {AgentTraceSpanKind[]}
     * @default null
     */
    @Property(null)
    public kindFilter: AgentTraceSpanKind[];

    /**
     * Specifies the selected status chips. A `null` value selects none.
     *
     * @type {ExecutionStatus[]}
     * @default null
     */
    @Property(null)
    public statusFilter: ExecutionStatus[];

    /**
     * Specifies whether a new span is scrolled into view while the trace is live.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public followLive: boolean;

    /**
     * Specifies the number of visible rows above which rows are virtualized.
     *
     * @type {number}
     * @default 200
     */
    @Property(200)
    public virtualizationThreshold: number;

    /**
     * Specifies how input, output, attributes and error text are redacted before they are shown or raised in events.
     *
     * @type {RedactionSettings}
     * @default null
     */
    @Property(null)
    public redactionSettings: RedactionSettings;

    /**
     * Specifies whether the header and the totals strip are shown.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public showHeader: boolean;

    /**
     * Specifies whether the filter toolbar is shown.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public showToolbar: boolean;

    /**
     * Specifies whether the toolbar and body are shown. The header chevron changes it.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public expanded: boolean;

    /**
     * Specifies whether the waterfall column is shown.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public showTimeline: boolean;

    /**
     * Specifies whether the detail panel opens for a selected span.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public showDetail: boolean;

    /**
     * Specifies whether token counts are shown.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public showTokens: boolean;

    /**
     * Specifies whether cost is shown.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public showCost: boolean;

    /**
     * Specifies icon CSS classes by kind, for example `{ Tool: 'my-tool-icon' }`. A missing kind uses the built-in SVG.
     *
     * @type {Object}
     * @default null
     */
    @Property(null)
    public kindIconCss: { [kind: string]: string };

    /**
     * Specifies icon CSS classes by status. A missing status uses the built-in SVG.
     *
     * @type {Object}
     * @default null
     */
    @Property(null)
    public statusIconCss: { [status: string]: string };

    /**
     * Specifies the CSS classes of the expand chevron. An empty value shows the built-in SVG.
     *
     * @type {string}
     * @default ''
     */
    @Property('')
    public expandIconCss: string;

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
    @Property(null)
    public headerTemplate: string | Function;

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
    @Property(null)
    public spanTemplate: string | Function;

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
    @Property(null)
    public detailTemplate: string | Function;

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
    @Property(null)
    public emptyTemplate: string | Function;

    /**
     * Triggers when the control is rendered.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Object>;

    /**
     * Triggers before a span is selected. Set `cancel` to keep the current selection.
     *
     * @event spanSelect
     */
    @Event()
    public spanSelect: EmitType<AgentTraceSelectEventArgs>;

    /**
     * Triggers before a span expands or collapses. Set `cancel` to keep the current state.
     *
     * @event spanExpand
     */
    @Event()
    public spanExpand: EmitType<AgentTraceExpandEventArgs>;

    /**
     * Triggers before the filter changes. Set `cancel` to keep the current filter.
     *
     * @event filterChange
     */
    @Event()
    public filterChange: EmitType<AgentTraceFilterEventArgs>;

    /**
     * Triggers after the trace status changes.
     *
     * @event traceStatusChange
     */
    @Event()
    public traceStatusChange: EmitType<AgentTraceStatusEventArgs>;

    private plain: AgentTraceSpanLike[];
    private redacted: AgentTraceSpanLike[];
    private tree: AgentTraceTree;
    private parents: { [id: string]: string };
    private visible: AgentTraceNode[];
    private visibleIndex: { [id: string]: number };
    private matchSet: { [id: string]: boolean };
    private contextSet: { [id: string]: boolean };
    private filterResult: TraceFilter;
    private presentKinds: AgentTraceSpanKind[];
    private filterSig: string;
    private totals: TraceTotals;
    private bounds: TraceBounds;
    private lastStatus: ExecutionStatus;
    private idPrefix: string;
    private size: string;
    private configSig: string;
    private summarySig: string;
    private headerEl: HTMLElement;
    private titleEl: HTMLElement;
    private badgeEl: HTMLElement;
    private toggleEl: HTMLElement;
    private summaryEl: HTMLElement;
    private contentEl: HTMLElement;
    private toolbarEl: HTMLElement;
    private bodyEl: HTMLElement;
    private mainEl: HTMLElement;
    private gridAreaEl: HTMLElement;
    private gridEl: HTMLElement;
    private headRowEl: HTMLElement;
    private rowsEl: HTMLElement;
    private guidesEl: HTMLElement;
    private nowEl: HTMLElement;
    private emptyEl: HTMLElement;
    private progressEl: HTMLElement;
    private topSpacer: HTMLElement;
    private bottomSpacer: HTMLElement;
    private durationValueEl: HTMLElement;
    private chipsEl: HTMLElement;
    private toggleBtn: Button;
    private nextErrorBtn: Button;
    private chips: ChipList;
    private chipSig: string;
    private chipDefs: ChipDef[];
    private splitter: Splitter;
    private splitterEl: HTMLElement;
    private detailPaneEl: HTMLElement;
    private detailEl: HTMLElement;
    private detailKey: string;
    private detailTabIndex: number;
    private detailSpanId: string;
    private placement: string;
    private tabs: Tab;
    private message: Message;
    private closeBtn: Button;
    private timingEl: HTMLElement;
    private floatHandle: FloatingHandle;
    private closingFloat: boolean;
    private rowEls: { [id: string]: HTMLElement };
    private rowSigs: { [id: string]: string };
    private wrapEls: { [id: string]: HTMLElement };
    private focusId: string;
    private timerId: number;
    private windowStart: number;
    private windowEnd: number;
    private windowFirst: number;
    private windowLast: number;
    private scrollOffset: number;
    private nowMs: number;
    private resizeObserver: SizeObserver;
    private lastUserScroll: number;
    private typeBuffer: string;
    private typeTimer: number;
    private ej2Controls: { destroy(): void; isDestroyed?: boolean }[];
    private tooltip: Tooltip;
    private statusById: { [id: string]: ExecutionStatus };
    private pendingChanges: { name: string; status: ExecutionStatus }[];
    private announceTimer: number;
    private reduceQuery: { matches: boolean; addEventListener?: Function; removeEventListener?: Function;
        addListener?: Function; removeListener?: Function };
    private onMotionChange: () => void;
    private coarse: boolean;
    private coarseQuery: { matches: boolean; addEventListener?: Function; removeEventListener?: Function;
        addListener?: Function; removeListener?: Function };
    private onCoarseChange: () => void;
    private skeletonEl: HTMLElement;
    private skeletons: Skeleton[];
    private rendered: boolean;
    private templateVersion: number;
    private headerSig: string;
    private detailBodyEl: HTMLElement;
    private prevRowStatus: { [id: string]: ExecutionStatus };
    private knownIds: { [id: string]: boolean };
    private newIds: { [id: string]: boolean };
    private headerMainEl: HTMLElement;
    private textHosts: { [id: string]: HTMLElement };
    private effects: (() => void)[];

    /**
     * Initializes a new instance of the AgentTrace primitive.
     *
     * @param {AgentTracePrimitiveModel} options - The control model.
     * @param {string | HTMLElement} element - The element or its selector.
     */
    public constructor(options?: AgentTracePrimitiveModel, element?: string | HTMLElement) {
        super(options, element);
    }

    /**
     * Adds spans, or replaces the spans that have the same id, and keeps every other span.
     * Only the rows of the changed spans are patched. With `followLive`, a new span is scrolled into view.
     *
     * @param {AgentTraceSpanModel[]} spans - The spans to add or update.
     * @returns {void}
     */
    public upsertSpans(spans: AgentTraceSpanModel[]): void {
        const merged: AgentTraceSpanModel[] = this.currentSpans().map((span: AgentTraceSpanLike): AgentTraceSpanModel => {
            return span as AgentTraceSpanModel;
        });
        const added: string[] = [];
        for (const incoming of spans || []) {
            const at: number = merged.map((span: AgentTraceSpanModel): string => span.id).indexOf(incoming.id);
            if (at === -1) {
                merged.push(incoming);
                added.push(incoming.id);
            } else {
                merged[at as number] = incoming;
            }
        }
        this.spans = merged;
        this.dataBind();
        if (added.length && this.followLive && !this.selectedSpanId && Date.now() - this.lastUserScroll > FOLLOW_PAUSE) {
            this.scrollToSpan(added[added.length - 1]);
        }
    }

    /**
     * Selects a span, or clears the selection when the id is empty. `spanSelect` is raised first.
     *
     * @param {string} id - The span id.
     * @returns {void}
     */
    public selectSpan(id: string): void {
        this.requestSelect(id, false);
    }

    /**
     * Expands every span. `spanExpand` is raised first.
     *
     * @returns {void}
     */
    public expandAll(): void {
        this.raiseExpand('', true, null, false);
    }

    /**
     * Collapses every span that has children. `spanExpand` is raised first.
     *
     * @returns {void}
     */
    public collapseAll(): void {
        this.raiseExpand('', false, [], false);
    }

    /**
     * Expands the trace and the needed ancestors, then selects the next failed span after the selected one,
     * wrapping to the first, and scrolls it into view.
     *
     * @returns {void}
     */
    public nextError(): void {
        this.goToError(1, false);
    }

    /**
     * Scrolls a span row into view.
     *
     * @param {string} id - The span id.
     * @returns {void}
     */
    public scrollToSpan(id: string): void {
        const index: number = this.visibleIndex ? this.visibleIndex[id as string] : undefined;
        if (index === undefined) {
            return;
        }
        this.ensureRendered(index);
        const row: HTMLElement = this.rowEls[id as string];
        if (row && row.scrollIntoView) {
            row.scrollIntoView({ block: 'nearest', behavior: this.motionMs() > 0 ? 'smooth' : 'auto' });
        }
    }

    protected getComponentName(): string {
        return 'agenttrace';
    }

    protected getPersistData(): string {
        return this.addOnPersist(['expandedSpanIds']);
    }

    protected defaultLocale(): { [key: string]: string } {
        return {
            kindModel: 'Model', kindTool: 'Tool', kindRetrieval: 'Retrieval', kindHandoff: 'Handoff',
            kindApproval: 'Approval', kindAgent: 'Agent', kindCustom: 'Custom',
            waitingForApproval: 'Waiting for approval',
            spanColumn: 'Span', timelineColumn: 'Timeline',
            noSpans: 'No spans yet',
            errors: 'errors', tokens: 'tokens', cost: 'cost', duration: 'duration', spansCount: 'spans',
            nextError: 'Next error: {0} errors', traceLabel: 'Agent trace',
            approvedBy: 'Approved by {0}', rejected: 'Rejected', handoffTo: '→ {0}',
            collapseTrace: 'Collapse trace', expandTrace: 'Expand trace',
            collapseSpan: 'Collapse {0}', expandSpan: 'Expand {0}',
            filterBy: 'Filter by kind and status', filterFailed: 'Failed', filterOpen: 'Open',
            showingSpans: 'Showing {0} of {1} spans',
            spanDetails: 'Span details: {0}', close: 'Close', overview: 'Overview', input: 'Input', output: 'Output',
            attributes: 'Attributes', error: 'Error', startsAt: 'Starts at +{0} · {1}', start: 'Start',
            inThisRun: 'In this run', relationParent: 'Parent', relationAfter: 'After',
            model: 'Model', provider: 'Provider', inputTokens: 'Input tokens', outputTokens: 'Output tokens',
            totalTokens: 'Total tokens', agent: 'Agent', approval: 'Decision',
            containsErrors: 'contains errors', approvalPending: 'Pending', approvalApproved: 'Approved', approvalRejected: 'Rejected', approvalEdited: 'Edited',
            showMore: 'Show more', loading: 'Loading',
            spanFailed: '{0} failed', spanWaitingApproval: '{0} is waiting for approval', spanWaiting: '{0} is waiting',
            spanStatus: '{0} {1}', spansUpdated: '{0} spans updated', traceCompleted: 'Trace completed', traceStatusText: 'Trace {0}'
        };
    }

    /**
     * Builds the card once. Later property changes patch the header, the toolbar, the rows and the detail.
     *
     * @returns {void}
     * @private
     */
    protected render(): void {
        this.idPrefix = this.element.id || getUniqueID('e-agenttrace');
        this.rowEls = {};
        this.wrapEls = {};
        this.rowSigs = {};
        this.visibleIndex = {};
        this.matchSet = {};
        this.contextSet = {};
        this.visible = [];
        this.size = 'wide';
        this.coarse = false;
        this.placement = 'none';
        this.chipSig = '';
        this.detailKey = '';
        this.focusId = '';
        this.lastUserScroll = 0;
        this.typeBuffer = '';
        this.ej2Controls = [];
        this.effects = [];
        this.skeletons = [];
        this.textHosts = {};
        this.prevRowStatus = {};
        this.templateVersion = 0;
        this.rendered = false;
        this.knownIds = null;
        this.newIds = {};
        this.pendingChanges = [];
        this.announceTimer = 0;
        this.headerSig = '';
        this.headerEl = this.createElement('div', { className: 'e-agenttrace-header' });
        this.summaryEl = this.createElement('ul', { className: 'e-agenttrace-summary' });
        this.contentEl = this.createElement('div', { className: 'e-agenttrace-content-wrap', id: this.idPrefix + '_content' });
        this.toolbarEl = this.createElement('div', { className: 'e-agenttrace-toolbar' });
        this.bodyEl = this.createElement('div', { className: 'e-agenttrace-body' });
        this.mainEl = this.createElement('div', { className: 'e-agenttrace-main' });
        this.gridAreaEl = this.createElement('div', { className: 'e-agenttrace-grid-area' });
        this.gridEl = this.createElement('div', { className: 'e-agenttrace-grid', attrs: { role: 'treegrid' } });
        this.headRowEl = this.createElement('div', { className: 'e-agenttrace-grid-head e-agenttrace-colheader', attrs: { role: 'row' } });
        this.rowsEl = this.createElement('div', { className: 'e-agenttrace-rows', attrs: { role: 'rowgroup' } });
        this.guidesEl = this.createElement('div', { className: 'e-agenttrace-guides', attrs: { 'aria-hidden': 'true' } });
        this.topSpacer = this.createElement('div', { className: 'e-agenttrace-spacer', attrs: { 'aria-hidden': 'true' } });
        this.bottomSpacer = this.createElement('div', { className: 'e-agenttrace-spacer', attrs: { 'aria-hidden': 'true' } });
        this.gridEl.appendChild(this.headRowEl);
        this.gridEl.appendChild(this.rowsEl);
        this.gridAreaEl.appendChild(this.gridEl);
        this.mainEl.appendChild(this.gridAreaEl);
        const inner: HTMLElement = this.createElement('div', { className: 'e-agenttrace-content' });
        inner.appendChild(this.toolbarEl);
        inner.appendChild(this.bodyEl);
        this.contentEl.appendChild(inner);
        this.element.appendChild(this.headerEl);
        this.element.appendChild(this.summaryEl);
        this.element.appendChild(this.contentEl);
        EventHandler.add(this.gridEl, 'click', this.onGridClick, this);
        EventHandler.add(this.gridEl, 'keydown', this.onGridKeyDown, this);
        EventHandler.add(this.gridEl, 'scroll', this.onGridScroll, this);
        EventHandler.add(this.gridEl, 'wheel', this.onUserScroll, this);
        EventHandler.add(this.gridEl, 'touchmove', this.onUserScroll, this);
        this.lastStatus = null;
        this.observeMotion();
        this.observeSize();
        this.createTooltip();
        this.update();
        this.rendered = true;
    }

    /**
     * Applies a property change by rebuilding the tree, then patching the header, the totals, the toolbar,
     * the rows that changed and the detail.
     *
     * @param {AgentTracePrimitiveModel} newProp - The new values.
     * @param {AgentTracePrimitiveModel} oldProp - The old values.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: AgentTracePrimitiveModel, oldProp: AgentTracePrimitiveModel): void {
        super.onPropertyChanged(newProp, oldProp);
        const changed: (name: string) => boolean = (name: string): boolean => Object.prototype.hasOwnProperty.call(newProp, name);
        if (Object.keys(newProp).every((name: string): boolean => name === 'cssClass')) {
            return;
        }
        if (changed('headerTemplate') || changed('spanTemplate') || changed('detailTemplate') || changed('emptyTemplate')) {
            this.templateVersion++;
        }
        if (changed('enableRtl') || changed('locale')) {
            // Child EJ2 controls take enableRtl and locale at creation, so they are created again.
            this.chipSig = '';
            this.detailKey = '';
            this.summarySig = '';
            this.rowSigs = {};
            this.destroyTooltip();
            this.createTooltip();
        }
        this.update();
    }

    /**
     * Destroys the control, its timer, observer, floating detail and EJ2 children, and removes what it rendered.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.stopTimer();
        if (this.typeTimer) {
            window.clearTimeout(this.typeTimer);
            this.typeTimer = 0;
        }
        if (this.announceTimer) {
            window.clearTimeout(this.announceTimer);
            this.announceTimer = 0;
        }
        this.pendingChanges = [];
        this.unobserveMotion();
        this.unobserveCoarse();
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        this.teardownPlacement();
        this.destroyChips();
        this.destroyHeaderButtons();
        this.destroyTooltip();
        this.destroySkeletons();
        if (this.gridEl) {
            EventHandler.remove(this.gridEl, 'click', this.onGridClick);
            EventHandler.remove(this.gridEl, 'keydown', this.onGridKeyDown);
            EventHandler.remove(this.gridEl, 'scroll', this.onGridScroll);
            EventHandler.remove(this.gridEl, 'wheel', this.onUserScroll);
            EventHandler.remove(this.gridEl, 'touchmove', this.onUserScroll);
        }
        for (const control of this.ej2Controls || []) {
            if (!control.isDestroyed) {
                control.destroy();
            }
        }
        this.ej2Controls = [];
        super.destroy();
        for (const part of [this.headerEl, this.summaryEl, this.contentEl]) {
            if (part && part.parentNode) {
                part.parentNode.removeChild(part);
            }
        }
        this.headerEl = this.summaryEl = this.contentEl = this.toolbarEl = this.bodyEl = this.mainEl = null;
        this.titleEl = this.badgeEl = this.toggleEl = this.emptyEl = this.durationValueEl = this.headerMainEl = null;
        this.gridAreaEl = this.gridEl = this.rowsEl = this.headRowEl = this.guidesEl = this.nowEl = null;
        this.rowEls = {};
        this.rowSigs = {};
        this.textHosts = {};
        this.rendered = false;
    }

    private currentSpans(): AgentTraceSpanLike[] {
        const list: AgentTraceSpanLike[] = [];
        for (const span of this.spans || []) {
            const copy: { [name: string]: unknown } = {};
            for (const field of SPAN_FIELDS) {
                copy[field as string] = (span as unknown as { [name: string]: unknown })[field as string];
            }
            list.push(copy as AgentTraceSpanLike);
        }
        return list;
    }

    private clock(): number {
        return this.live ? Date.now() : undefined;
    }

    private update(): void {
        if (!this.headerEl) {
            return;
        }
        this.plain = this.currentSpans();
        this.redacted = this.plain.map((span: AgentTraceSpanLike): AgentTraceSpanLike => redactSpan(span, this.redactionSettings));
        this.tree = buildTree(this.redacted);
        this.parents = {};
        this.tree.nodes.forEach((node: AgentTraceNode): void => {
            node.children.forEach((child: AgentTraceNode): void => {
                this.parents[child.span.id] = node.span.id;
            });
        });
        const now: number = this.clock();
        this.nowMs = now;
        this.totals = traceTotals(this.redacted, now);
        this.bounds = this.windowBounds(now);
        const status: ExecutionStatus = traceStatus(this.redacted);
        this.setState({
            status: status, live: !!this.live, loading: !!this.loading, expanded: !!this.expanded,
            filtered: false, size: this.size, selected: !!this.selectedSpanId,
            coarse: this.coarse ? true : null
        });
        this.newIds = {};
        if (this.knownIds) {
            this.redacted.forEach((span: AgentTraceSpanLike): void => {
                if (!this.knownIds[span.id]) {
                    this.newIds[span.id] = true;
                }
            });
        }
        this.applyFilter();
        this.setState({ filtered: this.filterResult.active });
        this.renderHeader(status);
        this.renderSummary();
        this.renderContent();
        this.renderDetail();
        this.updateTimer();
        const urgent: boolean = this.trackStatuses();
        if (this.lastStatus && this.lastStatus !== status) {
            this.trigger('traceStatusChange', { traceId: this.traceId || '', previousStatus: this.lastStatus, status: status });
            if (!urgent) {
                this.announce(status === 'Completed' ? this.getLocaleString('traceCompleted') :
                    this.getLocaleString('traceStatusText').replace('{0}', this.getStatusLabel(status)), false);
            }
        }
        this.announceChanges();
        this.lastStatus = status;
        this.knownIds = {};
        this.redacted.forEach((span: AgentTraceSpanLike): void => {
            this.knownIds[span.id] = true;
        });
    }

    private windowBounds(now: number): TraceBounds {
        const base: TraceBounds = traceBounds(this.redacted, now);
        if (!this.live || !this.totals || base.end <= base.start) {
            this.windowEnd = base.end;
            return base;
        }
        const open: boolean = this.redacted.some((span: AgentTraceSpanLike): boolean => isOpenSpan(span));
        if (!open) {
            this.windowEnd = base.end;
            return base;
        }
        // The end moves only when "now" passes it, so bars and ticks are not rescaled on every tick.
        if (!this.windowEnd || this.windowEnd < base.end || this.windowStart !== base.start) {
            const duration: number = base.end - base.start;
            this.windowEnd = base.start + Math.ceil(duration * HEADROOM);
        }
        this.windowStart = base.start;
        return { start: base.start, end: this.windowEnd };
    }

    private traceTitle(): string {
        if (this.title) {
            return this.title;
        }
        const first: AgentTraceNode = this.tree.roots[0];
        return first ? first.span.name || '' : '';
    }

    private clear(host: HTMLElement): void {
        while (host.firstChild) {
            host.removeChild(host.firstChild);
        }
    }

    private hasSpans(): boolean {
        return this.tree.nodes.length > 0;
    }

    private presentKindList(): AgentTraceSpanKind[] {
        const present: { [kind: string]: boolean } = {};
        this.tree.nodes.forEach((node: AgentTraceNode): void => {
            present[normalizeKind(node.span.kind)] = true;
        });
        return AGENT_TRACE_KINDS.filter((kind: AgentTraceSpanKind): boolean => !!present[kind as string]);
    }

    private applyFilter(): void {
        this.presentKinds = this.presentKindList();
        const statuses: string[] = this.statusFilter || [];
        this.filterResult = filterTree(this.tree.nodes, this.kindFilter || [], statuses, this.presentKinds);
        this.matchSet = {};
        this.contextSet = {};
        this.filterResult.match.forEach((id: string): void => {
            this.matchSet[id as string] = true;
        });
        this.filterResult.context.forEach((id: string): void => {
            this.contextSet[id as string] = true;
        });
        this.visible = this.visibleNodes();
        this.visibleIndex = {};
        this.visible.forEach((node: AgentTraceNode, index: number): void => {
            this.visibleIndex[node.span.id] = index;
        });
    }

    private isOpenNode(node: AgentTraceNode): boolean {
        return !this.expandedSpanIds || this.expandedSpanIds.indexOf(node.span.id) !== -1;
    }

    private visibleNodes(): AgentTraceNode[] {
        const list: AgentTraceNode[] = [];
        const filtered: boolean = this.filterResult.active;
        const walk: (node: AgentTraceNode) => void = (node: AgentTraceNode): void => {
            const shown: boolean = !filtered || !!this.matchSet[node.span.id] || !!this.contextSet[node.span.id];
            if (shown) {
                list.push(node);
            }
            // A filter shows matches and their ancestors, so it looks through collapsed rows.
            if (this.isOpenNode(node) || filtered) {
                node.children.forEach(walk);
            }
        };
        this.tree.roots.forEach(walk);
        return list;
    }

    private parentIds(): string[] {
        return this.tree.nodes.filter((node: AgentTraceNode): boolean => node.children.length > 0)
            .map((node: AgentTraceNode): string => node.span.id);
    }

    private currentExpanded(): string[] {
        return this.expandedSpanIds ? this.expandedSpanIds.slice() : this.parentIds();
    }

    // ---- header and totals ----

    private renderHeader(status: ExecutionStatus): void {
        this.headerEl.hidden = !this.showHeader;
        if (!this.titleEl) {
            this.headerMainEl = el('div', { className: 'e-agenttrace-header-main' });
            this.titleEl = el('span', { className: 'e-agenttrace-title' });
            this.badgeEl = el('span', { className: 'e-agenttrace-badge' });
            this.toggleEl = el('button', { className: 'e-agenttrace-header-toggle', attrs: { type: 'button' } });
            this.headerMainEl.appendChild(this.titleEl);
            this.headerMainEl.appendChild(this.badgeEl);
            this.headerEl.appendChild(this.headerMainEl);
            this.headerEl.appendChild(this.toggleEl);
            this.toggleBtn = this.track(new Button({ cssClass: 'e-flat e-icon-btn', enableRtl: this.enableRtl, locale: this.locale }));
            this.toggleBtn.appendTo(this.toggleEl);
            this.toggleEl.addEventListener('click', (): void => this.toggleTrace());
        }
        this.titleEl.textContent = this.traceTitle();
        this.titleEl.setAttribute('title', this.traceTitle());
        this.badgeEl.textContent = this.getStatusLabel(status);
        this.badgeEl.setAttribute('data-status', status.toLowerCase());
        const sig: string = [this.traceTitle(), status, JSON.stringify(this.totals), this.locale, this.templateVersion,
            !!this.headerTemplate, !!this.expanded].join('\u0001');
        if (sig !== this.headerSig) {
            this.headerSig = sig;
            this.renderRegion(this.headerMainEl, this.headerTemplate, {
                data: { traceId: this.traceId || '', title: this.traceTitle(), totals: this.totals, status: status },
                state: this.stateFlags(), actions: this.actionMap()
            }, 'headerTemplate', (): void => {
                if (this.titleEl.parentNode !== this.headerMainEl) {
                    this.clear(this.headerMainEl);
                    this.headerMainEl.appendChild(this.titleEl);
                    this.headerMainEl.appendChild(this.badgeEl);
                }
            });
        }
        this.toggleEl.setAttribute('aria-expanded', String(!!this.expanded));
        this.toggleEl.setAttribute('aria-controls', this.contentEl.id);
        const label: string = this.getLocaleString(this.expanded ? 'collapseTrace' : 'expandTrace');
        this.toggleEl.setAttribute('aria-label', label);
        this.toggleEl.setAttribute('title', label);
        this.toggleBtn.disabled = !this.hasSpans();
        if (this.hasSpans()) {
            this.toggleEl.removeAttribute('disabled');
        } else {
            this.toggleEl.setAttribute('disabled', '');
        }
        this.clear(this.toggleEl);
        this.toggleEl.appendChild(renderIcon(this.expandIconCss, 'chevron'));
    }

    private toggleTrace(): void {
        if (!this.hasSpans()) {
            return;
        }
        this.expanded = !this.expanded;
        this.dataBind();
    }

    private formatCost(value: number): string {
        const intl: Internationalization = new Internationalization(this.locale || undefined);
        const small: boolean = Math.abs(value) < 1;
        return intl.formatNumber(value, {
            format: 'C' + (small ? 4 : 2), currency: this.currency || 'USD'
        } as { format: string; currency: string });
    }

    private formatCount(value: number): string {
        return new Internationalization(this.locale || undefined).formatNumber(value, { maximumFractionDigits: 0 });
    }

    private summaryCell(className: string, label: string, value: string): HTMLElement {
        const cell: HTMLElement = el('li', { className: 'e-agenttrace-summary-cell e-agenttrace-stat ' + className });
        cell.appendChild(el('span', { className: 'e-agenttrace-summary-label e-agenttrace-stat-label', text: label }));
        cell.appendChild(el('span', { className: 'e-agenttrace-summary-value e-agenttrace-stat-value', text: value }));
        return cell;
    }

    private renderSummary(): void {
        const totals: TraceTotals = this.totals;
        this.summaryEl.hidden = !this.showHeader || !this.hasSpans();
        const shape: string = [this.summaryEl.hidden, this.showCost && totals.hasCost, this.showTokens && totals.hasTokens,
            totals.errorCount > 0, this.locale, this.currency].join('|');
        const values: string = [totals.cost, totals.inputTokens, totals.outputTokens, totals.spanCount,
            totals.errorCount].join('|');
        if (this.summarySig === shape + '#' + values && this.durationValueEl) {
            this.durationValueEl.textContent = formatDuration(totals.durationMs, this.locale);
            return;
        }
        this.summarySig = shape + '#' + values;
        this.destroyNextError();
        this.clear(this.summaryEl);
        this.durationValueEl = null;
        if (this.summaryEl.hidden) {
            return;
        }
        const duration: HTMLElement = this.summaryCell('e-agenttrace-summary-duration', this.getLocaleString('duration'),
                                                       formatDuration(totals.durationMs, this.locale));
        this.durationValueEl = duration.querySelector('.e-agenttrace-summary-value') as HTMLElement;
        this.summaryEl.appendChild(duration);
        if (this.showCost && totals.hasCost) {
            this.summaryEl.appendChild(this.summaryCell('e-agenttrace-summary-cost', this.getLocaleString('cost'),
                                                        this.formatCost(totals.cost)));
        }
        if (this.showTokens && totals.hasTokens) {
            this.summaryEl.appendChild(this.summaryCell('e-agenttrace-summary-tokens', this.getLocaleString('tokens'),
                                                        this.formatCount(totals.inputTokens + totals.outputTokens)));
        }
        this.summaryEl.appendChild(this.summaryCell('e-agenttrace-summary-spans', this.getLocaleString('spansCount'),
                                                    this.formatCount(totals.spanCount)));
        const errors: HTMLElement = this.summaryCell('e-agenttrace-summary-errors', this.getLocaleString('errors'),
                                                     this.formatCount(totals.errorCount));
        if (totals.errorCount > 0) {
            const button: HTMLElement = el('button', {
                className: 'e-agenttrace-next-error',
                attrs: { type: 'button', 'aria-label': this.getLocaleString('nextError').replace('{0}', String(totals.errorCount)) }
            });
            while (errors.firstChild) {
                button.appendChild(errors.firstChild);
            }
            errors.appendChild(button);
            this.nextErrorBtn = this.track(new Button({ cssClass: 'e-flat', enableRtl: this.enableRtl, locale: this.locale }));
            this.nextErrorBtn.appendTo(button);
            button.addEventListener('click', (): void => this.goToError(1, true));
            errors.setAttribute('data-has-errors', 'true');
        } else {
            errors.setAttribute('data-muted', 'true');
        }
        this.summaryEl.appendChild(errors);
    }

    private destroyNextError(): void {
        if (this.nextErrorBtn) {
            this.nextErrorBtn.destroy();
            this.nextErrorBtn = null;
        }
    }

    private destroyHeaderButtons(): void {
        this.destroyNextError();
        if (this.toggleBtn) {
            this.toggleBtn.destroy();
            this.toggleBtn = null;
        }
    }

    // ---- content: toolbar, grid, ruler ----

    private renderContent(): void {
        const collapsed: boolean = !this.expanded && this.hasSpans();
        this.contentEl.setAttribute('data-collapsed', String(collapsed));
        if (collapsed) {
            this.contentEl.setAttribute('aria-hidden', 'true');
            this.contentEl.setAttribute('inert', '');
        } else {
            this.contentEl.removeAttribute('aria-hidden');
            this.contentEl.removeAttribute('inert');
        }
        this.renderToolbar();
        this.renderBody();
    }

    private chipDefinitions(): ChipDef[] {
        const defs: ChipDef[] = [];
        const kindCount: { [kind: string]: number } = {};
        let failed: number = 0;
        let open: number = 0;
        this.tree.nodes.forEach((node: AgentTraceNode): void => {
            const kind: AgentTraceSpanKind = normalizeKind(node.span.kind);
            kindCount[kind as string] = (kindCount[kind as string] || 0) + 1;
            if (isFailed(node.span)) {
                failed++;
            }
            if (isOpenSpan(node.span)) {
                open++;
            }
        });
        this.presentKinds.forEach((kind: AgentTraceSpanKind): void => {
            defs.push({ key: kind, label: this.kindLabel(kind), count: kindCount[kind as string] || 0, kind: kind });
        });
        defs.push({ key: 'Failed', label: this.getLocaleString('filterFailed'), count: failed, status: 'Failed' });
        defs.push({ key: 'Open', label: this.getLocaleString('filterOpen'), count: open, status: 'Open' });
        return defs;
    }

    private selectedChipKeys(): string[] {
        const keys: string[] = [];
        (this.kindFilter || []).forEach((kind: string): void => {
            if (this.presentKinds.indexOf(kind as AgentTraceSpanKind) !== -1) {
                keys.push(kind);
            }
        });
        (this.statusFilter || []).forEach((status: string): void => {
            if (status === 'Failed' || status === 'Open') {
                keys.push(status);
            }
        });
        return keys;
    }

    private renderToolbar(): void {
        const show: boolean = this.showToolbar && this.hasSpans();
        this.toolbarEl.hidden = !show;
        if (!show) {
            this.destroyChips();
            return;
        }
        const defs: ChipDef[] = this.chipDefinitions();
        const selected: string[] = this.selectedChipKeys();
        const sig: string = defs.map((def: ChipDef): string => def.key + ':' + def.label + ':' + def.count).join('|') + '#' +
            selected.join(',') + '#' + (this.kindIconCss ? JSON.stringify(this.kindIconCss) : '');
        if (sig === this.chipSig && this.chips) {
            return;
        }
        this.chipDefs = defs;
        this.destroyChips();
        this.chipSig = sig;
        this.chipsEl = el('div', { className: 'e-agenttrace-chips', attrs: { 'aria-label': this.getLocaleString('filterBy') } });
        this.toolbarEl.appendChild(this.chipsEl);
        const models: ChipModel[] = defs.map((def: ChipDef): ChipModel => ({ text: def.label, value: def.key }));
        this.chips = this.track(new ChipList({
            chips: models, selection: 'Multiple', enableRtl: this.enableRtl, locale: this.locale,
            beforeClick: (args: ClickEventArgs): void => this.onChipBeforeClick(args),
            click: (args: ClickEventArgs): void => this.onChipClick(args)
        }));
        this.chips.appendTo(this.chipsEl);
        const chipEls: NodeListOf<Element> = this.chipsEl.querySelectorAll('.e-chip');
        defs.forEach((def: ChipDef, index: number): void => {
            const chip: HTMLElement = chipEls[index as number] as HTMLElement;
            if (!chip) {
                return;
            }
            chip.classList.add('e-agenttrace-chip');
            chip.setAttribute('data-chip', def.key);
            if (def.kind) {
                chip.setAttribute('data-kind', def.kind.toLowerCase());
            } else {
                chip.setAttribute('data-status', def.key.toLowerCase());
            }
            const isSelected: boolean = selected.indexOf(def.key) !== -1;
            chip.classList.toggle('e-active', isSelected);
            chip.setAttribute('aria-pressed', String(isSelected));
            chip.setAttribute('aria-selected', String(isSelected));
            chip.setAttribute('data-muted', String(def.count === 0));
            chip.insertBefore(el('span', { className: 'e-agenttrace-chip-dot', attrs: { 'aria-hidden': 'true' } }), chip.firstChild);
            chip.appendChild(el('span', { className: 'e-agenttrace-chip-count', text: this.formatCount(def.count) }));
        });
    }

    private destroyChips(): void {
        if (this.chips) {
            this.chips.destroy();
            this.chips = null;
        }
        if (this.chipsEl && this.chipsEl.parentNode) {
            this.chipsEl.parentNode.removeChild(this.chipsEl);
        }
        this.chipsEl = null;
        this.chipSig = '';
    }

    private onChipBeforeClick(args: ClickEventArgs): void {
        // The control decides the selection, so ChipList does not toggle on its own.
        args.cancel = true;
        const def: ChipDef = this.chipDefs[args.index as number];
        if (!def) {
            return;
        }
        const kinds: string[] = (this.kindFilter || []).slice();
        const statuses: string[] = (this.statusFilter || []).slice();
        const list: string[] = def.kind ? kinds : statuses;
        const at: number = list.indexOf(def.key);
        if (at === -1) {
            list.push(def.key);
        } else {
            list.splice(at, 1);
        }
        const eventArgs: AgentTraceFilterEventArgs = {
            traceId: this.traceId || '', kindFilter: kinds as AgentTraceSpanKind[],
            statusFilter: statuses as ExecutionStatus[], cancel: false
        };
        this.trigger('filterChange', eventArgs, (result: AgentTraceFilterEventArgs): void => {
            if (result.cancel) {
                this.chipSig = '';
                this.renderToolbar();
                return;
            }
            this.kindFilter = kinds.length ? kinds as AgentTraceSpanKind[] : null;
            this.statusFilter = statuses.length ? statuses as ExecutionStatus[] : null;
            this.dataBind();
        });
    }

    private onChipClick(args: ClickEventArgs): void {
        void args;
    }

    private trackStatuses(): boolean {
        const before: { [id: string]: ExecutionStatus } = this.statusById;
        const next: { [id: string]: ExecutionStatus } = {};
        const urgent: string[] = [];
        this.redacted.forEach((span: AgentTraceSpanLike): void => {
            const status: ExecutionStatus = spanStatus(span);
            next[span.id] = status;
            const was: ExecutionStatus = before ? before[span.id] : undefined;
            if (!was || was === status) {
                return;
            }
            const name: string = span.name || span.id;
            if (status === 'Failed') {
                urgent.push(this.getLocaleString('spanFailed').replace('{0}', name));
            } else if (status === 'Waiting') {
                urgent.push(this.getLocaleString(normalizeKind(span.kind) === 'Approval' ? 'spanWaitingApproval' : 'spanWaiting')
                    .replace('{0}', name));
            } else if (this.live) {
                this.pendingChanges = this.pendingChanges.filter((item: { name: string; status: ExecutionStatus }): boolean => {
                    return item.name !== name;
                });
                this.pendingChanges.push({ name: name, status: status });
            }
        });
        this.statusById = next;
        if (urgent.length) {
            this.announce(urgent.join('. '), true);
        }
        if (this.pendingChanges.length && !this.announceTimer) {
            this.announceTimer = window.setTimeout((): void => this.flushChanges(), ANNOUNCE_MS);
        }
        return urgent.length > 0;
    }

    private flushChanges(): void {
        this.announceTimer = 0;
        const list: { name: string; status: ExecutionStatus }[] = this.pendingChanges;
        this.pendingChanges = [];
        if (!list.length || !this.headerEl) {
            return;
        }
        this.announce(list.length === 1 ?
            this.getLocaleString('spanStatus').replace('{0}', list[0].name).replace('{1}', this.getStatusLabel(list[0].status)) :
            this.getLocaleString('spansUpdated').replace('{0}', String(list.length)), false);
    }

    private announceChanges(): void {
        const sig: string = (this.kindFilter || []).join(',') + '/' + (this.statusFilter || []).join(',');
        if (sig === this.filterSig) {
            return;
        }
        const first: boolean = this.filterSig === undefined;
        this.filterSig = sig;
        if (first || !this.hasSpans()) {
            return;
        }
        if (this.filterResult.active) {
            const shown: number = this.filterResult.match.length;
            this.announce(this.getLocaleString('showingSpans').replace('{0}', String(shown))
                .replace('{1}', String(this.tree.nodes.length)), false);
        }
    }

    private renderBody(): void {
        const collapsed: boolean = !this.expanded && this.hasSpans();
        this.bodyEl.hidden = collapsed;
        const none: boolean = !this.hasSpans();
        this.gridEl.setAttribute('aria-label', this.traceTitle() || this.getLocaleString('traceLabel'));
        if (this.loading) {
            this.gridEl.setAttribute('aria-busy', 'true');
        } else {
            this.gridEl.removeAttribute('aria-busy');
        }
        this.renderProgress();
        if (none) {
            this.teardownPlacement();
            this.clearRows();
            this.mainEl.hidden = true;
            if (!this.emptyEl) {
                this.emptyEl = el('div', { className: 'e-agenttrace-empty' });
            }
            if (this.loading) {
                this.renderSkeletons();
                if (this.emptyEl.parentNode) {
                    this.emptyEl.parentNode.removeChild(this.emptyEl);
                }
            } else {
                this.destroySkeletons();
                this.renderRegion(this.emptyEl, this.emptyTemplate, {
                    data: { traceId: this.traceId || '' }, state: this.stateFlags(), actions: this.actionMap()
                }, 'emptyTemplate', (): void => {
                    this.emptyEl.textContent = this.getLocaleString('noSpans');
                });
                this.bodyEl.appendChild(this.emptyEl);
            }
            if (!this.mainEl.parentNode) {
                this.bodyEl.appendChild(this.mainEl);
            }
            return;
        }
        if (this.emptyEl && this.emptyEl.parentNode) {
            this.renderRegion(this.emptyEl, null, { data: {}, state: {}, actions: {} }, 'emptyTemplate', (): void => undefined);
            this.emptyEl.parentNode.removeChild(this.emptyEl);
        }
        this.destroySkeletons();
        this.mainEl.hidden = false;
        if (!this.mainEl.parentNode) {
            this.bodyEl.appendChild(this.mainEl);
        }
        this.renderHead();
        this.gridEl.setAttribute('aria-rowcount', String(this.visible.length + 1));
        this.renderRows(this.rendered);
    }

    private timelineShown(): boolean {
        return this.showTimeline;
    }

    private rulerShown(): boolean {
        return this.showTimeline && this.size !== 'narrow';
    }

    private renderHead(): void {
        const sig: string = [this.showTimeline, this.size, this.locale, this.bounds.start, this.bounds.end].join('|');
        if (sig === this.configSig && this.headRowEl.firstChild) {
            this.updateNow();
            return;
        }
        this.configSig = sig;
        this.clear(this.headRowEl);
        const nameHead: HTMLElement = el('div', {
            className: 'e-agenttrace-col-span', text: this.getLocaleString('spanColumn'), attrs: { role: 'columnheader' }
        });
        this.headRowEl.appendChild(nameHead);
        if (this.guidesEl.parentNode) {
            this.guidesEl.parentNode.removeChild(this.guidesEl);
        }
        this.nowEl = null;
        if (!this.rulerShown()) {
            return;
        }
        const duration: number = this.bounds.end - this.bounds.start;
        const ticks: RulerTick[] = rulerTicks(duration, 6, this.locale);
        const ruler: HTMLElement = el('div', {
            className: 'e-agenttrace-ruler', attrs: { role: 'columnheader', 'aria-label': this.getLocaleString('timelineColumn') }
        });
        for (const tick of ticks) {
            const node: HTMLElement = el('span', { className: 'e-agenttrace-tick', text: tick.label });
            setTokens(node, { '--e-agenttrace-tick': tick.percent + '%' });
            ruler.appendChild(node);
        }
        this.headRowEl.appendChild(ruler);
        this.clear(this.guidesEl);
        const step: number = ticks.length > 1 ? ticks[1].percent : 100;
        setTokens(this.guidesEl, { '--e-agenttrace-tick-step': step + '%' });
        this.gridEl.insertBefore(this.guidesEl, this.rowsEl);
        this.updateNow();
    }

    private hasOpen(): boolean {
        return this.redacted.some((span: AgentTraceSpanLike): boolean => isOpenSpan(span));
    }

    private updateNow(): void {
        const show: boolean = this.live && this.rulerShown() && this.hasOpen() && typeof this.nowMs === 'number';
        if (!show) {
            if (this.nowEl && this.nowEl.parentNode) {
                this.nowEl.parentNode.removeChild(this.nowEl);
            }
            this.nowEl = null;
            return;
        }
        if (!this.nowEl) {
            this.nowEl = el('div', { className: 'e-agenttrace-now' });
        }
        if (!this.nowEl.parentNode) {
            this.guidesEl.appendChild(this.nowEl);
        }
        const window: number = this.bounds.end - this.bounds.start;
        const percent: number = window > 0 ? Math.max(0, Math.min(100, (this.nowMs - this.bounds.start) / window * 100)) : 0;
        setTokens(this.nowEl, { '--e-agenttrace-now': (Math.round(percent * 100) / 100) + '%' });
    }

    // ---- rows ----

    private rowHeight(): number {
        const name: string = this.size === 'narrow' ? '--e-agenttrace-row-height-narrow' : '--e-agenttrace-row-height';
        const value: number = parseFloat(window.getComputedStyle(this.element).getPropertyValue(name));
        return value > 0 ? value : (this.size === 'narrow' ? DEFAULT_ROW_HEIGHT_NARROW : DEFAULT_ROW_HEIGHT);
    }

    private isVirtual(): boolean {
        return this.visible.length > Math.max(1, this.virtualizationThreshold);
    }

    private visibleRange(): { first: number; last: number } {
        const total: number = this.visible.length;
        if (!this.isVirtual()) {
            return { first: 0, last: total - 1 };
        }
        const height: number = this.rowHeight();
        const viewport: number = this.gridEl.clientHeight || DEFAULT_VIEWPORT;
        const top: number = Math.max(0, this.gridEl.scrollTop - height);
        const first: number = Math.max(0, Math.floor(top / height) - OVERSCAN);
        const last: number = Math.min(total - 1, Math.ceil((top + viewport) / height) + OVERSCAN);
        return { first: first, last: Math.max(first, last) };
    }

    private clearRows(): void {
        Object.keys(this.textHosts).forEach((id: string): void => this.releaseTextHost(id));
        this.clear(this.rowsEl);
        this.rowEls = {};
        this.wrapEls = {};
        this.rowSigs = {};
    }

    private renderRows(animate?: boolean): void {
        const range: { first: number; last: number } = this.visibleRange();
        const virtual: boolean = this.isVirtual();
        const height: number = this.rowHeight();
        const wanted: { [id: string]: boolean } = {};
        const list: AgentTraceNode[] = [];
        for (let i: number = range.first; i <= range.last; i++) {
            list.push(this.visible[i as number]);
            wanted[this.visible[i as number].span.id] = true;
        }
        Object.keys(this.rowEls).forEach((id: string): void => {
            if (!wanted[id as string]) {
                const old: HTMLElement = this.wrapEls[id as string];
                this.releaseTextHost(id);
                this.leaveRow(old, !!animate);
                delete this.rowEls[id as string];
                delete this.wrapEls[id as string];
                delete this.rowSigs[id as string];
            }
        });
        if (virtual) {
            setTokens(this.topSpacer, {
                '--e-agenttrace-spacer-size': (range.first * height) + 'px', '--e-agenttrace-rowcount': String(range.first)
            });
            setTokens(this.bottomSpacer, {
                '--e-agenttrace-spacer-size': ((this.visible.length - 1 - range.last) * height) + 'px',
                '--e-agenttrace-rowcount': String(this.visible.length - 1 - range.last)
            });
        }
        this.gridEl.setAttribute('data-virtual', String(virtual));
        let cursor: Node = null;
        if (virtual) {
            if (this.topSpacer.parentNode !== this.rowsEl) {
                this.rowsEl.insertBefore(this.topSpacer, this.rowsEl.firstChild);
            }
            cursor = this.topSpacer.nextSibling;
        } else {
            for (const spacer of [this.topSpacer, this.bottomSpacer]) {
                if (spacer.parentNode) {
                    spacer.parentNode.removeChild(spacer);
                }
            }
            cursor = this.rowsEl.firstChild;
        }
        const focusable: string = this.focusableId();
        this.effects = [];
        list.forEach((node: AgentTraceNode, position: number): void => {
            const id: string = node.span.id;
            const index: number = this.visibleIndex[id as string];
            let row: HTMLElement = this.rowEls[id as string];
            if (!row) {
                row = el('div', { className: 'e-agenttrace-row', attrs: { role: 'row' } });
                const wrap: HTMLElement = el('div', { className: 'e-agenttrace-row-wrap', attrs: { role: 'presentation' } });
                const inner: HTMLElement = el('div', { className: 'e-agenttrace-row-inner', attrs: { role: 'presentation' } });
                inner.appendChild(row);
                wrap.appendChild(inner);
                this.rowEls[id as string] = row;
                this.wrapEls[id as string] = wrap;
                if (animate) {
                    this.enterRow(wrap, row, position, !!this.newIds[id as string]);
                }
            }
            const wrapper: HTMLElement = this.wrapEls[id as string];
            const sig: string = this.rowSignature(node);
            if (this.rowSigs[id as string] !== sig) {
                this.rowSigs[id as string] = sig;
                this.fillRow(row, node);
            }
            this.patchRow(row, node, index, id === focusable);
            if (wrapper !== cursor) {
                this.rowsEl.insertBefore(wrapper, cursor);
            } else {
                cursor = cursor.nextSibling;
            }
        });
        if (virtual) {
            if (this.bottomSpacer.parentNode !== this.rowsEl) {
                this.rowsEl.appendChild(this.bottomSpacer);
            } else if (this.bottomSpacer !== this.rowsEl.lastChild) {
                this.rowsEl.appendChild(this.bottomSpacer);
            }
        }
        this.windowFirst = range.first;
        this.windowLast = range.last;
        const effects: (() => void)[] = this.effects;
        this.effects = [];
        effects.forEach((effect: () => void): void => effect());
        this.markTruncated();
    }

    private focusableId(): string {
        if (this.focusId && this.visibleIndex[this.focusId] !== undefined) {
            return this.focusId;
        }
        if (this.selectedSpanId && this.visibleIndex[this.selectedSpanId] !== undefined) {
            return this.selectedSpanId;
        }
        return this.visible.length ? this.visible[0].span.id : '';
    }

    private ensureRendered(index: number): void {
        if (!this.isVirtual()) {
            return;
        }
        const height: number = this.rowHeight();
        const viewport: number = this.gridEl.clientHeight || DEFAULT_VIEWPORT;
        const top: number = index * height;
        if (top < this.gridEl.scrollTop) {
            this.gridEl.scrollTop = top;
        } else if (top + height > this.gridEl.scrollTop + viewport) {
            this.gridEl.scrollTop = top + height - viewport;
        }
        this.renderRows();
    }

    private kindLabel(kind: AgentTraceSpanKind): string {
        return this.getLocaleString('kind' + kind);
    }

    private kindIcon(kind: AgentTraceSpanKind): Element {
        const css: string = this.kindIconCss && this.kindIconCss[kind as string];
        if (css) {
            return renderIcon(css, 'code');
        }
        return LOCAL_ICONS[kind as string] ? renderTraceIcon(LOCAL_ICONS[kind as string]) : renderIcon('', SHARED_ICONS[kind as string]);
    }

    private statusText(span: AgentTraceSpanLike): string {
        const status: ExecutionStatus = spanStatus(span);
        if (normalizeKind(span.kind) === 'Approval' && status === 'Waiting') {
            return this.getLocaleString('waitingForApproval');
        }
        return this.getStatusLabel(status);
    }

    private metaText(span: AgentTraceSpanLike): string {
        const parts: string[] = [];
        if (span.model) {
            parts.push(span.model);
        }
        const tokens: number = (span.inputTokens || 0) + (span.outputTokens || 0);
        const hasTokens: boolean = typeof span.inputTokens === 'number' || typeof span.outputTokens === 'number';
        if (this.showTokens && hasTokens) {
            parts.push(this.formatCount(tokens) + ' ' + this.getLocaleString('tokens'));
        }
        if (this.showCost && typeof span.cost === 'number') {
            parts.push(this.formatCost(span.cost));
        }
        const kind: AgentTraceSpanKind = normalizeKind(span.kind);
        if (kind === 'Handoff' && span.targetAgentName) {
            parts.push(this.getLocaleString('handoffTo').replace('{0}', span.targetAgentName));
        }
        if (kind === 'Approval') {
            if (span.approval === 'Rejected') {
                parts.push(this.getLocaleString('rejected'));
            } else if (span.approvedBy) {
                parts.push(this.getLocaleString('approvedBy').replace('{0}', span.approvedBy));
            }
        }
        if (span.status === 'Failed' && span.errorText) {
            parts.push(String(span.errorText).split(/\r?\n/)[0]);
        }
        return parts.join(' · ');
    }

    private durationOf(span: AgentTraceSpanLike): number {
        if (typeof span.startTime !== 'number') {
            return null;
        }
        if (isOpenSpan(span)) {
            return typeof this.nowMs === 'number' ? Math.max(0, this.nowMs - span.startTime) : null;
        }
        return Math.max(0, span.endTime - span.startTime);
    }

    private collapsedError(node: AgentTraceNode): boolean {
        return node.children.length > 0 && !this.isOpenNode(node) && node.children.some((child: AgentTraceNode): boolean => child.hasError);
    }

    private rowSignature(node: AgentTraceNode): string {
        const span: AgentTraceSpanLike = node.span;
        return [
            node.depth, node.children.length, this.isOpenNode(node), this.collapsedError(node), spanStatus(span), span.kind, span.name,
            this.metaText(span), this.statusText(span), this.timelineShown(), this.size, this.locale, this.templateVersion,
            !!this.spanTemplate, span.id === this.selectedSpanId ? 's' : '',
            JSON.stringify(this.kindIconCss || null), JSON.stringify(this.statusIconCss || null), this.expandIconCss
        ].join('\u0001');
    }

    private fillRow(row: HTMLElement, node: AgentTraceNode): void {
        const span: AgentTraceSpanLike = node.span;
        const kind: AgentTraceSpanKind = normalizeKind(span.kind);
        const status: ExecutionStatus = spanStatus(span);
        this.releaseTextHost(span.id);
        this.clear(row);
        const cell: HTMLElement = el('div', { className: 'e-agenttrace-cell-name', attrs: { role: 'gridcell' } });
        if (node.children.length) {
            const open: boolean = this.isOpenNode(node);
            const toggle: HTMLElement = el('button', {
                className: 'e-btn e-flat e-icon-btn e-agenttrace-toggle',
                attrs: {
                    type: 'button', tabindex: '-1',
                    'aria-label': this.getLocaleString(open ? 'collapseSpan' : 'expandSpan').replace('{0}', span.name || '')
                }
            });
            toggle.appendChild(renderIcon(this.expandIconCss, 'chevron'));
            cell.appendChild(toggle);
        } else {
            cell.appendChild(el('span', { className: 'e-agenttrace-toggle-spacer', attrs: { 'aria-hidden': 'true' } }));
        }
        const icon: HTMLElement = el('span', { className: 'e-agenttrace-kind-icon' });
        icon.appendChild(this.kindIcon(kind));
        cell.appendChild(icon);
        const text: HTMLElement = el('span', { className: 'e-agenttrace-text' });
        this.textHosts[span.id] = text;
        this.renderRegion(text, this.spanTemplate, this.spanContext(node), 'spanTemplate', (): void => {
            text.appendChild(el('span', { className: 'e-agenttrace-name', text: span.name || '' }));
        });
        cell.appendChild(text);
        if (this.collapsedError(node)) {
            const mark: HTMLElement = el('span', { className: 'e-agenttrace-error-mark', attrs: { 'aria-hidden': 'true' } });
            mark.appendChild(renderIcon('', 'status-failed'));
            cell.appendChild(mark);
        }
        const mark: HTMLElement = el('span', {
            className: 'e-agenttrace-status', attrs: { role: 'img', 'aria-label': this.statusText(span) }
        });
        const statusCss: string = this.statusIconCss && this.statusIconCss[status as string];
        mark.appendChild(renderIcon(statusCss || '', ('status-' + status.toLowerCase()) as PrimitiveIconName));
        cell.appendChild(mark);
        const was: ExecutionStatus = this.prevRowStatus[span.id];
        this.prevRowStatus[span.id] = status;
        if (this.rendered && was && was !== status) {
            this.effects.push((): void => {
                this.play(mark, (): void => mark.setAttribute('data-status-changed', 'true'),
                          (): void => mark.removeAttribute('data-status-changed'), '');
            });
        }
        row.appendChild(cell);
        if (this.timelineShown()) {
            const timeline: HTMLElement = el('div', { className: 'e-agenttrace-cell-timeline', attrs: { role: 'gridcell' } });
            const track: HTMLElement = el('div', { className: 'e-agenttrace-track', attrs: { 'aria-hidden': 'true' } });
            const bar: HTMLElement = el('div', { className: 'e-agenttrace-bar' });
            bar.appendChild(el('div', { className: 'e-agenttrace-bar-fill' }));
            track.appendChild(bar);
            track.appendChild(el('span', { className: 'e-agenttrace-bar-label' }));
            timeline.appendChild(track);
            row.appendChild(timeline);
        }
    }

    private patchRow(row: HTMLElement, node: AgentTraceNode, index: number, focusable: boolean): void {
        const span: AgentTraceSpanLike = node.span;
        const kind: AgentTraceSpanKind = normalizeKind(span.kind);
        const status: ExecutionStatus = spanStatus(span);
        const open: boolean = this.isOpenNode(node);
        const selected: boolean = span.id === this.selectedSpanId;
        const meta: string = this.metaText(span);
        row.setAttribute('data-id', span.id || '');
        row.setAttribute('data-kind', kind.toLowerCase());
        row.setAttribute('data-status', status.toLowerCase());
        row.setAttribute('data-open', String(isOpenSpan(span)));
        row.setAttribute('aria-level', String(node.depth + 1));
        row.setAttribute('data-level', String(node.depth));
        row.setAttribute('aria-rowindex', String(index + 2));
        row.setAttribute('aria-selected', String(selected));
        row.setAttribute('tabindex', focusable ? '0' : '-1');
        this.setFlag(row, 'data-selected', selected ? 'true' : null);
        this.setFlag(row, 'data-has-error', this.collapsedError(node) ? 'true' : null);
        this.setFlag(row, 'data-expanded', node.children.length ? String(open) : null);
        this.setFlag(row, 'aria-expanded', node.children.length ? String(open) : null);
        this.setFlag(row, 'data-match', this.filterResult.active && this.matchSet[span.id] ? 'true' : null);
        this.setFlag(row, 'data-context', this.filterResult.active && !this.matchSet[span.id] && this.contextSet[span.id] ? 'true' : null);
        const siblings: AgentTraceNode[] = this.siblingsOf(node);
        row.setAttribute('aria-setsize', String(siblings.length));
        row.setAttribute('aria-posinset', String(siblings.indexOf(node) + 1));
        const duration: number = this.durationOf(span);
        row.setAttribute('aria-label', this.kindLabel(kind) + ' ' + (span.name || '') + ', ' + this.statusText(span) +
            (duration !== null && !isOpenSpan(span) ? ', ' + formatDuration(duration, this.locale).replace(' ', '') : '') +
            (meta ? ', ' + meta : '') + (node.hasError && !isFailed(span) ? ', ' + this.getLocaleString('containsErrors') : ''));
        setTokens(row, {
            '--e-agenttrace-level': String(node.depth),
            '--e-agenttrace-rowindex': this.isVirtual() ? String(index) : null
        });
        this.patchTimeline(row, span);
    }

    private setFlag(row: HTMLElement, name: string, value: string): void {
        if (value === null) {
            row.removeAttribute(name);
        } else {
            row.setAttribute(name, value);
        }
    }

    private siblingsOf(node: AgentTraceNode): AgentTraceNode[] {
        const parentId: string = this.parents[node.span.id];
        if (!parentId) {
            return this.tree.roots;
        }
        const parent: AgentTraceNode = this.tree.nodes.filter((item: AgentTraceNode): boolean => item.span.id === parentId)[0];
        return parent ? parent.children : this.tree.roots;
    }

    private patchTimeline(row: HTMLElement, span: AgentTraceSpanLike): void {
        const bar: HTMLElement = row.querySelector('.e-agenttrace-bar') as HTMLElement;
        if (!bar) {
            return;
        }
        const geometry: BarGeometry = barGeometry(span, this.bounds, this.nowMs);
        const open: boolean = isOpenSpan(span);
        setTokens(row, {
            '--e-agenttrace-offset': geometry.offset + '%', '--e-agenttrace-span': geometry.width + '%',
            '--e-agenttrace-fill': open ? String(Math.min(1, geometry.width / Math.max(0.01, 100 - geometry.offset))) : null
        });
        const end: number = geometry.offset + geometry.width;
        const label: string = end > 80 ? (geometry.offset >= 25 ? 'before' : 'inside') : 'after';
        row.setAttribute('data-label', label);
        const duration: number = this.durationOf(span);
        const text: string = duration === null ? '' : formatDuration(duration, this.locale);
        const labelEl: HTMLElement = row.querySelector('.e-agenttrace-bar-label') as HTMLElement;
        if (labelEl && labelEl.textContent !== text) {
            labelEl.textContent = text;
        }
    }

    // ---- expand and collapse ----

    private raiseExpand(spanId: string, expanded: boolean, ids: string[], interacted: boolean): void {
        const resulting: string[] = ids === null ? this.parentIds() : ids;
        const args: AgentTraceExpandEventArgs = {
            traceId: this.traceId || '', spanId: spanId, expanded: expanded, expandedSpanIds: resulting.slice(),
            isInteracted: interacted, cancel: false
        };
        this.trigger('spanExpand', args, (result: AgentTraceExpandEventArgs): void => {
            if (result.cancel) {
                return;
            }
            this.expandedSpanIds = ids === null ? null : ids.slice();
            this.dataBind();
        });
    }

    private setSpanExpanded(id: string, expanded: boolean, interacted: boolean): void {
        const current: string[] = this.currentExpanded();
        const at: number = current.indexOf(id);
        if (expanded && at === -1) {
            current.push(id);
        } else if (!expanded && at !== -1) {
            current.splice(at, 1);
        } else {
            return;
        }
        this.raiseExpand(id, expanded, current, interacted);
    }

    private expandSiblings(id: string): void {
        const node: AgentTraceNode = this.nodeFor(id);
        if (!node) {
            return;
        }
        const current: string[] = this.currentExpanded();
        this.siblingsOf(node).forEach((sibling: AgentTraceNode): void => {
            if (sibling.children.length && current.indexOf(sibling.span.id) === -1) {
                current.push(sibling.span.id);
            }
        });
        this.raiseExpand('', true, current, true);
    }

    private nodeFor(id: string): AgentTraceNode {
        return this.tree.nodes.filter((node: AgentTraceNode): boolean => node.span.id === id)[0];
    }

    // ---- selection ----

    private requestSelect(id: string, interacted: boolean): void {
        const found: AgentTraceSpanLike = this.redacted.filter((span: AgentTraceSpanLike): boolean => span.id === id)[0];
        if (id && !found) {
            return;
        }
        const args: AgentTraceSelectEventArgs = {
            traceId: this.traceId || '', span: found ? found as AgentTraceSpanModel : null,
            previousSpanId: this.selectedSpanId || '', isInteracted: interacted, cancel: false
        };
        this.trigger('spanSelect', args, (result: AgentTraceSelectEventArgs): void => {
            if (result.cancel) {
                return;
            }
            this.selectedSpanId = id || '';
            if (id) {
                this.focusId = id;
            }
            this.dataBind();
        });
    }

    // ---- failures ----

    private failedIds(): string[] {
        return this.tree.nodes.filter((node: AgentTraceNode): boolean => isFailed(node.span))
            .map((node: AgentTraceNode): string => node.span.id);
    }

    private goToError(direction: number, interacted: boolean): void {
        const failed: string[] = this.failedIds();
        if (!failed.length) {
            return;
        }
        let target: string = '';
        if (direction > 0) {
            target = nextErrorId(this.tree.nodes, this.selectedSpanId);
        } else {
            const at: number = failed.indexOf(this.selectedSpanId || '');
            target = failed[at <= 0 ? failed.length - 1 : at - 1];
        }
        if (!target) {
            return;
        }
        if (!this.expanded) {
            this.expanded = true;
            this.dataBind();
        }
        let ancestor: string = this.parents[target as string];
        while (ancestor) {
            if (this.expandedSpanIds && this.expandedSpanIds.indexOf(ancestor) === -1) {
                this.setSpanExpanded(ancestor, true, interacted);
            }
            ancestor = this.parents[ancestor as string];
        }
        this.requestSelect(target, interacted);
        this.scrollToSpan(target);
        const targetRow: HTMLElement = this.rowEls[target as string];
        if (targetRow && this.motionMs() > 0) {
            this.flashRow(targetRow);
        }
    }

    // ---- grid events ----

    private onGridClick(event: MouseEvent): void {
        const target: HTMLElement = event.target as HTMLElement;
        const row: HTMLElement = target.closest ? target.closest('.e-agenttrace-row') as HTMLElement : null;
        if (!row) {
            return;
        }
        const id: string = row.getAttribute('data-id');
        this.focusId = id;
        const toggle: Element = target.closest('.e-agenttrace-toggle');
        if (toggle) {
            const node: AgentTraceNode = this.nodeFor(id);
            if (node) {
                this.setSpanExpanded(id, !this.isOpenNode(node), true);
            }
            return;
        }
        this.requestSelect(id === this.selectedSpanId ? '' : id, true);
    }

    private onGridScroll(): void {
        if (this.isVirtual()) {
            this.renderRows();
        }
    }

    private onUserScroll(): void {
        this.lastUserScroll = Date.now();
    }

    private moveFocus(index: number): void {
        if (!this.visible.length) {
            return;
        }
        const clamped: number = Math.max(0, Math.min(this.visible.length - 1, index));
        const id: string = this.visible[clamped as number].span.id;
        this.focusId = id;
        this.ensureRendered(clamped);
        this.renderRows();
        const row: HTMLElement = this.rowEls[id as string];
        if (row) {
            row.focus();
            if (row.scrollIntoView) {
                row.scrollIntoView({ block: 'nearest' });
            }
        }
    }

    private onGridKeyDown(event: KeyboardEvent): void {
        const target: HTMLElement = event.target as HTMLElement;
        if (target.closest && target.closest('.e-agenttrace-toggle') && (event.key === 'Enter' || event.key === ' ')) {
            return;
        }
        const row: HTMLElement = target.closest ? target.closest('.e-agenttrace-row') as HTMLElement : null;
        const id: string = row ? row.getAttribute('data-id') : this.focusableId();
        const index: number = this.visibleIndex[id as string] === undefined ? 0 : this.visibleIndex[id as string];
        const node: AgentTraceNode = this.visible[index as number];
        if (!node) {
            return;
        }
        const rtl: boolean = !!this.enableRtl;
        const key: string = event.key;
        let handled: boolean = true;
        if (key === 'ArrowDown') {
            this.moveFocus(index + 1);
        } else if (key === 'ArrowUp') {
            this.moveFocus(index - 1);
        } else if (key === 'Home') {
            this.moveFocus(0);
        } else if (key === 'End') {
            this.moveFocus(this.visible.length - 1);
        } else if ((key === 'ArrowRight' && !rtl) || (key === 'ArrowLeft' && rtl)) {
            if (node.children.length && !this.isOpenNode(node)) {
                this.setSpanExpanded(node.span.id, true, true);
            } else if (node.children.length) {
                this.moveFocus(index + 1);
            }
        } else if ((key === 'ArrowLeft' && !rtl) || (key === 'ArrowRight' && rtl)) {
            if (node.children.length && this.isOpenNode(node)) {
                this.setSpanExpanded(node.span.id, false, true);
            } else if (this.parents[node.span.id] !== undefined && this.visibleIndex[this.parents[node.span.id]] !== undefined) {
                this.moveFocus(this.visibleIndex[this.parents[node.span.id]]);
            }
        } else if (key === 'Enter' || key === ' ') {
            this.requestSelect(node.span.id === this.selectedSpanId ? '' : node.span.id, true);
        } else if (key === '*') {
            this.expandSiblings(node.span.id);
        } else if (key === 'Escape') {
            if (this.selectedSpanId) {
                this.requestSelect('', true);
            }
        } else if ((key === 'e' || key === 'E') && !event.ctrlKey && !event.metaKey && !event.altKey) {
            this.goToError(event.shiftKey ? -1 : 1, true);
        } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
            this.typeAhead(key, index);
        } else {
            handled = false;
        }
        if (handled) {
            event.preventDefault();
        }
    }

    private typeAhead(char: string, from: number): void {
        this.typeBuffer += char.toLowerCase();
        if (this.typeTimer) {
            window.clearTimeout(this.typeTimer);
        }
        this.typeTimer = window.setTimeout((): void => {
            this.typeBuffer = '';
            this.typeTimer = 0;
        }, TYPE_AHEAD_RESET);
        const total: number = this.visible.length;
        const single: boolean = this.typeBuffer.length > 1 && this.typeBuffer.split('').every((c: string): boolean => c === this.typeBuffer[0]);
        const needle: string = single ? this.typeBuffer[0] : this.typeBuffer;
        for (let step: number = 1; step <= total; step++) {
            const at: number = (from + step) % total;
            const name: string = (this.visible[at as number].span.name || '').toLowerCase();
            if (name.indexOf(needle) === 0) {
                this.moveFocus(at);
                return;
            }
        }
    }

    // ---- detail panel ----

    private selectedSpan(): AgentTraceSpanLike {
        if (!this.selectedSpanId) {
            return null;
        }
        return this.redacted.filter((span: AgentTraceSpanLike): boolean => span.id === this.selectedSpanId)[0] || null;
    }

    private desiredPlacement(): string {
        if (!this.showDetail || !this.expanded || !this.hasSpans() || !this.selectedSpan()) {
            return 'none';
        }
        return this.size === 'narrow' ? 'float' : (this.size === 'medium' ? 'vertical' : 'horizontal');
    }

    private renderDetail(): void {
        const wanted: string = this.desiredPlacement();
        if (wanted === 'none') {
            this.teardownPlacement();
            return;
        }
        const span: AgentTraceSpanLike = this.selectedSpan();
        const key: string = [wanted, this.locale, this.currency, this.showTokens, this.showCost, JSON.stringify(span),
            JSON.stringify(this.kindIconCss || null), this.templateVersion, !!this.detailTemplate, this.cssClass].join('\u0001');
        if (wanted === this.placement && key === this.detailKey && this.detailEl) {
            this.updateTiming();
            return;
        }
        if (wanted !== this.placement || wanted === 'float') {
            // A sheet or popover holds its own content, so a new span needs a new surface and the old one must close.
            this.teardownPlacement();
        } else {
            this.destroyDetailParts();
        }
        this.detailKey = key;
        this.detailSpanId = span.id;
        this.detailEl = this.buildDetail(span, wanted !== 'float');
        if (wanted === 'float') {
            this.openFloatingDetail(span);
        } else {
            this.placeSplitter(wanted);
        }
        this.placement = wanted;
        this.updateTiming();
    }

    private placeSplitter(orientation: string): void {
        const horizontal: boolean = orientation === 'horizontal';
        if (!this.splitter) {
            this.splitterEl = el('div', { className: 'e-agenttrace-splitter' });
            this.mainEl.appendChild(this.splitterEl);
            // Splitter copies an element given as pane content, so the grid is moved into the first pane after creation.
            this.splitter = this.track(new Splitter({
                orientation: horizontal ? 'Horizontal' : 'Vertical', separatorSize: 4, enableRtl: this.enableRtl, locale: this.locale,
                height: '100%', width: '100%',
                paneSettings: [
                    { resizable: true, min: horizontal ? '30%' : '80px' },
                    horizontal ? { size: '38%', min: '280px', max: '60%', resizable: true } :
                        { size: '45%', min: '200px', resizable: true }
                ]
            }));
            this.splitter.appendTo(this.splitterEl);
            const panes: NodeListOf<Element> = this.splitterEl.querySelectorAll('.e-pane');
            const hadFocus: boolean = this.gridEl.contains(document.activeElement);
            (panes[0] as HTMLElement).appendChild(this.gridAreaEl);
            this.restoreFocus(hadFocus);
            this.detailPaneEl = panes[1] as HTMLElement;
            this.detailPaneEl.classList.add('e-agenttrace-detail-pane');
            setTokens(this.bodyEl, { '--e-agenttrace-detail-size': horizontal ? '38%' : '45%' });
        }
        this.clear(this.detailPaneEl);
        this.detailPaneEl.appendChild(this.detailEl);
    }

    // Moving the grid between the main area and a Splitter pane drops browser focus, so it goes back to the row.
    private restoreFocus(hadFocus: boolean): void {
        const row: HTMLElement = hadFocus ? this.rowEls[this.focusableId()] : null;
        if (row) {
            row.focus();
        }
    }

    private openFloatingDetail(span: AgentTraceSpanLike): void {
        const anchor: HTMLElement = this.rowEls[span.id] || this.element;
        this.closingFloat = false;
        this.floatHandle = openFloating({
            anchor: anchor, content: this.detailEl, mode: 'Auto', label: this.getLocaleString('spanDetails').replace('{0}', span.name || ''),
            cssClass: this.cssClass, rtl: !!this.enableRtl, closeLabel: this.getLocaleString('close'),
            onClose: (): void => {
                this.floatHandle = null;
                if (!this.closingFloat && this.selectedSpanId) {
                    this.placement = 'none';
                    this.requestSelect('', true);
                }
            }
        });
    }

    private destroyDetailParts(): void {
        if (this.detailBodyEl) {
            this.renderRegion(this.detailBodyEl, null, { data: {}, state: {}, actions: {} }, 'detailTemplate', (): void => undefined);
            this.detailBodyEl = null;
        }
        if (this.tabs) {
            this.tabs.destroy();
            this.tabs = null;
        }
        if (this.message) {
            this.message.destroy();
            this.message = null;
        }
        if (this.closeBtn) {
            this.closeBtn.destroy();
            this.closeBtn = null;
        }
        this.timingEl = null;
    }

    private teardownPlacement(): void {
        if (this.floatHandle) {
            this.closingFloat = true;
            const handle: FloatingHandle = this.floatHandle;
            this.floatHandle = null;
            handle.close('Api');
        }
        this.destroyDetailParts();
        if (this.splitter) {
            if (this.mainEl) {
                const hadFocus: boolean = !!this.gridEl && this.gridEl.contains(document.activeElement);
                this.mainEl.insertBefore(this.gridAreaEl, this.splitterEl);
                this.restoreFocus(hadFocus);
            }
            this.splitter.destroy();
            this.splitter = null;
            if (this.bodyEl) {
                setTokens(this.bodyEl, { '--e-agenttrace-detail-size': null });
            }
            if (this.splitterEl && this.splitterEl.parentNode) {
                this.splitterEl.parentNode.removeChild(this.splitterEl);
            }
            this.splitterEl = null;
            this.detailPaneEl = null;
        }
        if (this.detailEl && this.detailEl.parentNode) {
            this.detailEl.parentNode.removeChild(this.detailEl);
        }
        this.detailEl = null;
        this.detailKey = '';
        this.placement = 'none';
    }

    private buildDetail(span: AgentTraceSpanLike, withClose: boolean): HTMLElement {
        const kind: AgentTraceSpanKind = normalizeKind(span.kind);
        const status: ExecutionStatus = spanStatus(span);
        const root: HTMLElement = el('div', {
            className: 'e-agenttrace-detail',
            attrs: { role: 'region', 'aria-label': this.getLocaleString('spanDetails').replace('{0}', span.name || '') }
        });
        root.setAttribute('data-kind', kind.toLowerCase());
        root.setAttribute('data-status', status.toLowerCase());
        const header: HTMLElement = el('div', { className: 'e-agenttrace-detail-header' });
        const icon: HTMLElement = el('span', { className: 'e-agenttrace-kind-icon' });
        icon.appendChild(this.kindIcon(kind));
        header.appendChild(icon);
        const heading: HTMLElement = el('span', { className: 'e-agenttrace-detail-title' });
        heading.appendChild(el('span', { className: 'e-agenttrace-detail-name', text: span.name || '' }));
        const sub: HTMLElement = el('span', { className: 'e-agenttrace-detail-sub' });
        sub.appendChild(el('span', { className: 'e-agenttrace-detail-kind', text: this.kindLabel(kind) }));
        const badge: HTMLElement = el('span', { className: 'e-agenttrace-badge', text: this.statusText(span) });
        badge.setAttribute('data-status', status.toLowerCase());
        sub.appendChild(badge);
        heading.appendChild(sub);
        header.appendChild(heading);
        if (withClose) {
            const close: HTMLElement = el('button', {
                className: 'e-agenttrace-detail-close',
                attrs: { type: 'button', 'aria-label': this.getLocaleString('close'), title: this.getLocaleString('close') }
            });
            close.appendChild(renderIcon('', 'cancel'));
            this.closeBtn = this.track(new Button({ cssClass: 'e-flat e-icon-btn', enableRtl: this.enableRtl, locale: this.locale }));
            this.closeBtn.appendTo(close);
            close.addEventListener('click', (): void => this.requestSelect('', true));
            header.appendChild(close);
        }
        root.appendChild(header);
        this.timingEl = el('div', { className: 'e-agenttrace-detail-timing' });
        root.appendChild(this.timingEl);
        if (this.detailTemplate) {
            this.detailBodyEl = el('div', { className: 'e-agenttrace-detail-body' });
            root.appendChild(this.detailBodyEl);
            this.renderRegion(this.detailBodyEl, this.detailTemplate, this.detailContext(span), 'detailTemplate', (): void => undefined);
            return root;
        }
        if (isFailed(span) && span.errorText) {
            const banner: HTMLElement = el('div', { className: 'e-agenttrace-detail-error', text: String(span.errorText) });
            root.appendChild(banner);
            this.message = this.track(new Message({
                severity: 'Error', variant: 'Text', showIcon: true, enableRtl: this.enableRtl, locale: this.locale
            }));
            this.message.appendTo(banner);
        }
        const tabsEl: HTMLElement = el('div', { className: 'e-agenttrace-detail-tabs' });
        root.appendChild(tabsEl);
        const items: TabItemModel[] = this.detailTabs(span);
        const index: number = Math.min(this.detailTabIndex || 0, items.length - 1);
        const fade: { effect: 'FadeIn' | 'None'; duration: number } = this.fadeIn();
        this.tabs = this.track(new Tab({
            items: items, overflowMode: 'Scrollable', heightAdjustMode: 'Auto', selectedItem: index, enableRtl: this.enableRtl,
            locale: this.locale, animation: { previous: fade, next: fade },
            selected: (args: { selectedIndex: number }): void => {
                this.detailTabIndex = args.selectedIndex;
            }
        }));
        this.tabs.appendTo(tabsEl);
        return root;
    }

    private hasValue(value: unknown): boolean {
        if (value === null || value === undefined || value === '') {
            return false;
        }
        return typeof value !== 'object' || Object.keys(value as object).length > 0;
    }

    private jsonBlock(value: unknown): HTMLElement {
        if (typeof value === 'string') {
            return el('pre', { className: 'e-agenttrace-detail-text', text: value });
        }
        return renderJson(value, { t: (key: string): string => this.getLocaleString(key) });
    }

    private detailTabs(span: AgentTraceSpanLike): TabItemModel[] {
        const items: TabItemModel[] = [{ header: { text: this.getLocaleString('overview') }, content: this.overview(span) }];
        type AddTab = (label: string, value: unknown, className: string) => void;
        const add: AddTab = (label: string, value: unknown, className: string): void => {
            if (this.hasValue(value)) {
                const wrap: HTMLElement = el('div', { className: 'e-agenttrace-detail-section ' + className });
                wrap.appendChild(this.jsonBlock(value));
                items.push({ header: { text: label }, content: wrap });
            }
        };
        add(this.getLocaleString('input'), span.input, 'e-agenttrace-detail-input');
        add(this.getLocaleString('output'), span.output, 'e-agenttrace-detail-output');
        add(this.getLocaleString('attributes'), span.attributes, 'e-agenttrace-detail-attributes');
        return items;
    }

    private relatedSpans(span: AgentTraceSpanLike): HTMLElement {
        const nodes: AgentTraceNode[] = this.tree.nodes;
        const at: number = nodes.findIndex((node: AgentTraceNode): boolean => node.span.id === span.id);
        if (at === -1) {
            return null;
        }
        const found: { span: AgentTraceSpanLike; relation: string }[] = [];
        const parent: AgentTraceNode = nodes.filter((node: AgentTraceNode): boolean => node.children.some(
            (child: AgentTraceNode): boolean => child === nodes[at as number]))[0];
        if (parent) {
            found.push({ span: parent.span, relation: this.getLocaleString('relationParent') });
        }
        if (nodes[at + 1]) {
            found.push({ span: nodes[at + 1].span, relation: this.getLocaleString('relationAfter') });
        }
        if (!found.length) {
            return null;
        }
        const section: HTMLElement = el('div', { className: 'e-agenttrace-detail-related' });
        section.appendChild(el('div', { className: 'e-agenttrace-detail-related-title', text: this.getLocaleString('inThisRun') }));
        const list: HTMLElement = el('ul', { className: 'e-agenttrace-detail-related-list' });
        found.forEach((item: { span: AgentTraceSpanLike; relation: string }): void => {
            const li: HTMLElement = el('li', { className: 'e-agenttrace-related-item' });
            li.setAttribute('data-kind', normalizeKind(item.span.kind).toLowerCase());
            li.appendChild(el('span', { className: 'e-agenttrace-related-dot', attrs: { 'aria-hidden': 'true' } }));
            li.appendChild(el('span', { className: 'e-agenttrace-related-name', text: item.span.name || '' }));
            li.appendChild(el('span', { className: 'e-agenttrace-related-relation', text: item.relation }));
            list.appendChild(li);
        });
        section.appendChild(list);
        return section;
    }

    private overview(span: AgentTraceSpanLike): HTMLElement {
        const wrap: HTMLElement = el('div', { className: 'e-agenttrace-detail-overview' });
        const list: HTMLElement = el('dl', { className: 'e-agenttrace-detail-meta' });
        const add: (label: string, value: string) => void = (label: string, value: string): void => {
            if (value) {
                const tile: HTMLElement = el('div', { className: 'e-agenttrace-detail-tile' });
                tile.appendChild(el('dt', { text: label }));
                tile.appendChild(el('dd', { text: value }));
                list.appendChild(tile);
            }
        };
        const duration: number = this.durationOf(span);
        add(this.getLocaleString('start'), typeof span.startTime === 'number' ?
            formatDuration(Math.max(0, span.startTime - this.bounds.start), this.locale) : '');
        add(this.getLocaleString('duration'), duration === null ? '' : formatDuration(duration, this.locale));
        add(this.getLocaleString('model'), span.model || '');
        add(this.getLocaleString('provider'), span.provider || '');
        if (this.showTokens) {
            const has: (value: number) => boolean = (value: number): boolean => typeof value === 'number';
            add(this.getLocaleString('inputTokens'), has(span.inputTokens) ? this.formatCount(span.inputTokens) : '');
            add(this.getLocaleString('outputTokens'), has(span.outputTokens) ? this.formatCount(span.outputTokens) : '');
            add(this.getLocaleString('totalTokens'), has(span.inputTokens) || has(span.outputTokens) ?
                this.formatCount((span.inputTokens || 0) + (span.outputTokens || 0)) : '');
        }
        if (this.showCost) {
            add(this.getLocaleString('cost'), typeof span.cost === 'number' ? this.formatCost(span.cost) : '');
        }
        add(this.getLocaleString('agent'), span.agentName || '');
        wrap.appendChild(list);
        const related: HTMLElement = this.relatedSpans(span);
        if (related) {
            wrap.appendChild(related);
        }
        const kind: AgentTraceSpanKind = normalizeKind(span.kind);
        if (kind === 'Handoff' && (span.agentName || span.targetAgentName)) {
            wrap.appendChild(el('div', {
                className: 'e-agenttrace-detail-handoff', text: (span.agentName || '') + ' → ' + (span.targetAgentName || '')
            }));
        }
        if (kind === 'Approval' && (span.approval || span.approvedBy)) {
            const decision: string = span.approval ? this.getLocaleString('approval' + span.approval) : '';
            wrap.appendChild(el('div', {
                className: 'e-agenttrace-detail-approval',
                text: [decision, span.approvedBy ? this.getLocaleString('approvedBy').replace('{0}', span.approvedBy) : '']
                    .filter((part: string): boolean => !!part).join(' · ')
            }));
        }
        return wrap;
    }

    private updateTiming(): void {
        const span: AgentTraceSpanLike = this.selectedSpan();
        if (!this.timingEl || !span) {
            return;
        }
        const duration: number = this.durationOf(span);
        const offset: number = typeof span.startTime === 'number' ? Math.max(0, span.startTime - this.bounds.start) : 0;
        const text: string = this.getLocaleString('startsAt').replace('{0}', formatDuration(offset, this.locale))
            .replace('{1}', duration === null ? '' : formatDuration(duration, this.locale));
        if (this.timingEl.textContent !== text) {
            this.timingEl.textContent = text;
        }
    }

    // ---- live ----

    private updateTimer(): void {
        const run: boolean = !!this.live && this.hasOpen();
        if (run && !this.timerId) {
            this.timerId = window.setInterval((): void => this.tick(), TICK_MS);
        } else if (!run) {
            this.stopTimer();
        }
    }

    private stopTimer(): void {
        if (this.timerId) {
            window.clearInterval(this.timerId);
            this.timerId = 0;
        }
    }

    private tick(): void {
        if (!this.live || !this.headerEl) {
            this.stopTimer();
            return;
        }
        const before: number = this.bounds.end;
        this.nowMs = Date.now();
        this.totals = traceTotals(this.redacted, this.nowMs);
        this.bounds = this.windowBounds(this.nowMs);
        if (this.durationValueEl) {
            this.durationValueEl.textContent = formatDuration(this.totals.durationMs, this.locale);
        }
        if (this.bounds.end !== before) {
            this.update();
            return;
        }
        this.updateNow();
        this.rowsEl.querySelectorAll('.e-agenttrace-row[data-open="true"]').forEach((row: Element): void => {
            const node: AgentTraceNode = this.nodeFor(row.getAttribute('data-id'));
            if (node) {
                this.patchTimeline(row as HTMLElement, node.span);
            }
        });
        this.updateTiming();
    }

    // ---- size ----

    private observeSize(): void {
        const observer: { new (callback: () => void): SizeObserver } = (window as unknown as {
            ResizeObserver: { new (callback: () => void): SizeObserver }
        }).ResizeObserver;
        if (observer) {
            this.resizeObserver = new observer((): void => this.readSize());
            this.resizeObserver.observe(this.element);
        }
        if (window.matchMedia) {
            this.coarseQuery = window.matchMedia('(pointer: coarse)');
            this.onCoarseChange = (): void => this.readSize();
            if (this.coarseQuery.addEventListener) {
                this.coarseQuery.addEventListener('change', this.onCoarseChange);
            } else if (this.coarseQuery.addListener) {
                this.coarseQuery.addListener(this.onCoarseChange);
            }
        }
        this.readSize();
    }

    private unobserveCoarse(): void {
        if (this.coarseQuery && this.onCoarseChange) {
            if (this.coarseQuery.removeEventListener) {
                this.coarseQuery.removeEventListener('change', this.onCoarseChange);
            } else if (this.coarseQuery.removeListener) {
                this.coarseQuery.removeListener(this.onCoarseChange);
            }
        }
        this.coarseQuery = null;
        this.onCoarseChange = null;
    }

    private readSize(): void {
        if (!this.element || !this.headerEl) {
            return;
        }
        const style: CSSStyleDeclaration = window.getComputedStyle(this.element);
        const narrow: number = this.readToken(style, '--e-agenttrace-narrow', DEFAULT_NARROW);
        const medium: number = this.readToken(style, '--e-agenttrace-medium', DEFAULT_MEDIUM);
        // Measure the border box so the breakpoints match the width the host gives the control, whatever its border.
        const width: number = this.element.offsetWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
        const size: string = width <= narrow ? 'narrow' : (width <= medium ? 'medium' : 'wide');
        const coarse: boolean = !!(this.coarseQuery && this.coarseQuery.matches);
        const height: string = style.getPropertyValue('--e-agenttrace-height').trim();
        this.setState({ fixedheight: height && height !== 'auto' ? true : null });
        if (size === this.size && coarse === this.coarse) {
            return;
        }
        this.size = size;
        this.coarse = coarse;
        this.configSig = '';
        this.rowSigs = {};
        this.update();
    }

    private readToken(style: CSSStyleDeclaration, name: string, fallback: number): number {
        const value: number = parseFloat(style.getPropertyValue(name));
        return isNaN(value) ? fallback : value;
    }

    private stateFlags(): { [name: string]: unknown } {
        return {
            status: this.redacted ? traceStatus(this.redacted) : 'Queued', live: !!this.live, selected: this.selectedSpanId || '',
            expanded: !!this.expanded, filtered: this.filterResult ? this.filterResult.active : false, size: this.size
        };
    }

    private actionMap(): { [name: string]: Function } {
        return {
            select: (id: string): void => this.requestSelect(id, true),
            expand: (id: string): void => this.setSpanExpanded(id, true, true),
            collapse: (id: string): void => this.setSpanExpanded(id, false, true),
            toggle: (id: string): void => {
                const node: AgentTraceNode = this.nodeFor(id);
                if (node && node.children.length) {
                    this.setSpanExpanded(id, !this.isOpenNode(node), true);
                }
            },
            expandAll: (): void => this.raiseExpand('', true, null, true),
            collapseAll: (): void => this.raiseExpand('', false, [], true),
            nextError: (): void => this.goToError(1, true),
            closeDetail: (): void => this.requestSelect('', true)
        };
    }

    private spanData(span: AgentTraceSpanLike, node: AgentTraceNode): { [name: string]: unknown } {
        const copy: { [name: string]: unknown } = {};
        Object.keys(span).forEach((name: string): void => {
            copy[name as string] = (span as { [name: string]: unknown })[name as string];
        });
        const geometry: BarGeometry = barGeometry(span, this.bounds, this.nowMs);
        copy.depth = node ? node.depth : 0;
        copy.durationMs = this.durationOf(span);
        copy.offsetPercent = geometry.offset;
        copy.spanPercent = geometry.width;
        copy.hasChildren = !!node && node.children.length > 0;
        return copy;
    }

    private spanContext(node: AgentTraceNode): PrimitiveTemplateContext {
        return { data: this.spanData(node.span, node), state: this.stateFlags(), actions: this.actionMap() };
    }

    private detailContext(span: AgentTraceSpanLike): PrimitiveTemplateContext {
        const data: { [name: string]: unknown } = this.spanData(span, this.nodeFor(span.id));
        data.startOffsetMs = typeof span.startTime === 'number' ? Math.max(0, span.startTime - this.bounds.start) : 0;
        return { data: data, state: this.stateFlags(), actions: this.actionMap() };
    }

    private releaseTextHost(id: string): void {
        const host: HTMLElement = this.textHosts[id as string];
        if (host) {
            this.renderRegion(host, null, { data: {}, state: {}, actions: {} }, 'spanTemplate', (): void => undefined);
            delete this.textHosts[id as string];
        }
    }

    // ---- EJ2 controls, motion, tooltip, skeleton ----

    private track<T extends { destroy(): void; isDestroyed?: boolean }>(control: T): T {
        this.ej2Controls = this.ej2Controls.filter((item: { destroy(): void; isDestroyed?: boolean }): boolean => !item.isDestroyed);
        this.ej2Controls.push(control);
        return control;
    }

    private reduced(): boolean {
        return !!this.reduceQuery && this.reduceQuery.matches;
    }

    private motionMs(): number {
        if (this.reduced() || !this.element) {
            return 0;
        }
        const style: CSSStyleDeclaration = window.getComputedStyle(this.element);
        const raw: string = (style.getPropertyValue('--e-agenttrace-motion-duration') ||
            style.getPropertyValue('--e-primitive-motion-duration') || '').trim();
        const value: number = parseFloat(raw);
        if (isNaN(value)) {
            return DEFAULT_MOTION;
        }
        return /ms$/.test(raw) ? value : (/s$/.test(raw) ? value * 1000 : value);
    }

    private fadeIn(): { effect: 'FadeIn' | 'None'; duration: number } {
        const ms: number = this.motionMs();
        return ms > 0 ? { effect: 'FadeIn', duration: Math.round(ms * 0.75) } : { effect: 'None', duration: 0 };
    }

    private observeMotion(): void {
        if (!window.matchMedia) {
            return;
        }
        this.reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)') as AgentTracePrimitive['reduceQuery'];
        this.onMotionChange = (): void => {
            if (!this.headerEl) {
                return;
            }
            this.destroyTooltip();
            this.createTooltip();
            this.destroySkeletons();
            this.detailKey = '';
            this.update();
        };
        if (this.reduceQuery.addEventListener) {
            this.reduceQuery.addEventListener('change', this.onMotionChange);
        } else if (this.reduceQuery.addListener) {
            this.reduceQuery.addListener(this.onMotionChange);
        }
    }

    private unobserveMotion(): void {
        if (this.reduceQuery && this.onMotionChange) {
            if (this.reduceQuery.removeEventListener) {
                this.reduceQuery.removeEventListener('change', this.onMotionChange);
            } else if (this.reduceQuery.removeListener) {
                this.reduceQuery.removeListener(this.onMotionChange);
            }
        }
        this.reduceQuery = null;
        this.onMotionChange = null;
    }

    private play(target: HTMLElement, start: () => void, stop: () => void, animationName: string): void {
        start();
        const seconds: number = parseFloat(window.getComputedStyle(target).animationDuration) || 0;
        if (seconds <= 0) {
            stop();
            return;
        }
        const done: (event: AnimationEvent) => void = (event: AnimationEvent): void => {
            if (event.target !== target || (animationName && event.animationName !== animationName)) {
                return;
            }
            target.removeEventListener('animationend', done);
            stop();
        };
        target.addEventListener('animationend', done);
    }

    private enterRow(wrap: HTMLElement, row: HTMLElement, position: number, isNew: boolean): void {
        setTokens(wrap, { '--e-agenttrace-enter-index': String(Math.min(position, 4)) });
        this.effects.push((): void => {
            this.play(wrap, (): void => wrap.classList.add('e-agenttrace-row-enter'),
                      (): void => wrap.classList.remove('e-agenttrace-row-enter'), 'e-agenttrace-row-in');
            if (isNew && this.live) {
                this.flashRow(row);
            }
        });
    }

    private flashRow(row: HTMLElement): void {
        this.play(row, (): void => row.classList.add('e-primitive-flash'),
                  (): void => row.classList.remove('e-primitive-flash'), 'e-primitive-flash');
    }

    private leaveRow(row: HTMLElement, animate: boolean): void {
        if (!row.parentNode) {
            return;
        }
        const remove: () => void = (): void => {
            if (row.parentNode) {
                row.parentNode.removeChild(row);
            }
        };
        if (!animate) {
            remove();
            return;
        }
        row.setAttribute('aria-hidden', 'true');
        this.play(row, (): void => row.classList.add('e-agenttrace-row-leave'), remove, 'e-agenttrace-row-out');
    }

    private createTooltip(): void {
        if (this.tooltip || !this.gridEl || !window.matchMedia || !window.matchMedia('(pointer: fine)').matches) {
            return;
        }
        const fade: { effect: 'FadeIn' | 'None'; duration: number } = this.fadeIn();
        const out: { effect: 'FadeOut' | 'None'; duration: number } = fade.effect === 'None' ?
            { effect: 'None', duration: 0 } : { effect: 'FadeOut', duration: fade.duration };
        this.tooltip = this.track(new Tooltip({
            target: '.e-agenttrace-bar, [data-truncated="true"]', opensOn: 'Hover Focus', windowCollision: true,
            enableRtl: this.enableRtl, locale: this.locale, animation: { open: fade, close: out },
            beforeRender: (args: TooltipEventArgs): void => this.fillTooltip(args)
        }));
        this.tooltip.appendTo(this.gridEl);
    }

    private destroyTooltip(): void {
        if (this.tooltip) {
            this.tooltip.destroy();
            this.tooltip = null;
        }
    }

    private fillTooltip(args: TooltipEventArgs): void {
        const target: HTMLElement = args.target as HTMLElement;
        const rowEl: HTMLElement = target.closest('.e-agenttrace-row') as HTMLElement;
        const node: AgentTraceNode = rowEl ? this.nodeFor(rowEl.getAttribute('data-id')) : null;
        if (!node) {
            args.cancel = true;
            return;
        }
        let text: string;
        if (target.classList.contains('e-agenttrace-bar')) {
            const duration: number = this.durationOf(node.span);
            text = (node.span.name || '') + (duration === null ? '' : ' · ' + formatDuration(duration, this.locale));
        } else {
            text = target.textContent;
        }
        if (!text) {
            args.cancel = true;
            return;
        }
        this.tooltip.content = el('span', { text: text });
    }

    private markTruncated(): void {
        if (!this.tooltip) {
            return;
        }
        this.rowsEl.querySelectorAll('.e-agenttrace-name, .e-agenttrace-meta').forEach((node: Element): void => {
            const cut: boolean = (node as HTMLElement).scrollWidth > (node as HTMLElement).clientWidth + 1;
            if (cut) {
                node.setAttribute('data-truncated', 'true');
            } else {
                node.removeAttribute('data-truncated');
            }
        });
    }

    private renderProgress(): void {
        const show: boolean = !!this.loading && this.hasSpans();
        if (show && !this.progressEl) {
            this.progressEl = el('div', { className: 'e-agenttrace-progress', attrs: { 'aria-hidden': 'true' } });
            this.bodyEl.insertBefore(this.progressEl, this.bodyEl.firstChild);
        } else if (!show && this.progressEl) {
            if (this.progressEl.parentNode) {
                this.progressEl.parentNode.removeChild(this.progressEl);
            }
            this.progressEl = null;
        }
    }

    private renderSkeletons(): void {
        if (this.skeletonEl) {
            return;
        }
        const shimmer: string = this.reduced() ? 'None' : 'Wave';
        this.skeletonEl = el('div', { className: 'e-agenttrace-skeletons', attrs: { 'aria-hidden': 'true' } });
        const parts: { name: string; width: string; height: string }[] = [
            { name: 'icon', width: '20px', height: '20px' }, { name: 'name', width: '40%', height: '12px' },
            { name: 'bar', width: '30%', height: '12px' }
        ];
        for (let i: number = 0; i < SKELETON_ROWS; i++) {
            const line: HTMLElement = el('div', { className: 'e-agenttrace-skeleton' });
            parts.forEach((part: { name: string; width: string; height: string }): void => {
                const host: HTMLElement = el('span', { className: 'e-agenttrace-skeleton-' + part.name });
                line.appendChild(host);
                const skeleton: Skeleton = this.track(new Skeleton({
                    shape: 'Rectangle', width: part.width, height: part.height, shimmerEffect: shimmer, enableRtl: this.enableRtl,
                    locale: this.locale
                }));
                skeleton.appendTo(host);
                this.skeletons.push(skeleton);
            });
            this.skeletonEl.appendChild(line);
        }
        this.bodyEl.appendChild(this.skeletonEl);
    }

    private destroySkeletons(): void {
        this.skeletons.forEach((skeleton: Skeleton): void => {
            if (!skeleton.isDestroyed) {
                skeleton.destroy();
            }
        });
        this.skeletons = [];
        if (this.skeletonEl && this.skeletonEl.parentNode) {
            this.skeletonEl.parentNode.removeChild(this.skeletonEl);
        }
        this.skeletonEl = null;
    }
}
