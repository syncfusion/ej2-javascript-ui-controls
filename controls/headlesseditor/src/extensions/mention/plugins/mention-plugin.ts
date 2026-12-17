/**
 * Mention ProseMirror plugin.
 *
 * Responsibilities (no trigger detection, no popup, no user lookup):
 * 1. Registers the configured limits for the editor schema so commands can
 *    validate without an editor lookup.
 * 2. Applies the paste policy: mention spans in external clipboard HTML paste
 *    as plain text unless the application opted into trusted sources.
 * 3. Completes an insertion whose typed query was removed in its own transaction
 *    (see `buildMentionTransaction`) and closes the undo group after it, so text
 *    typed after the mention is undone separately.
 * 4. Keeps mention nodes free of formatting marks (bold, italic, …). Only the
 *    configured structural marks (tracked deletion, comment threads) may wrap
 *    a mention.
 */
import { AddMarkStep, PMEditorState, PMMark, PMNode, PMNodeType, PMPlugin, PMPluginKey, PMStep, PMTransaction } from '../../../pm/pm-guard';
import { markUndoClose } from '../../../pm/adapters/undo-boundary';
import { buildMentionInsertion } from '../commands/insert-mention';
import { MENTION_NODE, MentionAttributes, MentionLimits, registerMentionLimits, stripMentionSpans } from '../mention-utils';

/** Plugin key of the mention plugin. */
export const mentionPluginKey: PMPluginKey = new PMPluginKey('mention');

/**
 * Paste policy for mention spans found in clipboard HTML.
 *
 * - `'text'` (default): mention spans from other sources paste as plain text.
 * - `'trusted'`: mention spans are kept when `isTrustedSource` returns `true`
 *   (or for every source when no callback is given).
 */
export type MentionPastePolicy = 'text' | 'trusted';

/**
 * Settings the plugin needs from the extension options.
 *
 * @hidden
 */
export interface MentionPluginSettings {
    limits: MentionLimits;
    pastePolicy: MentionPastePolicy;
    isTrustedSource?: (html: string) => boolean;
    allowedMarks: readonly string[];
    /** Returns the current editor schema hash, used to recognize same-editor copies. */
    schemaHash: () => string | null;
}

/**
 * Decides whether mention spans in clipboard HTML may keep their structure.
 *
 * Content copied from an editor with the same schema carries
 * `data-sf-schema="<hash>"`. Recognizing it is a usability convenience, not a
 * trust signal: the HTML can be forged, so applications must still validate
 * mention IDs server-side before notifying anyone.
 *
 * @param {string} html - Clipboard HTML.
 * @param {MentionPluginSettings} settings - Plugin settings.
 * @returns {boolean} True when mention spans may be parsed as mentions.
 * @hidden
 */
export function keepPastedMentions(html: string, settings: MentionPluginSettings): boolean {
    if (settings.pastePolicy === 'trusted') {
        return typeof settings.isTrustedSource === 'function' && settings.isTrustedSource(html) === true;
    }
    const hash: string | null = settings.schemaHash();
    return !!hash && html.indexOf('data-sf-schema="' + hash + '"') !== -1;
}

/**
 * Creates the mention plugin.
 *
 * @param {MentionPluginSettings} settings - Plugin settings.
 * @returns {PMPlugin} The plugin.
 * @hidden
 */
export function createMentionPlugin(settings: MentionPluginSettings): PMPlugin {
    return new PMPlugin({
        key: mentionPluginKey,
        state: {
            init(_config: unknown, state: PMEditorState): null {
                registerMentionLimits(state.schema, settings.limits);
                return null;
            },
            apply(): null {
                return null;
            }
        },
        props: {
            transformPastedHTML(html: string): string {
                if (typeof html !== 'string' || html.indexOf('data-mention-id') === -1) {
                    return html;
                }
                return keepPastedMentions(html, settings) ? html : stripMentionSpans(html);
            }
        },
        appendTransaction(transactions: readonly PMTransaction[], _old: PMEditorState, state: PMEditorState): PMTransaction | null {
            const fix: PMTransaction | null = stripMarksFromMentions(transactions, state, settings.allowedMarks);
            if (fix) {
                return fix;
            }
            const pending: PendingInsertion | null = findPendingInsertion(transactions);
            if (pending) {
                const type: PMNodeType | undefined = state.schema.nodes[MENTION_NODE as string];
                return type
                    ? buildMentionInsertion(state, pending.at, { from: pending.at, to: pending.at, attrs: pending.attrs, type })
                    : null;
            }
            return null;
        }
    });
}

/**
 * Creates the plugin that closes the undo group after a mention insertion, so
 * text typed after the mention is undone separately.
 *
 * It is a second plugin on purpose: ProseMirror never shows a plugin the
 * transactions it appended itself, and the insertion may be appended by the
 * mention plugin.
 *
 * @returns {PMPlugin} The plugin.
 * @hidden
 */
