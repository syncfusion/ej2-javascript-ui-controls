import { defineOwn } from '../common/redact';

/**
 * DOM-free core of the PromptLibrary primitive: its vocabulary and the pure rules for template variables, validation,
 * roles, the lifecycle actions, the approval mapping, drift, search and sort.
 */

/**
 * Lifecycle status of a prompt. The application owns it; the library never changes it.
 * ```props
 * Draft :- A prompt that is being written.
 * InReview :- Submitted and waiting for a reviewer.
 * ChangesRequested :- A reviewer sent it back for edits.
 * Approved :- A reviewer approved it.
 * Published :- At least one environment serves it.
 * Rejected :- A reviewer rejected it.
 * Deprecated :- It is retired.
 * ```
 */
export type PromptStatus = 'Draft' | 'InReview' | 'ChangesRequested' | 'Approved' | 'Published' | 'Rejected' | 'Deprecated';

/**
 * An action raised by the library.
 * ```props
 * Create :- Create a prompt.
 * Duplicate :- Copy a prompt.
 * Edit :- Start editing as a new draft.
 * Save :- Save the edit as a new version.
 * Delete :- Delete a prompt.
 * SubmitForReview :- Send the draft to review.
 * Withdraw :- Take the prompt back from review.
 * Approve :- Approve the version under review.
 * RequestChanges :- Send the version back for edits.
 * Reject :- Reject the version.
 * Publish :- Publish a version to an environment.
 * Rollback :- Roll an environment back to an earlier version.
 * Deprecate :- Retire the prompt.
 * TransferOwnership :- Hand the prompt to another owner.
 * UpdateCoOwners :- Change the co-owners.
 * UpdateConfig :- Save an environment configuration.
 * ```
 */
export type PromptAction = 'Create' | 'Duplicate' | 'Edit' | 'Save' | 'Delete' | 'SubmitForReview' | 'Withdraw'
| 'Approve' | 'RequestChanges' | 'Reject' | 'Publish' | 'Rollback' | 'Deprecate' | 'TransferOwnership' | 'UpdateCoOwners' | 'UpdateConfig';

/**
 * Type of a template variable.
 * ```props
 * Text :- A single-line text box.
 * Multiline :- A multi-line text area.
 * Number :- A numeric text box.
 * Select :- A drop-down list of `options`.
 * Boolean :- A check box.
 * ```
 */
export type PromptVariableType = 'Text' | 'Multiline' | 'Number' | 'Select' | 'Boolean';

/**
 * Sort order of the list.
 * ```props
 * Updated :- Most recently updated first.
 * Name :- By name, A to Z.
 * Status :- By lifecycle status, then by name.
 * ```
 */
export type PromptSortBy = 'Updated' | 'Name' | 'Status';

/**
 * The approval state a status maps to, for an `ApprovalCard` placed in `reviewTemplate`.
 */
export type PromptApprovalState = 'Pending' | 'Approved' | 'Rejected';

/**
 * A value a template variable can hold.
 */
export type PromptValue = string | number | boolean;

/**
 * A user as the library reads it.
 */
export interface PromptUserLike {
    /**
     * The id.
     */
    id: string;
    /**
     * The display name.
     */
    name: string;
    /**
     * An optional avatar URL.
     */
    avatarUrl?: string;
}

/**
 * The part of a variable that the core reads.
 */
export interface PromptVariableLike {
    /**
     * The placeholder name.
     */
    name: string;
    /**
     * The label; the name when empty.
     */
    label?: string;
    /**
     * The type; `Text` when empty or unknown.
     */
    type?: PromptVariableType;
    /**
     * Whether a value is required.
     */
    required?: boolean;
    /**
     * The default value.
     */
    defaultValue?: PromptValue;
    /**
     * The options of a `Select`.
     */
    options?: string[];
    /**
     * A RegExp source for `Text` and `Multiline`.
     */
    pattern?: string;
    /**
     * The message of a failed pattern.
     */
    patternMessage?: string;
    /**
     * The lowest `Number`.
     */
    min?: number;
    /**
     * The highest `Number`.
     */
    max?: number;
    /**
     * Help text.
     */
    description?: string;
}

/**
 * A variable as the form shows it, from `mergeVariables`.
 */
export interface PromptVariableField {
    /**
     * The placeholder name.
     */
    name: string;
    /**
     * The label, never empty.
     */
    label: string;
    /**
     * The type, always a known one.
     */
    type: PromptVariableType;
    /**
     * Whether a value is required.
     */
    required: boolean;
    /**
     * The default value.
     */
    defaultValue: PromptValue;
    /**
     * The options of a `Select`.
     */
    options: string[];
    /**
     * A RegExp source.
     */
    pattern: string;
    /**
     * The message of a failed pattern.
     */
    patternMessage: string;
    /**
     * The lowest `Number`, or `null`.
     */
    min: number;
    /**
     * The highest `Number`, or `null`.
     */
    max: number;
    /**
     * Help text.
     */
    description: string;
    /**
     * `true` when the text uses the name but `variables` does not declare it.
     */
    undeclared: boolean;
}

