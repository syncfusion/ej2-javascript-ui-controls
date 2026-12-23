/**
 * Diff view (DiffPart and `kind: 'diff'` tool results): unified or split, line numbers, collapsed unchanged runs.
 * Text is set with textContent only.
 */
import { Context } from './context';
import { h, icon, iconButton } from '../dom/util';
import { diffLines, parsePatch, collapseContext, diffStats, DiffLine, DiffStats } from '../core/diff';

/** Data of one diff (a DiffPart or a tool result with `kind: 'diff'`). */
export interface DiffSource {
    before?: string;
    after?: string;
    patch?: string;
}

/**
 * Diff lines of a source: the parsed `patch`, or a line diff of `before` and `after`.
 *
 * @param {DiffSource} d - Source.
 * @returns {DiffLine[]} Lines.
 */
export function linesOf(d: DiffSource): DiffLine[] {
    if (d.patch && d.before === undefined && d.after === undefined) {
        return parsePatch(d.patch);
    }
    return diffLines(d.before || '', d.after || '');
}

/**
 * Added / removed counts as badges (`+3 −1`).
 *
 * @param {Context} ctx - Context.
 * @param {DiffStats} s - Counts.
 * @returns {HTMLElement} Stats element.
 */
export function diffStatsBadge(ctx: Context, s: DiffStats): HTMLElement {
    // The counts are read as text ("3 added, 1 removed"); a plain span's aria-label is not announced.
    return h('span', 'e-assist-diff-stats', null, [
        h('span', null, { 'data-kind': 'add', 'aria-hidden': 'true' }, ['+' + s.added]),
        h('span', null, { 'data-kind': 'del', 'aria-hidden': 'true' }, ['−' + s.removed]),
        h('span', 'e-assist-sr-only', null, [ctx.t('diff.stats', { added: s.added, removed: s.removed })])
    ]);
}

/**
 * Renders one row of the unified view.
 *
 * @param {DiffLine} l - Line.
 * @param {string} expandKey - Key of the expand button of a hidden run.
 * @param {Context} ctx - Context.
 * @returns {HTMLElement} Row.
 */
function lineRow(l: DiffLine, expandKey: string, ctx: Context): HTMLElement {
    if (l.kind === 'skip') {
        return h('button', 'e-assist-diff-skip', { type: 'button', 'data-assist-action': 'diff-expand', 'data-key': expandKey }, [
            icon('chevron-down', 'sm'), ctx.t('diff.hiddenLines', { count: l.hidden || 0 })
        ]);
    }
    if (l.kind === 'hunk') {
        return h('div', 'e-assist-diff-line', { 'data-kind': 'hunk' }, [h('span', 'e-assist-diff-text', null, [l.text])]);
    }
    return h('div', 'e-assist-diff-line', { 'data-kind': l.kind }, [
        h('span', 'e-assist-diff-no', { 'aria-hidden': 'true' }, [l.oldNo !== undefined ? String(l.oldNo) : '']),
        h('span', 'e-assist-diff-no', { 'aria-hidden': 'true' }, [l.newNo !== undefined ? String(l.newNo) : '']),
        h('span', 'e-assist-diff-sign', { 'aria-hidden': 'true' }, [l.kind === 'add' ? '+' : l.kind === 'del' ? '−' : ' ']),
        h('span', 'e-assist-diff-text', null, [l.kind === 'add' ? h('span', 'e-assist-sr-only', null, ['+ ']) :
            l.kind === 'del' ? h('span', 'e-assist-sr-only', null, ['− ']) : null, l.text || ' '])
    ]);
}

/**
 * Renders one side of a row of the split view.
 *
 * @param {DiffLine} l - Line, or null for an empty cell.
 * @param {string} side - `old` or `new`.
 * @returns {HTMLElement} Cell.
 */
