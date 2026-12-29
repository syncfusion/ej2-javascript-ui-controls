// eslint-disable-next-line @typescript-eslint/triple-slash-reference
///<reference path='../common/base-model.d.ts'/>
import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Collection, ChildProperty } from '@syncfusion/ej2-base';
import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { TextBox } from '@syncfusion/ej2-inputs';
import { Message, Skeleton } from '@syncfusion/ej2-notifications';
import { Sidebar } from '@syncfusion/ej2-navigations';
import { Tooltip } from '@syncfusion/ej2-popups';
import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';
import { FloatingMode, FloatingHandle, openFloating } from '../common/floating';
import { renderIcon, PrimitiveIconName } from '../common/icons';
import { formatBytes } from '../common/format';
import { setTokens } from '../common/dom';
import { ConversationGroupBy, ConversationManagerAction, ConversationGroupData, BuiltGroups, ConversationMatch } from './core';
import { buildGroups, mergeResults, listableItems, findRange, timeLabel, availableActions, buildTree, validateImportFile } from './core';
import { ConversationGroupInfo, groupOf } from './core';
import { ConversationTreeRow, ConversationSidebarType, ConversationSidebarMode, sidebarMode, parseDuration } from './core';
import { ConversationManagerPrimitiveModel, ConversationItemModel, ConversationNavItemModel } from './conversation-manager-model';
import { ConversationFooterItemModel, ConversationFooterMenuItemModel } from './conversation-manager-model';

/**
 * The expanded state of the collapsible parts of the list.
 */
export interface ConversationSectionState {
    /** Index access by section key. */
    [key: string]: boolean | undefined;
    /** Whether the Pinned section is expanded (`groupBy: 'Recents'`). */
    pinned?: boolean;
    /** Whether the Recents section is expanded (`groupBy: 'Recents'`). */
    recents?: boolean;
    /** Whether the Archived disclosure is expanded. */
    archived?: boolean;
}

/**
 * A message-text match supplied by the application.
 */
export interface ConversationSearchResult {
    /** The conversation id. */
    id: string;
    /** The matching text, shown as the preview line. */
    snippet?: string;
}

/**
 * How branches are shown: as flat rows with a label, or nested under their parent.
 * ```props
 * Flat :- Branches are separate rows with a "Branched from" label.
 * Nested :- Branches are indented under their parent.
 * ```
 */
export type BranchDisplay = 'Flat' | 'Nested';

/**
 * A date group of the list.
 */
export type ConversationGroup = 'Pinned' | 'Today' | 'Yesterday' | 'Previous7Days' | 'Previous30Days' | 'Older';

/**
 * The edge of the Sidebar target the panel sits at.
 * ```props
 * Left :- The panel is at the left edge (mirrored with `enableRtl`).
 * Right :- The panel is at the right edge (mirrored with `enableRtl`).
 * ```
 */
export type ConversationSidebarPosition = 'Left' | 'Right';

/**
 * A section of the list that can collapse.
 */
export type ConversationSection = 'Pinned' | 'Recents' | 'Archived' | string;

/**
 * Arguments of the `select` event, raised before another conversation becomes the active one.
 */
export interface ConversationSelectEventArgs {
    /** The id of the conversation to activate. */
    id: string;
    /** The id of the conversation that was active. */
    previousId: string;
    /** The conversation, as the application supplied it. */
    item: ConversationItemModel;
    /** `true` when the user made the change. */
    isInteracted: boolean;
    /** Set to `true` to keep the current conversation active. */
    cancel: boolean;
}

/**
 * Arguments of the `create` event.
 */
export interface ConversationCreateEventArgs {
    /** Set to `true` to keep the search text. */
    cancel: boolean;
}

/**
 * Arguments of the `rename` event.
 */
export interface ConversationRenameEventArgs {
    /** The conversation id. */
    id: string;
    /** The conversation, as the application supplied it. */
    item: ConversationItemModel;
    /** The current title. */
    oldTitle: string;
    /** The new, trimmed title. */
    title: string;
    /** Set to `true` to keep the old title. */
    cancel: boolean;
}

/**
 * Arguments of the pin, archive, restore, delete, deleteCommit and branch events.
 */
export interface ConversationActionEventArgs {
    /** The action. */
    action: ConversationManagerAction;
    /** The ids of the conversations. */
    ids: string[];
    /** The conversations, as the application supplied them. */
    items: ConversationItemModel[];
    /** The new pinned value of a Pin or Unpin. */
    pinned?: boolean;
    /** Set to `true` to cancel the action. */
    cancel: boolean;
}

/**
 * Arguments of the `restore` event.
 */
export interface ConversationRestoreEventArgs extends ConversationActionEventArgs {
    /** Where the restore came from. */
    source: 'Archive' | 'Undo';
}

/**
 * Arguments of the `search` event.
 */
export interface ConversationSearchEventArgs {
    /** The query. */
    query: string;
    /** Message-text matches; the handler adds its own. */
    results: ConversationSearchResult[];
    /** Set to `true` to ignore the results added to `results`. */
    cancel: boolean;
}

/**
 * Arguments of the `sectionToggle` event.
 */
export interface ConversationSectionToggleEventArgs {
    /** The section. */
    section: ConversationSection;
    /** The new state: `true` when the section expands. */
    expanded: boolean;
    /** `true` when the user made the change. */
    isInteracted: boolean;
    /** Set to `true` to keep the section as it is. */
    cancel: boolean;
}

/**
 * Arguments of the `import` event.
 */
export interface ConversationImportEventArgs {
    /** The chosen file. */
    file: File;
    /** The file name. */
    fileName: string;
    /** The size in bytes. */
    size: number;
    /** The file text. */
    text: string;
    /** The parsed JSON of a `.json` file. */
    json: Object;
    /** Set to an error text to reject the file. */
    error: string;
    /** Set to `true` to show no notice. */
    cancel: boolean;
}

/**
 * Arguments of the `export` event.
 */
export interface ConversationExportEventArgs {
    /** The ids to export. */
    ids: string[];
    /** The conversations, as the application supplied them. */
    items: ConversationItemModel[];
    /** The chosen format. */
    format: string;
    /** The file content; the application sets it. */
    content: string | Blob;
    /** The download file name. */
    fileName: string;
    /** The MIME type. */
    mimeType: string;
    /** Set to `true` to download nothing. */
    cancel: boolean;
}

/**
 * Why the panel opened or closed.
 */
export type ConversationOpenReason = 'Toggle' | 'Backdrop' | 'DocumentClick' | 'Swipe' | 'Escape' | 'Select' | 'Resize' | 'Api';

/**
 * Arguments of the `openChange` event.
 */
export interface ConversationOpenChangeEventArgs {
    /** The new open state. */
    isOpen: boolean;
    /** The open state before the change. */
    previousIsOpen: boolean;
    /** `true` when the panel shows the docked rail. */
    docked: boolean;
    /** The reason. */
    reason: ConversationOpenReason;
    /** `true` when the user made the change. */
    isInteracted: boolean;
    /** Set to `true` to keep the panel as it is. */
    cancel: boolean;
}

/**
 * Arguments of the `navItemClick` event.
 */
export interface ConversationNavItemClickEventArgs {
    /** The navigation item. */
    item: ConversationNavItemModel;
    /** `true` when the user made the change. */
    isInteracted: boolean;
    /** Set to `true` to stop further handling. */
    cancel: boolean;
}

/**
 * Arguments of the `footerItemClick` event.
 */
export interface ConversationFooterItemClickEventArgs {
    /** The footer row or menu item. */
    item: ConversationFooterItemModel | ConversationFooterMenuItemModel;
    /** The footer row of a menu item; `null` for a row. */
    parentItem: ConversationFooterItemModel;
    /** `true` when the user made the change. */
    isInteracted: boolean;
    /** Set to `true` to stop further handling. */
    cancel: boolean;
}

/**
 * A conversation shown in the list. The application owns the collection; the control never changes an item.
 */
export class ConversationItem extends ChildProperty<ConversationItem> {
    /**
     * The unique id.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * The title. An empty title shows the localized "Untitled".
     *
     * @default ''
     */
    @Property('')
    public title: string;

    /**
     * The last update, as a timestamp or a date. It drives the grouping and the time label.
     *
     * @default null
     */
    @Property(null)
    public updatedAt: number | Date;

    /**
     * The creation time.
     *
     * @default null
     */
    @Property(null)
    public createdAt: number | Date;

    /**
     * The one-line plain-text preview, usually the last message.
     *
     * @default ''
     */
    @Property('')
    public preview: string;

    /**
     * Pins the conversation to the top.
     *
     * @default false
     */
    @Property(false)
    public pinned: boolean;

    /**
     * Moves the conversation to the Archived disclosure.
     *
     * @default false
     */
    @Property(false)
    public archived: boolean;

    /**
     * A temporary conversation is never listed, counted or searched.
     *
     * @default false
     */
    @Property(false)
    public temporary: boolean;

    /**
     * Shows the "Generating" marker and removes Archive and Delete.
     *
     * @default false
     */
    @Property(false)
    public running: boolean;

    /**
     * The id of the conversation this one branches from.
     *
     * @default ''
     */
    @Property('')
    public parentId: string;

    /**
     * The branch label, for example `from "Plan the launch" · message 4`.
     *
     * @default ''
     */
    @Property('')
    public branchLabel: string;

    /**
     * The number of messages.
     *
     * @default null
     */
    @Property(null)
    public messageCount: number;

    /**
     * CSS classes of the item icon.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * Opaque application context (draft, model, agent). The control never reads, clones or renders it and passes
     * it by reference in every event and template.
     *
     * @default null
     */
    @Property(null)
    public data: Object;
}

/**
 * A navigation row of the panel.
 */
export class ConversationNavItem extends ChildProperty<ConversationNavItem> {
    /**
     * The id.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * The text.
     *
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * CSS classes of the icon.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * Disables the row.
     *
     * @default false
     */
    @Property(false)
    public disabled: boolean;

    /**
     * A short badge text.
     *
     * @default ''
     */
    @Property('')
    public badge: string;
}

/**
 * An item of a footer row's menu.
 */
export class ConversationFooterMenuItem extends ChildProperty<ConversationFooterMenuItem> {
    /**
     * The id.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * The text.
     *
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * CSS classes of the icon.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * Disables the item.
     *
     * @default false
     */
    @Property(false)
    public disabled: boolean;
}

/**
 * A row of the panel footer.
 */
export class ConversationFooterItem extends ChildProperty<ConversationFooterItem> {
    /**
     * The id.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * The text.
     *
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * The second line.
     *
     * @default ''
     */
    @Property('')
    public description: string;

    /**
     * CSS classes of the icon.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * Text of the avatar, for example initials.
     *
     * @default ''
     */
    @Property('')
    public avatarText: string;

    /**
     * Disables the row.
     *
     * @default false
     */
    @Property(false)
    public disabled: boolean;

    /**
     * The items of the row's menu.
     *
     * @default []
     */
    @Collection<ConversationFooterMenuItemModel>([], ConversationFooterMenuItem)
    public menuItems: ConversationFooterMenuItemModel[];
}

interface RowEntry {
    element: HTMLElement;
    signature: string;
}

interface SidebarEventArgs {
    cancel: boolean;
    isInteracted: boolean;
    event: Event;
}

interface ResizeObserverLike {
    observe(target: Element): void;
    disconnect(): void;
}

const FOCUSABLE_SELECTOR: string = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]';
const LONG_PRESS_MS: number = 500;
const LONG_PRESS_MOVE_PX: number = 10;
const USER_ACTION_WINDOW_MS: number = 1000;
const MAX_ANIMATED_ROWS: number = 50;
const MAX_STAGGERED_ROWS: number = 5;
const DEFAULT_NARROW_WIDTH: number = 280;
const DEFAULT_SHEET_BREAKPOINT: number = 480;

const ARCHIVED_ID_SUFFIX: string = '_archived';
const SUCCESS_NOTICE_MS: number = 4000;

interface MenuEntry {
    action: string;
    text: string;
    danger?: boolean;
    radio?: boolean;
    children?: MenuEntry[];
}

/**
 * The ConversationManager primitive lists conversations in a chat-history panel: date groups, pinned and archived
 * conversations, search, a row menu and inline rename. It is a controlled control: every action raises a cancelable
 * event and the application owns the `conversations` collection.
 * ```html
 * <div id="history"></div>
 * ```
 * ```typescript
 * <script>
 *   var history = new ConversationManagerPrimitive({ conversations: [{ id: 'c1', title: 'Trip', updatedAt: Date.now() }] });
 *   history.appendTo('#history');
 * </script>
 * ```
 */
@NotifyPropertyChanges
export class ConversationManagerPrimitive extends PrimitiveBase implements INotifyPropertyChanged {
    /**
     * The conversations. The application owns them; the control never changes an item.
     *
     * @default []
     */
    @Collection<ConversationItemModel>([], ConversationItem)
    public conversations: ConversationItemModel[];

    /**
     * The id of the open conversation. The control sets it after an uncancelled `select`; it is not persisted.
     *
     * @default ''
     */
    @Property('')
    public activeId: string;

    /**
     * Message-text matches the application found for the current query.
     *
     * @default null
     */
    @Property(null)
    public searchResults: ConversationSearchResult[];

    /**
     * The search text. Persisted.
     *
     * @default ''
     */
    @Property('')
    public searchText: string;

    /**
     * The ids of the expanded branch parents in `Nested` display. Persisted.
     *
     * @default []
     */
    @Property([])
    public expandedBranches: string[];

    /**
     * How the active conversations are grouped: `Date` (Pinned and date groups, default), `Recents` or `None`.
     *
     * @isenumeration true
     * @default 'Date'
     * @asptype ConversationGroupBy
     */
    @Property('Date')
    public groupBy: ConversationGroupBy;

    /**
     * The expanded state of the Archived disclosure and of the Pinned and Recents sections. Persisted.
     *
     * @default { pinned: true, recents: true, archived: false }
     */
    @Property({ pinned: true, recents: true, archived: false })
    public sectionState: ConversationSectionState;

    /**
     * How branches are shown.
     *
     * @isenumeration true
     * @default 'Flat'
     * @asptype BranchDisplay
     */
    @Property('Flat')
    public branchDisplay: BranchDisplay;

    /**
     * Asks for confirmation before a delete.
     *
     * @default true
     */
    @Property(true)
    public confirmDelete: boolean;

    /**
     * How long, in milliseconds, the Undo bar stays after a delete. `0` shows no Undo bar.
     *
     * @default 5000
     */
    @Property(5000)
    public undoTimeout: number;

    /**
     * The actions the row menu may offer.
     *
     * @default ['Pin', 'Rename', 'Branch', 'Export', 'Archive', 'Restore', 'Delete']
     */
    @Property(['Pin', 'Rename', 'Branch', 'Export', 'Archive', 'Restore', 'Delete'])
    public actions: ConversationManagerAction[];

    /**
     * The file extensions or MIME types accepted for importing. An empty array hides Import.
     *
     * @default ['.json']
     */
    @Property(['.json'])
    public importFormats: string[];

    /**
     * The largest file size accepted for importing, in bytes.
     *
     * @default 5242880
     */
    @Property(5242880)
    public maxImportSize: number;

    /**
     * The export formats. An empty array hides Export and Export all.
     *
     * @default ['Markdown', 'Json']
     */
    @Property(['Markdown', 'Json'])
    public exportFormats: string[];

    /**
     * The `maxlength` of the rename input.
     *
     * @default 120
     */
    @Property(120)
    public titleMaxLength: number;

    /**
     * Shows loading skeleton rows.
     *
     * @default false
     */
    @Property(false)
    public loading: boolean;

    /**
     * The debounce, in milliseconds, of the `search` event.
     *
     * @default 200
     */
    @Property(200)
    public searchDelay: number;

    /**
     * How menus and the delete confirmation open: `Auto` (a sheet at 480px or below), `Popover` or `Sheet`.
     *
     * @isenumeration true
     * @default 'Auto'
     * @asptype FloatingMode
     */
    @Property('Auto')
    public popupMode: FloatingMode;

    /**
     * Whether the panel is open.
     *
     * @default true
     */
    @Property(true)
    public isOpen: boolean;

    /**
     * The panel type: `Auto` is Push above 768px of target width and Over below.
     *
     * @default 'Auto'
     */
    @Property('Auto')
    public sidebarType: ConversationSidebarType;

    /**
     * The panel width.
     *
     * @default '280px'
     */
    @Property('280px')
    public sidebarWidth: string;

    /**
     * The edge the panel docks to.
     *
     * @default 'Left'
     */
    @Property('Left')
    public position: ConversationSidebarPosition;

    /**
     * The element or selector the panel is relative to. `null` is the host's parent.
     *
     * @default null
     */
    @Property(null)
    public target: string | HTMLElement;

    /**
     * Shows the built-in Search navigation item.
     *
     * @default true
     */
    @Property(true)
    public showSearch: boolean;

    /**
     * Shows the built-in New chat navigation item.
     *
     * @default true
     */
    @Property(true)
    public showNewButton: boolean;

    /**
     * Shows the preview line of a row.
     *
     * @default false
     */
    @Property(false)
    public showPreview: boolean;

    /**
     * Shows the time label of a row.
     *
     * @default false
     */
    @Property(false)
    public showTime: boolean;

    /**
     * Shows the Archived disclosure.
     *
     * @default true
     */
    @Property(true)
    public showArchived: boolean;

    /**
     * The title in the panel header.
     *
     * @default ''
     */
    @Property('')
    public headerTitle: string;

    /**
     * The navigation rows after New chat and Search.
     *
     * @default []
     */
    @Collection<ConversationNavItemModel>([], ConversationNavItem)
    public navItems: ConversationNavItemModel[];

    /**
     * The footer rows.
     *
     * @default []
     */
    @Collection<ConversationFooterItemModel>([], ConversationFooterItem)
    public footerItems: ConversationFooterItemModel[];

    /**
     * The id of the selected navigation row.
     *
     * @default ''
     */
    @Property('')
    public selectedNavItem: string;

    /**
     * Enables the docked rail.
     *
     * @default true
     */
    @Property(true)
    public enableDock: boolean;

    /**
     * The width of the docked rail.
     *
     * @default '48px'
     */
    @Property('48px')
    public dockSize: string;

    /**
     * CSS classes of the panel toggle icon.
     *
     * @default ''
     */
    @Property('')
    public panelIconCss: string;

