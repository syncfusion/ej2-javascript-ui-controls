// eslint-disable-next-line @typescript-eslint/triple-slash-reference
///<reference path='../common/base-model.d.ts'/>
import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Collection, ChildProperty } from '@syncfusion/ej2-base';
import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';
import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';
import { FloatingMode, FloatingHandle, FloatingCloseReason, openFloating } from '../common/floating';
import { renderIcon, PrimitiveIconName } from '../common/icons';
import { normalizeUrl } from '../common/url';
import { RestrictedModelsMode, ModelCapabilityLike, ModelOptionLike, modelInitial, visibleModels, resolveModelThinking } from './core';
import { modelSecondLine, modelMeta, modelCapabilityName, isModelLocked } from './core';
import { modelGroups, modelProfileDescription, ModelGroup, modelProviderName } from './core';
import { ModelSelectorPrimitiveModel, ModelOptionModel, ModelProviderModel, ModelProfileModel } from './model-selector-model';

/**
 * Arguments of the `change` event, raised before the selected model, thinking level or profile changes.
 */
export interface ModelChangeEventArgs {
    /**
     * The id of the model selected before the change.
     */
    previousModel: string;
    /**
     * The id of the model to select.
     */
    model: string;
    /**
     * The thinking level selected before the change.
     */
    previousThinking: string;
    /**
     * The thinking level to select; empty when the model has no levels.
     */
    thinking: string;
    /**
     * The id of the profile to select; empty when a model was chosen directly.
     */
    profile: string;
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
 * Arguments of the `thinkingChange` event, raised before the thinking level changes.
 */
export interface ModelThinkingEventArgs {
    /**
     * The id of the selected model.
     */
    model: string;
    /**
     * The thinking level before the change.
     */
    previousThinking: string;
    /**
     * The thinking level to select.
     */
    thinking: string;
    /**
     * Set to `true` to keep the current level.
     */
    cancel: boolean;
}

/**
 * Arguments of the `lockedSelect` event, raised when the user selects a locked model or a profile whose model is
 * locked or missing.
 */
export interface ModelLockedEventArgs {
    /**
     * The id of the locked model.
     */
    model: string;
    /**
     * The reason the model is locked.
     */
    reason: string;
}

/**
 * Arguments of the `beforeOpen` event, raised before the list opens.
 */
export interface ModelBeforeOpenEventArgs {
    /**
     * Set to `true` to keep the list closed.
     */
    cancel: boolean;
}

interface OptionEntry {
    model?: ModelOptionModel;
    profile?: ModelProfileModel;
}

const COUNT_DELAY: number = 300;

const CAPABILITIES: { [name: string]: { key: string; icon: PrimitiveIconName } } = {
    'vision': { key: 'capability.vision', icon: 'eye' },
    'tools': { key: 'capability.tools', icon: 'tool' },
    'reasoning': { key: 'capability.reasoning', icon: 'bulb' },
    'files': { key: 'capability.files', icon: 'file' },
    'web search': { key: 'capability.webSearch', icon: 'globe' },
    'code': { key: 'capability.code', icon: 'code' }
};

/**
 * A model provider. Providers give models a group name, a filter chip and a shared icon.
 */
export class ModelProvider extends ChildProperty<ModelProvider> {
    /**
     * The provider id, matched by `ModelOption.provider` (for example `anthropic`).
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * The display name (for example `Anthropic`).
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * CSS classes of the provider icon.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * URL of the provider icon image. Only safe http(s) URLs are used.
     *
     * @default ''
     */
    @Property('')
    public iconUrl: string;
}

/**
 * A model the user can choose.
 */
export class ModelOption extends ChildProperty<ModelOption> {
    /**
     * The model id: the value the application sends to its server.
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
     * The provider: a `ModelProvider.id`, or a display name when no providers are given.
     *
     * @default ''
     */
    @Property('')
    public provider: string;

    /**
     * CSS classes of the model icon. Overrides the provider icon.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * URL of the model icon image. Only safe http(s) URLs are used.
     *
     * @default ''
     */
    @Property('')
    public iconUrl: string;

    /**
     * The description, shown as the second line when `showDescription` is true.
     *
     * @default ''
     */
    @Property('')
    public description: string;

    /**
     * The second line used when there is no description (for example `200K context window`).
     *
     * @default ''
     */
    @Property('')
    public info: string;

    /**
     * The context window (for example `1M`), shown in the meta.
     *
     * @default ''
     */
    @Property('')
    public contextWindow: string;

    /**
     * The price (for example `$3 / $15`), shown in the meta.
     *
     * @default ''
     */
    @Property('')
    public price: string;

    /**
     * Free meta text. When set, it replaces the context window and price.
     *
     * @default ''
     */
    @Property('')
    public meta: string;

    /**
     * The capabilities: names (for example `Vision`) or `{ name, iconCss }` objects.
     *
     * @default []
     */
    @Property([])
    public capabilities: ModelCapabilityLike[];

    /**
     * The supported thinking levels, lowest first (for example `['Low', 'Med', 'High']`). Empty means the model has no
     * thinking levels.
     *
     * @default []
     */
    @Property([])
    public thinkingLevels: string[];

    /**
     * The thinking level used when neither the current nor the last chosen level is supported.
     *
     * @default ''
     */
    @Property('')
    public defaultThinking: string;

    /**
     * The reason the model is locked (for example `Sign in to use`). A non-empty value locks the model.
     *
     * @default ''
     */
    @Property('')
    public lockedReason: string;

    /**
     * Never shows the model.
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
 * An execution profile: a named model and thinking level.
 */
export class ModelProfile extends ChildProperty<ModelProfile> {
    /**
     * The profile id.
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
     * The description. When empty, "{model name} · {thinking}" is shown.
     *
     * @default ''
     */
    @Property('')
    public description: string;

    /**
     * CSS classes of the profile icon.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * The id of the model the profile selects.
     *
     * @default ''
     */
    @Property('')
    public model: string;

    /**
     * The thinking level the profile selects.
     *
     * @default ''
     */
    @Property('')
    public thinking: string;
}

/**
 * The ModelSelector primitive lets the user choose the AI model, its thinking level and, optionally, an execution
 * profile. It is a controlled control: every choice raises an event that can be cancelled, and the application owns the model
 * list and the lock policy.
 * ```html
 * <div id="model"></div>
 * ```
 * ```typescript
 * <script>
 *   var selector = new ModelSelectorPrimitive({ models: [{ id: 'a', name: 'Model A' }], value: 'a' });
 *   selector.appendTo('#model');
 * </script>
 * ```
 */
@NotifyPropertyChanges
export class ModelSelectorPrimitive extends PrimitiveBase implements INotifyPropertyChanged {
    /**
     * The models the user can choose from.
     *
     * @default []
     */
    @Collection<ModelOptionModel>([], ModelOption)
    public models: ModelOptionModel[];

    /**
     * The providers, used for group names, filter chips and shared icons.
     *
     * @default []
     */
    @Collection<ModelProviderModel>([], ModelProvider)
    public providers: ModelProviderModel[];

