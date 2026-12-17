/**
 * Enforces optional character and word limits for the counter extension.
 *
 * Typing and paste that would grow past the limit are rejected. A programmatic
 * document replacement can be trimmed back to the limit when `autoTrim` is
 * enabled. The plugin reads the live document and does not store a second copy
 * of the count.
 */

import { PMEditorState, PMNode, PMPlugin, PMPluginKey, PMTransaction, ReplaceStep, TextSelection } from '../../../pm/pm-guard';
import { CountMode, CountUnitOptions } from '../count-options';
import { countWords } from '../count-words';

/**
 * Options captured when the counter extension is compiled.
 */
interface CountLimitPluginOptions {
    /** `textSize` counts plain text. `nodeSize` counts the PM document. */
    mode: CountMode;
    /** Character limit. Absent means the character count is unrestricted. */
    characters?: CountUnitOptions;
    /** Word limit. Absent means the word count is unrestricted. */
    words?: CountUnitOptions;
}

/**
 * Counts characters in plain text using Unicode code points.
 *
 * @param {string} text - Plain text to count.
 * @returns {number} Character count.
 * @hidden
 */
export function countCharacters(text: string): number {
    return Array.from(text).length;
}

/**
 * Creates the limit plugin for one count extension.
 *
 * @param {string} extensionName - Extension that owns the limit.
 * @param {CountLimitPluginOptions} options - Resolved limit options.
 * @returns {PMPlugin} Plugin that filters and trims over-limit transactions.
 * @hidden
 */
export function createCountLimitPlugin(extensionName: string, options: CountLimitPluginOptions): PMPlugin {
    const key: PMPluginKey = new PMPluginKey(extensionName + 'Limit');
    return new PMPlugin({
        key,
        filterTransaction(transaction: PMTransaction): boolean {
            if (!transaction.docChanged || transaction.getMeta(key)
                || transaction.getMeta('appendedTransaction')) {
                return true;
            }
            const limits: ActiveLimit[] = activeLimits(options);
            if (limits.length === 0) {
                return true;
            }
            if (!growsPastLimit(transaction.before, transaction.doc, options.mode, limits)) {
                return true;
            }
            // A programmatic document replacement is kept even when it exceeds
            // the limit. autoTrim decides whether it is cut back afterwards.
            // Typing and other partial edits are rejected.
            return isDocumentReplacement(transaction);
        },
        appendTransaction(
            transactions: readonly PMTransaction[],
            _oldState: PMEditorState,
            newState: PMEditorState
        ): PMTransaction | null | undefined {
            if (transactions.some((item: PMTransaction): boolean => !!item.getMeta(key))) {
                return null;
            }
            const limits: ActiveLimit[] = activeLimits(options);
            if (limits.length === 0) {
                return null;
            }
            if (!exceedsAnyLimit(newState.doc, options.mode, limits)) {
                return null;
            }
            const replacement: PMTransaction | undefined = transactions.find(isDocumentReplacement);
            const shouldTrim: boolean = limits.every((item: ActiveLimit): boolean => item.autoTrim);
            if (!shouldTrim || !replacement) {
                return null;
            }
            const wordLimited: boolean = limits.some((item: ActiveLimit): boolean => item.unit === 'words');
            return trimToLimit(newState, options.mode, limits, wordLimited, key);
        }
    });
}

/**
 * One configured limit that the plugin can enforce.
 */
interface ActiveLimit {
    unit: 'words' | 'characters';
    limit: number;
    autoTrim: boolean;
}

/**
 * @param {CountLimitPluginOptions} options - Plugin options.
 * @returns {ActiveLimit[]} Limits that should be enforced.
 */
function activeLimits(options: CountLimitPluginOptions): ActiveLimit[] {
    const limits: ActiveLimit[] = [];
    pushLimit(limits, 'characters', options.characters);
    pushLimit(limits, 'words', options.words);
    return limits;
}

/**
 * @param {ActiveLimit[]} limits - Collected limits.
 * @param {'words' | 'characters'} unit - Unit being read.
 * @param {CountUnitOptions | undefined} configured - Unit options.
 * @returns {void} Nothing.
 */
function pushLimit(
    limits: ActiveLimit[],
    unit: 'words' | 'characters',
    configured: CountUnitOptions | undefined
): void {
    if (!configured || typeof configured.limit !== 'number' || configured.limit < 0 || !isFinite(configured.limit)) {
        return;
    }
    limits.push({
        unit,
        limit: configured.limit,
        autoTrim: configured.autoTrim !== false
    });
}