function splitCell(l: DiffLine, side: 'old' | 'new'): HTMLElement {
    if (!l) {
        return h('div', 'e-assist-diff-cell', { 'data-kind': 'empty' }, [h('span', 'e-assist-diff-no', { 'aria-hidden': 'true' }),
            h('span', 'e-assist-diff-text', null, [' '])]);
    }
    const no: number = side === 'old' ? l.oldNo : l.newNo;
    return h('div', 'e-assist-diff-cell', { 'data-kind': l.kind }, [
        h('span', 'e-assist-diff-no', { 'aria-hidden': 'true' }, [no !== undefined ? String(no) : '']),
        h('span', 'e-assist-diff-text', null, [l.kind === 'add' ? h('span', 'e-assist-sr-only', null, ['+ ']) :
            l.kind === 'del' ? h('span', 'e-assist-sr-only', null, ['− ']) : null, l.text || ' '])
    ]);
}

/**
 * Split rows: removed lines on the left paired with the added lines that follow them on the right.
 *
 * @param {DiffLine[]} lines - Lines.
 * @param {string} expandKey - UI key of the expand action.
 * @param {Context} ctx - Context.
 * @returns {HTMLElement[]} Rows.
 */
function splitRows(lines: DiffLine[], expandKey: string, ctx: Context): HTMLElement[] {
    const rows: HTMLElement[] = [];
    let index: number = 0;
    while (index < lines.length) {
        const length2: DiffLine = lines[index as number];
        if (length2.kind === 'skip' || length2.kind === 'hunk') {
            rows.push(lineRow(length2, expandKey, ctx));
            index++;
        } else if (length2.kind === 'context') {
            rows.push(h('div', 'e-assist-diff-split-row', null, [splitCell(length2, 'old'), splitCell(length2, 'new')]));
            index++;
        } else {
            const dels: DiffLine[] = [];
            const adds: DiffLine[] = [];
            while (index < lines.length && lines[index as number].kind === 'del') {
                dels.push(lines[index++]);
            }
            while (index < lines.length && lines[index as number].kind === 'add') {
                adds.push(lines[index++]);
            }
            for (let k: number = 0; k < Math.max(dels.length, adds.length); k++) {
                rows.push(h('div', 'e-assist-diff-split-row', null, [splitCell(dels[k as number], 'old'), splitCell(adds[k as number], 'new')]));
            }
        }
    }
    return rows;
}

/**
 * Diff body and toolbar.
 *
 * @param {Context} ctx - Context.
 * @param {DiffSource} d - Source.
 * @param {string} key - UI key (mode and expansion are stored under it).
 * @param {Object} ui - Open flags (`<key>:split`, `<key>:all`).
 * @returns {Object} The diff element, its stats and its toolbar buttons.
 */
export function diffView(ctx: Context, d: DiffSource, key: string, ui: { [key: string]: boolean }):
{ element: HTMLElement; stats: DiffStats; tools: HTMLElement[] } {
    const all: DiffLine[] = linesOf(d);
    const stats: DiffStats = diffStats(all);
    const expanded: boolean = !!ui[key + ':all'];
    const split: boolean = !!ui[key + ':split'];
    const lines: DiffLine[] = expanded || all.some((l: DiffLine): boolean => l.kind === 'hunk') ? all : collapseContext(all, 3);
    const body: HTMLElement = h('div', 'e-assist-diff-body', { 'data-mode': split ? 'split' : 'unified', tabindex: '0', role: 'region', 'data-key': key,
        'aria-label': ctx.t('diff.changes') }, split ? splitRows(lines, key, ctx) : lines.map((l: DiffLine): HTMLElement => lineRow(l, key, ctx)));
    const mode: HTMLElement = h('span', 'e-assist-segmented', { role: 'group', 'aria-label': ctx.t('diff.changes') }, [
        h('button', null, { type: 'button', 'data-assist-action': 'diff-mode', 'data-key': key, 'data-mode': 'unified', 'aria-pressed': String(!split) },
          [ctx.t('diff.unified')]),
        h('button', null, { type: 'button', 'data-assist-action': 'diff-mode', 'data-key': key, 'data-mode': 'split', 'aria-pressed': String(split) },
          [ctx.t('diff.split')])
    ]);
    const tools: HTMLElement[] = [mode];
    if (d.after !== undefined) {
        tools.push(iconButton('copy', ctx.t('diff.copy'), { 'data-assist-action': 'diff-copy', 'data-key': key }, 'e-assist-icon-sm'));
    }
    return { element: body, stats: stats, tools: tools };
}