    /**
     * The execution profiles, shown as a group at the top of the list.
     *
     * @default []
     */
    @Collection<ModelProfileModel>([], ModelProfile)
    public profiles: ModelProfileModel[];

    /**
     * The id of the selected model.
     *
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * The selected thinking level.
     *
     * @default ''
     */
    @Property('')
    public thinking: string;

    /**
     * The id of the selected profile; empty when none is selected.
     *
     * @default ''
     */
    @Property('')
    public profile: string;

    /**
     * How locked models are shown: dimmed with their reason (`Disable`) or not at all (`Hide`).
     *
     * @isenumeration true
     * @default 'Disable'
     * @asptype RestrictedModelsMode
     */
    @Property('Disable')
    public restrictedModels: RestrictedModelsMode;

    /**
     * Shows a search box at the top of the list.
     *
     * @default false
     */
    @Property(false)
    public searchable: boolean;

    /**
     * Groups the models by provider.
     *
     * @default false
     */
    @Property(false)
    public groupByProvider: boolean;

    /**
     * Shows one filter chip per provider.
     *
     * @default false
     */
    @Property(false)
    public showProviderFilter: boolean;

    /**
     * Shows each model's description as its second line.
     *
     * @default true
     */
    @Property(true)
    public showDescription: boolean;

    /**
     * Shows each model's meta (context window and price).
     *
     * @default true
     */
    @Property(true)
    public showMeta: boolean;

    /**
     * Shows each model's capability tags.
     *
     * @default true
     */
    @Property(true)
    public showCapabilities: boolean;

    /**
     * Shows the Thinking row at the bottom of the list.
     *
     * @default true
     */
    @Property(true)
    public showThinking: boolean;

    /**
     * Shows the selected thinking level on the trigger.
     *
     * @default true
     */
    @Property(true)
    public showThinkingOnTrigger: boolean;

    /**
     * The trigger text when no model is selected. When empty, the localized "Select a model" is shown.
     *
     * @default ''
     */
    @Property('')
    public placeholder: string;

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
     * The width of the list (for example `400px`). When empty, the `--e-modelselector-popup-width` token is used.
     *
     * @default ''
     */
    @Property('')
    public popupWidth: string;

    /**
     * CSS classes of capability icons by capability name (for example `{ Audio: 'e-icons e-audio' }`). A name that is
     * not listed uses its built-in icon, or a dot.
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
     * Template of each model item's content. Receives `{ data, state, actions }`.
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
     * Template of each profile item's content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public profileTemplate: string | Function;

    /**
     * Template shown when no model matches the search or filter. Receives `{ data, state, actions }`.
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
     * Triggers when the ModelSelector is created.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Object>;

    /**
     * Triggers before the selected model, thinking level or profile changes. Set `cancel` to keep the selection.
     *
     * @event change
     */
    @Event()
    public change: EmitType<ModelChangeEventArgs>;

    /**
     * Triggers before the thinking level changes from the Thinking row. Set `cancel` to keep the level.
     *
     * @event thinkingChange
     */
    @Event()
    public thinkingChange: EmitType<ModelThinkingEventArgs>;

    /**
     * Triggers when the user selects a locked model, or a profile whose model is locked or missing.
     *
     * @event lockedSelect
     */
    @Event()
    public lockedSelect: EmitType<ModelLockedEventArgs>;

    /**
     * Triggers before the list opens. Set `cancel` to keep it closed.
     *
     * @event beforeOpen
     */
    @Event()
    public beforeOpen: EmitType<ModelBeforeOpenEventArgs>;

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
    private triggerIcon: HTMLElement;
    private triggerName: HTMLElement;
    private triggerThinking: HTMLElement;
    private triggerChevron: HTMLElement;
    private popupEl: HTMLElement;
    private listEl: HTMLElement;
    private floating: FloatingHandle;
    private opening: boolean;
    private thinkingRowEl: HTMLElement;
    private optionModels: ModelOptionModel[];
    private lastThinking: string;
    private searchEl: HTMLInputElement;
    private chipsEl: HTMLElement;
    private emptyEl: HTMLElement;
    private query: string;
    private providerFilter: string;
    private optionEntries: OptionEntry[];
    private countTimer: number;
    private activeIndex: number;
    private profileShown: boolean;
    private renderIndex: number;
    private destroying: boolean;

    /**
     * Constructor for creating the ModelSelector primitive.
     *
     * @param {ModelSelectorPrimitiveModel} options - The ModelSelector model.
     * @param {string | HTMLElement} element - The element or selector to render the ModelSelector on.
     */
    public constructor(options?: ModelSelectorPrimitiveModel, element?: string | HTMLElement) {
        super(options, element);
    }

