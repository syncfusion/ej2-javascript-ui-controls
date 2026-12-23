import { RiskLevel } from '../common/status';
import { defineOwn, redactSecretsInText, DEFAULT_REDACTION_MASK } from '../common/redact';

/**
 * DOM-free core of the ApprovalCard primitive: its vocabulary and the pure rules for the Approve style, the receipt
 * text, validation, the redaction merge, the preview rows, the selected diff files and the expiry countdown.
 */

/**
 * State of an approval. The application owns it; the card never changes it.
 * ```props
 * Pending :- No decision has been recorded yet; the card shows its actions.
 * Approved :- The action was approved.
 * Rejected :- The action was rejected.
 * Expired :- The approval expired before a decision.
 * Cancelled :- The approval was withdrawn.
 * ```
 */
export type ApprovalCardState = 'Pending' | 'Approved' | 'Rejected' | 'Expired' | 'Cancelled';

/**
 * A decision raised by the card.
 * ```props
 * Approve :- Approve this action once.
 * Reject :- Reject the action.
 * AlwaysAllow :- Approve the action and similar future actions.
 * ```
 */
export type ApprovalCardDecision = 'Approve' | 'Reject' | 'AlwaysAllow';

/**
 * Built-in rendering of the execution preview.
 * ```props
 * None :- No preview.
 * Command :- `preview.command` as monospace text.
 * Json :- The redacted working arguments as a syntax-highlighted JSON block.
 * Text :- `preview.text` as pre-wrapped text.
 * Fields :- Label/value rows read from the arguments, then an optional body.
 * Diff :- A per-file line diff of the files linked to the selected items.
 * ```
 */
export type ApprovalPreviewType = 'None' | 'Command' | 'Json' | 'Text' | 'Fields' | 'Diff';

/**
 * Built-in editor of the edit view.
 * ```props
 * None :- Editing is turned off.
 * Json :- A JSON text editor for the arguments.
 * Fields :- A form built from `editableFields`.
 * Selection :- A check box per affected item.
 * ```
 */
export type ApprovalEditMode = 'None' | 'Json' | 'Fields' | 'Selection';

/**
 * Type of an editable field.
 * ```props
 * Text :- A single-line text box.
 * MultilineText :- A multi-line text area.
 * Number :- A numeric text box.
 * Boolean :- A switch.
 * ```
 */
export type ApprovalFieldType = 'Text' | 'MultilineText' | 'Number' | 'Boolean';

/**
 * The local view of a pending card, exposed as `data-view`.
 * ```props
 * review :- The default view with the preview and the decision buttons.
 * edit :- The editor replaces the preview.
 * reject :- The reason box replaces the decision buttons.
 * ```
 */
export type ApprovalCardView = 'review' | 'edit' | 'reject';

/**
 * Style of the Approve button.
 * ```props
 * primary :- The primary style.
 * danger :- The danger style, for High and Critical risk.
 * ```
 */
export type ApprovalVariant = 'primary' | 'danger';

/**
 * The part of a resolution that decides the receipt text.
 */
export interface ApprovalResolutionLike {
    /**
     * The recorded decision.
     */
    decision?: ApprovalCardDecision;
    /**
     * The rejection reason.
     */
    reason?: string;
    /**
     * Whether the action was approved with edits.
     */
    edited?: boolean;
}

/**
 * Result of `validateJson`.
 */
export interface ApprovalJsonResult {
    /**
     * `true` when the text is a JSON object or array.
     */
    ok: boolean;
    /**
     * The parsed value, or `null`.
     */
    value: object;
    /**
     * The parser message, or `'notObject'` for valid JSON that is not an object or array; empty when `ok`.
     */
    error: string;
}

/**
 * The part of an editable field that `validateFields` reads.
 */
export interface ApprovalFieldRule {
    /**
     * The argument key.
     */
    key?: string;
    /**
     * The field type.
     */
    type?: ApprovalFieldType;
    /**
     * Whether a value is required.
     */
    required?: boolean;
    /**
     * A RegExp source tested against a non-empty text value.
     */
    pattern?: string;
}

/**
 * The part of a preview that `previewFields` reads.
 */
export interface ApprovalPreviewLike {
    /**
     * The rows.
     */
    fields?: { label?: string; key?: string; value?: string }[];
}

/**
 * One label/value row of the `Fields` preview.
 */
export interface ApprovalPreviewRow {
    /**
     * The label.
     */
    label: string;
    /**
     * The value as text.
     */
    value: string;
}

/**
 * The part of a diff file that `filesForSelection` reads.
 */
export interface ApprovalDiffFileLike {
    /**
     * The id of the affected item the file belongs to; empty for a file that is always shown.
     */
    itemId?: string;
}

