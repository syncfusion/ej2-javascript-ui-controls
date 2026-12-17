/**
 * Comments extension DOM specs.
 *
 * Identity-only DOM specs for the `commentThread` mark.
 * Block-attribute rendering is contributed through `globalAttributes`
 * (see `../schema/comment-block-attribute.ts`); the global-attribute
 * compiler applies it to the owning extension's node DOM spec without
 * the comments extension owning that node.
 */
import type { ExtensionDOMSpecs } from '../../../core/extensions/types';
import type { CommentsOptions } from '../models/comments-options';
import { commentThreadMarkDOM } from './comment-dom-specs';

export { commentThreadMarkDOM, readCommentThreadId } from './comment-dom-specs';

/**
 * Returns the DOM specs contributed by the comments extension.
 *
 * The mark spec is identity-only: `data-comment-thread` only,
 * no class, no style, no ARIA attribute. Hosts that want styled
 * highlights must target decoration classes, never the
 * mark's data attribute.
 *
 * @param {CommentsOptions} _options - Resolved extension options; unused because the specs are static.
 * @returns {ExtensionDOMSpecs} The DOM specs contributed by the extension.
 * @hidden
 */
export function commentDOMSpecs(_options: CommentsOptions): ExtensionDOMSpecs {
    return {
        marks: {
            commentThread: commentThreadMarkDOM
        }
    };
}
