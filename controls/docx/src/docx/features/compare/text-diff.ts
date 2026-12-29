/**
 * Word-level Longest Common Subsequence engine used by document comparison.
 *
 * Port of the text-diff half of DocIO `LCSComparison` (`CompareTextsUsingLCS`, `SplitIntoWords`,
 * `CreateWordAlignment`, `GroupIntoChangeRegions`, `ConvertChangeRegionToDifferences`). The engine works on
 * plain strings and knows nothing about the document model.
 *
 * @private
 */

/**
 * Kind of a {@link TextDifference}.
 *
 * @private
 */
export type DifferenceType = 'addition' | 'deletion' | 'match';

/**
 * One difference between the original and revised text.
 *
 * `orgPosition` is a position in the original text (for an addition, where the new text goes);
 * `revisedPosition` is a position in the revised text (unused for a deletion).
 *
 * @private
 */
export interface TextDifference {
    type: DifferenceType;
    text: string;
    orgPosition: number;
    revisedPosition: number;
}

/**
 * A token of a text with its start position.
 *
 * @private
 */
export interface WordToken {
    value: string;
    position: number;
}

/**
 * One aligned pair of tokens.
 *
 * @private
 */
export interface WordAlignment {
    type: DifferenceType;
    orgWord: WordToken | undefined;
    revWord: WordToken | undefined;
}

/**
 * Characters that split words while comparing (DocIO `WordComparisonDelimiters`).
 *
 * @private
 */
export const WORD_COMPARISON_DELIMITERS: ReadonlyArray<string> = [32, 33, 34, 35, 36, 37, 38, 40, 41, 42, 43, 44, 45, 46,
    47, 58, 59, 60, 61, 62, 63, 64, 91, 92, 93, 94, 95, 96, 123, 124, 125, 126, 8221, 160, 8203, 9]
    .map((code: number): string => String.fromCharCode(code));

const DELIMITER_SET: { [char: string]: boolean } = {};
for (const delimiter of WORD_COMPARISON_DELIMITERS) {
    DELIMITER_SET[delimiter as string] = true;
}

/**
 * Characters that always form a token of their own (line breaks and the placeholders DocIO writes for objects).
 */
const SPECIAL_TOKEN_CODES: { [code: number]: boolean } = {};
[13, 10, 12, 11, 27, 0x25A0, 0x25AD, 0xE000, 0x25A1, 0x2606, 0x25CB, 0x2605, 0x2588, 0x25C7, 0x25B2, 0x2591, 0x29C9,
    0x27E7, 0x27E6].forEach((code: number): void => {
    SPECIAL_TOKEN_CODES[code as number] = true;
});

/**
 * @param {string} char - A one character string.
 * @returns {boolean} True when the character is a comparison delimiter.
 * @private
 */
export function isComparisonDelimiter(char: string): boolean {
    return DELIMITER_SET[char as string] === true;
}

/**
 * Splits a text into tokens (DocIO `SplitIntoWords`).
 *
 * @param {string} text - The text.
 * @returns {WordToken[]} The tokens with their positions.
 * @private
 */
export function splitIntoWords(text: string): WordToken[] {
    const words: WordToken[] = [];
    let current: string = '';
    let wordStart: number = 0;
    for (let i: number = 0; i < text.length; i++) {
        const c: string = text.charAt(i);
        const code: number = text.charCodeAt(i);
        if (SPECIAL_TOKEN_CODES[code as number] === true) {
            if (current.length > 0) {
                words.push({ value: current, position: wordStart });
                current = '';
            }
            if (c === '\r' && i + 1 < text.length && text.charAt(i + 1) === '\n') {
                words.push({ value: '\r\n', position: i });
                i++;
            }
            else {
                words.push({ value: c, position: i });
            }
            wordStart = i + 1;
        }
        else if (isComparisonDelimiter(c) || code === 0x1C) {
            if (current.length > 0) {
                words.push({ value: current, position: wordStart });
                current = '';
            }
            words.push({ value: c, position: i });
            wordStart = i + 1;
        }
        else {
            if (current.length === 0) {
                wordStart = i;
            }
            current += c;
        }
    }
    if (current.length > 0) {
        words.push({ value: current, position: wordStart });
    }
    return words;
}