/**
 * Result of `countdown`.
 */
export interface ApprovalCountdown {
    /**
     * Milliseconds left, never negative.
     */
    remainingMs: number;
    /**
     * `m:ss`, or `h:mm:ss` when an hour or more remains.
     */
    text: string;
    /**
     * `true` when no time remains.
     */
    expired: boolean;
}

const STATES: string[] = ['Pending', 'Approved', 'Rejected', 'Expired', 'Cancelled'];
const RISKS: string[] = ['Low', 'Medium', 'High', 'Critical'];
const PREVIEW_TYPES: string[] = ['None', 'Command', 'Json', 'Text', 'Fields', 'Diff'];
const EDIT_MODES: string[] = ['None', 'Json', 'Fields', 'Selection'];
const MAX_DEPTH: number = 20;

/**
 * Returns a known state, or `'Pending'` for an unknown value.
 *
 * @param {ApprovalCardState} state - The value.
 * @returns {ApprovalCardState} The state.
 */
export function normalizeApprovalState(state: ApprovalCardState): ApprovalCardState {
    return STATES.indexOf(state) !== -1 ? state : 'Pending';
}

/**
 * Returns a known risk level, or `null` for an unset or unknown value.
 *
 * @param {RiskLevel} risk - The value.
 * @returns {RiskLevel} The risk level, or `null`.
 */
export function normalizeRisk(risk: RiskLevel): RiskLevel {
    return RISKS.indexOf(risk) !== -1 ? risk : null;
}

/**
 * Returns a known preview type, or `'Json'` for an unknown value.
 *
 * @param {ApprovalPreviewType} type - The value.
 * @returns {ApprovalPreviewType} The preview type.
 */
export function normalizePreviewType(type: ApprovalPreviewType): ApprovalPreviewType {
    return PREVIEW_TYPES.indexOf(type) !== -1 ? type : 'Json';
}

/**
 * Returns a known edit mode, or `'Json'` for an unknown value.
 *
 * @param {ApprovalEditMode} mode - The value.
 * @returns {ApprovalEditMode} The edit mode.
 */
export function normalizeEditMode(mode: ApprovalEditMode): ApprovalEditMode {
    return EDIT_MODES.indexOf(mode) !== -1 ? mode : 'Json';
}

/**
 * Returns the style of the Approve button.
 *
 * @param {RiskLevel} risk - The risk level.
 * @returns {ApprovalVariant} `'danger'` for High and Critical, otherwise `'primary'`.
 */
export function approveVariant(risk: RiskLevel): ApprovalVariant {
    return risk === 'High' || risk === 'Critical' ? 'danger' : 'primary';
}

/**
 * Returns the receipt text of a resolved state, in this order: `resolvedText[state]`; for `Approved` "Always allowed"
 * (`AlwaysAllow` decision), "Approved with edits" (`edited`) or "Approved"; for `Rejected` "Rejected: {reason}" or
 * "Rejected"; "Expired"; "Cancelled". `Pending` has no receipt.
 *
 * @param {ApprovalCardState} state - The state.
 * @param {ApprovalResolutionLike} resolution - The resolution.
 * @param {Object} resolvedText - Custom texts by state, or null.
 * @param {Function} t - Localizes a key (`approved`, `alwaysAllowed`, `approvedWithEdits`, `rejected`, `rejectedReason`,
 * `expired`, `cancelled`).
 * @returns {string} The receipt text, or an empty string for `Pending`.
 */
export function receiptText(state: ApprovalCardState, resolution: ApprovalResolutionLike, resolvedText: { [state: string]: string },
                            t: (key: string) => string): string {
    const current: ApprovalCardState = normalizeApprovalState(state);
    if (current === 'Pending') {
        return '';
    }
    if (resolvedText && typeof resolvedText === 'object' && Object.prototype.hasOwnProperty.call(resolvedText, current) &&
        typeof resolvedText[current as string] === 'string' && resolvedText[current as string]) {
        return resolvedText[current as string];
    }
    const result: ApprovalResolutionLike = resolution || {};
    switch (current) {
    case 'Approved':
        if (result.decision === 'AlwaysAllow') {
            return t('alwaysAllowed');
        }
        return t(result.edited ? 'approvedWithEdits' : 'approved');
    case 'Rejected':
        return result.reason ? t('rejectedReason').split('{0}').join(result.reason) : t('rejected');
    case 'Expired':
        return t('expired');
    default:
        return t('cancelled');
    }
}

/**
 * Parses the text of the JSON editor. Only a JSON object or array is accepted.
 *
 * @param {string} text - The text.
 * @returns {ApprovalJsonResult} `{ ok, value, error }`.
 */
