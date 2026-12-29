import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Complex, Collection, ChildProperty } from '@syncfusion/ej2-base';import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';import { CheckBox, Button, ChipList } from '@syncfusion/ej2-buttons';import { TextBox, TextArea, NumericTextBox } from '@syncfusion/ej2-inputs';import { DropDownList, MultiSelect } from '@syncfusion/ej2-dropdowns';import { Tab, Stepper, SelectingEventArgs } from '@syncfusion/ej2-navigations';import { Timeline, Splitter } from '@syncfusion/ej2-layouts';import { Tooltip, TooltipEventArgs, Dialog } from '@syncfusion/ej2-popups';import { Message, Skeleton } from '@syncfusion/ej2-notifications';import { DropDownButton, ItemModel, MenuEventArgs } from '@syncfusion/ej2-splitbuttons';import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';import { RedactionSettings, redactValue } from '../common/redact';import { FloatingMode, FloatingHandle, openFloating } from '../common/floating';import { renderIcon } from '../common/icons';import { diffLines, renderDiff, DiffResult } from '../common/diff';import { renderJson } from '../common/json-view';import { libraryIcon } from './icons';import { isSafeUrl } from '../common/url';import { PromptStatus, PromptAction, PromptSortBy, PromptValue, PromptTemplateLike, PromptFilterLike } from './core';import { PromptRoles, PromptActionContext, PromptVariableField, PromptToken, PromptValidationResult, PromptVariableLike } from './core';import { matchPrompt, sortPrompts, normalizePromptStatus, pinnedVersion, hasDrift, latestVersionOf } from './core';import { parseVariables, tokenizeTemplate, renderPromptText, mergeVariables, validateVariables, roles, allowedActions } from './core';import { canRollback, toApprovalState, configDrift, canConfigure, PromptConfigField } from './core';
import {PromptUser,PromptLibraryLayout,PromptLibraryTab,PromptLibrarySelectEventArgs,PromptLibraryTabEventArgs,PromptLibraryFilterEventArgs,PromptLibraryVariableEventArgs,PromptLibraryUseEventArgs,PromptLibraryEnvironmentEventArgs,PromptLibraryActionEventArgs} from "./prompt-library";
import {PrimitiveBaseModel} from "../common/base-model";

/**
 * Interface for a class PromptVariable
 */
export interface PromptVariableModel {

    /**
     * The placeholder name, as in `{{ name }}`.
     *
     * @default ''
     */
    name?: string;

    /**
     * The label; the name when empty.
     *
     * @default ''
     */
    label?: string;

    /**
     * The type: `Text`, `Multiline`, `Number`, `Select` or `Boolean`.
     *
     * @default 'Text'
     */
    type?: string;

    /**
     * Whether a value is required.
     *
     * @default false
     */
    required?: boolean;

    /**
     * The default value.
     *
     * @default null
     */
    defaultValue?: string | number | boolean;

    /**
     * The options of a `Select`.
     *
     * @default []
     */
    options?: string[];

    /**
     * A RegExp source that a `Text` or `Multiline` value must match.
     *
     * @default ''
     */
    pattern?: string;

    /**
     * The message of a failed pattern; empty uses `<Label> has an invalid format`.
     *
     * @default ''
     */
    patternMessage?: string;

    /**
     * The lowest `Number`.
     *
     * @default null
     */
    min?: number;

    /**
     * The highest `Number`.
     *
     * @default null
     */
    max?: number;

    /**
     * Help text shown under the field.
     *
     * @default ''
     */
    description?: string;

}

/**
 * Interface for a class PromptVersion
 */
export interface PromptVersionModel {

    /**
     * The version name, for example `3`. Versions are ordered by their position in `versions`.
     *
     * @default ''
     */
    version?: string;

    /**
     * The template text.
     *
     * @default ''
     */
    text?: string;

    /**
     * The declared variables.
     *
     * @default []
     */
    variables?: PromptVariableModel[];

    /**
     * The author.
     *
     * @default null
     */
    author?: PromptUser;

    /**
     * When the version was created.
     *
     * @default null
     */
    createdAt?: Date | number;

    /**
     * The change note.
     *
     * @default ''
     */
    note?: string;

    /**
     * The status the version reached.
     *
     * @default 'Draft'
     */
    status?: PromptStatus;

}

/**
 * Interface for a class PromptDeployment
 */
export interface PromptDeploymentModel {

    /**
     * The environment.
     *
     * @default ''
     */
    environment?: string;

