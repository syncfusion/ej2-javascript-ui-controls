import type {    ResizableNodeViewOptions,    ResizableNodeViewDirection,    ResizableNodeViewConfig} from './resizable-node-view.types';

/**
* ResizableNodeView — pure-DOM resize engine for the Headless Editor.
*
* Provides in-place drag-based resizing for atom nodes (images, videos, embeds) without any
* dependency on ProseMirror or external libraries. The wrapper is PM-free and can be used
* standalone in any HTML environment.
*
* **Usage:**
* - Wrap an element with {@link ResizableNodeView}
* - Provide an `onResizeStop` callback to persist the new dimensions (e.g., via `editor.commands.updateImage()`)
* - Optionally provide `onResize` and `onResizeStart` callbacks for interim feedback
* - Call `setSelected(true)` when the PM node is selected to show resize handles
* - Call `destroy()` when the node is removed to clean up listeners
*
* **Features:**
* - Multiple drag handle directions (configurable: top-left, top-right, bottom-left, bottom-right)
* - Minimum and maximum size constraints
* - Aspect ratio preservation option
* - Custom handle templates via `createCustomHandle()`
* - Keyboard support (arrow keys + Shift for fine tuning, Escape to cancel)
* - Touch and mouse event support
* - CSS class-based styling (configurable: wrapper, handle, resizing, selected states)
*
* @public
* @example
* const resizable = new ResizableNodeView({
*   element: imageElement,
*   onResizeStop: (width, height) => {
*     editor.commands.updateImage({ width, height });
*   },
*   options: {
*     directions: ['bottom-right'],
*     preserveAspectRatio: true,
*     min: { width: 50, height: 50 },
*     max: { width: 800, height: 600 }
*   }
* });
*/

export interface ResizableNodeViewModel {
    /** The wrapped element passed at construction. */
    element: HTMLElement;
    /** Public: wrapper element, also returned as NodeView `dom`. Always non-null after construction. */
    wrapper: HTMLElement;
    /** Public: optional content slot for consumers with editable children. */
    contentElement: HTMLElement | null;
}

