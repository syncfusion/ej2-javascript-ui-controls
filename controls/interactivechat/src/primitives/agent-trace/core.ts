import { ApprovalState, ExecutionStatus } from '../common/status';
import { RedactionSettings, redactSecretsInText, redactValue } from '../common/redact';
import { formatDuration } from '../common/format';

/**
 * DOM-free core of the AgentTrace primitive: the span tree, waterfall geometry, ruler, totals, filters,
 * OpenTelemetry mapping and redaction. The control renders what these functions return; it does not re-implement them.
 */

/**
 * Kind of a span.
 * ```props
 * Model :- An LLM call.
 * Tool :- A tool or function invocation.
 * Retrieval :- A search, vector or document lookup.
 * Handoff :- Control passed to another agent.
 * Approval :- A human decision gate.
 * Agent :- An agent run that contains other spans.
 * Custom :- Anything else.
 * ```
 */
export type AgentTraceSpanKind = 'Model' | 'Tool' | 'Retrieval' | 'Handoff' | 'Approval' | 'Agent' | 'Custom';

/**
 * Every `AgentTraceSpanKind`, in filter-chip order.
 */
export const AGENT_TRACE_KINDS: AgentTraceSpanKind[] = ['Model', 'Tool', 'Retrieval', 'Handoff', 'Approval', 'Agent', 'Custom'];

/**
 * Statuses that count as open (the span has not ended).
 */
export const OPEN_STATUSES: ExecutionStatus[] = ['Queued', 'Running', 'Waiting', 'Paused'];

/**
 * Minimum bar width, as a percentage of the time window, so a zero-length span stays visible.
 */
export const MIN_BAR_PERCENT: number = 0.5;

/**
 * Fields of a span the core reads. The control's `AgentTraceSpan` model satisfies this shape.
 */
export interface AgentTraceSpanLike {
    id?: string;
    parentId?: string;
    name?: string;
    kind?: string;
    status?: string;
    startTime?: number;
    endTime?: number;
    input?: object | string;
    output?: object | string;
    errorText?: string;
    model?: string;
    provider?: string;
    inputTokens?: number;
    outputTokens?: number;
    cost?: number;
    agentName?: string;
    targetAgentName?: string;
    approval?: ApprovalState;
    approvedBy?: string;
    attributes?: object;
}

/**
 * One node of the span tree.
 */
export interface AgentTraceNode {
    /**
     * The span this node shows. For a duplicate id this is the last span with that id.
     */
    span: AgentTraceSpanLike;
    /**
     * Depth in the tree. Top-level nodes are 0.
     */
    depth: number;
    /**
     * Child nodes, in display order.
     */
    children: AgentTraceNode[];
    /**
     * `true` when this span or any descendant is `Failed`.
     */
    hasError: boolean;
}

/**
 * Result of `buildTree`.
 */
export interface AgentTraceTree {
    /**
     * Top-level nodes, in display order.
     */
    roots: AgentTraceNode[];
    /**
     * Every node in display order (depth-first).
     */
    nodes: AgentTraceNode[];
    /**
     * Ids whose `parentId` is not in the trace. They are shown at the top level, not dropped.
     */
    orphans: string[];
}

/**
 * Start and end of the time window a waterfall is drawn against, in epoch milliseconds.
 */
export interface TraceBounds {
    start: number;
    end: number;
}

/**
 * Position of one bar, as percentages of the time window (0–100).
 */
export interface BarGeometry {
    offset: number;
    width: number;
}

/**
 * One tick of the time ruler.
 */
export interface RulerTick {
    /**
     * Offset from the start of the window, in milliseconds.
     */
    offsetMs: number;
    /**
     * Position as a percentage of the window (0–100).
     */
    percent: number;
    /**
     * Label from `formatDuration`.
     */
    label: string;
}

/**
 * Totals of one trace. Tokens and cost do not double-count a parent whose descendants report their own values.
 */
export interface TraceTotals {
    durationMs: number;
    spanCount: number;
    inputTokens: number;
    outputTokens: number;
    cost: number;
    errorCount: number;
    hasTokens: boolean;
    hasCost: boolean;
}

/**
 * Result of `filterTree`.
 */