export function createMentionUndoGroupPlugin(): PMPlugin {
    return new PMPlugin({
        key: new PMPluginKey('mentionUndoGroup'),
        appendTransaction(transactions: readonly PMTransaction[], _old: PMEditorState, state: PMEditorState): PMTransaction | null {
            const inserted: boolean = transactions.some((tr: PMTransaction): boolean => {
                const meta: { action?: string } | undefined = tr.getMeta('mention') as { action?: string } | undefined;
                return !!meta && meta.action === 'insert';
            });
            return inserted ? markUndoClose(state.tr) : null;
        }
    });
}

/** A mention whose typed query was just removed and whose node is still to be inserted. */
interface PendingInsertion {
    at: number;
    attrs: MentionAttributes;
}

/**
 * Finds the mention insertion announced by the query-removal transaction and
 * maps its position through the transactions applied after it.
 *
 * @param {PMTransaction[]} transactions - Transactions just applied.
 * @returns {PendingInsertion | null} The pending insertion, or null when there is none.
 * @hidden
 */
function findPendingInsertion(transactions: readonly PMTransaction[]): PendingInsertion | null {
    for (let i: number = 0; i < transactions.length; i++) {
        const meta: { action?: string; at?: number; attrs?: MentionAttributes } | undefined =
            transactions[i as number].getMeta('mention') as { action?: string; at?: number; attrs?: MentionAttributes } | undefined;
        if (meta && meta.action === 'insertPending' && typeof meta.at === 'number' && meta.attrs) {
            let at: number = meta.at;
            for (let j: number = i + 1; j < transactions.length; j++) {
                at = transactions[j as number].mapping.map(at);
            }
            return { at, attrs: meta.attrs };
        }
    }
    return null;
}

/**
 * Removes formatting marks that a transaction placed on mention nodes.
 *
 * Only the ranges the transactions touched are scanned.
 *
 * @param {PMTransaction[]} transactions - Transactions just applied.
 * @param {PMEditorState} state - Resulting state.
 * @param {string[]} allowedMarks - Mark names allowed on mentions.
 * @returns {PMTransaction | null} A follow-up transaction, or null when nothing needs removing.
 * @hidden
 */
export function stripMarksFromMentions(
    transactions: readonly PMTransaction[],
    state: PMEditorState,
    allowedMarks: readonly string[]
): PMTransaction | null {
    if (!state.schema.nodes[MENTION_NODE as string]) {
        return null;
    }
    const ranges: Array<{ from: number; to: number }> = [];
    for (let t: number = 0; t < transactions.length; t++) {
        const tr: PMTransaction = transactions[t as number];
        if (!tr.docChanged) {
            continue;
        }
        for (let i: number = 0; i < tr.steps.length; i++) {
            const step: PMStep = tr.steps[i as number];
            const rest: { map: (pos: number, assoc?: number) => number } = tr.mapping.slice(i + 1);
            const later: (pos: number, assoc: number) => number = (pos: number, assoc: number): number => {
                let mapped: number = rest.map(pos, assoc);
                for (let n: number = t + 1; n < transactions.length; n++) {
                    mapped = transactions[n as number].mapping.map(mapped, assoc);
                }
                return mapped;
            };
            if (step instanceof AddMarkStep) {
                ranges.push({ from: later(step.from, 1), to: later(step.to, -1) });
                continue;
            }
            step.getMap().forEach((_oldStart: number, _oldEnd: number, newStart: number, newEnd: number): void => {
                ranges.push({ from: later(newStart, 1), to: later(newEnd, -1) });
            });
        }
    }
    if (ranges.length === 0) {
        return null;
    }
    const size: number = state.doc.content.size;
    let fix: PMTransaction | null = null;
    for (let r: number = 0; r < ranges.length; r++) {
        const from: number = Math.max(0, Math.min(ranges[r as number].from, size));
        const to: number = Math.max(from, Math.min(ranges[r as number].to, size));
        if (to <= from) {
            continue;
        }
        state.doc.nodesBetween(from, to, (node: PMNode, pos: number): boolean => {
            if (node.type.name !== MENTION_NODE) {
                return true;
            }
            const disallowed: PMMark[] = node.marks.filter((mark: PMMark): boolean => allowedMarks.indexOf(mark.type.name) === -1);
            if (disallowed.length > 0) {
                fix = fix || state.tr;
                disallowed.forEach((mark: PMMark): void => {
                    fix.removeMark(pos, pos + node.nodeSize, mark);
                });
            }
            return false;
        });
    }
    if (fix) {
        (fix as PMTransaction).setMeta('mention', { action: 'normalizeMarks' });
    }
    return fix;
}
