import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Collection, ChildProperty } from '@syncfusion/ej2-base';import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';import { Button } from '@syncfusion/ej2-buttons';import { TextBox } from '@syncfusion/ej2-inputs';import { Message, Skeleton } from '@syncfusion/ej2-notifications';import { Sidebar } from '@syncfusion/ej2-navigations';import { Tooltip } from '@syncfusion/ej2-popups';import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';import { FloatingMode, FloatingHandle, openFloating } from '../common/floating';import { renderIcon, PrimitiveIconName } from '../common/icons';import { formatBytes } from '../common/format';import { setTokens } from '../common/dom';import { ConversationGroupBy, ConversationManagerAction, ConversationGroupData, BuiltGroups, ConversationMatch } from './core';import { buildGroups, mergeResults, listableItems, findRange, timeLabel, availableActions, buildTree, validateImportFile } from './core';import { ConversationGroupInfo, groupOf } from './core';import { ConversationTreeRow, ConversationSidebarType, ConversationSidebarMode, sidebarMode, parseDuration } from './core';
import {ConversationSearchResult,ConversationGroup,ConversationSectionState,BranchDisplay,ConversationSidebarPosition,ConversationSelectEventArgs,ConversationCreateEventArgs,ConversationRenameEventArgs,ConversationActionEventArgs,ConversationRestoreEventArgs,ConversationSearchEventArgs,ConversationSection,ConversationSectionToggleEventArgs,ConversationImportEventArgs,ConversationExportEventArgs,ConversationOpenChangeEventArgs,ConversationNavItemClickEventArgs,ConversationFooterItemClickEventArgs} from "./conversation-manager";
import {PrimitiveBaseModel} from "../common/base-model";

/**
 * Interface for a class ConversationItem
 */
export interface ConversationItemModel {

    /**
     * The unique id.
     *
     * @default ''
     */
    id?: string;

    /**
     * The title. An empty title shows the localized "Untitled".
     *
     * @default ''
     */
    title?: string;

    /**
     * The last update, as a timestamp or a date. It drives the grouping and the time label.
     *
     * @default null
     */
    updatedAt?: number | Date;

    /**
     * The creation time.
     *
     * @default null
     */
    createdAt?: number | Date;

    /**
     * The one-line plain-text preview, usually the last message.
     *
     * @default ''
     */
    preview?: string;

    /**
     * Pins the conversation to the top.
     *
     * @default false
     */
    pinned?: boolean;

    /**
     * Moves the conversation to the Archived disclosure.
     *
     * @default false
     */
    archived?: boolean;

    /**
     * A temporary conversation is never listed, counted or searched.
     *
     * @default false
     */
    temporary?: boolean;

    /**
     * Shows the "Generating" marker and removes Archive and Delete.
     *
     * @default false
     */
    running?: boolean;

    /**
     * The id of the conversation this one branches from.
     *
     * @default ''
     */
    parentId?: string;

    /**
     * The branch label, for example `from "Plan the launch" · message 4`.
     *
     * @default ''
     */
    branchLabel?: string;

    /**
     * The number of messages.
     *
     * @default null
     */
    messageCount?: number;

    /**
     * CSS classes of the item icon.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * Opaque application context (draft, model, agent). The control never reads, clones or renders it and passes
     * it by reference in every event and template.
     *
     * @default null
     */
    data?: Object;

}

/**
 * Interface for a class ConversationNavItem
 */
export interface ConversationNavItemModel {

    /**
     * The id.
     *
     * @default ''
     */
    id?: string;

    /**
     * The text.
     *
     * @default ''
     */
    text?: string;

    /**
     * CSS classes of the icon.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * Disables the row.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * A short badge text.
     *
     * @default ''
     */
    badge?: string;

}

/**
 * Interface for a class ConversationFooterMenuItem
 */
export interface ConversationFooterMenuItemModel {

    /**
     * The id.
     *
     * @default ''
     */
    id?: string;

    /**
     * The text.
     *
     * @default ''
     */
    text?: string;

    /**
     * CSS classes of the icon.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * Disables the item.
     *
     * @default false
     */
    disabled?: boolean;

}

/**
 * Interface for a class ConversationFooterItem
 */
export interface ConversationFooterItemModel {

    /**
     * The id.
     *
     * @default ''
     */
    id?: string;

    /**
     * The text.
     *
     * @default ''
     */
    text?: string;

    /**
     * The second line.
     *
     * @default ''
     */
    description?: string;

    /**
     * CSS classes of the icon.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * Text of the avatar, for example initials.
     *
     * @default ''
     */
    avatarText?: string;

    /**
     * Disables the row.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * The items of the row's menu.
     *
     * @default []
     */
    menuItems?: ConversationFooterMenuItemModel[];

}