export interface TraceFilter {
    /**
     * Ids of spans that match the selected chips.
     */
    match: string[];
    /**
     * Ids of ancestors of matches. They stay visible and dimmed.
     */
    context: string[];
    /**
     * `true` when some but not all chips are selected, so rows are actually hidden.
     */
    active: boolean;
}

/**
 * An OpenTelemetry span, following the GenAI semantic convention. `traceId` is accepted so an export can be passed as is; the mapper ignores it.
 */
export interface OtelSpanLike {
    traceId?: string;
    spanId?: string;
    parentSpanId?: string;
    name?: string;
    startTimeUnixNano?: number | string;
    endTimeUnixNano?: number | string;
    status?: { code?: string; message?: string };
    attributes?: { [key: string]: unknown };
}

const KIND_BY_OPERATION: { [name: string]: AgentTraceSpanKind } = {
    'chat': 'Model',
    'text_completion': 'Model',
    'generate_content': 'Model',
    'embeddings': 'Retrieval',
    'retrieve': 'Retrieval',
    'retrieval': 'Retrieval',
    'execute_tool': 'Tool',
    'tool': 'Tool',
    'invoke_agent': 'Agent',
    'agent': 'Agent',
    'handoff': 'Handoff',
    'create_agent': 'Agent'
};

const MAPPED_ATTRIBUTES: string[] = ['gen_ai.operation.name', 'gen_ai.request.model', 'gen_ai.system',
    'gen_ai.usage.input_tokens', 'gen_ai.usage.output_tokens', 'gen_ai.agent.name', 'gen_ai.tool.name'];

/**
 * Returns a known kind unchanged and `Custom` for any other value.
 *
 * @param {string} kind - The value.
 * @returns {AgentTraceSpanKind} The kind.
 */
export function normalizeKind(kind: string): AgentTraceSpanKind {
    return AGENT_TRACE_KINDS.indexOf(kind as AgentTraceSpanKind) !== -1 ? kind as AgentTraceSpanKind : 'Custom';
}

/**
 * Tells whether a span is still open: no finite `endTime`, or a non-terminal status with no end.
 *
 * @param {AgentTraceSpanLike} span - The span.
 * @returns {boolean} `true` when the span has not ended.
 */
export function isOpenSpan(span: AgentTraceSpanLike): boolean {
    if (!span) {
        return false;
    }
    return typeof span.endTime !== 'number' || !isFinite(span.endTime);
}

/**
 * Returns the span's status, falling back to `Running` for an open span and `Completed` otherwise.
 *
 * @param {AgentTraceSpanLike} span - The span.
 * @returns {ExecutionStatus} The status.
 */
export function spanStatus(span: AgentTraceSpanLike): ExecutionStatus {
    const status: string = span && span.status;
    const known: boolean = !!status && (OPEN_STATUSES.indexOf(status as ExecutionStatus) !== -1 ||
        status === 'Failed' || status === 'Completed' || status === 'Cancelled');
    if (known) {
        return status as ExecutionStatus;
    }
    return isOpenSpan(span) ? 'Running' : 'Completed';
}

/**
 * Tells whether a span failed.
 *
 * @param {AgentTraceSpanLike} span - The span.
 * @returns {boolean} `true` for `Failed`.
 */
export function isFailed(span: AgentTraceSpanLike): boolean {
    return !!span && span.status === 'Failed';
}

/**
 * Builds the span tree. Siblings are ordered by `startTime`, then by input order. A span whose parent is missing
 * becomes a top-level node and is listed in `orphans`. A duplicate id keeps the last span. A cycle is broken at
 * the first repeated id, which is then shown at the top level.
 *
 * @param {AgentTraceSpanLike[]} spans - The flat span list.
 * @returns {AgentTraceTree} The tree.
 */