    /**
     * Opens the list: raises `beforeOpen` and, unless it is cancelled, opens the list through the shared
     * floating surface (a popover, or a bottom sheet on phones) and raises `opened`. Does nothing while `disabled` or
     * when the list is already open.
     *
     * @returns {void}
     */
    public open(): void {
        if (this.disabled || this.floating || this.opening || !this.triggerEl) {
            return;
        }
        this.opening = true;
        const args: ModelBeforeOpenEventArgs = { cancel: false };
        this.trigger('beforeOpen', args, (eventArgs: ModelBeforeOpenEventArgs) => {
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
        if (this.floating) {
            this.floating.close('Api');
        }
    }

    /**
     * Returns the selected model.
     *
     * @returns {ModelOptionModel} The model whose id equals `value`, or `null`.
     */
    public getSelectedModel(): ModelOptionModel {
        const models: ModelOptionModel[] = this.models || [];
        for (let i: number = 0; i < models.length; i++) {
            if (models[i as number] && models[i as number].id === this.value) {
                return models[i as number];
            }
        }
        return null;
    }

    /**
     * Returns the component name.
     *
     * @returns {string} `modelselector`.
     * @private
     */
    protected getComponentName(): string {
        return 'modelselector';
    }

    /**
     * Returns the persisted state: `value`, `thinking` and `profile`.
     *
     * @returns {string} The persisted data.
     * @private
     */
    protected getPersistData(): string {
        return this.addOnPersist(['value', 'thinking', 'profile']);
    }

    /**
     * Returns the default English strings of the `modelselector` L10n namespace.
     *
     * @returns {Object} The strings by key.
     * @private
     */
    protected defaultLocale(): { [key: string]: string } {
        return {
            selectModel: 'Select a model',
            modelLabel: 'Model: {0}',
            thinkingLabel: ', thinking {0}',
            thinking: 'Thinking',
            profiles: 'Profiles',
            models: 'Models',
            searchPlaceholder: 'Search models',
            noMatches: 'No models found',
            modelsCount: '{0} models',
            modelNotAvailable: 'Model not available',
            filterBy: 'Filter by provider',
            'capability.vision': 'Vision',
            'capability.tools': 'Tools',
            'capability.reasoning': 'Reasoning',
            'capability.files': 'Files',
            'capability.webSearch': 'Web search',
            'capability.code': 'Code'
        };
    }

    /**
     * Renders the trigger: a combobox button with the selected model's icon, name, thinking level and a chevron.
     *
     * @returns {void}
     * @private
     */
    protected render(): void {
        this.idPrefix = this.element.id || getUniqueID('e-modelselector');
        this.lastThinking = this.thinking || '';
        this.optionModels = [];
        this.optionEntries = [];
        this.query = this.providerFilter = '';
        this.countTimer = null;
        this.activeIndex = -1;
        this.triggerEl = this.createElement('button', {
            className: 'e-modelselector-trigger',
            attrs: { type: 'button', role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': 'false',
                'aria-controls': this.idPrefix + '_list' }
        }) as HTMLButtonElement;
        this.triggerIcon = this.createElement('span', { className: 'e-modelselector-trigger-icon', attrs: { 'aria-hidden': 'true' } });
        this.triggerName = this.createElement('span', { className: 'e-modelselector-trigger-name' });
        this.triggerThinking = this.createElement('span', { className: 'e-modelselector-trigger-thinking' });
        this.triggerChevron = this.createElement('span', { className: 'e-modelselector-chevron', attrs: { 'aria-hidden': 'true' } });
        this.triggerChevron.appendChild(renderIcon('', 'chevron'));
        this.triggerEl.appendChild(this.triggerIcon);
        this.triggerEl.appendChild(this.triggerName);
        this.triggerEl.appendChild(this.triggerThinking);
        this.triggerEl.appendChild(this.triggerChevron);
        this.element.appendChild(this.triggerEl);
        EventHandler.add(this.triggerEl, 'click', this.onTriggerClick, this);
        EventHandler.add(this.triggerEl, 'keydown', this.onTriggerKeyDown, this);
        const live: Element = this.element.querySelector('.e-primitive-live');
        if (live) {
            live.classList.add('e-modelselector-live');
        }
        this.updateTrigger();
    }

    /**
     * Applies property changes.
     *
     * @param {ModelSelectorPrimitiveModel} newProp - The new values.
     * @param {ModelSelectorPrimitiveModel} oldProp - The old values.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: ModelSelectorPrimitiveModel, oldProp: ModelSelectorPrimitiveModel): void {
        super.onPropertyChanged(newProp, oldProp);
        let trigger: boolean = false;
        let list: boolean = false;
        let chips: boolean = false;
        for (const prop of Object.keys(newProp)) {
            switch (prop) {
            case 'models':
            case 'providers':
                trigger = list = chips = true;
                break;
            case 'value':
            case 'thinking':
            case 'triggerTemplate':
                trigger = list = true;
                break;
            case 'placeholder':
            case 'disabled':
            case 'showThinkingOnTrigger':
                trigger = true;
                break;
            case 'locale':
                this.applyLocale();
                trigger = list = true;
                break;
            case 'restrictedModels':
                list = chips = true;
                break;
            case 'profiles':
            case 'profile':
            case 'showDescription':
            case 'showMeta':
            case 'showCapabilities':
            case 'showThinking':
            case 'groupByProvider':
            case 'capabilityIconCss':
            case 'checkIconCss':
            case 'lockIconCss':
            case 'itemTemplate':
            case 'profileTemplate':
            case 'emptyTemplate':
                list = true;
                break;
            case 'enableRtl':
                if (this.floating) {
                    this.floating.element.classList.toggle('e-rtl', !!this.enableRtl);
                }
                break;
            case 'cssClass':
                if (this.floating) {
                    this.swapSurfaceClasses(oldProp.cssClass, newProp.cssClass);
                }
                break;
            case 'searchable':
            case 'showProviderFilter':
            case 'popupMode':
            case 'popupContainer':
            case 'popupWidth':
                // Read when the list opens next.
                break;
            }
        }
        if (this.disabled && this.floating) {
            this.close();
        }
        if (this.popupEl && (list || trigger)) {
            const restoreFocus: () => void = this.captureFocus();
            if (chips && this.chipsEl) {
                this.renderChips();
            }
            this.refreshResults(false);
            restoreFocus();
        } else if (trigger || list) {
            this.updateTrigger();
        }
    }

    /**
     * Destroys the ModelSelector and removes everything it added to the host.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.destroying = true;
        if (this.floating) {
            this.floating.close('Api');
        }
        this.clearCountTimer();
        if (this.triggerEl) {
            EventHandler.remove(this.triggerEl, 'click', this.onTriggerClick);
            EventHandler.remove(this.triggerEl, 'keydown', this.onTriggerKeyDown);
            if (this.triggerEl.parentNode) {
                this.triggerEl.parentNode.removeChild(this.triggerEl);
            }
        }
        this.triggerEl = this.triggerIcon = this.triggerName = this.triggerThinking = this.triggerChevron = null;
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

    /**
     * Records which Thinking level or provider chip has focus, so a live re-render can move focus to its replacement
     * (or to the list when it no longer exists) instead of losing it to the document body.
     *
     * @returns {Function} Restores the focus.
     */
    private captureFocus(): () => void {
        const focused: HTMLElement = document.activeElement as HTMLElement;
        if (!this.popupEl || !focused || !this.popupEl.contains(focused) || focused === this.listEl || focused === this.searchEl) {
            return (): void => { /* focus stays on an element that is not re-rendered */ };
        }
        const level: string = focused.classList.contains('e-modelselector-level') ? focused.getAttribute('data-level') : null;
        const provider: string = focused.classList.contains('e-modelselector-chip') ? focused.getAttribute('data-provider') : null;
        return (): void => {
            if (!this.popupEl || this.popupEl.contains(document.activeElement)) {
                return;
            }
            const scope: HTMLElement = level !== null ? this.thinkingRowEl : (provider !== null ? this.chipsEl : null);
            const attribute: string = level !== null ? 'data-level' : 'data-provider';
            const candidates: HTMLElement[] = scope ? Array.prototype.slice.call(scope.querySelectorAll('[' + attribute + ']')) : [];
            const wanted: string = level !== null ? level : provider;
            const match: HTMLElement = candidates.filter((candidate: HTMLElement) => candidate.getAttribute(attribute) === wanted)[0];
            (match || this.listEl).focus();
        };
    }

    private applyLocale(): void {
        if (!this.popupEl) {
            return;
        }
        const models: string = this.getLocaleString('models');
        this.listEl.setAttribute('aria-label', models);
        if (this.floating) {
            this.floating.element.setAttribute('aria-label', models);
        }
        if (this.searchEl) {
            this.searchEl.setAttribute('placeholder', this.getLocaleString('searchPlaceholder'));
            this.searchEl.setAttribute('aria-label', this.getLocaleString('searchPlaceholder'));
        }
        if (this.chipsEl) {
            this.chipsEl.setAttribute('aria-label', this.getLocaleString('filterBy'));
        }
    }

    private onTriggerClick(): void {
        if (this.floating) {
            this.close();
        } else {
            this.open();
        }
    }

    private showPopup(): void {
        this.popupEl = this.createElement('div', { className: 'e-modelselector-popup' });
        this.listEl = this.createElement('div', {
            id: this.idPrefix + '_list',
            className: 'e-modelselector-list',
            attrs: { role: 'listbox', tabindex: '0', 'aria-label': this.getLocaleString('models') }
        });
        this.query = '';
        this.providerFilter = '';
        if (this.searchable) {
            this.searchEl = this.createElement('input', {
                className: 'e-modelselector-search',
                attrs: { type: 'text', role: 'searchbox', autocomplete: 'off', 'aria-controls': this.idPrefix + '_list',
                    placeholder: this.getLocaleString('searchPlaceholder'), 'aria-label': this.getLocaleString('searchPlaceholder') }
            }) as HTMLInputElement;
            this.popupEl.appendChild(this.searchEl);
            EventHandler.add(this.searchEl, 'input', this.onSearchInput, this);
        }
        if (this.showProviderFilter) {
            this.renderChips();
        }
        this.popupEl.appendChild(this.listEl);
        this.emptyEl = this.createElement('div', { className: 'e-modelselector-empty' });
        this.popupEl.appendChild(this.emptyEl);
        this.activeIndex = -1;
        this.renderList(true);
        this.renderThinkingRow();
        EventHandler.add(this.popupEl, 'click', this.onPopupClick, this);
        EventHandler.add(this.popupEl, 'keydown', this.onPopupKeyDown, this);
        this.floating = openFloating({
            anchor: this.triggerEl,
            content: this.popupEl,
            label: this.getLocaleString('models'),
            mode: this.popupMode,
            container: this.popupContainer,
            width: this.popupWidth || undefined,
            cssClass: ('e-modelselector-floating ' + (this.cssClass || '')).trim(),
            rtl: this.enableRtl,
            onClose: (reason: FloatingCloseReason) => this.onPopupClosed(reason)
        });
        this.triggerEl.setAttribute('aria-expanded', 'true');
        this.setState({ open: true });
        (this.searchEl || this.listEl).focus();
        if (this.activeIndex !== -1) {
            this.setActive(this.activeIndex, true);
        }
        this.trigger('opened', {});
    }

    private onPopupClosed(reason: FloatingCloseReason): void {
        this.floating = null;
        if (this.popupEl) {
            EventHandler.remove(this.popupEl, 'click', this.onPopupClick);
            EventHandler.remove(this.popupEl, 'keydown', this.onPopupKeyDown);
        }
        if (this.searchEl) {
            EventHandler.remove(this.searchEl, 'input', this.onSearchInput);
        }
        this.clearCountTimer();
        this.popupEl = this.listEl = this.thinkingRowEl = this.searchEl = this.chipsEl = this.emptyEl = null;
        this.optionModels = [];
        this.optionEntries = [];
        this.query = this.providerFilter = '';
        this.activeIndex = -1;
        this.clearRegions();
        if (this.triggerEl) {
            this.triggerEl.setAttribute('aria-expanded', 'false');
            if (!this.destroying) {
                this.updateTrigger();
            }
        }
        if (!this.isDestroyed && !this.destroying) {
            this.setState({ open: null });
            this.trigger('closed', { reason: reason });
        }
    }

    private updateTrigger(): void {
        if (!this.triggerEl) {
            return;
        }
        const model: ModelOptionModel = this.getSelectedModel();
        const name: string = model ? (model.name || model.id || '') : '';
        const levels: string[] = (model && model.thinkingLevels) || [];
        const level: string = this.thinking && levels.indexOf(this.thinking) !== -1 ? this.thinking : '';
        const placeholder: string = this.placeholder || this.getLocaleString('selectModel');
        this.triggerEl.disabled = !!this.disabled;
        const hasThinking: boolean = this.showThinking && visibleModels(this.models as ModelOptionLike[], this.restrictedModels, '', '',
                                                                        this.providers)
            .some((item: ModelOptionLike) => !!(item.thinkingLevels && item.thinkingLevels.length));
        this.setState({ hasThinking: hasThinking || null });
        let label: string = model ? this.getLocaleString('modelLabel').replace('{0}', () => name) : placeholder;
        if (level) {
            label += this.getLocaleString('thinkingLabel').replace('{0}', () => level);
        }
        this.triggerEl.setAttribute('aria-label', label);
        if (model) {
            this.triggerEl.removeAttribute('data-placeholder');
        } else {
            this.triggerEl.setAttribute('data-placeholder', 'true');
        }
        if (model && model.lockedReason) {
            this.triggerEl.setAttribute('data-locked', 'true');
            this.triggerEl.setAttribute('title', model.lockedReason);
        } else {
            this.triggerEl.removeAttribute('data-locked');
            this.triggerEl.removeAttribute('title');
        }
        const data: { [key: string]: Object } = model ? this.modelData(model) : {};
        data.thinking = level;
        const context: PrimitiveTemplateContext = this.triggerTemplate ? {
            data: data,
            state: { selected: !!model, locked: isModelLocked(model), active: false, open: !!this.popupEl, thinking: level },
            actions: this.templateActions(null)
        } : null;
        this.renderRegion(this.triggerEl, this.triggerTemplate, context, 'triggerTemplate', () => {
            this.fillTrigger(model, model ? name : placeholder, level);
        });
    }

    private fillTrigger(model: ModelOptionModel, text: string, level: string): void {
        for (const part of [this.triggerIcon, this.triggerName, this.triggerThinking, this.triggerChevron]) {
            if (part.parentNode !== this.triggerEl) {
                this.triggerEl.appendChild(part);
            }
        }
        this.triggerName.textContent = text;
        this.triggerThinking.textContent = this.showThinkingOnTrigger ? level : '';
        this.triggerThinking.hidden = !this.showThinkingOnTrigger || !level;
        while (this.triggerIcon.firstChild) {
            this.triggerIcon.removeChild(this.triggerIcon.firstChild);
        }
        if (model) {
            this.triggerIcon.appendChild(this.renderModelIcon(model));
        }
        this.triggerIcon.hidden = !model;
    }

    private modelData(model: ModelOptionModel): { [key: string]: Object } {
        const provider: ModelProviderModel = this.findProvider(model.provider);
        return {
            id: model.id, name: model.name, provider: model.provider, providerName: modelProviderName(model.provider, this.providers),
            providerData: provider ? { id: provider.id, name: provider.name, iconCss: provider.iconCss, iconUrl: provider.iconUrl } : null,
            iconCss: model.iconCss, iconUrl: model.iconUrl, description: model.description, info: model.info,
            contextWindow: model.contextWindow, price: model.price, meta: modelMeta(model),
            capabilities: (model.capabilities || []).map((capability: ModelCapabilityLike) => modelCapabilityName(capability)),
            thinkingLevels: (model.thinkingLevels || []).slice(), defaultThinking: model.defaultThinking,
            lockedReason: model.lockedReason, keywords: (model.keywords || []).slice()
        };
    }

    private templateActions(entry: OptionEntry): { [name: string]: Function } {
        return {
            select: (id?: string): void => {
                const target: OptionEntry = typeof id === 'string' ? { model: this.findModel(id) } : entry;
                if (target && target.profile) {
                    this.selectProfile(target.profile);
                } else if (target && target.model) {
                    this.selectModel(target.model);
                }
            },
            open: (): void => this.open(),
            close: (): void => this.close(),
            setThinking: (level: string): void => this.setThinkingLevel(level)
        };
    }

    private entryContext(entry: OptionEntry, index: number, locked: boolean, selected: boolean): PrimitiveTemplateContext {
        let data: { [key: string]: Object };
        if (entry.profile) {
            const model: ModelOptionModel = this.findModel(entry.profile.model);
            data = {
                id: entry.profile.id, name: entry.profile.name, iconCss: entry.profile.iconCss, model: entry.profile.model,
                thinking: entry.profile.thinking, description: modelProfileDescription(entry.profile, this.models as ModelOptionLike[]),
                modelData: model ? this.modelData(model) : null
            };
        } else {
            data = this.modelData(entry.model);
        }
        return {
            data: data,
            state: { selected: selected, locked: locked, active: index === this.activeIndex, open: true, thinking: this.thinking },
            actions: this.templateActions(entry)
        };
    }

    private findProvider(id: string): ModelProviderModel {
        const providers: ModelProviderModel[] = this.providers || [];
        for (let i: number = 0; i < providers.length; i++) {
            if (providers[i as number] && providers[i as number].id === id) {
                return providers[i as number];
            }
        }
        return null;
    }

    private getVisibleModels(): ModelOptionModel[] {
        return visibleModels(this.models as ModelOptionLike[], this.restrictedModels, this.query, this.providerFilter,
                             this.providers) as ModelOptionModel[];
    }

    private renderList(initial?: boolean): void {
        const previous: string = this.entryKey(this.optionEntries[this.activeIndex]);
        this.clearRegions();
        while (this.listEl.firstChild) {
            this.listEl.removeChild(this.listEl.firstChild);
        }
        this.optionModels = this.getVisibleModels();
        const profiles: ModelProfileModel[] = !this.query && !this.providerFilter ? (this.profiles || []).filter(
            (profile: ModelProfileModel) => !!profile) : [];
        const grouped: ModelGroup[] = this.groupByProvider ? modelGroups(this.optionModels as ModelOptionLike[], this.providers) : null;
        let ordered: ModelOptionModel[] = this.optionModels;
        if (grouped) {
            ordered = [];
            for (const group of grouped) {
                ordered = ordered.concat(group.models as ModelOptionModel[]);
            }
        }
        this.profileShown = !!this.profile && profiles.some((profile: ModelProfileModel) => profile.id === this.profile);
        this.optionEntries = profiles.map((profile: ModelProfileModel) => ({ profile: profile } as OptionEntry))
            .concat(ordered.map((model: ModelOptionModel) => ({ model: model } as OptionEntry)));
        this.activeIndex = this.pickActive(previous, initial);
        this.renderIndex = 0;
        if (profiles.length) {
            const profileGroup: HTMLElement = this.renderGroup(this.listEl, 'profiles', this.getLocaleString('profiles'));
            for (const profile of profiles) {
                profileGroup.appendChild(this.renderProfileItem(profile, this.renderIndex++));
            }
        }
        if (grouped) {
            if (profiles.length) {
                this.renderHeader(this.listEl, 'models', this.getLocaleString('models'));
            }
            grouped.forEach((group: ModelGroup, index: number) => {
                this.appendModels(this.renderGroup(this.listEl, 'group_' + index, group.name), group.models as ModelOptionModel[]);
            });
        } else {
            this.appendModels(profiles.length ? this.renderGroup(this.listEl, 'models', this.getLocaleString('models')) : this.listEl,
                              this.optionModels);
        }
        const empty: boolean = !this.optionEntries.length;
        this.emptyEl.hidden = !empty;
        const emptyContext: PrimitiveTemplateContext = empty && this.emptyTemplate ? {
            data: { query: this.query, provider: this.providerFilter }, state: { open: true, thinking: this.thinking },
            actions: this.templateActions(null)
        } : null;
        this.renderRegion(this.emptyEl, empty ? this.emptyTemplate : null, emptyContext, 'emptyTemplate', () => {
            this.emptyEl.textContent = empty ? this.getLocaleString('noMatches') : '';
        });
        this.setActive(this.activeIndex, false);
        if (this.triggerTemplate) {
            this.updateTrigger();
        }
    }

    private entryKey(entry: OptionEntry): string {
        if (!entry) {
            return null;
        }
        return entry.profile ? 'p:' + entry.profile.id : 'm:' + entry.model.id;
    }

    private pickActive(previous: string, initial: boolean): number {
        let index: number = -1;
        const keys: string[] = this.optionEntries.map((entry: OptionEntry) => this.entryKey(entry));
        if (previous !== null && !initial) {
            index = keys.indexOf(previous);
        }
        if (index === -1 && initial) {
            index = this.profile ? keys.indexOf('p:' + this.profile) : -1;
            index = index === -1 ? keys.indexOf('m:' + this.value) : index;
        }
        return keys.length ? Math.max(0, index) : -1;
    }

    private isModelSelected(model: ModelOptionModel): boolean {
        return !!this.value && model.id === this.value && !this.profileShown;
    }

    private rerenderOption(option: HTMLElement, index: number): void {
        const entry: OptionEntry = this.optionEntries[index as number];
        if (!option || !entry) {
            return;
        }
        if (entry.model && this.itemTemplate) {
            const model: ModelOptionModel = entry.model;
            const locked: boolean = isModelLocked(model);
            const selected: boolean = this.isModelSelected(model);
            this.renderRegion(option, this.itemTemplate, this.entryContext(entry, index, locked, selected), 'itemTemplate',
                              () => this.fillItem(option, model, locked, selected));
        } else if (entry.profile && this.profileTemplate) {
            const reason: string = this.profileLockReason(entry.profile);
            this.renderRegion(option, this.profileTemplate, this.entryContext(entry, index, !!reason, this.profile === entry.profile.id),
                              'profileTemplate', null);
        }
    }

    private getOptions(): HTMLElement[] {
        return this.listEl ? Array.prototype.slice.call(this.listEl.querySelectorAll('[role="option"]')) : [];
    }

    private setActive(index: number, scroll: boolean): void {
        const options: HTMLElement[] = this.getOptions();
        const previous: number = this.activeIndex;
        if (options[previous as number]) {
            options[previous as number].removeAttribute('data-active');
        }
        this.activeIndex = options.length ? Math.max(0, Math.min(options.length - 1, index)) : -1;
        const active: HTMLElement = options[this.activeIndex];
        if (previous !== this.activeIndex && (this.itemTemplate || this.profileTemplate)) {
            this.rerenderOption(options[previous as number], previous);
            this.rerenderOption(active, this.activeIndex);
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
        if (active) {
            active.setAttribute('data-active', 'true');
            if (scroll && typeof active.scrollIntoView === 'function') {
                active.scrollIntoView({ block: 'nearest' });
            }
        }
    }

    private appendModels(parent: HTMLElement, models: ModelOptionModel[]): void {
        for (const model of models) {
            parent.appendChild(this.renderItem(model, this.renderIndex++));
        }
    }

    private renderHeader(parent: HTMLElement, key: string, text: string): HTMLElement {
        const header: HTMLElement = this.createElement('div', {
            id: this.idPrefix + '_' + key + '_header', className: 'e-modelselector-group-header', attrs: { role: 'presentation' }
        });
        header.textContent = text;
        parent.appendChild(header);
        return header;
    }

    private renderGroup(parent: HTMLElement, key: string, text: string): HTMLElement {
        const header: HTMLElement = this.renderHeader(parent, key, text);
        const group: HTMLElement = this.createElement('div', {
            className: 'e-modelselector-group', attrs: { role: 'group', 'aria-labelledby': header.id }
        });
        parent.appendChild(group);
        return group;
    }

    private findModel(id: string): ModelOptionModel {
        for (const model of this.models || []) {
            if (model && !model.hidden && model.id === id) {
                return model;
            }
        }
        return null;
    }

    private profileLockReason(profile: ModelProfileModel): string {
        const model: ModelOptionModel = this.findModel(profile.model);
        if (!model) {
            return this.getLocaleString('modelNotAvailable');
        }
        return model.lockedReason || '';
    }

    private createOption(index: number, profile: boolean, locked: boolean, selected: boolean): HTMLElement {
        const item: HTMLElement = this.createElement('div', {
            id: this.idPrefix + '_option_' + index,
            className: 'e-modelselector-item' + (profile ? ' e-modelselector-profile' : ''),
            attrs: { role: 'option', 'aria-selected': String(selected), 'data-index': String(index) }
        });
        if (locked) {
            item.setAttribute('aria-disabled', 'true');
            item.setAttribute('data-locked', 'true');
        }
        if (selected) {
            item.setAttribute('data-selected', 'true');
        }
        return item;
    }

    private renderProfileItem(profile: ModelProfileModel, index: number): HTMLElement {
        const reason: string = this.profileLockReason(profile);
        const selected: boolean = !!this.profile && profile.id === this.profile;
        const item: HTMLElement = this.createOption(index, true, !!reason, selected);
        const context: PrimitiveTemplateContext = this.profileTemplate
            ? this.entryContext({ profile: profile }, index, !!reason, selected) : null;
        const fill: () => void = (): void => {
            const icon: HTMLElement = this.createElement('span', {
                className: 'e-modelselector-icon', attrs: { 'aria-hidden': 'true' }
            });
            if (profile.iconCss && profile.iconCss.trim()) {
                icon.appendChild(renderIcon(profile.iconCss, 'circle'));
            } else {
                const glyph: HTMLElement = this.createElement('span', { className: 'e-modelselector-glyph' });
                glyph.textContent = modelInitial(profile.name || profile.id);
                icon.appendChild(glyph);
            }
            const body: HTMLElement = this.createElement('span', { className: 'e-modelselector-item-body' });
            const head: HTMLElement = this.createElement('span', { className: 'e-modelselector-item-head' });
            const name: HTMLElement = this.createElement('span', { className: 'e-modelselector-name' });
            name.textContent = profile.name || profile.id || '';
            head.appendChild(name);
            body.appendChild(head);
            const subline: string = reason || modelProfileDescription(profile, this.models as ModelOptionLike[]);
            const sublineEl: HTMLElement = this.createElement('span', { className: 'e-modelselector-subline' });
            sublineEl.textContent = subline;
            sublineEl.hidden = !subline;
            body.appendChild(sublineEl);
            item.appendChild(icon);
            item.appendChild(body);
            this.appendMark(item, !!reason, selected);
        };
        if (this.profileTemplate) {
            this.renderRegion(item, this.profileTemplate, context, 'profileTemplate', fill);
        } else {
            fill();
        }
        return item;
    }

    private appendMark(item: HTMLElement, locked: boolean, selected: boolean): void {
        if (locked) {
            const lock: HTMLElement = this.createElement('span', { className: 'e-modelselector-lock', attrs: { 'aria-hidden': 'true' } });
            lock.appendChild(renderIcon(this.lockIconCss, 'lock'));
            item.appendChild(lock);
        } else if (selected) {
            const check: HTMLElement = this.createElement('span', { className: 'e-modelselector-check', attrs: { 'aria-hidden': 'true' } });
            check.appendChild(renderIcon(this.checkIconCss, 'check'));
            item.appendChild(check);
        }
    }

    private chipProviders(): { id: string; name: string }[] {
        const result: { id: string; name: string }[] = [];
        const seen: string[] = [];
        for (const group of modelGroups(visibleModels(this.models as ModelOptionLike[], this.restrictedModels, '', ''), this.providers)) {
            if (group.id && seen.indexOf(group.id) === -1) {
                seen.push(group.id);
                result.push({ id: group.id, name: group.name });
            }
        }
        return result;
    }

    private renderChips(): void {
        const previous: HTMLElement = this.chipsEl;
        const providers: { id: string; name: string }[] = this.chipProviders();
        if (providers.map((provider: { id: string; name: string }) => provider.id).indexOf(this.providerFilter) === -1) {
            this.providerFilter = '';
        }
        this.chipsEl = this.createElement('div', {
            className: 'e-modelselector-filter', attrs: { role: 'group', 'aria-label': this.getLocaleString('filterBy') }
        });
        for (const provider of providers) {
            const chip: HTMLElement = this.createElement('button', {
                className: 'e-modelselector-chip',
                attrs: { type: 'button', 'aria-pressed': String(provider.id === this.providerFilter), 'data-provider': provider.id }
            });
            chip.textContent = provider.name;
            this.chipsEl.appendChild(chip);
        }
        if (previous && previous.parentNode) {
            previous.parentNode.replaceChild(this.chipsEl, previous);
        } else {
            this.popupEl.insertBefore(this.chipsEl, this.listEl.parentNode === this.popupEl ? this.listEl : null);
        }
    }

    private toggleChip(chip: HTMLElement): void {
        const id: string = chip.getAttribute('data-provider');
        this.providerFilter = this.providerFilter === id ? '' : id;
        const chips: NodeListOf<Element> = this.chipsEl.querySelectorAll('.e-modelselector-chip');
        for (let i: number = 0; i < chips.length; i++) {
            const pressed: boolean = chips[i as number].getAttribute('data-provider') === this.providerFilter;
            chips[i as number].setAttribute('aria-pressed', String(pressed));
        }
        this.refreshResults(false);
    }

    private onSearchInput(): void {
        this.query = this.searchEl.value;
        this.refreshResults(true);
    }

    private refreshResults(announce: boolean): void {
        this.renderList();
        this.renderThinkingRow();
        if (!this.triggerTemplate) {
            this.updateTrigger();
        }
        if (this.floating) {
            this.floating.reposition();
        }
        if (announce) {
            this.clearCountTimer();
            this.countTimer = window.setTimeout(() => {
                this.countTimer = null;
                if (!this.isDestroyed && this.popupEl) {
                    this.announce(this.getLocaleString('modelsCount').replace('{0}', String(this.optionModels.length)));
                }
            }, COUNT_DELAY);
        }
    }

    private clearCountTimer(): void {
        if (this.countTimer) {
            window.clearTimeout(this.countTimer);
            this.countTimer = null;
        }
    }

    private renderItem(model: ModelOptionModel, index: number): HTMLElement {
        const locked: boolean = isModelLocked(model);
        const selected: boolean = this.isModelSelected(model);
        const item: HTMLElement = this.createOption(index, false, locked, selected);
        const marked: boolean = !!this.value && model.id === this.value;
        if (marked && !selected) {
            item.setAttribute('data-selected', 'true');
        }
        if (model.provider) {
            item.setAttribute('data-provider', model.provider);
        }
        const context: PrimitiveTemplateContext = this.itemTemplate ? this.entryContext({ model: model }, index, locked, selected) : null;
        if (this.itemTemplate) {
            this.renderRegion(item, this.itemTemplate, context, 'itemTemplate', () => this.fillItem(item, model, locked, marked));
        } else {
            this.fillItem(item, model, locked, marked);
        }
        return item;
    }

    private fillItem(item: HTMLElement, model: ModelOptionModel, locked: boolean, selected: boolean): void {
        const icon: HTMLElement = this.createElement('span', { className: 'e-modelselector-icon', attrs: { 'aria-hidden': 'true' } });
        icon.appendChild(this.renderModelIcon(model));
        const body: HTMLElement = this.createElement('span', { className: 'e-modelselector-item-body' });
        const head: HTMLElement = this.createElement('span', { className: 'e-modelselector-item-head' });
        const name: HTMLElement = this.createElement('span', { className: 'e-modelselector-name' });
        name.textContent = model.name || model.id || '';
        head.appendChild(name);
        const meta: string = this.showMeta ? modelMeta(model) : '';
        if (meta) {
            const metaEl: HTMLElement = this.createElement('span', { className: 'e-modelselector-meta' });
            metaEl.textContent = meta;
            head.appendChild(metaEl);
        }
        body.appendChild(head);
        const subline: string = modelSecondLine(model, this.showDescription);
        const sublineEl: HTMLElement = this.createElement('span', { className: 'e-modelselector-subline' });
        sublineEl.textContent = subline;
        sublineEl.hidden = !subline;
        body.appendChild(sublineEl);
        const capabilities: ModelCapabilityLike[] = (model.capabilities || [])
            .filter((capability: ModelCapabilityLike) => !!modelCapabilityName(capability));
        if (this.showCapabilities && !locked && capabilities.length) {
            const tags: HTMLElement = this.createElement('span', { className: 'e-modelselector-capabilities' });
            for (const capability of capabilities) {
                tags.appendChild(this.renderCapability(capability, model));
            }
            body.appendChild(tags);
        }
        item.appendChild(icon);
        item.appendChild(body);
        this.appendMark(item, locked, selected);
    }

    private renderCapability(capability: ModelCapabilityLike, model: ModelOptionModel): HTMLElement {
        const name: string = modelCapabilityName(capability);
        const lower: string = name.toLowerCase();
        const known: { key: string; icon: PrimitiveIconName } = Object.prototype.hasOwnProperty.call(CAPABILITIES, lower)
            ? CAPABILITIES[lower as string] : null;
        const fromMap: string = this.capabilityIconCss && Object.prototype.hasOwnProperty.call(this.capabilityIconCss, name)
            ? this.capabilityIconCss[name as string] : '';
        const custom: string = fromMap || (typeof capability === 'string' ? '' : capability.iconCss || '');
        const tag: HTMLElement = this.createElement('span', { className: 'e-modelselector-capability' });
        if (custom || known) {
            tag.appendChild(renderIcon(custom, known ? known.icon : 'circle'));
        } else if (model.iconCss && model.iconCss.trim()) {
            tag.appendChild(renderIcon(model.iconCss, 'circle'));
        } else {
            tag.appendChild(this.createElement('span', { className: 'e-modelselector-capability-dot', attrs: { 'aria-hidden': 'true' } }));
        }
        const label: HTMLElement = this.createElement('span', { className: 'e-modelselector-capability-text' });
        label.textContent = known ? this.getLocaleString(known.key) : name;
        tag.appendChild(label);
        return tag;
    }

    private thinkingLevels(): string[] {
        const levels: string[] = [];
        for (const model of this.optionModels || []) {
            for (const level of model.thinkingLevels || []) {
                if (level && levels.indexOf(level) === -1) {
                    levels.push(level);
                }
            }
        }
        return levels;
    }

    private renderThinkingRow(): void {
        if (this.thinkingRowEl && this.thinkingRowEl.parentNode) {
            this.thinkingRowEl.parentNode.removeChild(this.thinkingRowEl);
        }
        this.thinkingRowEl = null;
        const levels: string[] = this.thinkingLevels();
        if (!this.showThinking || !levels.length) {
            return;
        }
        const model: ModelOptionModel = this.getSelectedModel();
        const supported: string[] = (model && model.thinkingLevels) || [];
        const current: string = supported.indexOf(this.thinking) !== -1 ? this.thinking : '';
        const labelId: string = this.idPrefix + '_thinking_label';
        this.thinkingRowEl = this.createElement('div', { className: 'e-modelselector-thinking' });
        const label: HTMLElement = this.createElement('span', { id: labelId, className: 'e-modelselector-thinking-label' });
        label.textContent = this.getLocaleString('thinking');
        const group: HTMLElement = this.createElement('div', {
            className: 'e-modelselector-levels', attrs: { role: 'radiogroup', 'aria-labelledby': labelId }
        });
        let focusable: HTMLElement = null;
        for (const level of levels) {
            const enabled: boolean = supported.indexOf(level) !== -1;
            const radio: HTMLElement = this.createElement('button', {
                className: 'e-modelselector-level',
                attrs: { type: 'button', role: 'radio', 'aria-checked': String(level === current), tabindex: '-1', 'data-level': level }
            });
            radio.textContent = level;
            radio.setAttribute('data-supported', String(enabled));
            if (!enabled) {
                radio.setAttribute('aria-disabled', 'true');
            }
            if (level === current || (!current && enabled && !focusable)) {
                focusable = radio;
            }
            group.appendChild(radio);
        }
        (focusable || group.firstChild as HTMLElement).setAttribute('tabindex', '0');
        this.thinkingRowEl.appendChild(label);
        this.thinkingRowEl.appendChild(group);
        this.popupEl.appendChild(this.thinkingRowEl);
    }

    private onPopupClick(e: MouseEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        const level: HTMLElement = target.closest('.e-modelselector-level') as HTMLElement;
        if (level && this.thinkingRowEl && this.thinkingRowEl.contains(level)) {
            this.chooseThinking(level);
            return;
        }
        const chip: HTMLElement = target.closest('.e-modelselector-chip') as HTMLElement;
        if (chip && this.chipsEl && this.chipsEl.contains(chip)) {
            this.toggleChip(chip);
            return;
        }
        const option: HTMLElement = target.closest('[role="option"]') as HTMLElement;
        if (option && this.listEl && this.listEl.contains(option)) {
            const entry: OptionEntry = this.optionEntries[parseInt(option.getAttribute('data-index'), 10)];
            if (entry && entry.profile) {
                this.selectProfile(entry.profile);
            } else if (entry && entry.model) {
                this.selectModel(entry.model);
            }
        }
    }

    private onTriggerKeyDown(e: KeyboardEvent): void {
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !this.floating) {
            e.preventDefault();
            this.open();
        }
    }

    private onPopupKeyDown(e: KeyboardEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        if (this.thinkingRowEl && this.thinkingRowEl.contains(target)) {
            this.onThinkingKeyDown(e, target);
        } else if (target === this.listEl || (this.searchEl && target === this.searchEl)) {
            this.onListKeyDown(e, target);
        }
    }

    private onThinkingKeyDown(e: KeyboardEvent, target: HTMLElement): void {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') {
            return;
        }
        const radios: HTMLElement[] = Array.prototype.slice.call(this.thinkingRowEl.querySelectorAll('.e-modelselector-level'))
            .filter((radio: HTMLElement) => radio.getAttribute('aria-disabled') !== 'true');
        if (!radios.length) {
            return;
        }
        e.preventDefault();
        const forward: boolean = (e.key === 'ArrowRight') !== !!this.enableRtl;
        const index: number = radios.indexOf(target);
        const next: number = index === -1 ? 0 : Math.max(0, Math.min(radios.length - 1, index + (forward ? 1 : -1)));
        this.setThinkingLevel(radios[next as number].getAttribute('data-level'));
    }

    private onListKeyDown(e: KeyboardEvent, target: HTMLElement): void {
        const last: number = this.optionEntries.length - 1;
        const inSearch: boolean = target === this.searchEl;
        switch (e.key) {
        case 'ArrowDown':
        case 'ArrowUp':
            e.preventDefault();
            this.setActive(this.activeIndex === -1 ? 0 : this.activeIndex + (e.key === 'ArrowDown' ? 1 : -1), true);
            return;
        case 'Home':
        case 'End':
            if (inSearch && this.searchEl.value) {
                return;
            }
            e.preventDefault();
            this.setActive(e.key === 'Home' ? 0 : last, true);
            return;
        case 'Enter': {
            const entry: OptionEntry = this.optionEntries[this.activeIndex];
            if (entry) {
                e.preventDefault();
                this.templateActions(entry).select();
            }
            return;
        }
        }
        if (!inSearch && !this.searchable && e.key && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            this.typeAhead(e.key);
        }
    }

    private typeAhead(char: string): void {
        const count: number = this.optionEntries.length;
        const wanted: string = char.toLowerCase();
        for (let step: number = 1; step <= count; step++) {
            const index: number = (this.activeIndex + step + count) % count;
            const entry: OptionEntry = this.optionEntries[index as number];
            const name: string = entry.profile ? (entry.profile.name || entry.profile.id) : (entry.model.name || entry.model.id);
            if ((name || '').toLowerCase().indexOf(wanted) === 0) {
                this.setActive(index, true);
                return;
            }
        }
    }

    private selectModel(model: ModelOptionModel): void {
        if (isModelLocked(model)) {
            const locked: ModelLockedEventArgs = { model: model.id, reason: model.lockedReason };
            this.trigger('lockedSelect', locked);
            return;
        }
        const args: ModelChangeEventArgs = {
            previousModel: this.value, model: model.id, previousThinking: this.thinking,
            thinking: resolveModelThinking(model, this.thinking, this.lastThinking), profile: '', isInteracted: true, cancel: false
        };
        this.trigger('change', args, (eventArgs: ModelChangeEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed) {
                return;
            }
            this.setProperties({ value: args.model, thinking: args.thinking, profile: '' }, true);
            this.updateTrigger();
            this.close();
        });
    }