/**
 * Interface for a class ConversationManagerPrimitive
 */
export interface ConversationManagerPrimitiveModel extends PrimitiveBaseModel{

    /**
     * The conversations. The application owns them; the control never changes an item.
     *
     * @default []
     */
    conversations?: ConversationItemModel[];

    /**
     * The id of the open conversation. The control sets it after an uncancelled `select`; it is not persisted.
     *
     * @default ''
     */
    activeId?: string;

    /**
     * Message-text matches the application found for the current query.
     *
     * @default null
     */
    searchResults?: ConversationSearchResult[];

    /**
     * The search text. Persisted.
     *
     * @default ''
     */
    searchText?: string;

    /**
     * The ids of the expanded branch parents in `Nested` display. Persisted.
     *
     * @default []
     */
    expandedBranches?: string[];

    /**
     * How the active conversations are grouped: `Date` (Pinned and date groups, default), `Recents` or `None`.
     *
     * @isenumeration true
     * @default 'Date'
     * @asptype ConversationGroupBy
     */
    groupBy?: ConversationGroupBy;

    /**
     * The expanded state of the Archived disclosure and of the Pinned and Recents sections. Persisted.
     *
     * @default { pinned: true, recents: true, archived: false }
     */
    sectionState?: ConversationSectionState;

    /**
     * How branches are shown.
     *
     * @isenumeration true
     * @default 'Flat'
     * @asptype BranchDisplay
     */
    branchDisplay?: BranchDisplay;

    /**
     * Asks for confirmation before a delete.
     *
     * @default true
     */
    confirmDelete?: boolean;

    /**
     * How long, in milliseconds, the Undo bar stays after a delete. `0` shows no Undo bar.
     *
     * @default 5000
     */
    undoTimeout?: number;

    /**
     * The actions the row menu may offer.
     *
     * @default ['Pin', 'Rename', 'Branch', 'Export', 'Archive', 'Restore', 'Delete']
     */
    actions?: ConversationManagerAction[];

    /**
     * The file extensions or MIME types accepted for importing. An empty array hides Import.
     *
     * @default ['.json']
     */
    importFormats?: string[];

    /**
     * The largest file size accepted for importing, in bytes.
     *
     * @default 5242880
     */
    maxImportSize?: number;

    /**
     * The export formats. An empty array hides Export and Export all.
     *
     * @default ['Markdown', 'Json']
     */
    exportFormats?: string[];

    /**
     * The `maxlength` of the rename input.
     *
     * @default 120
     */
    titleMaxLength?: number;

    /**
     * Shows loading skeleton rows.
     *
     * @default false
     */
    loading?: boolean;

    /**
     * The debounce, in milliseconds, of the `search` event.
     *
     * @default 200
     */
    searchDelay?: number;

    /**
     * How menus and the delete confirmation open: `Auto` (a sheet at 480px or below), `Popover` or `Sheet`.
     *
     * @isenumeration true
     * @default 'Auto'
     * @asptype FloatingMode
     */
    popupMode?: FloatingMode;

    /**
     * Whether the panel is open.
     *
     * @default true
     */
    isOpen?: boolean;

    /**
     * The panel type: `Auto` is Push above 768px of target width and Over below.
     *
     * @default 'Auto'
     */
    sidebarType?: ConversationSidebarType;

    /**
     * The panel width.
     *
     * @default '280px'
     */
    sidebarWidth?: string;

    /**
     * The edge the panel docks to.
     *
     * @default 'Left'
     */
    position?: ConversationSidebarPosition;

    /**
     * The element or selector the panel is relative to. `null` is the host's parent.
     *
     * @default null
     */
    target?: string | HTMLElement;

    /**
     * Shows the built-in Search navigation item.
     *
     * @default true
     */
    showSearch?: boolean;

    /**
     * Shows the built-in New chat navigation item.
     *
     * @default true
     */
    showNewButton?: boolean;

    /**
     * Shows the preview line of a row.
     *
     * @default false
     */
    showPreview?: boolean;

    /**
     * Shows the time label of a row.
     *
     * @default false
     */
    showTime?: boolean;

    /**
     * Shows the Archived disclosure.
     *
     * @default true
     */
    showArchived?: boolean;

    /**
     * The title in the panel header.
     *
     * @default ''
     */
    headerTitle?: string;

    /**
     * The navigation rows after New chat and Search.
     *
     * @default []
     */
    navItems?: ConversationNavItemModel[];

    /**
     * The footer rows.
     *
     * @default []
     */
    footerItems?: ConversationFooterItemModel[];

    /**
     * The id of the selected navigation row.
     *
     * @default ''
     */
    selectedNavItem?: string;

    /**
     * Enables the docked rail.
     *
     * @default true
     */
    enableDock?: boolean;