    /**
     * CSS classes of the New chat icon.
     *
     * @default ''
     */
    @Property('')
    public newIconCss: string;

    /**
     * CSS classes of the Search icon.
     *
     * @default ''
     */
    @Property('')
    public searchIconCss: string;

    /**
     * CSS classes of the more button icon.
     *
     * @default ''
     */
    @Property('')
    public moreIconCss: string;

    /**
     * CSS classes of the pin icon.
     *
     * @default ''
     */
    @Property('')
    public pinIconCss: string;

    /**
     * CSS classes of the branch icon.
     *
     * @default ''
     */
    @Property('')
    public branchIconCss: string;

    /**
     * CSS classes of the archive icon.
     *
     * @default ''
     */
    @Property('')
    public archiveIconCss: string;

    /**
     * CSS classes of the delete icon.
     *
     * @default ''
     */
    @Property('')
    public deleteIconCss: string;

    /**
     * CSS classes of the Import icon.
     *
     * @default ''
     */
    @Property('')
    public importIconCss: string;

    /**
     * CSS classes of the export icon.
     *
     * @default ''
     */
    @Property('')
    public exportIconCss: string;

    /**
     * Template of the header title. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public headerTemplate: string | Function;

    /**
     * Template of each row's content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public itemTemplate: string | Function;

    /**
     * Template of each group label. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public groupHeaderTemplate: string | Function;

    /**
     * Template shown when there are no conversations. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public emptyTemplate: string | Function;

    /**
     * Template shown when a search has no match. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public noResultsTemplate: string | Function;

    /**
     * Template of the Undo bar. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public undoTemplate: string | Function;

    /**
     * Template of the footer content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public footerTemplate: string | Function;

    /**
     * Triggers when the ConversationManager is created.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Object>;

    /**
     * Triggers before another conversation becomes active. Set `cancel` to keep the current one.
     *
     * @event select
     */
    @Event()
    public select: EmitType<ConversationSelectEventArgs>;

    /**
     * Triggers when New chat is activated. The control adds no conversation.
     *
     * @event create
     */
    @Event()
    public create: EmitType<ConversationCreateEventArgs>;

    /**
     * Triggers when a rename commits. The control does not change the title.
     *
     * @event rename
     */
    @Event()
    public rename: EmitType<ConversationRenameEventArgs>;

    /**
     * Triggers when Pin or Unpin is chosen. `pinned` is the new value.
     *
     * @event pin
     */
    @Event()
    public pin: EmitType<ConversationActionEventArgs>;

    /**
     * Triggers when Archive is chosen.
     *
     * @event archive
     */
    @Event()
    public archive: EmitType<ConversationActionEventArgs>;

    /**
     * Triggers when Restore is chosen on an archived row, or Undo is chosen after a delete.
     *
     * @event restore
     */
    @Event()
    public restore: EmitType<ConversationRestoreEventArgs>;

    /**
     * Triggers when a delete is confirmed.
     *
     * @event delete
     */
    @Event()
    public delete: EmitType<ConversationActionEventArgs>;

    /**
     * Triggers when a delete can no longer be undone. It cannot be cancelled.
     *
     * @event deleteCommit
     */
    @Event()
    public deleteCommit: EmitType<ConversationActionEventArgs>;

    /**
     * Triggers when Branch is chosen. The application creates the new conversation.
     *
     * @event branch
     */
    @Event()
    public branch: EmitType<ConversationActionEventArgs>;

    /**
     * Triggers `searchDelay` milliseconds after the search text changed. Add message-text matches to `results`.
     *
     * @event search
     */
    @Event()
    public search: EmitType<ConversationSearchEventArgs>;

    /**
     * Triggers when the Archived disclosure or an Optional section expands or collapses.
     *
     * @event sectionToggle
     */
    @Event()
    public sectionToggle: EmitType<ConversationSectionToggleEventArgs>;

    /**
     * Triggers when a chosen file passes the checks and has been read. Set `error` to reject it.
     *
     * @event import
     */
    @Event()
    public import: EmitType<ConversationImportEventArgs>;

    /**
     * Triggers when Export or Export all is chosen. Set `content` so the control downloads it.
     *
     * @event export
     */
    @Event()
    public export: EmitType<ConversationExportEventArgs>;

    /**
     * Triggers before the panel opens, closes, docks or undocks. Set `cancel` to keep it as it is.
     *
     * @event openChange
     */
    @Event()
    public openChange: EmitType<ConversationOpenChangeEventArgs>;

    /**
     * Triggers when an enabled navigation item is activated.
     *
     * @event navItemClick
     */
    @Event()
    public navItemClick: EmitType<ConversationNavItemClickEventArgs>;

    /**
     * Triggers when a footer row or one of its menu items is activated.
     *
     * @event footerItemClick
     */
    @Event()
    public footerItemClick: EmitType<ConversationFooterItemClickEventArgs>;

    private idPrefix: string;
    private navEl: HTMLElement;
    private searchWrapEl: HTMLElement;
    private searchInputEl: HTMLInputElement;
    private listEl: HTMLElement;
    private rows: { [id: string]: RowEntry };
    private rowContext: string;
    private appResults: ConversationSearchResult[];
    private searchTimer: number;
    private countTimer: number;
    private floating: FloatingHandle;
    private floatingAnchor: HTMLElement;
    private childFloating: FloatingHandle;
    private renamingId: string;
    private renameInput: HTMLInputElement;
    private renameDone: boolean;
    private rebuilding: boolean;
    private lastRendered: ConversationItemModel[];
    private headerEl: HTMLElement;
    private noticeEl: HTMLElement;
    private noticeTimer: number;
    private fileInput: HTMLInputElement;
    private treeRows: { [id: string]: ConversationTreeRow };
    private undoEl: HTMLElement;
    private undoItem: ConversationItemModel;
    private undoButton: Button;
    private undoTimer: number;
    private undoRemaining: number;
    private undoStarted: number;
    private undoHover: boolean;
    private undoFocus: boolean;
    private confirmButtons: Button[];
    private sidebar: Sidebar;
    private sidebarReady: boolean;
    private sidebarTarget: HTMLElement;
    private silentOpen: boolean;
    private pendingReason: ConversationOpenReason;
    private pendingInteracted: boolean;
    private currentMode: ConversationSidebarMode;
    private resizeObserver: ResizeObserverLike;
    private resizeFrame: number;
    private touchQuery: MediaQueryList;
    private widthQuery: MediaQueryList;
    private panelToggle: Button;
    private moreButton: Button;
    private searchBox: TextBox;
    private renameBox: TextBox;
    private noticeMessage: Message;
    private skeletons: Skeleton[];
    private footerEl: HTMLElement;
    private footerButtons: Button[];
    private railEl: HTMLElement;
    private railButtons: Button[];
    private archivedShown: number;
    private tooltip: Tooltip;
    private emptyButton: Button;
    private rowControls: { [id: string]: Button[] };
    private lastUserAction: number;
    private longPressTimer: number;
    private longPressStart: { x: number; y: number };
    private longPressFired: boolean;
    private exitRows: HTMLElement[];
    private motionTimers: number[];
    private firstRender: boolean;
    private headerTitleEl: HTMLElement;
    private originalParent: Node;
    private originalNext: Node;
    private panelMode: ConversationSidebarMode;
    private touchHandler: () => void;
    private motionTimers2: number[];

    /**
     * Constructor for creating the ConversationManager primitive.
     *
     * @param {ConversationManagerPrimitiveModel} options - The ConversationManager model.
     * @param {string | HTMLElement} element - The element or selector to render the ConversationManager on.
     */
    public constructor(options?: ConversationManagerPrimitiveModel, element?: string | HTMLElement) {
        super(options, element);
    }

    /**
     * Moves focus to the search field.
     *
     * @returns {void}
     */
    public focusSearch(): void {
        this.showSearchField(true);
    }

    /**
     * Clears the search text, hides no field, and shows the list again.
     *
     * @returns {void}
     */
    public clearSearch(): void {
        this.updateSearch('', false);
        this.setSearchValue('');
    }

    /**
     * Scrolls a conversation into view.
     *
     * @param {string} id - The conversation id.
     * @returns {void}
     */
    public scrollToItem(id: string): void {
        const entry: RowEntry = this.rows && this.rows[id as string];
        if (entry && entry.element.parentNode) {
            this.revealRow(entry.element);
        }
    }

    /**
     * Replaces the title of a row with an input so the user can rename it.
     *
     * @param {string} id - The conversation id.
     * @returns {void}
     */
    public startRename(id: string): void {
        const item: ConversationItemModel = this.getItem(id);
        const entry: RowEntry = this.rows && this.rows[id as string];
        if (!item || !entry || !entry.element.parentNode) {
            return;
        }
        if (this.renamingId) {
            this.commitRename();
        }
        this.renamingId = id;
        this.renameDone = false;
        this.rebuildRow(id);
    }

    /**
     * Opens the panel (`openChange` with `reason: 'Api'`).
     *
     * @returns {void}
     */
    public show(): void {
        this.requestPanel(true, 'Api', false);
    }

    /**
     * Closes the panel, or docks it to the rail in `Push` with `enableDock` (`openChange` with `reason: 'Api'`).
     *
     * @returns {void}
     */
    public hide(): void {
        this.requestPanel(false, 'Api', false);
    }

    /**
     * Opens the panel when it is closed and closes it when it is open (`openChange` with `reason: 'Toggle'`).
     *
     * @param {boolean} isInteracted - Whether a user action caused the change. Default `false`.
     * @returns {void}
     */
    public toggle(isInteracted?: boolean): void {
        this.requestPanel(!this.isOpen, 'Toggle', !!isInteracted);
    }

    /**
     * Returns the component name.
     *
     * @returns {string} `conversationmanager`.
     * @private
     */
    protected getComponentName(): string {
        return 'conversationmanager';
    }

    /**
     * Returns the persisted state: `sectionState`, `searchText` and `expandedBranches`.
     *
     * @returns {string} The persisted data.
     * @private
     */
    protected getPersistData(): string {
        return this.addOnPersist(['sectionState', 'searchText', 'expandedBranches']);
    }

    /**
     * Returns the default English strings of the `conversationmanager` L10n namespace.
     *
     * @returns {Object} The strings by key.
     * @private
     */
    protected defaultLocale(): { [key: string]: string } {
        return {
            newChat: 'New chat',
            searchPlaceholder: 'Search chats',
            clearSearch: 'Clear search',
            archived: 'Archived',
            listLabel: 'Conversations',
            archivedLabel: 'Archived conversations',
            'group.pinned': 'Pinned',
            'group.today': 'Today',
            'group.yesterday': 'Yesterday',
            'group.previous7Days': 'Previous 7 days',
            'group.previous30Days': 'Previous 30 days',
            'group.older': 'Older',
            recents: 'Recents',
            untitled: 'Untitled',
            generating: 'Generating',
            pinned: 'Pinned',
            branchedFrom: 'Branched from {0}',
            options: 'Options for {0}',
            more: 'More',
            pin: 'Pin',
            unpin: 'Unpin',
            rename: 'Rename',
            renameLabel: 'Rename conversation',
            branch: 'Branch',
            export: 'Export',
            archive: 'Archive',
            restore: 'Restore',
            delete: 'Delete',
            results: '{0} results',
            noResults: 'No chats found',
            empty: 'No conversations yet',
            archivedItem: 'Archived "{0}"',
            restoredItem: 'Restored "{0}"',
            navLabel: 'Main',
            search: 'Search',
            exportAll: 'Export all',
            exportAs: 'Export as',
            'format.markdown': 'Markdown',
            'format.json': 'JSON',
            import: 'Import',
            deleteConfirm: 'Delete "{0}"?',
            deleteHint: 'The conversation is removed from your list.',
            cancel: 'Cancel',
            deleted: 'Deleted "{0}"',
            undoAvailable: 'Undo available.',
            undo: 'Undo',
            importDone: 'Imported {0}',
            importTooLarge: '{0} is larger than {1}',
            importWrongType: '{0} is not a supported file type',
            importInvalid: '{0} is not valid JSON',
            dismiss: 'Dismiss',
            expand: 'Expand',
            collapse: 'Collapse',
            closePanel: 'Close sidebar',
            collapseSidebar: 'Collapse sidebar',
            expandSidebar: 'Expand sidebar',
            footerLabel: 'Account',
            sectionCollapse: 'Collapse {0}',
            sectionExpand: 'Expand {0}',
            loading: 'Loading conversations'
        };
    }

    /**
     * Renders the navigation, the search field and the list.
     *
     * @returns {void}
     * @private
     */
    protected render(): void {
        this.idPrefix = this.element.id || getUniqueID('e-conversationmanager');
        this.rows = {};
        this.rowContext = '';
        this.appResults = this.searchResults ? this.searchResults.slice() : null;
        this.searchTimer = this.countTimer = null;
        this.renamingId = '';
        this.renameInput = null;
        this.noticeTimer = this.undoTimer = null;
        this.skeletons = [];
        this.footerButtons = [];
        this.railButtons = [];
        this.rowControls = {};
        this.exitRows = [];
        this.motionTimers = [];
        this.lastUserAction = 0;
        this.longPressTimer = null;
        this.longPressFired = false;
        this.firstRender = true;
        this.pendingReason = null;
        this.originalParent = this.element.parentNode;
        this.originalNext = this.element.nextSibling;
        this.undoItem = null;
        this.treeRows = {};
        this.confirmButtons = [];
        this.renderNav();
        this.renderHeader();
        this.renderSearchField();
        this.noticeEl = null;
        this.listEl = this.createElement('ul', {
            className: 'e-conversationmanager-list',
            attrs: { role: 'list', id: this.idPrefix + '_list', 'aria-label': this.getLocaleString('listLabel') }
        });
        this.element.appendChild(this.listEl);
        this.fileInput = this.createElement('input', {
            className: 'e-conversationmanager-file', attrs: { type: 'file', hidden: '', tabindex: '-1', 'aria-hidden': 'true' }
        }) as HTMLInputElement;
        this.fileInput.accept = (this.importFormats || []).join(',');
        EventHandler.add(this.fileInput, 'change', this.onFileChange, this);
        this.element.appendChild(this.fileInput);
        const live: Element = this.element.querySelector('.e-primitive-live');
        if (live) {
            live.classList.add('e-conversationmanager-live');
            this.element.appendChild(live);
        }
        EventHandler.add(this.element, 'click', this.onClick, this);
        EventHandler.add(this.element, 'keydown', this.onKeyDown, this);
        EventHandler.add(this.element, 'focusout', this.onFocusOut, this);
        EventHandler.add(this.element, 'input', this.onInput, this);
        EventHandler.add(this.element, 'pointerdown', this.onPointerDown, this);
        EventHandler.add(this.element, 'pointermove', this.onPointerMove, this);
        EventHandler.add(this.element, 'pointerup pointercancel', this.cancelLongPress, this);
        EventHandler.add(this.element, 'contextmenu', this.onContextMenu, this);
        this.updateRootState();
        this.renderList();
        this.renderFooter();
        this.createSidebar();
        this.renderRail();
        this.observeLayout();
    }

