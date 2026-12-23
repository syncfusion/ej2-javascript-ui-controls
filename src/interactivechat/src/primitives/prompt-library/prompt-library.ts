// eslint-disable-next-line @typescript-eslint/triple-slash-reference
///<reference path='../common/base-model.d.ts'/>
import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Complex, Collection, ChildProperty } from '@syncfusion/ej2-base';
import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';
import { CheckBox, Button, ChipList } from '@syncfusion/ej2-buttons';
import { TextBox, TextArea, NumericTextBox } from '@syncfusion/ej2-inputs';
import { DropDownList, MultiSelect } from '@syncfusion/ej2-dropdowns';
import { Tab, Stepper, SelectingEventArgs } from '@syncfusion/ej2-navigations';
import { Timeline, Splitter } from '@syncfusion/ej2-layouts';
import { Tooltip, TooltipEventArgs, Dialog } from '@syncfusion/ej2-popups';
import { Message, Skeleton } from '@syncfusion/ej2-notifications';
import { DropDownButton, ItemModel, MenuEventArgs } from '@syncfusion/ej2-splitbuttons';
import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';
import { RedactionSettings, redactValue } from '../common/redact';
import { FloatingMode, FloatingHandle, openFloating } from '../common/floating';
import { renderIcon } from '../common/icons';
import { diffLines, renderDiff, DiffResult } from '../common/diff';
import { renderJson } from '../common/json-view';
import { libraryIcon } from './icons';
import { isSafeUrl } from '../common/url';
import { PromptStatus, PromptAction, PromptSortBy, PromptValue, PromptTemplateLike, PromptFilterLike } from './core';
import { PromptRoles, PromptActionContext, PromptVariableField, PromptToken, PromptValidationResult, PromptVariableLike } from './core';
import { matchPrompt, sortPrompts, normalizePromptStatus, pinnedVersion, hasDrift, latestVersionOf } from './core';
import { parseVariables, tokenizeTemplate, renderPromptText, mergeVariables, validateVariables, roles, allowedActions } from './core';
import { canRollback, toApprovalState, configDrift, canConfigure, PromptConfigField } from './core';
import { PromptLibraryPrimitiveModel, PromptTemplateModel, PromptVersionModel, PromptVariableModel, PromptEnvironmentConfigModel } from './prompt-library-model';
import { PromptDeploymentModel, PromptReviewModel, PromptLibraryPermissionsModel, PromptLibraryFilterModel } from './prompt-library-model';

/**
 * The tab of the detail pane.
 * ```props
 * Template :- The template text, the variables form and the preview.
 * Versions :- The version and deployment history.
 * Environments :- One card per environment.
 * Reviews :- The approval Stepper, the review panel and the review log.
 * ```
 */
export type PromptLibraryTab = 'Template' | 'Versions' | 'Environments' | 'Reviews';

/**
 * How the list and the detail are laid out.
 * ```props
 * Auto :- Split when the root is wide enough, otherwise stacked.
 * Split :- The list and the detail side by side.
 * Stacked :- One pane at a time, with a Back button.
 * ```
 */
export type PromptLibraryLayout = 'Auto' | 'Split' | 'Stacked';

/**
 * A user: an owner, a co-owner, an author, a reviewer or the current user.
 */
export interface PromptUser {
    /**
     * The id.
     */
    id: string;
    /**
     * The display name.
     */
    name: string;
    /**
     * An optional avatar URL; it is rendered only when it passes `isSafeUrl`.
     */
    avatarUrl?: string;
}

/**
 * Arguments of `selectionChange` and `versionSelect`.
 */
