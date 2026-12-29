import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Collection, ChildProperty } from '@syncfusion/ej2-base';import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';import { FloatingMode, FloatingHandle, FloatingCloseReason, openFloating } from '../common/floating';import { renderIcon, PrimitiveIconName } from '../common/icons';import { normalizeUrl } from '../common/url';import { RestrictedModelsMode, ModelCapabilityLike, ModelOptionLike, modelInitial, visibleModels, resolveModelThinking } from './core';import { modelSecondLine, modelMeta, modelCapabilityName, isModelLocked } from './core';import { modelGroups, modelProfileDescription, ModelGroup, modelProviderName } from './core';
import {ModelChangeEventArgs,ModelThinkingEventArgs,ModelLockedEventArgs,ModelBeforeOpenEventArgs} from "./model-selector";
import {PrimitiveBaseModel} from "../common/base-model";

/**
 * Interface for a class ModelProvider
 */
export interface ModelProviderModel {

    /**
     * The provider id, matched by `ModelOption.provider` (for example `anthropic`).
     *
     * @default ''
     */
    id?: string;

    /**
     * The display name (for example `Anthropic`).
     *
     * @default ''
     */
    name?: string;

    /**
     * CSS classes of the provider icon.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * URL of the provider icon image. Only safe http(s) URLs are used.
     *
     * @default ''
     */
    iconUrl?: string;

}

/**
 * Interface for a class ModelOption
 */
export interface ModelOptionModel {

    /**
     * The model id: the value the application sends to its server.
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
     * The provider: a `ModelProvider.id`, or a display name when no providers are given.
     *
     * @default ''
     */
    provider?: string;

    /**
     * CSS classes of the model icon. Overrides the provider icon.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * URL of the model icon image. Only safe http(s) URLs are used.
     *
     * @default ''
     */
    iconUrl?: string;

    /**
     * The description, shown as the second line when `showDescription` is true.
     *
     * @default ''
     */
    description?: string;

    /**
     * The second line used when there is no description (for example `200K context window`).
     *
     * @default ''
     */
    info?: string;

    /**
     * The context window (for example `1M`), shown in the meta.
     *
     * @default ''
     */
    contextWindow?: string;

    /**
     * The price (for example `$3 / $15`), shown in the meta.
     *
     * @default ''
     */
    price?: string;

    /**
     * Free meta text. When set, it replaces the context window and price.
     *
     * @default ''
     */
    meta?: string;

    /**
     * The capabilities: names (for example `Vision`) or `{ name, iconCss }` objects.
     *
     * @default []
     */
    capabilities?: ModelCapabilityLike[];

    /**
     * The supported thinking levels, lowest first (for example `['Low', 'Med', 'High']`). Empty means the model has no
     * thinking levels.
     *
     * @default []
     */
    thinkingLevels?: string[];

    /**
     * The thinking level used when neither the current nor the last chosen level is supported.
     *
     * @default ''
     */
    defaultThinking?: string;

    /**
     * The reason the model is locked (for example `Sign in to use`). A non-empty value locks the model.
     *
     * @default ''
     */
    lockedReason?: string;

    /**
     * Never shows the model.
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
 * Interface for a class ModelProfile
 */
export interface ModelProfileModel {

    /**
     * The profile id.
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
     * The description. When empty, "{model name} · {thinking}" is shown.
     *
     * @default ''
     */
    description?: string;

    /**
     * CSS classes of the profile icon.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * The id of the model the profile selects.
     *
     * @default ''
     */
    model?: string;

    /**
     * The thinking level the profile selects.
     *
     * @default ''
     */
    thinking?: string;

}

/**
 * Interface for a class ModelSelectorPrimitive
 */
export interface ModelSelectorPrimitiveModel extends PrimitiveBaseModel{

    /**
     * The models the user can choose from.
     *
     * @default []
     */
    models?: ModelOptionModel[];

    /**
     * The providers, used for group names, filter chips and shared icons.
     *
     * @default []
     */
    providers?: ModelProviderModel[];

    /**
     * The execution profiles, shown as a group at the top of the list.
     *
     * @default []
     */
    profiles?: ModelProfileModel[];

    /**
     * The id of the selected model.
     *
     * @default ''
     */
    value?: string;

    /**
     * The selected thinking level.
     *
     * @default ''
     */
    thinking?: string;

    /**
     * The id of the selected profile; empty when none is selected.
     *
     * @default ''
     */
    profile?: string;

    /**
     * How locked models are shown: dimmed with their reason (`Disable`) or not at all (`Hide`).
     *
     * @isenumeration true
     * @default 'Disable'
     * @asptype RestrictedModelsMode
     */
    restrictedModels?: RestrictedModelsMode;

    /**
     * Shows a search box at the top of the list.
     *
     * @default false
     */
    searchable?: boolean;

    /**
     * Groups the models by provider.
     *
     * @default false
     */
    groupByProvider?: boolean;

    /**
     * Shows one filter chip per provider.
     *
     * @default false
     */
    showProviderFilter?: boolean;

    /**
     * Shows each model's description as its second line.
     *
     * @default true
     */
    showDescription?: boolean;

    /**
     * Shows each model's meta (context window and price).
     *
     * @default true
     */
    showMeta?: boolean;

    /**
     * Shows each model's capability tags.
     *
     * @default true
     */
    showCapabilities?: boolean;

    /**
     * Shows the Thinking row at the bottom of the list.
     *
     * @default true
     */
    showThinking?: boolean;

    /**
     * Shows the selected thinking level on the trigger.
     *
     * @default true
     */
    showThinkingOnTrigger?: boolean;

    /**
     * The trigger text when no model is selected. When empty, the localized "Select a model" is shown.
     *
     * @default ''
     */
    placeholder?: string;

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
     * The width of the list (for example `400px`). When empty, the `--e-modelselector-popup-width` token is used.
     *
     * @default ''
     */
    popupWidth?: string;

    /**
     * CSS classes of capability icons by capability name (for example `{ Audio: 'e-icons e-audio' }`). A name that is
     * not listed uses its built-in icon, or a dot.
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
     * Template of each model item's content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    itemTemplate?: string | Function;

    /**
     * Template of each profile item's content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    profileTemplate?: string | Function;

    /**
     * Template shown when no model matches the search or filter. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    emptyTemplate?: string | Function;

    /**
     * Triggers when the ModelSelector is created.
     *
     * @event created
     */
    created?: EmitType<Object>;

    /**
     * Triggers before the selected model, thinking level or profile changes. Set `cancel` to keep the selection.
     *
     * @event change
     */
    change?: EmitType<ModelChangeEventArgs>;

    /**
     * Triggers before the thinking level changes from the Thinking row. Set `cancel` to keep the level.
     *
     * @event thinkingChange
     */
    thinkingChange?: EmitType<ModelThinkingEventArgs>;

    /**
     * Triggers when the user selects a locked model, or a profile whose model is locked or missing.
     *
     * @event lockedSelect
     */
    lockedSelect?: EmitType<ModelLockedEventArgs>;

    /**
     * Triggers before the list opens. Set `cancel` to keep it closed.
     *
     * @event beforeOpen
     */
    beforeOpen?: EmitType<ModelBeforeOpenEventArgs>;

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