/**
 * Thread tree operations (source spec 12-core-runtime.md §2). Functions mutate the given thread in place;
 * the runtime clones the thread before calling them so state stays immutable for subscribers.
 */
import { ThreadState, MessageNode, Segment, ThreadSummary, MessagePart, TextPart } from './types';
import { startOfDay } from './format';

/** Most follow-up suggestions kept and shown for an answer (streamed, host and seeded suggestions alike). */
export const MAX_SUGGESTIONS: number = 3;

/**
 * Reasons offered for a negative rating. The ids are stored and reported (`feedback` event, `sendFeedback`); their labels are
 * the `feedback.<id>` strings.
 */
export const FEEDBACK_REASONS: string[] = ['notFactual', 'didntFollow', 'wrongTool', 'tooLong', 'formatting'];

/**
 * Creates an empty thread.
 *
 * @param {string} id - Thread id.
 * @param {string} title - Title.
 * @param {boolean} temporary - Temporary chat.
 * @returns {ThreadState} Thread.
 */
export function createThread(id: string, title: string, temporary?: boolean): ThreadState {
    const now: number = Date.now();
    return {
        id: id, title: title, pinned: false, archived: false, temporary: !!temporary, createdAt: now, updatedAt: now,
        messages: {}, rootIds: [], activeRootIndex: 0, loaded: true
    };
}

/**
 * Shallow-clones a thread, its message map and every message (parts are copied on write by the reducer).
 *
 * @param {ThreadState} t - Thread.
 * @returns {ThreadState} Copy.
 */
export function cloneThread(t: ThreadState): ThreadState {
    const messages: { [id: string]: MessageNode } = {};
    for (const id of Object.keys(t.messages)) {
        messages[id as string] = t.messages[id as string];
    }
    return Object.assign({}, t, { messages: messages, rootIds: t.rootIds.slice() });
}

/**
 * Siblings of a message (its parent's children, or the roots).
 *
 * @param {ThreadState} t - Thread.
 * @param {MessageNode} n - Message.
 * @returns {string[]} Sibling ids.
 */
export function siblingsOf(t: ThreadState, n: MessageNode): string[] {
    return n.parentId ? t.messages[n.parentId].childIds : t.rootIds;
}

/**
 * Active path: the chain of messages shown, following the selected branch at each level (§2.2).
 *
 * @param {ThreadState} t - Thread.
 * @returns {MessageNode[]} Path.
 */
export function activePath(t: ThreadState): MessageNode[] {
    const path: MessageNode[] = [];
    if (!t) {
        return path;
    }
    let ids: string[] = t.rootIds;
    let index: number = t.activeRootIndex;
    while (ids && ids.length) {
        const node: MessageNode = t.messages[ids[Math.max(0, Math.min(index, ids.length - 1))]];
        if (!node) {
            break;
        }
        path.push(node);
        ids = node.childIds;
        index = node.activeChildIndex !== undefined && node.activeChildIndex !== null ? node.activeChildIndex : ids.length - 1;
    }
    return path;
}

/**
 * Adds a message under a parent (or as a root) and selects it (§2.3).
 *
 * @param {ThreadState} t - Thread (mutated).
 * @param {MessageNode} m - New message.
 * @returns {MessageNode} The message.
 */
export function addMessage(t: ThreadState, m: MessageNode): MessageNode {
    t.messages[m.id] = m;
    if (m.parentId) {
        const messageNode: MessageNode = Object.assign({}, t.messages[m.parentId]);
        messageNode.childIds = messageNode.childIds.concat([m.id]);
        messageNode.activeChildIndex = messageNode.childIds.length - 1;
        t.messages[messageNode.id] = messageNode;
    } else {
        t.rootIds = t.rootIds.concat([m.id]);
        t.activeRootIndex = t.rootIds.length - 1;
    }
    t.updatedAt = Math.max(Date.now(), m.createdAt);
    return m;
}

/**
 * Selects sibling `index` of the group that contains `messageId`.
 *
 * @param {ThreadState} t - Thread (mutated).
 * @param {string} messageId - Any message of the sibling group.
 * @param {number} index - 0-based index.
 * @returns {void}
 */