/**
 * The part of a version that the core reads.
 */
export interface PromptVersionLike {
    /**
     * The version name.
     */
    version: string;
    /**
     * The template text.
     */
    text?: string;
    /**
     * The declared variables.
     */
    variables?: PromptVariableLike[];
    /**
     * The author.
     */
    author?: PromptUserLike;
    /**
     * The status the version reached.
     */
    status?: PromptStatus;
}

/**
 * The part of an environment configuration that the core reads.
 */
export interface PromptEnvironmentConfigLike {
    /**
     * The environment name.
     */
    environment: string;
    /**
     * The pinned version; empty when none.
     */
    version?: string;
    /**
     * The model id.
     */
    modelId?: string;
    /**
     * The temperature.
     */
    temperature?: number;
    /**
     * The token limit.
     */
    maxTokens?: number;
    /**
     * The default value of each variable.
     */
    variableDefaults?: { [name: string]: PromptValue };
}

/**
 * The part of a prompt that the core reads.
 */
export interface PromptTemplateLike {
    /**
     * The id.
     */
    id?: string;
    /**
     * The name.
     */
    name?: string;
    /**
     * The description.
     */
    description?: string;
    /**
     * The tags.
     */
    tags?: string[];
    /**
     * The owner.
     */
    owner?: PromptUserLike;
    /**
     * The co-owners.
     */
    coOwners?: PromptUserLike[];
    /**
     * The status of the latest version.
     */
    status?: PromptStatus;
    /**
     * The latest version; the last of `versions` when empty.
     */
    latestVersion?: string;
    /**
     * The versions, oldest first.
     */
    versions?: PromptVersionLike[];
    /**
     * The environment configurations.
     */
    environments?: PromptEnvironmentConfigLike[];
    /**
     * Who submitted the version for review.
     */
    submittedBy?: PromptUserLike;
    /**
     * When the prompt last changed.
     */
    updatedAt?: Date | number;
}

/**
 * The permission flags. A flag that is missing counts as `true`.
 */
export interface PromptPermissionsLike {
    /**
     * May create or duplicate prompts.
     */
    create?: boolean;
    /**
     * May edit prompts.
     */
    edit?: boolean;
    /**
     * May delete prompts.
     */
    delete?: boolean;
    /**
     * May submit prompts for review.
     */
    submit?: boolean;
    /**
     * May review prompts.
     */
    review?: boolean;
    /**
     * May publish versions.
     */
    publish?: boolean;
    /**
     * May roll an environment back.
     */
    rollback?: boolean;
    /**
     * May deprecate prompts.
     */
    deprecate?: boolean;
    /**
     * May transfer ownership.
     */
    transferOwnership?: boolean;
    /**
     * May edit environment configuration.
     */
    configure?: boolean;
}

/**
 * The filter of the list.
 */
export interface PromptFilterLike {
    /**
     * Keep prompts that have one of these tags.
     */
    tags?: string[];
    /**
     * Keep prompts owned by one of these user ids.
     */
    owners?: string[];
    /**
     * Keep prompts that have one of these statuses.
     */
    statuses?: PromptStatus[];
    /**
     * Keep prompts the current user owns or co-owns.
     */
    mine?: boolean;
}

/**
 * The roles of the current user for one prompt, from `roles`.
 */
export interface PromptRoles {
    /**
     * `true` when the user may edit (`permissions.edit`).
     */
    author: boolean;
    /**
     * `true` when the user may review (`permissions.review`).
     */
    reviewer: boolean;
    /**
     * `true` when the user owns the prompt.
     */
    owner: boolean;
    /**
     * `true` when the user is a co-owner.
     */
    coOwner: boolean;
    /**
     * `true` when the user submitted the version under review.
     */
    submitter: boolean;
}

/**
 * What `allowedActions` needs besides the status and the permissions.
 */
export interface PromptActionContext {
    /**
     * `true` hides every action.
     */
    readOnly?: boolean;
    /**
     * The roles from `roles`.
     */
    roles?: PromptRoles;
    /**
     * `true` when the user wrote the version under review.
     */
    isVersionAuthor?: boolean;
    /**
     * Hide Approve, Request changes and Reject from the submitter and the version author. Default `true`.
     */
    preventSelfApproval?: boolean;
    /**
     * The active environment.
     */
    environment?: string;
    /**
     * The environments whose Publish needs an approved version.
     */
    protectedEnvironments?: string[];
    /**
     * `true` when `users` holds a user other than the owner, so the prompt can be transferred.
     */
    hasOtherUsers?: boolean;
}

