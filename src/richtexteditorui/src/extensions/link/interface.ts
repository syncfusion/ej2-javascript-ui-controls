import { ItemRef } from '../../base/renderer/toolbar-action-handler';

/**
 * Arguments the link module receives from toolbar, quick toolbar and dialog actions.
 */
export interface LinkEventArgs {
    itemId: string
    item: ItemRef
    originalEvent: MouseEvent | KeyboardEvent
    selection?: Selection
    element?: HTMLElement
}
