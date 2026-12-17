/**
 * Repairs common Mermaid mistakes in model output before a second render attempt. Pure (no DOM, no Mermaid).
 *
 * Models often write labels that Mermaid's grammar refuses: brackets, braces, quotes or a leading slash inside
 * `A[...]`, `A(...)`, `A{...}`, `|...|` edge labels and subgraph titles; `end` as a node id; `;` in sequence messages.
 * The repair quotes such labels (`A["..."]`), escapes inner quotes (`#quot;`) and renames `end` to `End`.
 */

/** Openers of flowchart node shapes with their closers, longest first. */
const SHAPES: [string, string][] = [
    ['(((', ')))'], ['[[', ']]'], ['[(', ')]'], ['((', '))'], ['([', '])'], ['{{', '}}'], ['[', ']'], ['(', ')'], ['{', '}']
];

/** Characters that are safe in an unquoted label. */
const PLAIN: RegExp = /^[\w\s.,!?'&+*%=-]*$/;

/** An edge operator (`-->`, `---`, `-.->`, `==>`, `--o`, `<-->` …), an `&` or the end of the line. */
const EDGE: RegExp = /\s*(?:[<ox]?(?:-{2,}|={2,}|-\.+-?)[>ox]?|&)\s*/g;

const KEYWORD: RegExp = /^\s*(?:%%|style\b|classDef\b|class\b|click\b|linkStyle\b|direction\b|accTitle\b|accDescr\b)/;

/**
 * Quoted form of a label (inner `"` as `#quot;`); a label that is already quoted is kept.
 *
 * @param {string} label - Label text.
 * @returns {string} Quoted label.
 */
function quote(label: string): string {
    const text: string = label.trim();
    if (text.length > 1 && text[0] === '"' && text[text.length - 1] === '"') {
        return text;
    }
    return '"' + text.replace(/"/g, '#quot;') + '"';
}

/**
 * Index of the next edge operator at or after `from`, or the line length.
 *
 * @param {string} line - Line.
 * @param {number} from - Start index.
 * @returns {number} Index.
 */
function nextEdge(line: string, from: number): number {
    EDGE.lastIndex = from;
    let match: RegExpExecArray = EDGE.exec(line);
    // Skip operators inside a quoted label.
    while (match && (line.slice(from, match.index).split('"').length - 1) % 2 === 1) {
        match = EDGE.exec(line);
    }
    return match ? match.index : line.length;
}

/**
 * Repairs one flowchart statement line.
 *
 * @param {string} line - Line.
 * @returns {string} Repaired line.
 */
function repairFlowLine(line: string): string {
    if (KEYWORD.test(line) || /^\s*end\s*;?\s*$/.test(line)) {
        return line;
    }
    const sub: RegExpExecArray = /^(\s*subgraph\s+)(.*)$/.exec(line);
    if (sub) {
        const rest: string = sub[2].trim();
        const titled: RegExpExecArray = /^([\w-]+)\s*\[(.*)\]\s*$/.exec(rest);
        if (titled) {
            return sub[1] + titled[1] + '[' + (PLAIN.test(titled[2]) ? titled[2] : quote(titled[2])) + ']';
        }
        return /^[\w-]+$/.test(rest) || PLAIN.test(rest) ? line : sub[1] + quote(rest);
    }
    let out: string = '';
    let index2: number = 0;
    while (index2 < line.length) {
        const ch: string = line[index2 as number];
        if (ch === '"') {
            const close: number = line.indexOf('"', index2 + 1);
            const stop: number = close < 0 ? line.length : close + 1;
            out += line.slice(index2, stop);
            index2 = stop;
            continue;
        }
        if (ch === '|') {
            const close: number = line.indexOf('|', index2 + 1);
            if (close > index2) {
                const label: string = line.slice(index2 + 1, close);
                out += '|' + (PLAIN.test(label) ? label : quote(label)) + '|';
                index2 = close + 1;
                continue;
            }
        }
        const id: RegExpExecArray = /^[A-Za-z_][\w]*/.exec(line.slice(index2));
        if (id && (index2 === 0 || !/[\w"]/.test(line[index2 - 1]))) {
            const name: string = id[0] === 'end' ? 'End' : id[0];
            let index3: number = index2 + id[0].length;
            const shape: [string, string] = SHAPES.filter((s: [string, string]): boolean => line.substr(index3, s[0].length) === s[0])[0];
            if (!shape) {
                out += name;
                index2 = index3;
                continue;
            }
            const start: number = index3 + shape[0].length;
            const edge: number = nextEdge(line, start);
            const closeAt: number = line.lastIndexOf(shape[1], edge - shape[1].length);
            if (closeAt < start) {
                out += name;
                index2 = index3;
                continue;
            }
            const label: string = line.slice(start, closeAt);
            out += name + shape[0] + (PLAIN.test(label) ? label : quote(label)) + shape[1];
            index3 = closeAt + shape[1].length;
            index2 = index3;
            continue;
        }
        out += ch;
        index2++;
    }
    return out;
}

/**
 * Repairs one sequence-diagram line: `;` in a message ends the statement, so it becomes `#59;`.
 *
 * @param {string} line - Line.
 * @returns {string} Repaired line.
 */
function repairSequenceLine(line: string): string {
    const match2: RegExpExecArray = /^(\s*[^:%]+?(?:-{1,2}>>?|-{1,2}[x)]|-{1,2}>)[^:]*:)(.*)$/.exec(line) ||
        /^(\s*(?:Note\s+(?:left of|right of|over)\s+[^:]+|title)\s*:)(.*)$/i.exec(line);
    return match2 ? match2[1] + match2[2].replace(/;/g, '#59;') : line;
}

/**
 * Repaired Mermaid source, or the same source when nothing was repaired.
 *
 * @param {string} source - Mermaid source written by the model.
 * @returns {string} Repaired source.
 */
export function repairMermaid(source: string): string {
    const lines: string[] = String(source || '').split('\n');
    let index: number = 0;
    while (index < lines.length && (!lines[index as number].trim() || /^\s*%%/.test(lines[index as number]))) {
        index++;
    }
    const head: string = (lines[index as number] || '').trim();
    if (/^(flowchart|graph)\b/.test(head)) {
        return lines.map((l: string, n: number): string => n <= index ? l : repairFlowLine(l)).join('\n');
    }
    if (/^sequenceDiagram\b/.test(head)) {
        return lines.map((l: string, n: number): string => n <= index ? l : repairSequenceLine(l)).join('\n');
    }
    return source;
}
