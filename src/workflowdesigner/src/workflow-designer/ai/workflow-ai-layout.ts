import { WorkflowDefinition } from '../models/workflow-definition';
import { WorkflowStep } from '../models/workflow-step';
import { PortResolver } from '../mapping/port-resolver';
import { NODE_CARD_SIZE } from '../rendering/node-size';

/**
 * Safety-net layout for generated workflows. The model places the steps; this only runs when its positions are
 * still missing or overlapping after the internal corrections, so the canvas never receives stacked nodes. It
 * depends only on the graph structure, so the same workflow always gets the same positions.
 *
 * Columns come from the longest forward path (merge steps land after the deepest branch). Within a column the
 * first output of a step continues on the step's own row and every further output opens a new lane below,
 * which keeps sibling branches apart and keeps branch connectors off unrelated nodes. Loop bodies get their
 * own lane with extra clearance for the loop-back connector. `position` is the node centre.
 *
 * @private
 */

/** Clear horizontal space between neighbouring node boundaries. */
const GAP_X: number = 120;
/** Clear vertical space between lanes. */
const GAP_Y: number = 70;
/** Extra space above a loop-body lane for the loop-back connector. */
const LOOP_CLEARANCE: number = 50;
const ORIGIN_X: number = 80;
const ORIGIN_Y: number = 100;

interface Edge {
    port: string;
    target: string;
    index: number;
}

function positive(value: unknown): number {
    return typeof value === 'number' && isFinite(value) && value > 0 ? value : 0;
}

/**
 * The bounds the designer gives a node: the step's own size when set, otherwise the standard card (Switch grows
 * with its branches).
 *
 * @param {WorkflowStep} step The step.
 * @returns {Object} Node width and height.
 * @private
 */
export function layoutNodeSize(step: WorkflowStep): { width: number; height: number } {
    if (step.stepType === 'Switch') {
        return { width: NODE_CARD_SIZE, height: PortResolver.getSwitchNodeHeight(step) };
    }
    return {
        width: positive(step.size && step.size.width) || NODE_CARD_SIZE,
        height: positive(step.size && step.size.height) || NODE_CARD_SIZE
    };
}

function portOrder(step: WorkflowStep): string[] {
    const ports: string[] = PortResolver.getOutputPorts(step);
    if (step.stepType === 'Loop') {
        // The completion route continues the main row; the body gets its own lane.
        return ['done', 'loop'].concat(ports.filter((port: string) => port !== 'done' && port !== 'loop'));
    }
    return ports;
}

/**
 * Assigns `position` to every step.
 *
 * @param {WorkflowDefinition} definition A validated definition, updated in place.
 * @returns {void}
 * @private
 */