/**
 * A piece of a template from `tokenizeTemplate`.
 */
export interface PromptToken {
    /**
     * `text` is literal text, `var` is a placeholder.
     */
    kind: 'text' | 'var';
    /**
     * The text, or the placeholder name.
     */
    value: string;
}

/**
 * Result of `renderPromptText`.
 */
export interface PromptRenderResult {
    /**
     * The text with the given values in place.
     */
    text: string;
    /**
     * The placeholders that had no value, each once, in order of first use. They stay `{{name}}` in `text`.
     */
    missing: string[];
}

/**
 * Result of `validateVariables`.
 */
export interface PromptValidationResult {
    /**
     * `true` when no variable has an error.
     */
    valid: boolean;
    /**
     * The error key per variable name: `required`, `number`, `range`, `pattern` or `option`.
     */
    errors: { [name: string]: string };
}

/**
 * A field of an environment configuration that can differ from the baseline.
 */
export type PromptConfigField = 'model' | 'temperature' | 'maxTokens' | 'variableDefaults';

const STATUSES: PromptStatus[] = ['Draft', 'InReview', 'ChangesRequested', 'Approved', 'Published', 'Rejected', 'Deprecated'];
const VARIABLE_TYPES: string[] = ['Text', 'Multiline', 'Number', 'Select', 'Boolean'];
const NAME_PATTERN: RegExp = /^\s*([A-Za-z_][A-Za-z0-9_.]*)\s*$/;
const patternCache: { [source: string]: RegExp } = Object.create(null);

/**
 * Tells whether an object has an own property, so a name such as `constructor` is never read from the prototype.
 *
 * @param {Object} target - The object.
 * @param {string} key - The key.
 * @returns {boolean} The answer.
 */
function hasOwn(target: object, key: string): boolean {
    return !!target && Object.prototype.hasOwnProperty.call(target, key);
}

/**
 * Returns a known status, or `'Draft'` for an unknown value.
 *
 * @param {PromptStatus} status - The value.
 * @returns {PromptStatus} The status.
 */
export function normalizePromptStatus(status: PromptStatus): PromptStatus {
    return STATUSES.indexOf(status) !== -1 ? status : 'Draft';
}

/**
 * Reads a permission flag; a flag that is not `false` counts as `true`.
 *
 * @param {PromptPermissionsLike} permissions - The permissions.
 * @param {string} key - The flag.
 * @returns {boolean} The flag.
 */
function flag(permissions: PromptPermissionsLike, key: string): boolean {
    return !permissions || (permissions as { [key: string]: boolean })[key as string] !== false;
}

/**
 * Splits template text into literal text and `{{ name }}` placeholders. Names match `[A-Za-z_][A-Za-z0-9_.]*` and
 * whitespace inside the braces is ignored. `\{{` is the literal `{{`. Anything else, such as `{{ }}`, `{{1x}}` or an
 * unbalanced `{{`, stays literal. Neighbouring text is merged into one token.
 *
 * @param {string} text - The template text.
 * @returns {PromptToken[]} The tokens in order.
 */
export function tokenizeTemplate(text: string): PromptToken[] {
    const source: string = typeof text === 'string' ? text : '';
    const tokens: PromptToken[] = [];
    let buffer: string = '';
    let i: number = 0;
    while (i < source.length) {
        if (source.charAt(i) === '\\' && source.substr(i + 1, 2) === '{{') {
            buffer += '{{';
            i += 3;
            continue;
        }
        if (source.substr(i, 2) === '{{') {
            const close: number = source.indexOf('}}', i + 2);
            const match: RegExpExecArray = close === -1 ? null : NAME_PATTERN.exec(source.substring(i + 2, close));
            if (match) {
                if (buffer) {
                    tokens.push({ kind: 'text', value: buffer });
                    buffer = '';
                }
                tokens.push({ kind: 'var', value: match[1] });
                i = close + 2;
                continue;
            }
        }
        buffer += source.charAt(i);
        i++;
    }
    if (buffer) {
        tokens.push({ kind: 'text', value: buffer });
    }
    return tokens;
}

/**
 * Returns the distinct placeholder names of a template in order of first use.
 *
 * @param {string} text - The template text.
 * @returns {string[]} The names.
 */
export function parseVariables(text: string): string[] {
    const names: string[] = [];
    const tokens: PromptToken[] = tokenizeTemplate(text);
    for (let i: number = 0; i < tokens.length; i++) {
        if (tokens[i as number].kind === 'var' && names.indexOf(tokens[i as number].value) === -1) {
            names.push(tokens[i as number].value);
        }
    }
    return names;
}