export function buildTree(spans: AgentTraceSpanLike[]): AgentTraceTree {
    const list: AgentTraceSpanLike[] = spans || [];
    const byId: { [id: string]: AgentTraceSpanLike } = {};
    const order: string[] = [];
    list.forEach((span: AgentTraceSpanLike, index: number): void => {
        const id: string = spanId(span, index);
        if (!Object.prototype.hasOwnProperty.call(byId, id)) {
            order.push(id);
        }
        byId[id as string] = span;
    });
    const childrenOf: { [id: string]: string[] } = {};
    const orphans: string[] = [];
    order.forEach((id: string): void => {
        const parentId: string = byId[id as string].parentId || '';
        if (parentId && Object.prototype.hasOwnProperty.call(byId, parentId) && parentId !== id) {
            (childrenOf[parentId as string] || (childrenOf[parentId as string] = [])).push(id);
        } else {
            if (parentId) {
                orphans.push(id);
            }
        }
    });
    const sortIds: (ids: string[]) => string[] = (ids: string[]): string[] => {
        return ids.slice().sort((left: string, right: string): number => {
            const delta: number = spanStart(byId[left as string]) - spanStart(byId[right as string]);
            return delta || order.indexOf(left) - order.indexOf(right);
        });
    };
    const nodes: AgentTraceNode[] = [];
    const rootIds: string[] = sortIds(order.filter((id: string): boolean => {
        const parentId: string = byId[id as string].parentId || '';
        return !parentId || !Object.prototype.hasOwnProperty.call(byId, parentId) || parentId === id;
    }));
    const cycleBroken: string[] = order.filter((id: string): boolean => {
        const parentId: string = byId[id as string].parentId || '';
        return !!parentId && Object.prototype.hasOwnProperty.call(byId, parentId) && parentId !== id &&
            reaches(id, parentId, childrenOf, []);
    });
    cycleBroken.forEach((id: string): void => {
        if (orphans.indexOf(id) === -1) {
            orphans.push(id);
        }
        if (rootIds.indexOf(id) === -1) {
            rootIds.push(id);
        }
    });
    type Visit = (id: string, depth: number, trail: string[]) => AgentTraceNode;
    const visit: Visit = (id: string, depth: number, trail: string[]): AgentTraceNode => {
        const childIds: string[] = sortIds(childrenOf[id as string] || []).filter((childId: string): boolean => {
            return trail.indexOf(childId) === -1 && cycleBroken.indexOf(childId) === -1;
        });
        const node: AgentTraceNode = { span: byId[id as string], depth: depth, children: [], hasError: isFailed(byId[id as string]) };
        nodes.push(node);
        childIds.forEach((childId: string): void => {
            const child: AgentTraceNode = visit(childId, depth + 1, trail.concat(id));
            node.children.push(child);
            node.hasError = node.hasError || child.hasError;
        });
        return node;
    };
    return { roots: rootIds.map((id: string): AgentTraceNode => visit(id, 0, [])), nodes: nodes, orphans: orphans };
}

/**
 * Tells whether `from` can reach `target` by following children, which means `target` is an ancestor of `from`.
 *
 * @param {string} from - The start id.
 * @param {string} target - The id being looked for.
 * @param {Object} childrenOf - Child ids by parent id.
 * @param {string[]} trail - Ids already visited.
 * @returns {boolean} `true` when `target` is reached.
 */
function reaches(from: string, target: string, childrenOf: { [id: string]: string[] }, trail: string[]): boolean {
    if (trail.indexOf(from) !== -1) {
        return false;
    }
    if (from === target) {
        return trail.length > 0;
    }
    const next: string[] = trail.concat(from);
    return (childrenOf[from as string] || []).some((childId: string): boolean => reaches(childId, target, childrenOf, next));
}

/**
 * Returns the trace window. Open spans end at `now` when it is given, otherwise at their start.
 *
 * @param {AgentTraceSpanLike[]} spans - The spans.
 * @param {number} now - The current time, in epoch milliseconds, used for open spans. Omit it for a static trace.
 * @returns {TraceBounds} The window. Both ends are 0 when there is no span with a start time.
 */
export function traceBounds(spans: AgentTraceSpanLike[], now?: number): TraceBounds {
    let start: number = Infinity;
    let end: number = -Infinity;
    (spans || []).forEach((span: AgentTraceSpanLike): void => {
        const spanStartTime: number = spanStart(span);
        if (!isFinite(spanStartTime)) {
            return;
        }
        const spanEndTime: number = isOpenSpan(span) ? (typeof now === 'number' ? now : spanStartTime) :
            Math.max(spanStartTime, span.endTime as number);
        start = Math.min(start, spanStartTime);
        end = Math.max(end, spanEndTime);
    });
    if (!isFinite(start)) {
        return { start: 0, end: 0 };
    }
    return { start: start, end: Math.max(start, end) };
}