const DIR_DIAGONAL: number = 0;
const DIR_UP: number = 1;
const DIR_LEFT: number = 2;

/**
 * Stores a 2-bit direction in the packed parent table.
 *
 * @param {Uint8Array} rowBits - The packed row.
 * @param {number} col - The column.
 * @param {number} dir - The direction.
 * @returns {void} Nothing is returned.
 * @private
 */
function writeDir(rowBits: Uint8Array, col: number, dir: number): void {
    const b: number = col >> 2;
    const shift: number = (col & 3) * 2;
    rowBits[b as number] = (rowBits[b as number] & ~(3 << shift)) | ((dir & 3) << shift);
}

/**
 * Reads a 2-bit direction from the packed parent table.
 *
 * @param {Uint8Array} rowBits - The packed row.
 * @param {number} col - The column.
 * @returns {number} The direction.
 * @private
 */
function readDir(rowBits: Uint8Array, col: number): number {
    const b: number = col >> 2;
    const shift: number = (col & 3) * 2;
    return (rowBits[b as number] >> shift) & 3;
}

/**
 * Whether a token is one delimiter character.
 *
 * @param {string} value - The token text.
 * @returns {boolean} True for a delimiter.
 * @private
 */
function isDelimiterToken(value: string): boolean {
    return value.length === 1 && isComparisonDelimiter(value);
}

/**
 * Aligns two token lists (DocIO `CreateWordAlignment`). The DP runs on the reversed lists exactly as DocIO does, so
 * ties break the same way.
 *
 * @param {WordToken[]} orgWords - Original tokens. Reversed in place, as DocIO does.
 * @param {WordToken[]} revWords - Revised tokens. Reversed in place, as DocIO does.
 * @returns {WordAlignment[]} The alignment in document order.
 * @private
 */
export function createWordAlignment(orgWords: WordToken[], revWords: WordToken[]): WordAlignment[] {
    if (orgWords.length === 0) {
        return revWords.map((r: WordToken): WordAlignment => ({ type: 'addition', orgWord: undefined, revWord: r }));
    }
    if (revWords.length === 0) {
        return orgWords.map((o: WordToken): WordAlignment => ({ type: 'deletion', orgWord: o, revWord: undefined }));
    }
    orgWords.reverse();
    revWords.reverse();
    const pool: { [token: string]: number } = {};
    let nextId: number = 1;
    type Encoder = (list: WordToken[], ids: number[], delimiters: boolean[]) => void;
    const encode: Encoder = (list: WordToken[], ids: number[], delimiters: boolean[]): void => {
        for (let i: number = 0; i < list.length; i++) {
            const token: WordToken = list[i as number];
            const key: string = '$' + token.value;
            let id: number | undefined = pool[key as string];
            if (id === undefined) {
                id = nextId++;
                pool[key as string] = id;
            }
            ids[i as number] = id;
            delimiters[i as number] = isDelimiterToken(token.value);
        }
    };
    const orgId: number[] = [];
    const orgDel: boolean[] = [];
    const revId: number[] = [];
    const revDel: boolean[] = [];
    encode(orgWords, orgId, orgDel);
    encode(revWords, revId, revDel);
    const n: number = orgWords.length;
    const m: number = revWords.length;
    const rowBytes: number = (m + 1 + 3) >> 2;
    const parent: Uint8Array[] = [];
    let prev: Int32Array = new Int32Array(m + 1);
    let curr: Int32Array = new Int32Array(m + 1);
    parent[0] = new Uint8Array(rowBytes);
    for (let i: number = 1; i <= n; i++) {
        const rowBits: Uint8Array = new Uint8Array(rowBytes);
        parent[i as number] = rowBits;
        for (let j: number = 1; j <= m; j++) {
            const equalIds: boolean = orgId[i - 1] === revId[j - 1];
            const equal: boolean = equalIds && delimiterAcceptedAsMatch(orgDel, orgId, revId, i, j);
            if (equal) {
                curr[j as number] = prev[j - 1] + 1;
                writeDir(rowBits, j, DIR_DIAGONAL);
            }
            else {
                const diag: number = prev[j - 1];
                const up: number = prev[j as number];
                const left: number = curr[j - 1];
                if (up >= left) {
                    curr[j as number] = up;
                    writeDir(rowBits, j, DIR_LEFT);
                }
                else {
                    curr[j as number] = left;
                    writeDir(rowBits, j, DIR_UP);
                }
                if (diag > curr[j as number]) {
                    curr[j as number] = diag;
                }
            }
        }
        const temp: Int32Array = prev;
        prev = curr;
        curr = temp;
    }
    for (let j: number = 1; j <= m; j++) {
        writeDir(parent[0], j, DIR_UP);
    }
    for (let i: number = 1; i <= n; i++) {
        writeDir(parent[i as number], 0, DIR_LEFT);
    }
    const alignment: WordAlignment[] = [];
    let oi: number = n;
    let ri: number = m;
    while (oi > 0 || ri > 0) {
        const dir: number = readDir(parent[oi as number], ri);
        if (dir === DIR_DIAGONAL) {
            alignment.push({ type: 'match', orgWord: orgWords[oi - 1], revWord: revWords[ri - 1] });
            oi--;
            ri--;
        }
        else if (dir === DIR_UP) {
            alignment.push({ type: 'addition', orgWord: undefined, revWord: revWords[ri - 1] });
            ri--;
        }
        else if (dir === DIR_LEFT) {
            alignment.push({ type: 'deletion', orgWord: orgWords[oi - 1], revWord: undefined });
            oi--;
        }
        else {
            throw new Error('Corrupt parent table');
        }
    }
    return alignment;
}