    /**
     * Applies property changes.
     *
     * @param {ConversationManagerPrimitiveModel} newProp - The new values.
     * @param {ConversationManagerPrimitiveModel} oldProp - The old values.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: ConversationManagerPrimitiveModel, oldProp: ConversationManagerPrimitiveModel): void {
        super.onPropertyChanged(newProp, oldProp);
        let list: boolean = false;
        let nav: boolean = false;
        for (const prop of Object.keys(newProp)) {
            switch (prop) {
            case 'activeId':
                this.updateActive(true);
                break;
            case 'searchText':
                this.setSearchValue(this.searchText || '');
                this.afterQueryChange();
                break;
            case 'searchResults':
                this.appResults = this.searchResults ? this.searchResults.slice() : null;
                list = true;
                break;
            case 'conversations':
            case 'groupBy':
            case 'sectionState':
            case 'branchDisplay':
                this.updateRootState();
                list = true;
                break;
            case 'showPreview':
            case 'showTime':
            case 'showArchived':
            case 'expandedBranches':
            case 'loading':
                this.updateRootState();
                list = true;
                break;
            case 'moreIconCss':
                this.renderHeader();
                list = true;
                break;
            case 'pinIconCss':
            case 'branchIconCss':
                list = true;
                break;
            case 'isOpen':
                if (this.sidebar && this.sidebar.isOpen !== this.isOpen) {
                    this.applyOpenSilently(this.isOpen);
                }
                break;
            case 'sidebarType':
            case 'sidebarWidth':
            case 'enableDock':
            case 'position':
            case 'target':
                this.refreshSidebar();
                this.renderHeader();
                break;
            case 'dockSize':
                if (this.sidebar) {
                    this.sidebar.dockSize = this.dockSize;
                    this.sidebar.dataBind();
                }
                break;
            case 'enableRtl':
                this.applyRtl();
                list = nav = true;
                break;
            case 'panelIconCss':
            case 'headerTemplate':
            case 'headerTitle':
            case 'importFormats':
            case 'exportFormats':
                if (prop === 'importFormats' && this.fileInput) {
                    this.fileInput.accept = (this.importFormats || []).join(',');
                }
                this.renderHeader();
                break;
            case 'footerItems':
            case 'footerTemplate':
                this.renderFooter();
                this.renderRail();
                break;
            case 'navItems':
            case 'selectedNavItem':
            case 'showSearch':
            case 'showNewButton':
            case 'newIconCss':
            case 'searchIconCss':
                nav = true;
                break;
            case 'locale':
                nav = list = true;
                this.applyLocale();
                this.renderHeader();
                break;
            case 'itemTemplate':
            case 'groupHeaderTemplate':
            case 'emptyTemplate':
            case 'noResultsTemplate':
                this.rowContext = '';
                list = true;
                break;
            case 'undoTemplate':
                break;
            }
        }
        if (nav) {
            this.renderNavItems();
        }
        if (list) {
            this.renderList();
        }
    }

    /**
     * Destroys the ConversationManager and removes everything it added to the host.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.clearTimers();
        this.cancelLongPress();
        this.closeFloating();
        this.commitPendingDelete();
        this.destroyUndo();
        this.finishMotion();
        this.unobserveLayout();
        this.removeNotice();
        if (this.fileInput) {
            EventHandler.remove(this.fileInput, 'change', this.onFileChange);
        }
        EventHandler.remove(this.element, 'click', this.onClick);
        EventHandler.remove(this.element, 'keydown', this.onKeyDown);
        EventHandler.remove(this.element, 'focusout', this.onFocusOut);
        EventHandler.remove(this.element, 'input', this.onInput);
        EventHandler.remove(this.element, 'pointerdown', this.onPointerDown);
        EventHandler.remove(this.element, 'pointermove', this.onPointerMove);
        EventHandler.remove(this.element, 'pointerup pointercancel', this.cancelLongPress);
        EventHandler.remove(this.element, 'contextmenu', this.onContextMenu);
        this.destroyRenameBox();
        this.destroySearchBox();
        this.destroySkeletons();
        if (this.emptyButton) {
            this.emptyButton.destroy();
            this.emptyButton = null;
        }
        for (const id of Object.keys(this.rowControls || {})) {
            this.destroyRowControls(id);
        }
        this.destroyHeaderButtons();
        this.destroyFooterButtons();
        this.destroyRail();
        this.destroySidebar();
        for (const part of [this.headerEl, this.navEl, this.searchWrapEl, this.noticeEl, this.listEl, this.footerEl, this.fileInput]) {
            if (part && part.parentNode) {
                part.parentNode.removeChild(part);
            }
        }
        this.navEl = this.searchWrapEl = this.listEl = this.searchInputEl = null;
        this.headerEl = this.noticeEl = this.fileInput = this.footerEl = null;
        this.rows = {};
        this.renameInput = null;
        this.panelMode = null;
        this.element.removeAttribute('style');
        super.destroy();
    }

    private applyRtl(): void {
        if (this.sidebar) {
            this.sidebar.enableRtl = this.enableRtl;
            this.sidebar.position = this.effectivePosition();
            this.sidebar.dataBind();
        }
        const buttons: Button[] = [this.panelToggle, this.moreButton, this.emptyButton, this.undoButton].concat(this.footerButtons || [],
                                                                                                                this.railButtons || []);
        for (const button of buttons) {
            if (button) {
                button.enableRtl = this.enableRtl;
                button.dataBind();
            }
        }
        if (this.searchBox) {
            this.searchBox.enableRtl = this.enableRtl;
            this.searchBox.dataBind();
        }
        if (this.renameBox) {
            this.renameBox.enableRtl = this.enableRtl;
            this.renameBox.dataBind();
        }
        if (this.tooltip) {
            this.tooltip.enableRtl = this.enableRtl;
            this.tooltip.dataBind();
        }
        if (this.noticeMessage) {
            this.noticeMessage.enableRtl = this.enableRtl;
            this.noticeMessage.dataBind();
        }
    }

    private applyLocale(): void {
        if (this.sidebar) {
            this.sidebar.locale = this.locale;
            this.sidebar.dataBind();
        }
        if (this.searchBox) {
            this.searchBox.locale = this.locale;
            this.searchBox.dataBind();
        }
    }

    private getItem(id: string): ConversationItemModel {
        const list: ConversationItemModel[] = this.conversations || [];
        for (const item of list) {
            if (item && item.id === id) {
                return item;
            }
        }
        return null;
    }

    private clearTimers(): void {
        if (this.searchTimer !== null) {
            window.clearTimeout(this.searchTimer);
            this.searchTimer = null;
        }
        if (this.countTimer !== null) {
            window.clearTimeout(this.countTimer);
            this.countTimer = null;
        }
        if (this.noticeTimer !== null) {
            window.clearTimeout(this.noticeTimer);
            this.noticeTimer = null;
        }
    }

    private text(key: string, value?: string): string {
        const template: string = this.getLocaleString(key);
        return value === undefined ? template : template.replace('{0}', () => value);
    }

    private itemTitle(item: ConversationItemModel): string {
        return item.title || this.getLocaleString('untitled');
    }

    private icon(iconCss: string, name: PrimitiveIconName): Element {
        return renderIcon(iconCss, name);
    }

    private updateRootState(): void {
        this.setState({ searching: this.searchText ? true : null, branchDisplay: this.branchDisplay, loading: this.loading ? true : null });
    }

    // ---------------------------------------------------------------------------------------------------------
    // Panel: the EJ2 Sidebar, layout, touch mode
    // ---------------------------------------------------------------------------------------------------------

    private resolveTarget(): HTMLElement {
        let found: HTMLElement = null;
        if (typeof this.target === 'string') {
            found = this.target ? document.querySelector(this.target) as HTMLElement : null;
        } else {
            found = this.target as HTMLElement;
        }
        return found || (this.originalParent as HTMLElement) || null;
    }

    private targetWidth(): number {
        return this.sidebarTarget ? this.sidebarTarget.clientWidth : window.innerWidth;
    }

    private effectivePosition(): 'Left' | 'Right' {
        return (this.position !== 'Right') !== !!this.enableRtl ? 'Left' : 'Right';
    }

    private createSidebar(): void {
        this.sidebarTarget = this.resolveTarget();
        const mode: ConversationSidebarMode = sidebarMode(this.targetWidth(), this.sidebarType, this.sidebarWidth, this.enableDock);
        this.panelMode = mode;
        this.buildSidebar(mode, mode.open ? this.isOpen : false);
    }

    private buildSidebar(mode: ConversationSidebarMode, open: boolean): void {
        this.silentOpen = true;
        this.sidebar = new Sidebar({
            type: mode.type, width: mode.width, enableDock: mode.enableDock, dockSize: this.dockSize, showBackdrop: mode.showBackdrop,
            closeOnDocumentClick: mode.closeOnDocumentClick, enableGestures: mode.enableGestures, isOpen: open, animate: true,
            position: this.effectivePosition(), enableRtl: this.enableRtl, locale: this.locale, target: this.sidebarTarget || undefined,
            open: (args: SidebarEventArgs): void => this.onSidebarToggle(args, true),
            close: (args: SidebarEventArgs): void => this.onSidebarToggle(args, false),
            change: (): void => this.syncOpenState()
        });
        this.sidebar.appendTo(this.element);
        this.silentOpen = false;
        this.syncOpenState();
    }

    private destroySidebar(): void {
        if (!this.sidebar) {
            return;
        }
        // The Sidebar removes its document listeners with a different handler than it added, so turn the option off first.
        this.sidebar.closeOnDocumentClick = false;
        this.sidebar.dataBind();
        this.silentOpen = true;
        this.sidebar.destroy();
        this.silentOpen = false;
        this.sidebar = null;
    }

    private replaceSidebar(mode: ConversationSidebarMode, open: boolean): void {
        this.destroySidebar();
        this.panelMode = mode;
        this.buildSidebar(mode, open);
        this.renderRail();
    }

    private refreshSidebar(): void {
        if (!this.sidebar) {
            return;
        }
        this.sidebarTarget = this.resolveTarget();
        const mode: ConversationSidebarMode = sidebarMode(this.targetWidth(), this.sidebarType, this.sidebarWidth, this.enableDock);
        this.replaceSidebar(mode, mode.type === this.panelMode.type ? this.isOpen : mode.open);
    }

    private syncOpenState(): void {
        if (!this.sidebar || this.isDestroyed) {
            return;
        }
        if (this.sidebar.isOpen !== this.isOpen) {
            this.setProperties({ isOpen: this.sidebar.isOpen }, true);
        }
        this.updatePanelState();
    }

    private updatePanelState(): void {
        const docked: boolean = !this.isOpen && !!this.panelMode && this.panelMode.type === 'Push' && this.panelMode.enableDock;
        this.setState({ sidebar: this.panelMode ? this.panelMode.type : null, open: this.isOpen, docked: docked ? true : null });
        this.updatePanelToggle();
        this.updateRailToggleLabel();
    }

    private isDocked(): boolean {
        return !this.isOpen && !!this.panelMode && this.panelMode.type === 'Push' && this.panelMode.enableDock;
    }

    private reasonOf(event: Event): ConversationOpenReason {
        if (!event) {
            return 'Api';
        }
        if (event.type === 'mousedown' || event.type === 'touchstart') {
            const target: HTMLElement = event.target as HTMLElement;
            return target && target.closest && target.closest('.e-sidebar-overlay') ? 'Backdrop' : 'DocumentClick';
        }
        return 'Swipe';
    }

    private onSidebarToggle(args: SidebarEventArgs, willOpen: boolean): void {
        if (this.silentOpen || this.isDestroyed || willOpen === this.isOpen) {
            return;
        }
        let reason: ConversationOpenReason = this.pendingReason;
        let interacted: boolean = this.pendingInteracted;
        if (!reason) {
            reason = this.reasonOf(args.event);
            interacted = true;
            const origin: HTMLElement = args.event ? args.event.target as HTMLElement : null;
            if (reason === 'DocumentClick' && origin && origin.closest && origin.closest('.e-primitive-floating, .e-primitive-scrim')) {
                args.cancel = true;
                return;
            }
        }
        const eventArgs: ConversationOpenChangeEventArgs = { isOpen: willOpen, previousIsOpen: !willOpen,
            docked: !willOpen && this.panelMode.type === 'Push' && this.panelMode.enableDock, reason: reason, isInteracted: interacted,
            cancel: false };
        this.trigger('openChange', eventArgs, (result: ConversationOpenChangeEventArgs) => {
            if (result.cancel) {
                args.cancel = true;
                return;
            }
            this.setProperties({ isOpen: willOpen }, true);
            this.updatePanelState();
            this.announcePanel();
        });
    }

    private announcePanel(): void {
        this.setRoving();
    }

    private requestPanel(open: boolean, reason: ConversationOpenReason, interacted: boolean): void {
        if (!this.sidebar || this.isDestroyed || open === this.isOpen) {
            return;
        }
        this.pendingReason = reason;
        this.pendingInteracted = interacted;
        if (open) {
            this.sidebar.show();
        } else {
            this.sidebar.hide();
        }
        this.pendingReason = null;
    }

    private applyOpenSilently(open: boolean): void {
        if (!this.sidebar) {
            return;
        }
        this.silentOpen = true;
        if (open) {
            this.sidebar.show();
        } else {
            this.sidebar.hide();
        }
        this.silentOpen = false;
        this.syncOpenState();
    }

    private applyLayout(): void {
        if (!this.sidebar || this.isDestroyed) {
            return;
        }
        const mode: ConversationSidebarMode = sidebarMode(this.targetWidth(), this.sidebarType, this.sidebarWidth, this.enableDock);
        const previous: ConversationSidebarMode = this.panelMode;
        if (mode.type !== previous.type) {
            const wasOpen: boolean = this.isOpen;
            this.replaceSidebar(mode, mode.open);
            const eventArgs: ConversationOpenChangeEventArgs = {
                isOpen: mode.open, previousIsOpen: wasOpen, docked: false, reason: 'Resize', isInteracted: false, cancel: false
            };
            this.trigger('openChange', eventArgs);
        } else if (mode.width !== previous.width) {
            this.panelMode = mode;
            this.sidebar.width = mode.width;
            this.sidebar.dataBind();
        }
    }

    private scheduleLayout(): void {
        if (this.resizeFrame || this.isDestroyed) {
            return;
        }
        this.resizeFrame = window.requestAnimationFrame((): void => {
            this.resizeFrame = 0;
            if (this.isDestroyed) {
                return;
            }
            this.applyLayout();
            this.updateSize();
            this.updateTitleHints();
        });
    }

    private observeLayout(): void {
        type ObserverCtor = new (callback: () => void) => ResizeObserverLike;
        const Observer: ObserverCtor = (window as unknown as { ResizeObserver: ObserverCtor }).ResizeObserver;
        if (Observer) {
            this.resizeObserver = new Observer((): void => this.scheduleLayout());
            this.resizeObserver.observe(this.element);
            if (this.sidebarTarget && this.sidebarTarget !== this.element) {
                this.resizeObserver.observe(this.sidebarTarget);
            }
        }
        if (typeof window.matchMedia === 'function') {
            this.touchHandler = (): void => this.updateTouch();
            const breakpoint: number = this.sheetBreakpoint();
            this.touchQuery = window.matchMedia('(pointer: coarse)');
            this.widthQuery = window.matchMedia('(max-width: ' + breakpoint + 'px)');
            for (const query of [this.touchQuery, this.widthQuery]) {
                if (query.addEventListener) {
                    query.addEventListener('change', this.touchHandler);
                } else {
                    query.addListener(this.touchHandler);
                }
            }
        }
        this.updateTouch();
        this.updateSize();
    }

    private unobserveLayout(): void {
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        if (this.resizeFrame) {
            window.cancelAnimationFrame(this.resizeFrame);
            this.resizeFrame = 0;
        }
        for (const query of [this.touchQuery, this.widthQuery]) {
            if (query && this.touchHandler) {
                if (query.removeEventListener) {
                    query.removeEventListener('change', this.touchHandler);
                } else {
                    query.removeListener(this.touchHandler);
                }
            }
        }
        this.touchQuery = this.widthQuery = null;
        this.touchHandler = null;
    }

    private sheetBreakpoint(): number {
        const raw: string = window.getComputedStyle(document.documentElement).getPropertyValue('--e-primitive-sheet-breakpoint');
        const value: number = parseFloat(raw);
        return raw && isFinite(value) ? value : DEFAULT_SHEET_BREAKPOINT;
    }

    private updateTouch(): void {
        const touch: boolean = !!((this.touchQuery && this.touchQuery.matches) || (this.widthQuery && this.widthQuery.matches));
        this.setState({ touch: touch ? true : null });
    }

    private updateSize(): void {
        let size: string = 'regular';
        if (this.resizeObserver) {
            const raw: string = window.getComputedStyle(this.element).getPropertyValue('--e-conversationmanager-narrow-width');
            const limit: number = parseFloat(raw) || DEFAULT_NARROW_WIDTH;
            const width: number = this.element.offsetWidth;
            size = width > 0 && width < limit ? 'narrow' : 'regular';
        }
        this.setState({ size: size });
    }

    private updateTitleHints(): void {
        if (!this.listEl) {
            return;
        }
        const titles: HTMLElement[] = Array.prototype.slice.call(this.listEl.querySelectorAll('.e-conversationmanager-title'));
        for (const title of titles) {
            if (title.scrollWidth > title.clientWidth) {
                title.setAttribute('title', title.textContent);
            } else {
                title.removeAttribute('title');
            }
        }
    }

    private userAction(): void {
        this.lastUserAction = Date.now();
    }

    private motionDuration(): number {
        const raw: string = window.getComputedStyle(this.element).getPropertyValue('--e-conversationmanager-motion-duration');
        return parseDuration(raw, 0);
    }

    private prefersReducedMotion(): boolean {
        return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    // ---------------------------------------------------------------------------------------------------------
    // Navigation and search field
    // ---------------------------------------------------------------------------------------------------------

    private renderFooter(): void {
        if (!this.footerEl) {
            this.footerEl = this.createElement('div', {
                className: 'e-conversationmanager-footer', attrs: { role: 'group', 'aria-label': this.getLocaleString('footerLabel') }
            });
            this.element.insertBefore(this.footerEl, this.fileInput || this.element.querySelector('.e-primitive-live'));
        }
        this.footerEl.setAttribute('aria-label', this.getLocaleString('footerLabel'));
        this.destroyFooterButtons();
        while (this.footerEl.firstChild) {
            this.footerEl.removeChild(this.footerEl.firstChild);
        }
        this.renderRegion(this.footerEl, this.footerTemplate, this.templateContext({ count: this.activeCount(),
            archivedCount: this.archivedCount(), query: this.searchText || '' }, {}, this.panelActions()), 'footerTemplate', (): void => {
            for (const footerItem of this.footerItems || []) {
                this.footerEl.appendChild(this.buildFooterRow(footerItem));
            }
        });
    }

    private buildFooterRow(footerItem: ConversationFooterItemModel): HTMLElement {
        const hasMenu: boolean = !!(footerItem.menuItems && footerItem.menuItems.length);
        const row: HTMLElement = this.createElement('div', { className: 'e-conversationmanager-footer-row' });
        const button: HTMLElement = this.createElement('button', {
            className: 'e-conversationmanager-footer-item', attrs: { type: 'button', 'data-id': footerItem.id }
        });
        if (hasMenu) {
            button.setAttribute('aria-haspopup', 'menu');
        }
        if (footerItem.disabled) {
            button.setAttribute('aria-disabled', 'true');
        }
        if (footerItem.avatarText) {
            const avatar: HTMLElement = this.createElement('span', {
                className: 'e-conversationmanager-footer-avatar', attrs: { 'aria-hidden': 'true' }
            });
            avatar.textContent = footerItem.avatarText;
            button.appendChild(avatar);
        } else if (footerItem.iconCss) {
            const iconHost: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-footer-icon' });
            iconHost.appendChild(renderIcon(footerItem.iconCss, 'circle'));
            button.appendChild(iconHost);
        }
        const textHost: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-footer-label' });
        const text: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-footer-text' });
        text.textContent = footerItem.text || '';
        textHost.appendChild(text);
        if (footerItem.description) {
            const description: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-footer-description' });
            description.textContent = footerItem.description;
            textHost.appendChild(description);
        }
        button.appendChild(textHost);
        row.appendChild(button);
        if (hasMenu) {
            const more: HTMLElement = this.createElement('button', {
                className: 'e-conversationmanager-footer-more',
                attrs: { type: 'button', 'aria-haspopup': 'menu', 'aria-label': this.getLocaleString('more'), 'data-id': footerItem.id }
            });
            more.appendChild(this.icon(this.moreIconCss, 'more'));
            row.appendChild(more);
            this.footerButtons.push(new Button({ cssClass: 'e-flat e-icon-btn e-small', enableRtl: this.enableRtl, locale: this.locale },
                                               more as HTMLButtonElement));
        }
        return row;
    }

    private destroyFooterButtons(): void {
        for (const button of this.footerButtons || []) {
            button.destroy();
        }
        this.footerButtons = [];
    }

    private findFooterItem(id: string): ConversationFooterItemModel {
        for (const footerItem of this.footerItems || []) {
            if (footerItem && footerItem.id === id) {
                return footerItem;
            }
        }
        return null;
    }

    private onFooterClick(id: string, anchor: HTMLElement): void {
        const footerItem: ConversationFooterItemModel = this.findFooterItem(id);
        if (!footerItem || footerItem.disabled) {
            return;
        }
        if (footerItem.menuItems && footerItem.menuItems.length) {
            this.openMenu(anchor, 'footer', footerItem.text || this.getLocaleString('footerLabel'),
                          footerItem.menuItems.map((menuItem: ConversationFooterMenuItemModel): MenuEntry => ({
                              action: menuItem.id, text: menuItem.text || '' })), (action: string): void => {
                              for (const menuItem of footerItem.menuItems) {
                                  if (menuItem.id === action && !menuItem.disabled) {
                                      const args: ConversationFooterItemClickEventArgs = {
                                          item: menuItem, parentItem: footerItem, isInteracted: true, cancel: false };
                                      this.trigger('footerItemClick', args);
                                  }
                              }
                          });
            return;
        }
        const args: ConversationFooterItemClickEventArgs = { item: footerItem, parentItem: null, isInteracted: true, cancel: false };
        this.trigger('footerItemClick', args);
    }

    /**
     * Renders the rail: icon-only buttons for the panel toggle, the navigation items and the footer items, shown while
     * the panel is docked. One EJ2 Tooltip gives every rail button its label.
     *
     * @returns {void}
     */
    private renderRail(): void {
        if (!this.panelMode || !this.element) {
            return;
        }
        const wanted: boolean = this.panelMode.type === 'Push' && this.panelMode.enableDock;
        if (!wanted) {
            this.destroyRail();
            return;
        }
        if (!this.railEl) {
            this.railEl = this.createElement('div', { className: 'e-conversationmanager-rail', attrs: { role: 'toolbar',
                'aria-orientation': 'vertical', 'aria-label': this.getLocaleString('navLabel') } });
            this.element.appendChild(this.railEl);
        }
        for (const button of this.railButtons) {
            button.destroy();
        }
        this.railButtons = [];
        while (this.railEl.firstChild) {
            this.railEl.removeChild(this.railEl.firstChild);
        }
        const add: (id: string, label: string, icon: Element, disabled?: boolean) => void =
            (id: string, label: string, icon: Element, disabled?: boolean): void => {
                const button: HTMLElement = this.createElement('button', {
                    className: 'e-conversationmanager-rail-item', attrs: { type: 'button', 'data-id': id, 'aria-label': label, title: '' }
                });
                button.removeAttribute('title');
                button.setAttribute('data-label', label);
                if (disabled) {
                    button.setAttribute('aria-disabled', 'true');
                }
                button.appendChild(icon);
                this.railEl.appendChild(button);
                this.railButtons.push(new Button({ cssClass: 'e-flat e-icon-btn', enableRtl: this.enableRtl, locale: this.locale },
                                                 button as HTMLButtonElement));
            };
        add('toggle', this.getLocaleString('expandSidebar'), this.icon(this.panelIconCss, 'panel'));
        if (this.showNewButton) {
            add('new-chat', this.getLocaleString('newChat'), this.icon(this.newIconCss, 'plus'));
        }
        if (this.showSearch) {
            add('search', this.getLocaleString('search'), this.icon(this.searchIconCss, 'search'));
        }
        // Only items that really have an icon (an iconCss, or an avatar for the footer) are shown in the rail.
        for (const navItem of this.navItems || []) {
            if (navItem.iconCss) {
                add(navItem.id, navItem.text || '', renderIcon(navItem.iconCss, 'circle'), navItem.disabled);
            }
        }
        let firstFooter: boolean = true;
        for (const footerItem of this.footerItems || []) {
            if (!footerItem.avatarText && !footerItem.iconCss) {
                continue;
            }
            let node: Element;
            if (footerItem.avatarText) {
                node = this.createElement('span', { className: 'e-conversationmanager-footer-avatar', attrs: { 'aria-hidden': 'true' } });
                node.textContent = footerItem.avatarText;
            } else {
                node = renderIcon(footerItem.iconCss, 'circle');
            }
            add('footer:' + footerItem.id, footerItem.text || '', node, footerItem.disabled);
            if (firstFooter) {
                // The footer buttons sit at the bottom of the rail.
                this.railEl.lastElementChild.classList.add('e-conversationmanager-rail-item-end');
                firstFooter = false;
            }
        }
        if (!this.tooltip) {
            this.tooltip = new Tooltip({
                target: '.e-conversationmanager-rail-item', position: this.effectivePosition() === 'Left' ? 'RightCenter' : 'LeftCenter',
                opensOn: 'Hover Focus', openDelay: 300, cssClass: 'e-conversationmanager-tooltip', enableRtl: this.enableRtl,
                locale: this.locale, beforeRender: (args: { target: HTMLElement; element: HTMLElement }): void => {
                    // The label is set as text, never parsed as HTML.
                    this.tooltip.content = args.target.getAttribute('data-label') || '';
                    this.tooltip.dataBind();
                }
            });
            this.tooltip.appendTo(this.railEl);
        }
        this.updateRailToggleLabel();
    }