    private selectProfile(profile: ModelProfileModel): void {
        const reason: string = this.profileLockReason(profile);
        if (reason) {
            const locked: ModelLockedEventArgs = { model: profile.model, reason: reason };
            this.trigger('lockedSelect', locked);
            return;
        }
        const model: ModelOptionModel = this.findModel(profile.model);
        const args: ModelChangeEventArgs = {
            previousModel: this.value, model: model.id, previousThinking: this.thinking,
            thinking: resolveModelThinking(model, profile.thinking, ''), profile: profile.id, isInteracted: true, cancel: false
        };
        this.trigger('change', args, (eventArgs: ModelChangeEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed) {
                return;
            }
            this.setProperties({ value: args.model, thinking: args.thinking, profile: args.profile }, true);
            if (args.thinking) {
                this.lastThinking = args.thinking;
            }
            this.updateTrigger();
            this.close();
        });
    }

    private chooseThinking(radio: HTMLElement): void {
        this.setThinkingLevel(radio.getAttribute('data-level'));
    }

    private setThinkingLevel(level: string): void {
        const model: ModelOptionModel = this.getSelectedModel();
        if (!level || !model || (model.thinkingLevels || []).indexOf(level) === -1) {
            return;
        }
        if (level === this.thinking) {
            this.focusCheckedLevel();
            return;
        }
        const args: ModelThinkingEventArgs = { model: this.value, previousThinking: this.thinking, thinking: level, cancel: false };
        this.trigger('thinkingChange', args, (eventArgs: ModelThinkingEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed) {
                return;
            }
            this.setProperties({ thinking: level, profile: '' }, true);
            this.lastThinking = level;
            if (this.popupEl) {
                this.refreshResults(false);
                this.focusCheckedLevel();
            } else {
                this.updateTrigger();
            }
        });
    }