/**
 * Whether a matched delimiter is accepted as a match (DocIO `IsDelimiterAcceptAsMatchFast`).
 *
 * @param {boolean[]} orgDel - Delimiter flags of the original tokens.
 * @param {number[]} orgId - Original token ids.
 * @param {number[]} revId - Revised token ids.
 * @param {number} i - Original index.
 * @param {number} j - Revised index.
 * @returns {boolean} True when the match is accepted.
 * @private
 */
function delimiterAcceptedAsMatch(orgDel: boolean[], orgId: number[], revId: number[], i: number, j: number): boolean {
    if (!orgDel[i - 1]) {
        return true;
    }
    return (i > 1 && j > 1 && orgId[i - 2] === revId[j - 2]) ||
        (i < orgId.length && j < revId.length && orgId[i as number] === revId[j as number]);
}

/**
 * Groups consecutive alignments of the same type (DocIO `GroupIntoChangeRegions`).
 *
 * @param {WordAlignment[]} alignment - The alignment.
 * @returns {Array<WordAlignment[]>} The regions.
 * @private
 */
export function groupIntoChangeRegions(alignment: WordAlignment[]): WordAlignment[][] {
    const regions: WordAlignment[][] = [];
    let current: WordAlignment[] = [];
    let previous: DifferenceType | undefined;
    for (const align of alignment) {
        if (previous === undefined || align.type === previous) {
            current.push(align);
        }
        else {
            if (current.length > 0) {
                regions.push(current);
                current = [];
            }
            current.push(align);
        }
        previous = align.type;
    }
    if (current.length > 0) {
        regions.push(current);
    }
    return regions;
}

/**
 * Gets the source text from the first to the last token of a region, white space included.
 *
 * @param {string} source - The full text.
 * @param {WordToken[]} words - The tokens of the region.
 * @returns {string} The text.
 * @private
 */
function extractTextWithWhitespace(source: string, words: WordToken[]): string {
    if (words.length === 0) {
        return '';
    }
    if (words.length === 1) {
        return words[0].value;
    }
    const sorted: WordToken[] = words.slice().sort((a: WordToken, b: WordToken): number => a.position - b.position);
    const first: WordToken = sorted[0];
    const last: WordToken = sorted[sorted.length - 1];
    const start: number = first.position;
    const end: number = last.position + last.value.length;
    return source.substring(start, end);
}

