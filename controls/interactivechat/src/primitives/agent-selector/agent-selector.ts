// eslint-disable-next-line @typescript-eslint/triple-slash-reference
///<reference path='../common/base-model.d.ts'/>
import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Collection, ChildProperty } from '@syncfusion/ej2-base';
import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { TextArea, TextBox } from '@syncfusion/ej2-inputs';
import { Tooltip, TooltipEventArgs } from '@syncfusion/ej2-popups';
import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';
import { setTokens } from '../common/dom';
import { FloatingMode, FloatingHandle, FloatingCloseReason, openFloating } from '../common/floating';
import { renderIcon } from '../common/icons';
import { isSafeUrl, normalizeUrl } from '../common/url';
import { AgentAvailability, UnavailableAgentsMode, AgentCapabilityLike, AgentOptionLike, AgentGroup, agentCapabilityName } from './core';
import { agentDisplayAvailability, agentInitials, agentUnavailableReason, canDelegate, isAgentUnavailable, visibleAgents } from './core';
import { agentGroups } from './core';
import { AgentSelectorPrimitiveModel, AgentOptionModel, AgentToolModel } from './agent-selector-model';

/**
 * How the agent selector is used.
 * ```props
 * Select :- The user picks an agent.
 * Delegate :- The user picks an agent and hands it a task.
 * ```
 */
export type AgentSelectorMode = 'Select' | 'Delegate';

/**
 * How the agent list is shown.
 * ```props
 * Dropdown :- A trigger opens the list in a popover, or a sheet on phones.
 * List :- The list is rendered in place, with no trigger.
 * ```
 */
export type AgentSelectorDisplay = 'Dropdown' | 'List';

/**
 * Arguments of the `change` event, raised before the selected agent changes.
 */
export interface AgentChangeEventArgs {
    /**
     * The id of the agent selected before the change.
     */
    previousAgent: string;
    /**
     * The id of the agent to select.
     */
    agent: string;
    /**
     * `true` when the user made the change.
     */
    isInteracted: boolean;
    /**
     * Set to `true` to keep the current selection.
     */
    cancel: boolean;
}

/**
 * Arguments of the `delegate` event, raised before a task is handed to the selected agent.
 */
export interface AgentDelegateEventArgs {
    /**
     * The id of the target agent.
     */
    agent: string;
    /**
     * The task text, unmodified.
     */
    task: string;
    /**
     * `true` for user input and `false` for `delegateTask()`.
     */
    isInteracted: boolean;
    /**
     * Set to `true` to keep the task text and skip the feedback.
     */
    cancel: boolean;
}

/**
 * Arguments of the `unavailableSelect` event, raised when the user picks an unavailable agent.
 */
export interface AgentUnavailableEventArgs {
    /**
     * The id of the unavailable agent.
     */
    agent: string;
    /**
     * The availability of the agent.
     */
    availability: AgentAvailability;
    /**
     * The reason the agent is unavailable.
     */
    reason: string;
}

/**
 * Arguments of the `beforeOpen` event, raised before the list opens.
 */
export interface AgentBeforeOpenEventArgs {
    /**
     * Set to `true` to keep the list closed.
     */
    cancel: boolean;
}

const DELEGATED_DURATION: number = 1500;
const COUNT_DELAY: number = 300;
const MAX_ENTERING: number = 5;
const COMPACT_CAPABILITIES: number = 2;
interface SizeObserver {
    observe(target: Element): void;
    disconnect(): void;
}

const TOOLTIP_TARGET: string = '[data-truncated="true"], .e-agentselector-capability-more, .e-agentselector-trigger[data-locked="true"]';
const TRUNCATED_PARTS: string[] = ['.e-agentselector-name', '.e-agentselector-role', '.e-agentselector-meta',
    '.e-agentselector-availability-text', '.e-agentselector-trigger-name'];

/**
 * A tool an agent can use, shown in the details panel.
 */
export class AgentTool extends ChildProperty<AgentTool> {
    /**
     * The tool name (for example `web_search`).
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * What the tool does.
     *
     * @default ''
     */
    @Property('')
    public description: string;
}

/**
 * An agent the user can choose.
 */
export class AgentOption extends ChildProperty<AgentOption> {
    /**
     * The agent id: the value the application routes on.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * The display name.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * The one-line role (for example `Finds and summarizes sources`).
     *
     * @default ''
     */
    @Property('')
    public role: string;

    /**
     * The description, shown in the details panel.
     *
     * @default ''
     */
    @Property('')
    public description: string;

    /**
     * The instructions, shown clamped in the details panel.
     *
     * @default ''
     */
    @Property('')
    public instructions: string;

    /**
     * The model display text (for example `Claude Sonnet`).
     *
     * @default ''
     */
    @Property('')
    public model: string;

    /**
     * CSS classes of the avatar icon.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * URL of the avatar image. Only safe http(s) URLs are used.
     *
     * @default ''
     */
    @Property('')
    public iconUrl: string;

    /**
     * The category, used as the group header with `groupByCategory`.
     *
     * @default ''
     */
    @Property('')
    public category: string;

    /**
     * The capabilities: names or `{ name, iconCss }` objects.
     *
     * @default []
     */
    @Property([])
    public capabilities: AgentCapabilityLike[];

    /**
     * The tools of the agent.
     *
     * @default []
     */
    @Collection<AgentToolModel>([], AgentTool)
    public tools: AgentToolModel[];

    /**
     * The availability. An `Offline` agent cannot be selected; a `Busy` agent can.
     *
     * @isenumeration true
     * @default 'Available'
     * @asptype AgentAvailability
     */
    @Property('Available')
    public availability: AgentAvailability;

    /**
     * Text next to the availability (for example `3 tasks queued`).
     *
     * @default ''
     */
    @Property('')
    public availabilityText: string;

    /**
     * The reason the agent is locked by policy. A non-empty value makes the agent unavailable.
     *
     * @default ''
     */
    @Property('')
    public lockedReason: string;

    /**
     * Never shows the agent.
     *
     * @default false
     */
    @Property(false)
    public hidden: boolean;

    /**
     * Extra search keywords.
     *
     * @default []
     */
    @Property([])
    public keywords: string[];
}

/**
 * The AgentSelector primitive lets the user choose an AI agent and, in `Delegate` mode, hand it a task. It is a
 * controlled control: every choice raises an event that can be cancelled, and the application owns the agent list,
 * the availability and the run that follows a delegation.
 * ```html
 * <div id="agent"></div>
 * ```
 * ```typescript
 * <script>
 *   var selector = new AgentSelectorPrimitive({ agents: [{ id: 'r', name: 'Research agent' }], value: 'r' });
 *   selector.appendTo('#agent');
 * </script>
 * ```
 */
@NotifyPropertyChanges
export class AgentSelectorPrimitive extends PrimitiveBase implements INotifyPropertyChanged {
    /**
     * The agents the user can choose from.
     *
     * @default []
     */
    @Collection<AgentOptionModel>([], AgentOption)
    public agents: AgentOptionModel[];

    /**
     * The id of the selected agent.
     *
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * The mode: `Select` or `Delegate`.
     *
     * @isenumeration true
     * @default 'Select'
     * @asptype AgentSelectorMode
     */
    @Property('Select')
    public mode: AgentSelectorMode;

    /**
     * The display: a `Dropdown` with a trigger, or an inline `List`.
     *
     * @isenumeration true
     * @default 'Dropdown'
     * @asptype AgentSelectorDisplay
     */
    @Property('Dropdown')
    public display: AgentSelectorDisplay;

    /**
     * How unavailable agents are shown: dimmed with their reason (`Disable`) or not at all (`Hide`).
     *
     * @isenumeration true
     * @default 'Disable'
     * @asptype UnavailableAgentsMode
     */
    @Property('Disable')
    public unavailableAgents: UnavailableAgentsMode;

    /**
     * Shows a search box at the top of the list.
     *
     * @default false
     */
    @Property(false)
    public searchable: boolean;

    /**
     * Groups the agents by category.
     *
     * @default false
     */
    @Property(false)
    public groupByCategory: boolean;

    /**
     * Shows each agent's role line.
     *
     * @default true
     */
    @Property(true)
    public showRole: boolean;

    /**
     * Shows each agent's availability.
     *
     * @default true
     */
    @Property(true)
    public showAvailability: boolean;

    /**
     * Shows each agent's model badge.
     *
     * @default true
     */
    @Property(true)
    public showModel: boolean;

    /**
     * Shows each agent's capability tags.
     *
     * @default true
     */
    @Property(true)
    public showCapabilities: boolean;

    /**
     * Shows the details panel of the active agent.
     *
     * @default false
     */
    @Property(false)
    public showDetails: boolean;