    /**
     * `Publish` or `Rollback`.
     *
     * @default 'Publish'
     */
    action?: string;

    /**
     * The version the environment serves after the action.
     *
     * @default ''
     */
    version?: string;

    /**
     * The version the environment served before; empty when nothing was pinned.
     *
     * @default ''
     */
    fromVersion?: string;

    /**
     * Who did it.
     *
     * @default null
     */
    by?: PromptUser;

    /**
     * When.
     *
     * @default null
     */
    at?: Date | number;

    /**
     * The reason.
     *
     * @default ''
     */
    reason?: string;

}

/**
 * Interface for a class PromptReview
 */
export interface PromptReviewModel {

    /**
     * The version that was reviewed.
     *
     * @default ''
     */
    version?: string;

    /**
     * The reviewer.
     *
     * @default null
     */
    reviewer?: PromptUser;

    /**
     * `Approve`, `RequestChanges` or `Reject`.
     *
     * @default 'Approve'
     */
    decision?: string;

    /**
     * The comment.
     *
     * @default ''
     */
    comment?: string;

    /**
     * When.
     *
     * @default null
     */
    at?: Date | number;

}

/**
 * Interface for a class PromptEnvironmentConfig
 */
export interface PromptEnvironmentConfigModel {

    /**
     * The environment name.
     *
     * @default ''
     */
    environment?: string;

    /**
     * The pinned version; empty when none.
     *
     * @default ''
     */
    version?: string;

    /**
     * The model id.
     *
     * @default ''
     */
    modelId?: string;

    /**
     * The temperature.
     *
     * @default null
     */
    temperature?: number;

    /**
     * The token limit.
     *
     * @default null
     */
    maxTokens?: number;

    /**
     * The default value of each variable in this environment.
     *
     * @default null
     */
    variableDefaults?: { [name: string]: string | number | boolean };

    /**
     * Read-only settings; they are redacted before they are shown.
     *
     * @default null
     */
    settings?: Object;

}

/**
 * Interface for a class PromptTemplate
 */
export interface PromptTemplateModel {

    /**
     * The id.
     *
     * @default ''
     */
    id?: string;

    /**
     * The name.
     *
     * @default ''
     */
    name?: string;

    /**
     * The description.
     *
     * @default ''
     */
    description?: string;

    /**
     * The tags.
     *
     * @default []
     */
    tags?: string[];

    /**
     * The owner.
     *
     * @default null
     */
    owner?: PromptUser;

    /**
     * The co-owners.
     *
     * @default []
     */
    coOwners?: PromptUser[];

    /**
     * The status of the latest version; the application sets it.
     *
     * @default 'Draft'
     */
    status?: PromptStatus;

    /**
     * The latest version; empty means the last item of `versions`.
     *
     * @default ''
     */
    latestVersion?: string;

    /**
     * The versions, oldest first.
     *
     * @default []
     */
    versions?: PromptVersionModel[];

    /**
     * The configuration of each environment.
     *
     * @default []
     */
    environments?: PromptEnvironmentConfigModel[];

    /**
     * The deployment log, oldest first.
     *
     * @default []
     */
    deployments?: PromptDeploymentModel[];

    /**
     * The review decisions, oldest first.
     *
     * @default []
     */
    reviews?: PromptReviewModel[];

    /**
     * Who submitted the version under review.
     *
     * @default null
     */
    submittedBy?: PromptUser;

    /**
     * When it was submitted.
     *
     * @default null
     */
    submittedAt?: Date | number;

    /**
     * When the prompt last changed.
     *
     * @default null
     */
    updatedAt?: Date | number;

}

/**
 * Interface for a class PromptLibraryPermissions
 */
export interface PromptLibraryPermissionsModel {

    /**
     * May create and duplicate prompts.
     *
     * @default true
     */
    create?: boolean;

    /**
     * May edit prompts.
     *
     * @default true
     */
    edit?: boolean;

    /**
     * May delete prompts.
     *
     * @default true
     */
    delete?: boolean;

    /**
     * May submit prompts for review.
     *
     * @default true
     */
    submit?: boolean;

    /**
     * May review prompts.
     *
     * @default true
     */
    review?: boolean;

    /**
     * May publish versions.
     *
     * @default true
     */
    publish?: boolean;

    /**
     * May roll an environment back.
     *
     * @default true
     */
    rollback?: boolean;

    /**
     * May deprecate prompts.
     *
     * @default true
     */
    deprecate?: boolean;

