/* eslint-disable security/detect-object-injection */ // why: every index is an internally computed integer into fixed tables; no caller-controlled key is used as a property name
/**
 * Aztec Code high-level data encoder (Technical Design 7.1 - 7.6).
 *
 * Converts a string into the Aztec high-level bit stream: UTF-8 bytes (with ECI 26 when any
 * character is non-ASCII), then the cheapest sequence of Upper/Lower/Mixed/Punct/Digit
 * latches, shifts and Binary Shift runs, found by dynamic programming over (position, mode).
 *
 * This module is DOM independent and returns plain bit arrays; stuffing, padding and
 * Reed-Solomon are separate modules (T1.3, T1.4).
 *
 * @private
 */

/** @private */
export type AztecHighLevelResult =
    { success: true; bits: number[]; bitLength: number; transitions: number } |
    { success: false; error: 'UnsupportedCharacters' };

// Mode index order is also the tie-break priority: Upper < Lower < Digit < Mixed < Punct.
const UPPER: number = 0;
const LOWER: number = 1;
const DIGIT: number = 2;
const MIXED: number = 3;
const PUNCT: number = 4;
const MODE_COUNT: number = 5;

const BINARY_SHIFT: number = 31;
const MAX_BINARY_RUN: number = 2078;
const MAX_SHORT_RUN: number = 31;
const UNREACHED: number = 1e9;

// ECI 26 (UTF-8): P/S, FLG code 0, 3-bit digit count (2), digits '2','6' as 4-bit (digit + 2).
const ECI_UTF8_BITS: string = '000000000001001001000';

const PUNCT_SINGLES: string = '!"#$%&\'()*+,-./:;<=>?[]{}';
const PUNCT_PAIRS: { [key: string]: number } = { '\r\n': 2, '. ': 3, ', ': 4, ': ': 5 };
const MIXED_SYMBOLS: string = '@\\^_`|~';

interface LatchStep { to: number; code: number; bits: number; }

// Direct latch edges: [from, to, code, bits].
const LATCH_EDGES: number[][] = [
    [UPPER, LOWER, 28, 5], [UPPER, MIXED, 29, 5], [UPPER, DIGIT, 30, 5],
    [LOWER, MIXED, 29, 5], [LOWER, DIGIT, 30, 5],
    [MIXED, LOWER, 28, 5], [MIXED, UPPER, 29, 5], [MIXED, PUNCT, 30, 5],
    [PUNCT, UPPER, 31, 5],
    [DIGIT, UPPER, 14, 4]
];

function buildCodeTables(): number[][] {
    const tables: number[][] = [];
    for (let m: number = 0; m < MODE_COUNT; m++) {
        const row: number[] = [];
        for (let b: number = 0; b < 256; b++) { row.push(-1); }
        tables.push(row);
    }
    tables[UPPER][32] = 1;
    tables[LOWER][32] = 1;
    tables[DIGIT][32] = 1;
    tables[MIXED][32] = 1;
    for (let i: number = 0; i < 26; i++) {
        tables[UPPER][65 + i] = 2 + i;
        tables[LOWER][97 + i] = 2 + i;
    }
    for (let d: number = 0; d < 10; d++) { tables[DIGIT][48 + d] = 2 + d; }
    tables[DIGIT][44] = 12;
    tables[DIGIT][46] = 13;
    for (let c: number = 1; c <= 13; c++) { tables[MIXED][c] = 1 + c; }
    for (let c: number = 27; c <= 31; c++) { tables[MIXED][c] = 15 + (c - 27); }
    for (let i: number = 0; i < MIXED_SYMBOLS.length; i++) { tables[MIXED][MIXED_SYMBOLS.charCodeAt(i)] = 20 + i; }
    tables[MIXED][127] = 27;
    tables[PUNCT][13] = 1;
    for (let i: number = 0; i < PUNCT_SINGLES.length; i++) { tables[PUNCT][PUNCT_SINGLES.charCodeAt(i)] = 6 + i; }
    return tables;
}

const CODE_TABLES: number[][] = buildCodeTables();

function modeBits(mode: number): number {
    return mode === DIGIT ? 4 : 5;
}