    private updateRailToggleLabel(): void {
        const toggle: HTMLElement = this.railEl ? this.railEl.querySelector('[data-id="toggle"]') : null;
        if (toggle) {
            toggle.setAttribute('aria-label', this.getLocaleString(this.isDocked() ? 'expandSidebar' : 'collapseSidebar'));
            toggle.setAttribute('data-label', this.getLocaleString(this.isDocked() ? 'expandSidebar' : 'collapseSidebar'));
        }
    }

    private destroyRail(): void {
        if (this.tooltip) {
            this.tooltip.destroy();
            this.tooltip = null;
        }
        for (const button of this.railButtons || []) {
            button.destroy();
        }
        this.railButtons = [];
        if (this.railEl && this.railEl.parentNode) {
            this.railEl.parentNode.removeChild(this.railEl);
        }
        this.railEl = null;
    }

    private onRailClick(id: string, anchor: HTMLElement): void {
        if (anchor.getAttribute('aria-disabled') === 'true') {
            return;
        }
        if (id === 'toggle') {
            this.userAction();
            this.requestPanel(!this.isOpen, 'Toggle', true);
        } else if (id === 'search') {
            this.userAction();
            this.requestPanel(true, 'Toggle', true);
            this.showSearchField(true);
        } else if (id === 'new-chat') {
            this.onNavClick('new-chat');
        } else if (id.indexOf('footer:') === 0) {
            this.onFooterClick(id.slice(7), anchor);
        } else {
            this.onNavClick(id);
        }
    }

    private renderNav(): void {
        this.navEl = this.createElement('nav', {
            className: 'e-conversationmanager-nav', attrs: { 'aria-label': this.getLocaleString('navLabel') }
        });
        this.element.insertBefore(this.navEl, this.element.firstChild);
        this.renderNavItems();
    }

    private renderNavItems(): void {
        if (this.searchWrapEl && this.searchWrapEl.parentNode) {
            // Keep the search field (and the TextBox inside it) while the rows are rebuilt.
            this.searchWrapEl.parentNode.removeChild(this.searchWrapEl);
        }
        while (this.navEl.firstChild) {
            this.navEl.removeChild(this.navEl.firstChild);
        }
        const list: HTMLElement = this.createElement('ul');
        const add: (id: string, className: string, icon: Element, label: string) => HTMLElement =
            (id: string, className: string, icon: Element, label: string): HTMLElement => {
                const item: HTMLElement = this.createElement('li');
                const button: HTMLElement = this.createElement('button', {
                    className: 'e-conversationmanager-nav-item ' + className, attrs: { type: 'button', 'data-id': id }
                });
                const iconHost: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-nav-icon' });
                iconHost.appendChild(icon);
                button.appendChild(iconHost);
                button.appendChild(this.createElement('span', { className: 'e-conversationmanager-nav-text' }));
                button.lastChild.textContent = label;
                item.appendChild(button);
                list.appendChild(item);
                return button;
            };
        if (this.showNewButton) {
            add('new-chat', 'e-conversationmanager-new', this.icon(this.newIconCss, 'plus'), this.getLocaleString('newChat'));
        }
        if (this.showSearch) {
            // The search field takes the place of the old Search item: below New chat, above the app rows.
            const searchRow: HTMLElement = this.createElement('li', { className: 'e-conversationmanager-nav-search-row' });
            list.appendChild(searchRow);
            if (this.searchWrapEl) {
                searchRow.appendChild(this.searchWrapEl);
            }
        }
        for (const navItem of this.navItems || []) {
            const iconNode: Element = navItem.iconCss ? renderIcon(navItem.iconCss, 'circle') : this.createElement('span');
            const button: HTMLElement = add(navItem.id, 'e-conversationmanager-nav-app', iconNode, navItem.text || '');
            if (navItem.badge) {
                const badge: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-nav-badge' });
                badge.textContent = navItem.badge;
                button.appendChild(badge);
            }
            if (navItem.disabled) {
                button.setAttribute('aria-disabled', 'true');
            }
            if (this.selectedNavItem && this.selectedNavItem === navItem.id) {
                button.setAttribute('aria-current', 'page');
            }
        }
        this.navEl.appendChild(list);
        const first: HTMLElement = list.querySelector('.e-conversationmanager-nav-item');
        for (const entry of Array.prototype.slice.call(list.querySelectorAll('.e-conversationmanager-nav-item')) as HTMLElement[]) {
            entry.setAttribute('tabindex', entry === first ? '0' : '-1');
        }
        if (this.searchBox) {
            this.searchBox.placeholder = this.getLocaleString('searchPlaceholder');
            this.searchBox.dataBind();
            this.searchInputEl.setAttribute('aria-label', this.getLocaleString('searchPlaceholder'));
        }
        if (this.searchWrapEl) {
            this.searchWrapEl.hidden = !this.showSearch;
            const prefix: HTMLElement = this.searchWrapEl.querySelector('.e-conversationmanager-search-icon');
            if (prefix) {
                // searchIconCss may have changed.
                while (prefix.firstChild) {
                    prefix.removeChild(prefix.firstChild);
                }
                prefix.appendChild(this.icon(this.searchIconCss, 'search'));
            }
        }
    }

    private renderSearchField(): void {
        this.searchWrapEl = this.createElement('div', { className: 'e-conversationmanager-search' });
        const input: HTMLInputElement = this.createElement('input', {
            className: 'e-conversationmanager-search-input',
            attrs: { role: 'searchbox', 'aria-controls': this.idPrefix + '_list', autocomplete: 'off' }
        }) as HTMLInputElement;
        this.searchWrapEl.appendChild(input);
        this.searchWrapEl.hidden = !this.showSearch;
        const searchRow: HTMLElement = this.navEl.querySelector('.e-conversationmanager-nav-search-row');
        if (searchRow) {
            searchRow.appendChild(this.searchWrapEl);
        }
        this.createSearchBox(input);
    }

    private createSearchBox(input: HTMLInputElement): void {
        this.searchBox = new TextBox({
            type: 'search', placeholder: this.getLocaleString('searchPlaceholder'), showClearButton: true, floatLabelType: 'Never',
            value: this.searchText || '', enableRtl: this.enableRtl, locale: this.locale,
            htmlAttributes: { 'aria-label': this.getLocaleString('searchPlaceholder') },
            input: (args: { value: string }): void => this.updateSearch(args.value || '', true)
        });
        this.searchBox.appendTo(input);
        this.searchInputEl = input;
        const prefix: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-search-icon e-input-group-icon' });
        prefix.appendChild(this.icon(this.searchIconCss, 'search'));
        const container: HTMLElement = input.parentElement;
        container.classList.add('e-conversationmanager-search-box');
        container.insertBefore(prefix, input);
        const clear: HTMLElement = container.querySelector('.e-clear-icon');
        if (clear) {
            clear.classList.add('e-conversationmanager-search-clear');
            clear.setAttribute('aria-label', this.getLocaleString('clearSearch'));
        }
    }

    private destroySearchBox(): void {
        if (this.searchBox) {
            this.searchBox.destroy();
            this.searchBox = null;
        }
    }

    private showSearchField(focus: boolean): void {
        if (!this.searchWrapEl || !this.showSearch) {
            return;
        }
        if (focus) {
            this.searchInputEl.focus();
        }
    }

    private setSearchValue(value: string): void {
        if (this.searchBox && this.searchBox.value !== value) {
            this.searchBox.value = value;
            this.searchBox.dataBind();
        } else if (this.searchInputEl && this.searchInputEl.value !== value) {
            this.searchInputEl.value = value;
        }
    }

    private onInput(e: Event): void {
        if (e.target === this.searchInputEl) {
            this.updateSearch(this.searchInputEl.value, true);
        }
    }

    /**
     * Sets the search text, filters the list at once and schedules the debounced `search` event.
     *
     * @param {string} value - The new query.
     * @param {boolean} schedule - Whether to schedule the `search` event.
     * @returns {void}
     */
    private updateSearch(value: string, schedule: boolean): void {
        if (value === this.searchText) {
            return;
        }
        this.setProperties({ searchText: value }, true);
        this.afterQueryChange(schedule);
    }

    private afterQueryChange(schedule: boolean = true): void {
        const query: string = (this.searchText || '').trim();
        this.updateRootState();
        if (this.searchTimer !== null) {
            window.clearTimeout(this.searchTimer);
            this.searchTimer = null;
        }
        if (!query) {
            this.appResults = null;
            if (this.countTimer !== null) {
                window.clearTimeout(this.countTimer);
                this.countTimer = null;
            }
        } else if (schedule) {
            this.searchTimer = window.setTimeout((): void => this.raiseSearch(query), this.searchDelay);
        }
        this.renderList();
    }

    private raiseSearch(query: string): void {
        this.searchTimer = null;
        if (this.isDestroyed || query !== (this.searchText || '').trim()) {
            return;
        }
        const args: ConversationSearchEventArgs = { query: query, results: [], cancel: false };
        this.trigger('search', args, (eventArgs: ConversationSearchEventArgs) => {
            if (this.isDestroyed || query !== (this.searchText || '').trim()) {
                return;
            }
            this.appResults = !eventArgs.cancel && eventArgs.results && eventArgs.results.length ?
                eventArgs.results.slice() : (this.searchResults ? this.searchResults.slice() : null);
            this.renderList();
            this.announceCount();
        });
    }

    private announceCount(): void {
        const total: number = this.searchMatches().length;
        this.announce(this.text('results', String(total)));
    }

    private searchMatches(): ConversationMatch[] {
        const active: ConversationItemModel[] = listableItems(this.conversations as ConversationItemModel[])
            .filter((item: ConversationItemModel) => !item.archived) as ConversationItemModel[];
        return mergeResults(active, this.searchText, this.appResults);
    }

    // ---------------------------------------------------------------------------------------------------------
    // List
    // ---------------------------------------------------------------------------------------------------------

    /**
     * Rebuilds the list. Rows are reused by id and only rebuilt when their data changed; focus, scroll position and
     * an open rename input are kept.
     *
     * @returns {void}
     */
    private renderList(): void {
        if (!this.listEl) {
            return;
        }
        const focusedRow: string = this.focusedRowId();
        const focusedStop: string = this.focusedStopKey();
        const focusedRename: boolean = !!this.renameInput && document.activeElement === this.renameInput;
        const scrollTop: number = this.listEl.scrollTop;
        this.finishMotion();
        const animate: boolean = !this.firstRender && !this.loading && Date.now() - this.lastUserAction <= USER_ACTION_WINDOW_MS &&
            this.motionDuration() > 0;
        const before: { [id: string]: number } = {};
        const oldElements: { [id: string]: HTMLElement } = {};
        const oldNext: { [id: string]: Node } = {};
        const oldPrev: { [id: string]: Node } = {};
        if (animate) {
            for (const id of Object.keys(this.rows)) {
                const element: HTMLElement = this.rows[id as string].element;
                if (element.parentNode) {
                    before[id as string] = element.getBoundingClientRect().top;
                    oldElements[id as string] = element;
                    oldNext[id as string] = element.nextSibling;
                    oldPrev[id as string] = element.previousSibling;
                }
            }
        }
        const context: string = [this.showPreview, this.showTime, this.locale, this.searchText, this.moreIconCss, this.pinIconCss,
            this.branchIconCss, this.enableRtl].join('|');
        if (context !== this.rowContext) {
            for (const id of Object.keys(this.rows)) {
                this.destroyRowControls(id);
            }
            this.rows = {};
            this.rowContext = context;
        }
        // Moving a focused rename input between lists blurs it; the blur must not commit the rename.
        this.rebuilding = true;
        const searching: boolean = !!(this.searchText || '').trim();
        this.treeRows = {};
        this.listEl.setAttribute('aria-busy', this.loading ? 'true' : 'false');
        this.listEl.setAttribute('role', this.branchDisplay === 'Nested' ? 'tree' : 'list');
        if (this.emptyButton) {
            this.emptyButton.destroy();
            this.emptyButton = null;
        }
        this.destroySkeletons();
        const fragment: DocumentFragment = document.createDocumentFragment();
        const used: { [id: string]: boolean } = {};
        const all: ConversationItemModel[] = this.conversations as ConversationItemModel[];
        let shown: number = 0;
        if (this.loading) {
            fragment.appendChild(this.renderLoading());
        } else if (searching) {
            const matches: ConversationMatch[] = this.searchMatches();
            for (const match of matches) {
                fragment.appendChild(this.getRow(match.item as ConversationItemModel, used, match));
            }
            shown = matches.length;
            if (!matches.length) {
                fragment.appendChild(this.renderNoResults());
            }
        } else {
            const built: BuiltGroups = buildGroups(all, { groupBy: this.groupBy });
            for (const group of built.groups) {
                fragment.appendChild(this.renderGroup(group, used));
                shown += group.items.length;
            }
            if (!shown) {
                fragment.appendChild(this.renderEmpty());
            }
            if (this.showArchived && built.archived.length) {
                fragment.appendChild(this.renderArchived(built.archived as ConversationItemModel[], used));
            }
        }
        const removed: string[] = [];
        for (const id of Object.keys(this.rows)) {
            if (!used[id as string]) {
                removed.push(id);
            }
        }
        const exiting: { element: HTMLElement; next: Node; prev: Node }[] = [];
        const rowCount: number = Object.keys(used).length + removed.length;
        const motion: boolean = animate && rowCount <= MAX_ANIMATED_ROWS && !searching;
        for (const id of removed) {
            if (motion && oldElements[id as string] && oldElements[id as string].parentNode) {
                const element: HTMLElement = oldElements[id as string];
                exiting.push({ element: element, next: oldNext[id as string], prev: oldPrev[id as string] });
            } else {
                this.destroyRowControls(id);
            }
            delete this.rows[id as string];
        }
        const exitingControls: { [id: string]: Button[] } = {};
        for (const entry of exiting) {
            const id: string = entry.element.getAttribute('data-id');
            exitingControls[id as string] = this.rowControls[id as string] || [];
            delete this.rowControls[id as string];
        }
        const freshIds: string[] = Object.keys(used).filter((id: string): boolean => !Object.prototype.hasOwnProperty.call(before, id));
        while (this.listEl.firstChild) {
            this.listEl.removeChild(this.listEl.firstChild);
        }
        this.listEl.appendChild(fragment);
        if (motion) {
            this.playMotion(exiting, exitingControls, before, freshIds);
        } else if (animate) {
            this.exitRows = [];
        }
        this.rebuilding = false;
        this.firstRender = false;
        this.listEl.scrollTop = scrollTop;
        this.element.setAttribute('data-empty', String(shown === 0 && !searching));
        this.updateActive(false);
        this.setRoving();
        if (focusedRename && this.renameInput) {
            this.renameInput.focus();
        } else if (focusedStop) {
            const stop: HTMLElement = this.listEl.querySelector(focusedStop);
            if (stop) {
                stop.focus();
            }
        } else if (focusedRow && this.rows[focusedRow as string]) {
            const link: HTMLElement = this.rows[focusedRow as string].element.querySelector('.e-conversationmanager-link');
            if (link) {
                link.focus();
            }
        }
        this.lastRendered = all;
        this.updateTitleHints();
    }