    /**
     * May transfer ownership.
     *
     * @default true
     */
    transferOwnership?: boolean;

    /**
     * May edit environment configuration.
     *
     * @default true
     */
    configure?: boolean;

}

/**
 * Interface for a class PromptLibraryFilter
 */
export interface PromptLibraryFilterModel {

    /**
     * Keep prompts that have one of these tags.
     *
     * @default []
     */
    tags?: string[];

    /**
     * Keep prompts owned by one of these user ids.
     *
     * @default []
     */
    owners?: string[];

    /**
     * Keep prompts that have one of these statuses.
     *
     * @default []
     */
    statuses?: PromptStatus[];

    /**
     * Keep prompts the current user owns or co-owns.
     *
     * @default false
     */
    mine?: boolean;

}

/**
 * Interface for a class PromptLibraryPrimitive
 */
export interface PromptLibraryPrimitiveModel extends PrimitiveBaseModel{

    /**
     * The prompts. The application owns them.
     *
     * @default []
     */
    prompts?: PromptTemplateModel[];

    /**
     * The id of the prompt shown in the detail pane.
     *
     * @default ''
     */
    selectedPromptId?: string;

    /**
     * The version shown; empty means the latest.
     *
     * @default ''
     */
    selectedVersion?: string;

    /**
     * The environment names, in switcher order.
     *
     * @default ['Development', 'Staging', 'Production']
     */
    environments?: string[];

    /**
     * The active environment; empty means the first one.
     *
     * @default ''
     */
    activeEnvironment?: string;

    /**
     * The environments whose Publish needs an approved version and a confirmation.
     *
     * @default ['Production']
     */
    protectedEnvironments?: string[];

    /**
     * The environment that configuration drift is measured against; empty means the last protected environment.
     *
     * @default ''
     */
    driftBaseline?: string;

    /**
     * The values of the template variables.
     *
     * @default {}
     */
    variableValues?: { [name: string]: string | number | boolean };

    /**
     * The search text.
     *
     * @default ''
     */
    searchText?: string;

    /**
     * The filter of the list.
     *
     * @default {}
     */
    filter?: PromptLibraryFilterModel;

    /**
     * The sort order: `Updated`, `Name` or `Status`.
     *
     * @default 'Updated'
     */
    sortBy?: PromptSortBy;

    /**
     * The current user. It drives the roles; without one the user has no ownership role.
     *
     * @default null
     */
    currentUser?: PromptUser;

    /**
     * The users a prompt can be transferred to or shared with.
     *
     * @default []
     */
    users?: PromptUser[];

    /**
     * The models an environment can use.
     *
     * @default []
     */
    models?: { id: string; name: string }[];

    /**
     * Shows skeleton placeholders instead of the list and the detail.
     *
     * @default false
     */
    loading?: boolean;

    /**
     * Hides every action that changes data.
     *
     * @default false
     */
    readOnly?: boolean;

    /**
     * What the current user may do.
     *
     * @default {}
     */
    permissions?: PromptLibraryPermissionsModel;

    /**
     * Hides Approve, Request changes and Reject from the submitter and the author of the version under review.
     *
     * @default true
     */
    preventSelfApproval?: boolean;

    /**
     * Requires a comment for Request changes and Reject.
     *
     * @default true
     */
    requireReviewComment?: boolean;

    /**
     * Requires a change note when saving a new version.
     *
     * @default true
     */
    requireChangeNote?: boolean;

    /**
     * Requires a reason for a rollback.
     *
     * @default true
     */
    requireRollbackReason?: boolean;

    /**
     * How menus and panels open: a popover, a bottom sheet, or by viewport width.
     *
     * @default 'Auto'
     */
    popupMode?: FloatingMode;

    /**
     * The layout: `Auto`, `Split` or `Stacked`.
     *
     * @default 'Auto'
     */
    layout?: PromptLibraryLayout;

    /**
     * The width of the list pane in the split layout, as a CSS length.
     *
     * @default '320px'
     */
    listPaneSize?: string;

    /**
     * The delay in milliseconds before typing in the search box raises `searchChange`.
     *
     * @default 200
     */
    searchDelay?: number;

    /**
     * Estimates the tokens of a text; the preview shows `~N tokens` when it is set.
     *
     * @default null
     */
    tokenEstimator?: (text: string) => number;

    /**
     * Redaction settings for the environment settings; empty uses the defaults.
     *
     * @default null
     */
    redactionSettings?: RedactionSettings;