// Cheapest latch path between every pair of modes (Floyd-Warshall, ties keep the lowest-priority
// intermediate mode), stored as the list of latch steps to emit.
function buildLatchPaths(): { cost: number[][]; steps: LatchStep[][][] } {
    const cost: number[][] = [];
    const next: number[][] = [];
    const direct: number[][][] = [];
    for (let a: number = 0; a < MODE_COUNT; a++) {
        cost.push([]); next.push([]); direct.push([]);
        for (let b: number = 0; b < MODE_COUNT; b++) {
            cost[a].push(a === b ? 0 : UNREACHED);
            next[a].push(a === b ? b : -1);
            direct[a].push([]);
        }
    }
    LATCH_EDGES.forEach((e: number[]) => {
        cost[e[0]][e[1]] = e[3];
        next[e[0]][e[1]] = e[1];
        direct[e[0]][e[1]] = [e[2], e[3]];
    });
    for (let k: number = 0; k < MODE_COUNT; k++) {
        for (let a: number = 0; a < MODE_COUNT; a++) {
            for (let b: number = 0; b < MODE_COUNT; b++) {
                if (cost[a][k] + cost[k][b] < cost[a][b]) {
                    cost[a][b] = cost[a][k] + cost[k][b];
                    next[a][b] = next[a][k];
                }
            }
        }
    }
    const steps: LatchStep[][][] = [];
    for (let a: number = 0; a < MODE_COUNT; a++) {
        steps.push([]);
        for (let b: number = 0; b < MODE_COUNT; b++) {
            const path: LatchStep[] = [];
            let at: number = a;
            while (at !== b) {
                const hop: number = next[at][b];
                path.push({ to: hop, code: direct[at][hop][0], bits: direct[at][hop][1] });
                at = hop;
            }
            steps[a].push(path);
        }
    }
    return { cost, steps };
}

const LATCHES: { cost: number[][]; steps: LatchStep[][][] } = buildLatchPaths();

function binaryRunCost(length: number): number {
    if (length <= MAX_SHORT_RUN) { return 10 + (8 * length); }
    // 32 to 62 bytes are split into 31 + rest, which is one bit cheaper than one long run.
    return length <= (2 * MAX_SHORT_RUN) ? 20 + (8 * length) : 21 + (8 * length);
}

function binaryRunCount(length: number): number {
    return length > MAX_SHORT_RUN && length <= (2 * MAX_SHORT_RUN) ? 2 : 1;
}

/**
 * Converts a string to UTF-8 bytes.
 *
 * @param {string} value - the text to convert.
 * @returns {number[]} the UTF-8 bytes, or null when the text contains a lone surrogate.
 * @private
 */
export function toUtf8Bytes(value: string): number[] | null {
    const bytes: number[] = [];
    for (let i: number = 0; i < value.length; i++) {
        let code: number = value.charCodeAt(i);
        if (code >= 0xDC00 && code <= 0xDFFF) { return null; }
        if (code >= 0xD800 && code <= 0xDBFF) {
            const low: number = i + 1 < value.length ? value.charCodeAt(i + 1) : 0;
            if (low < 0xDC00 || low > 0xDFFF) { return null; }
            code = ((code - 0xD800) * 0x400) + (low - 0xDC00) + 0x10000;
            i++;
        }
        if (code < 0x80) {
            bytes.push(code);
        } else if (code < 0x800) {
            bytes.push(0xC0 | (code >> 6), 0x80 | (code & 0x3F));
        } else if (code < 0x10000) {
            bytes.push(0xE0 | (code >> 12), 0x80 | ((code >> 6) & 0x3F), 0x80 | (code & 0x3F));
        } else {
            bytes.push(0xF0 | (code >> 18), 0x80 | ((code >> 12) & 0x3F),
                       0x80 | ((code >> 6) & 0x3F), 0x80 | (code & 0x3F));
        }
    }
    return bytes;
}

interface DpNode {
    cost: number;
    trans: number;
    prevPos: number;
    prevMode: number;
    // 0 = character/pair in mode, 1 = Punct shift, 2 = Upper shift, 3 = binary run
    kind: number;
    // char: code; binary: run length
    arg: number;
}

function pairCodeAt(bytes: number[], i: number): number {
    if (i + 1 >= bytes.length) { return -1; }
    const key: string = String.fromCharCode(bytes[i], bytes[i + 1]);
    return Object.prototype.hasOwnProperty.call(PUNCT_PAIRS, key) ? PUNCT_PAIRS[key] : -1;
}

function pushBits(out: number[], value: number, length: number): void {
    for (let b: number = length - 1; b >= 0; b--) { out.push((value >> b) & 1); }
}

function emitLatches(out: number[], from: number, to: number): void {
    LATCHES.steps[from][to].forEach((s: LatchStep) => pushBits(out, s.code, s.bits));
}

