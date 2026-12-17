/**
 * Text-only line diff shared by the primitives: a pure `diffLines` and a DOM `renderDiff`. No HTML is ever parsed.
 */

/**
 * Kind of a diff line.
 * ```props
 * add :- The line exists only in the new text.
 * del :- The line exists only in the old text.
 * same :- The line is unchanged.
 * ```
 */
export type DiffLineType = 'add' | 'del' | 'same';

/**
 * One line of a diff.
 */
export interface DiffLine {
    /**
     * The kind of line.
     */
    type: DiffLineType;
    /**
     * The line text, without the line break.
     */
    text: string;
    /**
     * The 1-based line number in the old text, or `null` for an added line.
     */
    oldNo: number;
    /**
     * The 1-based line number in the new text, or `null` for a removed line.
     */
    newNo: number;
}

/**
 * Result of `diffLines`.
 */
export interface DiffResult {
    /**
     * The line sequence.
     */
    lines: DiffLine[];
    /**
     * The number of added lines.
     */
    added: number;
    /**
     * The number of removed lines.
     */
    removed: number;
    /**
     * `true` when an input was longer than `maxLines`, so the diff is a whole-file replacement.
     */
    truncated: boolean;
}

/**
 * Options of `diffLines`.
 */
export interface DiffOptions {
    /**
     * Maximum number of lines per input before the diff falls back to a whole-file replacement. Default `2000`.
     */
    maxLines?: number;
}

/**
 * One file passed to `renderDiff`.
 */
export interface DiffFile {
    /**
     * The file path, shown in the file header and used as the region label.
     */
    path: string;
    /**
     * The old text.
     */
    before: string;
    /**
     * The new text.
     */
    after: string;
}

/**
 * Options of `renderDiff`.
 */
export interface DiffRenderOptions {
    /**
     * Unchanged lines kept around each change. Runs of unchanged lines longer than `2 * context` collapse into a button.
     * Default `3`.
     */
    context?: number;
    /**
     * Maximum number of lines per input (see `DiffOptions.maxLines`). Default `2000`.
     */
    maxLines?: number;
    /**
     * Localizes a UI string by key (`added`, `removed`, `unchangedLines` with `{0}`). The English text is used when it
     * returns an empty value.
     */
    t?: (key: string) => string;
}

const DEFAULT_MAX_LINES: number = 2000;
const DEFAULT_CONTEXT: number = 3;
const MINUS: string = '−';
const DEFAULT_STRINGS: { [key: string]: string } = {
    added: 'added',
    removed: 'removed',
    unchangedLines: '{0} unchanged lines'
};

/**
 * Splits a text into lines at `\n` or `\r\n`. An empty or missing text has no lines.
 *
 * @param {string} text - The text.
 * @returns {string[]} The lines.
 */
function splitLines(text: string): string[] {
    if (text === null || text === undefined || text === '') {
        return [];
    }
    return String(text).split(/\r?\n/);
}

/**
 * Compares two texts line by line (longest common subsequence after trimming the common prefix and suffix).
 * When either text has more than `maxLines` lines, the result is a whole-file replacement with `truncated: true`.
 *
 * @param {string} before - The old text.
 * @param {string} after - The new text.
 * @param {DiffOptions} options - Optional limits.
 * @returns {DiffResult} The lines and the added and removed counts.
 */
export function diffLines(before: string, after: string, options?: DiffOptions): DiffResult {
    const settings: DiffOptions = options || {};
    const maxLines: number = typeof settings.maxLines === 'number' && settings.maxLines > 0 ? settings.maxLines : DEFAULT_MAX_LINES;
    const a: string[] = splitLines(before);
    const b: string[] = splitLines(after);
    const lines: DiffLine[] = [];
    if (a.length > maxLines || b.length > maxLines) {
        a.forEach((text: string, index: number): void => {
            lines.push({ type: 'del', text: text, oldNo: index + 1, newNo: null });
        });
        b.forEach((text: string, index: number): void => {
            lines.push({ type: 'add', text: text, oldNo: null, newNo: index + 1 });
        });
        return { lines: lines, added: b.length, removed: a.length, truncated: true };
    }
    let start: number = 0;
    while (start < a.length && start < b.length && a[start as number] === b[start as number]) {
        start++;
    }
    let endA: number = a.length;
    let endB: number = b.length;
    while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
        endA--;
        endB--;
    }
    for (let index: number = 0; index < start; index++) {
        lines.push({ type: 'same', text: a[index as number], oldNo: index + 1, newNo: index + 1 });
    }
    const middle: DiffLine[] = diffMiddle(a, b, start, endA, endB);
    let added: number = 0;
    let removed: number = 0;
    for (const line of middle) {
        if (line.type === 'add') {
            added++;
        } else if (line.type === 'del') {
            removed++;
        }
        lines.push(line);
    }
    for (let offset: number = 0; endA + offset < a.length; offset++) {
        lines.push({ type: 'same', text: a[endA + offset], oldNo: endA + offset + 1, newNo: endB + offset + 1 });
    }
    return { lines: lines, added: added, removed: removed, truncated: false };
}