    /**
     * The number of capability tags shown per agent before a `+n` tag. `0` shows all.
     *
     * @default 3
     */
    @Property(3)
    public maxCapabilities: number;

    /**
     * The task text in `Delegate` mode. It is never persisted.
     *
     * @default ''
     */
    @Property('')
    public task: string;

    /**
     * Keeps the Delegate button disabled until the task text is not blank.
     *
     * @default true
     */
    @Property(true)
    public requireTask: boolean;

    /**
     * The trigger text when no agent is selected. When empty, the localized "Select an agent" is shown.
     *
     * @default ''
     */
    @Property('')
    public placeholder: string;

    /**
     * The task field placeholder. When empty, the localized "Describe the task…" is shown.
     *
     * @default ''
     */
    @Property('')
    public taskPlaceholder: string;

    /**
     * Disables the trigger.
     *
     * @default false
     */
    @Property(false)
    public disabled: boolean;

    /**
     * How the list opens: `Auto` (a popover, or a bottom sheet on phones), `Popover` or `Sheet`.
     *
     * @isenumeration true
     * @default 'Auto'
     * @asptype FloatingMode
     */
    @Property('Auto')
    public popupMode: FloatingMode;

    /**
     * The element or selector the list is appended to. When null, the list is appended to the document body.
     *
     * @default null
     */
    @Property(null)
    public popupContainer: string | HTMLElement;

    /**
     * The width of the list (for example `400px`). When empty, the `--e-agentselector-popup-width` token is used.
     *
     * @default ''
     */
    @Property('')
    public popupWidth: string;

    /**
     * CSS classes of capability icons by capability name. A name that is not listed uses its own icon, or a dot.
     *
     * @default null
     */
    @Property(null)
    public capabilityIconCss: { [capability: string]: string };

    /**
     * CSS classes of the selection check icon. Empty shows the built-in check.
     *
     * @default ''
     */
    @Property('')
    public checkIconCss: string;

    /**
     * CSS classes of the lock icon. Empty shows the built-in lock.
     *
     * @default ''
     */
    @Property('')
    public lockIconCss: string;

    /**
     * CSS classes of the Delegate button icon. Empty shows the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public delegateIconCss: string;

    /**
     * Template of the trigger content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public triggerTemplate: string | Function;

    /**
     * Template of each agent item's content. Receives `{ data, state, actions }`.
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
     * Template of the details panel content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public detailsTemplate: string | Function;

    /**
     * Template shown when no agent matches. Receives `{ data, state, actions }`.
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
     * Triggers when the AgentSelector is created.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Object>;

    /**
     * Triggers before the selected agent changes. Set `cancel` to keep the selection.
     *
     * @event change
     */
    @Event()
    public change: EmitType<AgentChangeEventArgs>;

    /**
     * Triggers before a task is delegated. Set `cancel` to keep the task text.
     *
     * @event delegate
     */
    @Event()
    public delegate: EmitType<AgentDelegateEventArgs>;

    /**
     * Triggers when the user selects an unavailable agent.
     *
     * @event unavailableSelect
     */
    @Event()
    public unavailableSelect: EmitType<AgentUnavailableEventArgs>;

    /**
     * Triggers before the list opens. Set `cancel` to keep it closed.
     *
     * @event beforeOpen
     */
    @Event()
    public beforeOpen: EmitType<AgentBeforeOpenEventArgs>;

    /**
     * Triggers after the list opens.
     *
     * @event opened
     */
    @Event()
    public opened: EmitType<Object>;

    /**
     * Triggers after the list closes.
     *
     * @event closed
     */
    @Event()
    public closed: EmitType<Object>;

    private idPrefix: string;
    private triggerEl: HTMLButtonElement;
    private reasonEl: HTMLElement;
    private popupEl: HTMLElement;
    private bodyEl: HTMLElement;
    private listEl: HTMLElement;
    private emptyEl: HTMLElement;
    private detailsEl: HTMLElement;
    private delegateEl: HTMLElement;
    private taskLabelEl: HTMLElement;
    private taskInput: HTMLTextAreaElement;
    private taskHintEl: HTMLElement;
    private taskArea: TextArea;
    private delegateButton: Button;
    private delegateButtonEl: HTMLButtonElement;
    private showMoreButton: Button;
    private floating: FloatingHandle;
    private opening: boolean;
    private visible: AgentOptionModel[];
    private activeId: string;
    private delegatedTimer: number;
    private expandedInstructions: boolean;
    private destroying: boolean;
    private tipHost: HTMLElement;
    private rootTip: Tooltip;
    private popupTip: Tooltip;
    private searchEl: HTMLInputElement;
    private searchBox: TextBox;
    private query: string;
    private countTimer: number;
    private resizeObserver: SizeObserver;
    private sizeHost: HTMLElement;
    private sizeFrame: number;
    private sizeName: string;
    private coarse: MediaQueryList;
    private softClosed: boolean;
    private closeTimer: number;
    private entering: boolean;
    private feedbackId: string;
    private lastAvailability: { [id: string]: string };

    /**
     * Constructor for creating the AgentSelector primitive.
     *
     * @param {AgentSelectorPrimitiveModel} options - The AgentSelector model.
     * @param {string | HTMLElement} element - The element or selector to render the AgentSelector on.
     */
    public constructor(options?: AgentSelectorPrimitiveModel, element?: string | HTMLElement) {
        super(options, element);
    }

    /**
     * Opens the list in `Dropdown` display: raises `beforeOpen` and, unless it is cancelled, opens the list through
     * the shared floating surface and raises `opened`. Does nothing while `disabled`, when the list is already open,
     * and in `List` display.
     *
     * @returns {void}
     */
    public open(): void {
        this.finishSoftClose();
        if (this.disabled || this.display !== 'Dropdown' || this.floating || this.opening || !this.triggerEl) {
            return;
        }
        this.opening = true;
        const args: AgentBeforeOpenEventArgs = { cancel: false };
        this.trigger('beforeOpen', args, (eventArgs: AgentBeforeOpenEventArgs) => {
            this.opening = false;
            if (eventArgs.cancel || this.isDestroyed || this.disabled || this.floating || !this.triggerEl) {
                return;
            }
            this.showPopup();
        });
    }

    /**
     * Closes the list, raises `closed` and returns focus to the trigger. Does nothing when the list is closed.
     *
     * @returns {void}
     */
    public close(): void {
        if (this.floating && !this.softClosed) {
            this.closeAnimated();
        }
    }

    /**
     * Returns the selected agent.
     *
     * @returns {AgentOptionModel} The agent whose id equals `value`, or `null`.
     */
    public getSelectedAgent(): AgentOptionModel {
        return this.findAgent(this.value);
    }

    /**
     * Hands a task to the selected agent, with the same rules and event as the Delegate button. Does nothing while
     * delegation is not allowed.
     *
     * @param {string} task - The task text. When omitted, the current task text is used.
     * @returns {void}
     */
    public delegateTask(task?: string): void {
        this.runDelegate(typeof task === 'string' ? task : this.task, false);
    }

    /**
     * Returns the component name.
     *
     * @returns {string} `agentselector`.
     * @private
     */
    protected getComponentName(): string {
        return 'agentselector';
    }

    /**
     * Returns the persisted state: `value`. The task text is never persisted.
     *
     * @returns {string} The persisted data.
     * @private
     */
    protected getPersistData(): string {
        return this.addOnPersist(['value']);
    }

    /**
     * Returns the default English strings of the `agentselector` L10n namespace.
     *
     * @returns {Object} The strings by key.
     * @private
     */
    protected defaultLocale(): { [key: string]: string } {
        return {
            selectAgent: 'Select an agent',
            agentLabel: 'Agent: {0}',
            delegateToLabel: 'Delegate to: {0}',
            available: 'Available',
            busy: 'Busy',
            offline: 'Offline',
            restricted: 'Restricted by policy',
            searchPlaceholder: 'Search agents',
            noMatches: 'No agents match',
            agentsCount: '{0} agents',
            agentDetails: 'Agent details',
            instructions: 'Instructions',
            tools: 'Tools',
            showMore: 'Show more',
            showLess: 'Show less',
            task: 'Task',
            taskFor: 'Task for {0}',
            taskPlaceholder: 'Describe the task…',
            taskHint: 'Ctrl+Enter to delegate',
            taskHintMac: '⌘+Enter to delegate',
            delegate: 'Delegate',
            delegatedButton: 'Delegated',
            selected: 'Selected {0}',
            delegated: 'Task delegated to {0}',
            unavailable: '{0} is unavailable: {1}',
            moreCapabilities: '+{0}',
            close: 'Close'
        };
    }

