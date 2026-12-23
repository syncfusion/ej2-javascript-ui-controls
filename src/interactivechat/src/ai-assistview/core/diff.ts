/**
 * Line diff for the diff view (DiffPart, `kind: 'diff'` tool results and ```diff code blocks).
 * Myers' O((N+M)·D) algorithm; unified patches are parsed instead of diffed.
 */

export type DiffLineKind = 'context' | 'add' | 'del' | 'hunk' | 'skip';

/** One rendered line of a diff. */
export interface DiffLine {
    kind: DiffLineKind;
    text: string;
    /** Line number in the old text (context and removed lines). */
    oldNo?: number;
    /** Line number in the new text (context and added lines). */
    newNo?: number;
    /** Lines hidden by a `skip` row. */
    hidden?: number;
}

/** Added and removed line counts. */
export interface DiffStats {
    added: number;
    removed: number;
}

/** Inputs larger than this (old + new lines) are shown as a full replacement instead of being diffed. */
const MAX_DIFF_LINES: number = 20000;

/**
 * Splits text into lines (any line ending); a final line break does not add an empty line.
 *
 * @param {string} s - Text.
 * @returns {string[]} Lines.
 */
function splitLines(s: string): string[] {
    if (!s) {
        return [];
    }
    const lines: string[] = s.replace(/\r\n?/g, '\n').split('\n');
    if (lines[lines.length - 1] === '') {
        lines.pop();
    }
    return lines;
}

/**
 * Edit script between two line arrays: '=' keep, '-' remove from `a`, '+' add from `b`.
 *
 * @param {string[]} a - Old lines.
 * @param {string[]} b - New lines.
 * @returns {string[]} Operations in order.
 */
function editScript(a: string[], b: string[]): string[] {
    const index: number = a.length;
    const index2: number = b.length;
    if (index + index2 > MAX_DIFF_LINES) {
        return a.map((): string => '-').concat(b.map((): string => '+'));
    }
    const max: number = index + index2;
    const offset: number = max + 1;
    const index4: number[] = new Array(2 * max + 3);
    index4[offset + 1] = 0;
    const trace: number[][] = [];
    let found: boolean = false;
    for (let index5: number = 0; index5 <= max && !found; index5++) {
        trace.push(index4.slice());
        for (let index3: number = -index5; index3 <= index5; index3 += 2) {
            let x: number = index3 === -index5 || (index3 !== index5 && index4[offset + index3 - 1] < index4[offset + index3 + 1])
                ? index4[offset + index3 + 1]
                : index4[offset + index3 - 1] + 1;
            let y: number = x - index3;
            while (x < index && y < index2 && a[x as number] === b[y as number]) {
                x++;
                y++;
            }
            index4[offset + index3] = x;
            if (x >= index && y >= index2) {
                found = true;
                break;
            }
        }
    }
    trace.push(index4.slice());
    // Backtrack from (n, m) to (0, 0) through the saved V arrays.
    const ops: string[] = [];
    let x: number = index;
    let y: number = index2;
    for (let index3: number = trace.length - 2; index3 >= 0; index3--) {
        const vd: number[] = trace[index3 as number];
        const k: number = x - y;
        const prevK: number = k === -index3 || (k !== index3 && vd[offset + k - 1] < vd[offset + k + 1]) ? k + 1 : k - 1;
        const prevX: number = index3 === 0 ? 0 : vd[offset + prevK];
        const prevY: number = prevX - prevK;
        while (x > prevX && y > prevY) {
            ops.push('=');
            x--;
            y--;
        }
        if (index3 > 0) {
            ops.push(x === prevX ? '+' : '-');
        }
        x = prevX;
        y = prevY;
    }
    while (x > 0 && y > 0) {
        ops.push('=');
        x--;
        y--;
    }
    return ops.reverse();
}

/**
 * Line diff of two texts.
 *
 * @param {string} before - Old text.
 * @param {string} after - New text.
 * @returns {DiffLine[]} Every line of both texts, marked as context, added or removed.
 */