/**
 * Returns a bar's offset and width as percentages of the window. The width is at least `MIN_BAR_PERCENT`.
 * A span that starts outside the window is clamped to it.
 *
 * @param {AgentTraceSpanLike} span - The span.
 * @param {TraceBounds} bounds - The window.
 * @param {number} now - The current time, used for an open span.
 * @returns {BarGeometry} The geometry.
 */
export function barGeometry(span: AgentTraceSpanLike, bounds: TraceBounds, now?: number): BarGeometry {
    const window: number = bounds.end - bounds.start;
    const startTime: number = spanStart(span);
    const endTime: number = isOpenSpan(span) ? (typeof now === 'number' ? now : (isFinite(startTime) ? startTime : bounds.start)) :
        (span.endTime as number);
    if (!isFinite(startTime) || window <= 0) {
        return { offset: 0, width: MIN_BAR_PERCENT };
    }
    const offset: number = roundPercent(clampPercent((startTime - bounds.start) / window * 100));
    const endPercent: number = roundPercent(clampPercent((Math.max(startTime, endTime) - bounds.start) / window * 100));
    const rawWidth: number = endPercent - offset;
    const width: number = Math.min(MIN_BAR_PERCENT < rawWidth ? rawWidth : MIN_BAR_PERCENT, 100 - offset);
    return { offset: roundPercent(offset), width: roundPercent(Math.max(width, MIN_BAR_PERCENT > 100 - offset ? 100 - offset : width)) };
}

/**
 * Returns 4 to 8 ruler ticks at nice steps (1, 2 or 5 × 10ⁿ ms). A zero window gives one tick at 0.
 *
 * @param {number} durationMs - The window length, in milliseconds.
 * @param {number} targetCount - The preferred tick count. Defaults to 6.
 * @param {string} locale - Optional locale for the labels.
 * @returns {RulerTick[]} The ticks, including 0.
 */
export function rulerTicks(durationMs: number, targetCount?: number, locale?: string): RulerTick[] {
    const duration: number = typeof durationMs === 'number' && isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
    const target: number = targetCount && targetCount > 1 ? targetCount : 6;
    if (duration === 0) {
        return [{ offsetMs: 0, percent: 0, label: tickLabel(0, locale) }];
    }
    const rough: number = duration / Math.max(3, Math.min(7, target - 1));
    const magnitude: number = Math.pow(10, Math.floor(Math.log(rough) / Math.LN10));
    const residual: number = rough / magnitude;
    const base: number = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10;
    const candidates: number[] = [1, 2, 5, 10, 20, 50, 100].map((factor: number): number => factor * magnitude)
        .concat([magnitude / 2, magnitude / 5]);
    let step: number = base * magnitude;
    let bestDistance: number = Infinity;
    candidates.forEach((candidate: number): void => {
        if (candidate < 1) {
            return;
        }
        const count: number = Math.floor(duration / candidate);
        const lands: boolean = Math.abs(duration - count * candidate) < 1;
        const distance: number = Math.abs(count - (target - 1)) + (lands ? 0 : 0.5);
        if (count >= 3 && count <= 7 && distance < bestDistance) {
            bestDistance = distance;
            step = candidate;
        }
    });
    if (bestDistance === Infinity) {
        step = Math.max(1, duration);
    }
    const ticks: RulerTick[] = [];
    const last: number = Math.floor(duration / step) * step;
    for (let offset: number = 0; offset <= last + step / 1000 && ticks.length < 8; offset += step) {
        ticks.push({
            offsetMs: Math.round(offset),
            percent: roundPercent(offset / duration * 100),
            label: tickLabel(Math.round(offset), locale)
        });
    }
    return ticks;
}

/**
 * Returns the trace status (design TR-1): `Failed` when any span failed and none is open; `Waiting` when the only
 * open spans are waiting; `Running` when any span is open; `Cancelled` when the first top-level span is cancelled;
 * `Completed` otherwise. An empty trace is `Queued`.
 *
 * @param {AgentTraceSpanLike[]} spans - The spans.
 * @returns {ExecutionStatus} The status.
 */