/**
 * The original position at which an addition is inserted.
 *
 * @param {WordAlignment} firstAddition - The first aligned token of the addition.
 * @param {WordAlignment[]} full - The whole alignment.
 * @returns {number} The position in the original text.
 * @private
 */
function originalPositionForAddition(firstAddition: WordAlignment, full: WordAlignment[]): number {
    const revPosition: number | undefined = firstAddition.revWord === undefined ? undefined : firstAddition.revWord.position;
    let additionIndex: number = -1;
    for (let i: number = 0; i < full.length; i++) {
        const candidate: WordAlignment = full[i as number];
        const candidatePosition: number | undefined = candidate.revWord === undefined ? undefined : candidate.revWord.position;
        if (candidate.type === 'addition' && candidatePosition === revPosition) {
            additionIndex = i;
            break;
        }
    }
    if (additionIndex === -1) {
        return 0;
    }
    for (let i: number = additionIndex - 1; i >= 0; i--) {
        const candidate: WordAlignment = full[i as number];
        if ((candidate.type === 'match' || candidate.type === 'deletion') && candidate.orgWord !== undefined) {
            return candidate.orgWord.position + candidate.orgWord.value.length;
        }
    }
    for (let i: number = additionIndex + 1; i < full.length; i++) {
        const candidate: WordAlignment = full[i as number];
        if (candidate.type === 'match' && candidate.orgWord !== undefined) {
            return candidate.orgWord.position;
        }
    }
    return 0;
}

/**
 * Converts one change region to differences.
 *
 * @param {WordAlignment[]} region - The region.
 * @param {string} orgText - The original text.
 * @param {string} revText - The revised text.
 * @param {WordAlignment[]} full - The whole alignment.
 * @param {TextDifference[]} differences - Receives the differences.
 * @returns {void} Nothing is returned.
 * @private
 */
function convertChangeRegion(region: WordAlignment[], orgText: string, revText: string, full: WordAlignment[],
                             differences: TextDifference[]): void {
    const deletions: WordAlignment[] = region.filter((a: WordAlignment): boolean => a.type === 'deletion');
    const additions: WordAlignment[] = region.filter((a: WordAlignment): boolean => a.type === 'addition');
    const matches: WordAlignment[] = region.filter((a: WordAlignment): boolean => a.type === 'match');
    type Words = (list: WordAlignment[]) => WordToken[];
    const orgWordsOf: Words = (list: WordAlignment[]): WordToken[] => list.map((a: WordAlignment): WordToken => a.orgWord as WordToken);
    const revWordsOf: Words = (list: WordAlignment[]): WordToken[] => list.map((a: WordAlignment): WordToken => a.revWord as WordToken);
    if (deletions.length > 0) {
        const first: WordToken = deletions[0].orgWord as WordToken;
        differences.push({
            type: 'deletion',
            text: extractTextWithWhitespace(orgText, orgWordsOf(deletions)),
            orgPosition: first.position,
            revisedPosition: 0
        });
    }
    if (additions.length > 0) {
        const first: WordAlignment = additions[0];
        differences.push({
            type: 'addition',
            text: extractTextWithWhitespace(revText, revWordsOf(additions)),
            orgPosition: originalPositionForAddition(first, full),
            revisedPosition: (first.revWord as WordToken).position
        });
    }
    if (matches.length > 0) {
        const first: WordAlignment = matches[0];
        differences.push({
            type: 'match',
            text: extractTextWithWhitespace(orgText, orgWordsOf(matches)),
            orgPosition: (first.orgWord as WordToken).position,
            revisedPosition: (first.revWord as WordToken).position
        });
    }
}

/**
 * Compares two texts word by word (DocIO `CompareTextsUsingLCS`).
 *
 * @param {string} orgText - The original text.
 * @param {string} revText - The revised text.
 * @returns {TextDifference[]} The additions, deletions and matches ordered by original position.
 * @private
 */