    private playMotion(exiting: { element: HTMLElement; next: Node; prev: Node }[], controls: { [id: string]: Button[] },
                       before: { [id: string]: number }, freshIds: string[]): void {
        const duration: number = this.motionDuration();
        // Exit: keep the old row, inert and collapsing, where it was.
        for (const entry of exiting) {
            const element: HTMLElement = entry.element;
            // The old group lists are gone; the rows that were kept have moved into the new ones. Put the exit row back
            // next to a neighbour that is still in the list.
            const next: Node = entry.next as Node;
            const prev: Node = entry.prev as Node;
            if (next && (next as HTMLElement).isConnected && next.parentNode) {
                next.parentNode.insertBefore(element, next);
            } else if (prev && (prev as HTMLElement).isConnected && prev.parentNode) {
                prev.parentNode.insertBefore(element, prev.nextSibling);
            } else {
                this.disposeExit(element, controls);
                continue;
            }
            element.setAttribute('data-motion', 'exit');
            element.setAttribute('aria-hidden', 'true');
            element.setAttribute('inert', '');
            this.exitRows.push(element);
            this.motionTimers.push(window.setTimeout((): void => this.disposeExit(element, controls), duration + 50));
        }
        // Enter: new rows rise in, staggered for the first few.
        freshIds.slice(0, MAX_STAGGERED_ROWS).forEach((id: string, index: number): void => {
            const entry: RowEntry = this.rows[id as string];
            if (entry) {
                entry.element.setAttribute('data-motion', 'enter');
                setTokens(entry.element, { '--e-conversationmanager-enter-delay': index + '' });
                this.motionTimers.push(window.setTimeout((): void => entry.element.removeAttribute('data-motion'), duration * 2 + 100));
            }
        });
        // Move (FLIP): kept rows that changed place slide from the old position to the new one with transform only.
        const moved: { element: HTMLElement; delta: number }[] = [];
        for (const id of Object.keys(before)) {
            const entry: RowEntry = this.rows[id as string];
            if (entry && entry.element.parentNode && entry.element.getAttribute('data-motion') !== 'exit') {
                const delta: number = before[id as string] - entry.element.getBoundingClientRect().top;
                if (Math.abs(delta) > 1) {
                    moved.push({ element: entry.element, delta: delta });
                }
            }
        }
        for (const entry of moved) {
            entry.element.setAttribute('data-motion', 'move');
            setTokens(entry.element, { '--e-conversationmanager-move-from': entry.delta + 'px' });
        }
        if (moved.length) {
            void this.listEl.offsetHeight;
            const moveDuration: number = duration * 1.5;
            for (const entry of moved) {
                entry.element.style.removeProperty('--e-conversationmanager-move-from');
            }
            this.motionTimers.push(window.setTimeout((): void => {
                for (const entry of moved) {
                    entry.element.removeAttribute('data-motion');
                }
            }, moveDuration + 50));
        }
    }

    private disposeExit(element: HTMLElement, controls: { [id: string]: Button[] }): void {
        const id: string = element.getAttribute('data-id');
        for (const button of controls[id as string] || []) {
            button.destroy();
        }
        controls[id as string] = [];
        if (element.parentNode) {
            element.parentNode.removeChild(element);
        }
        const index: number = this.exitRows.indexOf(element);
        if (index !== -1) {
            this.exitRows.splice(index, 1);
        }
    }

    /**
     * Finishes every running row animation at once: exit rows leave the DOM and motion attributes are removed.
     *
     * @returns {void}
     */
    private finishMotion(): void {
        for (const timer of this.motionTimers || []) {
            window.clearTimeout(timer);
        }
        this.motionTimers = [];
        for (const element of (this.exitRows || []).slice()) {
            const id: string = element.getAttribute('data-id');
            if (element.parentNode) {
                element.parentNode.removeChild(element);
            }
            void id;
        }
        this.exitRows = [];
        if (this.listEl) {
            const moving: HTMLElement[] = Array.prototype.slice.call(this.listEl.querySelectorAll('[data-motion]'));
            for (const element of moving) {
                element.removeAttribute('data-motion');
            }
        }
    }

    private focusedStopKey(): string {
        const focused: Element = document.activeElement;
        if (!focused || !this.listEl || !this.listEl.contains(focused)) {
            return '';
        }
        if (focused.classList.contains('e-conversationmanager-archived-toggle')) {
            return '.e-conversationmanager-archived-toggle';
        }
        if (focused.classList.contains('e-conversationmanager-section-header')) {
            return '.e-conversationmanager-section-header[data-section="' + focused.getAttribute('data-section') + '"]';
        }
        return '';
    }

    private focusedRowId(): string {
        const focused: Element = document.activeElement;
        if (!focused || !this.listEl || !this.listEl.contains(focused)) {
            return '';
        }
        const row: Element = focused.closest ? focused.closest('.e-conversationmanager-item') : null;
        return row ? row.getAttribute('data-id') : '';
    }

    private groupLabel(group: ConversationGroupData): string {
        switch (group.kind) {
        case 'pinned': return this.getLocaleString('group.pinned');
        case 'today': return this.getLocaleString('group.today');
        case 'yesterday': return this.getLocaleString('group.yesterday');
        case 'previous7days': return this.getLocaleString('group.previous7Days');
        case 'previous30days': return this.getLocaleString('group.previous30Days');
        case 'recents': return this.getLocaleString('recents');
        case 'month':
            return this.formatDatePart(new Date(2000, group.month - 1, 1), { month: 'long' });
        case 'year':
            return String(group.year);
        default: return this.getLocaleString('group.older');
        }
    }

    private formatDatePart(date: Date, options: Intl.DateTimeFormatOptions): string {
        try {
            return new Intl.DateTimeFormat(this.locale || undefined, options).format(date);
        } catch (error) {
            return new Intl.DateTimeFormat(undefined, options).format(date);
        }
    }

    private renderSection(group: ConversationGroupData, used: { [id: string]: boolean }): HTMLElement {
        const name: string = group.key;
        const expanded: boolean = !this.sectionState || this.sectionState[name as string] !== false;
        const dated: boolean = this.groupBy !== 'Recents';
        const wrapper: HTMLElement = this.createElement('li', {
            className: 'e-conversationmanager-section' + (dated ? ' e-conversationmanager-group' : ''),
            attrs: { 'data-section': name, 'data-expanded': String(expanded), 'data-group': group.key }
        });
        const bodyId: string = this.idPrefix + '_section_' + name;
        const label: string = this.groupLabel(group);
        const header: HTMLElement = this.createElement('button', {
            className: 'e-conversationmanager-section-header',
            attrs: { type: 'button', 'aria-expanded': String(expanded), 'aria-controls': bodyId, 'data-section': name }
        });
        const dateGroups: boolean = dated;
        const labelEl: HTMLElement = this.createElement('span', {
            className: 'e-conversationmanager-section-label' + (dated ? ' e-conversationmanager-group-label' : '')
        });
        if (dateGroups) {
            this.renderRegion(labelEl, this.groupHeaderTemplate, this.templateContext({ group: group.key, label: label,
                count: group.items.length }, {}, {}), 'groupHeaderTemplate', (): void => {
                labelEl.textContent = label;
            });
        } else {
            labelEl.textContent = label;
        }
        const chevron: HTMLElement = this.createElement('span', {
            className: 'e-conversationmanager-section-chevron', attrs: { 'aria-hidden': 'true' }
        });
        chevron.appendChild(this.icon('', 'chevron'));
        if (dateGroups) {
            header.appendChild(chevron);
            header.appendChild(labelEl);
        } else {
            header.appendChild(labelEl);
            header.appendChild(chevron);
        }
        wrapper.appendChild(header);
        const body: HTMLElement = this.createElement('div', {
            className: 'e-conversationmanager-section-body', attrs: { id: bodyId, 'data-open': String(expanded) }
        });
        if (!expanded) {
            body.setAttribute('inert', '');
        }
        const inner: HTMLElement = this.createElement('ul', { attrs: { role: 'group', 'aria-label': label } });
        this.appendRows(inner, group.items as ConversationItemModel[], used);
        body.appendChild(inner);
        wrapper.appendChild(body);
        return wrapper;
    }

    private renderGroup(group: ConversationGroupData, used: { [id: string]: boolean }): HTMLElement {
        if (group.kind !== 'all') {
            return this.renderSection(group, used);
        }
        const groupEl: HTMLElement = this.createElement('li', {
            className: 'e-conversationmanager-group', attrs: { role: 'presentation', 'data-group': group.key }
        });
        const inner: HTMLElement = this.createElement('ul', {
            attrs: { role: 'group', 'aria-label': this.getLocaleString('listLabel') }
        });
        this.appendRows(inner, group.items as ConversationItemModel[], used);
        groupEl.appendChild(inner);
        return groupEl;
    }

    private renderArchived(items: ConversationItemModel[], used: { [id: string]: boolean }): HTMLElement {
        const expanded: boolean = !!(this.sectionState && this.sectionState.archived);
        const wrapper: HTMLElement = this.createElement('li', {
            className: 'e-conversationmanager-archived', attrs: { 'data-expanded': String(expanded) }
        });
        const bodyId: string = this.idPrefix + ARCHIVED_ID_SUFFIX;
        const toggle: HTMLElement = this.createElement('button', {
            className: 'e-conversationmanager-archived-toggle',
            attrs: { type: 'button', 'aria-expanded': String(expanded), 'aria-controls': bodyId,
                'aria-label': this.getLocaleString('archived') + ', ' + items.length }
        });
        const chevron: HTMLElement = this.createElement('span', {
            className: 'e-conversationmanager-archived-chevron', attrs: { 'aria-hidden': 'true' }
        });
        chevron.appendChild(this.icon('', 'chevron'));
        toggle.appendChild(chevron);
        const label: HTMLElement = this.createElement('span');
        label.textContent = this.getLocaleString('archived') + ' \u00b7 ';
        toggle.appendChild(label);
        const count: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-archived-count' });
        count.textContent = String(items.length);
        toggle.appendChild(count);
        if (this.archivedShown !== undefined && this.archivedShown !== items.length && !this.firstRender &&
            Date.now() - this.lastUserAction <= USER_ACTION_WINDOW_MS && this.motionDuration() > 0) {
            count.setAttribute('data-motion', 'count');
            this.motionTimers.push(window.setTimeout((): void => count.removeAttribute('data-motion'), this.motionDuration() * 1.5 + 50));
        }
        this.archivedShown = items.length;
        wrapper.appendChild(toggle);
        const body: HTMLElement = this.createElement('div', {
            className: 'e-conversationmanager-archived-body', attrs: { id: bodyId, 'data-open': String(expanded) }
        });
        if (!expanded) {
            body.setAttribute('inert', '');
        }
        const inner: HTMLElement = this.createElement('ul', {
            attrs: { role: 'group', 'aria-label': this.getLocaleString('archivedLabel') }
        });
        this.appendRows(inner, items, used);
        body.appendChild(inner);
        wrapper.appendChild(body);
        return wrapper;
    }

    private appendRows(host: HTMLElement, items: ConversationItemModel[], used: { [id: string]: boolean }): void {
        if (this.branchDisplay !== 'Nested') {
            for (const item of items) {
                host.appendChild(this.getRow(item, used, null));
            }
            return;
        }
        for (const entry of buildTree(items, this.expandedBranches)) {
            this.treeRows[entry.item.id] = entry;
            host.appendChild(this.getRow(entry.item as ConversationItemModel, used, null));
        }
    }

    private renderLoading(): HTMLElement {
        const item: HTMLElement = this.createElement('li', {
            className: 'e-conversationmanager-skeletons', attrs: { role: 'presentation', 'aria-label': this.getLocaleString('loading') }
        });
        this.destroySkeletons();
        for (const width of ['72%', '56%', '64%']) {
            const row: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-skeleton' });
            item.appendChild(row);
            this.skeletons.push(new Skeleton({ shape: 'Text', width: width, shimmerEffect: this.prefersReducedMotion() ? 'None' : 'Wave',
                enableRtl: this.enableRtl, locale: this.locale }, row));
        }
        return item;
    }

    private destroySkeletons(): void {
        for (const skeleton of this.skeletons || []) {
            skeleton.destroy();
        }
        this.skeletons = [];
    }

    private emptyActions(): { [name: string]: Function } {
        return { create: (): void => this.onNavClick('new-chat'), clearSearch: (): void => this.clearSearch() };
    }

    private renderEmpty(): HTMLElement {
        const item: HTMLElement = this.createElement('li', { className: 'e-conversationmanager-empty' });
        if (this.emptyTemplate) {
            this.renderRegion(item, this.emptyTemplate, this.templateContext({ query: this.searchText || '' }, {}, this.emptyActions()),
                              'emptyTemplate', (): void => { /* none */ });
            return item;
        }
        const text: HTMLElement = this.createElement('span');
        text.textContent = this.getLocaleString('empty');
        item.appendChild(text);
        const button: HTMLElement = this.createElement('button', {
            className: 'e-conversationmanager-empty-new', attrs: { type: 'button' }
        });
        button.textContent = this.getLocaleString('newChat');
        item.appendChild(button);
        this.emptyButton = new Button({ cssClass: 'e-flat', enableRtl: this.enableRtl, locale: this.locale }, button as HTMLButtonElement);
        return item;
    }

    private renderNoResults(): HTMLElement {
        const item: HTMLElement = this.createElement('li', { className: 'e-conversationmanager-no-results' });
        this.renderRegion(item, this.noResultsTemplate, this.templateContext({ query: this.searchText || '' }, {}, this.emptyActions()),
                          'noResultsTemplate', (): void => {
                              item.textContent = this.getLocaleString('noResults');
                          });
        return item;
    }

    private getRow(item: ConversationItemModel, used: { [id: string]: boolean }, match: ConversationMatch): HTMLElement {
        used[item.id] = true;
        const signature: string = this.rowSignature(item, match);
        const existing: RowEntry = this.rows[item.id];
        if (existing && existing.signature === signature) {
            return existing.element;
        }
        const element: HTMLElement = existing ? existing.element : this.createElement('li', { className: 'e-conversationmanager-item' });
        this.fillRow(element, item, match);
        this.rows[item.id] = { element: element, signature: signature };
        return element;
    }

    private rowSignature(item: ConversationItemModel, match: ConversationMatch): string {
        const parent: ConversationItemModel = item.parentId ? this.getItem(item.parentId) : null;
        return JSON.stringify([item.id, item.title, String(item.updatedAt), item.preview, item.pinned, item.archived, item.running,
            item.parentId, item.branchLabel, item.iconCss, parent ? parent.title : null, this.renamingId === item.id,
            match ? match.snippet : null, match ? match.field : null,
            this.branchDisplay, this.treeSignature(item.id)]);
    }

    private treeSignature(id: string): (number | boolean)[] {
        const entry: ConversationTreeRow = this.treeRows[id as string];
        return entry ? [entry.depth, entry.hasChildren, entry.expanded] : null;
    }

    private rebuildRow(id: string): void {
        const entry: RowEntry = this.rows[id as string];
        const item: ConversationItemModel = this.getItem(id);
        if (!entry || !item) {
            return;
        }
        this.fillRow(entry.element, item, null);
        entry.signature = this.rowSignature(item, null);
        this.updateActive(false);
        this.setRoving();
        if (this.renamingId === id && this.renameInput) {
            this.renameInput.focus();
            this.renameInput.select();
        }
    }

    private itemContext(item: ConversationItemModel, match: ConversationMatch, tree: ConversationTreeRow): PrimitiveTemplateContext {
        const group: ConversationGroupInfo = groupOf(item, Date.now());
        const data: Object = { id: item.id, title: item.title, updatedAt: item.updatedAt, createdAt: item.createdAt, preview: item.preview,
            pinned: item.pinned, archived: item.archived, temporary: item.temporary, running: item.running, parentId: item.parentId,
            branchLabel: item.branchLabel, messageCount: item.messageCount, iconCss: item.iconCss, data: item.data, group: group.key,
            timeLabel: timeLabel(item.updatedAt, Date.now(), this.locale),
            match: match ? { field: match.field, snippet: match.snippet || '' } : null };
        const state: Object = { active: this.activeId === item.id, pinned: !!item.pinned, archived: !!item.archived,
            running: !!item.running,
            depth: tree ? tree.depth : 0, expanded: tree ? tree.expanded : false, renaming: this.renamingId === item.id };
        const act: (name: string, run: () => void) => [string, Function] =
            (name: string, run: () => void): [string, Function] => [name, run];
        const entries: [string, Function][] = [
            act('select', (): void => this.selectItem(item.id)),
            act('rename', (): void => this.startRename(item.id)),
            act('pin', (): void => this.raiseAction(item.pinned ? 'Unpin' : 'Pin', item, { pinned: !item.pinned })),
            act('archive', (): void => this.raiseAction('Archive', item, {})),
            act('restore', (): void => this.raiseAction('Restore', item, {})),
            act('delete', (): void => this.requestDelete(item, this.rowAnchor(item.id))),
            act('branch', (): void => this.raiseAction('Branch', item, {})),
            act('export', (): void => this.startExport([item], this.rowAnchor(item.id))),
            act('openMenu', (): void => { const more: HTMLElement = this.rowMore(item.id); if (more) { this.openRowMenu(more); } })
        ];
        const actions: { [name: string]: Function } = {};
        for (const entry of entries) {
            actions[entry[0]] = entry[1];
        }
        return this.templateContext(data, state, actions);
    }