/**
 * @param {PMNode} before - Document before the transaction.
 * @param {PMNode} after - Document after the transaction.
 * @param {CountMode} mode - Measurement mode.
 * @param {ActiveLimit[]} limits - Configured limits.
 * @returns {boolean} True when any unit grows past its limit.
 */
function growsPastLimit(before: PMNode, after: PMNode, mode: CountMode, limits: ActiveLimit[]): boolean {
    for (const item of limits) {
        const next: number = measure(after, mode, item);
        const previous: number = measure(before, mode, item);
        if (next > item.limit && next > previous) {
            return true;
        }
    }
    return false;
}

/**
 * @param {PMNode} doc - Document to test.
 * @param {CountMode} mode - Measurement mode.
 * @param {ActiveLimit[]} limits - Configured limits.
 * @returns {boolean} True when any active limit is exceeded.
 */
function exceedsAnyLimit(doc: PMNode, mode: CountMode, limits: ActiveLimit[]): boolean {
    for (const item of limits) {
        if (measure(doc, mode, item) > item.limit) {
            return true;
        }
    }
    return false;
}

/**
 * Measures a document with one mode and one unit.
 *
 * @param {PMNode} doc - Document to measure.
 * @param {CountMode} mode - Measurement mode.
 * @param {ActiveLimit} limit - Unit and limit to measure.
 * @returns {number} Size in that unit.
 */
function measure(doc: PMNode, mode: CountMode, limit: ActiveLimit): number {
    if (mode === 'nodeSize' && limit.unit === 'characters') {
        return doc.nodeSize;
    }
    const text: string = plainText(doc);
    return limit.unit === 'words' ? countWords(text) : countCharacters(text);
}

/**
 * Builds the same plain text the public counters read.
 *
 * Blocks nested inside lists and other containers retain their separators.
 *
 * @param {PMNode} doc - Document to walk.
 * @returns {string} Plain text used by text-based counts.
 */
function plainText(doc: PMNode): string {
    return walkText(doc, true);
}

/**
 * @param {PMNode} node - Node to walk.
 * @param {boolean} isRoot - Whether this node is the document being measured.
 * @returns {string} Text contributed by this node.
 */
function walkText(node: PMNode, isRoot: boolean): string {
    if (node.isText) {
        return node.text || '';
    }
    if (node.type.name === 'hard_break') {
        return '\n';
    }
    const parts: string[] = [];
    let inline: boolean = node.childCount > 0;
    node.forEach((child: PMNode): void => {
        if (!child.isText && child.type.name !== 'hard_break') {
            inline = false;
        }
        parts.push(walkText(child, false));
    });
    if (isRoot) {
        return joinBlocks(parts);
    }
    if (inline) {
        return parts.join('');
    }
    const text: string = joinBlocks(parts);
    return text.length > 0 ? text + '\n' : '';
}

/**
 * @param {string[]} parts - Text contributed by child nodes.
 * @returns {string} Non-empty blocks separated by newlines.
 */
function joinBlocks(parts: string[]): string {
    const filled: string[] = [];
    for (const part of parts) {
        const text: string = part.replace(/\n$/, '');
        if (text.length > 0) {
            filled.push(text);
        }
    }
    return filled.join('\n');
}

/**
 * A document replacement covers the whole body in one step. That is how
 * `setContent` and `setDocument` change the document.
 *
 * @param {PMTransaction} transaction - Transaction to inspect.
 * @returns {boolean} True when the transaction replaces the document body.
 */
function isDocumentReplacement(transaction: PMTransaction): boolean {
    if (transaction.steps.length !== 1) {
        return false;
    }
    const step: PMTransaction['steps'][number] = transaction.steps[0];
    return step instanceof ReplaceStep && step.from === 0 && step.to === transaction.before.content.size;
}

/**
 * Replaces the current document with the longest prefix that fits every limit.
 *
 * @param {PMEditorState} state - State after the oversized replacement.
 * @param {CountMode} mode - Measurement mode.
 * @param {ActiveLimit[]} limits - Configured limits.
 * @param {boolean} wordLimited - Whether trimming must preserve whole words.
 * @param {PMPluginKey} key - Meta key that marks the trim transaction.
 * @returns {PMTransaction | null} Trim transaction, or null when no prefix fits.
 */