/**
 * Turns a variable value into the text it renders as: `true` and `false` for a boolean, `String` for a number.
 *
 * @param {PromptValue} value - The value.
 * @returns {string} The text.
 */
export function stringifyValue(value: PromptValue): string {
    return value === null || value === undefined ? '' : String(value);
}

/**
 * Tells whether a value counts as no value: `undefined`, `null`, `''` or only whitespace.
 *
 * @param {PromptValue} value - The value.
 * @returns {boolean} The answer.
 */
function isEmpty(value: PromptValue): boolean {
    return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
}

/**
 * Puts values into a template. A placeholder whose value is missing or `''` is left as `{{name}}` and listed in
 * `missing`. A `\{{` escape renders as `{{`.
 *
 * @param {string} text - The template text.
 * @param {Object} values - The value of each variable by name.
 * @returns {PromptRenderResult} The text and the missing names.
 */
export function renderPromptText(text: string, values: { [name: string]: PromptValue }): PromptRenderResult {
    const tokens: PromptToken[] = tokenizeTemplate(text);
    const missing: string[] = [];
    let out: string = '';
    for (let i: number = 0; i < tokens.length; i++) {
        const token: PromptToken = tokens[i as number];
        if (token.kind === 'text') {
            out += token.value;
        } else if (values && hasOwn(values, token.value) && values[token.value] !== null
            && values[token.value] !== undefined && values[token.value] !== '') {
            out += stringifyValue(values[token.value]);
        } else {
            out += '{{' + token.value + '}}';
            if (missing.indexOf(token.value) === -1) {
                missing.push(token.value);
            }
        }
    }
    return { text: out, missing: missing };
}

/**
 * Builds the fields of the variables form: the declared variables first, then every other placeholder as a required
 * `Text` field marked `undeclared`. A repeated or nameless declaration is ignored.
 *
 * @param {PromptVariableLike[]} declared - The declared variables.
 * @param {string[]} parsed - The placeholder names of the text, from `parseVariables`.
 * @returns {PromptVariableField[]} The fields.
 */
export function mergeVariables(declared: PromptVariableLike[], parsed: string[]): PromptVariableField[] {
    const fields: PromptVariableField[] = [];
    const names: string[] = [];
    const list: PromptVariableLike[] = declared || [];
    for (let i: number = 0; i < list.length; i++) {
        const item: PromptVariableLike = list[i as number];
        if (!item || !item.name || names.indexOf(item.name) !== -1) {
            continue;
        }
        names.push(item.name);
        fields.push({
            name: item.name,
            label: item.label || item.name,
            type: VARIABLE_TYPES.indexOf(item.type) !== -1 ? item.type : 'Text',
            required: !!item.required,
            defaultValue: item.defaultValue === undefined ? null : item.defaultValue,
            options: item.options || [],
            pattern: item.pattern || '',
            patternMessage: item.patternMessage || '',
            min: typeof item.min === 'number' ? item.min : null,
            max: typeof item.max === 'number' ? item.max : null,
            description: item.description || '',
            undeclared: false
        });
    }
    const found: string[] = parsed || [];
    for (let j: number = 0; j < found.length; j++) {
        if (names.indexOf(found[j as number]) === -1) {
            names.push(found[j as number]);
            fields.push({
                name: found[j as number], label: found[j as number], type: 'Text', required: true, defaultValue: null, options: [],
                pattern: '', patternMessage: '', min: null, max: null, description: '', undeclared: true
            });
        }
    }
    return fields;
}

/**
 * Compiles a pattern once. An invalid source gives `null` and never throws.
 *
 * @param {string} source - The RegExp source.
 * @returns {RegExp} The RegExp, or `null`.
 */
function compilePattern(source: string): RegExp {
    if (!(source in patternCache)) {
        try {
            // The pattern is the application's own variable definition; an invalid one is caught and ignored.
            // eslint-disable-next-line security/detect-non-literal-regexp
            patternCache[source as string] = new RegExp(source);
        } catch (e) {
            patternCache[source as string] = null;
        }
    }
    return patternCache[source as string];
}

/**
 * Converts a `Number` value to a number, or `NaN` when it is not one. A numeric string counts as its number.
 *
 * @param {PromptValue} value - The value.
 * @returns {number} The number.
 */
function toNumber(value: PromptValue): number {
    if (typeof value === 'number') {
        return value;
    }
    return typeof value === 'string' ? Number(value.trim()) : NaN;
}

/**
 * Validates the values of the variables. Empty optional values are skipped. The error keys are `required`, `number`,
 * `range`, `pattern` and `option`. An invalid `pattern` source is ignored.
 *
 * @param {PromptVariableLike[]} variables - The variables, for example from `mergeVariables`.
 * @param {Object} values - The value of each variable by name.
 * @returns {PromptValidationResult} The result.
 */