export function validateJson(text: string): ApprovalJsonResult {
    let value: unknown;
    try {
        value = JSON.parse(String(text == null ? '' : text));
    } catch (e) {
        return { ok: false, value: null, error: (e as Error).message || 'invalid' };
    }
    if (value === null || typeof value !== 'object') {
        return { ok: false, value: null, error: 'notObject' };
    }
    return { ok: true, value: value as object, error: '' };
}

/**
 * Validates the values of the Fields editor. A required field needs a non-empty value (a Boolean field never fails
 * `required`); a non-empty text value must match `pattern`; a Number value must be a finite number.
 *
 * @param {ApprovalFieldRule[]} fields - The editable fields.
 * @param {Object} values - The values by key.
 * @returns {Object} The error keys (`fieldRequired`, `fieldPattern`) by field key; empty when every value is valid.
 */
export function validateFields(fields: ApprovalFieldRule[], values: { [key: string]: unknown }): { [key: string]: string } {
    const errors: { [key: string]: string } = {};
    const source: { [key: string]: unknown } = values || {};
    for (const field of fields || []) {
        if (!field || !field.key) {
            continue;
        }
        const value: unknown = Object.prototype.hasOwnProperty.call(source, field.key) ? source[field.key as string] : undefined;
        const empty: boolean = value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
        if (field.type === 'Boolean') {
            continue;
        }
        if (empty) {
            if (field.required) {
                errors[field.key as string] = 'fieldRequired';
            }
            continue;
        }
        if (field.type === 'Number') {
            const numeric: number = typeof value === 'number' ? value : Number(value);
            if (!isFinite(numeric)) {
                errors[field.key as string] = 'fieldPattern';
            }
            continue;
        }
        if (field.pattern && !testPattern(field.pattern, String(value))) {
            errors[field.key as string] = 'fieldPattern';
        }
    }
    return errors;
}

/**
 * Tests a RegExp source; an invalid pattern never fails a value.
 *
 * @param {string} pattern - The RegExp source.
 * @param {string} value - The value.
 * @returns {boolean} The match.
 */
function testPattern(pattern: string, value: string): boolean {
    let regex: RegExp;
    try {
        // eslint-disable-next-line security/detect-non-literal-regexp
        regex = new RegExp(pattern);
    } catch (e) {
        return true;
    }
    return regex.test(value);
}

/**
 * Tells whether a selection keeps at least one item.
 *
 * @param {string[]} ids - The selected ids.
 * @returns {boolean} `true` when at least one id is selected.
 */
export function validateSelection(ids: string[]): boolean {
    return Array.isArray(ids) && ids.length > 0;
}

/**
 * Restores masked values: returns a copy of `edited` in which every leaf the user left masked takes the value at the
 * same path in `original`. A leaf is masked when it equals `mask`, or when it is a string that equals the original
 * string with its secrets masked. A value the user typed over the mask is kept as typed; new keys are kept.
 *
 * @param {Object} original - The real values.
 * @param {Object} edited - The edited (possibly masked) values.
 * @param {string} mask - The redaction mask; `••••••` when empty.
 * @returns {Object} The merged copy.
 */
export function mergeRedacted(original: unknown, edited: unknown, mask?: string): unknown {
    return merge(original, edited, typeof mask === 'string' && mask ? mask : DEFAULT_REDACTION_MASK, 0);
}

/**
 * Merges one value (see `mergeRedacted`).
 *
 * @param {Object} original - The real value at this path, or undefined.
 * @param {Object} edited - The edited value at this path.
 * @param {string} mask - The mask.
 * @param {number} depth - The nesting depth.
 * @returns {Object} The merged value.
 */
function merge(original: unknown, edited: unknown, mask: string, depth: number): unknown {
    if (typeof edited === 'string') {
        if (original !== undefined && edited.indexOf(mask) !== -1 &&
            (edited === mask || (typeof original === 'string' && redactSecretsInText(original, mask) === edited))) {
            return cloneData(original);
        }
        return edited;
    }
    if (edited === null || typeof edited !== 'object' || depth >= MAX_DEPTH) {
        return edited;
    }
    const source: object = original !== null && typeof original === 'object' ? original as object : null;
    if (Array.isArray(edited)) {
        const list: unknown[] = Array.isArray(source) ? source as unknown[] : null;
        return edited.map((item: unknown, index: number): unknown =>
            merge(list && index < list.length ? list[index as number] : undefined, item, mask, depth + 1));
    }
    const out: { [key: string]: unknown } = {};
    const from: { [key: string]: unknown } = edited as { [key: string]: unknown };
    const base: { [key: string]: unknown } = source && !Array.isArray(source) ? source as { [key: string]: unknown } : null;
    for (const key of Object.keys(from)) {
        const previous: unknown = base && Object.prototype.hasOwnProperty.call(base, key) ? base[key as string] : undefined;
        defineOwn(out, key, merge(previous, from[key as string], mask, depth + 1));
    }
    return out;
}