export function compareTextsUsingLcs(orgText: string, revText: string): TextDifference[] {
    const orgWords: WordToken[] = splitIntoWords(orgText);
    const revWords: WordToken[] = splitIntoWords(revText);
    const alignment: WordAlignment[] = createWordAlignment(orgWords, revWords);
    const regions: WordAlignment[][] = groupIntoChangeRegions(alignment);
    const differences: TextDifference[] = [];
    for (const region of regions) {
        convertChangeRegion(region, orgText, revText, alignment, differences);
    }
    return stableSortByOrgPosition(differences);
}

/**
 * LINQ `OrderBy` is a stable sort; `Array.prototype.sort` is not guaranteed to be on older engines.
 *
 * @param {TextDifference[]} differences - The differences.
 * @returns {TextDifference[]} The differences ordered by original position, ties in input order.
 * @private
 */
function stableSortByOrgPosition(differences: TextDifference[]): TextDifference[] {
    return differences
        .map((difference: TextDifference, index: number): { difference: TextDifference; index: number } => ({ difference, index }))
        .sort((a: { difference: TextDifference; index: number }, b: { difference: TextDifference; index: number }): number =>
            a.difference.orgPosition - b.difference.orgPosition || a.index - b.index)
        .map((entry: { difference: TextDifference; index: number }): TextDifference => entry.difference);
}

const JUNK_CATEGORY: RegExp = createUnicodeRegex('^[\\p{P}\\s\\p{Cc}]$');

/**
 * Creates the junk-character expression, with a fallback for engines without Unicode property escapes.
 *
 * @param {string} source - The expression source.
 * @returns {RegExp} The expression.
 * @private
 */
function createUnicodeRegex(source: string): RegExp {
    try {
        // The source is a constant of this module.
        // eslint-disable-next-line security/detect-non-literal-regexp
        return new RegExp(source, 'u');
    }
    catch (_e) {
        // eslint-disable-next-line no-control-regex
        return /^[!-/:-@[-`{-~\s\u0000-\u001f\u007f-\u009f\u2010-\u2027\u3000-\u303f]$/;
    }
}

/**
 * Whether the text holds only punctuation, white space and control characters (DocIO `IsJunkText`).
 *
 * @param {string} text - The text.
 * @returns {boolean} True for junk text.
 * @private
 */
export function isJunkText(text: string): boolean {
    for (let i: number = 0; i < text.length; i++) {
        if (!JUNK_CATEGORY.test(text.charAt(i))) {
            return false;
        }
    }
    return true;
}

/**
 * Trims like .NET `string.Trim()`.
 *
 * @param {string} text - The text.
 * @returns {string} The trimmed text.
 * @private
 */
export function dotNetTrim(text: string): string {
    return text.replace(/^[\s\u0085\u200b-\u200b]+|[\s\u0085]+$/g, '');
}

/**
 * Ratio of meaningful matched text (DocIO `CalculateMatchRatio`).
 *
 * @param {TextDifference[]} differences - The differences.
 * @param {number} originalLength - Length of the original text.
 * @param {number} revisedLength - Length of the revised text.
 * @returns {number} The ratio.
 * @private
 */
export function calculateMatchRatio(differences: TextDifference[], originalLength: number, revisedLength: number): number {
    let matchLength: number = 0;
    for (const diff of differences) {
        if (diff.type === 'match') {
            const text: string = dotNetTrim(diff.text);
            if (text.length === 0 || isJunkText(text) || text.length <= 2) {
                continue;
            }
            matchLength += text.length;
        }
    }
    const total: number = Math.max(originalLength, revisedLength);
    return total === 0 ? 0 : matchLength / total;
}

/**
 * Proportion of matched segments that are junk (DocIO `CalculateJunkMatchRatio`).
 *
 * @param {TextDifference[]} differences - The differences.
 * @returns {number} The ratio.
 * @private
 */
export function calculateJunkMatchRatio(differences: TextDifference[]): number {
    let junk: number = 0;
    let total: number = 0;
    for (const diff of differences) {
        if (diff.type === 'match') {
            total++;
            const text: string = dotNetTrim(diff.text);
            if (text.length === 0 || isJunkText(text) || text.length <= 2) {
                junk++;
            }
        }
    }
    return total === 0 ? 1 : junk / total;
}