export function selectBranch(t: ThreadState, messageId: string, index: number): void {
    const messageNode: MessageNode = t.messages[messageId as string];
    if (!messageNode) {
        return;
    }
    if (messageNode.parentId) {
        const messageNode2: MessageNode = Object.assign({}, t.messages[messageNode.parentId]);
        messageNode2.activeChildIndex = Math.max(0, Math.min(index, messageNode2.childIds.length - 1));
        t.messages[messageNode2.id] = messageNode2;
    } else {
        t.activeRootIndex = Math.max(0, Math.min(index, t.rootIds.length - 1));
    }
}

/**
 * Branch position of a message.
 *
 * @param {ThreadState} t - Thread.
 * @param {MessageNode} n - Message.
 * @returns {Object} 0-based index and count.
 */
export function branchOf(t: ThreadState, n: MessageNode): { index: number; count: number } {
    const sib: string[] = siblingsOf(t, n);
    return { index: sib.indexOf(n.id), count: sib.length };
}

/**
 * Plain text of segments (mentions as "@Label" or "/Label" when `prefix`, else the label).
 *
 * @param {Segment[]} segs - Segments.
 * @param {boolean} prefix - Include trigger characters.
 * @returns {string} Text.
 */
export function segmentsText(segs: Segment[], prefix?: boolean): string {
    return (segs || []).map((s: Segment): string => s.type === 'text' ? (s.text || '') :
        (prefix ? (s.kind === 'skill' ? '/' : '@') : '') + (s.label || s.id || '')).join('');
}

/**
 * Text of an assistant message (text parts joined by blank lines).
 *
 * @param {MessageNode} n - Message.
 * @returns {string} Text.
 */
export function messageText(n: MessageNode): string {
    if (n.role === 'user') {
        return segmentsText(n.segments, true).trim();
    }
    return (n.parts || []).filter((p: MessagePart): boolean => p.type === 'text').map((p: MessagePart): string => (p as TextPart).text).join('\n\n');
}

/**
 * Title from the first prompt: ≤ 40 characters, cut at a word boundary, "…" when cut (§2.5).
 *
 * @param {string} text - Prompt text.
 * @returns {string} Title.
 */
export function titleFromText(text: string): string {
    const text2: string = (text || '').replace(/\s+/g, ' ').trim();
    if (text2.length <= 40) {
        return text2;
    }
    const head: string = text2.slice(0, 40);
    const ws: number = head.lastIndexOf(' ');
    return (ws > 0 ? head.slice(0, ws) : head).trim() + '…';
}

export type GroupKey = 'pinned' | 'today' | 'yesterday' | 'previous7Days' | 'older' | 'archived';

/**
 * Sidebar groups (§2.6). Temporary threads are excluded; empty groups are omitted.
 *
 * @param {ThreadSummary[]} threads - Threads.
 * @param {number} now - Current time.
 * @returns {Object[]} Groups in display order.
 */
export function groupThreads(threads: (ThreadSummary & { temporary?: boolean })[], now: number):
{ group: GroupKey; threads: ThreadSummary[] }[] {
    const day: number = 864e5;
    const s0: number = startOfDay(now);
    const list: ThreadSummary[] = threads.filter((t: ThreadSummary & { temporary?: boolean }): boolean => !t.temporary)
        .sort((a: ThreadSummary, b: ThreadSummary): number => b.updatedAt - a.updatedAt);
    const live: ThreadSummary[] = list.filter((t: ThreadSummary): boolean => !t.archived);
    const groups: { group: GroupKey; threads: ThreadSummary[] }[] = [
        { group: 'pinned', threads: live.filter((t: ThreadSummary): boolean => t.pinned) },
        { group: 'today', threads: live.filter((t: ThreadSummary): boolean => !t.pinned && t.updatedAt >= s0) },
        { group: 'yesterday', threads: live.filter((t: ThreadSummary): boolean => !t.pinned && t.updatedAt < s0 && t.updatedAt >= s0 - day) },
        {
            group: 'previous7Days',
            threads: live.filter((t: ThreadSummary): boolean => !t.pinned && t.updatedAt < s0 - day && t.updatedAt >= s0 - 7 * day)
        },
        { group: 'older', threads: live.filter((t: ThreadSummary): boolean => !t.pinned && t.updatedAt < s0 - 7 * day) },
        { group: 'archived', threads: list.filter((t: ThreadSummary): boolean => t.archived) }
    ];
    return groups.filter((g: { group: GroupKey; threads: ThreadSummary[] }): boolean => g.threads.length > 0);
}