export function diffLines(before: string, after: string): DiffLine[] {
    const text2: string[] = splitLines(before);
    const text3: string[] = splitLines(after);
    const out: DiffLine[] = [];
    let index4: number = 0;
    let index5: number = 0;
    for (const op of editScript(text2, text3)) {
        if (op === '=') {
            out.push({ kind: 'context', text: text2[index4 as number], oldNo: index4 + 1, newNo: index5 + 1 });
            index4++;
            index5++;
        } else if (op === '-') {
            out.push({ kind: 'del', text: text2[index4 as number], oldNo: index4 + 1 });
            index4++;
        } else {
            out.push({ kind: 'add', text: text3[index5 as number], newNo: index5 + 1 });
            index5++;
        }
    }
    return out;
}

/**
 * Parses a unified diff (`@@ -a,b +c,d @@` hunks). File headers (`---`, `+++`, `diff`, `index`) are skipped.
 *
 * @param {string} patch - Unified diff text.
 * @returns {DiffLine[]} Lines with hunk headers.
 */
export function parsePatch(patch: string): DiffLine[] {
    const out: DiffLine[] = [];
    // A patch without a hunk header starts at line 1.
    let oldNo: number = 1;
    let newNo: number = 1;
    // File headers come before the first hunk; inside a hunk a line starting with "--" or "++" is a removed or added line.
    let inHunk: boolean = false;
    for (const line of splitLines(patch)) {
        const hunk: RegExpMatchArray = /^@@ -(\d+)(?:,\d+|) \+(\d+)(?:,\d+|) @@(.*)$/.exec(line);
        if (hunk) {
            oldNo = +hunk[1];
            newNo = +hunk[2];
            inHunk = true;
            out.push({ kind: 'hunk', text: line });
        } else if (/^\\ No newline/.test(line) || (!inHunk && /^(--- |\+\+\+ |---$|\+\+\+$|diff |index )/.test(line))) {
            continue;
        } else if (line[0] === '+') {
            out.push({ kind: 'add', text: line.slice(1), newNo: newNo++ });
        } else if (line[0] === '-') {
            out.push({ kind: 'del', text: line.slice(1), oldNo: oldNo++ });
        } else {
            out.push({ kind: 'context', text: line.slice(line[0] === ' ' ? 1 : 0), oldNo: oldNo++, newNo: newNo++ });
        }
    }
    return out;
}

/**
 * Hides long runs of unchanged lines, keeping `context` lines around each change.
 *
 * @param {DiffLine[]} lines - Full diff.
 * @param {number} context - Unchanged lines kept around a change. Default 3.
 * @returns {DiffLine[]} Lines with `skip` rows for the hidden runs.
 */
export function collapseContext(lines: DiffLine[], context?: number): DiffLine[] {
    const keep: number = context === undefined ? 3 : context;
    const changed: boolean[] = lines.map((l: DiffLine): boolean => l.kind !== 'context');
    const near: boolean[] = lines.map((): boolean => false);
    changed.forEach((c: boolean, i: number): void => {
        if (c) {
            for (let index: number = Math.max(0, i - keep); index <= Math.min(lines.length - 1, i + keep); index++) {
                near[index as number] = true;
            }
        }
    });
    const out: DiffLine[] = [];
    let hidden: number = 0;
    lines.forEach((l: DiffLine, i: number): void => {
        if (near[i as number] || l.kind !== 'context') {
            if (hidden) {
                out.push({ kind: 'skip', text: '', hidden: hidden });
                hidden = 0;
            }
            out.push(l);
        } else {
            hidden++;
        }
    });
    if (hidden) {
        out.push({ kind: 'skip', text: '', hidden: hidden });
    }
    return out;
}

/**
 * Added and removed line counts.
 *
 * @param {DiffLine[]} lines - Diff.
 * @returns {DiffStats} Counts.
 */
export function diffStats(lines: DiffLine[]): DiffStats {
    let added: number = 0;
    let removed: number = 0;
    for (const length2 of lines) {
        if (length2.kind === 'add') {
            added++;
        } else if (length2.kind === 'del') {
            removed++;
        }
    }
    return { added: added, removed: removed };
}