function trimToLimit(
    state: PMEditorState,
    mode: CountMode,
    limits: ActiveLimit[],
    wordLimited: boolean,
    key: PMPluginKey
): PMTransaction | null {
    const fitted: PMNode | null = largestFittingPrefix(state.doc, mode, limits, wordLimited);
    if (!fitted || fitted.eq(state.doc)) {
        return null;
    }
    const transaction: PMTransaction = state.tr.replaceWith(0, state.doc.content.size, fitted.content);
    transaction.setSelection(TextSelection.atStart(transaction.doc));
    transaction.setMeta(key, true);
    return transaction;
}

/**
 * Finds the largest document prefix that satisfies every configured limit.
 *
 * @param {PMNode} doc - Replacement document.
 * @param {CountMode} mode - Measurement mode.
 * @param {ActiveLimit[]} limits - Configured limits.
 * @param {boolean} wordLimited - Whether trimming must preserve whole words.
 * @returns {PMNode | null} A document that fits, or null when no cut fits.
 */
function largestFittingPrefix(
    doc: PMNode,
    mode: CountMode,
    limits: ActiveLimit[],
    wordLimited: boolean
): PMNode | null {
    const positions: number[] = cutPositions(doc, wordLimited);
    let low: number = 0;
    let high: number = positions.length - 1;
    let best: PMNode | null = null;
    while (low <= high) {
        const middle: number = low + Math.floor((high - low) / 2);
        const candidate: PMNode | null = safeCut(doc, positionAt(positions, middle));
        if (candidate && !exceedsAnyLimit(candidate, mode, limits)) {
            best = candidate;
            low = middle + 1;
        } else {
            high = middle - 1;
        }
    }
    return best;
}

/**
 * @param {number[]} positions - Cut positions.
 * @param {number} index - Index produced by the binary search.
 * @returns {number} Position at that index.
 */
function positionAt(positions: number[], index: number): number {
    let cursor: number = 0;
    for (const position of positions) {
        if (cursor === index) {
            return position;
        }
        cursor++;
    }
    return 0;
}

/**
 * @param {PMNode} doc - Document to cut.
 * @param {number} position - Cut position.
 * @returns {PMNode | null} Cut document, or null when the position is invalid.
 */
function safeCut(doc: PMNode, position: number): PMNode | null {
    try {
        return doc.cut(0, position);
    } catch {
        return null;
    }
}

/**
 * Positions where the document may be cut, including the start and the end.
 *
 * Text is cut on UTF-16 boundaries. Structural nodes are included through the
 * end position so `nodeSize` can keep a node when its size still fits.
 *
 * @param {PMNode} doc - Document to cut.
 * @param {boolean} wordLimited - Whether cuts must preserve whole words.
 * @returns {number[]} Ascending cut positions.
 */
function cutPositions(doc: PMNode, wordLimited: boolean): number[] {
    const positions: number[] = [0];
    doc.nodesBetween(0, doc.content.size, (node: PMNode, pos: number): void => {
        if (!node.isText) {
            return;
        }
        const text: string = node.text || '';
        for (let offset: number = 1; offset <= node.nodeSize; offset++) {
            if (wordLimited && !endsOnWordBoundary(text, offset)) {
                continue;
            }
            positions.push(pos + offset);
        }
    });
    if (positions[positions.length - 1] !== doc.content.size) {
        positions.push(doc.content.size);
    }
    return positions;
}

/**
 * A word is kept only together with the separator that follows it. A cut
 * inside a word, or between a word and its trailing separator, is skipped.
 *
 * @param {string} text - Text node being cut.
 * @param {number} offset - Cut offset inside the text node.
 * @returns {boolean} True when the cut ends on a word boundary.
 */
function endsOnWordBoundary(text: string, offset: number): boolean {
    if (offset <= 0 || offset >= text.length) {
        return true;
    }
    const before: number = text.codePointAt(offset - 1);
    const after: number = text.codePointAt(offset);
    if (isWordChar(before) && isWordChar(after)) {
        return false;
    }
    return !(isWordChar(after) && !isWordChar(before));
}

/**
 * @param {number} code - Unicode code point.
 * @returns {boolean} True for a letter or number.
 */
function isWordChar(code: number): boolean {
    return /\p{L}|\p{N}/u.test(String.fromCodePoint(code));
}

/**
 * @param {number} code - Unicode code point.
 * @returns {boolean} True for an in-word apostrophe or hyphen.
 */