    private rowMore(id: string): HTMLElement {
        const entry: RowEntry = this.rows[id as string];
        return entry ? entry.element.querySelector('.e-conversationmanager-more') : null;
    }

    private rowAnchor(id: string): HTMLElement {
        return this.rowMore(id) || this.element;
    }

    private destroyRowControls(id: string): void {
        for (const button of this.rowControls[id as string] || []) {
            button.destroy();
        }
        delete this.rowControls[id as string];
    }

    private fillRow(element: HTMLElement, item: ConversationItemModel, match: ConversationMatch): void {
        this.destroyRowControls(item.id);
        this.rowControls[item.id] = [];
        while (element.firstChild) {
            element.removeChild(element.firstChild);
        }
        element.setAttribute('data-id', item.id);
        const flags: { [name: string]: boolean } = { 'data-pinned': item.pinned, 'data-archived': item.archived,
            'data-running': item.running, 'data-branch': !!item.parentId, 'data-renaming': this.renamingId === item.id };
        for (const name of Object.keys(flags)) {
            if (flags[name as string]) {
                element.setAttribute(name, 'true');
            } else {
                element.removeAttribute(name);
            }
        }
        const inner: HTMLElement = this.createElement('div', { className: 'e-conversationmanager-item-inner' });
        const tree: ConversationTreeRow = this.branchDisplay === 'Nested' ? this.treeRows[item.id] : null;
        element.removeAttribute('data-depth');
        element.removeAttribute('role');
        element.removeAttribute('aria-level');
        element.removeAttribute('aria-expanded');
        if (tree) {
            element.setAttribute('data-depth', String(tree.depth));
            element.setAttribute('role', 'treeitem');
            element.setAttribute('aria-level', String(tree.depth + 1));
            if (tree.hasChildren) {
                element.setAttribute('aria-expanded', String(tree.expanded));
            }
            if (tree.depth > 0) {
                inner.appendChild(this.createElement('span', {
                    className: 'e-conversationmanager-tree-line', attrs: { 'aria-hidden': 'true' }
                }));
            }
            if (tree.hasChildren) {
                const toggle: HTMLElement = this.createElement('button', {
                    className: 'e-conversationmanager-toggle',
                    attrs: { type: 'button', tabindex: '-1', 'aria-label': this.getLocaleString(tree.expanded ? 'collapse' : 'expand') }
                });
                toggle.appendChild(this.icon('', 'chevron'));
                inner.appendChild(toggle);
            }
        }
        const title: string = this.itemTitle(item);
        const query: string = (this.searchText || '').trim();
        const describedId: string = this.idPrefix + '_desc_' + item.id;
        if (this.renamingId === item.id) {
            inner.appendChild(this.buildRenameField(item));
        } else {
            const link: HTMLElement = this.createElement('button', {
                className: 'e-conversationmanager-link', attrs: { type: 'button', tabindex: '-1', 'aria-describedby': describedId }
            });
            if (this.itemTemplate) {
                const host: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-item-template' });
                link.appendChild(host);
                this.renderRegion(host, this.itemTemplate, this.itemContext(item, match, tree), 'itemTemplate', (): void => { /* none */ });
            } else {
                this.fillLink(link, item, title, match, query);
            }
            inner.appendChild(link);
        }
        const more: HTMLElement = this.createElement('button', {
            className: 'e-conversationmanager-more',
            attrs: { type: 'button', 'aria-haspopup': 'menu', 'aria-label': this.text('options', title) }
        });
        more.appendChild(this.icon(this.moreIconCss, 'more'));
        inner.appendChild(more);
        this.rowControls[item.id].push(new Button({ cssClass: 'e-flat e-icon-btn e-small', enableRtl: this.enableRtl, locale: this.locale },
                                                  more as HTMLButtonElement));
        element.appendChild(inner);
        const described: HTMLElement = this.createElement('span', {
            className: 'e-conversationmanager-sr', attrs: { id: describedId, hidden: '' }
        });
        described.textContent = this.describeRow(item);
        element.appendChild(described);
    }

    private describeRow(item: ConversationItemModel): string {
        const parts: string[] = [];
        if (item.pinned) {
            parts.push(this.getLocaleString('pinned'));
        }
        const parent: ConversationItemModel = item.parentId ? this.getItem(item.parentId) : null;
        if (parent) {
            parts.push(this.text('branchedFrom', this.itemTitle(parent)));
        }
        if (item.running) {
            parts.push(this.getLocaleString('generating'));
        }
        const time: string = timeLabel(item.updatedAt, Date.now(), this.locale);
        if (time) {
            parts.push(time);
        }
        return parts.join(', ');
    }

    private fillLink(link: HTMLElement, item: ConversationItemModel, title: string, match: ConversationMatch, query: string): void {
        if (item.iconCss) {
            const iconHost: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-item-icon' });
            iconHost.appendChild(renderIcon(item.iconCss, 'circle'));
            link.appendChild(iconHost);
        }
        if (item.pinned) {
            const pin: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-pin-icon' });
            pin.appendChild(this.icon(this.pinIconCss, 'pin'));
            link.appendChild(pin);
        }
        const titleEl: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-title' });
        this.appendHighlighted(titleEl, title, query);
        link.appendChild(titleEl);
        if (item.parentId) {
            const branchIcon: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-branch-icon' });
            branchIcon.appendChild(this.icon(this.branchIconCss, 'branch'));
            link.appendChild(branchIcon);
        }
        if (item.running) {
            const running: HTMLElement = this.createElement('span', {
                className: 'e-conversationmanager-running', attrs: { role: 'img', 'aria-label': this.getLocaleString('generating') }
            });
            link.appendChild(running);
        }
        if (this.showTime) {
            const time: string = timeLabel(item.updatedAt, Date.now(), this.locale);
            if (time) {
                const timeEl: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-time' });
                timeEl.textContent = time;
                link.appendChild(timeEl);
            }
        }
        const snippet: string = match && match.snippet ? match.snippet : '';
        const preview: string = snippet || (this.showPreview ? this.previewText(item) : '');
        if (preview) {
            const previewEl: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-preview' });
            this.appendHighlighted(previewEl, preview, query);
            link.appendChild(previewEl);
        }
    }

    private previewText(item: ConversationItemModel): string {
        if (item.parentId) {
            if (item.branchLabel) {
                return item.branchLabel;
            }
            const parent: ConversationItemModel = this.getItem(item.parentId);
            if (parent) {
                return this.text('branchedFrom', this.itemTitle(parent));
            }
        }
        return item.preview || '';
    }

    /**
     * Writes a text with every case-insensitive occurrence of the query wrapped in a `mark`. The text is always
     * written into text nodes, so markup in it stays text.
     *
     * @param {HTMLElement} host - The element that receives the text.
     * @param {string} text - The text.
     * @param {string} query - The query; blank writes the plain text.
     * @returns {void}
     */
    private appendHighlighted(host: HTMLElement, text: string, query: string): void {
        let rest: string = text;
        let range: number[] = findRange(rest, query);
        if (!range) {
            host.appendChild(document.createTextNode(text));
            return;
        }
        while (range) {
            if (range[0] > 0) {
                host.appendChild(document.createTextNode(rest.slice(0, range[0])));
            }
            const mark: HTMLElement = this.createElement('mark', { className: 'e-conversationmanager-mark' });
            mark.textContent = rest.slice(range[0], range[0] + range[1]);
            host.appendChild(mark);
            rest = rest.slice(range[0] + range[1]);
            range = findRange(rest, query);
        }
        if (rest) {
            host.appendChild(document.createTextNode(rest));
        }
    }

    private setRoving(): void {
        if (!this.listEl) {
            return;
        }
        const links: HTMLElement[] = Array.prototype.slice.call(this.listEl.querySelectorAll(
            '.e-conversationmanager-link, .e-conversationmanager-archived-toggle, .e-conversationmanager-section-header'));
        let target: HTMLElement = null;
        for (const link of links) {
            const row: HTMLElement = link.closest('.e-conversationmanager-item') as HTMLElement;
            const reachable: boolean = !link.closest('[inert]');
            if (reachable && !target) {
                target = link;
            }
            if (reachable && row && row.getAttribute('data-active') === 'true') {
                target = link;
                break;
            }
        }
        for (const link of links) {
            link.setAttribute('tabindex', link === target ? '0' : '-1');
        }
    }

    // ---------------------------------------------------------------------------------------------------------
    // Selection
    // ---------------------------------------------------------------------------------------------------------

    private updateActive(reveal: boolean): void {
        if (!this.rows) {
            return;
        }
        for (const id of Object.keys(this.rows)) {
            const element: HTMLElement = this.rows[id as string].element;
            const link: HTMLElement = element.querySelector('.e-conversationmanager-link');
            if (id === this.activeId && this.activeId) {
                element.setAttribute('data-active', 'true');
                if (link) {
                    link.setAttribute('aria-current', 'true');
                }
            } else {
                element.removeAttribute('data-active');
                if (link) {
                    link.removeAttribute('aria-current');
                }
            }
        }
        if (reveal && this.activeId) {
            this.scrollToItem(this.activeId);
        }
        this.setRoving();
    }

    private revealRow(row: HTMLElement): void {
        const list: HTMLElement = this.listEl;
        if (!list || row.closest('[inert]')) {
            return;
        }
        const listRect: ClientRect = list.getBoundingClientRect();
        const rowRect: ClientRect = row.getBoundingClientRect();
        if (rowRect.top < listRect.top) {
            list.scrollTop -= listRect.top - rowRect.top;
        } else if (rowRect.bottom > listRect.bottom) {
            list.scrollTop += rowRect.bottom - listRect.bottom;
        }
    }