    /**
     * The active detail tab.
     *
     * @default 'Template'
     */
    activeTab?: PromptLibraryTab;

    /**
     * Shows the search box.
     *
     * @default true
     */
    showSearch?: boolean;

    /**
     * Shows the Filter button.
     *
     * @default true
     */
    showFilters?: boolean;

    /**
     * Shows the variables form.
     *
     * @default true
     */
    showVariables?: boolean;

    /**
     * Shows the preview.
     *
     * @default true
     */
    showPreview?: boolean;

    /**
     * Shows the Versions tab.
     *
     * @default true
     */
    showVersions?: boolean;

    /**
     * Shows the Environments tab and the environment switcher.
     *
     * @default true
     */
    showEnvironments?: boolean;

    /**
     * Shows the Reviews tab.
     *
     * @default true
     */
    showReviews?: boolean;

    /**
     * A CSS class for the search icon; empty uses the built-in icon.
     *
     * @default ''
     */
    searchIconCss?: string;

    /**
     * A CSS class for the filter icon; empty uses the built-in icon.
     *
     * @default ''
     */
    filterIconCss?: string;

    /**
     * A CSS class for the New prompt icon; empty uses the built-in icon.
     *
     * @default ''
     */
    newIconCss?: string;

    /**
     * A CSS class for the copy icon; empty uses the built-in icon.
     *
     * @default ''
     */
    copyIconCss?: string;

    /**
     * A CSS class for the history icon; empty uses the built-in icon.
     *
     * @default ''
     */
    historyIconCss?: string;

    /**
     * A CSS class for the Back icon; empty uses the built-in icon.
     *
     * @default ''
     */
    backIconCss?: string;

    /**
     * A CSS class for the More icon; empty uses the built-in icon.
     *
     * @default ''
     */
    moreIconCss?: string;

    /**
     * Replaces the content of a list item. The context is `{ data, state, actions }`.
     *
     * @default null
     */
    itemTemplate?: string | Function;

    /**
     * Replaces the content of the detail header.
     *
     * @default null
     */
    detailHeaderTemplate?: string | Function;

    /**
     * Replaces the content of the preview.
     *
     * @default null
     */
    previewTemplate?: string | Function;

    /**
     * Replaces the content of a version entry.
     *
     * @default null
     */
    versionTemplate?: string | Function;

    /**
     * Replaces the content of the review panel.
     *
     * @default null
     */
    reviewTemplate?: string | Function;

    /**
     * Replaces the content of the empty state.
     *
     * @default null
     */
    emptyTemplate?: string | Function;

    /**
     * Triggers when the PromptLibrary is created.
     *
     * @event created
     */
    created?: EmitType<Object>;

    /**
     * Triggers before the user selects another prompt. Set `cancel` to keep the selection.
     *
     * @event selectionChange
     */
    selectionChange?: EmitType<PromptLibrarySelectEventArgs>;

    /**
     * Triggers before the user chooses another version. Set `cancel` to keep the version.
     *
     * @event versionSelect
     */
    versionSelect?: EmitType<PromptLibrarySelectEventArgs>;

    /**
     * Triggers before the user selects another tab. Set `cancel` to keep the tab.
     *
     * @event tabChange
     */
    tabChange?: EmitType<PromptLibraryTabEventArgs>;

    /**
     * Triggers after the user stops typing in the search box. Set `cancel` to keep the search.
     *
     * @event searchChange
     */
    searchChange?: EmitType<PromptLibraryFilterEventArgs>;

    /**
     * Triggers before the filter changes. Set `cancel` to keep the filter.
     *
     * @event filterChange
     */
    filterChange?: EmitType<PromptLibraryFilterEventArgs>;

    /**
     * Triggers when the value of a variable changes.
     *
     * @event variableChange
     */
    variableChange?: EmitType<PromptLibraryVariableEventArgs>;

    /**
     * Triggers when Use prompt passes validation. Set `cancel` to stop.
     *
     * @event usePrompt
     */
    usePrompt?: EmitType<PromptLibraryUseEventArgs>;

    /**
     * Triggers before the user selects another environment. Set `cancel` to keep the environment.
     *
     * @event environmentChange
     */
    environmentChange?: EmitType<PromptLibraryEnvironmentEventArgs>;

    /**
     * Triggers when an action is chosen and, where needed, confirmed. The application applies it. Set `cancel` to
     * cancel the action.
     *
     * @event promptAction
     */
    promptAction?: EmitType<PromptLibraryActionEventArgs>;

}