function emitBinary(out: number[], bytes: number[], start: number, length: number): void {
    const runs: number[] = binaryRunCount(length) === 2 ? [MAX_SHORT_RUN, length - MAX_SHORT_RUN] : [length];
    let at: number = start;
    runs.forEach((run: number) => {
        pushBits(out, BINARY_SHIFT, 5);
        if (run <= MAX_SHORT_RUN) {
            pushBits(out, run, 5);
        } else {
            pushBits(out, 0, 5);
            pushBits(out, run - MAX_SHORT_RUN, 11);
        }
        for (let k: number = 0; k < run; k++) { pushBits(out, bytes[at + k], 8); }
        at += run;
    });
}

/**
 * Encodes a string into the Aztec high-level bit stream.
 *
 * @param {string} value - the text to encode.
 * @param {number} variant - 0 (default) or a bit mask choosing among streams of EQUAL bit length:
 * bit 0 prefers the later of two equal-cost paths, bit 1 visits modes in reverse order, bit 2 prefers
 * character modes over a Binary Shift run of equal cost, bit 3 treats equal-cost paths as tied whatever
 * their transition count. All variants
 * have the same minimal length; they differ in where stuff bits fall, which can change the word count.
 * @returns {AztecHighLevelResult} the optimal bit stream, or UnsupportedCharacters for a lone surrogate.
 * @private
 */
