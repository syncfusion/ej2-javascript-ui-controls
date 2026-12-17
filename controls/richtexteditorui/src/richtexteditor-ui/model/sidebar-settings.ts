import { ChildProperty, Property } from '@syncfusion/ej2-base';
import { SidebarMode } from '../../common';

/**
 * Configures the editor-owned sidebar.
 *
 * The sidebar is a panel host shown beside the editor content. Features such as
 * AI AssistView, Comments and Version History register panels in it with
 * a sidebar panel request; the editor renders one header (icon and title of the visible
 * panel, panel actions, view menu, close button), a scrolling content area and a
 * pinned footer for each panel.
 *
 * Layout rules:
 * * The sidebar never grows with the content. When the editor is taller than the
 *   visible area of its scroll container, the sidebar occupies the editor's content
 *   row and follows the editor's height.
 * * While the sidebar is open, the content area of an auto-height editor is at least
 *   `minHeight` tall. A fixed-height editor keeps its height.
 * * With `type: 'Auto'`, the layout follows the editor's size, not the window:
 *   docked (`Push`) at `dockBreakpoint` and wider, a drawer (`Over`) below it. The
 *   drawer keeps the configured width below `overlayBreakpoint`; short editors use
 *   the floating layout. Sidebar state and panel callbacks continue to report `Auto`.
 *
 * The sidebar is the ej2 navigations `Sidebar` component.
 */
export class SidebarSettings extends ChildProperty<SidebarSettings> {
    /**
     * Side of the editor the sidebar opens on: `'Left'` or `'Right'`. The side is
     * physical, so `'Right'` stays on the right in right-to-left mode.
     *
     * @type {string}
     * @aspType string
     * @default 'Right'
     */
    @Property('Right')
    public position: 'Left' | 'Right';

    /**
     * How the sidebar is laid out against the editor content:
     * * `'Auto'` - Picks the layout from the editor width (see `dockBreakpoint` and
     *   `overlayBreakpoint`).
     * * `'Push'` - Docked beside the content. The content area gets narrower.
     * * `'Over'` - A drawer over the content edge. The content does not reflow.
     * * `'Floating'` - A card floating over the content area, inset from its edges, with
     *   rounded corners and a shadow.
     *
     * The user can switch between the sidebar and floating views from the header view menu
     * while the sidebar is open.
     *
     * @type {SidebarMode}
     * @default 'Push'
     */
    @Property('Push')
    public type: SidebarMode

    /**
     * Opens the sidebar when the first panel is added.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public isOpen: boolean;

    /**
     * Stacking order (z-index) of the sidebar. Applicable only when the sidebar
     * is in `'Over'` type mode. Ensures the sidebar floats above other content.
     *
     * @aspType int
     * @type {string | number}
     * @default 1000
     */
    @Property(1000)
    public zIndex: string | number;

    /**
     * Width of the sidebar. Accepts a number (pixels) or a CSS length such as `'320px'`.
     * The sidebar keeps this width in the automatic drawer layout below
     * `overlayBreakpoint`.
     *
     * @aspType string
     * @type {string | number}
     * @default '360px'
     */
    @Property('360px')
    public width: string | number;

    /**
     * Minimum height of the sidebar, in pixels. While the sidebar is open, an auto-height
     * editor (`height: 'auto'`) grows its content area to at least this height. A fixed-height
     * editor keeps its height, and the sidebar fits its content area with a compact header.
     *
     * @aspType string
     * @type {string | number}
     * @default '360px'
     */
    @Property('360px')
    public minHeight: string | number;

    /**
     * Editor width, in pixels, at or above which `type: 'Auto'` docks the sidebar
     * beside the content (`'Push'` layout).
     *
     * @aspType string
     * @type {string | number}
     * @default '960px'
     */
    @Property('960px')
    public dockBreakpoint: string | number;

    /**
     * Editor width, in pixels, at or above which `type: 'Auto'` shows the sidebar as a
     * drawer over the content (`'Over'` layout). Below it, the automatic layout uses
     * the configured sidebar width.
     *
     * @aspType string
     * @type {string | number}
     * @default '600px'
     */
    @Property('600px')
    public overlayBreakpoint: string | number;
}