/**
 * Diffs the lines between the common prefix and suffix with an LCS table.
 *
 * @param {string[]} a - The old lines.
 * @param {string[]} b - The new lines.
 * @param {number} start - The first differing index (in both).
 * @param {number} endA - The end (exclusive) in `a`.
 * @param {number} endB - The end (exclusive) in `b`.
 * @returns {DiffLine[]} The lines of the middle part.
 */
function diffMiddle(a: string[], b: string[], start: number, endA: number, endB: number): DiffLine[] {
    const n: number = endA - start;
    const m: number = endB - start;
    const width: number = m + 1;
    // table[i * width + j] is the LCS length of a[start + i ..] and b[start + j ..].
    // An LCS length never exceeds min(n, m), so 16-bit cells suffice for the default limit.
    const size: number = (n + 1) * width;
    const table: Uint16Array | Uint32Array = Math.min(n, m) < 65535 ? new Uint16Array(size) : new Uint32Array(size);
    for (let i: number = n - 1; i >= 0; i--) {
        for (let j: number = m - 1; j >= 0; j--) {
            table[i * width + j] = a[start + i] === b[start + j] ? table[(i + 1) * width + j + 1] + 1 :
                Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
        }
    }
    const lines: DiffLine[] = [];
    let i: number = 0;
    let j: number = 0;
    while (i < n || j < m) {
        if (i < n && j < m && a[start + i] === b[start + j]) {
            lines.push({ type: 'same', text: a[start + i], oldNo: start + i + 1, newNo: start + j + 1 });
            i++;
            j++;
        } else if (j < m && (i >= n || table[i * width + j + 1] >= table[(i + 1) * width + j])) {
            lines.push({ type: 'add', text: b[start + j], oldNo: null, newNo: start + j + 1 });
            j++;
        } else {
            lines.push({ type: 'del', text: a[start + i], oldNo: start + i + 1, newNo: null });
            i++;
        }
    }
    // Show removals before additions inside each changed block.
    return orderChangeBlocks(lines);
}

/**
 * Reorders each run of changed lines so that its removed lines come before its added lines.
 *
 * @param {DiffLine[]} lines - The lines.
 * @returns {DiffLine[]} The reordered lines.
 */
function orderChangeBlocks(lines: DiffLine[]): DiffLine[] {
    const result: DiffLine[] = [];
    let dels: DiffLine[] = [];
    let adds: DiffLine[] = [];
    const flush: () => void = (): void => {
        Array.prototype.push.apply(result, dels);
        Array.prototype.push.apply(result, adds);
        dels = [];
        adds = [];
    };
    for (const line of lines) {
        if (line.type === 'same') {
            flush();
            result.push(line);
        } else if (line.type === 'del') {
            dels.push(line);
        } else {
            adds.push(line);
        }
    }
    flush();
    return result;
}

/**
 * Renders files as text-only diffs: one `.e-primitive-diff-file` region per file (labelled by its path), with a
 * header (path, `+N`, `−N`) and line rows (`.e-primitive-diff-line[data-type="add|del|same"]`) carrying old and new
 * line numbers. Changed lines start with a visually hidden "added" or "removed" prefix. Runs of unchanged lines
 * longer than `2 * context` collapse into a `.e-primitive-diff-collapsed` button that expands them.
 *
 * @param {DiffFile[]} files - The files.
 * @param {DiffRenderOptions} options - Optional context size, size limit and localization.
 * @returns {HTMLElement} The `.e-primitive-diff` element.
 */
export function renderDiff(files: DiffFile[], options?: DiffRenderOptions): HTMLElement {
    const settings: DiffRenderOptions = options || {};
    const context: number = typeof settings.context === 'number' && settings.context >= 0 ? Math.floor(settings.context) : DEFAULT_CONTEXT;
    const t: (key: string) => string = (key: string): string => (settings.t && settings.t(key)) || DEFAULT_STRINGS[key as string];
    const root: HTMLElement = createPart('div', 'e-primitive-diff');
    for (const file of files || []) {
        if (!file) {
            continue;
        }
        const result: DiffResult = diffLines(file.before, file.after, { maxLines: settings.maxLines });
        const path: string = file.path == null ? '' : String(file.path);
        const fileEl: HTMLElement = createPart('div', 'e-primitive-diff-file');
        fileEl.setAttribute('role', 'region');
        fileEl.setAttribute('aria-label', path);
        if (result.truncated) {
            fileEl.setAttribute('data-truncated', 'true');
        }
        const header: HTMLElement = createPart('div', 'e-primitive-diff-file-header');
        header.appendChild(createPart('span', 'e-primitive-diff-path', path));
        header.appendChild(createPart('span', 'e-primitive-diff-added', '+' + result.added));
        header.appendChild(createPart('span', 'e-primitive-diff-removed', MINUS + result.removed));
        fileEl.appendChild(header);
        const body: HTMLElement = createPart('div', 'e-primitive-diff-lines');
        appendLines(body, result.lines, context, t);
        fileEl.appendChild(body);
        root.appendChild(fileEl);
    }
    return root;
}