export function validateVariables(variables: PromptVariableLike[], values: { [name: string]: PromptValue }): PromptValidationResult {
    const errors: { [name: string]: string } = {};
    let valid: boolean = true;
    const list: PromptVariableLike[] = variables || [];
    for (let i: number = 0; i < list.length; i++) {
        const variable: PromptVariableLike = list[i as number];
        if (!variable || !variable.name) {
            continue;
        }
        const value: PromptValue = values && hasOwn(values, variable.name) ? values[variable.name] : undefined;
        const type: string = VARIABLE_TYPES.indexOf(variable.type) !== -1 ? variable.type : 'Text';
        let key: string = '';
        if (type !== 'Boolean' && isEmpty(value)) {
            key = variable.required ? 'required' : '';
        } else if (type === 'Number') {
            const num: number = toNumber(value);
            if (!isFinite(num)) {
                key = 'number';
            } else if ((typeof variable.min === 'number' && num < variable.min) || (typeof variable.max === 'number' && num > variable.max)) {
                key = 'range';
            }
        } else if (type === 'Select') {
            key = (variable.options || []).indexOf(String(value)) === -1 ? 'option' : '';
        } else if ((type === 'Text' || type === 'Multiline') && variable.pattern) {
            const expression: RegExp = compilePattern(variable.pattern);
            key = expression && !expression.test(String(value)) ? 'pattern' : '';
        }
        if (key) {
            defineOwn(errors, variable.name, key);
            valid = false;
        }
    }
    return { valid: valid, errors: errors };
}

/**
 * Maps a status to the state an `ApprovalCard` shows: `InReview` is `Pending`, `Approved` and `Published` are `Approved`,
 * `Rejected` is `Rejected`, and every other status has none.
 *
 * @param {PromptStatus} status - The status.
 * @returns {PromptApprovalState} The state, or `null`.
 */
export function toApprovalState(status: PromptStatus): PromptApprovalState {
    switch (status) {
    case 'InReview':
        return 'Pending';
    case 'Approved':
    case 'Published':
        return 'Approved';
    case 'Rejected':
        return 'Rejected';
    default:
        return null;
    }
}

/**
 * Derives the roles of a user for one prompt. Without a current user only `author` and `reviewer` can be `true`.
 *
 * @param {PromptTemplateLike} prompt - The prompt.
 * @param {PromptUserLike} currentUser - The current user.
 * @param {PromptPermissionsLike} permissions - The permissions.
 * @returns {PromptRoles} The roles.
 */
export function roles(prompt: PromptTemplateLike, currentUser: PromptUserLike, permissions: PromptPermissionsLike): PromptRoles {
    const id: string = currentUser && currentUser.id ? currentUser.id : '';
    const coOwners: PromptUserLike[] = prompt && prompt.coOwners ? prompt.coOwners : [];
    let coOwner: boolean = false;
    for (let i: number = 0; id && i < coOwners.length; i++) {
        coOwner = coOwner || (!!coOwners[i as number] && coOwners[i as number].id === id);
    }
    return {
        author: flag(permissions, 'edit'),
        reviewer: flag(permissions, 'review'),
        owner: !!id && !!prompt && !!prompt.owner && prompt.owner.id === id,
        coOwner: coOwner,
        submitter: !!id && !!prompt && !!prompt.submittedBy && prompt.submittedBy.id === id
    };
}

/**
 * Returns the actions to show for a prompt, in the order of the lifecycle table, after the role rules. `Duplicate`,
 * `TransferOwnership` and `UpdateCoOwners` come last. `readOnly` gives none.
 *
 * @param {PromptStatus} status - The status of the prompt.
 * @param {PromptPermissionsLike} permissions - The permissions.
 * @param {PromptActionContext} context - The roles, the environment and the other inputs.
 * @returns {PromptAction[]} The actions.
 */