export function traceStatus(spans: AgentTraceSpanLike[]): ExecutionStatus {
    const list: AgentTraceSpanLike[] = spans || [];
    if (!list.length) {
        return 'Queued';
    }
    const open: AgentTraceSpanLike[] = list.filter(isOpenSpan);
    if (open.length) {
        return open.every((span: AgentTraceSpanLike): boolean => spanStatus(span) === 'Waiting') ? 'Waiting' : 'Running';
    }
    if (list.some(isFailed)) {
        return 'Failed';
    }
    const tree: AgentTraceTree = buildTree(list);
    const root: AgentTraceSpanLike = tree.roots.length ? tree.roots[0].span : list[0];
    return spanStatus(root) === 'Cancelled' ? 'Cancelled' : 'Completed';
}

/**
 * Returns the trace totals. Tokens and cost of a span are counted only when no ancestor of that span also
 * reports them, so an agent span that repeats its children's usage is not counted twice.
 *
 * @param {AgentTraceSpanLike[]} spans - The spans.
 * @param {number} now - The current time, used for the duration of an open span.
 * @returns {TraceTotals} The totals.
 */
export function traceTotals(spans: AgentTraceSpanLike[], now?: number): TraceTotals {
    const tree: AgentTraceTree = buildTree(spans);
    const totals: TraceTotals = {
        durationMs: 0, spanCount: tree.nodes.length, inputTokens: 0, outputTokens: 0, cost: 0, errorCount: 0,
        hasTokens: false, hasCost: false
    };
    const bounds: TraceBounds = traceBounds(spans, now);
    totals.durationMs = bounds.end - bounds.start;
    const covered: (ancestors: AgentTraceNode[], field: 'tokens' | 'cost') => boolean = (ancestors: AgentTraceNode[], field: 'tokens' | 'cost'): boolean => {
        return ancestors.some((ancestor: AgentTraceNode): boolean => hasUsage(ancestor.span, field));
    };
    const walk: (node: AgentTraceNode, ancestors: AgentTraceNode[]) => void = (node: AgentTraceNode, ancestors: AgentTraceNode[]): void => {
        if (isFailed(node.span)) {
            totals.errorCount++;
        }
        if (hasUsage(node.span, 'tokens') && !covered(ancestors, 'tokens')) {
            totals.inputTokens += numberOrZero(node.span.inputTokens);
            totals.outputTokens += numberOrZero(node.span.outputTokens);
            totals.hasTokens = true;
        }
        if (hasUsage(node.span, 'cost') && !covered(ancestors, 'cost')) {
            totals.cost += node.span.cost as number;
            totals.hasCost = true;
        }
        node.children.forEach((child: AgentTraceNode): void => walk(child, ancestors.concat(node)));
    };
    tree.roots.forEach((root: AgentTraceNode): void => walk(root, []));
    return totals;
}

/**
 * Filters the tree by kind and status chips. A span matches when its kind is selected, or the `Failed` chip is
 * selected and it failed, or the `Open` chip is selected and it is open. With no chip selected, or every chip
 * selected, the filter is inactive and every node is a match.
 *
 * @param {AgentTraceNode[]} nodes - The nodes in display order.
 * @param {AgentTraceSpanKind[]} kinds - The selected kind chips. `null` or empty means none.
 * @param {ExecutionStatus[]} statuses - The selected status chips (`Failed`, `Open`).
 * @param {AgentTraceSpanKind[]} presentKinds - The kinds that have a chip. Defaults to every kind.
 * @returns {TraceFilter} The matching and context ids.
 */