export interface PromptLibrarySelectEventArgs {
    /**
     * The id of the prompt to select.
     */
    promptId: string;
    /**
     * The id of the prompt selected before.
     */
    previousPromptId: string;
    /**
     * The version to show; empty for the latest.
     */
    version?: string;
    /**
     * `true` when leaving would discard unsaved edit text.
     */
    hasUnsavedChanges: boolean;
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
 * Arguments of `promptAction`.
 */
export interface PromptLibraryActionEventArgs {
    /**
     * The action.
     */
    action: PromptAction;
    /**
     * The id of the prompt; empty for `Create`.
     */
    promptId: string;
    /**
     * The version the action is about.
     */
    version: string;
    /**
     * The version the environment served before (`Publish`, `Rollback`).
     */
    fromVersion: string;
    /**
     * The environment (`Publish`, `Rollback`, `UpdateConfig`).
     */
    environment: string;
    /**
     * The reason or the review comment.
     */
    reason: string;
    /**
     * The new template text (`Save`).
     */
    text: string;
    /**
     * The change note (`Save`).
     */
    note: string;
    /**
     * The variables detected in the text (`Save`).
     */
    variables: PromptVariableModel[];
    /**
     * The new owner (`TransferOwnership`).
     */
    ownerId: string;
    /**
     * The resulting co-owners (`TransferOwnership`, `UpdateCoOwners`).
     */
    coOwnerIds: string[];
    /**
     * The configuration (`UpdateConfig`); `null` for other actions.
     */
    config: { modelId: string; temperature: number; maxTokens: number; variableDefaults: Object };
    /**
     * Set to `true` to cancel the action.
     */
    cancel: boolean;
}

/**
 * Arguments of `tabChange`.
 */
export interface PromptLibraryTabEventArgs {
    /**
     * The tab to show.
     */
    tab: PromptLibraryTab;
    /**
     * The tab shown before.
     */
    previousTab: PromptLibraryTab;
    /**
     * `true` when the user made the change.
     */
    isInteracted: boolean;
    /**
     * Set to `true` to keep the current tab.
     */
    cancel: boolean;
}

/**
 * Arguments of `usePrompt`.
 */
export interface PromptLibraryUseEventArgs {
    /**
     * The id of the prompt.
     */
    promptId: string;
    /**
     * The version.
     */
    version: string;
    /**
     * The active environment.
     */
    environment: string;
    /**
     * The rendered text.
     */
    text: string;
    /**
     * The variable values.
     */
    values: Object;
    /**
     * The active environment configuration after redaction.
     */
    config: Object;
    /**
     * Set to `true` to stop.
     */
    cancel: boolean;
}

/**
 * Arguments of `environmentChange`.
 */
export interface PromptLibraryEnvironmentEventArgs {
    /**
     * The environment to show.
     */
    environment: string;
    /**
     * The environment shown before.
     */
    previousEnvironment: string;
    /**
     * `true` when an environment form has unsaved changes.
     */
    hasUnsavedChanges: boolean;
    /**
     * Set to `true` to keep the current environment.
     */
    cancel: boolean;
}

/**
 * Arguments of `searchChange` and `filterChange`.
 */
export interface PromptLibraryFilterEventArgs {
    /**
     * The search text.
     */
    searchText: string;
    /**
     * The filter.
     */
    filter: PromptLibraryFilterModel;
    /**
     * Set to `true` to keep the current search or filter.
     */
    cancel: boolean;
}

/**
 * Arguments of `variableChange`.
 */
export interface PromptLibraryVariableEventArgs {
    /**
     * The variable name.
     */
    name: string;
    /**
     * The new value.
     */
    value: PromptValue;
    /**
     * Every value.
     */
    values: Object;
}

interface FieldEntry {
    control: { element: HTMLElement; destroy: () => void };
    field: PromptVariableField;
    wrapper: HTMLElement;
}

interface ConfigRow {
    wrap?: HTMLElement;
    input: HTMLInputElement;
    error: HTMLElement;
}

interface ObserverCtor {
    new (callback: () => void): ObserverLike;
}

interface ObserverLike {
    observe: (el: Element) => void;
    disconnect: () => void;
}

interface HistoryEntry {
    kind: string;
    time: number;
    order: number;
    version?: PromptVersionModel;
    deployment?: PromptDeploymentModel;
}

interface ConfirmOptions {
    action: string;
    title: string;
    body: string;
    confirmLabel: string;
    danger: boolean;
    opener?: HTMLElement;
    className?: string;
    alert?: boolean;
    fields?: (host: HTMLElement) => void;
    canConfirm?: () => boolean;
    onConfirm: () => void;
}

interface Snapshot {
    id: string;
    status: string;
    pins: { [environment: string]: string };
    ownerId: string;
    ownerName: string;
    versions: number;
    deployments: number;
    reviews: number;
}

interface ConfigDraft {
    modelId: string;
    temperature: number;
    maxTokens: number;
    defaults: { [name: string]: string };
    dirty: boolean;
    base: string;
    promptId: string;
}

/**
 * Escapes text for an EJ2 control that reads its string as HTML, so application data is always shown as text.
 *
 * @param {string} text - The text.
 * @returns {string} The escaped text.
 * @hidden
 */
function escapeHtml(text: string): string {
    return String(text === null || text === undefined ? '' : text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const LIST_CHUNK: number = 100;
const LIST_CHUNK_THRESHOLD: number = 200;
const LONG_PRESS: number = 500;
const STATUS_KEYS: { [status: string]: string } = {
    Draft: 'statusDraft', InReview: 'statusInReview', ChangesRequested: 'statusChangesRequested', Approved: 'statusApproved',
    Published: 'statusPublished', Rejected: 'statusRejected', Deprecated: 'statusDeprecated'
};
const ALL_STATUSES: PromptStatus[] = ['Draft', 'InReview', 'ChangesRequested', 'Approved', 'Published', 'Rejected', 'Deprecated'];
const SORTS: { id: PromptSortBy; key: string }[] = [
    { id: 'Updated', key: 'sortUpdated' }, { id: 'Name', key: 'sortName' }, { id: 'Status', key: 'sortStatus' }
];

/**
 * A variable of a template.
 */
export class PromptVariable extends ChildProperty<PromptVariable> {
    /**
     * The placeholder name, as in `{{ name }}`.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * The label; the name when empty.
     *
     * @default ''
     */
    @Property('')
    public label: string;

    /**
     * The type: `Text`, `Multiline`, `Number`, `Select` or `Boolean`.
     *
     * @default 'Text'
     */
    @Property('Text')
    public type: string;

    /**
     * Whether a value is required.
     *
     * @default false
     */
    @Property(false)
    public required: boolean;

    /**
     * The default value.
     *
     * @default null
     */
    @Property(null)
    public defaultValue: string | number | boolean;

    /**
     * The options of a `Select`.
     *
     * @default []
     */
    @Property([])
    public options: string[];

    /**
     * A RegExp source that a `Text` or `Multiline` value must match.
     *
     * @default ''
     */
    @Property('')
    public pattern: string;

    /**
     * The message of a failed pattern; empty uses `<Label> has an invalid format`.
     *
     * @default ''
     */
    @Property('')
    public patternMessage: string;

    /**
     * The lowest `Number`.
     *
     * @default null
     */
    @Property(null)
    public min: number;

    /**
     * The highest `Number`.
     *
     * @default null
     */
    @Property(null)
    public max: number;

    /**
     * Help text shown under the field.
     *
     * @default ''
     */
    @Property('')
    public description: string;
}

/**
 * One version of a prompt. Versions are append-only: the application adds a new one instead of editing one.
 */
export class PromptVersion extends ChildProperty<PromptVersion> {
    /**
     * The version name, for example `3`. Versions are ordered by their position in `versions`.
     *
     * @default ''
     */
    @Property('')
    public version: string;

    /**
     * The template text.
     *
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * The declared variables.
     *
     * @default []
     */
    @Collection<PromptVariableModel>([], PromptVariable)
    public variables: PromptVariableModel[];

    /**
     * The author.
     *
     * @default null
     */
    @Property(null)
    public author: PromptUser;

    /**
     * When the version was created.
     *
     * @default null
     */
    @Property(null)
    public createdAt: Date | number;

    /**
     * The change note.
     *
     * @default ''
     */
    @Property('')
    public note: string;

    /**
     * The status the version reached.
     *
     * @default 'Draft'
     */
    @Property('Draft')
    public status: PromptStatus;
}

/**
 * One entry of the append-only deployment log.
 */
export class PromptDeployment extends ChildProperty<PromptDeployment> {
    /**
     * The environment.
     *
     * @default ''
     */
    @Property('')
    public environment: string;

    /**
     * `Publish` or `Rollback`.
     *
     * @default 'Publish'
     */
    @Property('Publish')
    public action: string;

    /**
     * The version the environment serves after the action.
     *
     * @default ''
     */
    @Property('')
    public version: string;

    /**
     * The version the environment served before; empty when nothing was pinned.
     *
     * @default ''
     */
    @Property('')
    public fromVersion: string;

    /**
     * Who did it.
     *
     * @default null
     */
    @Property(null)
    public by: PromptUser;

    /**
     * When.
     *
     * @default null
     */
    @Property(null)
    public at: Date | number;

    /**
     * The reason.
     *
     * @default ''
     */
    @Property('')
    public reason: string;
}

/**
 * One review decision.
 */
export class PromptReview extends ChildProperty<PromptReview> {
    /**
     * The version that was reviewed.
     *
     * @default ''
     */
    @Property('')
    public version: string;

    /**
     * The reviewer.
     *
     * @default null
     */
    @Property(null)
    public reviewer: PromptUser;

    /**
     * `Approve`, `RequestChanges` or `Reject`.
     *
     * @default 'Approve'
     */
    @Property('Approve')
    public decision: string;

    /**
     * The comment.
     *
     * @default ''
     */
    @Property('')
    public comment: string;

    /**
     * When.
     *
     * @default null
     */
    @Property(null)
    public at: Date | number;
}

/**
 * The configuration of one environment of a prompt.
 */
export class PromptEnvironmentConfig extends ChildProperty<PromptEnvironmentConfig> {
    /**
     * The environment name.
     *
     * @default ''
     */
    @Property('')
    public environment: string;

    /**
     * The pinned version; empty when none.
     *
     * @default ''
     */
    @Property('')
    public version: string;

    /**
     * The model id.
     *
     * @default ''
     */
    @Property('')
    public modelId: string;

    /**
     * The temperature.
     *
     * @default null
     */
    @Property(null)
    public temperature: number;

    /**
     * The token limit.
     *
     * @default null
     */
    @Property(null)
    public maxTokens: number;

    /**
     * The default value of each variable in this environment.
     *
     * @default null
     */
    @Property(null)
    public variableDefaults: { [name: string]: string | number | boolean };

    /**
     * Read-only settings; they are redacted before they are shown.
     *
     * @default null
     */
    @Property(null)
    public settings: Object;
}

/**
 * A reusable prompt template with its history.
 */
export class PromptTemplate extends ChildProperty<PromptTemplate> {
    /**
     * The id.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * The name.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * The description.
     *
     * @default ''
     */
    @Property('')
    public description: string;

    /**
     * The tags.
     *
     * @default []
     */
    @Property([])
    public tags: string[];

    /**
     * The owner.
     *
     * @default null
     */
    @Property(null)
    public owner: PromptUser;

    /**
     * The co-owners.
     *
     * @default []
     */
    @Property([])
    public coOwners: PromptUser[];

    /**
     * The status of the latest version; the application sets it.
     *
     * @default 'Draft'
     */
    @Property('Draft')
    public status: PromptStatus;

    /**
     * The latest version; empty means the last item of `versions`.
     *
     * @default ''
     */
    @Property('')
    public latestVersion: string;

    /**
     * The versions, oldest first.
     *
     * @default []
     */
    @Collection<PromptVersionModel>([], PromptVersion)
    public versions: PromptVersionModel[];

    /**
     * The configuration of each environment.
     *
     * @default []
     */
    @Collection<PromptEnvironmentConfigModel>([], PromptEnvironmentConfig)
    public environments: PromptEnvironmentConfigModel[];

    /**
     * The deployment log, oldest first.
     *
     * @default []
     */
    @Collection<PromptDeploymentModel>([], PromptDeployment)
    public deployments: PromptDeploymentModel[];

    /**
     * The review decisions, oldest first.
     *
     * @default []
     */
    @Collection<PromptReviewModel>([], PromptReview)
    public reviews: PromptReviewModel[];

    /**
     * Who submitted the version under review.
     *
     * @default null
     */
    @Property(null)
    public submittedBy: PromptUser;

    /**
     * When it was submitted.
     *
     * @default null
     */
    @Property(null)
    public submittedAt: Date | number;

    /**
     * When the prompt last changed.
     *
     * @default null
     */
    @Property(null)
    public updatedAt: Date | number;
}

/**
 * What the current user may do. A flag that is `true` still depends on the roles of the user for the prompt.
 */
export class PromptLibraryPermissions extends ChildProperty<PromptLibraryPermissions> {
    /**
     * May create and duplicate prompts.
     *
     * @default true
     */
    @Property(true)
    public create: boolean;

    /**
     * May edit prompts.
     *
     * @default true
     */
    @Property(true)
    public edit: boolean;

    /**
     * May delete prompts.
     *
     * @default true
     */
    @Property(true)
    public delete: boolean;

    /**
     * May submit prompts for review.
     *
     * @default true
     */
    @Property(true)
    public submit: boolean;

    /**
     * May review prompts.
     *
     * @default true
     */
    @Property(true)
    public review: boolean;

    /**
     * May publish versions.
     *
     * @default true
     */
    @Property(true)
    public publish: boolean;

    /**
     * May roll an environment back.
     *
     * @default true
     */
    @Property(true)
    public rollback: boolean;

    /**
     * May deprecate prompts.
     *
     * @default true
     */
    @Property(true)
    public deprecate: boolean;

    /**
     * May transfer ownership.
     *
     * @default true
     */
    @Property(true)
    public transferOwnership: boolean;

    /**
     * May edit environment configuration.
     *
     * @default true
     */
    @Property(true)
    public configure: boolean;
}

/**
 * The filter of the list. Values within one field are OR-ed and the fields are AND-ed.
 */
export class PromptLibraryFilter extends ChildProperty<PromptLibraryFilter> {
    /**
     * Keep prompts that have one of these tags.
     *
     * @default []
     */
    @Property([])
    public tags: string[];

    /**
     * Keep prompts owned by one of these user ids.
     *
     * @default []
     */
    @Property([])
    public owners: string[];

    /**
     * Keep prompts that have one of these statuses.
     *
     * @default []
     */
    @Property([])
    public statuses: PromptStatus[];

    /**
     * Keep prompts the current user owns or co-owns.
     *
     * @default false
     */
    @Property(false)
    public mine: boolean;
}

/**
 * The PromptLibrary primitive: a library of reusable prompt templates with variables, version history, environment
 * configuration, ownership, an approval workflow, publishing and rollback. The application owns the data and applies
 * every change by setting properties.
 */
@NotifyPropertyChanges
export class PromptLibraryPrimitive extends PrimitiveBase implements INotifyPropertyChanged {
    /**
     * The prompts. The application owns them.
     *
     * @default []
     */
    @Collection<PromptTemplateModel>([], PromptTemplate)
    public prompts: PromptTemplateModel[];

    /**
     * The id of the prompt shown in the detail pane.
     *
     * @default ''
     */
    @Property('')
    public selectedPromptId: string;

    /**
     * The version shown; empty means the latest.
     *
     * @default ''
     */
    @Property('')
    public selectedVersion: string;

    /**
     * The environment names, in switcher order.
     *
     * @default ['Development', 'Staging', 'Production']
     */
    @Property(['Development', 'Staging', 'Production'])
    public environments: string[];

    /**
     * The active environment; empty means the first one.
     *
     * @default ''
     */
    @Property('')
    public activeEnvironment: string;

    /**
     * The environments whose Publish needs an approved version and a confirmation.
     *
     * @default ['Production']
     */
    @Property(['Production'])
    public protectedEnvironments: string[];

    /**
     * The environment that configuration drift is measured against; empty means the last protected environment.
     *
     * @default ''
     */
    @Property('')
    public driftBaseline: string;

    /**
     * The values of the template variables.
     *
     * @default {}
     */
    @Property({})
    public variableValues: { [name: string]: string | number | boolean };

    /**
     * The search text.
     *
     * @default ''
     */
    @Property('')
    public searchText: string;

    /**
     * The filter of the list.
     *
     * @default {}
     */
    @Complex<PromptLibraryFilterModel>({}, PromptLibraryFilter)
    public filter: PromptLibraryFilterModel;

    /**
     * The sort order: `Updated`, `Name` or `Status`.
     *
     * @default 'Updated'
     */
    @Property('Updated')
    public sortBy: PromptSortBy;

    /**
     * The current user. It drives the roles; without one the user has no ownership role.
     *
     * @default null
     */
    @Property(null)
    public currentUser: PromptUser;

    /**
     * The users a prompt can be transferred to or shared with.
     *
     * @default []
     */
    @Property([])
    public users: PromptUser[];

    /**
     * The models an environment can use.
     *
     * @default []
     */
    @Property([])
    public models: { id: string; name: string }[];

    /**
     * Shows skeleton placeholders instead of the list and the detail.
     *
     * @default false
     */
    @Property(false)
    public loading: boolean;

    /**
     * Hides every action that changes data.
     *
     * @default false
     */
    @Property(false)
    public readOnly: boolean;

    /**
     * What the current user may do.
     *
     * @default {}
     */
    @Complex<PromptLibraryPermissionsModel>({}, PromptLibraryPermissions)
    public permissions: PromptLibraryPermissionsModel;

    /**
     * Hides Approve, Request changes and Reject from the submitter and the author of the version under review.
     *
     * @default true
     */
    @Property(true)
    public preventSelfApproval: boolean;

    /**
     * Requires a comment for Request changes and Reject.
     *
     * @default true
     */
    @Property(true)
    public requireReviewComment: boolean;

    /**
     * Requires a change note when saving a new version.
     *
     * @default true
     */
    @Property(true)
    public requireChangeNote: boolean;

    /**
     * Requires a reason for a rollback.
     *
     * @default true
     */
    @Property(true)
    public requireRollbackReason: boolean;

    /**
     * How menus and panels open: a popover, a bottom sheet, or by viewport width.
     *
     * @default 'Auto'
     */
    @Property('Auto')
    public popupMode: FloatingMode;

    /**
     * The layout: `Auto`, `Split` or `Stacked`.
     *
     * @default 'Auto'
     */
    @Property('Auto')
    public layout: PromptLibraryLayout;

    /**
     * The width of the list pane in the split layout, as a CSS length.
     *
     * @default '320px'
     */
    @Property('320px')
    public listPaneSize: string;

    /**
     * The delay in milliseconds before typing in the search box raises `searchChange`.
     *
     * @default 200
     */
    @Property(200)
    public searchDelay: number;

    /**
     * Estimates the tokens of a text; the preview shows `~N tokens` when it is set.
     *
     * @default null
     */
    @Property(null)
    public tokenEstimator: (text: string) => number;

    /**
     * Redaction settings for the environment settings; empty uses the defaults.
     *
     * @default null
     */
    @Property(null)
    public redactionSettings: RedactionSettings;

    /**
     * The active detail tab.
     *
     * @default 'Template'
     */
    @Property('Template')
    public activeTab: PromptLibraryTab;

    /**
     * Shows the search box.
     *
     * @default true
     */
    @Property(true)
    public showSearch: boolean;

    /**
     * Shows the Filter button.
     *
     * @default true
     */
    @Property(true)
    public showFilters: boolean;

    /**
     * Shows the variables form.
     *
     * @default true
     */
    @Property(true)
    public showVariables: boolean;

    /**
     * Shows the preview.
     *
     * @default true
     */
    @Property(true)
    public showPreview: boolean;

    /**
     * Shows the Versions tab.
     *
     * @default true
     */
    @Property(true)
    public showVersions: boolean;

    /**
     * Shows the Environments tab and the environment switcher.
     *
     * @default true
     */
    @Property(true)
    public showEnvironments: boolean;

    /**
     * Shows the Reviews tab.
     *
     * @default true
     */
    @Property(true)
    public showReviews: boolean;

    /**
     * A CSS class for the search icon; empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public searchIconCss: string;

    /**
     * A CSS class for the filter icon; empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public filterIconCss: string;

    /**
     * A CSS class for the New prompt icon; empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public newIconCss: string;

    /**
     * A CSS class for the copy icon; empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public copyIconCss: string;

    /**
     * A CSS class for the history icon; empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public historyIconCss: string;

    /**
     * A CSS class for the Back icon; empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public backIconCss: string;

    /**
     * A CSS class for the More icon; empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public moreIconCss: string;

    /**
     * Replaces the content of a list item. The context is `{ data, state, actions }`.
     *
     * @default null
     */
    @Property(null)
    public itemTemplate: string | Function;

    /**
     * Replaces the content of the detail header.
     *
     * @default null
     */
    @Property(null)
    public detailHeaderTemplate: string | Function;

    /**
     * Replaces the content of the preview.
     *
     * @default null
     */
    @Property(null)
    public previewTemplate: string | Function;

    /**
     * Replaces the content of a version entry.
     *
     * @default null
     */
    @Property(null)
    public versionTemplate: string | Function;

    /**
     * Replaces the content of the review panel.
     *
     * @default null
     */
    @Property(null)
    public reviewTemplate: string | Function;

    /**
     * Replaces the content of the empty state.
     *
     * @default null
     */
    @Property(null)
    public emptyTemplate: string | Function;

    /**
     * Triggers when the PromptLibrary is created.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Object>;

    /**
     * Triggers before the user selects another prompt. Set `cancel` to keep the selection.
     *
     * @event selectionChange
     */
    @Event()
    public selectionChange: EmitType<PromptLibrarySelectEventArgs>;

    /**
     * Triggers before the user chooses another version. Set `cancel` to keep the version.
     *
     * @event versionSelect
     */
    @Event()
    public versionSelect: EmitType<PromptLibrarySelectEventArgs>;

    /**
     * Triggers before the user selects another tab. Set `cancel` to keep the tab.
     *
     * @event tabChange
     */
    @Event()
    public tabChange: EmitType<PromptLibraryTabEventArgs>;

    /**
     * Triggers after the user stops typing in the search box. Set `cancel` to keep the search.
     *
     * @event searchChange
     */
    @Event()
    public searchChange: EmitType<PromptLibraryFilterEventArgs>;

    /**
     * Triggers before the filter changes. Set `cancel` to keep the filter.
     *
     * @event filterChange
     */
    @Event()
    public filterChange: EmitType<PromptLibraryFilterEventArgs>;

    /**
     * Triggers when the value of a variable changes.
     *
     * @event variableChange
     */
    @Event()
    public variableChange: EmitType<PromptLibraryVariableEventArgs>;

    /**
     * Triggers when Use prompt passes validation. Set `cancel` to stop.
     *
     * @event usePrompt
     */
    @Event()
    public usePrompt: EmitType<PromptLibraryUseEventArgs>;

    /**
     * Triggers before the user selects another environment. Set `cancel` to keep the environment.
     *
     * @event environmentChange
     */
    @Event()
    public environmentChange: EmitType<PromptLibraryEnvironmentEventArgs>;

    /**
     * Triggers when an action is chosen and, where needed, confirmed. The application applies it. Set `cancel` to
     * cancel the action.
     *
     * @event promptAction
     */
    @Event()
    public promptAction: EmitType<PromptLibraryActionEventArgs>;

    private idPrefix: string;
    private listPane: HTMLElement;
    private toolbarEl: HTMLElement;
    private searchHost: HTMLElement;
    private searchBox: TextBox;
    private filterButton: HTMLButtonElement;
    private searchIcon: HTMLElement;
    private filterBadge: HTMLElement;
    private sortButton: DropDownButton;
    private newButton: Button;
    private chipsEl: HTMLElement;
    private countEl: HTMLElement;
    private listEl: HTMLElement;
    private detailEl: HTMLElement;
    private searchTimer: number;
    private listLimit: number;
    private activeId: string;
    private typeAhead: string;
    private typeAheadTimer: number;
    private filterFloating: FloatingHandle;
    private filterPanel: HTMLElement;
    private filterBoxes: { box: CheckBox; kind: string; value: string }[];
    private syncing: boolean;
    private destroying: boolean;
    private tabs: Tab;
    private tabPanels: { [tab: string]: HTMLElement };
    private versionPicker: DropDownList;
    private tooltip: Tooltip;
    private owned: { destroy: () => void }[];
    private fieldControls: { [name: string]: FieldEntry };
    private touched: { [name: string]: boolean };
    private previewEl: HTMLElement;
    private templateEl: HTMLElement;
    private editing: boolean;
    private editPromptId: string;
    private editBaseText: string;
    private editVersionCount: number;
    private draftText: string;
    private draftNote: string;
    private editorEl: HTMLElement;
    private noteEl: HTMLElement;
    private detectedEl: HTMLElement;
    private menuFloating: FloatingHandle;
    private longPressTimer: number;
    private suppressClick: boolean;
    private rebuilding: boolean;
    private dialog: Dialog;
    private dialogHost: HTMLElement;
    private dialogApi: { setConfirmEnabled: (enabled: boolean) => void };
    private dialogChildren: { destroy: () => void }[];
    private reviewComment: string;
    private configDrafts: { [environment: string]: ConfigDraft };
    private chipList: ChipList;
    private resizeObserver: ObserverLike;
    private splitter: Splitter;
    private splitHost: HTMLElement;
    private layoutName: string;
    private sizeName: string;
    private reviewStepper: Stepper = null;
    private view: string;
    private ready: boolean;
    private readyFrame: number;
    private resizeFrame: number;
    private motionTimers: number[];
    private motionCleanups: (() => void)[];
    private listSkeletons: Skeleton[];
    private snapshot: Snapshot;
    private copyTimer: number;
    private actionOwned: { destroy: () => void }[];
    private envOwned: { destroy: () => void }[];
    private versionOwned: { destroy: () => void }[];

    /**
     * Constructor for creating the PromptLibrary primitive.
     *
     * @param {PromptLibraryPrimitiveModel} options - The PromptLibrary model.
     * @param {string | HTMLElement} element - The element or selector to render the PromptLibrary on.
     */
    public constructor(options?: PromptLibraryPrimitiveModel, element?: string | HTMLElement) {
        super(options, element);
    }

    /**
     * Selects a prompt as if the application had set `selectedPromptId`. No event is raised.
     *
     * @param {string} id - The id of the prompt.
     * @returns {void}
     */
    public selectPrompt(id: string): void {
        this.setProperties({ selectedPromptId: id, selectedVersion: '' });
    }

    /**
     * Clears the search text and every filter value without raising events.
     *
     * @returns {void}
     */
    public clearFilters(): void {
        this.setProperties({ searchText: '', filter: { tags: [], owners: [], statuses: [], mine: false } });
    }

    /**
     * Moves focus to the search box.
     *
     * @returns {void}
     */
    public focusSearch(): void {
        if (this.searchBox && this.searchBox.element) {
            this.searchBox.element.focus();
        }
    }

    /**
     * Returns the component name.
     *
     * @returns {string} `promptlibrary`.
     * @private
     */
    protected getComponentName(): string {
        return 'promptlibrary';
    }

    /**
     * Returns the persisted state: `activeTab`, `sortBy` and `activeEnvironment`. Prompt data is never persisted.
     *
     * @returns {string} The persisted data.
     * @private
     */
    protected getPersistData(): string {
        return this.addOnPersist(['activeTab', 'sortBy', 'activeEnvironment']);
    }

    /**
     * Returns the default English strings of the `promptlibrary` L10n namespace.
     *
     * @returns {Object} The strings by key.
     * @private
     */
    protected defaultLocale(): { [key: string]: string } {
        return {
            statusDraft: 'Draft', statusInReview: 'In review', statusChangesRequested: 'Changes requested', statusApproved: 'Approved',
            statusPublished: 'Published', statusRejected: 'Rejected', statusDeprecated: 'Deprecated',
            actionCreate: 'New prompt', actionDuplicate: 'Duplicate', actionEdit: 'Edit', actionEditAsDraft: 'Edit as new draft',
            actionDelete: 'Delete', actionSubmitForReview: 'Submit for review', actionWithdraw: 'Withdraw', actionApprove: 'Approve',
            actionRequestChanges: 'Request changes', actionReject: 'Reject', actionPublish: 'Publish', actionDeprecate: 'Deprecate',
            search: 'Search prompts', filter: 'Filter', sort: 'Sort', sortUpdated: 'Recently updated', sortName: 'Name',
            sortStatus: 'Status', clearFilters: 'Clear filters', mine: 'Mine', noPrompts: 'No prompts yet',
            noResults: 'No prompts match your search', promptsCount: '{0} prompts', promptsCountOne: '{0} prompt',
            prompts: 'Prompts', selectPrompt: 'Select a prompt to see its details', showMore: 'Show more',
            moreActionsFor: 'More actions for {0}', removeFilter: 'Remove filter {0}', filters: 'Filters',
            filterStatus: 'Status', filterOwner: 'Owner', filterTag: 'Tags', activeFilters: '{0} active filters',
            justNow: 'just now', minutesAgo: '{0}m ago', hoursAgo: '{0}h ago', daysAgo: '{0}d ago',
            pinLabel: '{0}: v{1}', pinNone: '{0}: not published', template: 'Template', versions: 'Versions',
            environments: 'Environments', reviews: 'Reviews', variables: 'Variables', preview: 'Preview',
            usePrompt: 'Use prompt', copy: 'Copy', copied: 'Copied', compare: 'Compare', from: 'From', to: 'To', swap: 'Swap',
            rollback: 'Roll back', rollbackTo: 'Roll back to', reason: 'Reason', reasonRequired: 'Give a reason for the rollback',
            confirm: 'Confirm', cancel: 'Cancel', required: '{0} is required', invalidNumber: '{0} must be a number',
            outOfRange: '{0} must be between {1} and {2}', invalidPattern: '{0} has an invalid format',
            invalidOption: 'Choose one of the listed options', undeclared: 'Undeclared', changeNote: 'Change note',
            changeNoteRequired: 'Describe what changed', viewingVersion: 'Viewing v{0} \u2014 latest is v{1}', viewLatest: 'View latest',
            waitingForReviewer: 'Waiting for another reviewer', comment: 'Comment',
            commentRequiredRequestChanges: 'A comment is required to request changes', commentRequiredReject: 'A comment is required to reject',
            approvalRequiredToPublish: 'Approval required to publish to {0}', stepDraft: 'Draft', stepInReview: 'In review',
            stepApproved: 'Approved', stepPublished: 'Published', back: 'Back', more: 'More', owner: 'Owner', coOwner: 'Co-owner',
            transferOwnership: 'Transfer ownership', transfer: 'Transfer', chooseOwner: 'New owner', keepAsCoOwner: 'Keep {0} as co-owner',
            editCoOwners: 'Edit co-owners', editConfiguration: 'Edit', save: 'Save', discard: 'Discard', model: 'Model',
            temperature: 'Temperature', maxTokens: 'Max tokens', variableDefaults: 'Variable defaults', settings: 'Settings',
            differsFrom: 'Differs from {0}: {1}', latestIs: 'Latest is v{0}', protected: 'Protected', showChanges: 'Show changes',
            hideChanges: 'Hide changes', confirmPublishTitle: 'Publish v{0} to {1}?', confirmPublishBody: '{0} currently serves v{1}.',
            confirmRollbackTitle: 'Roll back {0}', confirmRollbackBody: '{0} currently serves v{1}. It will serve v{2} immediately.',
            confirmDeleteTitle: 'Delete "{0}"?', confirmDeprecateTitle: 'Deprecate "{0}"?', nothingPublished: 'Nothing is published to {0} yet.',
            publishedTo: 'Published v{0} to {1}', rolledBack: 'Rolled back {0} from v{1} to v{2}', updatedBy: 'Updated {0} by {1}',
            modelRequired: 'Model is required', temperatureRange: 'Temperature must be between 0 and 2', maxTokensRange: 'Max tokens must be between 1 and 32000',
            publishedBy: 'Published by {0} \u00b7 {1}', rolledBackBy: 'Rolled back by {0} \u00b7 {1}', publishVersion: 'Publish v{0}',
            statusAnnounce: 'Status: {0}', nowServes: '{0} now serves v{1}', ownerAnnounce: 'Owner: {0}',
            loading: 'Loading', characters: '{0} characters', tokens: '~{0} tokens', updatedAt: 'Updated {0}',
            detectedVariables: 'Detected variables', noVariables: 'No variables', fieldsNeedAttention: '{0} fields need attention',
            confirmDeleteBody: 'This removes the prompt and all of its versions.', confirmDeprecateBody: 'Environments keep serving it, but the prompt is marked as retired.',
            submittedBy: 'Submitted by {0} \u00b7 {1}', editorLabel: 'Template text', moreActions: 'More actions', owners: 'Owner and co-owners', templateText: 'Template'
        };
    }

    /**
     * Renders the list pane and the detail pane.
     *
     * @returns {void}
     * @private
     */
    protected render(): void {
        this.idPrefix = this.element.id || getUniqueID('e-promptlibrary');
        this.listLimit = LIST_CHUNK;
        this.activeId = '';
        this.typeAhead = '';
        this.filterBoxes = [];
        this.owned = [];
        this.tabPanels = {};
        this.fieldControls = {};
        this.touched = {};
        this.configDrafts = {};
        this.motionTimers = [];
        this.motionCleanups = [];
        this.listSkeletons = [];
        this.actionOwned = [];
        this.envOwned = [];
        this.versionOwned = [];
        this.ready = false;
        this.view = this.selectedPromptId ? 'detail' : 'list';
        this.renderListPane();
        this.detailEl = this.createElement('div', { className: 'e-promptlibrary-detail' });
        this.element.appendChild(this.detailEl);
        this.measure();
        this.applyLayout(true);
        this.updateRootState();
        this.refreshList(false);
        this.renderDetail();
        this.observeSize();
        this.readyFrame = window.requestAnimationFrame((): void => {
            this.readyFrame = null;
            if (!this.isDestroyed) {
                this.ready = true;
                this.setState({ ready: true });
            }
        });
    }

    // ------------------------------------------------------------------------------------------------ layout

    private cssPixels(name: string, fallback: number): number {
        const value: string = window.getComputedStyle(this.element).getPropertyValue(name).trim();
        const parsed: number = parseFloat(value);
        return value && isFinite(parsed) && /px$/.test(value) ? parsed : fallback;
    }

    private measure(): void {
        const width: number = this.element.clientWidth || this.element.getBoundingClientRect().width;
        const split: number = this.cssPixels('--e-promptlibrary-split-breakpoint', 768);
        const compact: number = this.cssPixels('--e-promptlibrary-compact-breakpoint', 480);
        this.sizeName = width > split ? 'lg' : (width > compact ? 'md' : 'sm');
        if (this.layout === 'Split') {
            this.layoutName = 'split';
        } else if (this.layout === 'Stacked') {
            this.layoutName = 'stacked';
        } else {
            this.layoutName = width > split ? 'split' : 'stacked';
        }
    }

    private observeSize(): void {
        const Observer: ObserverCtor = (window as Object as { ResizeObserver: ObserverCtor }).ResizeObserver;
        if (typeof Observer === 'function') {
            this.resizeObserver = new Observer((): void => {
                // Apply the change in the next frame, so a layout change does not loop the observer.
                if (this.resizeFrame) {
                    return;
                }
                this.resizeFrame = window.requestAnimationFrame((): void => {
                    this.resizeFrame = null;
                    this.onResize();
                });
            });
            this.resizeObserver.observe(this.element);
        }
    }

    private onResize(): void {
        if (this.isDestroyed || !this.detailEl) {
            return;
        }
        const previousLayout: string = this.layoutName;
        const previousSize: string = this.sizeName;
        this.measure();
        if (previousLayout === this.layoutName && previousSize === this.sizeName) {
            return;
        }
        this.applyLayout(false);
        if (previousLayout !== this.layoutName || (previousSize === 'sm') !== (this.sizeName === 'sm')) {
            this.renderDetail();
        }
    }

    private isTouch(): boolean {
        const coarse: boolean = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
        return this.sizeName === 'sm' || coarse;
    }

    private applyLayout(initial: boolean): void {
        const stacked: boolean = this.layoutName === 'stacked';
        const touch: boolean = this.isTouch();
        this.element.classList.toggle('e-bigger', touch);
        if (stacked) {
            this.destroySplitter();
            if (!this.view) {
                this.view = this.selectedPromptId ? 'detail' : 'list';
            }
            this.setState({ layout: 'stacked', size: this.sizeName, view: this.view, touch: touch ? true : null });
            this.applyView();
        } else {
            this.setState({ layout: 'split', size: this.sizeName, view: null, touch: touch ? true : null });
            this.listPane.hidden = false;
            this.detailEl.hidden = false;
            this.ensureSplitter(initial);
        }
    }

    private applyView(): void {
        const detail: boolean = this.view === 'detail';
        this.listPane.hidden = detail;
        this.detailEl.hidden = !detail;
        this.listPane.removeAttribute('inert');
        this.detailEl.removeAttribute('inert');
    }

    private ensureSplitter(initial: boolean): void {
        if (this.splitter) {
            return;
        }
        this.splitHost = this.createElement('div', { className: 'e-promptlibrary-splitter' });
        this.element.insertBefore(this.splitHost, this.listPane);
        this.splitter = new Splitter({
            width: '100%', height: '100%', enableRtl: this.enableRtl, locale: this.loc(),
            paneSettings: [{ size: this.listPaneSize, min: '240px', max: '50%', resizable: true }, { resizable: true }]
        });
        this.splitter.appendTo(this.splitHost);
        const panes: HTMLElement[] = [].slice.call(this.splitHost.querySelectorAll('.e-splitter > .e-pane, :scope > .e-pane'));
        panes[0].appendChild(this.listPane);
        panes[1].appendChild(this.detailEl);
        if (!initial) {
            this.setState({ ready: this.ready ? true : null });
        }
    }

    private destroySplitter(): void {
        if (!this.splitter) {
            return;
        }
        this.element.insertBefore(this.listPane, this.splitHost);
        this.element.insertBefore(this.detailEl, this.splitHost);
        this.splitter.destroy();
        this.splitter = null;
        if (this.splitHost && this.splitHost.parentNode) {
            this.splitHost.parentNode.removeChild(this.splitHost);
        }
        this.splitHost = null;
    }

    private updateRootState(): void {
        this.setState({
            readonly: this.readOnly ? true : null, loading: this.loading ? true : null,
            status: this.currentPrompt() ? this.statusAttribute(normalizePromptStatus(this.currentPrompt().status)) : null
        });
        if (this.loading) {
            this.element.setAttribute('aria-busy', 'true');
        } else {
            this.element.removeAttribute('aria-busy');
        }
    }

    private showView(view: string): void {
        if (this.layoutName !== 'stacked') {
            return;
        }
        const previous: string = this.view;
        this.view = view;
        this.setState({ view: view });
        if (previous === view) {
            this.applyView();
            return;
        }
        const incoming: HTMLElement = view === 'detail' ? this.detailEl : this.listPane;
        const outgoing: HTMLElement = view === 'detail' ? this.listPane : this.detailEl;
        const ms: number = this.motionMs() * 1.25;
        if (!this.ready || ms <= 0) {
            this.applyView();
            return;
        }
        incoming.hidden = false;
        outgoing.setAttribute('inert', '');
        incoming.classList.add(view === 'detail' ? 'e-promptlibrary-view-in' : 'e-promptlibrary-view-back');
        outgoing.classList.add('e-promptlibrary-view-out');
        const done: () => void = (): void => {
            incoming.classList.remove('e-promptlibrary-view-in', 'e-promptlibrary-view-back');
            outgoing.classList.remove('e-promptlibrary-view-out');
            if (!this.isDestroyed && this.view === view) {
                this.applyView();
            }
        };
        this.motionTimers.push(window.setTimeout(done, ms + 50));
    }

    // ------------------------------------------------------------------------------------------------ motion

    private motionMs(): number {
        const own: string = window.getComputedStyle(this.element).getPropertyValue('--e-promptlibrary-motion-duration').trim();
        const base: string = window.getComputedStyle(this.element).getPropertyValue('--e-primitive-motion-duration').trim();
        const value: string = own || base;
        const parsed: number = parseFloat(value);
        if (!value || !isFinite(parsed)) {
            return 0;
        }
        return /ms$/.test(value) ? parsed : (/s$/.test(value) ? parsed * 1000 : parsed);
    }

    private playClass(element: Element, className: string, factor?: number): void {
        const ms: number = this.motionMs() * (factor || 1);
        if (!element || !this.ready || ms <= 0) {
            return;
        }
        element.classList.remove(className);
        element.classList.add(className);
        const clear: () => void = (): void => {
            element.classList.remove(className);
            element.removeEventListener('animationend', clear);
        };
        element.addEventListener('animationend', clear);
        this.motionCleanups.push((): void => element.removeEventListener('animationend', clear));
        this.motionTimers.push(window.setTimeout(clear, ms + 100));
    }

    private clearMotion(): void {
        for (const timer of this.motionTimers || []) {
            window.clearTimeout(timer);
        }
        for (const cleanup of this.motionCleanups || []) {
            cleanup();
        }
        this.motionTimers = [];
        this.motionCleanups = [];
        if (this.copyTimer) {
            window.clearTimeout(this.copyTimer);
            this.copyTimer = null;
        }
        if (this.readyFrame) {
            window.cancelAnimationFrame(this.readyFrame);
            this.readyFrame = null;
        }
        if (this.resizeFrame) {
            window.cancelAnimationFrame(this.resizeFrame);
            this.resizeFrame = null;
        }
    }

    /**
     * Applies property changes.
     *
     * @param {PromptLibraryPrimitiveModel} newProp - The new values.
     * @param {PromptLibraryPrimitiveModel} oldProp - The old values.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: PromptLibraryPrimitiveModel, oldProp: PromptLibraryPrimitiveModel): void {
        super.onPropertyChanged(newProp, oldProp);
        const before: Snapshot = this.snapshot;
        let list: boolean = false;
        let announce: boolean = false;
        let toolbar: boolean = false;
        let detail: boolean = false;
        let variables: boolean = false;
        let tab: boolean = false;
        let environment: boolean = false;
        let relayout: boolean = false;
        let effects: boolean = false;
        let animate: boolean = false;
        let rtl: boolean = false;
        for (const prop of Object.keys(newProp)) {
            switch (prop) {
            case 'searchText':
                this.setSearchValue(this.searchText);
                list = announce = true;
                break;
            case 'filter':
                this.syncFilterPanel();
                list = announce = true;
                break;
            case 'prompts':
                list = detail = effects = true;
                break;
            case 'environments':
            case 'currentUser':
                list = detail = true;
                break;
            case 'sortBy':
            case 'itemTemplate':
            case 'emptyTemplate':
            case 'moreIconCss':
                list = true;
                if (prop === 'sortBy') {
                    this.updateSortButton();
                }
                break;
            case 'variableValues':
                variables = true;
                break;
            case 'activeTab':
                tab = true;
                break;
            case 'activeEnvironment':
                environment = true;
                break;
            case 'selectedVersion':
            case 'protectedEnvironments':
            case 'driftBaseline':
            case 'users':
            case 'models':
            case 'preventSelfApproval':
            case 'requireReviewComment':
            case 'requireChangeNote':
            case 'requireRollbackReason':
            case 'redactionSettings':
            case 'tokenEstimator':
            case 'showVariables':
            case 'showPreview':
            case 'showVersions':
            case 'showEnvironments':
            case 'showReviews':
            case 'previewTemplate':
            case 'detailHeaderTemplate':
            case 'versionTemplate':
            case 'reviewTemplate':
            case 'copyIconCss':
            case 'historyIconCss':
            case 'backIconCss':
                detail = true;
                break;
            case 'selectedPromptId':
                if (this.layoutName === 'stacked') {
                    this.view = this.currentPrompt() ? 'detail' : 'list';
                    this.showView(this.view);
                }
                list = detail = animate = true;
                break;
            case 'locale':
                toolbar = list = detail = true;
                break;
            case 'readOnly':
            case 'permissions':
                toolbar = detail = list = true;
                break;
            case 'showSearch':
            case 'showFilters':
            case 'searchIconCss':
            case 'filterIconCss':
            case 'newIconCss':
                toolbar = true;
                break;
            case 'layout':
            case 'listPaneSize':
                relayout = true;
                break;
            case 'loading':
                list = detail = true;
                break;
            case 'enableRtl':
                rtl = toolbar = list = detail = true;
                break;
            case 'cssClass':
                this.swapSurfaceClasses(oldProp.cssClass, newProp.cssClass);
                break;
            case 'popupMode':
            case 'searchDelay':
                // Read when the surface opens or the next time the user types.
                break;
            }
        }
        if (rtl) {
            this.element.classList.toggle('e-rtl', !!this.enableRtl);
            for (const surface of [this.filterFloating, this.menuFloating]) {
                if (surface) {
                    surface.element.classList.toggle('e-rtl', !!this.enableRtl);
                }
            }
            if (this.splitter) {
                this.splitter.enableRtl = this.enableRtl;
                this.splitter.dataBind();
            }
        }
        if (relayout) {
            this.destroySplitter();
            this.measure();
            this.applyLayout(true);
            detail = true;
        }
        if (toolbar) {
            this.updateToolbar();
        }
        this.updateRootState();
        if (list) {
            this.refreshList(announce);
        }
        if (detail) {
            this.renderDetail(animate);
            if (effects) {
                this.applyChangeEffects(before);
            }
        } else if (environment) {
            this.patchEnvironment();
        } else if (tab) {
            this.selectTab();
            this.playClass(this.detailEl.querySelector('.e-promptlibrary-panel[data-tab="' + this.activeTab.toLowerCase() + '"]'), 'e-primitive-fade-in');
        } else if (variables) {
            this.syncVariableFields();
        }
    }

    private swapSurfaceClasses(previous: string, next: string): void {
        for (const surface of [this.filterFloating, this.menuFloating]) {
            if (surface) {
                for (const name of (previous || '').split(/\s+/).filter((c: string): boolean => !!c)) {
                    surface.element.classList.remove(name);
                }
                for (const name of (next || '').split(/\s+/).filter((c: string): boolean => !!c)) {
                    surface.element.classList.add(name);
                }
            }
        }
    }
    /**
     * Destroys the PromptLibrary and removes everything it added to the host.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.destroying = true;
        this.clearSearchTimer();
        this.clearLongPress();
        this.clearMotion();
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        this.closeDialog();
        if (this.menuFloating) {
            this.menuFloating.close('Api');
        }
        if (this.typeAheadTimer) {
            window.clearTimeout(this.typeAheadTimer);
            this.typeAheadTimer = null;
        }
        if (this.filterFloating) {
            this.filterFloating.close('Api');
        }
        this.destroyFilterBoxes();
        if (this.listEl) {
            EventHandler.remove(this.listEl, 'click', this.onListClick);
            EventHandler.remove(this.listEl, 'keydown', this.onListKeyDown);
            EventHandler.remove(this.listEl, 'contextmenu', this.onListContextMenu);
            EventHandler.remove(this.listEl, 'touchstart', this.onListTouchStart);
            EventHandler.remove(this.listEl, 'touchend', this.clearLongPress);
            EventHandler.remove(this.listEl, 'touchmove', this.clearLongPress);
            EventHandler.remove(this.listEl, 'touchcancel', this.clearLongPress);
        }
        if (this.filterButton) {
            EventHandler.remove(this.filterButton, 'click', this.onFilterClick);
        }
        if (this.searchBox) {
            this.searchBox.destroy();
            this.searchBox = null;
        }
        if (this.sortButton) {
            this.sortButton.destroy();
            this.sortButton = null;
        }
        if (this.newButton) {
            this.newButton.destroy();
            this.newButton = null;
        }
        this.destroyDetail();
        this.destroyChips();
        this.destroyListSkeletons();
        this.destroySplitter();
        this.element.classList.remove('e-bigger');
        this.element.removeAttribute('aria-busy');
        for (const pane of [this.listPane, this.detailEl]) {
            if (pane && pane.parentNode) {
                pane.parentNode.removeChild(pane);
            }
        }
        this.listPane = this.toolbarEl = this.searchHost = this.filterButton = this.filterBadge = this.chipsEl = this.countEl = null;
        this.listEl = this.detailEl = null;
        super.destroy();
        this.destroying = false;
    }

    // ------------------------------------------------------------------------------------------------ strings

    private loc(): string {
        return this.locale || 'en-US';
    }

    private t(key: string, ...args: (string | number)[]): string {
        let text: string = this.getLocaleString(key);
        for (let i: number = 0; i < args.length; i++) {
            text = text.replace('{' + i + '}', String(args[i as number]));
        }
        return text;
    }

    private statusLabel(status: PromptStatus): string {
        return this.t(STATUS_KEYS[normalizePromptStatus(status)]);
    }

    private relativeTime(value: Date | number): string {
        const time: number = value instanceof Date ? value.getTime() : value as number;
        if (typeof time !== 'number' || !isFinite(time)) {
            return '';
        }
        const minutes: number = Math.max(0, Math.floor((Date.now() - time) / 60000));
        if (minutes < 1) {
            return this.t('justNow');
        }
        if (minutes < 60) {
            return this.t('minutesAgo', minutes);
        }
        return minutes < 1440 ? this.t('hoursAgo', Math.floor(minutes / 60)) : this.t('daysAgo', Math.floor(minutes / 1440));
    }

    // ------------------------------------------------------------------------------------------------ data helpers

    private like(prompt: PromptTemplateModel): PromptTemplateLike {
        return prompt as Object as PromptTemplateLike;
    }

    private filterValue(): PromptFilterLike {
        const f: PromptLibraryFilterModel = this.filter;
        return { tags: f.tags || [], owners: f.owners || [], statuses: f.statuses || [], mine: !!f.mine };
    }

    private currentUserId(): string {
        return this.currentUser && this.currentUser.id ? this.currentUser.id : '';
    }

    private visiblePrompts(): PromptTemplateModel[] {
        const filter: PromptFilterLike = this.filterValue();
        const userId: string = this.currentUserId();
        const matched: PromptTemplateModel[] = this.prompts.filter((prompt: PromptTemplateModel): boolean =>
            matchPrompt(this.like(prompt), this.searchText, filter, userId));
        return sortPrompts(matched as Object as PromptTemplateLike[], this.sortBy) as Object as PromptTemplateModel[];
    }

    private findPrompt(id: string): PromptTemplateModel {
        const list: PromptTemplateModel[] = this.prompts || [];
        for (let i: number = 0; i < list.length; i++) {
            if (list[i as number] && list[i as number].id === id) {
                return list[i as number];
            }
        }
        return null;
    }

    private activeFilterCount(): number {
        const f: PromptFilterLike = this.filterValue();
        return f.tags.length + f.owners.length + f.statuses.length + (f.mine ? 1 : 0);
    }

    private effectiveEnvironment(): string {
        return this.activeEnvironment || (this.environments && this.environments.length ? this.environments[0] : '');
    }

    private hasUnsavedChanges(): boolean {
        return (this.editing && (this.draftText !== this.editBaseText || !!(this.draftNote || '').trim())) || this.configDirty();
    }

    // ------------------------------------------------------------------------------------------------ list pane

    private renderListPane(): void {
        this.listPane = this.createElement('div', { className: 'e-promptlibrary-list-pane' });
        this.toolbarEl = this.createElement('div', { className: 'e-promptlibrary-toolbar', attrs: { role: 'toolbar', 'aria-label': this.t('prompts') } });
        this.searchHost = this.createElement('div', { className: 'e-promptlibrary-search' });
        this.searchIcon = this.createElement('span', { className: 'e-promptlibrary-search-icon', attrs: { 'aria-hidden': 'true' } });
        this.searchHost.appendChild(this.searchIcon);
        const input: HTMLInputElement = this.createElement('input', {
            className: 'e-promptlibrary-search-input',
            attrs: { type: 'search', 'aria-controls': this.idPrefix + '_list', 'aria-label': this.t('search') }
        }) as HTMLInputElement;
        this.searchHost.appendChild(input);
        this.searchBox = new TextBox({
            placeholder: this.t('search'), showClearButton: true, value: this.searchText || '', enableRtl: this.enableRtl, locale: this.loc(),
            input: (): void => this.onSearchInput()
        });
        this.searchBox.appendTo(input);
        EventHandler.add(input, 'keydown', this.onSearchKeyDown, this);
        this.toolbarEl.appendChild(this.searchHost);
        this.filterButton = this.createElement('button', {
            className: 'e-promptlibrary-filter-button', attrs: { type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }
        }) as HTMLButtonElement;
        this.filterButton.appendChild(this.createElement('span', { className: 'e-promptlibrary-icon', attrs: { 'aria-hidden': 'true' } }));
        this.filterBadge = this.createElement('span', { className: 'e-promptlibrary-badge' });
        this.filterButton.appendChild(this.filterBadge);
        EventHandler.add(this.filterButton, 'click', this.onFilterClick, this);
        this.toolbarEl.appendChild(this.filterButton);
        const sortHost: HTMLButtonElement = this.createElement('button', {
            className: 'e-promptlibrary-sort', attrs: { type: 'button' }
        }) as HTMLButtonElement;
        this.toolbarEl.appendChild(sortHost);
        this.sortButton = new DropDownButton({
            items: this.sortItems(), content: this.sortLabel(), enableRtl: this.enableRtl, locale: this.loc(),
            select: (args: MenuEventArgs): void => this.onSortSelect(args)
        });
        this.sortButton.appendTo(sortHost);
        const newHost: HTMLButtonElement = this.createElement('button', {
            className: 'e-promptlibrary-new', attrs: { type: 'button' }
        }) as HTMLButtonElement;
        this.toolbarEl.appendChild(newHost);
        this.newButton = new Button({ content: this.t('actionCreate'), isPrimary: true, enableRtl: this.enableRtl, locale: this.loc() });
        this.newButton.appendTo(newHost);
        EventHandler.add(newHost, 'click', this.onNewClick, this);
        this.listPane.appendChild(this.toolbarEl);
        this.chipsEl = this.createElement('div', { className: 'e-promptlibrary-chips', attrs: { role: 'group', 'aria-label': this.t('filters') } });
        this.listPane.appendChild(this.chipsEl);
        this.countEl = this.createElement('div', { className: 'e-promptlibrary-count' });
        this.listPane.appendChild(this.countEl);
        this.listEl = this.createElement('div', {
            id: this.idPrefix + '_list', className: 'e-promptlibrary-list', attrs: { role: 'listbox', 'aria-label': this.t('prompts') }
        });
        EventHandler.add(this.listEl, 'click', this.onListClick, this);
        EventHandler.add(this.listEl, 'keydown', this.onListKeyDown, this);
        EventHandler.add(this.listEl, 'contextmenu', this.onListContextMenu, this);
        EventHandler.add(this.listEl, 'touchstart', this.onListTouchStart, this);
        EventHandler.add(this.listEl, 'touchend', this.clearLongPress, this);
        EventHandler.add(this.listEl, 'touchmove', this.clearLongPress, this);
        EventHandler.add(this.listEl, 'touchcancel', this.clearLongPress, this);
        this.listPane.appendChild(this.listEl);
        this.element.insertBefore(this.listPane, this.element.firstChild);
        this.updateToolbar();
    }

    private sortLabel(): string {
        for (const sort of SORTS) {
            if (sort.id === this.sortBy) {
                return this.t('sort') + ': ' + this.t(sort.key);
            }
        }
        return this.t('sort');
    }

    private sortItems(): ItemModel[] {
        return SORTS.map((sort: { id: PromptSortBy; key: string }): ItemModel => ({ id: sort.id, text: this.t(sort.key) }));
    }

    private updateSortButton(): void {
        if (this.sortButton) {
            this.sortButton.content = this.sortLabel();
        }
    }

    private onSortSelect(args: MenuEventArgs): void {
        const id: PromptSortBy = args.item.id as PromptSortBy;
        if (id !== this.sortBy) {
            this.setProperties({ sortBy: id }, true);
            this.updateSortButton();
            this.refreshList(false);
        }
    }

    private canCreate(): boolean {
        return !this.readOnly && !(this.permissions && this.permissions.create === false);
    }

    private updateToolbar(): void {
        if (!this.toolbarEl) {
            return;
        }
        this.searchHost.style.display = this.showSearch ? '' : 'none';
        this.filterButton.style.display = this.showFilters ? '' : 'none';
        this.filterButton.setAttribute('aria-label', this.t('filter'));
        this.filterButton.firstChild.textContent = '';
        this.filterButton.firstChild.appendChild(libraryIcon(this.filterIconCss, 'filter'));
        if (this.searchBox) {
            this.searchBox.placeholder = this.t('search');
            this.searchBox.element.setAttribute('aria-label', this.t('search'));
            this.searchBox.enableRtl = this.enableRtl;
        }
        this.sortButton.enableRtl = this.enableRtl;
        this.newButton.enableRtl = this.enableRtl;
        this.searchIcon.textContent = '';
        this.searchIcon.appendChild(libraryIcon(this.searchIconCss, 'search'));
        this.sortButton.items = this.sortItems();
        this.updateSortButton();
        this.newButton.content = this.t('actionCreate');
        const staleIcon: Element = this.newButton.element.querySelector('.e-primitive-icon');
        if (staleIcon) {
            staleIcon.parentNode.removeChild(staleIcon);
        }
        this.newButton.element.insertBefore(libraryIcon(this.newIconCss, 'plus'), this.newButton.element.firstChild);
        this.newButton.element.style.display = this.canCreate() ? '' : 'none';
        this.toolbarEl.setAttribute('aria-label', this.t('prompts'));
        this.listEl.setAttribute('aria-label', this.t('prompts'));
        this.chipsEl.setAttribute('aria-label', this.t('filters'));
        this.updateFilterBadge();
    }

    private updateFilterBadge(): void {
        const count: number = this.activeFilterCount();
        this.filterBadge.textContent = count ? String(count) : '';
        this.filterBadge.style.display = count ? '' : 'none';
        if (count) {
            this.filterButton.setAttribute('aria-label', this.t('filter') + ', ' + this.t('activeFilters', count));
        } else {
            this.filterButton.setAttribute('aria-label', this.t('filter'));
        }
    }

    private onNewClick(): void {
        this.raiseAction('Create', {});
    }

    /**
     * Raises the cancelable `promptAction` event. Unused fields get `''`, `[]` or `null`. Returns `true` when the
     * action was not cancelled. The library never applies the action itself.
     *
     * @param {PromptAction} action - The action.
     * @param {Object} fields - The fields of the action.
     * @returns {boolean} `true` when the action was not cancelled.
     * @hidden
     */
    protected raiseAction(action: PromptAction, fields: Partial<PromptLibraryActionEventArgs>): boolean {
        const args: PromptLibraryActionEventArgs = {
            action: action, promptId: '', version: '', fromVersion: '', environment: '', reason: '', text: '', note: '', variables: [],
            ownerId: '', coOwnerIds: [], config: null, cancel: false
        };
        for (const key of Object.keys(fields)) {
            (args as Object as { [key: string]: unknown })[key as string] = (fields as { [key: string]: unknown })[key as string];
        }
        this.trigger('promptAction', args);
        return !args.cancel;
    }

    private onSearchInput(): void {
        this.clearSearchTimer();
        const typed: string = this.searchBox.element.value || '';
        this.searchTimer = window.setTimeout((): void => {
            this.searchTimer = null;
            if (!this.isDestroyed) {
                this.commitSearch(typed);
            }
        }, this.searchDelay);
    }

    private commitSearch(text: string): void {
        if (text === this.searchText) {
            return;
        }
        const args: PromptLibraryFilterEventArgs = { searchText: text, filter: this.filterModel(), cancel: false };
        this.trigger('searchChange', args, (eventArgs: PromptLibraryFilterEventArgs) => {
            if (this.isDestroyed || !this.searchBox) {
                return;
            }
            if (eventArgs.cancel) {
                this.setSearchValue(this.searchText);
                return;
            }
            this.setProperties({ searchText: text }, true);
            this.refreshList(true);
        });
    }

    private setSearchValue(text: string): void {
        if (this.searchBox && this.searchBox.element.value !== text) {
            this.searchBox.element.value = text;
            this.searchBox.value = text;
            this.searchBox.dataBind();
        }
    }

    private clearSearchTimer(): void {
        if (this.searchTimer) {
            window.clearTimeout(this.searchTimer);
            this.searchTimer = null;
        }
    }

    private onSearchKeyDown(e: KeyboardEvent): void {
        if (e.key === 'Escape' && (this.searchBox.value || this.searchText)) {
            e.preventDefault();
            this.clearSearchTimer();
            this.setSearchValue('');
            this.commitSearch('');
        }
    }

    private filterModel(): PromptLibraryFilterModel {
        const f: PromptFilterLike = this.filterValue();
        return { tags: f.tags.slice(), owners: f.owners.slice(), statuses: f.statuses.slice(), mine: !!f.mine };
    }

    private refreshList(announce: boolean): void {
        if (!this.listEl) {
            return;
        }
        this.clearRegionsIn(this.listEl);
        this.destroyListSkeletons();
        if (this.loading) {
            this.renderListSkeletons();
            return;
        }
        const visible: PromptTemplateModel[] = this.visiblePrompts();
        const total: number = this.prompts.length;
        const chunked: boolean = visible.length > LIST_CHUNK_THRESHOLD;
        const shown: PromptTemplateModel[] = chunked ? visible.slice(0, this.listLimit) : visible;
        while (this.listEl.firstChild) {
            this.listEl.removeChild(this.listEl.firstChild);
        }
        if (this.activeId && !this.findPrompt(this.activeId)) {
            this.activeId = '';
        }
        const ids: string[] = shown.map((prompt: PromptTemplateModel): string => prompt.id);
        if (!this.activeId || ids.indexOf(this.activeId) === -1) {
            this.activeId = ids.indexOf(this.selectedPromptId) !== -1 ? this.selectedPromptId : (ids.length ? ids[0] : '');
        }
        shown.forEach((prompt: PromptTemplateModel, index: number): void => {
            const item: HTMLElement = this.renderItem(prompt);
            this.listEl.appendChild(item);
            if (announce && index < 5) {
                item.style.setProperty('--e-promptlibrary-item-index', String(index));
                this.playClass(item, 'e-primitive-rise-in');
            }
        });
        if (chunked && shown.length < visible.length) {
            const more: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-show-more', attrs: { type: 'button' } });
            more.textContent = this.t('showMore');
            this.listEl.appendChild(more);
        }
        if (!visible.length) {
            this.listEl.appendChild(this.renderEmpty(total === 0));
        }
        this.countEl.textContent = this.countText(visible.length);
        this.updateFilterBadge();
        this.renderChips();
        if (announce) {
            this.announce(this.countText(visible.length));
        }
    }

    private countText(count: number): string {
        return this.t(count === 1 ? 'promptsCountOne' : 'promptsCount', count);
    }

    private renderEmpty(noPrompts: boolean): HTMLElement {
        const empty: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-empty' });
        if (this.emptyTemplate) {
            this.renderRegion(empty, this.emptyTemplate, { data: { noPrompts: noPrompts, searchText: this.searchText }, state: { status: '', selected: false, readOnly: this.readOnly, activeEnvironment: this.effectiveEnvironment(), mode: 'view', allowedActions: [], approvalState: null }, actions: { select: (): void => undefined, use: (): void => undefined, copy: (): void => undefined, edit: (): void => undefined, action: (): void => undefined, clearFilters: (): void => this.clearFiltersByUser() } }, 'emptyTemplate', (): void => undefined);
            return empty;
        }
        const message: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-empty-text' });
        message.textContent = this.t(noPrompts ? 'noPrompts' : 'noResults');
        empty.appendChild(message);
        if (!noPrompts && (this.activeFilterCount() || this.searchText)) {
            const clear: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-clear-filters e-btn', attrs: { type: 'button' } });
            clear.textContent = this.t('clearFilters');
            empty.appendChild(clear);
        }
        return empty;
    }

    private renderItem(prompt: PromptTemplateModel): HTMLElement {
        const status: PromptStatus = normalizePromptStatus(prompt.status);
        const selected: boolean = prompt.id === this.selectedPromptId;
        const item: HTMLElement = this.createElement('div', {
            className: 'e-promptlibrary-item',
            attrs: {
                role: 'option', 'data-id': prompt.id, 'data-status': this.statusAttribute(status), 'aria-selected': String(selected),
                tabindex: prompt.id === this.activeId ? '0' : '-1'
            }
        });
        if (selected) {
            item.setAttribute('data-selected', 'true');
        }
        const body: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-item-body' });
        const context: PrimitiveTemplateContext = this.promptContext(prompt, { select: (): void => this.activateItem(item, false) });
        this.renderRegion(body, this.itemTemplate, context, 'itemTemplate', (): void => {
            const head: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-item-head' });
            const name: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-item-name' });
            this.appendHighlighted(name, prompt.name || '');
            head.appendChild(name);
            head.appendChild(this.renderBadge(status));
            body.appendChild(head);
            if (prompt.description) {
                const description: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-item-desc' });
                this.appendHighlighted(description, prompt.description);
                body.appendChild(description);
            }
            if ((prompt.tags || []).length) {
                const tags: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-item-tags' });
                for (const tag of prompt.tags.slice(0, 3)) {
                    const chip: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-tag' });
                    chip.textContent = tag;
                    tags.appendChild(chip);
                }
                body.appendChild(tags);
            }
            const meta: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-item-meta' });
            if (prompt.owner) {
                meta.appendChild(this.renderAvatar(prompt.owner, 'e-promptlibrary-item-owner-avatar'));
                const owner: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-item-owner' });
                owner.textContent = prompt.owner.name || '';
                meta.appendChild(owner);
            }
            const latest: string = latestVersionOf(this.like(prompt));
            if (latest) {
                const version: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-item-version' });
                version.textContent = 'v' + latest;
                meta.appendChild(version);
            }
            const updated: string = this.relativeTime(prompt.updatedAt);
            if (updated) {
                const time: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-item-updated' });
                time.textContent = updated;
                meta.appendChild(time);
            }
            body.appendChild(meta);
            body.appendChild(this.renderPins(prompt));
        });
        item.appendChild(body);
        const moreButton: HTMLElement = this.createElement('button', {
            className: 'e-promptlibrary-item-more', attrs: { type: 'button', tabindex: '-1', 'aria-label': this.t('moreActionsFor', prompt.name || ''), 'aria-haspopup': 'menu' }
        });
        moreButton.appendChild(libraryIcon(this.moreIconCss, 'more'));
        item.appendChild(moreButton);
        return item;
    }

    private statusAttribute(status: PromptStatus): string {
        return status.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
    }

    private renderBadge(status: PromptStatus): HTMLElement {
        const badge: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-status', attrs: { 'data-status': this.statusAttribute(status) } });
        badge.textContent = this.statusLabel(status);
        return badge;
    }

    private renderPins(prompt: PromptTemplateModel): HTMLElement {
        const pins: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-pins' });
        for (const environment of this.environments || []) {
            const pinned: string = pinnedVersion(this.like(prompt), environment);
            const pin: HTMLElement = this.createElement('span', {
                className: 'e-promptlibrary-pin',
                attrs: { 'data-env': environment, role: 'img', 'aria-label': pinned ? this.t('pinLabel', environment, pinned) : this.t('pinNone', environment) }
            });
            if (hasDrift(this.like(prompt), environment)) {
                pin.setAttribute('data-drift', 'true');
            }
            pin.textContent = environment.charAt(0).toUpperCase() + ' ' + (pinned ? 'v' + pinned : '\u2014');
            pins.appendChild(pin);
        }
        return pins;
    }

    private initials(name: string): string {
        const parts: string[] = (name || '').trim().split(/\s+/).filter((part: string): boolean => !!part);
        if (!parts.length) {
            return '';
        }
        return (parts[0].charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : '')).toUpperCase();
    }

    private renderAvatar(user: PromptUser, className: string): HTMLElement {
        const avatar: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-avatar ' + className, attrs: { 'aria-hidden': 'true' } });
        if (user.avatarUrl && isSafeUrl(user.avatarUrl)) {
            const image: HTMLElement = this.createElement('img', { attrs: { src: user.avatarUrl, alt: '' } });
            avatar.appendChild(image);
        } else {
            avatar.textContent = this.initials(user.name);
        }
        return avatar;
    }

    private appendHighlighted(parent: HTMLElement, text: string): void {
        const needle: string = (this.searchText || '').trim().toLowerCase();
        if (!needle) {
            parent.appendChild(document.createTextNode(text));
            return;
        }
        const lower: string = text.toLowerCase();
        let from: number = 0;
        let index: number = lower.indexOf(needle, from);
        while (index !== -1) {
            if (index > from) {
                parent.appendChild(document.createTextNode(text.substring(from, index)));
            }
            const mark: HTMLElement = this.createElement('mark', { className: 'e-promptlibrary-match' });
            mark.textContent = text.substring(index, index + needle.length);
            parent.appendChild(mark);
            from = index + needle.length;
            index = lower.indexOf(needle, from);
        }
        if (from < text.length) {
            parent.appendChild(document.createTextNode(text.substring(from)));
        }
    }

    // ------------------------------------------------------------------------------------------------ template data

    private plainUser(user: PromptUser): PromptUser {
        return user ? { id: user.id, name: user.name, avatarUrl: user.avatarUrl } : null;
    }

    /**
     * Builds the public data of a prompt for region templates: plain objects, with every environment `settings`
     * redacted.
     *
     * @param {PromptTemplateModel} prompt - The prompt.
     * @returns {Object} The data.
     * @hidden
     */
    protected publicPrompt(prompt: PromptTemplateModel): { [name: string]: Object } {
        return {
            id: prompt.id, name: prompt.name, description: prompt.description, tags: (prompt.tags || []).slice(),
            owner: this.plainUser(prompt.owner),
            coOwners: (prompt.coOwners || []).map((user: PromptUser): PromptUser => this.plainUser(user)), status: prompt.status,
            latestVersion: prompt.latestVersion,
            versions: prompt.versions.map((v: PromptVersionModel): Object => this.publicVersion(v)),
            environments: prompt.environments.map((c: PromptEnvironmentConfigModel): Object => ({
                environment: c.environment, version: c.version, modelId: c.modelId, temperature: c.temperature, maxTokens: c.maxTokens,
                variableDefaults: c.variableDefaults ? redactValue(c.variableDefaults, this.redactionSettings) : null,
                settings: c.settings ? redactValue(c.settings, this.redactionSettings) : null
            })),
            deployments: prompt.deployments.map((d: PromptDeploymentModel): Object => ({
                environment: d.environment, action: d.action, version: d.version, fromVersion: d.fromVersion,
                by: this.plainUser(d.by), at: d.at, reason: d.reason
            })),
            reviews: prompt.reviews.map((x: PromptReviewModel): Object => ({
                version: x.version, reviewer: this.plainUser(x.reviewer), decision: x.decision, comment: x.comment, at: x.at
            })),
            submittedBy: this.plainUser(prompt.submittedBy), submittedAt: prompt.submittedAt, updatedAt: prompt.updatedAt
        };
    }

    private publicVersion(v: PromptVersionModel): Object {
        return {
            version: v.version, text: v.text, author: this.plainUser(v.author), createdAt: v.createdAt, note: v.note, status: v.status,
            variables: v.variables.map((x: PromptVariableModel): Object => ({
                name: x.name, label: x.label, type: x.type, required: x.required, defaultValue: x.defaultValue,
                options: (x.options || []).slice(),
                pattern: x.pattern, patternMessage: x.patternMessage, min: x.min, max: x.max, description: x.description
            }))
        };
    }

    private promptContext(prompt: PromptTemplateModel, extra: { [name: string]: Function }): PrimitiveTemplateContext {
        const status: PromptStatus = normalizePromptStatus(prompt.status);
        const actions: { [name: string]: Function } = {
            select: (): void => { const item: HTMLElement = this.items().filter((el: HTMLElement): boolean => el.getAttribute('data-id') === prompt.id)[0]; if (item) { this.activateItem(item, true); } },
            use: (): void => this.onUseClick(), copy: (): void => this.onCopyClick(),
            edit: (): void => { if (prompt.id === this.selectedPromptId) { this.startEdit(); } },
            action: (name: string): void => { this.performAction(name as PromptAction, prompt); }
        };
        for (const key of Object.keys(extra)) {
            actions[key as string] = extra[key as string];
        }
        return {
            data: this.publicPrompt(prompt), actions: actions,
            state: {
                status: status, selected: prompt.id === this.selectedPromptId, readOnly: this.readOnly,
                activeEnvironment: this.effectiveEnvironment(),
                mode: this.editing && prompt.id === this.selectedPromptId ? 'edit' : 'view',
                allowedActions: allowedActions(status, this.permissions, this.actionContext(prompt)), approvalState: toApprovalState(status)
            }
        };
    }

    // ------------------------------------------------------------------------------------------------ owned lists, focus, back

    private withOwned(list: { destroy: () => void }[], run: () => void): void {
        const saved: { destroy: () => void }[] = this.owned;
        this.owned = list;
        try {
            run();
        } finally {
            this.owned = saved;
        }
    }

    private captureFocus(): () => void {
        const active: HTMLElement = document.activeElement as HTMLElement;
        if (!active || !this.element.contains(active)) {
            return (): void => undefined;
        }
        const id: string = active.id;
        const tab: string = (active.closest && active.closest('[data-name]') ? (active.closest('[data-name]') as HTMLElement).getAttribute('data-name') : '');
        const itemId: string = active.getAttribute ? active.getAttribute('data-id') : '';
        return (): void => {
            let target: HTMLElement = null;
            if (id) {
                target = document.getElementById(id);
            } else if (tab && this.fieldControls[tab as string]) {
                target = this.fieldControls[tab as string].control.element;
            } else if (itemId && this.listEl) {
                target = this.listEl.querySelector('.e-promptlibrary-item[data-id="' + itemId + '"]');
            }
            if (target && target !== document.activeElement && this.element.contains(target)) {
                target.focus();
            }
        };
    }

    private renderBack(): HTMLElement {
        const host: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-back', attrs: { type: 'button', 'aria-label': this.t('back') } });
        const button: Button = this.track(new Button({ content: this.t('back'), cssClass: 'e-flat e-icon-btn', enableRtl: this.enableRtl, locale: this.loc() }));
        button.appendTo(host);
        host.insertBefore(libraryIcon(this.backIconCss, 'arrow-left'), host.firstChild);
        EventHandler.add(host, 'click', (): void => {
            this.showView('list');
            const selected: HTMLElement = this.items().filter((el: HTMLElement): boolean => el.getAttribute('data-id') === this.selectedPromptId)[0];
            if (selected) {
                this.focusItem(selected);
            }
        });
        return host;
    }

    // ------------------------------------------------------------------------------------------------ loading

    private destroyListSkeletons(): void {
        for (const skeleton of this.listSkeletons || []) {
            skeleton.destroy();
        }
        this.listSkeletons = [];
    }

    private skeletonLine(host: HTMLElement, width: string, list: boolean): void {
        const line: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-skeleton' });
        host.appendChild(line);
        const skeleton: Skeleton = new Skeleton({ shape: 'Text', width: width, enableRtl: this.enableRtl, locale: this.loc(), label: this.t('loading') } as Object);
        skeleton.appendTo(line);
        if (list) {
            this.listSkeletons.push(skeleton);
        } else {
            this.owned.push(skeleton);
        }
    }

    private renderListSkeletons(): void {
        this.countEl.textContent = '';
        while (this.listEl.firstChild) {
            this.listEl.removeChild(this.listEl.firstChild);
        }
        for (let i: number = 0; i < 5; i++) {
            this.skeletonLine(this.listEl, '100%', true);
        }
        this.renderChips();
    }

    private renderDetailSkeleton(): void {
        const header: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-header' });
        this.skeletonLine(header, '40%', false);
        this.skeletonLine(header, '60%', false);
        this.detailEl.appendChild(header);
        const body: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-text' });
        for (const width of ['100%', '90%', '95%', '70%']) {
            this.skeletonLine(body, width, false);
        }
        this.detailEl.appendChild(body);
    }

    // ------------------------------------------------------------------------------------------------ change effects

    private takeSnapshot(prompt: PromptTemplateModel): Snapshot {
        if (!prompt) {
            return null;
        }
        const pins: { [environment: string]: string } = {};
        for (const environment of this.environments || []) {
            Object.defineProperty(pins, environment, { value: pinnedVersion(this.like(prompt), environment), enumerable: true,
                writable: true, configurable: true });
        }
        return {
            id: prompt.id, status: normalizePromptStatus(prompt.status), pins: pins, ownerId: prompt.owner ? prompt.owner.id : '',
            ownerName: prompt.owner ? prompt.owner.name || '' : '', versions: prompt.versions.length, deployments: prompt.deployments.length,
            reviews: prompt.reviews.length
        };
    }

    private applyChangeEffects(before: Snapshot): void {
        const now: Snapshot = this.snapshot;
        if (!before || !now || before.id !== now.id) {
            return;
        }
        const messages: string[] = [];
        if (now.status !== before.status) {
            messages.push(this.t('statusAnnounce', this.statusLabel(now.status as PromptStatus)));
            this.playClass(this.detailEl.querySelector('.e-promptlibrary-header .e-promptlibrary-status'), 'e-promptlibrary-pop', 1);
            this.playClass(this.detailEl.querySelector('.e-promptlibrary-stepper'), 'e-promptlibrary-advance', 1.5);
        }
        for (const environment of this.environments || []) {
            if (now.pins[environment as string] !== before.pins[environment as string] && now.pins[environment as string]) {
                messages.push(this.t('nowServes', environment, now.pins[environment as string]));
            }
            if (now.pins[environment as string] !== before.pins[environment as string]) {
                this.playClass(this.detailEl.querySelector('.e-promptlibrary-env-option[data-env="' + environment + '"]'), 'e-primitive-flash', 6);
                this.playClass(this.detailEl.querySelector('.e-promptlibrary-env-card[data-env="' + environment + '"]'), 'e-primitive-flash', 6);
            }
        }
        if (now.ownerId !== before.ownerId) {
            messages.push(this.t('ownerAnnounce', now.ownerName));
            this.playClass(this.detailEl.querySelector('.e-promptlibrary-owner'), 'e-primitive-flash', 6);
        }
        if (now.versions > before.versions || now.deployments > before.deployments) {
            const entries: Element[] = [].slice.call(this.detailEl.querySelectorAll('.e-promptlibrary-history .e-timeline-item'));
            for (const entry of entries.slice(0, (now.versions - before.versions) + (now.deployments - before.deployments))) {
                this.playClass(entry, 'e-primitive-rise-in');
            }
        }
        if (now.reviews > before.reviews) {
            this.playClass(this.detailEl.querySelector('.e-promptlibrary-review-entry'), 'e-primitive-rise-in');
        }
        if (messages.length) {
            this.announce(messages.join('. '));
        }
    }

    private shake(elements: (Element | null)[]): void {
        for (const element of elements) {
            if (element) {
                this.playClass(element, 'e-primitive-shake', 2);
            }
        }
    }

    // ------------------------------------------------------------------------------------------------ environment patch

    private patchEnvironment(): void {
        const prompt: PromptTemplateModel = this.currentPrompt();
        const header: HTMLElement = this.detailEl ? this.detailEl.querySelector('.e-promptlibrary-header') : null;
        const panel: HTMLElement = this.tabPanels ? this.tabPanels.Environments : null;
        if (!prompt || !header || this.loading) {
            this.renderDetail();
            return;
        }
        for (const list of [this.actionOwned, this.envOwned, this.versionOwned]) {
            for (const control of list) {
                control.destroy();
            }
            list.length = 0;
        }
        const versions: HTMLElement = this.tabPanels ? this.tabPanels.Versions : null;
        const envHost: HTMLElement = header.querySelector('.e-promptlibrary-env');
        const actions: HTMLElement = header.querySelector('.e-promptlibrary-actions');
        for (const host of [envHost, actions, panel, versions]) {
            while (host && host.firstChild) {
                host.removeChild(host.firstChild);
            }
        }
        this.fillEnvironmentSwitcher(envHost, prompt);
        envHost.style.setProperty('--e-promptlibrary-env-index', String(Math.max(0, (this.environments || []).indexOf(this.effectiveEnvironment()))));
        this.withOwned(this.actionOwned, (): void => this.fillActions(actions, prompt));
        if (panel) {
            this.withOwned(this.envOwned, (): void => this.renderEnvironmentsPanel(panel, prompt));
        }
        if (versions) {
            this.withOwned(this.versionOwned, (): void => this.renderVersionsPanel(versions, prompt));
        }
        this.syncVariableFields();
        this.snapshot = this.takeSnapshot(prompt);
    }
    // ------------------------------------------------------------------------------------------------ detail pane

    private track<T extends { destroy: () => void }>(control: T): T {
        this.owned.push(control);
        return control;
    }

    private destroyDetail(): void {
        for (const control of this.owned || []) {
            if (control && (control as { isDestroyed?: boolean }).isDestroyed !== true) {
                control.destroy();
            }
        }
        this.owned = [];
        for (const list of [this.actionOwned, this.envOwned, this.versionOwned]) {
            for (const control of list || []) {
                control.destroy();
            }
            list.length = 0;
        }
        this.tabs = this.versionPicker = this.tooltip = null;
        this.tabPanels = {};
        this.fieldControls = {};
        this.previewEl = this.templateEl = this.editorEl = this.noteEl = this.detectedEl = null;
        if (this.detailEl) {
            this.clearRegionsIn(this.detailEl);
        }
        if (this.detailEl) {
            while (this.detailEl.firstChild) {
                this.detailEl.removeChild(this.detailEl.firstChild);
            }
        }
    }

    private currentPrompt(): PromptTemplateModel {
        return this.selectedPromptId ? this.findPrompt(this.selectedPromptId) : null;
    }

    private shownVersionName(prompt: PromptTemplateModel): string {
        return this.selectedVersion || latestVersionOf(this.like(prompt));
    }

    private shownVersion(prompt: PromptTemplateModel): PromptVersionModel {
        const name: string = this.shownVersionName(prompt);
        for (const version of prompt.versions) {
            if (version && version.version === name) {
                return version;
            }
        }
        return null;
    }

    private visibleTabs(): PromptLibraryTab[] {
        const tabs: PromptLibraryTab[] = ['Template'];
        if (this.showVersions) {
            tabs.push('Versions');
        }
        if (this.showEnvironments) {
            tabs.push('Environments');
        }
        if (this.showReviews) {
            tabs.push('Reviews');
        }
        return tabs;
    }

    private renderDetail(animate?: boolean): void {
        if (!this.detailEl) {
            return;
        }
        const focus: () => void = this.captureFocus();
        this.rebuilding = true;
        this.pruneConfigDrafts(this.currentPrompt());
        this.destroyDetail();
        this.updateRootState();
        if (this.loading) {
            this.renderDetailSkeleton();
            this.snapshot = null;
            this.rebuilding = false;
            return;
        }
        this.detailEl.removeAttribute('data-status');
        this.detailEl.removeAttribute('data-mode');
        const prompt: PromptTemplateModel = this.currentPrompt();
        if (!prompt) {
            this.leaveEdit();
            const placeholder: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-placeholder' });
            placeholder.textContent = this.t('selectPrompt');
            this.detailEl.appendChild(placeholder);
            this.snapshot = null;
            this.rebuilding = false;
            return;
        }
        if (this.editing && (this.editPromptId !== prompt.id || prompt.versions.length > this.editVersionCount)) {
            this.leaveEdit();
        }
        const version: PromptVersionModel = this.shownVersion(prompt);
        const status: PromptStatus = normalizePromptStatus(prompt.status);
        this.detailEl.setAttribute('data-status', this.statusAttribute(status));
        this.detailEl.setAttribute('data-mode', this.editing ? 'edit' : 'view');
        this.detailEl.appendChild(this.renderHeader(prompt, status));
        const latest: string = latestVersionOf(this.like(prompt));
        const shown: string = this.shownVersionName(prompt);
        if (shown && latest && shown !== latest) {
            this.detailEl.appendChild(this.renderVersionNotice(shown, latest));
        }
        this.detailEl.appendChild(this.renderTabs(prompt, version));
        this.rebuilding = false;
        this.snapshot = this.takeSnapshot(prompt);
        if (animate) {
            this.playClass(this.detailEl.querySelector('.e-promptlibrary-header'), 'e-primitive-fade-in');
            this.playClass(this.detailEl.querySelector('.e-tab-content .e-item.e-active, .e-promptlibrary-panel'), 'e-primitive-fade-in');
        }
        focus();
    }

    private renderHeader(prompt: PromptTemplateModel, status: PromptStatus): HTMLElement {
        const header: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-header' });
        if (this.layoutName === 'stacked') {
            header.appendChild(this.renderBack());
        }
        const title: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-title' });
        title.textContent = prompt.name || '';
        if (this.detailHeaderTemplate) {
            const content: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-header-content' });
            this.renderRegion(content, this.detailHeaderTemplate, this.promptContext(prompt, {}), 'detailHeaderTemplate', (): void => undefined);
            header.appendChild(content);
        } else {
            header.appendChild(title);
            header.appendChild(this.renderBadge(status));
            header.appendChild(this.renderVersionPicker(prompt));
            header.appendChild(this.renderOwners(prompt));
            const tags: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-tags' });
            for (const tag of prompt.tags || []) {
                const chip: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-tag' });
                chip.textContent = tag;
                tags.appendChild(chip);
            }
            header.appendChild(tags);
            header.appendChild(this.renderUpdated(prompt));
        }
        const envHost: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-env' });
        header.appendChild(envHost);
        this.fillEnvironmentSwitcher(envHost, prompt);
        const actions: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-actions' });
        header.appendChild(actions);
        this.withOwned(this.actionOwned, (): void => this.fillActions(actions, prompt));
        this.tooltip = this.track(new Tooltip({
            target: '.e-promptlibrary-tip', position: 'TopCenter', enableRtl: this.enableRtl, locale: this.loc(), cssClass: 'e-promptlibrary-tooltip',
            beforeRender: (args: TooltipEventArgs): void => {
                const tip: HTMLElement = document.createElement('span');
                tip.textContent = args.target.getAttribute('data-tip') || '';
                this.tooltip.content = tip;
            }
        }));
        this.tooltip.appendTo(header);
        if (!this.detailHeaderTemplate) {
            this.markTruncation(title);
        }
        return header;
    }

    private markTruncation(title: HTMLElement): void {
        window.setTimeout((): void => {
            if (!this.isDestroyed && title.parentNode && title.scrollWidth > title.clientWidth) {
                title.classList.add('e-promptlibrary-tip');
                title.setAttribute('data-tip', title.textContent);
            }
        }, 0);
    }

    private renderUpdated(prompt: PromptTemplateModel): HTMLElement {
        const updated: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-updated' });
        const latest: PromptVersionModel = this.versionOf(prompt, latestVersionOf(this.like(prompt)));
        const time: string = this.relativeTime(prompt.updatedAt);
        const author: string = latest && latest.author ? latest.author.name || '' : '';
        updated.textContent = author ? this.t('updatedBy', time, author) : this.t('updatedAt', time);
        return updated;
    }

    private versionOf(prompt: PromptTemplateModel, name: string): PromptVersionModel {
        for (const version of prompt.versions) {
            if (version && version.version === name) {
                return version;
            }
        }
        return null;
    }

    private renderVersionPicker(prompt: PromptTemplateModel): HTMLElement {
        const host: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-version-picker' });
        const input: HTMLInputElement = this.createElement('input', { className: 'e-promptlibrary-version-input' }) as HTMLInputElement;
        host.appendChild(input);
        const data: { label: string; value: string }[] = prompt.versions.slice().reverse().map((version: PromptVersionModel) =>
            ({ label: 'v' + version.version + ' \u00b7 ' + this.statusLabel(version.status), value: version.version }));
        this.versionPicker = this.track(new DropDownList({
            dataSource: data, fields: { text: 'label', value: 'value' }, value: this.shownVersionName(prompt), enableRtl: this.enableRtl, locale: this.loc(),
            width: 'auto', popupHeight: '240px', cssClass: 'e-promptlibrary-ddl',
            change: (args: { value: string; isInteracted: boolean }): void => {
                if (args.isInteracted) {
                    this.chooseVersion(prompt, String(args.value));
                }
            }
        }));
        this.versionPicker.appendTo(input);
        input.setAttribute('aria-label', this.t('versions'));
        return host;
    }

    private chooseVersion(prompt: PromptTemplateModel, version: string): void {
        const latest: string = latestVersionOf(this.like(prompt));
        const args: PromptLibrarySelectEventArgs = {
            promptId: prompt.id, previousPromptId: prompt.id, version: version, hasUnsavedChanges: this.hasUnsavedChanges(),
            isInteracted: true, cancel: false
        };
        this.trigger('versionSelect', args, (eventArgs: PromptLibrarySelectEventArgs) => {
            if (this.isDestroyed) {
                return;
            }
            if (eventArgs.cancel) {
                if (this.versionPicker) {
                    this.versionPicker.value = this.shownVersionName(prompt);
                    this.versionPicker.dataBind();
                }
                return;
            }
            this.setProperties({ selectedVersion: version === latest ? '' : version }, true);
            this.renderDetail();
        });
    }

    private renderVersionNotice(shown: string, latest: string): HTMLElement {
        const host: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-version-notice' });
        const message: Message = this.track(new Message({ content: '', severity: 'Info', showCloseIcon: false, enableRtl: this.enableRtl, locale: this.loc() }));
        message.appendTo(host);
        const content: Element = host.querySelector('.e-msg-content');
        content.appendChild(document.createTextNode(this.t('viewingVersion', shown, latest) + ' '));
        const link: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-view-latest', attrs: { type: 'button' } });
        const button: Button = this.track(new Button({ content: this.t('viewLatest'), cssClass: 'e-flat e-small', enableRtl: this.enableRtl, locale: this.loc() }));
        button.appendTo(link);
        EventHandler.add(link, 'click', (): void => {
            const prompt: PromptTemplateModel = this.currentPrompt();
            if (prompt) {
                this.chooseVersion(prompt, latest);
            }
        });
        content.appendChild(link);
        return host;
    }

    private renderOwners(prompt: PromptTemplateModel): HTMLElement {
        const wrap: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-owners', attrs: { role: 'group', 'aria-label': this.t('owners') } });
        if (prompt.owner) {
            const chip: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-owner' });
            chip.appendChild(this.renderAvatar(prompt.owner, 'e-promptlibrary-owner-avatar'));
            const name: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-owner-name' });
            name.textContent = prompt.owner.name || '';
            const label: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-owner-label' });
            label.textContent = this.t('owner');
            chip.appendChild(name);
            chip.appendChild(label);
            wrap.appendChild(chip);
        }
        const coOwners: PromptUser[] = prompt.coOwners || [];
        if (coOwners.length) {
            const group: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-coowners' });
            for (const user of coOwners.slice(0, 3)) {
                const avatar: HTMLElement = this.renderAvatar(user, 'e-promptlibrary-coowner-avatar');
                avatar.classList.add('e-promptlibrary-tip');
                avatar.setAttribute('data-tip', (user.name || '') + ' \u00b7 ' + this.t('coOwner'));
                avatar.setAttribute('role', 'img');
                avatar.setAttribute('aria-label', (user.name || '') + ', ' + this.t('coOwner'));
                avatar.removeAttribute('aria-hidden');
                group.appendChild(avatar);
            }
            if (coOwners.length > 3) {
                const rest: PromptUser[] = coOwners.slice(3);
                const more: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-avatar e-promptlibrary-coowner-more e-promptlibrary-tip' });
                more.textContent = '+' + rest.length;
                more.setAttribute('data-tip', rest.map((user: PromptUser): string => user.name).join(', ') + ' \u00b7 ' + this.t('coOwner'));
                more.setAttribute('role', 'img');
                more.setAttribute('aria-label', rest.map((user: PromptUser): string => user.name).join(', '));
                group.appendChild(more);
            }
            wrap.appendChild(group);
        }
        return wrap;
    }

    private renderTabs(prompt: PromptTemplateModel, version: PromptVersionModel): HTMLElement {
        const host: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-tabs' });
        const order: PromptLibraryTab[] = this.visibleTabs();
        const names: { [tab: string]: string } = { Template: 'template', Versions: 'versions', Environments: 'environments', Reviews: 'reviews' };
        const items: { header: { text: string }; content: HTMLElement }[] = [];
        for (const tab of order) {
            const panel: HTMLElement = this.createElement('div', {
                className: 'e-promptlibrary-panel', attrs: { 'data-tab': names[tab as string] }
            });
            this.tabPanels[tab as string] = panel;
            items.push({ header: { text: this.t(names[tab as string]) }, content: panel });
        }
        const index: number = Math.max(0, order.indexOf(this.activeTab));
        this.tabs = this.track(new Tab({
            items: items, selectedItem: index, enableRtl: this.enableRtl, locale: this.loc(), loadOn: 'Init', overflowMode: 'Scrollable', heightAdjustMode: 'None', animation: { previous: { effect: 'None' }, next: { effect: 'None' } },
            selecting: (args: SelectingEventArgs): void => this.onTabSelecting(args, order),
            selected: (): void => this.refreshStepper()
        }));
        this.tabs.appendTo(host);
        this.renderTemplatePanel(this.tabPanels.Template, prompt, version);
        this.renderOtherPanels(prompt, version);
        return host;
    }

    private renderOtherPanels(prompt: PromptTemplateModel, version: PromptVersionModel): void {
        if (this.tabPanels.Versions) {
            this.withOwned(this.versionOwned, (): void => this.renderVersionsPanel(this.tabPanels.Versions, prompt));
        }
        if (this.tabPanels.Environments) {
            this.withOwned(this.envOwned, (): void => this.renderEnvironmentsPanel(this.tabPanels.Environments, prompt));
        }
        if (this.tabPanels.Reviews) {
            this.renderReviewsPanel(this.tabPanels.Reviews, prompt, version);
            this.addReviewBadge(prompt);
        }
    }

    private addReviewBadge(prompt: PromptTemplateModel): void {
        if (normalizePromptStatus(prompt.status) !== 'InReview' || !this.tabs) {
            return;
        }
        const index: number = this.visibleTabs().indexOf('Reviews');
        const header: HTMLElement = this.tabs.element.querySelectorAll('.e-toolbar-item .e-tab-text')[index as number] as HTMLElement;
        if (header) {
            const badge: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-count-badge', attrs: { 'aria-label': '1' } });
            badge.textContent = '1';
            header.appendChild(badge);
        }
    }

    // The Stepper measures its connector while it is built, and a panel of a tab that is not shown measures 0 wide.
    // Measure again when the panel can be laid out: after it is attached and each time a tab is shown.
    private refreshStepper(): void {
        window.setTimeout((): void => {
            const stepper: Stepper = this.reviewStepper;
            if (!this.isDestroyed && stepper && !stepper.isDestroyed && stepper.element && stepper.element.offsetWidth > 0) {
                stepper.refreshProgressbar();
            }
        }, 0);
    }

    private onTabSelecting(args: SelectingEventArgs, order: PromptLibraryTab[]): void {
        if (this.rebuilding || !args.isInteracted) {
            return;
        }
        const next: PromptLibraryTab = order[args.selectingIndex];
        if (!next || next === this.activeTab) {
            return;
        }
        const eventArgs: PromptLibraryTabEventArgs = { tab: next, previousTab: this.activeTab, isInteracted: true, cancel: false };
        this.trigger('tabChange', eventArgs);
        if (eventArgs.cancel) {
            args.cancel = true;
            return;
        }
        this.setProperties({ activeTab: next }, true);
        this.playClass(this.tabPanels[next as string], 'e-primitive-fade-in');
    }

    /**
     * Shows a tab as if the application had set `activeTab`. No event is raised.
     *
     * @param {PromptLibraryTab} tab - The tab.
     * @returns {void}
     */
    public openTab(tab: PromptLibraryTab): void {
        this.setProperties({ activeTab: tab });
    }

    private selectTab(): void {
        if (this.tabs) {
            const index: number = Math.max(0, this.visibleTabs().indexOf(this.activeTab));
            this.rebuilding = true;
            this.tabs.select(index);
            this.rebuilding = false;
        }
    }

    // ------------------------------------------------------------------------------------------------ template tab

    private activeConfig(prompt: PromptTemplateModel): PromptEnvironmentConfigModel {
        const environment: string = this.effectiveEnvironment();
        for (const config of prompt.environments) {
            if (config && config.environment === environment) {
                return config;
            }
        }
        return null;
    }

    private fieldsOf(version: PromptVersionModel): PromptVariableField[] {
        const text: string = version ? version.text || '' : '';
        return mergeVariables((version ? version.variables : []) as Object as PromptVariableLike[], parseVariables(text));
    }

    private hasOwnValue(source: { [name: string]: unknown }, name: string): boolean {
        return !!source && Object.prototype.hasOwnProperty.call(source, name) && source[name as string] !== undefined;
    }

    private resolveValue(field: PromptVariableField, prompt: PromptTemplateModel): PromptValue {
        if (this.hasOwnValue(this.variableValues, field.name)) {
            return this.variableValues[field.name];
        }
        const config: PromptEnvironmentConfigModel = this.activeConfig(prompt);
        if (config && this.hasOwnValue(config.variableDefaults, field.name)) {
            return config.variableDefaults[field.name];
        }
        return field.defaultValue === null || field.defaultValue === undefined ? undefined : field.defaultValue;
    }

    private resolvedValues(prompt: PromptTemplateModel, fields: PromptVariableField[]): { [name: string]: PromptValue } {
        const values: { [name: string]: PromptValue } = {};
        for (const field of fields) {
            const value: PromptValue = this.resolveValue(field, prompt);
            if (value !== undefined) {
                Object.defineProperty(values, field.name, { value: value, enumerable: true, writable: true, configurable: true });
            }
        }
        return values;
    }

    private renderTemplatePanel(panel: HTMLElement, prompt: PromptTemplateModel, version: PromptVersionModel): void {
        if (!panel) {
            return;
        }
        if (this.editing) {
            this.renderEditor(panel, prompt, version);
            return;
        }
        const text: string = version ? version.text || '' : '';
        const fields: PromptVariableField[] = this.fieldsOf(version);
        this.templateEl = this.createElement('div', { className: 'e-promptlibrary-text' });
        this.fillTokens(this.templateEl, text, fields);
        panel.appendChild(this.templateEl);
        if (this.showVariables && fields.length) {
            panel.appendChild(this.renderVariables(prompt, fields));
        }
        if (this.showPreview) {
            this.previewEl = this.createElement('div', { className: 'e-promptlibrary-preview-region' });
            panel.appendChild(this.previewEl);
            this.renderPreview(prompt, version, fields);
        } else {
            panel.appendChild(this.renderUseRow(prompt, version, fields));
        }
        EventHandler.add(panel, 'mouseover', this.onRingOver, this);
        EventHandler.add(panel, 'focusin', this.onRingOver, this);
    }

    private fillTokens(host: HTMLElement, text: string, fields: PromptVariableField[]): void {
        const known: PromptVariableField[] = fields.filter((f: PromptVariableField): boolean => !f.undeclared);
        const declared: string[] = known.map((f: PromptVariableField): string => f.name);
        for (const token of tokenizeTemplate(text)) {
            if (token.kind === 'text') {
                host.appendChild(document.createTextNode(token.value));
            } else {
                const span: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-var', attrs: { 'data-var': token.value, tabindex: '0' } });
                if (declared.indexOf(token.value) === -1) {
                    span.setAttribute('data-undeclared', 'true');
                }
                span.textContent = '{{' + token.value + '}}';
                host.appendChild(span);
            }
        }
    }

    private renderVariables(prompt: PromptTemplateModel, fields: PromptVariableField[]): HTMLElement {
        const form: HTMLElement = this.createElement('div', {
            className: 'e-promptlibrary-variables', attrs: { role: 'group', 'aria-label': this.t('variables') }
        });
        const heading: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-section-title' });
        heading.textContent = this.t('variables');
        form.appendChild(heading);
        for (const field of fields) {
            form.appendChild(this.renderField(prompt, field));
        }
        return form;
    }

    private renderField(prompt: PromptTemplateModel, field: PromptVariableField): HTMLElement {
        const wrapper: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-field', attrs: { 'data-name': field.name, 'data-type': field.type.toLowerCase() } });
        const id: string = this.idPrefix + '_f_' + field.name.replace(/[^A-Za-z0-9_-]/g, '_');
        const label: HTMLElement = this.createElement('label', { className: 'e-promptlibrary-field-label', attrs: { for: id } });
        label.appendChild(document.createTextNode(field.label));
        if (field.required) {
            const star: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-required', attrs: { 'aria-hidden': 'true' } });
            star.textContent = ' *';
            label.appendChild(star);
        }
        if (field.undeclared) {
            const tag: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-tag e-promptlibrary-undeclared' });
            tag.textContent = this.t('undeclared');
            label.appendChild(tag);
        }
        wrapper.appendChild(label);
        const value: PromptValue = this.resolveValue(field, prompt);
        const control: { element: HTMLElement; destroy: () => void } = this.createFieldControl(wrapper, field, value, id);
        const describedBy: string[] = [];
        if (field.description) {
            const description: HTMLElement = this.createElement('div', { id: id + '_d', className: 'e-promptlibrary-field-description' });
            description.textContent = field.description;
            wrapper.appendChild(description);
            describedBy.push(id + '_d');
        }
        const error: HTMLElement = this.createElement('div', { id: id + '_e', className: 'e-promptlibrary-field-error' });
        error.style.display = 'none';
        wrapper.appendChild(error);
        control.element.setAttribute('data-described', describedBy.join(' '));
        if (describedBy.length) {
            control.element.setAttribute('aria-describedby', describedBy.join(' '));
        }
        if (field.required) {
            control.element.setAttribute('aria-required', 'true');
        }
        this.fieldControls[field.name] = { control: control, field: field, wrapper: wrapper };
        EventHandler.add(wrapper, 'focusout', (e: FocusEvent): void => {
            if (!wrapper.contains(e.relatedTarget as Node)) {
                this.touched[field.name] = true;
                this.validateField(field.name);
            }
        });
        return wrapper;
    }

    private createFieldControl(wrapper: HTMLElement, field: PromptVariableField, value: PromptValue,
                               id: string): { element: HTMLElement; destroy: () => void } {
        const set: (v: PromptValue) => void = (v: PromptValue): void => this.onFieldValue(field.name, v);
        type Maker = (tag: string, attrs?: { [key: string]: string }) => HTMLInputElement;
        const make: Maker = (tag: string, attrs?: { [key: string]: string }): HTMLInputElement => {
            const el: HTMLInputElement = this.createElement(tag, { id: id, attrs: attrs || {} }) as HTMLInputElement;
            wrapper.appendChild(el);
            return el;
        };
        const text: string = value === undefined || value === null ? '' : String(value);
        if (field.type === 'Multiline') {
            const area: TextArea = this.track(new TextArea({
                value: text, rows: 3, enableRtl: this.enableRtl, locale: this.loc(), input: (a: { value: string }): void => set(a.value)
            }));
            area.appendTo(make('textarea'));
            return area as Object as { element: HTMLElement; destroy: () => void };
        }
        if (field.type === 'Number') {
            const numeric: NumericTextBox = this.track(new NumericTextBox({
                value: typeof value === 'number' ? value : (text !== '' && isFinite(Number(text)) ? Number(text) : null),
                min: field.min === null ? undefined : field.min, max: field.max === null ? undefined : field.max, strictMode: false,
                enableRtl: this.enableRtl, locale: this.loc(),
                change: (a: { value: number }): void => set(a.value === undefined ? null : a.value)
            }));
            numeric.appendTo(make('input'));
            return numeric as Object as { element: HTMLElement; destroy: () => void };
        }
        if (field.type === 'Select') {
            const list: DropDownList = this.track(new DropDownList({
                dataSource: field.options.slice(), value: text || null, placeholder: '', enableRtl: this.enableRtl, locale: this.loc(), cssClass: 'e-promptlibrary-ddl',
                change: (a: { value: string; isInteracted: boolean }): void => { this.touched[field.name] = true; set(a.value === null ? '' : String(a.value)); }
            }));
            list.appendTo(make('input'));
            return list as Object as { element: HTMLElement; destroy: () => void };
        }
        if (field.type === 'Boolean') {
            const box: CheckBox = this.track(new CheckBox({
                checked: value === true || value === 'true', label: field.label, enableRtl: this.enableRtl, locale: this.loc(),
                change: (a: { checked: boolean }): void => { this.touched[field.name] = true; set(a.checked); }
            }));
            box.appendTo(make('input', { type: 'checkbox' }));
            wrapper.removeChild(wrapper.firstChild);
            return box as Object as { element: HTMLElement; destroy: () => void };
        }
        const textBox: TextBox = this.track(new TextBox({
            value: text, enableRtl: this.enableRtl, locale: this.loc(), input: (a: { value: string }): void => set(a.value)
        }));
        textBox.appendTo(make('input', { type: 'text' }));
        return textBox as Object as { element: HTMLElement; destroy: () => void };
    }

    private onFieldValue(name: string, value: PromptValue): void {
        if (this.syncing) {
            return;
        }
        const values: { [name: string]: PromptValue } = {};
        for (const key of Object.keys(this.variableValues || {})) {
            Object.defineProperty(values, key, { value: this.variableValues[key as string], enumerable: true, writable: true,
                configurable: true });
        }
        Object.defineProperty(values, name, { value: value, enumerable: true, writable: true, configurable: true });
        this.setProperties({ variableValues: values }, true);
        const prompt: PromptTemplateModel = this.currentPrompt();
        const fields: PromptVariableField[] = this.fieldsOf(this.shownVersion(prompt));
        const args: PromptLibraryVariableEventArgs = { name: name, value: value, values: this.resolvedValues(prompt, fields) };
        // The event system writes the event name into rgs.name; keep the variable name.
        Object.defineProperty(args, 'name', { get: (): string => name, set: (): void => undefined, enumerable: true });
        this.trigger('variableChange', args);
        if (this.touched[name as string]) {
            this.validateField(name);
        }
        this.updatePreview();
        if (this.previewEl) {
            const changed: HTMLElement[] = [].slice.call(this.previewEl.querySelectorAll('.e-promptlibrary-value'));
            for (const el of changed.filter((c: HTMLElement): boolean => c.getAttribute('data-var') === name)) {
                this.playClass(el, 'e-primitive-flash', 6);
            }
        }
    }

    private errorMessage(field: PromptVariableField, key: string): string {
        switch (key) {
        case 'required':
            return this.t('required', field.label);
        case 'number':
            return this.t('invalidNumber', field.label);
        case 'range':
            return this.t('outOfRange', field.label, field.min === null ? '' : field.min, field.max === null ? '' : field.max);
        case 'pattern':
            return field.patternMessage || this.t('invalidPattern', field.label);
        default:
            return this.t('invalidOption');
        }
    }

    private validateField(name: string): boolean {
        const entry: FieldEntry = this.fieldControls[name as string];
        const prompt: PromptTemplateModel = this.currentPrompt();
        if (!entry || !prompt) {
            return true;
        }
        const values: { [name: string]: PromptValue } = this.resolvedValues(prompt, [entry.field]);
        const result: PromptValidationResult = validateVariables([entry.field as Object as PromptVariableLike], values);
        const key: string = Object.prototype.hasOwnProperty.call(result.errors, name) ? result.errors[name as string] : '';
        const error: HTMLElement = entry.wrapper.querySelector('.e-promptlibrary-field-error');
        const described: string = entry.control.element.getAttribute('data-described') || '';
        if (key) {
            error.textContent = this.errorMessage(entry.field, key);
            error.style.display = '';
            entry.control.element.setAttribute('aria-invalid', 'true');
            entry.control.element.setAttribute('aria-describedby', (described + ' ' + error.id).trim());
        } else {
            error.textContent = '';
            error.style.display = 'none';
            entry.control.element.removeAttribute('aria-invalid');
            if (described) {
                entry.control.element.setAttribute('aria-describedby', described);
            } else {
                entry.control.element.removeAttribute('aria-describedby');
            }
        }
        return !key;
    }

    /**
     * Validates every variable of the shown version and shows the errors.
     *
     * @returns {Object} `valid`, and the localized message of each failed variable by name.
     */
    public validate(): { valid: boolean; errors: { [name: string]: string } } {
        const prompt: PromptTemplateModel = this.currentPrompt();
        const errors: { [name: string]: string } = {};
        if (!prompt) {
            return { valid: true, errors: errors };
        }
        const fields: PromptVariableField[] = this.fieldsOf(this.shownVersion(prompt));
        const result: PromptValidationResult = validateVariables(fields as Object as PromptVariableLike[], this.resolvedValues(prompt,
                                                                                                                               fields));
        for (const field of fields) {
            this.touched[field.name] = true;
            this.validateField(field.name);
            if (Object.prototype.hasOwnProperty.call(result.errors, field.name)) {
                Object.defineProperty(errors, field.name, {
                    value: this.errorMessage(field, result.errors[field.name]), enumerable: true, writable: true, configurable: true
                });
            }
        }
        return { valid: result.valid, errors: errors };
    }

    /**
     * Returns the template text of the shown version with the variable values in place.
     *
     * @returns {string} The rendered text; a placeholder without a value stays `{{name}}`.
     */
    public getRenderedText(): string {
        const prompt: PromptTemplateModel = this.currentPrompt();
        const version: PromptVersionModel = prompt ? this.shownVersion(prompt) : null;
        if (!version) {
            return '';
        }
        return renderPromptText(version.text || '', this.resolvedValues(prompt, this.fieldsOf(version))).text;
    }

    private renderUseRow(prompt: PromptTemplateModel, version: PromptVersionModel, fields: PromptVariableField[]): HTMLElement {
        const row: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-use-row' });
        const use: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-use', attrs: { type: 'button' } });
        const useButton: Button = this.track(new Button({ content: this.t('usePrompt'), isPrimary: true, enableRtl: this.enableRtl, locale: this.loc() }));
        useButton.appendTo(use);
        EventHandler.add(use, 'click', this.onUseClick, this);
        const copy: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-copy', attrs: { type: 'button', 'aria-label': this.t('copy') } });
        const copyButton: Button = this.track(new Button({ content: this.t('copy'), cssClass: 'e-outline', enableRtl: this.enableRtl, locale: this.loc() }));
        copyButton.appendTo(copy);
        copy.insertBefore(libraryIcon(this.copyIconCss, 'copy'), copy.firstChild);
        EventHandler.add(copy, 'click', this.onCopyClick, this);
        row.appendChild(use);
        row.appendChild(copy);
        if (!prompt || !version || !fields) {
            row.setAttribute('data-empty', 'true');
        }
        return row;
    }

    private renderPreview(prompt: PromptTemplateModel, version: PromptVersionModel, fields: PromptVariableField[]): void {
        const host: HTMLElement = this.previewEl;
        while (host.firstChild) {
            host.removeChild(host.firstChild);
        }
        const values: { [name: string]: PromptValue } = this.resolvedValues(prompt, fields);
        const text: string = version ? version.text || '' : '';
        const rendered: string = renderPromptText(text, values).text;
        const preview: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-preview', attrs: { role: 'region', 'aria-label': this.t('preview') } });
        const context: PrimitiveTemplateContext = {
            data: this.previewData(prompt, rendered, values), state: this.promptContext(prompt, {}).state,
            actions: this.promptContext(prompt, {}).actions
        };
        const body: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-preview-body' });
        this.renderRegion(body, this.previewTemplate, context, 'previewTemplate', (): void => {
            for (const token of tokenizeTemplate(text)) {
                this.appendPreviewToken(body, token, values);
            }
        });
        preview.appendChild(body);
        const meta: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-preview-meta' });
        let info: string = this.t('characters', rendered.length);
        if (typeof this.tokenEstimator === 'function') {
            info += ' \u00b7 ' + this.t('tokens', this.tokenEstimator(rendered));
        }
        meta.textContent = info;
        preview.appendChild(meta);
        host.appendChild(preview);
        host.appendChild(this.renderUseRow(prompt, version, fields));
    }

    private previewData(prompt: PromptTemplateModel, rendered: string, values: { [name: string]: PromptValue }): Object {
        const data: { [name: string]: Object } = this.publicPrompt(prompt);
        data.renderedText = rendered;
        data.values = values;
        return data;
    }

    private appendPreviewToken(host: HTMLElement, token: PromptToken, values: { [name: string]: PromptValue }): void {
        if (token.kind === 'text') {
            host.appendChild(document.createTextNode(token.value));
            return;
        }
        const has: boolean = this.hasOwnValue(values, token.value) && values[token.value] !== null && values[token.value] !== '';
        if (has) {
            const value: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-value', attrs: { 'data-var': token.value } });
            value.textContent = String(values[token.value]);
            host.appendChild(value);
        } else {
            const span: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-var', attrs: { 'data-var': token.value, 'data-missing': 'true' } });
            span.textContent = '{{' + token.value + '}}';
            host.appendChild(span);
        }
    }

    private updatePreview(): void {
        const prompt: PromptTemplateModel = this.currentPrompt();
        if (!prompt || !this.previewEl) {
            return;
        }
        const version: PromptVersionModel = this.shownVersion(prompt);
        this.renderPreview(prompt, version, this.fieldsOf(version));
    }

    private syncVariableFields(): void {
        const prompt: PromptTemplateModel = this.currentPrompt();
        if (!prompt) {
            return;
        }
        this.syncing = true;
        for (const name of Object.keys(this.fieldControls || {})) {
            const entry: { control: { element: HTMLElement }; field: PromptVariableField } = this.fieldControls[name as string];
            const value: PromptValue = this.resolveValue(entry.field, prompt);
            const control: { value?: unknown; checked?: boolean; dataBind?: () => void } = entry.control as Object;
            if (entry.field.type === 'Boolean') {
                control.checked = value === true || value === 'true';
            } else if (entry.field.type === 'Number') {
                control.value = typeof value === 'number' ? value : null;
            } else {
                control.value = value === undefined || value === null ? (entry.field.type === 'Select' ? null : '') : String(value);
            }
            if (control.dataBind) {
                control.dataBind();
            }
        }
        this.syncing = false;
        this.updatePreview();
    }

    private onUseClick(): void {
        const prompt: PromptTemplateModel = this.currentPrompt();
        if (!prompt) {
            return;
        }
        const result: { valid: boolean; errors: { [name: string]: string } } = this.validate();
        if (!result.valid) {
            const failed: string[] = Object.keys(result.errors);
            this.announce(this.t('fieldsNeedAttention', failed.length), true);
            const wrappers: Element[] = failed.map((n: string): Element => {
                const entry: FieldEntry = this.fieldControls[n as string];
                return entry ? entry.wrapper : null;
            });
            this.shake(wrappers);
            const first: { control: { element: HTMLElement } } = this.fieldControls[failed[0]];
            if (first) {
                first.control.element.focus();
            }
            return;
        }
        const version: PromptVersionModel = this.shownVersion(prompt);
        const fields: PromptVariableField[] = this.fieldsOf(version);
        const values: { [name: string]: PromptValue } = this.resolvedValues(prompt, fields);
        const args: PromptLibraryUseEventArgs = {
            promptId: prompt.id, version: this.shownVersionName(prompt), environment: this.effectiveEnvironment(),
            text: renderPromptText(version ? version.text || '' : '', values).text, values: values, config: this.publicConfig(prompt), cancel: false
        };
        this.trigger('usePrompt', args);
    }

    private publicConfig(prompt: PromptTemplateModel): Object {
        const config: PromptEnvironmentConfigModel = this.activeConfig(prompt);
        if (!config) {
            return null;
        }
        return {
            environment: config.environment, version: config.version, modelId: config.modelId, temperature: config.temperature,
            maxTokens: config.maxTokens, variableDefaults: config.variableDefaults ? redactValue(config.variableDefaults,
                                                                                                 this.redactionSettings) : null,
            settings: config.settings ? redactValue(config.settings, this.redactionSettings) : null
        };
    }

    private onCopyClick(): void {
        const text: string = this.getRenderedText();
        const done: () => void = (): void => {
            if (!this.isDestroyed) {
                this.announce(this.t('copied'));
                this.showCopied();
            }
        };
        type Clipboard = { writeText: (value: string) => Promise<void> };
        const clipboard: Clipboard = (navigator as Object as { clipboard: Clipboard }).clipboard;
        if (clipboard && clipboard.writeText) {
            clipboard.writeText(text).then(done, (): void => undefined);
        }
    }

    private showCopied(): void {
        const button: HTMLElement = this.detailEl ? this.detailEl.querySelector('.e-promptlibrary-copy') : null;
        const icon: Element = button ? button.firstElementChild : null;
        if (!button || !icon || !icon.classList.contains('e-primitive-icon')) {
            return;
        }
        const check: Element = renderIcon('', 'check');
        button.replaceChild(check, icon);
        this.playClass(check, 'e-primitive-check-draw', 1.5);
        if (this.copyTimer) {
            window.clearTimeout(this.copyTimer);
        }
        this.copyTimer = window.setTimeout((): void => {
            this.copyTimer = null;
            if (!this.isDestroyed && check.parentNode === button) {
                button.replaceChild(libraryIcon(this.copyIconCss, 'copy'), check);
            }
        }, 1500);
    }

    private onRingOver(e: Event): void {
        const target: HTMLElement = e.target as HTMLElement;
        const token: HTMLElement = target.closest ? target.closest('.e-promptlibrary-var') as HTMLElement : null;
        const field: HTMLElement = target.closest ? target.closest('.e-promptlibrary-field') as HTMLElement : null;
        const name: string = token ? token.getAttribute('data-var') : (field ? field.getAttribute('data-name') : '');
        const rings: NodeListOf<Element> = this.detailEl.querySelectorAll('[data-ring]');
        for (let i: number = 0; i < rings.length; i++) {
            rings[i as number].removeAttribute('data-ring');
        }
        if (!name) {
            return;
        }
        const matches: NodeListOf<Element> = this.detailEl.querySelectorAll('.e-promptlibrary-var, .e-promptlibrary-field');
        for (let j: number = 0; j < matches.length; j++) {
            const own: string = matches[j as number].getAttribute('data-var') || matches[j as number].getAttribute('data-name');
            if (own === name) {
                matches[j as number].setAttribute('data-ring', 'true');
            }
        }
    }

    // ------------------------------------------------------------------------------------------------ edit mode

    private startEdit(): void {
        const prompt: PromptTemplateModel = this.currentPrompt();
        const version: PromptVersionModel = prompt ? this.shownVersion(prompt) : null;
        if (!prompt || !version || this.editing) {
            return;
        }
        this.editing = true;
        this.editPromptId = prompt.id;
        this.editBaseText = version.text || '';
        this.editVersionCount = prompt.versions.length;
        this.draftText = this.editBaseText;
        this.draftNote = '';
        this.renderDetail();
        if (this.editorEl) {
            this.editorEl.focus();
        }
    }

    private leaveEdit(): void {
        this.editing = false;
        this.editPromptId = '';
        this.draftText = this.draftNote = this.editBaseText = '';
    }

    private discardEdit(): void {
        this.leaveEdit();
        this.renderDetail();
    }

    private renderEditor(panel: HTMLElement, prompt: PromptTemplateModel, version: PromptVersionModel): void {
        const edit: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-edit' });
        const editorId: string = this.idPrefix + '_editor';
        const area: HTMLElement = this.createElement('textarea', { id: editorId, className: 'e-promptlibrary-editor', attrs: { 'aria-label': this.t('editorLabel') } });
        edit.appendChild(area);
        const textArea: TextArea = this.track(new TextArea({
            value: this.draftText, rows: 10, enableRtl: this.enableRtl, locale: this.loc(), cssClass: 'e-promptlibrary-editor-box',
            input: (a: { value: string }): void => { this.draftText = a.value; this.updateDetected(version); }
        }));
        textArea.appendTo(area);
        this.editorEl = area;
        this.detectedEl = this.createElement('div', { className: 'e-promptlibrary-detected', attrs: { 'aria-label': this.t('detectedVariables'), role: 'group' } });
        edit.appendChild(this.detectedEl);
        this.updateDetected(version);
        const noteHost: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-note-host' });
        const noteLabel: HTMLElement = this.createElement('label', { className: 'e-promptlibrary-field-label', attrs: { for: this.idPrefix + '_note' } });
        noteLabel.textContent = this.t('changeNote') + (this.requireChangeNote ? ' *' : '');
        noteHost.appendChild(noteLabel);
        const noteInput: HTMLInputElement = this.createElement('input', { id: this.idPrefix + '_note', className: 'e-promptlibrary-note', attrs: { type: 'text' } }) as HTMLInputElement;
        noteHost.appendChild(noteInput);
        const note: TextBox = this.track(new TextBox({
            value: this.draftNote, enableRtl: this.enableRtl, locale: this.loc(),
            input: (a: { value: string }): void => { this.draftNote = a.value; this.clearNoteError(); }
        }));
        note.appendTo(noteInput);
        this.noteEl = noteInput;
        const noteError: HTMLElement = this.createElement('div', { id: this.idPrefix + '_note_e', className: 'e-promptlibrary-field-error' });
        noteError.style.display = 'none';
        noteHost.appendChild(noteError);
        edit.appendChild(noteHost);
        const buttons: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-edit-actions' });
        const save: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-save', attrs: { type: 'button' } });
        this.track(new Button({ content: this.t('save'), isPrimary: true, enableRtl: this.enableRtl, locale: this.loc() })).appendTo(save);
        const discard: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-discard', attrs: { type: 'button' } });
        this.track(new Button({ content: this.t('discard'), cssClass: 'e-outline', enableRtl: this.enableRtl, locale: this.loc() })).appendTo(discard);
        EventHandler.add(save, 'click', (): void => this.saveEdit(prompt, version));
        EventHandler.add(discard, 'click', (): void => this.discardEdit());
        buttons.appendChild(save);
        buttons.appendChild(discard);
        edit.appendChild(buttons);
        panel.appendChild(edit);
    }

    private clearNoteError(): void {
        const error: HTMLElement = this.detailEl.querySelector('.e-promptlibrary-note-host .e-promptlibrary-field-error');
        if (error) {
            error.textContent = '';
            error.style.display = 'none';
        }
        if (this.noteEl) {
            this.noteEl.removeAttribute('aria-invalid');
        }
    }

    private updateDetected(version: PromptVersionModel): void {
        if (!this.detectedEl) {
            return;
        }
        while (this.detectedEl.firstChild) {
            this.detectedEl.removeChild(this.detectedEl.firstChild);
        }
        const fields: PromptVariableField[] = mergeVariables((version ? version.variables : []) as Object as PromptVariableLike[],
                                                             parseVariables(this.draftText));
        const used: string[] = parseVariables(this.draftText);
        const title: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-section-title' });
        title.textContent = this.t('detectedVariables');
        this.detectedEl.appendChild(title);
        const shown: PromptVariableField[] = fields.filter((f: PromptVariableField): boolean => used.indexOf(f.name) !== -1);
        if (!shown.length) {
            const none: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-detected-empty' });
            none.textContent = this.t('noVariables');
            this.detectedEl.appendChild(none);
        }
        for (const field of shown) {
            const chip: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-var-chip', attrs: { 'data-var': field.name } });
            chip.textContent = field.name;
            if (field.undeclared) {
                chip.setAttribute('data-undeclared', 'true');
                const tag: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-tag e-promptlibrary-undeclared' });
                tag.textContent = this.t('undeclared');
                chip.appendChild(tag);
            }
            this.detectedEl.appendChild(chip);
        }
    }

    private saveEdit(prompt: PromptTemplateModel, version: PromptVersionModel): void {
        if (this.requireChangeNote && !(this.draftNote || '').trim()) {
            const error: HTMLElement = this.detailEl.querySelector('.e-promptlibrary-note-host .e-promptlibrary-field-error');
            error.textContent = this.t('changeNoteRequired');
            error.style.display = '';
            this.noteEl.setAttribute('aria-invalid', 'true');
            this.noteEl.setAttribute('aria-describedby', error.id);
            this.shake([this.detailEl.querySelector('.e-promptlibrary-note-host')]);
            this.noteEl.focus();
            return;
        }
        const fields: PromptVariableField[] = mergeVariables((version ? version.variables : []) as Object as PromptVariableLike[],
                                                             parseVariables(this.draftText));
        const used: string[] = parseVariables(this.draftText);
        const kept: PromptVariableField[] = fields.filter((f: PromptVariableField): boolean => used.indexOf(f.name) !== -1);
        const variables: PromptVariableModel[] = kept.map((f: PromptVariableField): PromptVariableModel => ({
            name: f.name, label: f.undeclared ? '' : f.label, type: f.type, required: f.required, defaultValue: f.defaultValue, options: f.options.slice(),
            pattern: f.pattern, patternMessage: f.patternMessage, min: f.min, max: f.max, description: f.description
        }));
        this.raiseAction('Save', {
            promptId: prompt.id, version: this.shownVersionName(prompt), text: this.draftText, note: (this.draftNote || '').trim(), variables: variables
        });
    }

    // ------------------------------------------------------------------------------------------------ item menu

    private rolesFor(prompt: PromptTemplateModel): PromptRoles {
        return roles(this.like(prompt), this.currentUser, this.permissions);
    }

    private actionContext(prompt: PromptTemplateModel): PromptActionContext {
        const latest: PromptVersionModel = this.versionOf(prompt, latestVersionOf(this.like(prompt)));
        const userId: string = this.currentUserId();
        const others: boolean = (this.users || []).some((user: PromptUser): boolean => !!user && (!prompt.owner
            || user.id !== prompt.owner.id));
        return {
            readOnly: this.readOnly, roles: this.rolesFor(prompt), isVersionAuthor: !!latest && !!latest.author && !!userId
                && latest.author.id === userId,
            preventSelfApproval: this.preventSelfApproval, environment: this.effectiveEnvironment(),
            protectedEnvironments: this.protectedEnvironments,
            hasOtherUsers: others
        };
    }

    private itemActions(prompt: PromptTemplateModel): PromptAction[] {
        const allowed: PromptAction[] = allowedActions(normalizePromptStatus(prompt.status), this.permissions, this.actionContext(prompt));
        return ['Duplicate', 'TransferOwnership', 'Delete'].filter((a: string): boolean => allowed.indexOf(a as PromptAction) !== -1) as PromptAction[];
    }

    private actionLabel(action: PromptAction): string {
        const keys: { [name: string]: string } = { Duplicate: 'actionDuplicate', TransferOwnership: 'transferOwnership', Delete: 'actionDelete' };
        return this.t(keys[action as string]);
    }

    private openItemMenu(item: HTMLElement, anchor: HTMLElement): void {
        const prompt: PromptTemplateModel = this.findPrompt(item.getAttribute('data-id'));
        if (!prompt || this.menuFloating) {
            return;
        }
        const actions: PromptAction[] = this.itemActions(prompt);
        if (!actions.length) {
            return;
        }
        const menu: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-menu', attrs: { role: 'menu', 'aria-label': this.t('moreActionsFor', prompt.name || '') } });
        for (const action of actions) {
            const entry: HTMLElement = this.createElement('button', {
                className: 'e-promptlibrary-menu-item' + (action === 'Delete' ? ' e-promptlibrary-danger' : ''),
                attrs: { type: 'button', role: 'menuitem', 'data-action': action }
            });
            entry.textContent = this.actionLabel(action);
            EventHandler.add(entry, 'click', (): void => {
                const handle: FloatingHandle = this.menuFloating;
                if (handle) {
                    handle.close('Api');
                }
                this.performAction(action, prompt, anchor);
            });
            menu.appendChild(entry);
        }
        EventHandler.add(menu, 'keydown', (e: KeyboardEvent): void => {
            const entries: HTMLElement[] = [].slice.call(menu.querySelectorAll('.e-promptlibrary-menu-item'));
            const index: number = entries.indexOf(document.activeElement as HTMLElement);
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                entries[(index + (e.key === 'ArrowDown' ? 1 : entries.length - 1)) % entries.length].focus();
            }
        });
        this.menuFloating = openFloating({
            anchor: anchor, content: menu, label: this.t('moreActionsFor', prompt.name || ''), mode: this.popupMode,
            cssClass: ('e-promptlibrary-floating ' + (this.cssClass || '')).trim(), rtl: this.enableRtl,
            onClose: (): void => { this.menuFloating = null; }
        });
        const first: HTMLElement = menu.querySelector('.e-promptlibrary-menu-item');
        if (first) {
            first.focus();
        }
    }

    /**
     * Runs an action chosen from a menu: it raises the cancelable `promptAction` event.
     *
     * @param {PromptAction} action - The action.
     * @param {PromptTemplateModel} prompt - The prompt.
     * @param {HTMLElement} opener - The element that focus returns to when a dialog closes.
     * @returns {void}
     * @hidden
     */
    protected performAction(action: PromptAction, prompt: PromptTemplateModel, opener?: HTMLElement): void {
        const version: string = prompt.id === this.selectedPromptId ? this.shownVersionName(prompt) : latestVersionOf(this.like(prompt));
        switch (action) {
        case 'Edit':
            this.startEdit();
            break;
        case 'Delete':
            this.openConfirm({
                action: 'delete', title: this.t('confirmDeleteTitle', prompt.name || ''), body: this.t('confirmDeleteBody'),
                confirmLabel: this.t('actionDelete'), danger: true, opener: opener,
                onConfirm: (): void => { this.raiseAction('Delete', { promptId: prompt.id, version: version }); }
            });
            break;
        case 'Deprecate':
            this.openConfirm({
                action: 'deprecate', title: this.t('confirmDeprecateTitle', prompt.name || ''), body: this.t('confirmDeprecateBody'),
                confirmLabel: this.t('actionDeprecate'), danger: true, opener: opener,
                onConfirm: (): void => { this.raiseAction('Deprecate', { promptId: prompt.id, version: version }); }
            });
            break;
        case 'Publish':
            this.publish(prompt, this.effectiveEnvironment(), version, opener);
            break;
        case 'Rollback':
            this.openRollback(prompt, this.effectiveEnvironment(), '', opener);
            break;
        case 'TransferOwnership':
            this.openTransfer(prompt, opener);
            break;
        case 'UpdateCoOwners':
            this.openCoOwners(prompt, opener);
            break;
        case 'Approve':
        case 'RequestChanges':
        case 'Reject':
            this.submitReview(action, prompt);
            break;
        default:
            this.raiseAction(action, { promptId: prompt.id, version: version });
        }
    }

    // ------------------------------------------------------------------------------------------------ lifecycle toolbar

    private shownVersionStatus(prompt: PromptTemplateModel): PromptStatus {
        const version: PromptVersionModel = this.shownVersion(prompt);
        return version ? normalizePromptStatus(version.status) : normalizePromptStatus(prompt.status);
    }

    private isProtected(environment: string): boolean {
        return (this.protectedEnvironments || []).indexOf(environment) !== -1;
    }

    private toolbarActions(prompt: PromptTemplateModel): { actions: PromptAction[]; hint: string } {
        const status: PromptStatus = normalizePromptStatus(prompt.status);
        const environment: string = this.effectiveEnvironment();
        let actions: PromptAction[] = allowedActions(status, this.permissions, this.actionContext(prompt));
        let hint: string = '';
        const who: PromptRoles = this.rolesFor(prompt);
        const publishRole: boolean = !this.readOnly && (who.owner || who.coOwner) && !(this.permissions
            && this.permissions.publish === false);
        const publishable: boolean = ['Draft', 'Approved', 'Published', 'Deprecated'].indexOf(status) !== -1;
        if (publishRole && publishable) {
            const shown: string = this.shownVersionName(prompt);
            const versionStatus: PromptStatus = this.shownVersionStatus(prompt);
            if (pinnedVersion(this.like(prompt), environment) === shown) {
                actions = actions.filter((a: PromptAction): boolean => a !== 'Publish');
            } else if (this.isProtected(environment) && versionStatus !== 'Approved' && versionStatus !== 'Published') {
                actions = actions.filter((a: PromptAction): boolean => a !== 'Publish');
                hint = this.t('approvalRequiredToPublish', environment);
            }
        }
        return { actions: actions, hint: hint };
    }

    private actionText(action: PromptAction, prompt: PromptTemplateModel): string {
        if (action === 'Edit') {
            return this.t(normalizePromptStatus(prompt.status) === 'Draft' ? 'actionEdit' : 'actionEditAsDraft');
        }
        const keys: { [name: string]: string } = {
            SubmitForReview: 'actionSubmitForReview', Publish: 'actionPublish', Delete: 'actionDelete', Deprecate: 'actionDeprecate',
            Approve: 'actionApprove', RequestChanges: 'actionRequestChanges', Reject: 'actionReject', Withdraw: 'actionWithdraw',
            Duplicate: 'actionDuplicate', TransferOwnership: 'transferOwnership', UpdateCoOwners: 'editCoOwners'
        };
        return this.t(keys[action as string]);
    }

    private fillActions(host: HTMLElement, prompt: PromptTemplateModel): void {
        const plan: { actions: PromptAction[]; hint: string } = this.toolbarActions(prompt);
        const small: boolean = this.element.getAttribute('data-size') === 'sm';
        const outlined: PromptAction[] = small ? [] : ['RequestChanges', 'Reject', 'Withdraw'];
        const primary: PromptAction = plan.actions[0];
        const buttons: PromptAction[] = plan.actions.filter((a: PromptAction, i: number): boolean => i === 0 || outlined.indexOf(a) !== -1);
        let rest: PromptAction[] = plan.actions.filter((a: PromptAction): boolean => buttons.indexOf(a) === -1);
        rest = rest.filter((a: PromptAction): boolean => a !== 'Delete').concat(rest.filter((a: PromptAction): boolean => a === 'Delete'));
        for (const action of buttons) {
            const el: HTMLElement = this.createElement('button', {
                className: 'e-promptlibrary-action', attrs: { type: 'button', 'data-action': action }
            });
            host.appendChild(el);
            this.track(new Button({
                content: escapeHtml(this.actionText(action, prompt)), isPrimary: action === primary, cssClass: action === primary ? '' : 'e-outline',
                enableRtl: this.enableRtl, locale: this.loc()
            })).appendTo(el);
            EventHandler.add(el, 'click', (): void => this.performAction(action, prompt, el));
        }
        if (plan.hint) {
            const hint: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-hint' });
            this.track(new Message({ content: escapeHtml(plan.hint), severity: 'Warning', showCloseIcon: false, enableRtl: this.enableRtl, locale: this.loc() })).appendTo(hint);
            host.appendChild(hint);
        }
        if (rest.length) {
            const more: HTMLButtonElement = this.createElement('button', { className: 'e-promptlibrary-more', attrs: { type: 'button' } }) as HTMLButtonElement;
            host.appendChild(more);
            const items: ItemModel[] = rest.map((a: PromptAction): ItemModel => ({ id: a, text: this.actionText(a, prompt) }));
            const dropDown: DropDownButton = this.track(new DropDownButton({
                items: items, content: this.t('more'), enableRtl: this.enableRtl, locale: this.loc(), cssClass: 'e-promptlibrary-more-menu',
                beforeItemRender: (args: { item: ItemModel; element: HTMLElement }): void => {
                    if (args.item.id === 'Delete') {
                        args.element.classList.add('e-promptlibrary-danger');
                    }
                },
                select: (args: MenuEventArgs): void => this.performAction(args.item.id as PromptAction, prompt, more)
            }));
            dropDown.appendTo(more);
        }
    }

    // ------------------------------------------------------------------------------------------------ environments

    private envBaseline(): string {
        const list: string[] = this.protectedEnvironments || [];
        return this.driftBaseline || (list.length ? list[list.length - 1] : '');
    }

    private configDriftOf(prompt: PromptTemplateModel, environment: string): PromptConfigField[] {
        return configDrift(this.like(prompt), environment, this.driftBaseline, this.protectedEnvironments);
    }

    private driftWords(fields: PromptConfigField[]): string {
        const keys: { [name: string]: string } = { model: 'model', temperature: 'temperature', maxTokens: 'maxTokens', variableDefaults: 'variableDefaults' };
        return fields.map((field: PromptConfigField): string => this.t(keys[field as string]).toLowerCase()).join(', ');
    }

    private fillEnvironmentSwitcher(host: HTMLElement, prompt: PromptTemplateModel): void {
        host.classList.add('e-btn-group');
        host.setAttribute('role', 'radiogroup');
        host.setAttribute('aria-label', this.t('environments'));
        host.style.display = this.showEnvironments ? '' : 'none';
        const active: string = this.effectiveEnvironment();
        host.style.setProperty('--e-promptlibrary-env-index', String(Math.max(0, (this.environments || []).indexOf(active))));
        host.style.setProperty('--e-promptlibrary-env-count', String((this.environments || []).length));
        const latest: string = latestVersionOf(this.like(prompt));
        const name: string = this.idPrefix + '_env';
        for (const environment of this.environments || []) {
            const id: string = name + '_' + environment.replace(/[^A-Za-z0-9_-]/g, '_');
            const pinned: string = pinnedVersion(this.like(prompt), environment);
            const input: HTMLInputElement = this.createElement('input', {
                id: id, className: 'e-promptlibrary-env-input', attrs: { type: 'radio', name: name, value: environment }
            }) as HTMLInputElement;
            input.checked = environment === active;
            const label: HTMLElement = this.createElement('label', {
                className: 'e-btn e-promptlibrary-env-option', attrs: { for: id, 'data-env': environment, 'data-active': String(environment === active) }
            });
            if (this.isProtected(environment)) {
                label.setAttribute('data-protected', 'true');
            }
            const drift: boolean = hasDrift(this.like(prompt), environment);
            if (drift) {
                label.setAttribute('data-drift', 'true');
            }
            if (this.configDriftOf(prompt, environment).length) {
                label.setAttribute('data-config-drift', 'true');
            }
            const text: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-env-name' });
            text.textContent = environment;
            label.appendChild(text);
            if (this.isProtected(environment)) {
                const lock: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-env-lock', attrs: { role: 'img', 'aria-label': this.t('protected') } });
                lock.appendChild(renderIcon('', 'lock'));
                label.appendChild(lock);
            }
            const version: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-env-version' });
            version.textContent = pinned ? 'v' + pinned : '\u2014';
            label.appendChild(version);
            if (drift) {
                const dot: HTMLElement = this.createElement('span', {
                    className: 'e-promptlibrary-drift-dot e-promptlibrary-tip', attrs: { 'data-tip': this.t('latestIs', latest), role: 'img', 'aria-label': this.t('latestIs', latest) }
                });
                label.appendChild(dot);
            }
            EventHandler.add(input, 'change', (): void => this.onEnvironmentInput(environment, host));
            host.appendChild(input);
            host.appendChild(label);
        }
    }

    private onEnvironmentInput(environment: string, host: HTMLElement): void {
        const previous: string = this.effectiveEnvironment();
        if (environment === previous) {
            return;
        }
        const args: PromptLibraryEnvironmentEventArgs = { environment: environment, previousEnvironment: previous,
            hasUnsavedChanges: this.configDirty(), cancel: false };
        this.trigger('environmentChange', args, (eventArgs: PromptLibraryEnvironmentEventArgs) => {
            if (this.isDestroyed) {
                return;
            }
            if (eventArgs.cancel) {
                const inputs: HTMLInputElement[] = [].slice.call(host.querySelectorAll('input'));
                for (const input of inputs) {
                    input.checked = input.value === previous;
                }
                return;
            }
            this.setProperties({ activeEnvironment: environment }, true);
            this.renderDetail();
        });
    }

    private configDirty(): boolean {
        for (const environment of Object.keys(this.configDrafts || {})) {
            if (this.configDrafts[environment as string].dirty) {
                return true;
            }
        }
        return false;
    }

    private modelName(modelId: string): string {
        for (const model of this.models || []) {
            if (model && model.id === modelId) {
                return model.name || modelId;
            }
        }
        return modelId || '\u2014';
    }

    private renderEnvironmentsPanel(panel: HTMLElement, prompt: PromptTemplateModel): void {
        const active: string = this.effectiveEnvironment();
        const latest: string = latestVersionOf(this.like(prompt));
        for (const environment of this.environments || []) {
            panel.appendChild(this.renderEnvironmentCard(prompt, environment, environment === active, latest));
        }
    }

    private lastDeployment(prompt: PromptTemplateModel, environment: string): PromptDeploymentModel {
        let found: PromptDeploymentModel = null;
        for (const deployment of prompt.deployments) {
            if (deployment && deployment.environment === environment) {
                found = deployment;
            }
        }
        return found;
    }

    private renderEnvironmentCard(prompt: PromptTemplateModel, environment: string, active: boolean, latest: string): HTMLElement {
        const config: PromptEnvironmentConfigModel = this.configOfEnvironment(prompt, environment);
        const card: HTMLElement = this.createElement('div', {
            className: 'e-promptlibrary-env-card', attrs: { 'data-env': environment, 'data-active': String(active), role: 'group', 'aria-label': environment }
        });
        if (hasDrift(this.like(prompt), environment)) {
            card.setAttribute('data-drift', 'true');
        }
        const drifted: PromptConfigField[] = this.configDriftOf(prompt, environment);
        if (drifted.length) {
            card.setAttribute('data-config-drift', 'true');
        }
        const head: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-env-card-head' });
        const title: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-env-card-title' });
        title.textContent = environment;
        head.appendChild(title);
        if (this.isProtected(environment)) {
            const lock: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-env-lock', attrs: { role: 'img', 'aria-label': this.t('protected') } });
            lock.appendChild(renderIcon('', 'lock'));
            head.appendChild(lock);
        }
        const pinned: string = pinnedVersion(this.like(prompt), environment);
        const version: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-env-card-version' });
        version.textContent = pinned ? 'v' + pinned : '\u2014';
        head.appendChild(version);
        if (hasDrift(this.like(prompt), environment)) {
            const dot: HTMLElement = this.createElement('span', {
                className: 'e-promptlibrary-drift-dot e-promptlibrary-tip', attrs: { 'data-tip': this.t('latestIs', latest), role: 'img', 'aria-label': this.t('latestIs', latest) }
            });
            head.appendChild(dot);
        }
        card.appendChild(head);
        if (drifted.length) {
            const badge: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-drift' });
            badge.textContent = this.t('differsFrom', this.envBaseline(), this.driftWords(drifted));
            card.appendChild(badge);
        }
        const draft: ConfigDraft = this.configDrafts[environment as string];
        if (draft) {
            card.appendChild(this.renderConfigForm(prompt, environment, config, draft));
        } else {
            card.appendChild(this.renderConfigSummary(prompt, environment, config));
        }
        const last: PromptDeploymentModel = this.lastDeployment(prompt, environment);
        if (last) {
            const line: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-env-deployment' });
            line.textContent = this.t(last.action === 'Rollback' ? 'rolledBackBy' : 'publishedBy', last.by ? last.by.name || '' : '', this.relativeTime(last.at));
            card.appendChild(line);
        }
        if (config && config.settings) {
            const settings: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-env-settings' });
            const caption: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-section-title' });
            caption.textContent = this.t('settings');
            settings.appendChild(caption);
            settings.appendChild(renderJson(redactValue(config.settings, this.redactionSettings), { t: (key: string): string => this.t(key) === key ? '' : this.t(key) }));
            card.appendChild(settings);
        }
        if (!draft) {
            this.appendCardActions(card, prompt, environment);
        }
        return card;
    }

    private configOfEnvironment(prompt: PromptTemplateModel, environment: string): PromptEnvironmentConfigModel {
        for (const config of prompt.environments) {
            if (config && config.environment === environment) {
                return config;
            }
        }
        return null;
    }

    private renderConfigSummary(prompt: PromptTemplateModel, environment: string, config: PromptEnvironmentConfigModel): HTMLElement {
        const list: HTMLElement = this.createElement('dl', { className: 'e-promptlibrary-env-config' });
        const row: (label: string, value: string, key: string) => void = (label: string, value: string, key: string): void => {
            const term: HTMLElement = this.createElement('dt');
            term.textContent = label;
            const detail: HTMLElement = this.createElement('dd', { className: 'e-promptlibrary-env-' + key });
            detail.textContent = value;
            list.appendChild(term);
            list.appendChild(detail);
        };
        row(this.t('model'), config ? this.modelName(config.modelId) : '\u2014', 'model');
        row(this.t('temperature'), config && config.temperature !== null && config.temperature !== undefined ? String(config.temperature) : '\u2014', 'temperature');
        row(this.t('maxTokens'), config && config.maxTokens !== null && config.maxTokens !== undefined ? String(config.maxTokens) : '\u2014', 'maxtokens');
        const defaults: { [name: string]: PromptValue } = config && config.variableDefaults ? config.variableDefaults : {};
        const pairs: string[] = Object.keys(defaults).map((key: string): string => key + ': ' + String(defaults[key as string]));
        row(this.t('variableDefaults'), pairs.length ? pairs.join(', ') : '\u2014', 'defaults');
        return list;
    }

    private appendCardActions(card: HTMLElement, prompt: PromptTemplateModel, environment: string): void {
        const row: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-env-card-actions' });
        const who: PromptRoles = this.rolesFor(prompt);
        const add: (action: string, text: string, handler: (el: HTMLElement) => void, primary?: boolean) => void =
            (action: string, text: string, handler: (el: HTMLElement) => void, primary?: boolean): void => {
                const el: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-action', attrs: { type: 'button', 'data-action': action.toLowerCase() === 'rollback' ? 'rollback' : action } });
                row.appendChild(el);
                this.track(new Button({ content: escapeHtml(text), isPrimary: !!primary, cssClass: primary ? '' : 'e-outline', enableRtl: this.enableRtl, locale: this.loc() })).appendTo(el);
                EventHandler.add(el, 'click', (): void => handler(el));
            };
        if (canConfigure(this.permissions, who, this.readOnly)) {
            add('Edit', this.t('editConfiguration'), (): void => this.startConfigEdit(prompt, environment));
        }
        const shown: string = this.shownVersionName(prompt);
        const versionStatus: PromptStatus = this.shownVersionStatus(prompt);
        const canPublish: boolean = !this.readOnly && (who.owner || who.coOwner) && !(this.permissions
            && this.permissions.publish === false)
            && pinnedVersion(this.like(prompt), environment) !== shown && !!shown
            && (!this.isProtected(environment) || versionStatus === 'Approved' || versionStatus === 'Published');
        if (canPublish) {
            add('Publish', this.t('publishVersion', shown), (el: HTMLElement): void => this.publish(prompt, environment, shown, el));
        }
        if (canRollback(this.like(prompt), '', environment, this.permissions, who, this.readOnly)) {
            add('rollback', this.t('rollback'), (el: HTMLElement): void => this.openRollback(prompt, environment, '', el));
        }
        if (row.children.length) {
            card.appendChild(row);
        }
    }

    // ------------------------------------------------------------------------------------------------ configuration form

    private startConfigEdit(prompt: PromptTemplateModel, environment: string): void {
        const config: PromptEnvironmentConfigModel = this.configOfEnvironment(prompt, environment);
        const defaults: { [name: string]: string } = {};
        const source: { [name: string]: PromptValue } = config && config.variableDefaults ? config.variableDefaults : {};
        for (const key of Object.keys(source)) {
            Object.defineProperty(defaults, key, { value: String(source[key as string]), enumerable: true, writable: true,
                configurable: true });
        }
        const base: string = JSON.stringify([config ? config.modelId : '', config ? config.temperature : null, config ? config.maxTokens : null, source]);
        this.configDrafts[environment as string] = {
            modelId: config ? config.modelId || '' : '', temperature: config && typeof config.temperature === 'number' ? config.temperature : null,
            maxTokens: config && typeof config.maxTokens === 'number' ? config.maxTokens : null, defaults: defaults, dirty: false, base: base, promptId: prompt.id
        };
        this.renderDetail();
    }

    private endConfigEdit(environment: string): void {
        delete this.configDrafts[environment as string];
        this.renderDetail();
    }

    private renderConfigForm(prompt: PromptTemplateModel, environment: string, config: PromptEnvironmentConfigModel,
                             draft: ConfigDraft): HTMLElement {
        const form: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-config-form', attrs: { role: 'group', 'aria-label': this.t('editConfiguration') } });
        const prefix: string = this.idPrefix + '_cfg_' + environment.replace(/[^A-Za-z0-9_-]/g, '_');
        const touch: () => void = (): void => { draft.dirty = true; };
        const row: (label: string, id: string, key: string) => ConfigRow = (label: string, id: string, key: string): ConfigRow => {
            const wrap: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-config-field', attrs: { 'data-field': key } });
            const caption: HTMLElement = this.createElement('label', { className: 'e-promptlibrary-field-label', attrs: { for: id } });
            caption.textContent = label;
            const input: HTMLInputElement = this.createElement('input', { id: id, className: 'e-promptlibrary-config-' + key }) as HTMLInputElement;
            const error: HTMLElement = this.createElement('div', { id: id + '_e', className: 'e-promptlibrary-field-error' });
            error.style.display = 'none';
            wrap.appendChild(caption);
            wrap.appendChild(input);
            wrap.appendChild(error);
            form.appendChild(wrap);
            return { wrap: wrap, input: input, error: error };
        };
        const model: ConfigRow = row(this.t('model'), prefix + '_model', 'model');
        if ((this.models || []).length) {
            this.track(new DropDownList({
                dataSource: this.models.map((m: { id: string; name: string }): { label: string; value: string } => ({ label: m.name, value: m.id })), fields: { text: 'label', value: 'value' }, value: draft.modelId || null, enableRtl: this.enableRtl, locale: this.loc(), cssClass: 'e-promptlibrary-ddl',
                change: (a: { value: string }): void => { draft.modelId = a.value === null ? '' : String(a.value); touch(); }
            })).appendTo(model.input);
        } else {
            this.track(new TextBox({
                value: draft.modelId, enableRtl: this.enableRtl, locale: this.loc(),
                input: (a: { value: string }): void => { draft.modelId = a.value; touch(); }
            })).appendTo(model.input);
        }
        const temperature: ConfigRow = row(this.t('temperature'), prefix + '_temperature', 'temperature');
        this.track(new NumericTextBox({
            value: draft.temperature, min: 0, max: 2, step: 0.1, format: 'n1', strictMode: false, enableRtl: this.enableRtl, locale: this.loc(),
            change: (a: { value: number }): void => { draft.temperature = a.value === undefined ? null : a.value; touch(); }
        })).appendTo(temperature.input);
        const tokens: ConfigRow = row(this.t('maxTokens'), prefix + '_maxtokens', 'maxtokens');
        this.track(new NumericTextBox({
            value: draft.maxTokens, min: 1, max: 32000, step: 1, format: 'n0', strictMode: false, enableRtl: this.enableRtl, locale: this.loc(),
            change: (a: { value: number }): void => { draft.maxTokens = a.value === undefined ? null : a.value; touch(); }
        })).appendTo(tokens.input);
        const latest: PromptVersionModel = this.versionOf(prompt, latestVersionOf(this.like(prompt)));
        const declared: string[] = ((latest ? latest.variables : [])
            || []).map((v: PromptVariableModel): string => v.name).filter((n: string): boolean => !!n);
        if (declared.length) {
            const caption: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-section-title' });
            caption.textContent = this.t('variableDefaults');
            form.appendChild(caption);
        }
        for (const name of declared) {
            const field: ConfigRow = row(name, prefix + '_def_' + name.replace(/[^A-Za-z0-9_-]/g, '_'), 'default');
            field.wrap.setAttribute('data-var', name);
            this.track(new TextBox({
                value: Object.prototype.hasOwnProperty.call(draft.defaults, name) ? draft.defaults[name as string] : '', enableRtl: this.enableRtl, locale: this.loc(),
                input: (a: { value: string }): void => { Object.defineProperty(draft.defaults, name, { value: a.value,
                    enumerable: true, writable: true, configurable: true }); touch(); }
            })).appendTo(field.input);
        }
        if (config && config.settings) {
            const settings: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-env-settings' });
            const caption: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-section-title' });
            caption.textContent = this.t('settings');
            settings.appendChild(caption);
            settings.appendChild(renderJson(redactValue(config.settings, this.redactionSettings), { t: (key: string): string => this.t(key) === key ? '' : this.t(key) }));
            form.appendChild(settings);
        }
        const buttons: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-edit-actions' });
        const save: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-save', attrs: { type: 'button' } });
        this.track(new Button({ content: this.t('save'), isPrimary: true, enableRtl: this.enableRtl, locale: this.loc() })).appendTo(save);
        const cancel: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-cancel', attrs: { type: 'button' } });
        this.track(new Button({ content: this.t('cancel'), cssClass: 'e-outline', enableRtl: this.enableRtl, locale: this.loc() })).appendTo(cancel);
        EventHandler.add(save, 'click', (): void => this.saveConfig(prompt, environment, draft, { model: model, temperature: temperature, tokens: tokens }));
        EventHandler.add(cancel, 'click', (): void => this.endConfigEdit(environment));
        buttons.appendChild(save);
        buttons.appendChild(cancel);
        form.appendChild(buttons);
        return form;
    }

    private saveConfig(prompt: PromptTemplateModel, environment: string, draft: ConfigDraft,
                       rows: { model: ConfigRow; temperature: ConfigRow; tokens: ConfigRow }): void {
        const show: (row: ConfigRow, message: string) => boolean = (row: ConfigRow, message: string): boolean => {
            row.error.textContent = message;
            row.error.style.display = message ? '' : 'none';
            if (message) {
                row.input.setAttribute('aria-invalid', 'true');
                row.input.setAttribute('aria-describedby', row.error.id);
            } else {
                row.input.removeAttribute('aria-invalid');
                row.input.removeAttribute('aria-describedby');
            }
            return !message;
        };
        const modelOk: boolean = show(rows.model, (draft.modelId || '').trim() ? '' : this.t('modelRequired'));
        const tempOk: boolean = show(rows.temperature, draft.temperature !== null && (draft.temperature < 0 || draft.temperature > 2) ? this.t('temperatureRange') : '');
        const tokensOk: boolean = show(rows.tokens, draft.maxTokens !== null && (draft.maxTokens < 1 || draft.maxTokens > 32000) ? this.t('maxTokensRange') : '');
        if (!(modelOk && tempOk && tokensOk)) {
            return;
        }
        const defaults: { [name: string]: string } = {};
        for (const key of Object.keys(draft.defaults)) {
            if (draft.defaults[key as string] !== '') {
                Object.defineProperty(defaults, key, { value: draft.defaults[key as string], enumerable: true, writable: true,
                    configurable: true });
            }
        }
        this.raiseAction('UpdateConfig', {
            promptId: prompt.id, environment: environment, version: pinnedVersion(this.like(prompt), environment),
            config: { modelId: draft.modelId.trim(), temperature: draft.temperature, maxTokens: draft.maxTokens,
                variableDefaults: defaults }
        });
    }

    private pruneConfigDrafts(prompt: PromptTemplateModel): void {
        for (const environment of Object.keys(this.configDrafts)) {
            const draft: ConfigDraft = this.configDrafts[environment as string];
            if (!prompt || draft.promptId !== prompt.id) {
                delete this.configDrafts[environment as string];
                continue;
            }
            const config: PromptEnvironmentConfigModel = this.configOfEnvironment(prompt, environment);
            const current: string = JSON.stringify([config ? config.modelId : '', config ? config.temperature : null, config ? config.maxTokens : null, config && config.variableDefaults ? config.variableDefaults : {}]);
            if (current !== draft.base) {
                delete this.configDrafts[environment as string];
            }
        }
    }

    // ------------------------------------------------------------------------------------------------ ownership

    private openTransfer(prompt: PromptTemplateModel, opener?: HTMLElement): void {
        const owner: PromptUser = prompt.owner;
        const candidates: PromptUser[] = (this.users || []).filter((user: PromptUser): boolean => !!user && (!owner
            || user.id !== owner.id));
        const state: { owner: string; keep: boolean } = { owner: '', keep: true };
        this.openConfirm({
            action: 'transfer', className: 'e-promptlibrary-owner-dialog', alert: false, title: this.t('transferOwnership'), body: '', confirmLabel: this.t('transfer'),
            danger: false, opener: opener,
            fields: (host: HTMLElement): void => {
                const body: Element = host.querySelector('.e-promptlibrary-confirm-text');
                if (body) {
                    body.parentNode.removeChild(body);
                }
                const pick: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-owner-field' });
                const label: HTMLElement = this.createElement('label', { className: 'e-promptlibrary-field-label', attrs: { for: this.idPrefix + '_new_owner' } });
                label.textContent = this.t('chooseOwner');
                const input: HTMLInputElement = this.createElement('input', { id: this.idPrefix + '_new_owner', className: 'e-promptlibrary-new-owner' }) as HTMLInputElement;
                pick.appendChild(label);
                pick.appendChild(input);
                host.appendChild(pick);
                const list: DropDownList = new DropDownList({
                    dataSource: candidates.map((user: PromptUser): { label: string; value: string } => ({ label: user.name, value: user.id })), fields: { text: 'label', value: 'value' },
                    allowFiltering: true, placeholder: '', value: null, enableRtl: this.enableRtl, locale: this.loc(), cssClass: 'e-promptlibrary-ddl', popupHeight: '200px',
                    change: (a: { value: string }): void => {
                        state.owner = a.value === null ? '' : String(a.value);
                        if (this.dialogApi) {
                            this.dialogApi.setConfirmEnabled(!!state.owner);
                        }
                    }
                });
                list.appendTo(input);
                const keepInput: HTMLInputElement = this.createElement('input', { className: 'e-promptlibrary-keep-owner', attrs: { type: 'checkbox' } }) as HTMLInputElement;
                const keepRow: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-owner-keep' });
                keepRow.appendChild(keepInput);
                host.appendChild(keepRow);
                const keep: CheckBox = new CheckBox({
                    label: escapeHtml(this.t('keepAsCoOwner', owner ? owner.name || '' : '')), checked: true, enableRtl: this.enableRtl, locale: this.loc(),
                    change: (a: { checked: boolean }): void => { state.keep = a.checked; }
                });
                keep.appendTo(keepInput);
                this.dialogChildren = [list, keep];
            },
            canConfirm: (): boolean => !!state.owner,
            onConfirm: (): void => {
                const co: string[] = (prompt.coOwners
                    || []).map((user: PromptUser): string => user.id).filter((id: string): boolean => id !== state.owner);
                if (state.keep && owner) {
                    co.push(owner.id);
                }
                this.raiseAction('TransferOwnership', { promptId: prompt.id, ownerId: state.owner, coOwnerIds: co });
            }
        });
        if (this.dialogApi) {
            this.dialogApi.setConfirmEnabled(false);
        }
    }

    private openCoOwners(prompt: PromptTemplateModel, opener?: HTMLElement): void {
        const owner: PromptUser = prompt.owner;
        const candidates: PromptUser[] = (this.users || []).filter((user: PromptUser): boolean => !!user && (!owner
            || user.id !== owner.id));
        const state: { ids: string[] } = { ids: (prompt.coOwners || []).map((user: PromptUser): string => user.id) };
        this.openConfirm({
            action: 'coowners', className: 'e-promptlibrary-coowner-dialog', alert: false, title: this.t('editCoOwners'), body: '', confirmLabel: this.t('save'), danger: false, opener: opener,
            fields: (host: HTMLElement): void => {
                const body: Element = host.querySelector('.e-promptlibrary-confirm-text');
                if (body) {
                    body.parentNode.removeChild(body);
                }
                const input: HTMLInputElement = this.createElement('input', { className: 'e-promptlibrary-coowner-select', attrs: { 'aria-label': this.t('editCoOwners') } }) as HTMLInputElement;
                host.appendChild(input);
                const select: MultiSelect = new MultiSelect({
                    dataSource: candidates.map((user: PromptUser): { id: string; name: string } => ({ id: user.id, name: user.name })), fields: { text: 'name', value: 'id' },
                    value: state.ids.slice(), enableRtl: this.enableRtl, locale: this.loc(), cssClass: 'e-promptlibrary-ddl', popupHeight: '200px', mode: 'Box',
                    change: (a: { value: string[] }): void => { state.ids = (a.value || []).map((id: string): string => String(id)); }
                });
                select.appendTo(input);
                this.dialogChildren = [select];
            },
            onConfirm: (): void => { this.raiseAction('UpdateCoOwners', { promptId: prompt.id, coOwnerIds: state.ids.slice() }); }
        });
    }

    // ------------------------------------------------------------------------------------------------ dialogs

    private openConfirm(options: ConfirmOptions): Dialog {
        this.closeDialog();
        const opener: HTMLElement = options.opener || (document.activeElement as HTMLElement);
        const content: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-confirm-body' });
        const body: HTMLElement = this.createElement('p', { className: 'e-promptlibrary-confirm-text' });
        body.textContent = options.body;
        content.appendChild(body);
        if (options.fields) {
            options.fields(content);
        }
        const host: HTMLElement = this.createElement('div');
        this.element.appendChild(host);
        this.dialogHost = host;
        const dialog: Dialog = new Dialog({
            header: escapeHtml(options.title), content: content, isModal: true, target: this.element, width: this.sizeName === 'sm' ? '100%' : '420px', closeOnEscape: true,
            showCloseIcon: false, enableRtl: this.enableRtl, locale: this.loc(),
            position: this.sizeName === 'sm' ? { X: 'center', Y: 'bottom' } : { X: 'center', Y: 'center' },
            animationSettings: this.motionMs() > 0 ? { effect: 'FadeZoom', duration: Math.round(this.motionMs() * (this.sizeName === 'sm' ? 1.5 : 1)) } : { effect: 'None' },
            cssClass: ((options.className || 'e-promptlibrary-confirm') + ' ' + (this.cssClass || '')).trim(), visible: false,
            buttons: [
                { buttonModel: { content: this.t('cancel') }, click: (): void => dialog.hide() },
                {
                    buttonModel: { content: options.confirmLabel, isPrimary: !options.danger, cssClass: options.danger ? 'e-danger' : '' },
                    click: (): void => {
                        if (options.canConfirm && !options.canConfirm()) {
                            return;
                        }
                        dialog.hide();
                        options.onConfirm();
                    }
                }
            ],
            overlayClick: (): void => dialog.hide(),
            close: (): void => {
                this.dialog = null;
                this.dialogApi = null;
                this.dialogHost = null;
                for (const child of this.dialogChildren || []) {
                    child.destroy();
                }
                this.dialogChildren = [];
                dialog.destroy();
                if (host.parentNode) {
                    host.parentNode.removeChild(host);
                }
                if (opener && opener.isConnected !== false && !this.destroying) {
                    opener.focus();
                }
            }
        });
        dialog.appendTo(host);
        dialog.element.setAttribute('role', options.alert === false ? 'dialog' : 'alertdialog');
        dialog.element.setAttribute('data-action', options.action);
        if (this.sizeName === 'sm') {
            dialog.element.setAttribute('data-mode', 'sheet');
            dialog.element.classList.add('e-primitive-sheet-in');
        }
        this.dialog = dialog;
        this.dialogApi = {
            setConfirmEnabled: (enabled: boolean): void => {
                const confirm: HTMLButtonElement = dialog.element.querySelector('.e-footer-content button:last-child') as HTMLButtonElement;
                if (confirm) {
                    confirm.disabled = !enabled;
                }
            }
        };
        dialog.show();
        return dialog;
    }

    private closeDialog(): void {
        if (this.dialog) {
            const dialog: Dialog = this.dialog;
            const host: HTMLElement = this.dialogHost;
            this.dialog = null;
            this.dialogApi = null;
            this.dialogHost = null;
            for (const child of this.dialogChildren || []) {
                child.destroy();
            }
            this.dialogChildren = [];
            dialog.destroy();
            if (host && host.parentNode) {
                host.parentNode.removeChild(host);
            }
            const containers: HTMLElement[] = [].slice.call(this.element.querySelectorAll('.e-dlg-container'));
            for (const container of containers) {
                container.parentNode.removeChild(container);
            }
        }
    }
    private publish(prompt: PromptTemplateModel, environment: string, version: string, opener?: HTMLElement): void {
        const from: string = pinnedVersion(this.like(prompt), environment);
        const fire: () => void = (): void => {
            this.raiseAction('Publish', { promptId: prompt.id, environment: environment, version: version, fromVersion: from });
        };
        if (!this.isProtected(environment)) {
            fire();
            return;
        }
        this.openConfirm({
            action: 'publish', title: this.t('confirmPublishTitle', version, environment),
            body: from ? this.t('confirmPublishBody', environment, from) : this.t('nothingPublished', environment),
            confirmLabel: this.t('actionPublish'), danger: false, opener: opener, onConfirm: fire
        });
    }

    // ------------------------------------------------------------------------------------------------ reviews tab

    private renderReviewsPanel(panel: HTMLElement, prompt: PromptTemplateModel, version: PromptVersionModel): void {
        const status: PromptStatus = normalizePromptStatus(prompt.status);
        panel.appendChild(this.renderStepper(status));
        const latestName: string = latestVersionOf(this.like(prompt));
        const reviewed: PromptVersionModel = this.versionOf(prompt, latestName) || version;
        const decided: boolean = status === 'ChangesRequested' || status === 'Rejected';
        if (status === 'InReview' || decided) {
            const review: HTMLElement = this.createElement('div', {
                className: 'e-promptlibrary-review',
                attrs: { 'data-approval': status === 'InReview' ? 'pending' : this.statusAttribute(status) }
            });
            const context: PrimitiveTemplateContext = this.promptContext(prompt, {});
            this.renderRegion(review, this.reviewTemplate, context, 'reviewTemplate', (): void => {
                if (status === 'InReview') {
                    this.fillPendingReview(review, prompt, reviewed);
                } else {
                    this.fillDecidedReview(review, prompt, reviewed, status);
                }
            });
            panel.appendChild(review);
        }
        panel.appendChild(this.renderReviewLog(prompt));
    }

    private renderStepper(status: PromptStatus): HTMLElement {
        const host: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-stepper', attrs: { 'data-state': this.statusAttribute(status) } });
        const inner: HTMLElement = this.createElement('div');
        host.appendChild(inner);
        const invalid: boolean = status === 'ChangesRequested' || status === 'Rejected';
        const labels: string[] = [this.t('stepDraft'), this.t('stepInReview'), this.t('stepApproved'), this.t('stepPublished')];
        const current: { [status: string]: number } = { Draft: 0, InReview: 1, ChangesRequested: 1, Rejected: 1, Approved: 2,
            Published: 3, Deprecated: 3 };
        const index: number = current[status as string];
        if (status === 'ChangesRequested') {
            labels[1] = this.statusLabel('ChangesRequested');
        } else if (status === 'Rejected') {
            labels[1] = this.statusLabel('Rejected');
        } else if (status === 'Deprecated') {
            labels[3] = this.statusLabel('Deprecated');
        }
        const stepper: Stepper = this.track(new Stepper({
            steps: labels.map((label: string, i: number): { label: string; text: string; isValid?: boolean } => (i === 1
                && invalid ? { label: label, text: String(i + 1), isValid: false } : { label: label, text: String(i + 1) })),
            activeStep: index, readOnly: true, linear: true, enableRtl: this.enableRtl, locale: this.loc(), labelPosition: 'Bottom'
        }));
        stepper.appendTo(inner);
        // The Stepper measures its connector while it is built. The host is not attached yet, so the connector is
        // measured as 0 wide; measure again once the panel is in the document.
        this.reviewStepper = stepper;
        this.refreshStepper();
        const items: HTMLElement[] = [].slice.call(host.querySelectorAll('.e-step-container'));
        items.forEach((item: HTMLElement, i: number): void => {
            item.removeAttribute('tabindex');
            item.removeAttribute('aria-current');
            if (i === index) {
                item.setAttribute('aria-current', 'step');
            }
            if (i === 1 && invalid) {
                item.classList.add('e-step-invalid');
            }
        });
        if (status === 'Published' || status === 'Deprecated') {
            items[3].classList.remove('e-step-inprogress');
            items[3].classList.add('e-step-completed');
            if (status === 'Deprecated') {
                items[3].setAttribute('data-muted', 'true');
            }
        }
        const list: Element = host.querySelector('.e-stepper-steps');
        if (list) {
            list.setAttribute('aria-label', this.t('reviews'));
        }
        return host;
    }

    private fillPendingReview(review: HTMLElement, prompt: PromptTemplateModel, reviewed: PromptVersionModel): void {
        const meta: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-review-meta' });
        const submitter: string = prompt.submittedBy ? prompt.submittedBy.name || '' : '';
        meta.textContent = this.t('submittedBy', submitter, this.relativeTime(prompt.submittedAt)).replace(/ \u00b7 $/, '');
        review.appendChild(meta);
        if (reviewed && reviewed.note) {
            const note: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-review-note' });
            note.textContent = reviewed.note;
            review.appendChild(note);
        }
        review.appendChild(this.renderReviewDiff(prompt, reviewed));
        const status: PromptStatus = 'InReview';
        const allowed: PromptAction[] = allowedActions(status, this.permissions, this.actionContext(prompt));
        const decisions: PromptAction[] = ['Approve', 'RequestChanges', 'Reject'].filter((a: string): boolean => allowed.indexOf(a as PromptAction) !== -1) as PromptAction[];
        const who: PromptRoles = this.rolesFor(prompt);
        const context: PromptActionContext = this.actionContext(prompt);
        const blocked: boolean = !this.readOnly && who.reviewer && !(this.permissions && this.permissions.review === false)
            && !decisions.length
            && context.preventSelfApproval !== false && (who.submitter || !!context.isVersionAuthor);
        if (blocked) {
            const waiting: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-waiting' });
            waiting.textContent = this.t('waitingForReviewer');
            review.appendChild(waiting);
        }
        if (decisions.length) {
            const field: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-review-field' });
            const label: HTMLElement = this.createElement('label', { className: 'e-promptlibrary-field-label', attrs: { for: this.idPrefix + '_comment' } });
            label.textContent = this.t('comment');
            field.appendChild(label);
            const area: HTMLElement = this.createElement('textarea', { id: this.idPrefix + '_comment', className: 'e-promptlibrary-comment' });
            field.appendChild(area);
            const textArea: TextArea = this.track(new TextArea({
                value: this.reviewComment || '', rows: 3, enableRtl: this.enableRtl, locale: this.loc(),
                input: (a: { value: string }): void => { this.reviewComment = a.value; this.clearCommentError(); }
            }));
            textArea.appendTo(area);
            const error: HTMLElement = this.createElement('div', { id: this.idPrefix + '_comment_e', className: 'e-promptlibrary-field-error' });
            error.style.display = 'none';
            field.appendChild(error);
            review.appendChild(field);
            const row: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-review-actions' });
            for (const decision of decisions) {
                const el: HTMLElement = this.createElement('button', {
                    className: 'e-promptlibrary-action', attrs: { type: 'button', 'data-action': decision }
                });
                row.appendChild(el);
                this.track(new Button({
                    content: this.actionText(decision, prompt), isPrimary: decision === 'Approve', cssClass: decision === 'Approve' ? '' : 'e-outline', enableRtl: this.enableRtl, locale: this.loc()
                })).appendTo(el);
                EventHandler.add(el, 'click', (): void => this.submitReview(decision, prompt));
            }
            review.appendChild(row);
        }
    }

    private renderReviewDiff(prompt: PromptTemplateModel, reviewed: PromptVersionModel): HTMLElement {
        const wrap: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-review-changes' });
        const baseline: string = (this.protectedEnvironments || [])[0] || '';
        const baseVersion: PromptVersionModel = this.versionOf(prompt, baseline ? pinnedVersion(this.like(prompt), baseline) : '');
        const toggle: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-diff-toggle', attrs: { type: 'button', 'aria-expanded': 'false' } });
        const toggleButton: Button = this.track(new Button({ content: this.t('showChanges'), cssClass: 'e-flat e-small', enableRtl: this.enableRtl, locale: this.loc() }));
        toggleButton.appendTo(toggle);
        const diff: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-diff' });
        diff.hidden = true;
        diff.appendChild(renderDiff([{
            path: (baseVersion ? 'v' + baseVersion.version : '') + ' \u2192 v' + (reviewed ? reviewed.version : ''),
            before: baseVersion ? baseVersion.text || '' : '', after: reviewed ? reviewed.text || '' : ''
        }], { t: (key: string): string => this.t(key) === key ? '' : this.t(key) }));
        EventHandler.add(toggle, 'click', (): void => {
            diff.hidden = !diff.hidden;
            toggle.setAttribute('aria-expanded', String(!diff.hidden));
            toggleButton.content = this.t(diff.hidden ? 'showChanges' : 'hideChanges');
        });
        wrap.appendChild(toggle);
        wrap.appendChild(diff);
        return wrap;
    }

    private clearCommentError(): void {
        const error: HTMLElement = this.detailEl ? this.detailEl.querySelector('.e-promptlibrary-review-field .e-promptlibrary-field-error') : null;
        const area: HTMLElement = this.detailEl ? this.detailEl.querySelector('.e-promptlibrary-comment') : null;
        if (error) {
            error.textContent = '';
            error.style.display = 'none';
        }
        if (area) {
            area.removeAttribute('aria-invalid');
        }
    }

    private fillDecidedReview(review: HTMLElement, prompt: PromptTemplateModel, reviewed: PromptVersionModel, status: PromptStatus): void {
        const decision: string = status === 'Rejected' ? 'Reject' : 'RequestChanges';
        let latest: PromptReviewModel = null;
        for (const entry of prompt.reviews) {
            if (entry && entry.decision === decision && (!reviewed || entry.version === reviewed.version)) {
                latest = entry;
            }
        }
        if (!latest) {
            return;
        }
        review.appendChild(this.renderReviewEntry(latest, 'e-promptlibrary-review-result'));
    }

    private renderReviewEntry(entry: PromptReviewModel, className: string): HTMLElement {
        const row: HTMLElement = this.createElement('div', { className: className, attrs: { 'data-decision': this.statusAttribute(entry.decision as PromptStatus) } });
        const who: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-review-who' });
        who.textContent = entry.reviewer ? entry.reviewer.name || '' : '';
        const chip: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-decision' });
        const decisionKeys: { [name: string]: string } = { Approve: 'statusApproved', RequestChanges: 'statusChangesRequested', Reject: 'statusRejected' };
        chip.textContent = this.t(decisionKeys[entry.decision] || 'statusApproved');
        const version: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-review-version' });
        version.textContent = entry.version ? 'v' + entry.version : '';
        const time: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-review-time' });
        time.textContent = this.relativeTime(entry.at);
        if (entry.reviewer) {
            row.appendChild(this.renderAvatar(entry.reviewer, 'e-promptlibrary-review-avatar'));
        }
        row.appendChild(who);
        row.appendChild(chip);
        row.appendChild(version);
        row.appendChild(time);
        if (entry.comment) {
            const comment: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-review-comment' });
            comment.textContent = entry.comment;
            row.appendChild(comment);
        }
        return row;
    }

    private renderReviewLog(prompt: PromptTemplateModel): HTMLElement {
        const log: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-review-log', attrs: { role: 'list', 'aria-label': this.t('reviews') } });
        for (const entry of prompt.reviews.slice().reverse()) {
            const row: HTMLElement = this.renderReviewEntry(entry, 'e-promptlibrary-review-entry');
            row.setAttribute('role', 'listitem');
            log.appendChild(row);
        }
        return log;
    }

    private submitReview(decision: PromptAction, prompt: PromptTemplateModel): void {
        const comment: string = (this.reviewComment || '').trim();
        if (decision !== 'Approve' && this.requireReviewComment && !comment) {
            if (this.activeTab !== 'Reviews' && this.visibleTabs().indexOf('Reviews') !== -1) {
                this.setProperties({ activeTab: 'Reviews' }, true);
                this.selectTab();
            }
            const error: HTMLElement = this.detailEl.querySelector('.e-promptlibrary-review-field .e-promptlibrary-field-error');
            const area: HTMLElement = this.detailEl.querySelector('.e-promptlibrary-comment');
            if (error && area) {
                error.textContent = this.t(decision === 'Reject' ? 'commentRequiredReject' : 'commentRequiredRequestChanges');
                error.style.display = '';
                area.setAttribute('aria-invalid', 'true');
                area.setAttribute('aria-describedby', error.id);
                this.shake([this.detailEl.querySelector('.e-promptlibrary-review-field')]);
                area.focus();
            }
            return;
        }
        this.raiseAction(decision, { promptId: prompt.id, version: latestVersionOf(this.like(prompt)), reason: comment });
    }

    // ------------------------------------------------------------------------------------------------ versions tab

    private entryTime(value: Date | number): number {
        const time: number = value instanceof Date ? value.getTime() : value as number;
        return typeof time === 'number' && isFinite(time) ? time : 0;
    }

    private renderVersionsPanel(panel: HTMLElement, prompt: PromptTemplateModel): void {
        const bar: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-versions-bar' });
        const toggle: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-compare-toggle', attrs: { type: 'button', 'aria-expanded': 'false' } });
        bar.appendChild(toggle);
        const toggleButton: Button = this.track(new Button({ content: this.t('compare'), cssClass: 'e-outline', enableRtl: this.enableRtl, locale: this.loc() }));
        toggleButton.appendTo(toggle);
        toggle.insertBefore(libraryIcon(this.historyIconCss, 'history'), toggle.firstChild);
        panel.appendChild(bar);
        const compare: HTMLElement = this.renderCompare(prompt);
        compare.hidden = true;
        panel.appendChild(compare);
        EventHandler.add(toggle, 'click', (): void => {
            compare.hidden = !compare.hidden;
            compare.setAttribute('data-expanded', String(!compare.hidden));
            toggle.setAttribute('aria-expanded', String(!compare.hidden));
        });
        panel.appendChild(this.renderHistory(prompt));
    }

    private renderCompare(prompt: PromptTemplateModel): HTMLElement {
        const region: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-compare e-primitive-collapse', attrs: { 'data-expanded': 'false' } });
        const versions: PromptVersionModel[] = prompt.versions.slice().reverse();
        const names: string[] = versions.map((v: PromptVersionModel): string => v.version);
        const shown: string = this.shownVersionName(prompt);
        const shownIndex: number = prompt.versions.map((v: PromptVersionModel): string => v.version).indexOf(shown);
        const before: PromptVersionModel = shownIndex > 0 ? prompt.versions[shownIndex - 1] : null;
        const first: string = before ? before.version : (names.length > 1 ? names[names.length - 1] : shown);
        const state: { from: string; to: string } = { from: first, to: shown };
        const bag: { [name: string]: string } = state as { [name: string]: string };
        const controls: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-compare-controls' });
        const makeList: (label: string, key: 'from' | 'to') => DropDownList = (label: string, key: 'from' | 'to'): DropDownList => {
            const wrap: HTMLElement = this.createElement('label', { className: 'e-promptlibrary-compare-field' });
            const caption: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-field-label' });
            caption.textContent = label;
            const input: HTMLInputElement = this.createElement('input', { className: 'e-promptlibrary-compare-' + key }) as HTMLInputElement;
            wrap.appendChild(caption);
            wrap.appendChild(input);
            controls.appendChild(wrap);
            const list: DropDownList = this.track(new DropDownList({
                dataSource: versions.map((v: PromptVersionModel): { label: string; value: string } => ({ label: 'v' + v.version, value: v.version })),
                fields: { text: 'label', value: 'value' }, value: bag[key as string], enableRtl: this.enableRtl, locale: this.loc(), cssClass: 'e-promptlibrary-ddl',
                change: (a: { value: string }): void => { bag[key as string] = String(a.value); this.fillCompareDiff(diff, prompt, state); }
            }));
            list.appendTo(input);
            input.setAttribute('aria-label', label);
            return list;
        };
        const from: DropDownList = makeList(this.t('from'), 'from');
        const to: DropDownList = makeList(this.t('to'), 'to');
        const swap: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-swap', attrs: { type: 'button', 'aria-label': this.t('swap') } });
        controls.appendChild(swap);
        this.track(new Button({ content: this.t('swap'), cssClass: 'e-outline e-small', enableRtl: this.enableRtl, locale: this.loc() })).appendTo(swap);
        const diff: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-diff' });
        EventHandler.add(swap, 'click', (): void => {
            const previousFrom: string = state.from;
            state.from = state.to;
            state.to = previousFrom;
            from.value = state.from;
            to.value = state.to;
            from.dataBind();
            to.dataBind();
            this.fillCompareDiff(diff, prompt, state);
        });
        region.appendChild(controls);
        region.appendChild(diff);
        this.fillCompareDiff(diff, prompt, state);
        return region;
    }

    private fillCompareDiff(host: HTMLElement, prompt: PromptTemplateModel, state: { from: string; to: string }): void {
        while (host.firstChild) {
            host.removeChild(host.firstChild);
        }
        const from: PromptVersionModel = this.versionOf(prompt, state.from);
        const to: PromptVersionModel = this.versionOf(prompt, state.to);
        const result: DiffResult = diffLines(from ? from.text || '' : '', to ? to.text || '' : '');
        const summary: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-compare-summary' });
        summary.textContent = 'v' + state.from + ' \u2192 v' + state.to + '  +' + result.added + ' \u2212' + result.removed;
        host.appendChild(summary);
        host.appendChild(renderDiff([{ path: 'v' + state.from + ' \u2192 v' + state.to, before: from ? from.text || '' : '', after: to ? to.text || '' : '' }],
                                    { t: (key: string): string => this.t(key) === key ? '' : this.t(key) }));
    }

    private renderHistory(prompt: PromptTemplateModel): HTMLElement {
        const entries: HistoryEntry[] = [];
        prompt.versions.forEach((v: PromptVersionModel, i: number): void => { entries.push({ kind: 'version', time: this.entryTime(v.createdAt), order: i, version: v }); });
        prompt.deployments.forEach((d: PromptDeploymentModel, i: number): void => { entries.push({ kind: 'deployment', time: this.entryTime(d.at), order: i, deployment: d }); });
        entries.sort((a: { kind: string; time: number; order: number }, b: { kind: string; time: number; order: number }): number => {
            if (a.time !== b.time) {
                return b.time - a.time;
            }
            if (a.kind !== b.kind) {
                return a.kind === 'deployment' ? -1 : 1;
            }
            return b.order - a.order;
        });
        const host: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-history' });
        const timeline: Timeline = this.track(new Timeline({ items: entries.map((): { content: string } => ({ content: '' })), enableRtl: this.enableRtl, locale: this.loc() } as Object));
        timeline.appendTo(host);
        const slots: HTMLElement[] = [].slice.call(host.querySelectorAll('.e-timeline-item .e-content'));
        entries.forEach((entry: { kind: string; version?: PromptVersionModel; deployment?: PromptDeploymentModel }, i: number): void => {
            slots[i as number].appendChild(entry.kind === 'version' ? this.renderVersionEntry(prompt, entry.version) : this.renderDeploymentEntry(entry.deployment));
        });
        return host;
    }

    private renderVersionEntry(prompt: PromptTemplateModel, version: PromptVersionModel): HTMLElement {
        const status: PromptStatus = normalizePromptStatus(version.status);
        const entry: HTMLElement = this.createElement('div', {
            className: 'e-promptlibrary-version',
            attrs: { 'data-version': version.version, 'data-status': this.statusAttribute(status) }
        });
        if (version.version === this.shownVersionName(prompt)) {
            entry.setAttribute('data-current', 'true');
        }
        const context: PrimitiveTemplateContext = {
            data: this.publicVersion(version), state: { status: status, selected: entry.hasAttribute('data-current'), readOnly: this.readOnly, activeEnvironment: this.effectiveEnvironment(), mode: 'view', allowedActions: [], approvalState: toApprovalState(status) },
            actions: { select: (): void => this.chooseVersion(prompt, version.version), use: (): void => undefined,
                copy: (): void => undefined, edit: (): void => undefined,
                action: (name: string): void => { this.performAction(name as PromptAction, prompt); } }
        };
        this.renderRegion(entry, this.versionTemplate, context, 'versionTemplate', (): void => {
            const head: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-version-head' });
            const link: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-version-link', attrs: { type: 'button' } });
            link.textContent = 'v' + version.version;
            EventHandler.add(link, 'click', (): void => this.chooseVersion(prompt, version.version));
            head.appendChild(link);
            head.appendChild(this.renderBadge(status));
            if (version.author) {
                const author: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-version-author' });
                author.textContent = version.author.name || '';
                head.appendChild(author);
            }
            const time: number = this.entryTime(version.createdAt);
            if (time) {
                const date: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-version-date' });
                date.textContent = new Date(time).toLocaleString(this.locale || undefined) + ' \u00b7 ' + this.relativeTime(version.createdAt);
                head.appendChild(date);
            }
            entry.appendChild(head);
            if (version.note) {
                const note: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-version-note' });
                note.textContent = version.note;
                entry.appendChild(note);
            }
            const pins: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-version-envs' });
            for (const environment of this.environments || []) {
                if (pinnedVersion(this.like(prompt), environment) === version.version) {
                    const badge: HTMLElement = this.createElement('span', { className: 'e-promptlibrary-env-badge', attrs: { 'data-env': environment } });
                    badge.textContent = environment;
                    pins.appendChild(badge);
                }
            }
            entry.appendChild(pins);
            const environment: string = this.effectiveEnvironment();
            if (canRollback(this.like(prompt), version.version, environment, this.permissions, this.rolesFor(prompt), this.readOnly)) {
                const roll: HTMLElement = this.createElement('button', { className: 'e-promptlibrary-action', attrs: { type: 'button', 'data-action': 'rollback' } });
                entry.appendChild(roll);
                this.track(new Button({ content: this.t('rollback'), cssClass: 'e-outline e-small', enableRtl: this.enableRtl, locale: this.loc() })).appendTo(roll);
                EventHandler.add(roll, 'click', (): void => this.openRollback(prompt, environment, version.version, roll));
            }
        });
        return entry;
    }

    private renderDeploymentEntry(deployment: PromptDeploymentModel): HTMLElement {
        const rollback: boolean = deployment.action === 'Rollback';
        const entry: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-deployment', attrs: { 'data-action': rollback ? 'rollback' : 'publish' } });
        const text: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-deployment-text' });
        text.textContent = rollback ? this.t('rolledBack', deployment.environment, deployment.fromVersion, deployment.version)
            : this.t('publishedTo', deployment.version, deployment.environment);
        entry.appendChild(text);
        const meta: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-deployment-meta' });
        meta.textContent = (deployment.by ? deployment.by.name || '' : '') + (deployment.at ? ' \u00b7 ' + this.relativeTime(deployment.at) : '');
        entry.appendChild(meta);
        if (deployment.reason) {
            const reason: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-deployment-reason' });
            reason.textContent = deployment.reason;
            entry.appendChild(reason);
        }
        return entry;
    }

    private openRollback(prompt: PromptTemplateModel, environment: string, clicked: string, opener?: HTMLElement): void {
        const versions: PromptVersionModel[] = prompt.versions;
        const pinned: string = pinnedVersion(this.like(prompt), environment);
        const pinnedIndex: number = versions.map((v: PromptVersionModel): string => v.version).indexOf(pinned);
        const older: string[] = versions.slice(0, Math.max(0, pinnedIndex)).map((v: PromptVersionModel): string => v.version).reverse();
        if (!older.length) {
            return;
        }
        let last: PromptDeploymentModel = null;
        for (const deployment of prompt.deployments) {
            if (deployment && deployment.environment === environment) {
                last = deployment;
            }
        }
        let chosen: string = last && last.fromVersion && older.indexOf(last.fromVersion) !== -1 ? last.fromVersion : '';
        chosen = chosen || (clicked && older.indexOf(clicked) !== -1 ? clicked : older[0]);
        const state: { version: string; reason: string } = { version: chosen, reason: '' };
        let consequence: HTMLElement;
        let reasonError: HTMLElement;
        const refresh: () => void = (): void => {
            consequence.textContent = this.t('confirmRollbackBody', environment, pinned, state.version);
            if (this.dialogApi) {
                this.dialogApi.setConfirmEnabled(!this.requireRollbackReason || !!state.reason.trim());
            }
        };
        this.openConfirm({
            action: 'rollback', title: this.t('confirmRollbackTitle', environment), body: '', confirmLabel: this.t('rollback'), danger: false, opener: opener,
            fields: (host: HTMLElement): void => {
                consequence = host.querySelector('.e-promptlibrary-confirm-text');
                const pick: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-rollback-field' });
                const label: HTMLElement = this.createElement('label', { className: 'e-promptlibrary-field-label', attrs: { for: this.idPrefix + '_rollback_to' } });
                label.textContent = this.t('rollbackTo');
                const input: HTMLInputElement = this.createElement('input', { id: this.idPrefix + '_rollback_to', className: 'e-promptlibrary-rollback-to' }) as HTMLInputElement;
                pick.appendChild(label);
                pick.appendChild(input);
                host.appendChild(pick);
                const list: DropDownList = new DropDownList({
                    dataSource: older.map((v: string): { label: string; value: string } => ({ label: 'v' + v, value: v })), fields: { text: 'label', value: 'value' },
                    value: state.version, enableRtl: this.enableRtl, locale: this.loc(), cssClass: 'e-promptlibrary-ddl', popupHeight: '200px',
                    change: (a: { value: string }): void => { state.version = String(a.value); refresh(); }
                });
                list.appendTo(input);
                const reasonWrap: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-rollback-field' });
                const reasonLabel: HTMLElement = this.createElement('label', { className: 'e-promptlibrary-field-label', attrs: { for: this.idPrefix + '_rollback_reason' } });
                reasonLabel.textContent = this.t('reason') + (this.requireRollbackReason ? ' *' : '');
                const area: HTMLElement = this.createElement('textarea', { id: this.idPrefix + '_rollback_reason', className: 'e-promptlibrary-rollback-reason' });
                reasonWrap.appendChild(reasonLabel);
                reasonWrap.appendChild(area);
                host.appendChild(reasonWrap);
                const textArea: TextArea = new TextArea({
                    value: '', rows: 3, enableRtl: this.enableRtl, locale: this.loc(),
                    input: (a: { value: string }): void => {
                        state.reason = a.value;
                        const blank: boolean = this.requireRollbackReason && !a.value.trim();
                        reasonError.style.display = blank ? '' : 'none';
                        reasonError.textContent = blank ? this.t('reasonRequired') : '';
                        refresh();
                    }
                });
                textArea.appendTo(area);
                reasonError = this.createElement('div', { className: 'e-promptlibrary-field-error' });
                reasonError.style.display = 'none';
                reasonWrap.appendChild(reasonError);
                this.dialogChildren = [list, textArea];
            },
            canConfirm: (): boolean => !this.requireRollbackReason || !!state.reason.trim(),
            onConfirm: (): void => {
                this.raiseAction('Rollback', { promptId: prompt.id, environment: environment, fromVersion: pinned, version: state.version, reason: state.reason.trim() });
            }
        });
        refresh();
    }

    private onListContextMenu(e: MouseEvent): void {
        const item: HTMLElement = this.itemOf(e.target);
        if (item) {
            e.preventDefault();
            this.openItemMenu(item, item.querySelector('.e-promptlibrary-item-more') as HTMLElement || item);
        }
    }

    private onListTouchStart(e: TouchEvent): void {
        const item: HTMLElement = this.itemOf(e.target);
        this.clearLongPress();
        if (!item) {
            return;
        }
        this.longPressTimer = window.setTimeout((): void => {
            this.longPressTimer = null;
            this.suppressClick = true;
            this.openItemMenu(item, item.querySelector('.e-promptlibrary-item-more') as HTMLElement || item);
        }, LONG_PRESS);
    }

    private clearLongPress(): void {
        if (this.longPressTimer) {
            window.clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }
    }

    // ------------------------------------------------------------------------------------------------ list events

    private itemOf(target: EventTarget): HTMLElement {
        let node: HTMLElement = target as HTMLElement;
        while (node && node !== this.listEl) {
            if (node.classList && node.classList.contains('e-promptlibrary-item')) {
                return node;
            }
            node = node.parentElement;
        }
        return null;
    }

    private onListClick(e: MouseEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        if (this.suppressClick) {
            this.suppressClick = false;
            return;
        }
        const more: HTMLElement = target.closest ? target.closest('.e-promptlibrary-item-more') as HTMLElement : null;
        if (more) {
            this.openItemMenu(this.itemOf(more), more);
            return;
        }
        if (target.closest && target.closest('.e-promptlibrary-show-more')) {
            this.listLimit += LIST_CHUNK;
            this.refreshList(false);
            return;
        }
        if (target.closest && target.closest('.e-promptlibrary-clear-filters')) {
            this.clearFiltersByUser();
            return;
        }
        const item: HTMLElement = this.itemOf(target);
        if (item) {
            this.activateItem(item, true);
        }
    }

    private items(): HTMLElement[] {
        return [].slice.call(this.listEl.querySelectorAll('.e-promptlibrary-item'));
    }

    private focusItem(item: HTMLElement): void {
        for (const other of this.items()) {
            other.setAttribute('tabindex', other === item ? '0' : '-1');
        }
        this.activeId = item.getAttribute('data-id');
        item.focus();
    }

    private onListKeyDown(e: KeyboardEvent): void {
        const item: HTMLElement = this.itemOf(e.target);
        const items: HTMLElement[] = this.items();
        if (!item || !items.length) {
            return;
        }
        const index: number = items.indexOf(item);
        switch (e.key) {
        case 'ArrowDown':
            e.preventDefault();
            this.focusItem(items[Math.min(items.length - 1, index + 1)]);
            break;
        case 'ArrowUp':
            e.preventDefault();
            this.focusItem(items[Math.max(0, index - 1)]);
            break;
        case 'Home':
            e.preventDefault();
            this.focusItem(items[0]);
            break;
        case 'End':
            e.preventDefault();
            this.focusItem(items[items.length - 1]);
            break;
        case 'Enter':
        case ' ':
            e.preventDefault();
            this.activateItem(item, true);
            break;
        case '/':
            e.preventDefault();
            this.focusSearch();
            break;
        case 'F10':
            if (e.shiftKey) {
                e.preventDefault();
                this.openItemMenu(item, item.querySelector('.e-promptlibrary-item-more') as HTMLElement || item);
            }
            break;
        default:
            if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                this.typeAheadTo(e.key, items, index);
            }
        }
    }