export function allowedActions(status: PromptStatus, permissions: PromptPermissionsLike, context: PromptActionContext): PromptAction[] {
    const ctx: PromptActionContext = context || {};
    const actions: PromptAction[] = [];
    if (ctx.readOnly) {
        return actions;
    }
    const who: PromptRoles = ctx.roles || { author: false, reviewer: false, owner: false, coOwner: false, submitter: false };
    const ownerOrCo: boolean = who.owner || who.coOwner;
    const canPublish: boolean = ownerOrCo && flag(permissions, 'publish');
    const canEdit: boolean = who.author && flag(permissions, 'edit');
    const canDelete: boolean = who.owner && flag(permissions, 'delete');
    const protectedEnv: boolean = !!ctx.environment && (ctx.protectedEnvironments || []).indexOf(ctx.environment) !== -1;
    const mayReview: boolean = who.reviewer && flag(permissions, 'review')
        && !(ctx.preventSelfApproval !== false && (who.submitter || !!ctx.isVersionAuthor));
    const add: (condition: boolean, action: PromptAction) => void = (condition: boolean, action: PromptAction): void => {
        if (condition) {
            actions.push(action);
        }
    };
    switch (normalizePromptStatus(status)) {
    case 'Draft':
        add(canEdit && flag(permissions, 'submit'), 'SubmitForReview');
        add(canEdit, 'Edit');
        add(canPublish && !protectedEnv, 'Publish');
        add(canDelete, 'Delete');
        break;
    case 'InReview':
        add(mayReview, 'Approve');
        add(mayReview, 'RequestChanges');
        add(mayReview, 'Reject');
        add(who.submitter, 'Withdraw');
        break;
    case 'ChangesRequested':
    case 'Rejected':
        add(canEdit, 'Edit');
        add(canDelete, 'Delete');
        break;
    case 'Approved':
        add(canPublish, 'Publish');
        add(canEdit, 'Edit');
        break;
    case 'Published':
        add(canPublish, 'Publish');
        add(canEdit, 'Edit');
        add(who.owner && flag(permissions, 'deprecate'), 'Deprecate');
        break;
    default:
        add(canPublish, 'Publish');
        add(canDelete, 'Delete');
        break;
    }
    add(flag(permissions, 'create'), 'Duplicate');
    const canTransfer: boolean = who.owner && flag(permissions, 'transferOwnership') && !!ctx.hasOtherUsers;
    add(canTransfer, 'TransferOwnership');
    add(canTransfer, 'UpdateCoOwners');
    return actions;
}

/**
 * Tells whether the user may edit the configuration of an environment (`UpdateConfig`).
 *
 * @param {PromptPermissionsLike} permissions - The permissions.
 * @param {PromptRoles} userRoles - The roles from `roles`.
 * @param {boolean} readOnly - `true` when the library is read-only.
 * @returns {boolean} The answer.
 */
export function canConfigure(permissions: PromptPermissionsLike, userRoles: PromptRoles, readOnly?: boolean): boolean {
    return !readOnly && !!userRoles && (userRoles.owner || userRoles.coOwner) && flag(permissions, 'configure');
}

/**
 * Returns the latest version of a prompt: `latestVersion`, or the last of `versions` when that is empty.
 *
 * @param {PromptTemplateLike} prompt - The prompt.
 * @returns {string} The version, or `''`.
 */
export function latestVersionOf(prompt: PromptTemplateLike): string {
    if (prompt && prompt.latestVersion) {
        return prompt.latestVersion;
    }
    const versions: PromptVersionLike[] = prompt && prompt.versions ? prompt.versions : [];
    return versions.length ? versions[versions.length - 1].version : '';
}

/**
 * Returns the version an environment pins.
 *
 * @param {PromptTemplateLike} prompt - The prompt.
 * @param {string} environment - The environment name.
 * @returns {string} The version, or `''` when nothing is pinned.
 */
export function pinnedVersion(prompt: PromptTemplateLike, environment: string): string {
    const list: PromptEnvironmentConfigLike[] = prompt && prompt.environments ? prompt.environments : [];
    for (let i: number = 0; i < list.length; i++) {
        if (list[i as number] && list[i as number].environment === environment) {
            return list[i as number].version || '';
        }
    }
    return '';
}

/**
 * Tells whether an environment pins a version other than the latest. An environment that pins nothing has no drift.
 *
 * @param {PromptTemplateLike} prompt - The prompt.
 * @param {string} environment - The environment name.
 * @returns {boolean} The answer.
 */
export function hasDrift(prompt: PromptTemplateLike, environment: string): boolean {
    const pinned: string = pinnedVersion(prompt, environment);
    const latest: string = latestVersionOf(prompt);
    return !!pinned && !!latest && pinned !== latest;
}

/**
 * Finds the position of a version in `versions`.
 *
 * @param {PromptTemplateLike} prompt - The prompt.
 * @param {string} version - The version.
 * @returns {number} The index, or -1.
 */
function versionIndex(prompt: PromptTemplateLike, version: string): number {
    const versions: PromptVersionLike[] = prompt && prompt.versions ? prompt.versions : [];
    for (let i: number = 0; i < versions.length; i++) {
        if (versions[i as number] && versions[i as number].version === version) {
            return i;
        }
    }
    return -1;
}