export function filterTree(nodes: AgentTraceNode[], kinds: AgentTraceSpanKind[], statuses: string[],
                           presentKinds?: AgentTraceSpanKind[]): TraceFilter {
    const list: AgentTraceNode[] = nodes || [];
    const selectedKinds: AgentTraceSpanKind[] = kinds || [];
    const selectedStatuses: string[] = statuses || [];
    const chips: AgentTraceSpanKind[] = presentKinds || AGENT_TRACE_KINDS;
    const chipCount: number = chips.length + 2;
    const selectedCount: number = selectedKinds.length + selectedStatuses.length;
    const inactive: boolean = selectedCount === 0 || selectedCount >= chipCount;
    const match: string[] = [];
    const matched: { [id: string]: boolean } = {};
    list.forEach((node: AgentTraceNode, index: number): void => {
        const kind: AgentTraceSpanKind = normalizeKind(node.span.kind);
        const hit: boolean = inactive || selectedKinds.indexOf(kind) !== -1 ||
            (selectedStatuses.indexOf('Failed') !== -1 && isFailed(node.span)) ||
            (selectedStatuses.indexOf('Open') !== -1 && isOpenSpan(node.span));
        if (hit) {
            const id: string = spanId(node.span, index);
            match.push(id);
            matched[id as string] = true;
        }
    });
    const context: string[] = [];
    if (!inactive) {
        const parentOf: { [id: string]: string } = {};
        const stack: { id: string; depth: number }[] = [];
        list.forEach((node: AgentTraceNode, index: number): void => {
            while (stack.length && stack[stack.length - 1].depth >= node.depth) {
                stack.pop();
            }
            const id: string = spanId(node.span, index);
            parentOf[id as string] = stack.length ? stack[stack.length - 1].id : '';
            stack.push({ id: id, depth: node.depth });
        });
        const seen: { [id: string]: boolean } = {};
        match.forEach((id: string): void => {
            let parent: string = parentOf[id as string];
            while (parent && !matched[parent as string] && !seen[parent as string]) {
                seen[parent as string] = true;
                context.push(parent);
                parent = parentOf[parent as string];
            }
        });
    }
    return { match: match, context: context, active: !inactive };
}

/**
 * Returns the id of the next `Failed` span in display order after `fromId`, wrapping to the first.
 *
 * @param {AgentTraceNode[]} nodes - The nodes in display order.
 * @param {string} fromId - The id to start after. Empty starts at the first failure.
 * @returns {string} The id, or `''` when no span failed.
 */
export function nextErrorId(nodes: AgentTraceNode[], fromId?: string): string {
    const failed: string[] = (nodes || []).filter((node: AgentTraceNode): boolean => isFailed(node.span))
        .map((node: AgentTraceNode, index: number): string => spanId(node.span, index));
    if (!failed.length) {
        return '';
    }
    const at: number = failed.indexOf(fromId || '');
    return failed[(at + 1) % failed.length];
}

/**
 * Returns a copy of a span with `input`, `output`, `attributes` and `errorText` redacted. The input is not mutated.
 *
 * @param {AgentTraceSpanLike} span - The span.
 * @param {RedactionSettings} settings - Optional redaction settings.
 * @returns {AgentTraceSpanLike} The redacted copy.
 */
export function redactSpan(span: AgentTraceSpanLike, settings?: RedactionSettings): AgentTraceSpanLike {
    const copy: AgentTraceSpanLike = {};
    const source: AgentTraceSpanLike = span || {};
    Object.keys(source).forEach((key: string): void => {
        (copy as { [name: string]: unknown })[key as string] = (source as { [name: string]: unknown })[key as string];
    });
    copy.input = redactValue(source.input, settings) as object | string;
    copy.output = redactValue(source.output, settings) as object | string;
    copy.attributes = redactValue(source.attributes, settings) as object;
    if (typeof source.errorText === 'string') {
        copy.errorText = redactSecretsInText(source.errorText, settings && settings.mask);
    }
    return copy;
}

/**
 * Converts OpenTelemetry spans (GenAI semantic convention) into span models. The input is not mutated.
 *
 * @param {OtelSpanLike[]} spans - The OpenTelemetry spans.
 * @returns {AgentTraceSpanLike[]} The mapped spans.
 */
export function fromOtelSpans(spans: OtelSpanLike[]): AgentTraceSpanLike[] {
    return (spans || []).map((span: OtelSpanLike): AgentTraceSpanLike => {
        const attributes: { [key: string]: unknown } = span && span.attributes || {};
        const operation: string = String(attributes['gen_ai.operation.name'] || '').toLowerCase();
        const toolName: string = attributes['gen_ai.tool.name'] as string;
        const end: number = nanoToMs(span && span.endTimeUnixNano);
        const statusCode: string = span && span.status && span.status.code;
        const mapped: AgentTraceSpanLike = {
            id: span && span.spanId || '',
            parentId: span && span.parentSpanId || '',
            name: toolName || (span && span.name) || '',
            kind: KIND_BY_OPERATION[operation as string] || (toolName ? 'Tool' : 'Custom'),
            status: !isFinite(end) ? 'Running' : statusCode === 'ERROR' ? 'Failed' : 'Completed',
            startTime: finiteOrNull(nanoToMs(span && span.startTimeUnixNano)),
            endTime: finiteOrNull(end),
            errorText: span && span.status && span.status.message || '',
            model: attributes['gen_ai.request.model'] as string || '',
            provider: attributes['gen_ai.system'] as string || '',
            inputTokens: numberOrNull(attributes['gen_ai.usage.input_tokens']),
            outputTokens: numberOrNull(attributes['gen_ai.usage.output_tokens']),
            agentName: attributes['gen_ai.agent.name'] as string || ''
        };
        const rest: { [key: string]: unknown } = {};
        Object.keys(attributes).forEach((key: string): void => {
            if (MAPPED_ATTRIBUTES.indexOf(key) === -1) {
                rest[key as string] = attributes[key as string];
            }
        });
        if (Object.keys(rest).length) {
            mapped.attributes = rest;
        }
        return mapped;
    });
}