/**
 * Returns a deep copy of plain data (objects, arrays and primitives). Dates are copied, cycles become `null`.
 *
 * @param {Object} value - The value.
 * @returns {Object} The copy.
 */
export function cloneData(value: unknown): unknown {
    return copyData(value, []);
}

/**
 * Copies one value (see `cloneData`).
 *
 * @param {Object} value - The value.
 * @param {object[]} ancestors - The containers on the current path.
 * @returns {Object} The copy.
 */
function copyData(value: unknown, ancestors: object[]): unknown {
    if (value === null || typeof value !== 'object') {
        return value;
    }
    if (value instanceof Date) {
        return new Date(value.getTime());
    }
    if (ancestors.indexOf(value as object) !== -1 || ancestors.length >= MAX_DEPTH) {
        return null;
    }
    ancestors.push(value as object);
    let result: unknown;
    if (Array.isArray(value)) {
        result = value.map((item: unknown): unknown => copyData(item, ancestors));
    } else {
        const out: { [key: string]: unknown } = {};
        const source: { [key: string]: unknown } = value as { [key: string]: unknown };
        for (const key of Object.keys(source)) {
            defineOwn(out, key, copyData(source[key as string], ancestors));
        }
        result = out;
    }
    ancestors.pop();
    return result;
}

/**
 * Converts an argument value to display text: a string as is, `null` or `undefined` as empty, an object as JSON.
 *
 * @param {Object} value - The value.
 * @returns {string} The text.
 */
export function valueText(value: unknown): string {
    if (value === null || value === undefined) {
        return '';
    }
    if (typeof value === 'object') {
        try {
            return JSON.stringify(value);
        } catch (e) {
            return '';
        }
    }
    return String(value);
}

/**
 * Returns the rows of the `Fields` preview: each field's label with `args[key]`, or its literal `value` when `key`
 * is empty.
 *
 * @param {ApprovalPreviewLike} preview - The preview.
 * @param {Object} args - The (redacted) arguments.
 * @returns {ApprovalPreviewRow[]} The rows.
 */
export function previewFields(preview: ApprovalPreviewLike, args: object): ApprovalPreviewRow[] {
    const rows: ApprovalPreviewRow[] = [];
    const source: { [key: string]: unknown } = args && typeof args === 'object' ? args as { [key: string]: unknown } : {};
    for (const field of (preview && preview.fields) || []) {
        if (!field) {
            continue;
        }
        const value: string = field.key ? valueText(Object.prototype.hasOwnProperty.call(source, field.key) ?
            source[field.key as string] : undefined) : valueText(field.value);
        rows.push({ label: field.label == null ? '' : String(field.label), value: value });
    }
    return rows;
}

/**
 * Returns the diff files to show: those whose `itemId` is selected, plus those with no `itemId`.
 *
 * @param {Object[]} files - The diff files.
 * @param {string[]} selectedItems - The selected item ids.
 * @returns {Object[]} The files to show.
 */
export function filesForSelection<T extends ApprovalDiffFileLike>(files: T[], selectedItems: string[]): T[] {
    const selected: string[] = selectedItems || [];
    return (files || []).filter((file: T): boolean => !!file && (!file.itemId || selected.indexOf(file.itemId) !== -1));
}

/**
 * Returns the time left until `expiresAt`.
 *
 * @param {number} expiresAt - The expiry in epoch milliseconds.
 * @param {number} now - The current time in epoch milliseconds.
 * @returns {ApprovalCountdown} `{ remainingMs, text, expired }`.
 */
export function countdown(expiresAt: number, now: number): ApprovalCountdown {
    const remainingMs: number = Math.max(0, (Number(expiresAt) || 0) - (Number(now) || 0));
    const total: number = Math.ceil(remainingMs / 1000);
    const hours: number = Math.floor(total / 3600);
    const minutes: number = Math.floor((total % 3600) / 60);
    const seconds: number = total % 60;
    const text: string = hours >= 1 ? hours + ':' + pad(minutes) + ':' + pad(seconds) : Math.floor(total / 60) + ':' + pad(seconds);
    return { remainingMs: remainingMs, text: text, expired: remainingMs <= 0 };
}

/**
 * Pads a number to two digits.
 *
 * @param {number} value - The number.
 * @returns {string} The padded text.
 */
function pad(value: number): string {
    return value < 10 ? '0' + value : String(value);
}