/**
 * Tells whether a rollback is offered. The environment must pin a version, the version must be older than the pinned
 * one (by position in `versions`), `permissions.rollback` must be on, the user must own or co-own the prompt, and the
 * library must not be read-only. Without `version` the question is whether any older version exists.
 *
 * @param {PromptTemplateLike} prompt - The prompt.
 * @param {string} version - The version to roll back to, or `''` for any.
 * @param {string} environment - The environment name.
 * @param {PromptPermissionsLike} permissions - The permissions.
 * @param {PromptRoles} userRoles - The roles from `roles`.
 * @param {boolean} readOnly - `true` when the library is read-only.
 * @returns {boolean} The answer.
 */
export function canRollback(prompt: PromptTemplateLike, version: string, environment: string, permissions: PromptPermissionsLike,
                            userRoles: PromptRoles, readOnly?: boolean): boolean {
    if (readOnly || !userRoles || !(userRoles.owner || userRoles.coOwner) || !flag(permissions, 'rollback')) {
        return false;
    }
    const pinned: number = versionIndex(prompt, pinnedVersion(prompt, environment));
    if (pinned === -1) {
        return false;
    }
    if (!version) {
        return pinned > 0;
    }
    const target: number = versionIndex(prompt, version);
    return target !== -1 && target < pinned;
}

/**
 * Normalizes a field for the drift comparison: `null`, `undefined` and `''` are the same.
 *
 * @param {Object} value - The value.
 * @returns {Object} The value, or `''`.
 */
function blank(value: unknown): unknown {
    return value === null || value === undefined ? '' : value;
}

/**
 * Compares two default maps. A missing map equals an empty one, and the order of keys does not matter.
 *
 * @param {Object} a - The first map.
 * @param {Object} b - The second map.
 * @returns {boolean} `true` when they are equal.
 */
function sameDefaults(a: { [name: string]: PromptValue }, b: { [name: string]: PromptValue }): boolean {
    const left: { [name: string]: PromptValue } = a || {};
    const right: { [name: string]: PromptValue } = b || {};
    const keys: string[] = Object.keys(left);
    if (keys.length !== Object.keys(right).length) {
        return false;
    }
    for (let i: number = 0; i < keys.length; i++) {
        if (!hasOwn(right, keys[i as number]) || left[keys[i as number]] !== right[keys[i as number]]) {
            return false;
        }
    }
    return true;
}

/**
 * Finds the configuration of an environment.
 *
 * @param {PromptTemplateLike} prompt - The prompt.
 * @param {string} environment - The environment name.
 * @returns {PromptEnvironmentConfigLike} The configuration, or `null`.
 */
function configOf(prompt: PromptTemplateLike, environment: string): PromptEnvironmentConfigLike {
    const list: PromptEnvironmentConfigLike[] = prompt && prompt.environments ? prompt.environments : [];
    for (let i: number = 0; i < list.length; i++) {
        if (list[i as number] && list[i as number].environment === environment) {
            return list[i as number];
        }
    }
    return null;
}

/**
 * Returns the fields among `model`, `temperature`, `maxTokens` and `variableDefaults` whose values differ from the
 * baseline environment, in that order. The baseline never differs from itself, and nothing is compared unless both
 * environments have a configuration.
 *
 * @param {PromptTemplateLike} prompt - The prompt.
 * @param {string} environment - The environment name.
 * @param {string} baseline - The baseline environment, or `''` for the last of `protectedEnvironments`.
 * @param {string[]} protectedEnvironments - The protected environments, used when `baseline` is empty.
 * @returns {PromptConfigField[]} The differing fields.
 */
export function configDrift(prompt: PromptTemplateLike, environment: string, baseline: string,
                            protectedEnvironments?: string[]): PromptConfigField[] {
    const list: string[] = protectedEnvironments || [];
    const base: string = baseline || (list.length ? list[list.length - 1] : '');
    const fields: PromptConfigField[] = [];
    if (!base || base === environment) {
        return fields;
    }
    const current: PromptEnvironmentConfigLike = configOf(prompt, environment);
    const reference: PromptEnvironmentConfigLike = configOf(prompt, base);
    if (!current || !reference) {
        return fields;
    }
    if (blank(current.modelId) !== blank(reference.modelId)) {
        fields.push('model');
    }
    if (blank(current.temperature) !== blank(reference.temperature)) {
        fields.push('temperature');
    }
    if (blank(current.maxTokens) !== blank(reference.maxTokens)) {
        fields.push('maxTokens');
    }
    if (!sameDefaults(current.variableDefaults, reference.variableDefaults)) {
        fields.push('variableDefaults');
    }
    return fields;
}

/**
 * Tells whether any of the values of a prompt text field contains the needle.
 *
 * @param {string[]} haystacks - The texts.
 * @param {string} needle - The lower-case needle.
 * @returns {boolean} The answer.
 */
