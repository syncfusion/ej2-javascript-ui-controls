/**
 * Types shared by the comments module, its view model and its views.
 */

import { CommentMessage, CommentThread, ThreadAnchor, ThreadStatus } from '@syncfusion/ej2-headless-editor';

/**
 * How a thread is presented.
 *
 * - `inline` - A highlight on part of the text of a block.
 * - `block` - A whole block: a node that carries the `commentThreads` attribute
 *   (image, code block, rule, table), or a highlight that covers the entire text
 *   of one paragraph or heading.
 *
 * @hidden
 */
export type CommentThreadKind = 'inline' | 'block';

/**
 * One thread prepared for rendering.
 *
 * @hidden
 */
export interface CommentThreadView {
    /** Thread id. */
    id: string;
    /** Thread record from the comments engine. */
    thread: CommentThread;
    /** Anchor from the comments engine, or `null` before the thread is anchored. */
    anchor: ThreadAnchor | null;
    /** `open` or `resolved`. */
    status: ThreadStatus;
    /** Inline or block presentation. */
    kind: CommentThreadKind;
    /** Node type of the commented block (for example `paragraph` or `image`), or `''` when unknown. */
    blockType: string;
    /** Position of the block that holds the start of the anchor, or `-1` when it has no anchor. */
    blockPos: number;
    /** Commented text, used for the quote on inline cards and the snippet on block cards. */
    quote: string;
    /** First message of the thread, or `null` if it was deleted. */
    root: CommentMessage | null;
    /** Replies that are not deleted, oldest first. */
    replies: CommentMessage[];
    /** `true` when the anchor content was removed and the thread has no highlight. */
    isOrphaned: boolean;
}

/**
 * Statuses shown in the comments sidebar.
 *
 * @hidden
 */
export interface CommentFilterState {
    /** Show open threads. */
    open: boolean;
    /** Show resolved threads. */
    resolved: boolean;
}

/**
 * Relative time of a message, before localization.
 *
 * - `now` - Less than a minute ago.
 * - `minutes`, `hours`, `days` - `value` units ago.
 * - `date` - Older than a week; show the full date.
 *
 * @hidden
 */
export interface CommentRelativeTime {
    /** Unit of the relative time. */
    unit: 'now' | 'minutes' | 'hours' | 'days' | 'date';
    /** Number of units; `0` for `now` and `date`. */
    value: number;
}
