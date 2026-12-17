import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Collection, ChildProperty } from '@syncfusion/ej2-base';import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';import { Button } from '@syncfusion/ej2-buttons';import { TextArea, TextBox } from '@syncfusion/ej2-inputs';import { Tooltip, TooltipEventArgs } from '@syncfusion/ej2-popups';import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';import { setTokens } from '../common/dom';import { FloatingMode, FloatingHandle, FloatingCloseReason, openFloating } from '../common/floating';import { renderIcon } from '../common/icons';import { isSafeUrl, normalizeUrl } from '../common/url';import { AgentAvailability, UnavailableAgentsMode, AgentCapabilityLike, AgentOptionLike, AgentGroup, agentCapabilityName } from './core';import { agentDisplayAvailability, agentInitials, agentUnavailableReason, canDelegate, isAgentUnavailable, visibleAgents } from './core';import { agentGroups } from './core';
import {AgentSelectorMode,AgentSelectorDisplay,AgentChangeEventArgs,AgentDelegateEventArgs,AgentUnavailableEventArgs,AgentBeforeOpenEventArgs} from "./agent-selector";
import {PrimitiveBaseModel} from "../common/base-model";

/**
 * Interface for a class AgentTool
 */
export interface AgentToolModel {

    /**
     * The tool name (for example `web_search`).
     *
     * @default ''
     */
    name?: string;

    /**
     * What the tool does.
     *
     * @default ''
     */
    description?: string;

}

/**
 * Interface for a class AgentOption
 */
export interface AgentOptionModel {

    /**
     * The agent id: the value the application routes on.
     *
     * @default ''
     */
    id?: string;

    /**
     * The display name.
     *
     * @default ''
     */
    name?: string;

    /**
     * The one-line role (for example `Finds and summarizes sources`).
     *
     * @default ''
     */
    role?: string;

    /**
     * The description, shown in the details panel.
     *
     * @default ''
     */
    description?: string;

    /**
     * The instructions, shown clamped in the details panel.
     *
     * @default ''
     */
    instructions?: string;

    /**
     * The model display text (for example `Claude Sonnet`).
     *
     * @default ''
     */
    model?: string;

    /**
     * CSS classes of the avatar icon.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * URL of the avatar image. Only safe http(s) URLs are used.
     *
     * @default ''
     */
    iconUrl?: string;

    /**
     * The category, used as the group header with `groupByCategory`.
     *
     * @default ''
     */
    category?: string;

    /**
     * The capabilities: names or `{ name, iconCss }` objects.
     *
     * @default []
     */
    capabilities?: AgentCapabilityLike[];

    /**
     * The tools of the agent.
     *
     * @default []
     */
    tools?: AgentToolModel[];

    /**
     * The availability. An `Offline` agent cannot be selected; a `Busy` agent can.
     *
     * @isenumeration true
     * @default 'Available'
     * @asptype AgentAvailability
     */
    availability?: AgentAvailability;

    /**
     * Text next to the availability (for example `3 tasks queued`).
     *
     * @default ''
     */
    availabilityText?: string;

    /**
     * The reason the agent is locked by policy. A non-empty value makes the agent unavailable.
     *
     * @default ''
     */
    lockedReason?: string;

    /**
     * Never shows the agent.
     *
     * @default false
     */
    hidden?: boolean;

    /**
     * Extra search keywords.
     *
     * @default []
     */
    keywords?: string[];

}

/**
 * Interface for a class AgentSelectorPrimitive
 */
export interface AgentSelectorPrimitiveModel extends PrimitiveBaseModel{

    /**
     * The agents the user can choose from.
     *
     * @default []
     */
    agents?: AgentOptionModel[];

    /**
     * The id of the selected agent.
     *
     * @default ''
     */
    value?: string;

    /**
     * The mode: `Select` or `Delegate`.
     *
     * @isenumeration true
     * @default 'Select'
     * @asptype AgentSelectorMode
     */
    mode?: AgentSelectorMode;

    /**
     * The display: a `Dropdown` with a trigger, or an inline `List`.
     *
     * @isenumeration true
     * @default 'Dropdown'
     * @asptype AgentSelectorDisplay
     */
    display?: AgentSelectorDisplay;

