import { ItemRef } from '../../base/renderer/toolbar-action-handler';

/**
 * Arguments the audio module receives from quick toolbar actions.
 *
 * @hidden
 */
export interface AudioEventArgs {
    itemId?: string
    item: ItemRef
    originalEvent?: MouseEvent | KeyboardEvent
    selection?: Selection
    value?: unknown
}