    private selectItem(id: string): void {
        const item: ConversationItemModel = this.getItem(id);
        if (!item || id === this.activeId) {
            return;
        }
        if (this.renamingId) {
            this.commitRename();
        }
        const args: ConversationSelectEventArgs = { id: id, previousId: this.activeId, item: item, isInteracted: true, cancel: false };
        this.trigger('select', args, (eventArgs: ConversationSelectEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed) {
                return;
            }
            this.setProperties({ activeId: id }, true);
            this.updateActive(false);
            if (this.panelMode && this.panelMode.type === 'Over' && this.isOpen) {
                this.requestPanel(false, 'Select', true);
            }
        });
    }

    // ---------------------------------------------------------------------------------------------------------
    // Events and actions
    // ---------------------------------------------------------------------------------------------------------

    private onClick(e: MouseEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        if (!target || !target.closest) {
            return;
        }
        const nav: HTMLElement = target.closest('.e-conversationmanager-nav-item') as HTMLElement;
        if (nav) {
            this.onNavClick(nav.getAttribute('data-id'));
            return;
        }
        const panelToggle: HTMLElement = target.closest('.e-conversationmanager-panel-toggle') as HTMLElement;
        if (panelToggle) {
            this.userAction();
            this.requestPanel(!this.isOpen, 'Toggle', true);
            return;
        }
        const footerItem: HTMLElement = target.closest(
            '.e-conversationmanager-footer-item, .e-conversationmanager-footer-more') as HTMLElement;
        if (footerItem && this.footerEl && this.footerEl.contains(footerItem)) {
            this.onFooterClick(footerItem.getAttribute('data-id'), footerItem);
            return;
        }
        const railItem: HTMLElement = target.closest('.e-conversationmanager-rail-item') as HTMLElement;
        if (railItem) {
            this.onRailClick(railItem.getAttribute('data-id'), railItem);
            return;
        }
        const sectionHeader: HTMLElement = target.closest('.e-conversationmanager-section-header') as HTMLElement;
        if (sectionHeader) {
            this.toggleSection(this.sectionArg(sectionHeader.getAttribute('data-section')));
            return;
        }
        const archivedToggle: HTMLElement = target.closest('.e-conversationmanager-archived-toggle') as HTMLElement;
        if (archivedToggle) {
            this.toggleSection('Archived');
            return;
        }
        const headerMore: HTMLElement = target.closest('.e-conversationmanager-header-more') as HTMLElement;
        if (headerMore) {
            this.openHeaderMenu(headerMore);
            return;
        }
        const emptyNew: HTMLElement = target.closest('.e-conversationmanager-empty-new') as HTMLElement;
        if (emptyNew) {
            this.onNavClick('new-chat');
            return;
        }
        const branchToggle: HTMLElement = target.closest('.e-conversationmanager-toggle') as HTMLElement;
        if (branchToggle) {
            this.toggleBranch(branchToggle.closest('.e-conversationmanager-item').getAttribute('data-id'));
            return;
        }
        const more: HTMLElement = target.closest('.e-conversationmanager-more') as HTMLElement;
        if (more) {
            this.openRowMenu(more);
            return;
        }
        const link: HTMLElement = target.closest('.e-conversationmanager-link') as HTMLElement;
        if (link) {
            if (this.longPressFired) {
                this.longPressFired = false;
                return;
            }
            const inTemplate: HTMLElement = target.closest('.e-conversationmanager-item-template') as HTMLElement;
            const control: Element = inTemplate && target !== link ? target.closest(FOCUSABLE_SELECTOR) : null;
            if (control && control !== link && inTemplate.contains(control)) {
                return;
            }
            const row: HTMLElement = link.closest('.e-conversationmanager-item') as HTMLElement;
            this.userAction();
            this.selectItem(row.getAttribute('data-id'));
        }
    }

    // ---------------------------------------------------------------------------------------------------------
    // Long press and context menu
    // ---------------------------------------------------------------------------------------------------------

    private onPointerDown(e: PointerEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        const link: HTMLElement = target && target.closest ? target.closest('.e-conversationmanager-link') as HTMLElement : null;
        if (!link || e.pointerType === 'mouse' || this.element.getAttribute('data-touch') !== 'true') {
            return;
        }
        this.cancelLongPress();
        this.longPressStart = { x: e.clientX, y: e.clientY };
        this.longPressFired = false;
        this.longPressTimer = window.setTimeout((): void => {
            this.longPressTimer = null;
            this.longPressFired = true;
            const more: HTMLElement = link.closest('.e-conversationmanager-item').querySelector('.e-conversationmanager-more');
            if (more) {
                this.openRowMenu(more);
            }
        }, LONG_PRESS_MS);
    }

    private onPointerMove(e: PointerEvent): void {
        if (this.longPressTimer === null || !this.longPressStart) {
            return;
        }
        const moved: number = Math.max(Math.abs(e.clientX - this.longPressStart.x), Math.abs(e.clientY - this.longPressStart.y));
        if (moved > LONG_PRESS_MOVE_PX) {
            this.cancelLongPress();
        }
    }

    private cancelLongPress(): void {
        if (this.longPressTimer !== null) {
            window.clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }
    }

    private onContextMenu(e: MouseEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        const row: HTMLElement = target && target.closest ? target.closest('.e-conversationmanager-item') as HTMLElement : null;
        const more: HTMLElement = row ? row.querySelector('.e-conversationmanager-more') : null;
        if (more) {
            e.preventDefault();
            this.openRowMenu(more);
        }
    }

    private findNavItem(id: string): ConversationNavItemModel {
        for (const navItem of this.navItems || []) {
            if (navItem && navItem.id === id) {
                return navItem;
            }
        }
        return null;
    }

    private onNavClick(id: string): void {
        if (id === 'new-chat') {
            const args: ConversationCreateEventArgs = { cancel: false };
            this.trigger('create', args, (eventArgs: ConversationCreateEventArgs) => {
                if (!eventArgs.cancel && !this.isDestroyed) {
                    this.clearSearch();
                }
            });
        } else {
            const navItem: ConversationNavItemModel = this.findNavItem(id);
            if (navItem && !navItem.disabled) {
                const args: ConversationNavItemClickEventArgs = { item: navItem, isInteracted: true, cancel: false };
                this.trigger('navItemClick', args);
            }
        }
    }

    private onKeyDown(e: KeyboardEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        const overOpen: boolean = !!this.panelMode && this.panelMode.type === 'Over' && this.isOpen;
        if (e.key === 'Escape' && !e.defaultPrevented && overOpen && !this.floating &&
            (target !== this.searchInputEl || !this.searchText) && target !== this.renameInput) {
            this.requestPanel(false, 'Escape', true);
            return;
        }
        if (target === this.searchInputEl) {
            if (e.key === 'Escape') {
                e.preventDefault();
                this.clearSearch();
            } else if (e.key === 'ArrowDown') {
                const first: HTMLElement = this.rovingStops().filter((stop: HTMLElement): boolean =>
                    stop.classList.contains('e-conversationmanager-link'))[0];
                if (first) {
                    e.preventDefault();
                    first.focus();
                }
            }
        } else if (target === this.renameInput) {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.commitRename();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                this.cancelRename();
            }
        } else if (target.classList && target.classList.contains('e-conversationmanager-link')) {
            this.onLinkKeyDown(e, target);
        } else if (target.classList && (target.classList.contains('e-conversationmanager-archived-toggle') ||
            target.classList.contains('e-conversationmanager-section-header'))) {
            if (['ArrowDown', 'ArrowUp', 'Home', 'End'].indexOf(e.key) !== -1 && this.moveRoving(target, e.key)) {
                e.preventDefault();
            } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                const expands: boolean = (e.key === 'ArrowRight') !== !!this.enableRtl;
                const sectionName: string = target.classList.contains('e-conversationmanager-section-header') ?
                    target.getAttribute('data-section') : 'archived';
                const open: boolean = sectionName === 'archived' ? !!(this.sectionState && this.sectionState.archived) :
                    !this.sectionState || this.sectionState[sectionName as string] !== false;
                if (expands !== open) {
                    this.toggleSection(this.sectionArg(sectionName));
                }
            }
        } else if (target.classList && target.classList.contains('e-conversationmanager-nav-item')) {
            this.onNavKeyDown(e, target);
        }
    }

    private rovingStops(): HTMLElement[] {
        const stops: HTMLElement[] = Array.prototype.slice.call(this.listEl.querySelectorAll(
            '.e-conversationmanager-link, .e-conversationmanager-archived-toggle, .e-conversationmanager-section-header'));
        return stops.filter((stop: HTMLElement): boolean => !stop.closest('[inert]') && !stop.closest('[aria-hidden="true"]'));
    }

    private moveRoving(from: HTMLElement, key: string): boolean {
        const stops: HTMLElement[] = this.rovingStops();
        const index: number = stops.indexOf(from);
        let next: number = -1;
        if (key === 'ArrowDown') {
            next = Math.min(stops.length - 1, index + 1);
        } else if (key === 'ArrowUp') {
            next = Math.max(0, index - 1);
        } else if (key === 'Home') {
            next = 0;
        } else if (key === 'End') {
            next = stops.length - 1;
        }
        if (next === -1 || index === -1 || !stops.length) {
            return false;
        }
        for (const stop of stops) {
            stop.setAttribute('tabindex', '-1');
        }
        stops[next as number].setAttribute('tabindex', '0');
        stops[next as number].focus();
        return true;
    }

    private onNavKeyDown(e: KeyboardEvent, button: HTMLElement): void {
        const buttons: HTMLElement[] = Array.prototype.slice.call(this.navEl.querySelectorAll('.e-conversationmanager-nav-item'))
            .filter((node: HTMLElement): boolean => node.getAttribute('aria-disabled') !== 'true');
        const index: number = buttons.indexOf(button);
        let next: number = -1;
        if (e.key === 'ArrowDown') {
            next = Math.min(buttons.length - 1, index + 1);
        } else if (e.key === 'ArrowUp') {
            next = Math.max(0, index - 1);
        } else if (e.key === 'Home') {
            next = 0;
        } else if (e.key === 'End') {
            next = buttons.length - 1;
        }
        if (next !== -1 && index !== -1) {
            e.preventDefault();
            for (const entry of buttons) {
                entry.setAttribute('tabindex', '-1');
            }
            buttons[next as number].setAttribute('tabindex', '0');
            buttons[next as number].focus();
        }
    }

    private onLinkKeyDown(e: KeyboardEvent, link: HTMLElement): void {
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].indexOf(e.key) !== -1 && this.moveRoving(link, e.key)) {
            e.preventDefault();
            return;
        }
        const row: HTMLElement = link.closest('.e-conversationmanager-item') as HTMLElement;
        const id: string = row.getAttribute('data-id');
        const item: ConversationItemModel = this.getItem(id);
        if (e.key === 'F2') {
            e.preventDefault();
            this.startRename(id);
        } else if (e.key === 'Delete' && item) {
            e.preventDefault();
            if (availableActions(item, this.actions, this.exportFormats).indexOf('Delete') !== -1) {
                this.requestDelete(item, link);
            }
        } else if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') {
            e.preventDefault();
            const more: HTMLElement = row.querySelector('.e-conversationmanager-more');
            if (more) {
                this.openRowMenu(more);
            }
        } else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && this.branchDisplay === 'Nested' && this.treeRows[id as string]) {
            const forward: boolean = (e.key === 'ArrowRight') !== !!this.enableRtl;
            const entry: ConversationTreeRow = this.treeRows[id as string];
            e.preventDefault();
            if (forward) {
                if (entry.hasChildren && !entry.expanded) {
                    this.toggleBranch(id);
                }
            } else if (entry.hasChildren && entry.expanded) {
                this.toggleBranch(id);
            } else if (entry.depth > 0) {
                const parentId: string = (item && item.parentId) || '';
                const parentRow: RowEntry = this.rows[parentId as string];
                const parentLink: HTMLElement = parentRow ? parentRow.element.querySelector('.e-conversationmanager-link') : null;
                if (parentLink) {
                    parentLink.focus();
                }
            }
        }
    }

    private toggleBranch(id: string): void {
        const open: string[] = (this.expandedBranches || []).slice();
        const index: number = open.indexOf(id);
        if (index === -1) {
            open.push(id);
        } else {
            open.splice(index, 1);
        }
        this.setProperties({ expandedBranches: open }, true);
        this.renderList();
    }

    private onFocusOut(e: FocusEvent): void {
        if (e.target === this.renameInput && this.renamingId && !this.renameDone && !this.rebuilding) {
            this.commitRename();
        }
    }

    private sectionArg(name: string): ConversationSection {
        return name === 'pinned' ? 'Pinned' : (name === 'recents' ? 'Recents' : (name === 'archived' ? 'Archived' : name));
    }

    private toggleSection(section: ConversationSection): void {
        const key: string = section.toLowerCase();
        const current: boolean = key === 'archived' ? !!(this.sectionState && this.sectionState.archived) :
            !this.sectionState || this.sectionState[key as string] !== false;
        const args: ConversationSectionToggleEventArgs = { section: section, expanded: !current, isInteracted: true, cancel: false };
        this.trigger('sectionToggle', args, (eventArgs: ConversationSectionToggleEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed) {
                return;
            }
            const next: ConversationSectionState = Object.assign({ pinned: true, recents: true, archived: false }, this.sectionState);
            next[key as string] = !current;
            this.setProperties({ sectionState: next }, true);
            this.renderList();
        });
    }

    private raiseAction(action: ConversationManagerAction, item: ConversationItemModel, extra: { pinned?: boolean }): void {
        this.userAction();
        const args: ConversationActionEventArgs = { action: action, ids: [item.id], items: [item], cancel: false };
        let eventName: string = action.toLowerCase();
        if (action === 'Pin' || action === 'Unpin') {
            eventName = 'pin';
            args.pinned = !!extra.pinned;
        }
        const finish: (eventArgs: ConversationActionEventArgs) => void = (eventArgs: ConversationActionEventArgs): void => {
            if (!eventArgs.cancel && !this.isDestroyed) {
                if (action === 'Archive') {
                    this.announce(this.text('archivedItem', this.itemTitle(item)));
                } else if (action === 'Restore') {
                    this.announce(this.text('restoredItem', this.itemTitle(item)));
                }
            }
        };
        if (action === 'Restore') {
            const restoreArgs: ConversationRestoreEventArgs = Object.assign(args, { source: 'Archive' as 'Archive' | 'Undo' });
            this.trigger('restore', restoreArgs, finish);
        } else {
            this.trigger(eventName, args, finish);
        }
    }

    // ---------------------------------------------------------------------------------------------------------
    // Header, notices, Import and Export
    // ---------------------------------------------------------------------------------------------------------

    private renderHeader(): void {
        if (!this.headerEl) {
            this.headerEl = this.createElement('div', { className: 'e-conversationmanager-header' });
            this.element.insertBefore(this.headerEl, this.element.firstChild);
        }
        this.destroyHeaderButtons();
        while (this.headerEl.firstChild) {
            this.headerEl.removeChild(this.headerEl.firstChild);
        }
        const toggle: HTMLElement = this.createElement('button', {
            className: 'e-conversationmanager-panel-toggle', attrs: { type: 'button', 'aria-controls': this.idPrefix }
        });
        toggle.appendChild(this.icon(this.panelIconCss, 'panel'));
        this.headerEl.appendChild(toggle);
        this.panelToggle = new Button({ cssClass: 'e-flat e-icon-btn', enableRtl: this.enableRtl, locale: this.locale },
                                      toggle as HTMLButtonElement);
        this.headerTitleEl = null;
        const titleHost: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-header-title-host' });
        this.headerEl.appendChild(titleHost);
        const headerData: Object = { count: this.activeCount(), archivedCount: this.archivedCount(), query: this.searchText || '' };
        this.renderRegion(titleHost, this.headerTemplate, this.templateContext(headerData, {}, this.panelActions()), 'headerTemplate',
                          (): void => {
                              if (this.headerTitle) {
                                  this.headerTitleEl = this.createElement('span', { className: 'e-conversationmanager-header-title' });
                                  this.headerTitleEl.textContent = this.headerTitle;
                                  titleHost.appendChild(this.headerTitleEl);
                              }
                          });
        if (this.hasImport() || this.hasExport()) {
            const more: HTMLElement = this.createElement('button', {
                className: 'e-conversationmanager-header-more',
                attrs: { type: 'button', 'aria-haspopup': 'menu', 'aria-label': this.getLocaleString('more') }
            });
            more.appendChild(this.icon(this.moreIconCss, 'more'));
            this.headerEl.appendChild(more);
            this.moreButton = new Button({ cssClass: 'e-flat e-icon-btn e-small', enableRtl: this.enableRtl, locale: this.locale },
                                         more as HTMLButtonElement);
        }
        this.updatePanelToggle();
    }

    private destroyHeaderButtons(): void {
        if (this.panelToggle) {
            this.panelToggle.destroy();
            this.panelToggle = null;
        }
        if (this.moreButton) {
            this.moreButton.destroy();
            this.moreButton = null;
        }
    }

    private updatePanelToggle(): void {
        const toggle: HTMLElement = this.headerEl ? this.headerEl.querySelector('.e-conversationmanager-panel-toggle') : null;
        if (!toggle || !this.panelMode) {
            return;
        }
        let label: string = 'closePanel';
        if (this.panelMode.type === 'Push' && this.panelMode.enableDock) {
            label = this.isDocked() ? 'expandSidebar' : 'collapseSidebar';
        }
        toggle.setAttribute('aria-label', this.getLocaleString(label));
        toggle.setAttribute('aria-expanded', String(!!this.isOpen));
    }

    private activeCount(): number {
        return listableItems(this.conversations as ConversationItemModel[]).filter((item: ConversationItemModel) => !item.archived).length;
    }

    private archivedCount(): number {
        return listableItems(this.conversations as ConversationItemModel[]).filter((item: ConversationItemModel) => !!item.archived).length;
    }

    private panelActions(): { [name: string]: Function } {
        return {
            create: (): void => this.onNavClick('new-chat'),
            openImport: (): void => this.openImport(),
            exportAll: (): void => this.startExport(this.exportAllItems(), this.headerEl),
            toggleArchived: (): void => this.toggleSection('Archived')
        };
    }

    private templateContext(data: Object, state: Object, actions: { [name: string]: Function }): PrimitiveTemplateContext {
        return { data: data, state: state, actions: actions };
    }

    private hasImport(): boolean {
        return !!(this.importFormats && this.importFormats.length);
    }

    private hasExport(): boolean {
        return !!(this.exportFormats && this.exportFormats.length);
    }

    /**
     * Opens the hidden file picker. Does nothing when `importFormats` is empty.
     *
     * @returns {void}
     */
    public openImport(): void {
        if (this.fileInput && this.hasImport()) {
            this.fileInput.click();
        }
    }

    private showNotice(kind: 'error' | 'success', message: string): void {
        this.removeNotice();
        this.noticeEl = this.createElement('div', {
            className: 'e-conversationmanager-notice', attrs: { 'data-kind': kind }
        });
        const anchor: Node = this.navEl.nextSibling || this.listEl;
        this.element.insertBefore(this.noticeEl, anchor);
        this.noticeMessage = new Message({
            severity: kind === 'error' ? 'Error' : 'Success', variant: 'Text', showCloseIcon: true, showIcon: true,
            enableRtl: this.enableRtl, locale: this.locale,
            closed: (): void => this.removeNotice()
        });
        this.noticeMessage.appendTo(this.noticeEl);
        const text: HTMLElement = this.noticeEl.querySelector('.e-msg-content');
        if (text) {
            text.classList.add('e-conversationmanager-notice-text');
            text.textContent = message;
        }
        const close: HTMLElement = this.noticeEl.querySelector('.e-msg-close-icon');
        if (close) {
            close.classList.add('e-conversationmanager-notice-close');
        }
        this.noticeEl.setAttribute('role', kind === 'error' ? 'alert' : 'status');
        this.announce(message, kind === 'error');
        if (kind === 'error' && !this.prefersReducedMotion()) {
            this.noticeEl.setAttribute('data-motion', 'shake');
        }
        if (kind === 'success') {
            this.noticeTimer = window.setTimeout((): void => {
                this.noticeTimer = null;
                this.removeNotice();
            }, SUCCESS_NOTICE_MS);
        }
    }

    private removeNotice(): void {
        if (this.noticeTimer !== null) {
            window.clearTimeout(this.noticeTimer);
            this.noticeTimer = null;
        }
        if (this.noticeMessage) {
            const message: Message = this.noticeMessage;
            this.noticeMessage = null;
            message.destroy();
        }
        if (this.noticeEl && this.noticeEl.parentNode) {
            this.noticeEl.parentNode.removeChild(this.noticeEl);
        }
        this.noticeEl = null;
    }

    private importError(key: string, fileName: string): string {
        let message: string = this.getLocaleString(key).replace('{0}', () => fileName);
        if (key === 'importTooLarge') {
            message = message.replace('{1}', () => formatBytes(this.maxImportSize, this.locale));
        }
        return message;
    }

    private onFileChange(): void {
        const file: File = this.fileInput && this.fileInput.files ? this.fileInput.files[0] : null;
        if (!file) {
            return;
        }
        const problem: string = validateImportFile(file, this.importFormats, this.maxImportSize);
        if (problem) {
            this.showNotice('error', this.importError(problem, file.name));
            this.fileInput.value = '';
            return;
        }
        const reader: FileReader = new FileReader();
        reader.onload = (): void => {
            if (this.isDestroyed) {
                return;
            }
            const content: string = typeof reader.result === 'string' ? reader.result : '';
            let json: Object = null;
            let error: string = '';
            if (/\.json$/i.test(file.name)) {
                try {
                    json = JSON.parse(content);
                } catch (parseError) {
                    error = this.importError('importInvalid', file.name);
                }
            }
            if (error) {
                this.showNotice('error', error);
                return;
            }
            const args: ConversationImportEventArgs = { file: file, fileName: file.name, size: file.size, text: content, json: json,
                error: '', cancel: false };
            this.trigger('import', args, (eventArgs: ConversationImportEventArgs) => {
                if (eventArgs.cancel || this.isDestroyed) {
                    return;
                }
                if (eventArgs.error) {
                    this.showNotice('error', String(eventArgs.error));
                } else {
                    this.showNotice('success', this.text('importDone', file.name));
                }
            });
        };
        reader.onerror = (): void => {
            if (!this.isDestroyed) {
                this.showNotice('error', this.importError('importInvalid', file.name));
            }
        };
        reader.readAsText(file);
        this.fileInput.value = '';
    }

    private startExport(items: ConversationItemModel[], anchor: HTMLElement): void {
        const formats: string[] = this.exportFormats || [];
        if (!items.length || !formats.length) {
            return;
        }
        if (formats.length === 1) {
            this.raiseExport(items, formats[0]);
            return;
        }
        this.openMenu(anchor, 'format', this.getLocaleString('exportAs'), formats.map((format: string): MenuEntry => ({
            action: format, text: this.getLocaleString('format.' + format.toLowerCase()) || format, radio: true
        })), (format: string): void => this.raiseExport(items, format));
    }

    private raiseExport(items: ConversationItemModel[], format: string): void {
        const args: ConversationExportEventArgs = {
            ids: items.map((item: ConversationItemModel): string => item.id), items: items, format: format, content: '',
            fileName: '', mimeType: '', cancel: false
        };
        this.trigger('export', args, (eventArgs: ConversationExportEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed || !eventArgs.content) {
                return;
            }
            this.download(eventArgs, format);
        });
    }

    private download(args: ConversationExportEventArgs, format: string): void {
        const lower: string = format.toLowerCase();
        const fileName: string = args.fileName || 'conversations.' + (lower === 'markdown' ? 'md' : lower);
        const defaultMime: string = lower === 'markdown' ? 'text/markdown' : (lower === 'json' ? 'application/json' : 'text/plain');
        const mimeType: string = args.mimeType || defaultMime;
        const blob: Blob = args.content instanceof Blob ? args.content : new Blob([String(args.content)], { type: mimeType });
        const url: string = URL.createObjectURL(blob);
        const link: HTMLAnchorElement = document.createElement('a'); // not part of the control's DOM, never attached
        link.href = url;
        link.download = fileName;
        link.click();
        URL.revokeObjectURL(url);
    }

    private exportAllItems(): ConversationItemModel[] {
        return listableItems(this.conversations as ConversationItemModel[])
            .filter((item: ConversationItemModel) => !item.archived) as ConversationItemModel[];
    }

    private openHeaderMenu(anchor: HTMLElement): void {
        const entries: MenuEntry[] = [];
        if (this.hasImport()) {
            entries.push({ action: 'import', text: this.getLocaleString('import') });
        }
        if (this.hasExport()) {
            entries.push({ action: 'exportall', text: this.getLocaleString('exportAll') });
        }
        if (!entries.length) {
            return;
        }
        this.openMenu(anchor, 'header', this.getLocaleString('more'), entries, (action: string): void => {
            if (action === 'import') {
                this.openImport();
            } else {
                this.startExport(this.exportAllItems(), anchor);
            }
        });
    }

    // ---------------------------------------------------------------------------------------------------------
    // Delete, confirmation and undo
    // ---------------------------------------------------------------------------------------------------------

    private requestDelete(item: ConversationItemModel, anchor: HTMLElement): void {
        if (item.running) {
            return;
        }
        if (!this.confirmDelete) {
            this.raiseDelete(item);
            return;
        }
        this.closeFloating();
        const dialog: HTMLElement = this.createElement('div', {
            className: 'e-conversationmanager-confirm',
            attrs: { role: 'alertdialog', 'aria-label': this.text('deleteConfirm', this.itemTitle(item)) }
        });
        const heading: HTMLElement = this.createElement('p', { className: 'e-conversationmanager-confirm-text' });
        heading.textContent = this.text('deleteConfirm', this.itemTitle(item));
        const hint: HTMLElement = this.createElement('p', { className: 'e-conversationmanager-confirm-hint' });
        hint.textContent = this.getLocaleString('deleteHint');
        const actions: HTMLElement = this.createElement('div', { className: 'e-conversationmanager-confirm-actions' });
        const cancel: HTMLElement = this.createElement('button', {
            className: 'e-conversationmanager-confirm-cancel', attrs: { type: 'button' }
        });
        cancel.textContent = this.getLocaleString('cancel');
        const confirm: HTMLElement = this.createElement('button', {
            className: 'e-conversationmanager-confirm-delete', attrs: { type: 'button' }
        });
        confirm.textContent = this.getLocaleString('delete');
        actions.appendChild(cancel);
        actions.appendChild(confirm);
        dialog.appendChild(heading);
        dialog.appendChild(hint);
        dialog.appendChild(actions);
        const buttons: Button[] = [new Button({ cssClass: 'e-flat', enableRtl: this.enableRtl }, cancel as HTMLButtonElement),
            new Button({ cssClass: 'e-danger', enableRtl: this.enableRtl }, confirm as HTMLButtonElement)];
        cancel.addEventListener('click', (): void => this.closeFloating());
        confirm.addEventListener('click', (): void => {
            this.closeFloating();
            this.raiseDelete(item);
        });
        this.floating = openFloating({
            anchor: anchor, content: dialog, label: this.text('deleteConfirm', this.itemTitle(item)), mode: this.popupMode,
            cssClass: ('e-conversationmanager-floating ' + (this.cssClass || '')).trim(), rtl: this.enableRtl,
            closeLabel: this.getLocaleString('cancel'),
            onClose: (): void => {
                this.floating = null;
                for (const button of buttons) {
                    button.destroy();
                }
            }
        });
        this.markFloating();
        confirm.focus();
    }

    private raiseDelete(item: ConversationItemModel): void {
        this.userAction();
        const args: ConversationActionEventArgs = { action: 'Delete', ids: [item.id], items: [item], cancel: false };
        this.trigger('delete', args, (eventArgs: ConversationActionEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed) {
                return;
            }
            this.commitPendingDelete();
            if (this.undoTimeout > 0) {
                this.showUndo(item);
                this.announce(this.text('deleted', this.itemTitle(item)) + '. ' + this.getLocaleString('undoAvailable'));
            } else {
                this.announce(this.text('deleted', this.itemTitle(item)));
                this.raiseCommit(item);
            }
        });
    }

    private raiseCommit(item: ConversationItemModel): void {
        const args: ConversationActionEventArgs = { action: 'Delete', ids: [item.id], items: [item], cancel: false };
        this.trigger('deleteCommit', args);
    }

    private commitPendingDelete(): void {
        const item: ConversationItemModel = this.undoItem;
        if (!item) {
            return;
        }
        this.undoItem = null;
        this.removeUndo();
        this.raiseCommit(item);
    }

    private showUndo(item: ConversationItemModel): void {
        this.removeUndo();
        this.undoItem = item;
        this.undoRemaining = this.undoTimeout;
        this.undoHover = this.undoFocus = false;
        const bar: HTMLElement = this.createElement('div', {
            className: 'e-conversationmanager-undo', attrs: { role: 'group', 'aria-label': this.text('deleted', this.itemTitle(item)) }
        });
        const text: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-undo-text' });
        this.renderRegion(text, this.undoTemplate, this.templateContext({ item: item }, {}, {
            undo: (): void => this.runUndo(), dismiss: (): void => this.commitPendingDelete() }), 'undoTemplate', (): void => {
            text.textContent = this.text('deleted', this.itemTitle(item));
        });
        const ring: HTMLElement = this.createElement('span', {
            className: 'e-conversationmanager-undo-timer', attrs: { 'aria-hidden': 'true' }
        });
        setTokens(ring, { '--e-conversationmanager-undo-duration': this.undoTimeout + 'ms' });
        if (this.prefersReducedMotion()) {
            ring.textContent = String(Math.ceil(this.undoTimeout / 1000));
            ring.removeAttribute('aria-hidden');
            ring.setAttribute('role', 'timer');
            ring.setAttribute('data-text', 'true');
        }
        const action: HTMLElement = this.createElement('button', {
            className: 'e-conversationmanager-undo-action', attrs: { type: 'button' }
        });
        action.textContent = this.getLocaleString('undo');
        bar.appendChild(text);
        bar.appendChild(ring);
        bar.appendChild(action);
        this.undoButton = new Button({ cssClass: 'e-flat', enableRtl: this.enableRtl }, action as HTMLButtonElement);
        const sync: () => void = (): void => this.updateUndoTimer();
        bar.addEventListener('mouseenter', (): void => { this.undoHover = true; sync(); });
        bar.addEventListener('mouseleave', (): void => { this.undoHover = false; sync(); });
        bar.addEventListener('focusin', (): void => { this.undoFocus = true; sync(); });
        bar.addEventListener('focusout', (): void => { this.undoFocus = false; sync(); });
        action.addEventListener('click', (): void => this.runUndo());
        this.undoEl = bar;
        this.element.insertBefore(bar, this.fileInput);
        this.updateUndoTimer();
    }

    private updateUndoTimer(): void {
        if (!this.undoEl) {
            return;
        }
        const paused: boolean = this.undoHover || this.undoFocus;
        if (this.undoTimer !== null) {
            window.clearTimeout(this.undoTimer);
            this.undoTimer = null;
            this.undoRemaining = Math.max(0, this.undoRemaining - (Date.now() - this.undoStarted));
        }
        this.undoEl.setAttribute('data-paused', String(paused));
        const timerEl: HTMLElement = this.undoEl.querySelector('.e-conversationmanager-undo-timer');
        if (timerEl && timerEl.getAttribute('data-text') === 'true') {
            timerEl.textContent = String(Math.ceil(this.undoRemaining / 1000));
        }
        if (paused) {
            return;
        }
        this.undoStarted = Date.now();
        this.undoTimer = window.setTimeout((): void => {
            this.undoTimer = null;
            this.commitPendingDelete();
        }, this.undoRemaining);
    }

    private runUndo(): void {
        this.userAction();
        const item: ConversationItemModel = this.undoItem;
        if (!item) {
            return;
        }
        const args: ConversationRestoreEventArgs = { action: 'Restore', ids: [item.id], items: [item], cancel: false, source: 'Undo' };
        this.trigger('restore', args, (eventArgs: ConversationRestoreEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed || this.undoItem !== item) {
                return;
            }
            this.undoItem = null;
            this.removeUndo();
            this.announce(this.text('restoredItem', this.itemTitle(item)));
        });
    }

    private removeUndo(): void {
        if (this.undoTimer !== null) {
            window.clearTimeout(this.undoTimer);
            this.undoTimer = null;
        }
        this.destroyUndo();
        if (this.undoEl && this.undoEl.parentNode) {
            this.undoEl.parentNode.removeChild(this.undoEl);
        }
        this.undoEl = null;
    }

    private destroyUndo(): void {
        if (this.undoTimer !== null) {
            window.clearTimeout(this.undoTimer);
            this.undoTimer = null;
        }
        if (this.undoButton) {
            this.undoButton.destroy();
            this.undoButton = null;
        }
        if (this.undoEl && this.undoEl.parentNode) {
            this.undoEl.parentNode.removeChild(this.undoEl);
        }
        this.undoEl = null;
    }

    // ---------------------------------------------------------------------------------------------------------
    // Row menu
    // ---------------------------------------------------------------------------------------------------------

    private markFloating(): void {
        if (this.floating) {
            if (this.element.getAttribute('data-touch') === 'true') {
                this.floating.element.setAttribute('data-touch', 'true');
            }
            this.floating.element.classList.add('e-conversationmanager-floating');
        }
    }

    private closeFloating(): void {
        if (this.floating) {
            this.floating.close('Api');
        }
    }

    private openRowMenu(anchor: HTMLElement): void {
        const row: HTMLElement = anchor.closest('.e-conversationmanager-item') as HTMLElement;
        const item: ConversationItemModel = row ? this.getItem(row.getAttribute('data-id')) : null;
        if (!item) {
            return;
        }
        const actions: ConversationManagerAction[] = availableActions(item, this.actions, this.exportFormats);
        const entries: MenuEntry[] = actions.map((action: ConversationManagerAction): MenuEntry => ({
            action: action.toLowerCase(), text: this.getLocaleString(action.toLowerCase()), danger: action === 'Delete'
        }));
        const formats: string[] = this.exportFormats || [];
        if (formats.length > 1 && this.popupMode !== 'Sheet') {
            for (const entry of entries) {
                if (entry.action === 'export') {
                    entry.children = formats.map((format: string): MenuEntry => ({
                        action: format, text: this.getLocaleString('format.' + format.toLowerCase()) || format
                    }));
                }
            }
        }
        this.openMenu(anchor, 'row', this.text('options', this.itemTitle(item)), entries,
                      (action: string, parent?: string): void => {
                          if (parent === 'export') {
                              this.raiseExport([item], action);
                          } else {
                              this.runMenuAction(action, item, anchor);
                          }
                      });
    }

    private buildMenu(kind: string, label: string, entries: MenuEntry[]): HTMLElement {
        const menu: HTMLElement = this.createElement('div', {
            className: 'e-conversationmanager-menu', attrs: { role: 'menu', 'data-menu': kind, 'aria-label': label }
        });
        for (const entry of entries) {
            const button: HTMLElement = this.createElement('button', {
                className: 'e-conversationmanager-menu-item',
                attrs: { type: 'button', role: entry.radio ? 'menuitemradio' : 'menuitem', 'data-action': entry.action, tabindex: '-1' }
            });
            if (entry.radio) {
                button.setAttribute('aria-checked', 'false');
            }
            if (entry.children) {
                button.setAttribute('aria-haspopup', 'menu');
                button.setAttribute('aria-expanded', 'false');
                button.setAttribute('data-submenu', 'true');
                const text: HTMLElement = this.createElement('span', { className: 'e-conversationmanager-menu-text' });
                text.textContent = entry.text;
                const arrow: HTMLElement = this.createElement('span', {
                    className: 'e-conversationmanager-menu-arrow', attrs: { 'aria-hidden': 'true' }
                });
                arrow.appendChild(this.icon('', 'chevron'));
                button.appendChild(text);
                button.appendChild(arrow);
            } else {
                button.textContent = entry.text;
            }
            if (entry.danger) {
                button.setAttribute('data-danger', 'true');
            }
            menu.appendChild(button);
        }
        (menu.firstChild as HTMLElement).setAttribute('tabindex', '0');
        return menu;
    }

    private closeChildMenu(): void {
        if (this.childFloating) {
            this.childFloating.close('Api');
        }
    }

    private openChildMenu(button: HTMLElement, entry: MenuEntry, onPick: (action: string, parent?: string) => void,
                          focus: boolean): void {
        if (this.childFloating && button.getAttribute('aria-expanded') === 'true') {
            if (focus) {
                (this.childFloating.element.querySelector('.e-conversationmanager-menu-item') as HTMLElement).focus();
            }
            return;
        }
        this.closeChildMenu();
        const label: string = this.getLocaleString('exportAs');
        const child: HTMLElement = this.buildMenu('child', label, entry.children);
        child.addEventListener('click', (event: MouseEvent): void => {
            const choice: HTMLElement = (event.target as HTMLElement).closest('.e-conversationmanager-menu-item') as HTMLElement;
            if (choice) {
                const chosen: string = choice.getAttribute('data-action');
                this.closeFloating();
                onPick(chosen, entry.action);
            }
        });
        child.addEventListener('keydown', (event: KeyboardEvent): void => {
            if (event.key === (this.enableRtl ? 'ArrowRight' : 'ArrowLeft')) {
                event.preventDefault();
                event.stopPropagation();
                this.closeChildMenu();
                return;
            }
            this.onMenuKeyDown(event, child);
        });
        button.setAttribute('aria-expanded', 'true');
        const handle: FloatingHandle = openFloating({
            anchor: button,
            content: child,
            label: label,
            mode: 'Popover',
            placement: 'Side',
            cssClass: ('e-conversationmanager-floating e-conversationmanager-submenu ' + (this.cssClass || '')).trim(),
            rtl: this.enableRtl,
            onClose: (): void => {
                button.setAttribute('aria-expanded', 'false');
                if (this.childFloating === handle) {
                    this.childFloating = null;
                }
            }
        });
        this.childFloating = handle;
        if (this.element.getAttribute('data-touch') === 'true') {
            handle.element.setAttribute('data-touch', 'true');
        }
        if (focus) {
            (child.firstChild as HTMLElement).focus();
        } else {
            button.focus();
        }
    }

    private openMenu(anchor: HTMLElement, kind: string, label: string, entries: MenuEntry[],
                     onPick: (action: string, parent?: string) => void): void {
        this.closeFloating();
        if (!entries.length) {
            return;
        }
        const menu: HTMLElement = this.buildMenu(kind, label, entries);
        const entryOf: (button: HTMLElement) => MenuEntry = (button: HTMLElement): MenuEntry => {
            const action: string = button.getAttribute('data-action');
            return entries.filter((entry: MenuEntry): boolean => entry.action === action)[0];
        };
        menu.addEventListener('click', (event: MouseEvent): void => {
            const choice: HTMLElement = (event.target as HTMLElement).closest('.e-conversationmanager-menu-item') as HTMLElement;
            if (choice) {
                if (choice.getAttribute('data-submenu') === 'true') {
                    this.openChildMenu(choice, entryOf(choice), onPick, true);
                    return;
                }
                const chosen: string = choice.getAttribute('data-action');
                this.closeFloating();
                onPick(chosen);
            }
        });
        menu.addEventListener('mouseover', (event: MouseEvent): void => {
            const hovered: HTMLElement = (event.target as HTMLElement).closest('.e-conversationmanager-menu-item') as HTMLElement;
            if (!hovered) {
                return;
            }
            if (hovered.getAttribute('data-submenu') === 'true') {
                this.openChildMenu(hovered, entryOf(hovered), onPick, false);
            } else {
                this.closeChildMenu();
            }
        });
        menu.addEventListener('keydown', (event: KeyboardEvent): void => {
            const active: HTMLElement = document.activeElement as HTMLElement;
            if (event.key === (this.enableRtl ? 'ArrowLeft' : 'ArrowRight') && active && active.getAttribute('data-submenu') === 'true') {
                event.preventDefault();
                this.openChildMenu(active, entryOf(active), onPick, true);
                return;
            }
            this.onMenuKeyDown(event, menu);
        });
        anchor.setAttribute('aria-expanded', 'true');
        this.floatingAnchor = anchor;
        this.floating = openFloating({
            anchor: anchor,
            content: menu,
            label: label,
            mode: this.popupMode,
            cssClass: ('e-conversationmanager-floating ' + (this.cssClass || '')).trim(),
            rtl: this.enableRtl,
            onClose: (): void => {
                this.closeChildMenu();
                this.floating = null;
                if (this.floatingAnchor) {
                    this.floatingAnchor.removeAttribute('aria-expanded');
                    this.floatingAnchor = null;
                }
            }
        });
        this.markFloating();
        if (this.floating.mode === 'Sheet') {
            // A bottom sheet has no room beside the entry: Export keeps opening the separate format menu.
            for (const button of Array.prototype.slice.call(menu.querySelectorAll('[data-submenu]')) as HTMLElement[]) {
                button.removeAttribute('data-submenu');
                button.removeAttribute('aria-haspopup');
                button.removeAttribute('aria-expanded');
                const arrow: HTMLElement = button.querySelector('.e-conversationmanager-menu-arrow') as HTMLElement;
                if (arrow) {
                    arrow.remove();
                }
            }
        }
        (menu.firstChild as HTMLElement).focus();
    }

    private onMenuKeyDown(event: KeyboardEvent, menu: HTMLElement): void {
        const items: HTMLElement[] = Array.prototype.slice.call(menu.querySelectorAll('.e-conversationmanager-menu-item'));
        const index: number = items.indexOf(document.activeElement as HTMLElement);
        let next: number = -1;
        if (event.key === 'ArrowDown') {
            next = (index + 1) % items.length;
        } else if (event.key === 'ArrowUp') {
            next = (index - 1 + items.length) % items.length;
        } else if (event.key === 'Home') {
            next = 0;
        } else if (event.key === 'End') {
            next = items.length - 1;
        }
        if (next !== -1) {
            event.preventDefault();
            for (const entry of items) {
                entry.setAttribute('tabindex', '-1');
            }
            items[next as number].setAttribute('tabindex', '0');
            items[next as number].focus();
        }
    }

    private runMenuAction(action: string, item: ConversationItemModel, anchor: HTMLElement): void {
        switch (action) {
        case 'pin':
            this.raiseAction('Pin', item, { pinned: true });
            break;
        case 'unpin':
            this.raiseAction('Unpin', item, { pinned: false });
            break;
        case 'rename':
            this.startRename(item.id);
            break;
        case 'branch':
            this.raiseAction('Branch', item, {});
            break;
        case 'archive':
            this.raiseAction('Archive', item, {});
            break;
        case 'restore':
            this.raiseAction('Restore', item, {});
            break;
        case 'export':
            this.startExport([item], anchor);
            break;
        case 'delete':
            this.requestDelete(item, anchor);
            break;
        }
    }

    // ---------------------------------------------------------------------------------------------------------
    // Rename
    // ---------------------------------------------------------------------------------------------------------

    private buildRenameField(item: ConversationItemModel): HTMLElement {
        const input: HTMLInputElement = this.createElement('input', {
            className: 'e-conversationmanager-rename-input'
        }) as HTMLInputElement;
        const holder: HTMLElement = this.createElement('div', { className: 'e-conversationmanager-rename' });
        holder.appendChild(input);
        this.destroyRenameBox();
        this.renameBox = new TextBox({
            value: item.title || '', cssClass: 'e-small', enableRtl: this.enableRtl, locale: this.locale, floatLabelType: 'Never',
            htmlAttributes: { maxlength: String(this.titleMaxLength), 'aria-label': this.getLocaleString('renameLabel') }
        });
        this.renameBox.appendTo(input);
        this.renameInput = input;
        return holder;
    }

    private destroyRenameBox(): void {
        if (this.renameBox) {
            this.renameBox.destroy();
            this.renameBox = null;
        }
    }

    private commitRename(): void {
        this.userAction();
        const id: string = this.renamingId;
        const item: ConversationItemModel = this.getItem(id);
        if (!id || !this.renameInput || this.renameDone) {
            return;
        }
        this.renameDone = true;
        const value: string = this.renameInput.value.trim();
        this.endRename(id);
        if (item && value && value !== item.title) {
            const args: ConversationRenameEventArgs = { id: id, item: item, oldTitle: item.title, title: value, cancel: false };
            this.trigger('rename', args, (): void => { /* the application applies the new title */ });
        }
    }

    private cancelRename(): void {
        const id: string = this.renamingId;
        if (!id || this.renameDone) {
            return;
        }
        this.renameDone = true;
        this.endRename(id);
    }

    private endRename(id: string): void {
        this.renamingId = '';
        this.destroyRenameBox();
        this.renameInput = null;
        this.rebuildRow(id);
        const entry: RowEntry = this.rows[id as string];
        const link: HTMLElement = entry ? entry.element.querySelector('.e-conversationmanager-link') : null;
        if (link) {
            link.focus();
        }
    }
}
