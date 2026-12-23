/**
 * Unicode Bidirectional Algorithm (UAX #9) resolution of embedding levels for one line, used by the bidi layout.
 *
 * Implemented rules: W1-W7 (weak types, numbers), N0 (paired brackets, `( ) [ ] { }` only), N1-N2 (neutrals, with the PowerPoint
 * differences described at the rule), I1-I2 (implicit levels), L1 (trailing white space) and L2 (reordering). Not
 * implemented: explicit embeddings, overrides and isolates, which OOXML runs do not produce.
 *
 * @private
 */

/* eslint-disable security/detect-object-injection -- every index is a bounded numeric loop counter over the line's own arrays */

type BidiType = 'L' | 'R' | 'AL' | 'EN' | 'ES' | 'ET' | 'AN' | 'CS' | 'NSM' | 'WS' | 'ON';

const HEBREW: RegExp = /[\u0590-\u05ff\u07c0-\u085f\ufb1d-\ufb4f\u200f]/u;
const ARABIC_LETTER: RegExp = /[\u0600-\u065f\u066e-\u06ef\u06fa-\u07bf\u0860-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/u;
const ARABIC_NUMBER: RegExp = /[\u0660-\u0669\u066b\u066c]/u;
const EUROPEAN_NUMBER: RegExp = /[0-9\u06f0-\u06f9\u00b2\u00b3\u00b9]/u;
const EUROPEAN_SEPARATOR: RegExp = /[+\-\u207a\u207b\u208a\u208b\u2212]/u;
const EUROPEAN_TERMINATOR: RegExp = /[#$%\u00a2-\u00a5\u00b0\u00b1\u2030-\u2034\u20a0-\u20cf]/u;
const COMMON_SEPARATOR: RegExp = /[,./:\u00a0\u060c\u202f]/u;
const NON_SPACING_MARK: RegExp = /[\u0300-\u036f\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06dc]/u;
const WHITE_SPACE: RegExp = /[\s\u200b]/u;
const LETTER: RegExp = /\p{L}|\u200e/u;

function classify(character: string): BidiType {
    if (HEBREW.test(character)) {
        return 'R';
    }
    if (NON_SPACING_MARK.test(character)) {
        return 'NSM';
    }
    if (ARABIC_NUMBER.test(character)) {
        return 'AN';
    }
    if (ARABIC_LETTER.test(character)) {
        return 'AL';
    }
    if (EUROPEAN_NUMBER.test(character)) {
        return 'EN';
    }
    if (EUROPEAN_SEPARATOR.test(character)) {
        return 'ES';
    }
    if (EUROPEAN_TERMINATOR.test(character)) {
        return 'ET';
    }
    if (COMMON_SEPARATOR.test(character)) {
        return 'CS';
    }
    if (WHITE_SPACE.test(character)) {
        return 'WS';
    }
    return LETTER.test(character) ? 'L' : 'ON';
}

type Resolved = BidiType;

function isNeutral(type: Resolved): boolean {
    return type === 'WS' || type === 'ON';
}

/**
 * Resolves the embedding level of every UTF-16 unit of a line.
 *
 * @param {string} text - Logical-order text of one line.
 * @param {boolean} rightToLeft - Whether the paragraph base direction is right-to-left.
 * @returns {number[]} One embedding level per UTF-16 unit.
 */
export function resolveBidiLevels(text: string, rightToLeft: boolean): number[] {
    const base: number = rightToLeft ? 1 : 0;
    const sos: 'L' | 'R' = rightToLeft ? 'R' : 'L';
    const types: Resolved[] = [];
    for (let i: number = 0; i < text.length; i++) {
        types.push(classify(text.charAt(i)));
    }
    const count: number = types.length;
    // W1: a non-spacing mark takes the type of the character before it.
    for (let i: number = 0; i < count; i++) {
        if (types[i] === 'NSM') {
            types[i] = i === 0 ? sos : types[i - 1];
        }
    }
    // W2: EN after Arabic letters becomes AN. W3: AL becomes R.
    let lastStrong: 'L' | 'R' | 'AL' = sos;
    for (let i: number = 0; i < count; i++) {
        const type: Resolved = types[i];
        if (type === 'L' || type === 'R' || type === 'AL') {
            lastStrong = type;
        } else if (type === 'EN' && lastStrong === 'AL') {
            types[i] = 'AN';
        }
    }
    for (let i: number = 0; i < count; i++) {
        if (types[i] === 'AL') {
            types[i] = 'R';
        }
    }
    // W4: a single separator between two numbers of the same type joins them.
    for (let i: number = 1; i < count - 1; i++) {
        const before: Resolved = types[i - 1];
        const after: Resolved = types[i + 1];
        if (types[i] === 'ES' && before === 'EN' && after === 'EN') {
            types[i] = 'EN';
        } else if (types[i] === 'CS' && before === after && (before === 'EN' || before === 'AN')) {
            types[i] = before;
        }
    }
    // W5: a run of terminators next to a European number becomes part of it.
    for (let i: number = 0; i < count; i++) {
        if (types[i] !== 'ET') {
            continue;
        }
        let end: number = i;
        while (end < count && types[end] === 'ET') {
            end++;
        }
        const touches: boolean = (i > 0 && types[i - 1] === 'EN') || (end < count && types[end] === 'EN');
        for (let j: number = i; j < end; j++) {
            types[j] = touches ? 'EN' : 'ET';
        }
        i = end - 1;
    }
    // W6: the remaining separators and terminators are neutral. A remaining hyphen is remembered: PowerPoint does not
    // let it join the Hebrew words around it (see N1 below).
    const hyphens: boolean[] = [];
    for (let i: number = 0; i < count; i++) {
        hyphens.push(false);
        if (types[i] === 'ES' || types[i] === 'ET' || types[i] === 'CS') {
            hyphens[i] = types[i] === 'ES';
            types[i] = 'ON';
        }
    }
    // W7: EN after a strong L becomes L.
    lastStrong = sos;
    for (let i: number = 0; i < count; i++) {
        const type: Resolved = types[i];
        if (type === 'L' || type === 'R') {
            lastStrong = type;
        } else if (type === 'EN' && lastStrong === 'L') {
            types[i] = 'L';
        }
    }
    // N0: paired brackets take the direction of the text inside them (or of the context before them).
    const strongOf: (type: Resolved) => 'L' | 'R' | undefined = (type: Resolved): 'L' | 'R' | undefined =>
        type === 'L' ? 'L' : (type === 'R' || type === 'EN' || type === 'AN') ? 'R' : undefined;
    const stack: Array<{ close: string; index: number }> = [];
    const pairs: Array<[number, number]> = [];
    const closers: Readonly<Record<string, string>> = { '(': ')', '[': ']', '{': '}' };
    for (let i: number = 0; i < count; i++) {
        const character: string = text.charAt(i);
        if (types[i] !== 'ON') {
            continue;
        }
        if (closers[character] !== undefined) {
            stack.push({ close: closers[character], index: i });
        } else if (character === ')' || character === ']' || character === '}') {
            for (let depth: number = stack.length - 1; depth >= 0; depth--) {
                if (stack[depth].close === character) {
                    pairs.push([stack[depth].index, i]);
                    stack.length = depth;
                    break;
                }
            }
        }
    }
    pairs.sort((a: [number, number], b: [number, number]): number => a[0] - b[0]);
    pairs.forEach((pair: [number, number]): void => {
        let sawEmbedding: boolean = false;
        let sawOpposite: boolean = false;
        for (let i: number = pair[0] + 1; i < pair[1]; i++) {
            const strong: 'L' | 'R' | undefined = strongOf(types[i]);
            if (strong === sos) {
                sawEmbedding = true;
            } else if (strong !== undefined) {
                sawOpposite = true;
            }
        }
        let resolved: 'L' | 'R' | undefined;
        if (sawEmbedding) {
            resolved = sos;
        } else if (sawOpposite) {
            let context: 'L' | 'R' = sos;
            for (let i: number = pair[0] - 1; i >= 0; i--) {
                const strong: 'L' | 'R' | undefined = strongOf(types[i]);
                if (strong !== undefined) {
                    context = strong;
                    break;
                }
            }
            resolved = context !== sos ? context : sos;
        }
        if (resolved !== undefined) {
            types[pair[0]] = resolved;
            types[pair[1]] = resolved;
        }
    });
    // N1 / N2 as PowerPoint lays them out (compared with PowerPoint on RTL3.pptx, left-to-right and right-to-left
    // paragraphs), which differs from UAX #9 in two places:
    //  - a European number counts as left-to-right for the neutrals next to it, so the spaces, hyphen and sign between
    //    Hebrew and a number stay with the number (`ב- 1988` keeps `- 1988` in reading order);
    //  - a hyphen between two right-to-left words takes the paragraph direction instead of joining them
    //    (`תל-אביב` in a left-to-right paragraph is two right-to-left runs around a left-to-right hyphen).
    const direction: (type: Resolved) => 'L' | 'R' | 'E' | undefined = (type: Resolved): 'L' | 'R' | 'E' | undefined =>
        type === 'L' ? 'L' : type === 'EN' ? 'E' : (type === 'R' || type === 'AN') ? 'R' : undefined;
    for (let i: number = 0; i < count; i++) {
        if (!isNeutral(types[i])) {
            continue;
        }
        let end: number = i;
        let hasHyphen: boolean = false;
        while (end < count && isNeutral(types[end])) {
            hasHyphen = hasHyphen || hyphens[end];
            end++;
        }
        const before: 'L' | 'R' | 'E' = i === 0 ? sos : (direction(types[i - 1]) || sos);
        const after: 'L' | 'R' | 'E' = end >= count ? sos : (direction(types[end]) || sos);
        const leftward: (side: 'L' | 'R' | 'E') => boolean = (side: 'L' | 'R' | 'E'): boolean => side !== 'R';
        let resolved: 'L' | 'R';
        if (before === 'R' && after === 'R') {
            resolved = hasHyphen ? sos : 'R';
        } else if (leftward(before) && leftward(after)) {
            resolved = 'L';
        } else {
            resolved = before === 'E' || after === 'E' ? 'L' : sos;
        }
        for (let j: number = i; j < end; j++) {
            types[j] = resolved;
        }
        i = end - 1;
    }
    // I1 / I2.
    const levels: number[] = types.map((type: Resolved): number => {
        if ((base & 1) === 0) {
            return type === 'R' ? base + 1 : (type === 'EN' || type === 'AN') ? base + 2 : base;
        }
        return type === 'L' || type === 'EN' || type === 'AN' ? base + 1 : base;
    });
    // L1: white space at the end of the line takes the paragraph level.
    for (let i: number = count - 1; i >= 0 && WHITE_SPACE.test(text.charAt(i)); i--) {
        levels[i] = base;
    }
    return levels;
}

/**
 * Visual order of a line (rule L2): `result[visualIndex]` is the logical index shown there.
 *
 * @param {ReadonlyArray<number>} levels - Embedding levels from {@link resolveBidiLevels}.
 * @returns {number[]} Logical indices in left-to-right visual order.
 */
export function visualOrderOf(levels: ReadonlyArray<number>): number[] {
    const order: number[] = levels.map((_level: number, index: number): number => index);
    let highest: number = 0;
    let lowestOdd: number = Number.POSITIVE_INFINITY;
    levels.forEach((level: number): void => {
        highest = Math.max(highest, level);
        if ((level & 1) === 1) {
            lowestOdd = Math.min(lowestOdd, level);
        }
    });
    for (let level: number = highest; level >= lowestOdd; level--) {
        let i: number = 0;
        while (i < order.length) {
            if (levels[order[i]] < level) {
                i++;
                continue;
            }
            let end: number = i;
            while (end < order.length && levels[order[end]] >= level) {
                end++;
            }
            const run: number[] = order.slice(i, end).reverse();
            run.forEach((value: number, offset: number): void => {
                order[i + offset] = value;
            });
            i = end;
        }
    }
    return order;
}