function containsAny(haystacks: string[], needle: string): boolean {
    for (let i: number = 0; i < haystacks.length; i++) {
        if (typeof haystacks[i as number] === 'string' && haystacks[i as number].toLowerCase().indexOf(needle) !== -1) {
            return true;
        }
    }
    return false;
}

/**
 * Tells whether a prompt passes the search and the filter. The search is a case-insensitive phrase looked up in the
 * name, description, tags, owner name and the text of the latest version. Values within one filter field are OR-ed and
 * the fields are AND-ed. `mine` keeps the prompts the user owns or co-owns, and keeps none without a user id.
 *
 * @param {PromptTemplateLike} prompt - The prompt.
 * @param {string} searchText - The search text.
 * @param {PromptFilterLike} filter - The filter.
 * @param {string} currentUserId - The id of the current user.
 * @returns {boolean} The answer.
 */
export function matchPrompt(prompt: PromptTemplateLike, searchText: string, filter: PromptFilterLike, currentUserId: string): boolean {
    if (!prompt) {
        return false;
    }
    const f: PromptFilterLike = filter || {};
    const tags: string[] = prompt.tags || [];
    const needle: string = (searchText || '').trim().toLowerCase();
    if (needle) {
        const latest: number = versionIndex(prompt, latestVersionOf(prompt));
        const versions: PromptVersionLike[] = prompt.versions || [];
        const texts: string[] = [prompt.name, prompt.description, prompt.owner ? prompt.owner.name : '']
            .concat(tags, [latest === -1 ? '' : versions[latest as number].text]);
        if (!containsAny(texts, needle)) {
            return false;
        }
    }
    if (f.statuses && f.statuses.length && f.statuses.indexOf(normalizePromptStatus(prompt.status)) === -1) {
        return false;
    }
    if (f.owners && f.owners.length && !(prompt.owner && f.owners.indexOf(prompt.owner.id) !== -1)) {
        return false;
    }
    if (f.tags && f.tags.length) {
        let hit: boolean = false;
        for (let i: number = 0; i < tags.length; i++) {
            hit = hit || f.tags.indexOf(tags[i as number]) !== -1;
        }
        if (!hit) {
            return false;
        }
    }
    if (f.mine) {
        const mine: PromptRoles = roles(prompt, { id: currentUserId, name: '' }, null);
        if (!mine.owner && !mine.coOwner) {
            return false;
        }
    }
    return true;
}

/**
 * Converts a date or a timestamp to milliseconds; anything else is `0`.
 *
 * @param {Date | number} value - The value.
 * @returns {number} The time.
 */
function toTime(value: Date | number): number {
    const time: number = value instanceof Date ? value.getTime() : value as number;
    return typeof time === 'number' && isFinite(time) ? time : 0;
}

/**
 * Returns a sorted copy of the list; the list itself is not changed and equal items keep their order. `Updated`
 * puts the newest first, `Name` is A to Z ignoring case, and `Status` follows the lifecycle order (Draft first,
 * Deprecated last) and then the name. An unknown `sortBy` is `Updated`.
 *
 * @param {PromptTemplateLike[]} list - The prompts.
 * @param {PromptSortBy} sortBy - The order.
 * @returns {PromptTemplateLike[]} The sorted copy.
 */
export function sortPrompts(list: PromptTemplateLike[], sortBy: PromptSortBy): PromptTemplateLike[] {
    const named: (item: PromptTemplateLike) => string = (item: PromptTemplateLike): string => (item.name || '').toLowerCase();
    const byName: (a: PromptTemplateLike, b: PromptTemplateLike) => number = (a: PromptTemplateLike, b: PromptTemplateLike): number =>
        named(a) < named(b) ? -1 : (named(a) > named(b) ? 1 : 0);
    const compare: (a: PromptTemplateLike, b: PromptTemplateLike) => number =
        (a: PromptTemplateLike, b: PromptTemplateLike): number => {
            if (sortBy === 'Name') {
                return byName(a, b);
            }
            if (sortBy === 'Status') {
                const rank: number = STATUSES.indexOf(normalizePromptStatus(a.status)) - STATUSES.indexOf(normalizePromptStatus(b.status));
                return rank || byName(a, b);
            }
            return toTime(b.updatedAt) - toTime(a.updatedAt);
        };
    return (list || []).map((item: PromptTemplateLike, index: number): { item: PromptTemplateLike; index: number } =>
        ({ item: item, index: index }))
        .sort((a: { item: PromptTemplateLike; index: number }, b: { item: PromptTemplateLike; index: number }): number =>
            compare(a.item, b.item) || a.index - b.index)
        .map((entry: { item: PromptTemplateLike; index: number }): PromptTemplateLike => entry.item);
}
