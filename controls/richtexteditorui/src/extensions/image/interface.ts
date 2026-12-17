import { ItemRef } from '../../base/renderer/toolbar-action-handler';

/**
 * Arguments the image module receives from quick toolbar actions.
 *
 * @hidden
 */
export interface ImageEventArgs {
    itemId?: string
    item: ItemRef
    originalEvent?: MouseEvent | KeyboardEvent
    selection?: Selection
    value?: unknown
}