    private typeAheadTo(char: string, items: HTMLElement[], index: number): void {
        this.typeAhead += char.toLowerCase();
        if (this.typeAheadTimer) {
            window.clearTimeout(this.typeAheadTimer);
        }
        this.typeAheadTimer = window.setTimeout((): void => {
            this.typeAhead = '';
            this.typeAheadTimer = null;
        }, 700);
        const start: number = this.typeAhead.length === 1 ? index + 1 : index;
        for (let step: number = 0; step < items.length; step++) {
            const candidate: HTMLElement = items[(start + step) % items.length];
            const nameEl: Element = candidate.querySelector('.e-promptlibrary-item-name');
            const name: string = ((nameEl && nameEl.textContent) || '').toLowerCase();
            if (name.indexOf(this.typeAhead) === 0) {
                this.focusItem(candidate);
                return;
            }
        }
    }

    private activateItem(item: HTMLElement, isInteracted: boolean): void {
        const id: string = item.getAttribute('data-id');
        this.focusItem(item);
        if (id === this.selectedPromptId) {
            return;
        }
        const args: PromptLibrarySelectEventArgs = {
            promptId: id, previousPromptId: this.selectedPromptId, version: '', hasUnsavedChanges: this.hasUnsavedChanges(),
            isInteracted: isInteracted, cancel: false
        };
        this.trigger('selectionChange', args, (eventArgs: PromptLibrarySelectEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed) {
                return;
            }
            this.leaveEdit();
            this.reviewComment = '';
            this.setProperties({ selectedPromptId: id, selectedVersion: '' }, true);
            this.updateSelection();
            this.renderDetail(true);
            this.showView('detail');
        });
    }

    private updateSelection(): void {
        for (const item of this.items()) {
            const selected: boolean = item.getAttribute('data-id') === this.selectedPromptId;
            item.setAttribute('aria-selected', String(selected));
            if (selected) {
                item.setAttribute('data-selected', 'true');
            } else {
                item.removeAttribute('data-selected');
            }
        }
    }

    // ------------------------------------------------------------------------------------------------ filters

    private applyFilter(next: PromptFilterLike): void {
        const args: PromptLibraryFilterEventArgs = {
            searchText: this.searchText,
            filter: { tags: next.tags.slice(), owners: next.owners.slice(), statuses: next.statuses.slice(), mine: !!next.mine },
            cancel: false
        };
        this.trigger('filterChange', args, (eventArgs: PromptLibraryFilterEventArgs) => {
            if (this.isDestroyed) {
                return;
            }
            if (!eventArgs.cancel) {
                this.setProperties({ filter: { tags: next.tags, owners: next.owners, statuses: next.statuses, mine: !!next.mine } }, true);
                this.refreshList(true);
            }
            this.syncFilterPanel();
        });
    }

    private clearFiltersByUser(): void {
        this.applyFilter({ tags: [], owners: [], statuses: [], mine: false });
        if (this.searchText) {
            this.clearSearchTimer();
            this.setSearchValue('');
            this.commitSearch('');
        }
    }

    private destroyChips(): void {
        if (this.chipList) {
            this.chipList.destroy();
            this.chipList = null;
        }
    }

    private renderChips(): void {
        if (!this.chipsEl) {
            return;
        }
        this.destroyChips();
        while (this.chipsEl.firstChild) {
            this.chipsEl.removeChild(this.chipsEl.firstChild);
        }
        const f: PromptFilterLike = this.filterValue();
        const chips: { kind: string; value: string; text: string }[] = [];
        if (f.mine) {
            chips.push({ kind: 'mine', value: '', text: this.t('mine') });
        }
        for (const status of f.statuses) {
            chips.push({ kind: 'status', value: status, text: this.statusLabel(status) });
        }
        for (const owner of f.owners) {
            chips.push({ kind: 'owner', value: owner, text: this.ownerName(owner) });
        }
        for (const tag of f.tags) {
            chips.push({ kind: 'tag', value: tag, text: tag });
        }
        this.chipsEl.style.display = chips.length ? '' : 'none';
        if (!chips.length) {
            return;
        }
        const host: HTMLElement = this.createElement('div');
        this.chipsEl.appendChild(host);
        this.chipList = new ChipList({
            chips: chips.map((chip: { kind: string; value: string; text: string }): Object => ({
                text: chip.text, cssClass: 'e-promptlibrary-chip', htmlAttributes: { 'data-kind': chip.kind, 'data-value': chip.value }
            })),
            enableDelete: true, enableRtl: this.enableRtl, locale: this.loc(),
            delete: (args: { data: { htmlAttributes: { [key: string]: string } }; cancel: boolean }): void => {
                args.cancel = true;
                this.removeFilterValue(args.data.htmlAttributes['data-kind'], args.data.htmlAttributes['data-value']);
            }
        } as Object);
        this.chipList.appendTo(host);
        const deletes: HTMLElement[] = [].slice.call(host.querySelectorAll('.e-chip-delete'));
        deletes.forEach((el: HTMLElement, i: number): void => {
            el.setAttribute('role', 'button');
            el.setAttribute('aria-label', this.t('removeFilter', chips[i as number].text));
        });
    }
    private ownerName(id: string): string {
        for (const prompt of this.prompts || []) {
            if (prompt.owner && prompt.owner.id === id) {
                return prompt.owner.name || id;
            }
        }
        return id;
    }

    private removeFilterValue(kind: string, value: string): void {
        const f: PromptFilterLike = this.filterValue();
        const without: (list: string[]) => string[] = (list: string[]): string[] => list.filter((item: string): boolean => item !== value);
        this.applyFilter({
            tags: kind === 'tag' ? without(f.tags) : f.tags,
            owners: kind === 'owner' ? without(f.owners) : f.owners,
            statuses: (kind === 'status' ? without(f.statuses as string[]) : f.statuses) as PromptStatus[],
            mine: kind === 'mine' ? false : f.mine
        });
    }

    private onFilterClick(): void {
        if (this.filterFloating) {
            this.filterFloating.close('Api');
            return;
        }
        this.filterPanel = this.createElement('div', { className: 'e-promptlibrary-filter-panel' });
        this.buildFilterPanel();
        this.filterFloating = openFloating({
            anchor: this.filterButton, content: this.filterPanel, label: this.t('filters'), mode: this.popupMode,
            cssClass: ('e-promptlibrary-floating ' + (this.cssClass || '')).trim(), rtl: this.enableRtl,
            onClose: (): void => this.onFilterClosed()
        });
        this.filterButton.setAttribute('aria-expanded', 'true');
    }

    private onFilterClosed(): void {
        this.filterFloating = null;
        this.destroyFilterBoxes();
        this.filterPanel = null;
        if (this.filterButton) {
            this.filterButton.setAttribute('aria-expanded', 'false');
        }
    }

    private destroyFilterBoxes(): void {
        for (const entry of this.filterBoxes || []) {
            entry.box.destroy();
        }
        this.filterBoxes = [];
    }

    private buildFilterPanel(): void {
        this.destroyFilterBoxes();
        while (this.filterPanel.firstChild) {
            this.filterPanel.removeChild(this.filterPanel.firstChild);
        }
        const f: PromptFilterLike = this.filterValue();
        this.addFilterSection(null, [{ kind: 'mine', value: '', text: this.t('mine'), checked: !!f.mine }]);
        this.addFilterSection(this.t('filterStatus'), ALL_STATUSES.map((status: PromptStatus) =>
            ({ kind: 'status', value: status, text: this.statusLabel(status), checked: f.statuses.indexOf(status) !== -1 })));
        const owners: { id: string; name: string }[] = [];
        const tags: string[] = [];
        for (const prompt of this.prompts || []) {
            if (prompt.owner && prompt.owner.id && !owners.some((o: { id: string }): boolean => o.id === prompt.owner.id)) {
                owners.push({ id: prompt.owner.id, name: prompt.owner.name || prompt.owner.id });
            }
            for (const tag of prompt.tags || []) {
                if (tags.indexOf(tag) === -1) {
                    tags.push(tag);
                }
            }
        }
        this.addFilterSection(this.t('filterOwner'), owners.map((o: { id: string; name: string }) =>
            ({ kind: 'owner', value: o.id, text: o.name, checked: f.owners.indexOf(o.id) !== -1 })));
        this.addFilterSection(this.t('filterTag'), tags.map((tag: string) =>
            ({ kind: 'tag', value: tag, text: tag, checked: f.tags.indexOf(tag) !== -1 })));
    }

    private addFilterSection(title: string, entries: { kind: string; value: string; text: string; checked: boolean }[]): void {
        if (!entries.length) {
            return;
        }
        const section: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-filter-section', attrs: { role: 'group' } });
        if (title) {
            const heading: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-filter-title' });
            heading.textContent = title;
            section.setAttribute('aria-label', title);
            section.appendChild(heading);
        }
        for (const entry of entries) {
            const input: HTMLInputElement = this.createElement('input', { attrs: { type: 'checkbox' } }) as HTMLInputElement;
            const row: HTMLElement = this.createElement('div', { className: 'e-promptlibrary-filter-option' });
            row.appendChild(input);
            section.appendChild(row);
            const box: CheckBox = new CheckBox({
                label: escapeHtml(entry.text), checked: entry.checked, enableRtl: this.enableRtl, locale: this.loc(),
                change: (): void => { if (!this.syncing) { this.onFilterBoxChange(); } }
            });
            box.appendTo(input);
            this.filterBoxes.push({ box: box, kind: entry.kind, value: entry.value });
        }
        this.filterPanel.appendChild(section);
    }

    private onFilterBoxChange(): void {
        const next: PromptFilterLike = { tags: [], owners: [], statuses: [], mine: false };
        for (const entry of this.filterBoxes) {
            if (!entry.box.checked) {
                continue;
            }
            if (entry.kind === 'mine') {
                next.mine = true;
            } else if (entry.kind === 'status') {
                next.statuses.push(entry.value as PromptStatus);
            } else if (entry.kind === 'owner') {
                next.owners.push(entry.value);
            } else {
                next.tags.push(entry.value);
            }
        }
        this.applyFilter(next);
    }

    private syncFilterPanel(): void {
        if (!this.filterPanel || !this.filterBoxes.length) {
            return;
        }
        const f: PromptFilterLike = this.filterValue();
        this.syncing = true;
        for (const entry of this.filterBoxes) {
            let checked: boolean = false;
            if (entry.kind === 'mine') {
                checked = !!f.mine;
            } else if (entry.kind === 'status') {
                checked = f.statuses.indexOf(entry.value as PromptStatus) !== -1;
            } else if (entry.kind === 'owner') {
                checked = f.owners.indexOf(entry.value) !== -1;
            } else {
                checked = f.tags.indexOf(entry.value) !== -1;
            }
            if (entry.box.checked !== checked) {
                entry.box.checked = checked;
                entry.box.dataBind();
            }
        }
        this.syncing = false;
    }
}