    /**
     * The width of the docked rail.
     *
     * @default '48px'
     */
    dockSize?: string;

    /**
     * CSS classes of the panel toggle icon.
     *
     * @default ''
     */
    panelIconCss?: string;

    /**
     * CSS classes of the New chat icon.
     *
     * @default ''
     */
    newIconCss?: string;

    /**
     * CSS classes of the Search icon.
     *
     * @default ''
     */
    searchIconCss?: string;

    /**
     * CSS classes of the more button icon.
     *
     * @default ''
     */
    moreIconCss?: string;

    /**
     * CSS classes of the pin icon.
     *
     * @default ''
     */
    pinIconCss?: string;

    /**
     * CSS classes of the branch icon.
     *
     * @default ''
     */
    branchIconCss?: string;

    /**
     * CSS classes of the archive icon.
     *
     * @default ''
     */
    archiveIconCss?: string;

    /**
     * CSS classes of the delete icon.
     *
     * @default ''
     */
    deleteIconCss?: string;

    /**
     * CSS classes of the Import icon.
     *
     * @default ''
     */
    importIconCss?: string;

    /**
     * CSS classes of the export icon.
     *
     * @default ''
     */
    exportIconCss?: string;

    /**
     * Template of the header title. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    headerTemplate?: string | Function;

    /**
     * Template of each row's content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    itemTemplate?: string | Function;

    /**
     * Template of each group label. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    groupHeaderTemplate?: string | Function;

    /**
     * Template shown when there are no conversations. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    emptyTemplate?: string | Function;

    /**
     * Template shown when a search has no match. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    noResultsTemplate?: string | Function;

    /**
     * Template of the Undo bar. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    undoTemplate?: string | Function;

    /**
     * Template of the footer content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    footerTemplate?: string | Function;

    /**
     * Triggers when the ConversationManager is created.
     *
     * @event created
     */
    created?: EmitType<Object>;

    /**
     * Triggers before another conversation becomes active. Set `cancel` to keep the current one.
     *
     * @event select
     */
    select?: EmitType<ConversationSelectEventArgs>;

    /**
     * Triggers when New chat is activated. The control adds no conversation.
     *
     * @event create
     */
    create?: EmitType<ConversationCreateEventArgs>;

    /**
     * Triggers when a rename commits. The control does not change the title.
     *
     * @event rename
     */
    rename?: EmitType<ConversationRenameEventArgs>;

    /**
     * Triggers when Pin or Unpin is chosen. `pinned` is the new value.
     *
     * @event pin
     */
    pin?: EmitType<ConversationActionEventArgs>;

    /**
     * Triggers when Archive is chosen.
     *
     * @event archive
     */
    archive?: EmitType<ConversationActionEventArgs>;

    /**
     * Triggers when Restore is chosen on an archived row, or Undo is chosen after a delete.
     *
     * @event restore
     */
    restore?: EmitType<ConversationRestoreEventArgs>;

    /**
     * Triggers when a delete is confirmed.
     *
     * @event delete
     */
    delete?: EmitType<ConversationActionEventArgs>;

    /**
     * Triggers when a delete can no longer be undone. It cannot be cancelled.
     *
     * @event deleteCommit
     */
    deleteCommit?: EmitType<ConversationActionEventArgs>;

    /**
     * Triggers when Branch is chosen. The application creates the new conversation.
     *
     * @event branch
     */
    branch?: EmitType<ConversationActionEventArgs>;

    /**
     * Triggers `searchDelay` milliseconds after the search text changed. Add message-text matches to `results`.
     *
     * @event search
     */
    search?: EmitType<ConversationSearchEventArgs>;

    /**
     * Triggers when the Archived disclosure or an Optional section expands or collapses.
     *
     * @event sectionToggle
     */
    sectionToggle?: EmitType<ConversationSectionToggleEventArgs>;

    /**
     * Triggers when a chosen file passes the checks and has been read. Set `error` to reject it.
     *
     * @event import
     */
    import?: EmitType<ConversationImportEventArgs>;

    /**
     * Triggers when Export or Export all is chosen. Set `content` so the control downloads it.
     *
     * @event export
     */
    export?: EmitType<ConversationExportEventArgs>;

    /**
     * Triggers before the panel opens, closes, docks or undocks. Set `cancel` to keep it as it is.
     *
     * @event openChange
     */
    openChange?: EmitType<ConversationOpenChangeEventArgs>;

    /**
     * Triggers when an enabled navigation item is activated.
     *
     * @event navItemClick
     */
    navItemClick?: EmitType<ConversationNavItemClickEventArgs>;

    /**
     * Triggers when a footer row or one of its menu items is activated.
     *
     * @event footerItemClick
     */
    footerItemClick?: EmitType<ConversationFooterItemClickEventArgs>;

}