export function encodeHighLevel(value: string, variant: number = 0): AztecHighLevelResult {
    const preferLast: boolean = (variant & 1) !== 0;
    const reverseModes: boolean = (variant & 2) !== 0;
    const avoidBinary: boolean = (variant & 4) !== 0;
    const ignoreTrans: boolean = (variant & 8) !== 0;
    const bytes: number[] | null = toUtf8Bytes(value);
    if (bytes === null) { return { success: false, error: 'UnsupportedCharacters' }; }
    const n: number = bytes.length;
    const nodes: (DpNode | null)[] = [];
    for (let i: number = 0; i <= n; i++) {
        for (let m: number = 0; m < MODE_COUNT; m++) { nodes.push(null); }
    }
    const at: (i: number, m: number) => number = (i: number, m: number): number => (i * MODE_COUNT) + m;
    nodes[at(0, UPPER)] = { cost: 0, trans: 0, prevPos: -1, prevMode: -1, kind: 0, arg: 0 };

    const relax: (pos: number, mode: number, from: DpNode, fromPos: number, fromMode: number,
        addCost: number, addTrans: number, kind: number, arg: number) => void = (
        pos: number, mode: number, from: DpNode, fromPos: number, fromMode: number,
        addCost: number, addTrans: number, kind: number, arg: number): void => {
        const cost: number = from.cost + addCost;
        const trans: number = from.trans + addTrans;
        const current: DpNode | null = nodes[at(pos, mode)];
        const sameCost: boolean = current !== null && cost === current.cost;
        const tie: boolean = current !== null && sameCost && (ignoreTrans || trans === current.trans);
        if (current === null || cost < current.cost ||
            (current !== null && sameCost && !ignoreTrans && trans < current.trans) ||
            (current !== null && tie && avoidBinary && current.kind === 3 && kind !== 3) ||
            (current !== null && tie && preferLast && !(avoidBinary && kind === 3))) {
            nodes[at(pos, mode)] = { cost, trans, prevPos: fromPos, prevMode: fromMode, kind, arg };
        }
    };

    for (let i: number = 0; i < n; i++) {
        // Latch without emitting a character (kind 4), so that a latch can be followed by a shift out of
        // the new mode, e.g. D/L then P/S, which is cheaper than P/S from Upper. LATCHES is already the
        // closure over multi-step latches, so one pass over the nodes that arrived here is enough.
        const arrived: (DpNode | null)[] = [];
        for (let m: number = 0; m < MODE_COUNT; m++) { arrived.push(nodes[at(i, m)]); }
        for (let m: number = 0; m < MODE_COUNT; m++) {
            const arrivedNode: DpNode | null = arrived[m];
            if (arrivedNode === null) { continue; }
            const readyNode: DpNode = arrivedNode;
            for (let t: number = 0; t < MODE_COUNT; t++) {
                if (t !== m && LATCHES.cost[m][t] < UNREACHED) {
                    relax(i, t, readyNode, i, m, LATCHES.cost[m][t], LATCHES.steps[m][t].length, 4, 0);
                }
            }
        }
        for (let mi: number = 0; mi < MODE_COUNT; mi++) {
            const m: number = reverseModes ? MODE_COUNT - 1 - mi : mi;
            const from: DpNode | null = nodes[at(i, m)];
            if (from === null) { continue; }
            const pair: number = pairCodeAt(bytes, i);
            for (let t: number = 0; t < MODE_COUNT; t++) {
                const latchCost: number = LATCHES.cost[m][t];
                const latchSteps: number = LATCHES.steps[m][t].length;
                const code: number = CODE_TABLES[t][bytes[i]];
                if (code >= 0) {
                    relax(i + 1, t, from, i, m, latchCost + modeBits(t), latchSteps, 0, code);
                }
                if (t === PUNCT && pair >= 0) {
                    relax(i + 2, t, from, i, m, latchCost + modeBits(t), latchSteps, 0, pair);
                }
            }
            if (m !== PUNCT) {
                const shiftCost: number = modeBits(m) + 5;
                if (CODE_TABLES[PUNCT][bytes[i]] >= 0) { relax(i + 1, m, from, i, m, shiftCost, 1, 1, 0); }
                if (pair >= 0) { relax(i + 2, m, from, i, m, shiftCost, 1, 1, 1); }
                if ((m === LOWER || m === DIGIT) && CODE_TABLES[UPPER][bytes[i]] >= 0) {
                    relax(i + 1, m, from, i, m, modeBits(m) + 5, 1, 2, 0);
                }
            }
            const base: number = (m === PUNCT || m === DIGIT) ? UPPER : m;
            const limit: number = Math.min(MAX_BINARY_RUN, n - i);
            for (let k: number = 1; k <= limit; k++) {
                relax(i + k, base, from, i, m, LATCHES.cost[m][base] + binaryRunCost(k),
                      LATCHES.steps[m][base].length + binaryRunCount(k), 3, k);
            }
        }
    }

    let best: DpNode | null = null;
    let bestMode: number = -1;
    for (let m: number = 0; m < MODE_COUNT; m++) {
        const node: DpNode | null = nodes[at(n, m)];
        if (node !== null && (best === null || node.cost < best.cost || (node.cost === best.cost && node.trans < best.trans))) {
            best = node;
            bestMode = m;
        }
    }
    if (best === null) { return { success: false, error: 'UnsupportedCharacters' }; }

    const path: { pos: number; mode: number; target: number; node: DpNode }[] = [];
    let pos: number = n;
    let mode: number = bestMode;
    let node: DpNode | null = nodes[at(pos, mode)];
    while (node !== null && node.prevPos !== -1) {
        path.push({ pos: node.prevPos, mode: node.prevMode, target: mode, node });
        mode = node.prevMode;
        pos = node.prevPos;
        node = nodes[at(pos, mode)];
    }
    path.reverse();

    const bits: number[] = [];
    let transitions: number = 0;
    for (let i: number = 0; i < bytes.length; i++) {
        if (bytes[i] >= 0x80) {
            for (let c: number = 0; c < ECI_UTF8_BITS.length; c++) { bits.push(ECI_UTF8_BITS.charCodeAt(c) - 48); }
            break;
        }
    }
    path.forEach((step: { pos: number; mode: number; target: number; node: DpNode }) => {
        const node: DpNode = step.node;
        const from: number = step.mode;
        const position: number = step.pos;
        if (node.kind === 0) {
            const target: number = step.target;
            emitLatches(bits, from, target);
            pushBits(bits, node.arg, modeBits(target));
        } else if (node.kind === 1) {
            pushBits(bits, 0, modeBits(from));
            const code: number = node.arg === 1 ? pairCodeAt(bytes, position) : CODE_TABLES[PUNCT][bytes[position]];
            pushBits(bits, code, 5);
        } else if (node.kind === 4) {
            emitLatches(bits, from, step.target);
        } else if (node.kind === 2) {
            pushBits(bits, from === LOWER ? 28 : 15, modeBits(from));
            pushBits(bits, CODE_TABLES[UPPER][bytes[position]], 5);
        } else {
            const base: number = (from === PUNCT || from === DIGIT) ? UPPER : from;
            emitLatches(bits, from, base);
            emitBinary(bits, bytes, position, node.arg);
        }
    });
    // Recount transitions from the DP result (latch steps, shifts and runs).
    transitions = best.trans;
    return { success: true, bits, bitLength: bits.length, transitions };
}
