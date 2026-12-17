import { ItemRef } from '../../base/renderer/toolbar-action-handler';

/**
 * Arguments the video module receives from quick toolbar actions.
 *
 * @hidden
 */
export interface VideoEventArgs {
    itemId?: string
    item: ItemRef
    originalEvent?: MouseEvent | KeyboardEvent
    selection?: Selection
    value?: unknown
}