    /**
     * Renders the trigger (`Dropdown`) or the list in place (`List`).
     *
     * @returns {void}
     * @private
     */
    protected render(): void {
        this.idPrefix = this.element.id || getUniqueID('e-agentselector');
        this.activeId = '';
        this.expandedInstructions = false;
        this.visible = [];
        this.delegatedTimer = null;
        this.query = '';
        this.lastAvailability = {};
        this.watchTouch();
        this.applyTouch();
        this.renderParts();
        const live: Element = this.element.querySelector('.e-primitive-live');
        if (live) {
            live.classList.add('e-agentselector-live');
        }
    }

    /**
     * Applies property changes.
     *
     * @param {AgentSelectorPrimitiveModel} newProp - The new values.
     * @param {AgentSelectorPrimitiveModel} oldProp - The old values.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: AgentSelectorPrimitiveModel, oldProp: AgentSelectorPrimitiveModel): void {
        super.onPropertyChanged(newProp, oldProp);
        let rebuild: boolean = false;
        let refresh: boolean = false;
        for (const prop of Object.keys(newProp)) {
            switch (prop) {
            case 'mode':
            case 'display':
            case 'showDetails':
                rebuild = true;
                break;
            case 'task':
                this.syncTask();
                break;
            case 'locale':
                this.updateChildren();
                refresh = true;
                break;
            case 'searchable':
            case 'groupByCategory':
                rebuild = true;
                break;
            case 'enableRtl':
                if (this.floating) {
                    this.floating.element.classList.toggle('e-rtl', !!this.enableRtl);
                }
                this.updateChildren();
                break;
            case 'cssClass':
                if (this.floating) {
                    this.swapSurfaceClasses(oldProp.cssClass, newProp.cssClass);
                }
                break;
            case 'popupMode':
            case 'popupContainer':
            case 'popupWidth':
                // Read when the list opens next.
                break;
            default:
                refresh = true;
            }
        }
        if (this.disabled && this.floating) {
            this.floating.close('Api');
        }
        if (rebuild) {
            this.rebuild();
        } else if (refresh) {
            this.refreshAll();
        }
    }

    /**
     * Destroys the AgentSelector and removes everything it added to the host.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.destroying = true;
        this.clearCloseTimer();
        if (this.floating) {
            this.floating.close('Api');
        }
        this.teardown();
        this.unwatchTouch();
        super.destroy();
        this.destroying = false;
    }

    private swapSurfaceClasses(previous: string, next: string): void {
        const split: (value: string) => string[] = (value: string): string[] =>
            (value || '').split(/\s+/).filter((name: string) => !!name);
        for (const name of split(previous)) {
            this.floating.element.classList.remove(name);
        }
        for (const name of split(next)) {
            this.floating.element.classList.add(name);
        }
    }

    private renderParts(): void {
        this.setState({ mode: (this.mode || 'Select').toLowerCase(), display: (this.display || 'Dropdown').toLowerCase(),
            hasSelection: !!this.getSelectedAgent(), disabled: this.disabled ? true : null });
        if (this.display === 'List') {
            this.bodyEl = this.buildBody();
            this.element.appendChild(this.bodyEl);
            this.refreshBody();
            this.createTip('rootTip', this.element);
            this.startSizing(this.element);
        } else {
            this.triggerEl = this.createElement('button', {
                className: 'e-agentselector-trigger',
                attrs: { type: 'button', role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': 'false',
                    'aria-controls': this.idPrefix + '_list' }
            }) as HTMLButtonElement;
            this.reasonEl = this.createElement('span', { id: this.idPrefix + '_reason', className: 'e-primitive-sr-only' });
            this.reasonEl.hidden = true;
            this.element.appendChild(this.triggerEl);
            this.element.appendChild(this.reasonEl);
            EventHandler.add(this.triggerEl, 'click', this.onTriggerClick, this);
            EventHandler.add(this.triggerEl, 'keydown', this.onTriggerKeyDown, this);
            this.updateTrigger();
            this.createTip('rootTip', this.element);
        }
    }

    private teardown(): void {
        this.clearDelegatedTimer();
        this.clearCountTimer();
        this.stopSizing();
        this.destroyBodyControls();
        this.destroyTip('rootTip');
        this.clearRegions();
        if (this.triggerEl) {
            EventHandler.remove(this.triggerEl, 'click', this.onTriggerClick);
            EventHandler.remove(this.triggerEl, 'keydown', this.onTriggerKeyDown);
            this.removeNode(this.triggerEl);
        }
        this.removeNode(this.reasonEl);
        if (this.bodyEl && !this.popupEl) {
            this.removeBodyListeners(this.bodyEl);
            this.removeNode(this.bodyEl);
        }
        this.triggerEl = this.reasonEl = this.bodyEl = this.listEl = this.emptyEl = this.detailsEl = null;
        this.searchEl = null;
        this.delegateEl = this.taskLabelEl = this.taskInput = this.taskHintEl = this.delegateButtonEl = null;
    }

    private removeNode(node: HTMLElement): void {
        if (node && node.parentNode) {
            node.parentNode.removeChild(node);
        }
    }

    private rebuild(): void {
        if (this.floating) {
            this.floating.close('Api');
        }
        this.teardown();
        this.renderParts();
    }

    private refreshAll(): void {
        this.setState({ hasSelection: !!this.getSelectedAgent(), disabled: this.disabled ? true : null });
        if (this.triggerEl) {
            this.updateTrigger();
        }
        if (this.bodyEl) {
            this.refreshBody();
        }
        if (this.floating) {
            this.floating.reposition();
        }
        this.markTruncated();
    }

    private findAgent(id: string): AgentOptionModel {
        if (!id) {
            return null;
        }
        for (const agent of this.agents || []) {
            if (agent && agent.id === id) {
                return agent;
            }
        }
        return null;
    }

    private selectedLabel(): string {
        const agent: AgentOptionModel = this.getSelectedAgent();
        const key: string = this.mode === 'Delegate' ? 'delegateToLabel' : 'agentLabel';
        return agent ? this.getLocaleString(key).replace('{0}', () => agent.name || agent.id) : (this.placeholder || this.getLocaleString('selectAgent'));
    }

    private availabilityLabel(agent: AgentOptionModel): string {
        return this.getLocaleString(agentDisplayAvailability(agent as AgentOptionLike));
    }

    private reasonOf(agent: AgentOptionModel): string {
        return agentUnavailableReason(agent as AgentOptionLike, this.getLocaleString('offline'));
    }

    private onTriggerClick(): void {
        if (this.floating && !this.softClosed) {
            this.close();
        } else {
            this.open();
        }
    }

    private onTriggerKeyDown(e: KeyboardEvent): void {
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && (!this.floating || this.softClosed)) {
            e.preventDefault();
            this.open();
        }
    }

    private updateTrigger(): void {
        const agent: AgentOptionModel = this.getSelectedAgent();
        const trigger: HTMLButtonElement = this.triggerEl;
        trigger.disabled = !!this.disabled;
        trigger.setAttribute('aria-label', this.selectedLabel());
        if (agent) {
            trigger.removeAttribute('data-placeholder');
        } else {
            trigger.setAttribute('data-placeholder', 'true');
        }
        const unavailable: boolean = !!agent && isAgentUnavailable(agent as AgentOptionLike);
        if (unavailable) {
            trigger.setAttribute('data-locked', 'true');
            trigger.setAttribute('aria-describedby', this.reasonEl.id);
            this.reasonEl.textContent = this.reasonOf(agent);
        } else {
            trigger.removeAttribute('data-locked');
            trigger.removeAttribute('aria-describedby');
            this.reasonEl.textContent = '';
        }
        const context: PrimitiveTemplateContext = this.triggerTemplate ? {
            data: agent ? this.agentData(agent) : {},
            state: this.templateState(agent, false),
            actions: this.templateActions()
        } : null;
        this.renderRegion(trigger, this.triggerTemplate, context, 'triggerTemplate', () => this.fillTrigger(agent, unavailable));
        this.markTruncated();
    }

    private fillTrigger(agent: AgentOptionModel, unavailable: boolean): void {
        const trigger: HTMLButtonElement = this.triggerEl;
        while (trigger.firstChild) {
            trigger.removeChild(trigger.firstChild);
        }
        if (agent) {
            trigger.appendChild(this.renderAvatar(agent, 'e-agentselector-trigger-avatar'));
        }
        const name: HTMLElement = this.createElement('span', { className: 'e-agentselector-trigger-name' });
        name.textContent = agent ? (agent.name || agent.id) : (this.placeholder || this.getLocaleString('selectAgent'));
        if (agent && this.feedbackId === agent.id) {
            name.classList.add('e-agentselector-name-enter');
        }
        trigger.appendChild(name);
        if (agent && this.showAvailability) {
            trigger.appendChild(this.createElement('span', {
                className: 'e-agentselector-trigger-availability',
                attrs: { 'aria-hidden': 'true', 'data-availability': agentDisplayAvailability(agent as AgentOptionLike) }
            }));
        }
        if (unavailable) {
            const lock: HTMLElement = this.createElement('span', { className: 'e-agentselector-lock', attrs: { 'aria-hidden': 'true' } });
            lock.appendChild(renderIcon(this.lockIconCss, 'lock'));
            trigger.appendChild(lock);
        }
        const chevron: HTMLElement = this.createElement('span', { className: 'e-agentselector-chevron', attrs: { 'aria-hidden': 'true' } });
        chevron.appendChild(renderIcon('', 'chevron'));
        trigger.appendChild(chevron);
    }

    private agentData(agent: AgentOptionModel): { [key: string]: Object } {
        return {
            id: agent.id, name: agent.name, role: agent.role, description: agent.description, instructions: agent.instructions,
            model: agent.model, iconCss: agent.iconCss, iconUrl: agent.iconUrl, category: agent.category,
            capabilities: (agent.capabilities || []).map((capability: AgentCapabilityLike) => agentCapabilityName(capability)),
            tools: (agent.tools || []).map((tool: AgentToolModel) => ({ name: tool.name, description: tool.description })),
            availability: agent.availability, availabilityText: agent.availabilityText, lockedReason: agent.lockedReason,
            keywords: (agent.keywords || []).slice()
        };
    }

    private templateState(agent: AgentOptionModel, active: boolean): { [key: string]: Object } {
        return {
            selected: !!agent && agent.id === this.value, unavailable: !!agent && isAgentUnavailable(agent as AgentOptionLike),
            active: active, open: !!this.floating || this.display === 'List', mode: this.mode, display: this.display
        };
    }

    private templateActions(agent?: AgentOptionModel): { [name: string]: Function } {
        return {
            select: (id?: string): void => {
                const target: AgentOptionModel = typeof id === 'string' ? this.findAgent(id) : agent;
                if (target) {
                    this.selectAgent(target);
                }
            },
            open: (): void => this.open(),
            close: (): void => this.close(),
            delegate: (task?: string): void => this.delegateTask(task)
        };
    }

    private showPopup(): void {
        this.query = '';
        this.popupEl = this.createElement('div', { className: 'e-agentselector-popup' });
        this.bodyEl = this.buildBody();
        this.popupEl.appendChild(this.bodyEl);
        this.entering = true;
        this.refreshBody();
        this.floating = openFloating({
            anchor: this.triggerEl,
            content: this.popupEl,
            label: this.getLocaleString('selectAgent'),
            mode: this.popupMode,
            container: this.popupContainer,
            width: this.popupWidth || undefined,
            cssClass: ('e-agentselector-floating ' + (this.cssClass || '')).trim(),
            rtl: this.enableRtl,
            closeLabel: this.getLocaleString('close'),
            onClose: (reason: FloatingCloseReason) => this.onPopupClosed(reason)
        });
        this.triggerEl.setAttribute('aria-expanded', 'true');
        this.setState({ open: true });
        this.applyTouch();
        this.createTip('popupTip', this.popupEl);
        this.startSizing(this.popupEl);
        this.entering = false;
        (this.searchEl || this.listEl).focus();
        this.trigger('opened', {});
        this.markTruncated();
    }

    private motionOff(): boolean {
        return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    // Closes a popover with its exit animation. `closed`, focus and ARIA happen first; the surface is removed when
    // the animation ends, or after a fallback timeout.
    private closeAnimated(): void {
        const handle: FloatingHandle = this.floating;
        if (!handle || this.motionOff() || handle.mode !== 'Popover' || !this.popupEl) {
            if (handle) {
                handle.close('Api');
            }
            return;
        }
        this.softClosed = true;
        this.popupEl.setAttribute('data-closing', 'true');
        this.triggerEl.setAttribute('aria-expanded', 'false');
        this.setState({ open: false });
        this.triggerEl.focus();
        this.trigger('closed', { reason: 'Api' });
        const done: () => void = (): void => this.finishSoftClose();
        EventHandler.add(this.popupEl, 'animationend', this.onPopupAnimationEnd, this);
        this.clearCloseTimer();
        this.closeTimer = window.setTimeout(done, this.closeFallback());
    }

    private closeFallback(): number {
        const raw: string = this.popupEl ? getComputedStyle(this.popupEl).getPropertyValue('--e-agentselector-motion-duration') : '';
        const duration: number = parseFloat(raw) || 200;
        return duration * 0.75 + 50;
    }

    private onPopupAnimationEnd(e: Event): void {
        if (e.target === this.popupEl) {
            this.finishSoftClose();
        }
    }

    private finishSoftClose(): void {
        this.clearCloseTimer();
        if (!this.softClosed) {
            return;
        }
        if (this.popupEl) {
            EventHandler.remove(this.popupEl, 'animationend', this.onPopupAnimationEnd);
        }
        if (this.floating) {
            this.floating.close('Api');
        }
        this.softClosed = false;
    }

    private clearCloseTimer(): void {
        if (this.closeTimer) {
            window.clearTimeout(this.closeTimer);
            this.closeTimer = null;
        }
    }

    private onPopupClosed(reason: FloatingCloseReason): void {
        const silent: boolean = this.softClosed;
        this.softClosed = false;
        this.clearCloseTimer();
        this.floating = null;
        this.clearDelegatedTimer();
        this.clearCountTimer();
        this.stopSizing();
        this.destroyTip('popupTip');
        this.destroyBodyControls();
        this.clearRegions();
        if (this.bodyEl) {
            this.removeBodyListeners(this.bodyEl);
        }
        this.popupEl = this.bodyEl = this.listEl = this.emptyEl = this.detailsEl = this.searchEl = null;
        this.delegateEl = this.taskLabelEl = this.taskInput = this.taskHintEl = this.delegateButtonEl = null;
        this.query = '';
        this.element.removeAttribute('data-size');
        if (this.triggerEl) {
            this.triggerEl.setAttribute('aria-expanded', 'false');
            if (this.triggerTemplate && !this.destroying) {
                this.updateTrigger();
            }
        }
        if (!this.isDestroyed && !this.destroying && !silent) {
            this.setState({ open: false });
            this.trigger('closed', { reason: reason });
        }
    }

    private removeBodyListeners(body: HTMLElement): void {
        EventHandler.remove(body, 'click', this.onBodyClick);
        EventHandler.remove(body, 'mouseover', this.onBodyHover);
        EventHandler.remove(body, 'keydown', this.onBodyKeyDown);
        if (this.listEl) {
            EventHandler.remove(this.listEl, 'animationend', this.onListAnimationEnd);
        }
    }

    private destroyBodyControls(): void {
        if (this.taskArea) {
            this.taskArea.destroy();
            this.taskArea = null;
        }
        if (this.delegateButton) {
            this.delegateButton.destroy();
            this.delegateButton = null;
        }
        if (this.searchBox) {
            this.searchBox.destroy();
            this.searchBox = null;
        }
        this.destroyShowMore();
    }

    private destroyShowMore(): void {
        if (this.showMoreButton) {
            this.showMoreButton.destroy();
            this.showMoreButton = null;
        }
    }

    private buildBody(): HTMLElement {
        const body: HTMLElement = this.createElement('div', { className: 'e-agentselector-body' });
        this.listEl = this.createElement('div', {
            id: this.idPrefix + '_list',
            className: 'e-agentselector-list',
            attrs: { role: 'listbox', tabindex: '0', 'aria-label': this.getLocaleString('selectAgent') }
        });
        this.emptyEl = this.createElement('div', { className: 'e-agentselector-empty' });
        this.emptyEl.hidden = true;
        if (this.searchable) {
            body.appendChild(this.buildSearch());
        }
        body.appendChild(this.listEl);
        body.appendChild(this.emptyEl);
        if (this.showDetails) {
            this.detailsEl = this.createElement('div', {
                className: 'e-agentselector-details', attrs: { role: 'region', tabindex: '0', 'aria-label': this.getLocaleString('agentDetails') }
            });
            body.appendChild(this.detailsEl);
        }
        if (this.mode === 'Delegate') {
            this.buildDelegate(body);
        }
        EventHandler.add(body, 'click', this.onBodyClick, this);
        EventHandler.add(body, 'mouseover', this.onBodyHover, this);
        EventHandler.add(body, 'keydown', this.onBodyKeyDown, this);
        EventHandler.add(this.listEl, 'animationend', this.onListAnimationEnd, this);
        return body;
    }

    private buildSearch(): HTMLElement {
        const wrap: HTMLElement = this.createElement('div', { className: 'e-agentselector-search-wrap' });
        this.searchEl = this.createElement('input', {
            className: 'e-agentselector-search',
            attrs: { type: 'text', role: 'searchbox', autocomplete: 'off', 'aria-controls': this.idPrefix + '_list',
                'aria-label': this.getLocaleString('searchPlaceholder') }
        }) as HTMLInputElement;
        wrap.appendChild(this.searchEl);
        this.searchBox = new TextBox({
            placeholder: this.getLocaleString('searchPlaceholder'), showClearButton: true, cssClass: 'e-agentselector-searchbox',
            enableRtl: this.enableRtl, locale: this.locale, value: this.query,
            input: (args: { value: string }) => this.onSearchInput(args.value)
        });
        this.searchBox.appendTo(this.searchEl);
        this.searchEl.setAttribute('role', 'searchbox');
        const icon: HTMLElement = this.createElement('span', { className: 'e-agentselector-search-icon', attrs: { 'aria-hidden': 'true' } });
        icon.appendChild(renderIcon('', 'eye'));
        this.searchEl.parentNode.insertBefore(icon, this.searchEl);
        return wrap;
    }

    private onSearchInput(value: string): void {
        this.query = value || '';
        this.renderList();
        this.renderDetails();
        if (this.floating) {
            this.floating.reposition();
        }
        this.markTruncated();
        this.clearCountTimer();
        this.countTimer = window.setTimeout(() => {
            this.countTimer = null;
            if (!this.isDestroyed && this.listEl) {
                this.announce(this.getLocaleString('agentsCount').replace('{0}', String(this.visible.length)));
            }
        }, COUNT_DELAY);
    }

    private clearCountTimer(): void {
        if (this.countTimer) {
            window.clearTimeout(this.countTimer);
            this.countTimer = null;
        }
    }

    private refreshBody(): void {
        if (this.searchBox) {
            this.searchBox.placeholder = this.getLocaleString('searchPlaceholder');
            this.searchBox.dataBind();
            this.searchEl.setAttribute('aria-label', this.getLocaleString('searchPlaceholder'));
        }
        this.listEl.setAttribute('aria-label', this.getLocaleString('selectAgent'));
        this.renderList();
        this.renderDetails();
        if (this.delegateEl) {
            this.updateDelegate();
        }
        this.markTruncated();
    }

    private compact(): boolean {
        return this.sizeName === 'compact';
    }

    private renderList(): void {
        this.clearRegions();
        while (this.listEl.firstChild) {
            this.listEl.removeChild(this.listEl.firstChild);
        }
        const found: AgentOptionModel[] = visibleAgents(this.agents as AgentOptionLike[], this.unavailableAgents,
                                                        this.query) as AgentOptionModel[];
        const groups: AgentGroup[] = this.groupByCategory ? agentGroups(found as AgentOptionLike[]) : null;
        this.visible = found;
        if (groups) {
            this.visible = [];
            groups.forEach((group: AgentGroup) => { this.visible = this.visible.concat(group.agents as AgentOptionModel[]); });
        }
        const ids: string[] = this.visible.map((agent: AgentOptionModel) => agent.id);
        if (ids.indexOf(this.activeId) === -1) {
            this.activeId = ids.indexOf(this.value) !== -1 ? this.value : (ids[0] || '');
        }
        let index: number = 0;
        if (groups) {
            groups.forEach((group: AgentGroup, groupIndex: number) => {
                const holder: HTMLElement = this.createElement('div', { className: 'e-agentselector-group', attrs: { role: 'group' } });
                if (group.name) {
                    const header: HTMLElement = this.createElement('div', {
                        id: this.idPrefix + '_group_' + groupIndex, className: 'e-agentselector-group-header', attrs: { role: 'presentation' }
                    });
                    header.textContent = group.name;
                    this.listEl.appendChild(header);
                    holder.setAttribute('aria-labelledby', header.id);
                }
                for (const agent of group.agents as AgentOptionModel[]) {
                    holder.appendChild(this.renderItem(agent, index++));
                }
                this.listEl.appendChild(holder);
            });
        } else {
            for (const agent of this.visible) {
                this.listEl.appendChild(this.renderItem(agent, index++));
            }
        }
        const empty: boolean = !this.visible.length;
        this.emptyEl.hidden = !empty;
        const emptyContext: PrimitiveTemplateContext = empty && this.emptyTemplate ? {
            data: { query: this.query }, state: this.templateState(null, false), actions: this.templateActions()
        } : null;
        this.renderRegion(this.emptyEl, empty ? this.emptyTemplate : null, emptyContext, 'emptyTemplate', () => {
            this.emptyEl.textContent = empty ? this.getLocaleString('noMatches') : '';
        });
        this.markActive(false);
        if (this.triggerTemplate && this.triggerEl) {
            this.updateTrigger();
        }
    }

    private optionElements(): HTMLElement[] {
        return this.listEl ? Array.prototype.slice.call(this.listEl.querySelectorAll('[role="option"]')) : [];
    }

    private markActive(scroll: boolean): void {
        let active: HTMLElement = null;
        for (const option of this.optionElements()) {
            if (option.getAttribute('data-agent') === this.activeId) {
                option.setAttribute('data-active', 'true');
                active = option;
            } else {
                option.removeAttribute('data-active');
            }
        }
        for (const owner of [this.listEl, this.searchEl]) {
            if (!owner) {
                continue;
            }
            if (active) {
                owner.setAttribute('aria-activedescendant', active.id);
            } else {
                owner.removeAttribute('aria-activedescendant');
            }
        }
        if (active && scroll && typeof active.scrollIntoView === 'function') {
            active.scrollIntoView({ block: 'nearest' });
        }
    }

    private renderItem(agent: AgentOptionModel, index: number): HTMLElement {
        const unavailable: boolean = isAgentUnavailable(agent as AgentOptionLike);
        const selected: boolean = !!this.value && agent.id === this.value;
        const display: string = agentDisplayAvailability(agent as AgentOptionLike);
        const item: HTMLElement = this.createElement('div', {
            id: this.idPrefix + '_option_' + index,
            className: 'e-agentselector-item',
            attrs: { role: 'option', 'aria-selected': String(selected), 'data-agent': agent.id, 'data-availability': display }
        });
        if (unavailable) {
            item.setAttribute('aria-disabled', 'true');
            item.setAttribute('data-locked', 'true');
        }
        if (selected) {
            item.setAttribute('data-selected', 'true');
        }
        if (this.entering && index < MAX_ENTERING) {
            item.classList.add('e-agentselector-entering');
            setTokens(item, { '--e-agentselector-item-index': String(index) });
        }
        const known: boolean = Object.prototype.hasOwnProperty.call(this.lastAvailability, agent.id);
        const changed: boolean = known && this.lastAvailability[agent.id] !== display;
        this.lastAvailability[agent.id] = display;
        const context: PrimitiveTemplateContext = this.itemTemplate ? {
            data: this.agentData(agent), state: this.templateState(agent, agent.id === this.activeId), actions: this.templateActions(agent)
        } : null;
        this.renderRegion(item, this.itemTemplate, context, 'itemTemplate', () => this.fillItem(item, agent, unavailable, selected, changed));
        return item;
    }

    private fillItem(item: HTMLElement, agent: AgentOptionModel, unavailable: boolean, selected: boolean, changed: boolean): void {
        item.appendChild(this.renderAvatar(agent, 'e-agentselector-avatar'));
        const body: HTMLElement = this.createElement('span', { className: 'e-agentselector-item-body' });
        const head: HTMLElement = this.createElement('span', { className: 'e-agentselector-item-head' });
        const name: HTMLElement = this.createElement('span', { className: 'e-agentselector-name' });
        name.textContent = agent.name || agent.id || '';
        head.appendChild(name);
        const showMeta: boolean = this.showModel && !!agent.model;
        if (showMeta && !this.compact()) {
            head.appendChild(this.renderMeta(agent));
        }
        body.appendChild(head);
        const hasRole: boolean = this.showRole && !!agent.role;
        if (hasRole || (showMeta && this.compact())) {
            const role: HTMLElement = this.createElement('span', { className: 'e-agentselector-role' });
            if (showMeta && this.compact()) {
                role.appendChild(this.renderMeta(agent));
            }
            if (hasRole) {
                const text: HTMLElement = this.createElement('span', { className: 'e-agentselector-role-text' });
                text.textContent = agent.role;
                role.appendChild(text);
            }
            body.appendChild(role);
        }
        if (this.showAvailability) {
            body.appendChild(this.renderAvailability(agent, changed));
        }
        if (unavailable) {
            const reason: HTMLElement = this.createElement('span', { className: 'e-agentselector-locked-reason' });
            const lock: HTMLElement = this.createElement('span', { className: 'e-agentselector-lock', attrs: { 'aria-hidden': 'true' } });
            lock.appendChild(renderIcon(this.lockIconCss, 'lock'));
            const text: HTMLElement = this.createElement('span', { className: 'e-agentselector-locked-reason-text' });
            text.textContent = this.reasonOf(agent);
            reason.appendChild(lock);
            reason.appendChild(text);
            body.appendChild(reason);
        }
        if (this.showCapabilities && (agent.capabilities || []).length) {
            body.appendChild(this.renderCapabilities(agent.capabilities, 'e-agentselector-capabilities', true));
        }
        item.appendChild(body);
        if (selected) {
            const check: HTMLElement = this.createElement('span', { className: 'e-agentselector-check', attrs: { 'aria-hidden': 'true' } });
            check.appendChild(renderIcon(this.checkIconCss, 'check'));
            if (this.feedbackId === agent.id) {
                check.classList.add('e-agentselector-check-enter');
            }
            item.appendChild(check);
        }
    }

    private renderMeta(agent: AgentOptionModel): HTMLElement {
        const meta: HTMLElement = this.createElement('span', { className: 'e-agentselector-meta' });
        meta.textContent = agent.model;
        return meta;
    }

    private renderAvailability(agent: AgentOptionModel, changed: boolean): HTMLElement {
        const line: HTMLElement = this.createElement('span', { className: 'e-agentselector-availability' });
        if (changed) {
            line.classList.add('e-agentselector-availability-change');
        }
        const labelText: string = this.availabilityLabel(agent);
        const tooltipText: string = labelText + (agent.availabilityText ? ' · ' + agent.availabilityText : '');
        line.appendChild(this.createElement('span', {
            className: 'e-agentselector-availability-dot',
            attrs: { 'aria-hidden': 'true', 'data-tooltip': tooltipText }
        }));
        const label: HTMLElement = this.createElement('span', { className: 'e-agentselector-availability-label' });
        label.textContent = labelText;
        line.appendChild(label);
        if (agent.availabilityText) {
            const text: HTMLElement = this.createElement('span', { className: 'e-agentselector-availability-text' });
            text.textContent = ' · ' + agent.availabilityText;
            line.appendChild(text);
        }
        return line;
    }

    private renderAvatar(agent: AgentOptionModel, className: string): HTMLElement {
        const avatar: HTMLElement = this.createElement('span', { className: className, attrs: { 'aria-hidden': 'true' } });
        if (agent.iconCss && agent.iconCss.trim()) {
            avatar.appendChild(renderIcon(agent.iconCss, 'circle'));
        } else if (agent.iconUrl && isSafeUrl(agent.iconUrl) && /^https?:\/\//i.test(normalizeUrl(agent.iconUrl))) {
            avatar.appendChild(this.createElement('img', {
                className: 'e-agentselector-avatar-img', attrs: { src: normalizeUrl(agent.iconUrl), alt: '' }
            }));
        } else {
            const glyph: HTMLElement = this.createElement('span', { className: 'e-agentselector-glyph' });
            glyph.textContent = agentInitials(agent.name || agent.id);
            avatar.appendChild(glyph);
        }
        return avatar;
    }

    private renderCapabilities(capabilities: AgentCapabilityLike[], className: string, limit: boolean): HTMLElement {
        const tags: HTMLElement = this.createElement('span', { className: className });
        const all: AgentCapabilityLike[] = capabilities.filter((capability: AgentCapabilityLike) => !!agentCapabilityName(capability));
        let max: number = limit && this.maxCapabilities > 0 ? this.maxCapabilities : all.length;
        if (limit && this.compact()) {
            max = Math.min(max, COMPACT_CAPABILITIES);
        }
        all.slice(0, max).forEach((capability: AgentCapabilityLike) => {
            tags.appendChild(this.renderCapability(capability));
        });
        if (all.length > max) {
            const hidden: string = all.slice(max).map((capability: AgentCapabilityLike) => agentCapabilityName(capability)).join(', ');
            const more: HTMLElement = this.createElement('span', {
                className: 'e-agentselector-capability-more', attrs: { 'data-names': hidden, 'aria-label': hidden }
            });
            more.textContent = this.getLocaleString('moreCapabilities').replace('{0}', String(all.length - max));
            tags.appendChild(more);
        }
        return tags;
    }

    private renderCapability(capability: AgentCapabilityLike): HTMLElement {
        const name: string = agentCapabilityName(capability);
        const fromMap: string = this.capabilityIconCss && Object.prototype.hasOwnProperty.call(this.capabilityIconCss, name)
            ? this.capabilityIconCss[name as string] : '';
        const css: string = fromMap || (typeof capability === 'string' ? '' : capability.iconCss || '');
        const tag: HTMLElement = this.createElement('span', { className: 'e-agentselector-capability' });
        if (css) {
            tag.appendChild(renderIcon(css, 'circle'));
        } else {
            tag.appendChild(this.createElement('span', { className: 'e-agentselector-capability-dot', attrs: { 'aria-hidden': 'true' } }));
        }
        const label: HTMLElement = this.createElement('span', { className: 'e-agentselector-capability-text' });
        label.textContent = name;
        tag.appendChild(label);
        return tag;
    }

    private onBodyClick(e: MouseEvent): void {
        const option: HTMLElement = (e.target as HTMLElement).closest('[role="option"]') as HTMLElement;
        if (!option || !this.listEl || !this.listEl.contains(option)) {
            return;
        }
        const agent: AgentOptionModel = this.findAgent(option.getAttribute('data-agent'));
        if (agent) {
            this.setActive(agent.id);
            this.selectAgent(agent);
        }
    }

    private onBodyHover(e: MouseEvent): void {
        const option: HTMLElement = (e.target as HTMLElement).closest('[role="option"]') as HTMLElement;
        if (option && this.listEl && this.listEl.contains(option) && option.getAttribute('data-agent') !== this.activeId) {
            this.setActive(option.getAttribute('data-agent'));
        }
    }

    private setActive(id: string, scroll?: boolean): void {
        this.activeId = id;
        this.markActive(!!scroll);
        this.renderDetails();
    }

    private replay(element: HTMLElement, className: string): void {
        element.classList.remove(className);
        void element.offsetWidth;
        element.classList.add(className);
    }

    private onListAnimationEnd(e: AnimationEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        for (const name of ['e-agentselector-entering', 'e-agentselector-shake']) {
            if (target.classList && target.classList.contains(name)) {
                target.classList.remove(name);
            }
        }
    }

    private onBodyKeyDown(e: KeyboardEvent): void {
        const target: EventTarget = e.target;
        if (target !== this.listEl && target !== this.searchEl) {
            return;
        }
        const options: HTMLElement[] = this.optionElements();
        const current: number = options.map((option: HTMLElement) => option.getAttribute('data-agent')).indexOf(this.activeId);
        let next: number = -1;
        switch (e.key) {
        case 'ArrowDown':
            next = Math.min(options.length - 1, current + 1);
            break;
        case 'ArrowUp':
            next = Math.max(0, current - 1);
            break;
        case 'Home':
        case 'End':
            if (target === this.searchEl && this.searchEl.value) {
                return;
            }
            next = e.key === 'Home' ? 0 : options.length - 1;
            break;
        case 'Enter': {
            const agent: AgentOptionModel = this.findAgent(this.activeId);
            if (agent) {
                e.preventDefault();
                this.selectAgent(agent);
            }
            return;
        }
        default:
            if (target === this.listEl && !this.searchable && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== ' ') {
                next = this.typeAhead(options, current, e.key);
                if (next === -1) {
                    return;
                }
                break;
            }
            return;
        }
        e.preventDefault();
        if (next >= 0 && options[next as number]) {
            this.setActive(options[next as number].getAttribute('data-agent'), true);
        }
    }

    private typeAhead(options: HTMLElement[], current: number, key: string): number {
        const letter: string = key.toLowerCase();
        for (let step: number = 1; step <= options.length; step++) {
            const index: number = (current + step) % options.length;
            const agent: AgentOptionModel = this.findAgent(options[index as number].getAttribute('data-agent'));
            if (agent && (agent.name || agent.id || '').toLowerCase().indexOf(letter) === 0) {
                return index;
            }
        }
        return -1;
    }

    private selectAgent(agent: AgentOptionModel): void {
        if (isAgentUnavailable(agent as AgentOptionLike)) {
            const reason: string = this.reasonOf(agent);
            const args: AgentUnavailableEventArgs = { agent: agent.id, availability: agent.availability, reason: reason };
            this.trigger('unavailableSelect', args);
            this.announce(this.getLocaleString('unavailable').replace('{0}', () => agent.name || agent.id).replace('{1}', () => reason), true);
            for (const option of this.optionElements()) {
                if (option.getAttribute('data-agent') === agent.id) {
                    this.replay(option, 'e-agentselector-shake');
                }
            }
            return;
        }
        if (agent.id === this.value) {
            if (this.mode === 'Select' && this.floating) {
                this.close();
            }
            return;
        }
        const args: AgentChangeEventArgs = { previousAgent: this.value, agent: agent.id, isInteracted: true, cancel: false };
        this.trigger('change', args, (eventArgs: AgentChangeEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed) {
                return;
            }
            this.setProperties({ value: agent.id }, true);
            this.setState({ hasSelection: true });
            this.activeId = agent.id;
            this.feedbackId = agent.id;
            if (this.triggerEl) {
                this.updateTrigger();
            }
            if (this.bodyEl) {
                this.refreshBody();
            }
            this.feedbackId = '';
            this.announce(this.getLocaleString('selected').replace('{0}', () => agent.name || agent.id));
            if (this.mode === 'Delegate') {
                if (this.taskInput) {
                    this.taskInput.focus();
                }
            } else if (this.floating) {
                this.close();
            }
        });
    }

    private renderDetails(): void {
        if (!this.detailsEl) {
            return;
        }
        this.destroyShowMore();
        const agent: AgentOptionModel = this.findAgent(this.activeId) || this.getSelectedAgent();
        const previous: string = this.detailsEl.getAttribute('data-agent') || '';
        const panel: HTMLElement = this.detailsEl;
        if (agent) {
            panel.setAttribute('data-agent', agent.id);
        } else {
            panel.removeAttribute('data-agent');
        }
        const context: PrimitiveTemplateContext = this.detailsTemplate && agent ? {
            data: this.agentData(agent), state: this.templateState(agent, agent.id === this.activeId), actions: this.templateActions(agent)
        } : null;
        this.renderRegion(panel, context ? this.detailsTemplate : null, context, 'detailsTemplate', () => {
            while (panel.firstChild) {
                panel.removeChild(panel.firstChild);
            }
            if (agent) {
                const content: HTMLElement = this.createElement('div', { className: 'e-agentselector-details-content' });
                if (previous && previous !== agent.id) {
                    content.classList.add('e-agentselector-details-enter');
                }
                panel.appendChild(content);
                this.fillDetails(content, agent);
            }
        });
    }

    private fillDetails(panel: HTMLElement, agent: AgentOptionModel): void {
        const head: HTMLElement = this.createElement('div', { className: 'e-agentselector-details-head' });
        const name: HTMLElement = this.createElement('span', { className: 'e-agentselector-details-name' });
        name.textContent = agent.name || agent.id;
        head.appendChild(name);
        if (agent.model) {
            head.appendChild(this.renderMeta(agent));
        }
        panel.appendChild(head);
        if (agent.description) {
            const description: HTMLElement = this.createElement('p', { className: 'e-agentselector-details-description' });
            description.textContent = agent.description;
            panel.appendChild(description);
        }
        if (agent.instructions) {
            this.renderInstructions(panel, agent.instructions);
        }
        const tools: AgentToolModel[] = (agent.tools || []).filter((tool: AgentToolModel) => !!tool && !!tool.name);
        if (tools.length) {
            const list: HTMLElement = this.createElement('div', { className: 'e-agentselector-tools e-agentselector-details-tools' });
            const title: HTMLElement = this.createElement('span', { className: 'e-agentselector-details-title' });
            title.textContent = this.getLocaleString('tools');
            list.appendChild(title);
            for (const tool of tools) {
                const row: HTMLElement = this.createElement('div', { className: 'e-agentselector-tool' });
                const toolName: HTMLElement = this.createElement('code', { className: 'e-agentselector-tool-name' });
                toolName.textContent = tool.name;
                row.appendChild(toolName);
                if (tool.description) {
                    const toolText: HTMLElement = this.createElement('span', { className: 'e-agentselector-tool-description' });
                    toolText.textContent = tool.description;
                    row.appendChild(toolText);
                }
                list.appendChild(row);
            }
            panel.appendChild(list);
        }
        if ((agent.capabilities || []).length) {
            panel.appendChild(this.renderCapabilities(agent.capabilities, 'e-agentselector-capabilities', false));
        }
    }

    private renderInstructions(panel: HTMLElement, text: string): void {
        const lines: number = this.instructionLines();
        const wrap: HTMLElement = this.createElement('div', { className: 'e-agentselector-instructions e-agentselector-details-instructions' });
        const title: HTMLElement = this.createElement('span', { className: 'e-agentselector-details-title' });
        title.textContent = this.getLocaleString('instructions');
        const body: HTMLElement = this.createElement('p', {
            id: this.idPrefix + '_instructions', className: 'e-agentselector-instructions-text',
            attrs: { 'data-expanded': String(this.expandedInstructions) }
        });
        body.textContent = text;
        wrap.appendChild(title);
        wrap.appendChild(body);
        if (text.split('\n').length > lines || text.length > lines * 80) {
            const element: HTMLButtonElement = this.createElement('button', {
                className: 'e-agentselector-show-more e-agentselector-details-more',
                attrs: { type: 'button', 'aria-expanded': String(this.expandedInstructions), 'aria-controls': body.id }
            }) as HTMLButtonElement;
            wrap.appendChild(element);
            this.showMoreButton = new Button({ cssClass: 'e-flat e-small', enableRtl: this.enableRtl,
                content: this.getLocaleString(this.expandedInstructions ? 'showLess' : 'showMore') });
            this.showMoreButton.appendTo(element);
            element.addEventListener('click', () => {
                this.expandedInstructions = !this.expandedInstructions;
                body.setAttribute('data-expanded', String(this.expandedInstructions));
                this.replay(body, 'e-agentselector-text-enter');
                element.setAttribute('aria-expanded', String(this.expandedInstructions));
                this.showMoreButton.content = this.getLocaleString(this.expandedInstructions ? 'showLess' : 'showMore');
                this.showMoreButton.dataBind();
            });
        }
        panel.appendChild(wrap);
    }

    private instructionLines(): number {
        const raw: string = this.detailsEl ? getComputedStyle(this.detailsEl).getPropertyValue('--e-agentselector-details-instructions-lines') : '';
        const value: number = parseInt(raw, 10);
        return value > 0 ? value : 4;
    }

    private buildDelegate(body: HTMLElement): void {
        this.delegateEl = this.createElement('div', { className: 'e-agentselector-delegate' });
        const inputId: string = this.idPrefix + '_task';
        this.taskLabelEl = this.createElement('label', { className: 'e-agentselector-task-label', attrs: { for: inputId } });
        this.taskInput = this.createElement('textarea', { id: inputId, className: 'e-agentselector-task' }) as HTMLTextAreaElement;
        this.taskHintEl = this.createElement('span', { id: this.idPrefix + '_task_hint', className: 'e-agentselector-task-hint' });
        this.delegateButtonEl = this.createElement('button', {
            className: 'e-agentselector-delegate-button', attrs: { type: 'button' }
        }) as HTMLButtonElement;
        this.delegateEl.appendChild(this.taskLabelEl);
        this.delegateEl.appendChild(this.taskInput);
        this.delegateEl.appendChild(this.taskHintEl);
        this.delegateEl.appendChild(this.delegateButtonEl);
        body.appendChild(this.delegateEl);
        this.taskArea = new TextArea({ rows: 3, resizeMode: 'Vertical', floatLabelType: 'Never', cssClass: 'e-agentselector-taskbox', value: this.task, enableRtl: this.enableRtl, locale: this.locale,
            placeholder: this.taskPlaceholder || this.getLocaleString('taskPlaceholder') });
        this.taskArea.appendTo(this.taskInput);
        this.taskInput.setAttribute('aria-describedby', this.taskHintEl.id);
        this.delegateButton = new Button({ isPrimary: true, enableRtl: this.enableRtl, locale: this.locale,
            content: this.getLocaleString('delegate') });
        this.delegateButton.appendTo(this.delegateButtonEl);
        EventHandler.add(this.taskInput, 'input', this.onTaskInput, this);
        EventHandler.add(this.taskInput, 'keydown', this.onTaskKeyDown, this);
        EventHandler.add(this.delegateButtonEl, 'click', this.onDelegateClick, this);
    }

    private updateDelegate(): void {
        const agent: AgentOptionModel = this.getSelectedAgent();
        const delegated: boolean = this.delegateEl.getAttribute('data-delegated') === 'true';
        this.taskLabelEl.textContent = agent ? this.getLocaleString('taskFor').replace('{0}', () => agent.name || agent.id)
            : this.getLocaleString('task');
        this.taskArea.placeholder = this.taskPlaceholder || this.getLocaleString('taskPlaceholder');
        this.taskHintEl.textContent = this.getLocaleString(/Mac|iPhone|iPad/.test(navigator.platform || '') ? 'taskHintMac' : 'taskHint');
        this.delegateButton.content = this.getLocaleString(delegated ? 'delegatedButton' : 'delegate');
        this.delegateButton.disabled = delegated || !canDelegate(agent as AgentOptionLike, this.task, this.requireTask);
        this.taskArea.dataBind();
        this.delegateButton.dataBind();
        const stale: NodeListOf<Element> = this.delegateButtonEl.querySelectorAll('.e-primitive-icon');
        for (let i: number = 0; i < stale.length; i++) {
            stale[i as number].parentNode.removeChild(stale[i as number]);
        }
        const icon: Element = delegated ? renderIcon('', 'check') : renderIcon(this.delegateIconCss, 'arrow-right');
        this.delegateButtonEl.insertBefore(icon, this.delegateButtonEl.firstChild);
    }

    private syncTask(): void {
        if (this.taskArea && this.taskInput.value !== this.task) {
            this.taskInput.value = this.task;
            this.taskArea.value = this.task;
            this.taskArea.dataBind();
        }
        if (this.delegateEl) {
            this.updateDelegate();
        }
    }

    private onTaskInput(): void {
        this.setProperties({ task: this.taskInput.value }, true);
        this.updateDelegate();
    }

    private onTaskKeyDown(e: KeyboardEvent): void {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            this.runDelegate(this.taskInput.value, true);
        }
    }

    private onDelegateClick(): void {
        this.runDelegate(this.taskInput ? this.taskInput.value : this.task, true);
    }

    private runDelegate(task: string, interacted: boolean): void {
        const agent: AgentOptionModel = this.getSelectedAgent();
        if (this.mode !== 'Delegate' || !canDelegate(agent as AgentOptionLike, task, this.requireTask)) {
            return;
        }
        const args: AgentDelegateEventArgs = { agent: agent.id, task: task, isInteracted: interacted, cancel: false };
        this.trigger('delegate', args, (eventArgs: AgentDelegateEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed) {
                return;
            }
            this.setProperties({ task: '' }, true);
            this.announce(this.getLocaleString('delegated').replace('{0}', () => agent.name || agent.id));
            if (this.delegateEl) {
                this.taskInput.value = '';
                this.taskArea.value = '';
                this.taskArea.dataBind();
                this.delegateEl.setAttribute('data-delegated', 'true');
                this.updateDelegate();
                this.clearDelegatedTimer();
                const reduced: boolean = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                if (reduced) {
                    this.finishDelegated();
                } else {
                    this.delegatedTimer = window.setTimeout(() => this.finishDelegated(), DELEGATED_DURATION);
                }
            }
        });
    }

    private finishDelegated(): void {
        this.delegatedTimer = null;
        if (this.isDestroyed) {
            return;
        }
        if (this.delegateEl) {
            this.delegateEl.removeAttribute('data-delegated');
            this.updateDelegate();
        }
        if (this.floating) {
            this.close();
        }
    }

    private clearDelegatedTimer(): void {
        if (this.delegatedTimer) {
            window.clearTimeout(this.delegatedTimer);
            this.delegatedTimer = null;
        }
    }

    private updateChildren(): void {
        const rtl: boolean = !!this.enableRtl;
        const children: { enableRtl: boolean; locale: string; dataBind: Function }[] = [this.taskArea, this.delegateButton, this.searchBox,
            this.showMoreButton, this.rootTip, this.popupTip] as { enableRtl: boolean; locale: string; dataBind: Function }[];
        for (const child of children) {
            if (child) {
                child.enableRtl = rtl;
                child.locale = this.locale;
                child.dataBind();
            }
        }
    }

    private createTip(field: 'rootTip' | 'popupTip', host: HTMLElement): void {
        this.destroyTip(field);
        const tip: Tooltip = new Tooltip({
            target: TOOLTIP_TARGET, opensOn: 'Auto', openDelay: 400, position: 'TopCenter', enableRtl: this.enableRtl, locale: this.locale,
            beforeRender: (args: TooltipEventArgs) => {
                const text: string = this.tipText(args.target);
                if (!text) {
                    args.cancel = true;
                    return;
                }
                const content: HTMLElement = document.createElement('span');
                content.textContent = text;
                tip.content = content;
            }
        });
        tip.appendTo(host);
        if (field === 'rootTip') {
            this.rootTip = tip;
        } else {
            this.popupTip = tip;
        }
    }

    private destroyTip(field: 'rootTip' | 'popupTip'): void {
        const tip: Tooltip = field === 'rootTip' ? this.rootTip : this.popupTip;
        if (tip) {
            tip.destroy();
        }
        if (field === 'rootTip') {
            this.rootTip = null;
        } else {
            this.popupTip = null;
        }
    }

    private tipText(target: HTMLElement): string {
        if (!target) {
            return '';
        }
        if (target.classList.contains('e-agentselector-trigger')) {
            return this.reasonEl ? this.reasonEl.textContent : '';
        }
        if (target.classList.contains('e-agentselector-capability-more')) {
            return target.getAttribute('data-names') || '';
        }
        return target.textContent || '';
    }

    private markTruncated(): void {
        for (const host of [this.bodyEl, this.triggerEl]) {
            if (!host) {
                continue;
            }
            for (const selector of TRUNCATED_PARTS) {
                const parts: NodeListOf<Element> = host.querySelectorAll(selector);
                for (let i: number = 0; i < parts.length; i++) {
                    const part: HTMLElement = parts[i as number] as HTMLElement;
                    if (part.scrollWidth > part.clientWidth) {
                        part.setAttribute('data-truncated', 'true');
                    } else {
                        part.removeAttribute('data-truncated');
                    }
                }
            }
        }
    }

    private watchTouch(): void {
        if (typeof window.matchMedia !== 'function') {
            return;
        }
        this.coarse = window.matchMedia('(pointer: coarse)');
        if (this.coarse.addEventListener) {
            this.coarse.addEventListener('change', this.applyTouch);
        }
    }

    private unwatchTouch(): void {
        if (this.coarse && this.coarse.removeEventListener) {
            this.coarse.removeEventListener('change', this.applyTouch);
        }
        this.coarse = null;
    }

    private applyTouch: () => void = (): void => {
        const touch: string = this.coarse && this.coarse.matches ? 'true' : 'false';
        this.element.setAttribute('data-touch', touch);
        if (this.popupEl) {
            this.popupEl.setAttribute('data-touch', touch);
        }
    };

    private startSizing(host: HTMLElement): void {
        this.stopSizing();
        this.sizeHost = host;
        this.applyTouch();
        this.measure();
        const observer: { new (callback: () => void): SizeObserver } = (window as unknown as {
            ResizeObserver: { new (callback: () => void): SizeObserver }
        }).ResizeObserver;
        if (observer) {
            this.resizeObserver = new observer(() => {
                if (this.sizeFrame) {
                    return;
                }
                this.sizeFrame = window.requestAnimationFrame(() => {
                    this.sizeFrame = 0;
                    this.measure();
                });
            });
            this.resizeObserver.observe(host);
        }
    }

    private stopSizing(): void {
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        if (this.sizeFrame) {
            window.cancelAnimationFrame(this.sizeFrame);
            this.sizeFrame = 0;
        }
        this.sizeHost = null;
    }

    private tokenPixels(name: string, fallback: number): number {
        const raw: string = this.sizeHost ? getComputedStyle(this.sizeHost).getPropertyValue(name) : '';
        const value: number = parseFloat(raw);
        return value > 0 ? value : fallback;
    }

    private measure(): void {
        const host: HTMLElement = this.sizeHost;
        if (!host || this.isDestroyed) {
            return;
        }
        const width: number = host.clientWidth;
        if (!width) {
            return;
        }
        let name: string = 'medium';
        if (width >= this.tokenPixels('--e-agentselector-details-min-width', 560)) {
            name = 'wide';
        } else if (width < this.tokenPixels('--e-agentselector-compact-width', 360)) {
            name = 'compact';
        }
        const flipped: boolean = (name === 'compact') !== (this.sizeName === 'compact');
        this.sizeName = name;
        this.setState({ size: name });
        if (this.popupEl) {
            this.popupEl.setAttribute('data-size', name);
        }
        if (this.bodyEl) {
            if (name === 'wide' && this.showDetails) {
                this.bodyEl.setAttribute('data-details', 'beside');
            } else {
                this.bodyEl.removeAttribute('data-details');
            }
        }
        if (flipped && this.bodyEl && this.listEl) {
            this.refreshBody();
        }
        this.markTruncated();
    }
}