/**
 * Appends the line rows, collapsing long unchanged runs.
 *
 * @param {HTMLElement} body - The lines container.
 * @param {DiffLine[]} lines - The lines.
 * @param {number} context - Unchanged lines kept around each change.
 * @param {Function} t - The localizer.
 * @returns {void}
 */
function appendLines(body: HTMLElement, lines: DiffLine[], context: number, t: (key: string) => string): void {
    let index: number = 0;
    while (index < lines.length) {
        if (lines[index as number].type !== 'same') {
            body.appendChild(createRow(lines[index as number], t));
            index++;
            continue;
        }
        let end: number = index;
        while (end < lines.length && lines[end as number].type === 'same') {
            end++;
        }
        const run: DiffLine[] = lines.slice(index, end);
        const keepHead: number = index === 0 ? 0 : context;
        const keepTail: number = end === lines.length ? 0 : context;
        if (run.length > 2 * context && run.length > keepHead + keepTail) {
            for (const line of run.slice(0, keepHead)) {
                body.appendChild(createRow(line, t));
            }
            body.appendChild(createCollapsed(run.slice(keepHead, run.length - keepTail), t));
            for (const line of run.slice(run.length - keepTail)) {
                body.appendChild(createRow(line, t));
            }
        } else {
            for (const line of run) {
                body.appendChild(createRow(line, t));
            }
        }
        index = end;
    }
}

/**
 * Creates the button standing for hidden unchanged lines. Clicking it replaces it with the rows and moves focus to
 * the first revealed row.
 *
 * @param {DiffLine[]} hiddenLines - The collapsed lines.
 * @param {Function} t - The localizer.
 * @returns {HTMLElement} The button.
 */
function createCollapsed(hiddenLines: DiffLine[], t: (key: string) => string): HTMLElement {
    const button: HTMLButtonElement = createPart('button', 'e-primitive-diff-collapsed',
                                                 '⋯ ' + t('unchangedLines').split('{0}').join(String(hiddenLines.length))) as HTMLButtonElement;
    button.type = 'button';
    const expand: () => void = (): void => {
        button.removeEventListener('click', expand);
        const parent: Node = button.parentNode;
        if (!parent) {
            return;
        }
        let first: HTMLElement = null;
        for (const line of hiddenLines) {
            const row: HTMLElement = createRow(line, t);
            first = first || row;
            parent.insertBefore(row, button);
        }
        parent.removeChild(button);
        if (first) {
            // Keep keyboard focus in the diff when the focused button goes away.
            first.setAttribute('tabindex', '-1');
            first.focus();
        }
    };
    button.addEventListener('click', expand);
    return button;
}

/**
 * Creates one line row: old and new line-number gutters, a visually hidden prefix on changed lines, and the text.
 *
 * @param {DiffLine} line - The line.
 * @param {Function} t - The localizer.
 * @returns {HTMLElement} The row.
 */
function createRow(line: DiffLine, t: (key: string) => string): HTMLElement {
    const row: HTMLElement = createPart('div', 'e-primitive-diff-line');
    row.setAttribute('data-type', line.type);
    row.appendChild(createGutter(line.oldNo));
    row.appendChild(createGutter(line.newNo));
    if (line.type !== 'same') {
        row.appendChild(createPart('span', 'e-primitive-diff-sr', t(line.type === 'add' ? 'added' : 'removed') + ' '));
    }
    row.appendChild(createPart('span', 'e-primitive-diff-text', line.text));
    return row;
}

/**
 * Creates a line-number gutter, hidden from screen readers.
 *
 * @param {number} lineNo - The line number, or `null`.
 * @returns {HTMLElement} The gutter.
 */
function createGutter(lineNo: number): HTMLElement {
    const gutter: HTMLElement = createPart('span', 'e-primitive-diff-gutter', lineNo === null ? '' : String(lineNo));
    gutter.setAttribute('aria-hidden', 'true');
    return gutter;
}

/**
 * Creates an element with a class and optional text (written with `textContent`).
 *
 * @param {string} tag - The tag.
 * @param {string} className - The class.
 * @param {string} text - Optional text.
 * @returns {HTMLElement} The element.
 */
function createPart(tag: string, className: string, text?: string): HTMLElement {
    const element: HTMLElement = document.createElement(tag);
    element.className = className;
    if (text !== undefined) {
        element.textContent = text;
    }
    return element;
}