    /**
     * How unavailable agents are shown: dimmed with their reason (`Disable`) or not at all (`Hide`).
     *
     * @isenumeration true
     * @default 'Disable'
     * @asptype UnavailableAgentsMode
     */
    unavailableAgents?: UnavailableAgentsMode;

    /**
     * Shows a search box at the top of the list.
     *
     * @default false
     */
    searchable?: boolean;

    /**
     * Groups the agents by category.
     *
     * @default false
     */
    groupByCategory?: boolean;

    /**
     * Shows each agent's role line.
     *
     * @default true
     */
    showRole?: boolean;

    /**
     * Shows each agent's availability.
     *
     * @default true
     */
    showAvailability?: boolean;

    /**
     * Shows each agent's model badge.
     *
     * @default true
     */
    showModel?: boolean;

    /**
     * Shows each agent's capability tags.
     *
     * @default true
     */
    showCapabilities?: boolean;

    /**
     * Shows the details panel of the active agent.
     *
     * @default false
     */
    showDetails?: boolean;

    /**
     * The number of capability tags shown per agent before a `+n` tag. `0` shows all.
     *
     * @default 3
     */
    maxCapabilities?: number;

    /**
     * The task text in `Delegate` mode. It is never persisted.
     *
     * @default ''
     */
    task?: string;

    /**
     * Keeps the Delegate button disabled until the task text is not blank.
     *
     * @default true
     */
    requireTask?: boolean;

    /**
     * The trigger text when no agent is selected. When empty, the localized "Select an agent" is shown.
     *
     * @default ''
     */
    placeholder?: string;

    /**
     * The task field placeholder. When empty, the localized "Describe the task…" is shown.
     *
     * @default ''
     */
    taskPlaceholder?: string;

    /**
     * Disables the trigger.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * How the list opens: `Auto` (a popover, or a bottom sheet on phones), `Popover` or `Sheet`.
     *
     * @isenumeration true
     * @default 'Auto'
     * @asptype FloatingMode
     */
    popupMode?: FloatingMode;

    /**
     * The element or selector the list is appended to. When null, the list is appended to the document body.
     *
     * @default null
     */
    popupContainer?: string | HTMLElement;

    /**
     * The width of the list (for example `400px`). When empty, the `--e-agentselector-popup-width` token is used.
     *
     * @default ''
     */
    popupWidth?: string;

    /**
     * CSS classes of capability icons by capability name. A name that is not listed uses its own icon, or a dot.
     *
     * @default null
     */
    capabilityIconCss?: { [capability: string]: string };

    /**
     * CSS classes of the selection check icon. Empty shows the built-in check.
     *
     * @default ''
     */
    checkIconCss?: string;

    /**
     * CSS classes of the lock icon. Empty shows the built-in lock.
     *
     * @default ''
     */
    lockIconCss?: string;

    /**
     * CSS classes of the Delegate button icon. Empty shows the built-in icon.
     *
     * @default ''
     */
    delegateIconCss?: string;

    /**
     * Template of the trigger content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    triggerTemplate?: string | Function;

    /**
     * Template of each agent item's content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    itemTemplate?: string | Function;

    /**
     * Template of the details panel content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    detailsTemplate?: string | Function;

    /**
     * Template shown when no agent matches. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    emptyTemplate?: string | Function;

    /**
     * Triggers when the AgentSelector is created.
     *
     * @event created
     */
    created?: EmitType<Object>;

    /**
     * Triggers before the selected agent changes. Set `cancel` to keep the selection.
     *
     * @event change
     */
    change?: EmitType<AgentChangeEventArgs>;

    /**
     * Triggers before a task is delegated. Set `cancel` to keep the task text.
     *
     * @event delegate
     */
    delegate?: EmitType<AgentDelegateEventArgs>;

    /**
     * Triggers when the user selects an unavailable agent.
     *
     * @event unavailableSelect
     */
    unavailableSelect?: EmitType<AgentUnavailableEventArgs>;

    /**
     * Triggers before the list opens. Set `cancel` to keep it closed.
     *
     * @event beforeOpen
     */
    beforeOpen?: EmitType<AgentBeforeOpenEventArgs>;

    /**
     * Triggers after the list opens.
     *
     * @event opened
     */
    opened?: EmitType<Object>;

    /**
     * Triggers after the list closes.
     *
     * @event closed
     */
    closed?: EmitType<Object>;

}