export function layoutWorkflow(definition: WorkflowDefinition): void {
    const steps: WorkflowStep[] = definition.workflowSteps || [];
    const byId: { [id: string]: WorkflowStep } = Object.create(null);
    steps.forEach((step: WorkflowStep) => { byId[step.id as string] = step; });

    const outgoing: { [id: string]: Edge[] } = Object.create(null);
    steps.forEach((step: WorkflowStep) => { outgoing[step.id as string] = []; });
    (definition.workflowConnections || []).forEach((connection: {
        sourceStepId?: string;
        targetStepId?: string;
        sourcePort?: string;
    }, index: number) => {
        const source: string = connection.sourceStepId || '';
        const target: string = connection.targetStepId || '';
        if (byId[`${source}`] && byId[`${target}`] && source !== target) {
            outgoing[`${source}`].push({ port: connection.sourcePort || 'output', target, index });
        }
    });
    steps.forEach((step: WorkflowStep) => {
        const order: string[] = portOrder(step);
        const rank: (edge: Edge) => number = (edge: Edge): number => {
            const at: number = order.indexOf(edge.port);
            return at === -1 ? order.length : at;
        };
        outgoing[step.id as string].sort((a: Edge, b: Edge) => rank(a) - rank(b) || a.index - b.index);
    });

    const roots: WorkflowStep[] = steps.filter((step: WorkflowStep) => PortResolver.isTrigger(step.stepType));

    // 1. Back edges: an edge into a step that is still on the DFS stack closes a cycle (the Loop-back route).
    const state: { [id: string]: number } = Object.create(null);
    const back: { [key: string]: boolean } = Object.create(null);
    const markBack: (id: string) => void = (id: string): void => {
        state[`${id}`] = 1;
        outgoing[`${id}`].forEach((edge: Edge) => {
            if (state[edge.target] === 1) {
                back[id + '>' + edge.index] = true;
            } else if (!state[edge.target]) {
                markBack(edge.target);
            }
        });
        state[`${id}`] = 2;
    };
    roots.forEach((root: WorkflowStep) => { if (!state[root.id as string]) { markBack(root.id as string); } });
    steps.forEach((step: WorkflowStep) => { if (!state[step.id as string]) { markBack(step.id as string); } });

    // 2. Forward graph, in-degrees and columns (longest forward path).
    const forward: { [id: string]: Edge[] } = Object.create(null);
    const preds: { [id: string]: string[] } = Object.create(null);
    steps.forEach((step: WorkflowStep) => { forward[step.id as string] = []; preds[step.id as string] = []; });
    steps.forEach((step: WorkflowStep) => {
        const id: string = step.id as string;
        outgoing[`${id}`].forEach((edge: Edge) => {
            // Back edges and repeated source->target pairs add no ordering constraint.
            if (!back[id + '>' + edge.index] && preds[`${edge.target}`].indexOf(id) === -1) {
                forward[`${id}`].push(edge);
                preds[`${edge.target}`].push(id);
            }
        });
    });
    const column: { [id: string]: number } = Object.create(null);
    const pending: { [id: string]: number } = Object.create(null);
    const queue: string[] = [];
    steps.forEach((step: WorkflowStep) => {
        const id: string = step.id as string;
        pending[`${id}`] = preds[`${id}`].length;
        column[`${id}`] = 0;
        if (!pending[`${id}`]) { queue.push(id); }
    });
    while (queue.length) {
        const id: string = queue.shift() as string;
        forward[`${id}`].forEach((edge: Edge) => {
            column[`${edge.target}`] = Math.max(column[`${edge.target}`], column[`${id}`] + 1);
            pending[edge.target]--;
            if (pending[edge.target] === 0) { queue.push(edge.target); }
        });
    }

    // 3. Rows: depth-first so every branch reserves its lane before its later siblings.
    const row: { [id: string]: number } = Object.create(null);
    const taken: { [cell: string]: boolean } = Object.create(null);
    const rowReach: { [row: string]: number } = {};
    const clearance: { [row: string]: number } = {};
    const waiting: { [id: string]: number } = Object.create(null);
    steps.forEach((step: WorkflowStep) => { waiting[step.id as string] = preds[step.id as string].length; });
    const freeRow: (from: number, col: number) => number = (from: number, col: number): number => {
        let candidate: number = from;
        while (taken[candidate + ':' + col] || (rowReach[`${candidate}`] !== undefined && rowReach[`${candidate}`] >= col)) {
            candidate++;
        }
        return candidate;
    };
    let lastRow: number = -1;
    const place: (id: string, at: number) => void = (id: string, at: number): void => {
        row[`${id}`] = at;
        taken[at + ':' + column[`${id}`]] = true;
        rowReach[`${at}`] = Math.max(rowReach[`${at}`] === undefined ? 0 : rowReach[`${at}`], column[`${id}`]);
        lastRow = Math.max(lastRow, at);
        const isLoop: boolean = byId[`${id}`].stepType === 'Loop';
        forward[`${id}`].forEach((edge: Edge, index: number) => {
            waiting[`${edge.target}`]--;
            if (waiting[`${edge.target}`] > 0 || row[`${edge.target}`] !== undefined) {
                return;
            }
            const parents: string[] = preds[`${edge.target}`];
            let start: number;
            if (parents.length > 1) {
                start = Math.min.apply(null, parents.map((parent: string) => row[`${parent}`]));
            } else {
                start = index === 0 ? at : at + 1;
            }
            const target: number = freeRow(start, column[`${edge.target}`]);
            if (isLoop && edge.port === 'loop' && target > at) {
                clearance[`${target}`] = LOOP_CLEARANCE;
            }
            place(edge.target, target);
        });
    };
    const startFrom: (step: WorkflowStep) => void = (step: WorkflowStep): void => {
        if (row[step.id as string] === undefined) {
            place(step.id as string, lastRow + 1);
        }
    };
    roots.forEach(startFrom);
    // Anything not reachable from a trigger (never expected after validation) is stacked below, in order.
    steps.filter((step: WorkflowStep) => !preds[step.id as string].length).forEach(startFrom);
    steps.forEach(startFrom);

    // 4. Coordinates from the real node sizes.
    const colWidth: { [col: string]: number } = {};
    const rowHeight: { [row: string]: number } = {};
    let lastColumn: number = -1;
    steps.forEach((step: WorkflowStep) => {
        const size: { width: number; height: number } = layoutNodeSize(step);
        const c: number = column[step.id as string];
        const r: number = row[step.id as string];
        lastColumn = Math.max(lastColumn, c);
        colWidth[`${c}`] = Math.max(colWidth[`${c}`] || 0, size.width);
        rowHeight[`${r}`] = Math.max(rowHeight[`${r}`] || 0, size.height);
    });
    const colLeft: { [col: string]: number } = {};
    for (let c: number = 0; c <= lastColumn; c++) {
        colLeft[`${c}`] = c === 0 ? ORIGIN_X : colLeft[`${c - 1}`] + (colWidth[`${c - 1}`] || 0) + GAP_X;
    }
    const rowTop: { [row: string]: number } = {};
    for (let r: number = 0; r <= lastRow; r++) {
        rowTop[`${r}`] = r === 0 ? ORIGIN_Y : rowTop[`${r - 1}`] + (rowHeight[`${r - 1}`] || 0) + GAP_Y + (clearance[`${r}`] || 0);
    }
    steps.forEach((step: WorkflowStep) => {
        const c: number = column[step.id as string];
        const r: number = row[step.id as string];
        step.position = {
            x: Math.round(colLeft[`${c}`] + colWidth[`${c}`] / 2),
            y: Math.round(rowTop[`${r}`] + (rowHeight[`${r}`] || 0) / 2)
        };
    });
}