/**
 * Returns a span id, or a stable fallback for a span that has none.
 *
 * @param {AgentTraceSpanLike} span - The span.
 * @param {number} index - Its position, used only when `id` is empty.
 * @returns {string} The id.
 */
function spanId(span: AgentTraceSpanLike, index: number): string {
    return span && span.id ? span.id : '#' + index;
}

/**
 * Returns a span's start time, or positive infinity when it has none, so it sorts last.
 *
 * @param {AgentTraceSpanLike} span - The span.
 * @returns {number} The start time.
 */
function spanStart(span: AgentTraceSpanLike): number {
    return span && typeof span.startTime === 'number' && isFinite(span.startTime) ? span.startTime : Infinity;
}

/**
 * Tells whether a span reports token counts or a cost.
 *
 * @param {AgentTraceSpanLike} span - The span.
 * @param {string} field - `tokens` or `cost`.
 * @returns {boolean} The result.
 */
function hasUsage(span: AgentTraceSpanLike, field: 'tokens' | 'cost'): boolean {
    if (field === 'cost') {
        return typeof span.cost === 'number' && isFinite(span.cost);
    }
    return numberOrNull(span.inputTokens) !== null || numberOrNull(span.outputTokens) !== null;
}

/**
 * Returns a finite number, or 0.
 *
 * @param {number} value - The value.
 * @returns {number} The number.
 */
function numberOrZero(value: number): number {
    return typeof value === 'number' && isFinite(value) ? value : 0;
}

/**
 * Returns a finite number, or null.
 *
 * @param {Object} value - The value.
 * @returns {number} The number, or null.
 */
function numberOrNull(value: unknown): number {
    return typeof value === 'number' && isFinite(value) ? value : null;
}

/**
 * Converts an OpenTelemetry nanosecond timestamp to epoch milliseconds.
 *
 * @param {number | string} value - The timestamp.
 * @returns {number} The milliseconds, or `NaN` when absent.
 */
function nanoToMs(value: number | string): number {
    if (typeof value === 'number' && isFinite(value)) {
        return value / 1e6;
    }
    if (typeof value === 'string' && value && isFinite(Number(value))) {
        return Number(value) / 1e6;
    }
    return NaN;
}

/**
 * Returns a finite number, or null.
 *
 * @param {number} value - The value.
 * @returns {number} The number, or null.
 */
function finiteOrNull(value: number): number {
    return typeof value === 'number' && isFinite(value) ? value : null;
}

/**
 * Clamps a percentage to 0–100.
 *
 * @param {number} value - The percentage.
 * @returns {number} The clamped value.
 */
function clampPercent(value: number): number {
    return Math.min(100, Math.max(0, value));
}

/**
 * Rounds a percentage to 4 decimal places, so custom properties stay stable.
 *
 * @param {number} value - The percentage.
 * @returns {number} The rounded value.
 */
function roundPercent(value: number): number {
    return Math.round(value * 10000) / 10000;
}

/**
 * Labels a ruler offset. Zero reads `0s`, matching the ruler requirement; every other offset uses `formatDuration`.
 *
 * @param {number} offsetMs - The offset, in milliseconds.
 * @param {string} locale - Optional locale.
 * @returns {string} The label.
 */
function tickLabel(offsetMs: number, locale?: string): string {
    return offsetMs === 0 ? '0s' : formatDuration(offsetMs, locale);
}
