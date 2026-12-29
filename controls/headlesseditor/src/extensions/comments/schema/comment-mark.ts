/**
 * `commentThread` mark definition.
 *
 * Inline anchor for a comment thread. The mark carries a single
 * `threadId` string attribute and renders only `data-comment-thread="…"`
 *. The mark is `inclusive: false` so typing at its boundary
 * does not extend the thread, and `excludes: []` (an empty list) so the
 * schema adapter compiles it to PM's `excludes: ''`, which lets two
 * `commentThread` marks of the same type stack on one range.
 */

import type { MarkDefinition } from '../../../core/schema/types/mark-definition';
import type { AttributeDefinition } from '../../../core/schema/types/attribute-definition';

/**
 * The single attribute on the `commentThread` mark.
 *
 * `default: ''` keeps PM happy when the attribute is absent (it never
 * should be; the constructor always sets `threadId`).
 *
 * @hidden
 */
export const commentThreadIdAttribute: AttributeDefinition = {
    name: 'threadId',
    type: 'string',
    default: ''
};

/**
 * The `commentThread` mark.
 *
 * `inclusive: false` — typing at the boundary does not extend the thread.
 * `excludes: []` — the schema adapter compiles this to PM's `excludes: ''`,
 * which allows two `commentThread` marks to stack on one range. This is how overlapping threads are represented.
 *
 * @hidden
 */
export const commentThreadMarkDef: MarkDefinition = {
    name: 'commentThread',
    inclusive: false,
    excludes: [],
    attrs: [commentThreadIdAttribute]
};