    private focusCheckedLevel(): void {
        const checked: HTMLElement = this.thinkingRowEl ? this.thinkingRowEl.querySelector('[aria-checked="true"]') as HTMLElement : null;
        if (checked) {
            checked.focus();
        }
    }

    /**
     * Renders a model's icon: its own `iconCss` or safe `iconUrl`, otherwise the provider's, otherwise the initial glyph
     * of the provider name (or of the model name when there is no provider).
     *
     * @param {ModelOptionModel} model - The model.
     * @returns {HTMLElement} The icon element.
     */
    private renderModelIcon(model: ModelOptionModel): HTMLElement {
        const provider: ModelProviderModel = this.findProvider(model.provider);
        const sources: { iconCss?: string; iconUrl?: string }[] = [model, provider];
        for (const source of sources) {
            if (!source) {
                continue;
            }
            if (source.iconCss && source.iconCss.trim()) {
                return renderIcon(source.iconCss, 'circle') as HTMLElement;
            }
            const url: string = normalizeUrl(source.iconUrl);
            if (/^https?:\/\//i.test(url)) {
                return this.createElement('img', { className: 'e-modelselector-icon-img', attrs: { src: url, alt: '' } });
            }
        }
        const glyphSource: string = (provider && provider.name) || model.provider || model.name || model.id;
        const glyph: HTMLElement = this.createElement('span', { className: 'e-modelselector-glyph' });
        glyph.textContent = modelInitial(glyphSource);
        return glyph;
    }
}
