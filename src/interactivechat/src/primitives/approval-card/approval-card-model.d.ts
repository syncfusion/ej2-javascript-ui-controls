import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Complex, Collection, ChildProperty } from '@syncfusion/ej2-base';import { EventHandler, getUniqueID, Internationalization } from '@syncfusion/ej2-base';import { Button, CheckBox, Switch } from '@syncfusion/ej2-buttons';import { TextBox, TextArea, NumericTextBox } from '@syncfusion/ej2-inputs';import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';import { RiskLevel } from '../common/status';import { RedactionSettings, redactValue, redactSecretsInText, DEFAULT_REDACTION_MASK } from '../common/redact';import { renderJson } from '../common/json-view';import { renderDiff, DiffFile } from '../common/diff';import { renderIcon, PrimitiveIconName } from '../common/icons';import { createSafeLink } from '../common/url';import { ApprovalCardState, ApprovalCardDecision, ApprovalPreviewType, ApprovalEditMode, ApprovalFieldType, ApprovalCardView } from './core';import { normalizeApprovalState, normalizeRisk, normalizePreviewType, normalizeEditMode, approveVariant, receiptText } from './core';import { validateJson, validateFields, validateSelection, mergeRedacted, cloneData, valueText, previewFields, filesForSelection } from './core';import { countdown, ApprovalCountdown, ApprovalPreviewRow } from './core';
import {ApprovalDecisionEventArgs,ApprovalEditEventArgs,ApprovalExpireEventArgs} from "./approval-card";
import {PrimitiveBaseModel} from "../common/base-model";

/**
 * Interface for a class ApprovalAffectedItem
 */
export interface ApprovalAffectedItemModel {

    /**
     * The item id, used by the selection, `selectedItems` and `ApprovalDiffFile.itemId`. When empty, `label` is used.
     *
     * @default ''
     */
    id?: string;

    /**
     * The item label, shown as text.
     *
     * @default ''
     */
    label?: string;

    /**
     * An optional description, shown as text after the label.
     *
     * @default ''
     */
    description?: string;

    /**
     * CSS classes of the item icon. Empty uses `itemIconCss`, then the built-in file icon.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * An optional link. It is rendered as a link only when it is an `http:`, `https:`, `mailto:` or relative URL.
     *
     * @default ''
     */
    url?: string;

}

/**
 * Interface for a class ApprovalPreviewField
 */
export interface ApprovalPreviewFieldModel {

    /**
     * The row label.
     *
     * @default ''
     */
    label?: string;

    /**
     * The argument key whose (redacted, edited) value is shown.
     *
     * @default ''
     */
    key?: string;

    /**
     * A literal value, shown when `key` is empty.
     *
     * @default ''
     */
    value?: string;

}

/**
 * Interface for a class ApprovalDiffFile
 */
export interface ApprovalDiffFileModel {

    /**
     * The id of the affected item the file belongs to. The file is shown only while that item is selected; a file
     * with no `itemId` is always shown.
     *
     * @default ''
     */
    itemId?: string;

    /**
     * The file path, shown in the file header.
     *
     * @default ''
     */
    path?: string;

    /**
     * The current text.
     *
     * @default ''
     */
    before?: string;

    /**
     * The text after the action.
     *
     * @default ''
     */
    after?: string;

}

/**
 * Interface for a class ApprovalPreview
 */
export interface ApprovalPreviewModel {

    /**
     * The preview type.
     *
     * @isenumeration true
     * @default 'Json'
     * @asptype ApprovalPreviewType
     */
    type?: ApprovalPreviewType;

    /**
     * The command of the `Command` preview, shown as monospace text.
     *
     * @default ''
     */
    command?: string;

    /**
     * The text of the `Text` preview, shown as pre-wrapped text.
     *
     * @default ''
     */
    text?: string;

    /**
     * The rows of the `Fields` preview.
     *
     * @default []
     */
    fields?: ApprovalPreviewFieldModel[];

    /**
     * The argument key shown as the body of the `Fields` preview.
     *
     * @default ''
     */
    bodyKey?: string;

    /**
     * The files of the `Diff` preview.
     *
     * @default []
     */
    files?: ApprovalDiffFileModel[];

}

/**
 * Interface for a class ApprovalEditField
 */
export interface ApprovalEditFieldModel {

    /**
     * The argument key.
     *
     * @default ''
     */
    key?: string;

    /**
     * The field label; the key is used when empty.
     *
     * @default ''
     */
    label?: string;

    /**
     * The field type.
     *
     * @isenumeration true
     * @default 'Text'
     * @asptype ApprovalFieldType
     */
    type?: ApprovalFieldType;

    /**
     * Whether a value is required.
     *
     * @default false
     */
    required?: boolean;

    /**
     * A RegExp source a non-empty text value must match, checked on Apply.
     *
     * @default ''
     */
    pattern?: string;

    /**
     * The placeholder text.
     *
     * @default ''
     */
    placeholder?: string;

}

/**
 * Interface for a class ApprovalResolution
 */
export interface ApprovalResolutionModel {

    /**
     * The recorded decision.
     *
     * @isenumeration true
     * @default null
     * @asptype ApprovalCardDecision
     */
    decision?: ApprovalCardDecision;

    /**
     * Who decided, shown as "by {by}".
     *
     * @default ''
     */
    by?: string;

    /**
     * When the decision was made, in epoch milliseconds.
     *
     * @default null
     */
    at?: number;

    /**
     * The rejection reason, shown as "Rejected: {reason}".
     *
     * @default ''
     */
    reason?: string;

    /**
     * Whether the action was approved with edits.
     *
     * @default false
     */
    edited?: boolean;

}

/**
 * Interface for a class ApprovalCardPrimitive
 */
export interface ApprovalCardPrimitiveModel extends PrimitiveBaseModel{

    /**
     * The proposed action, shown as the card title.
     *
     * @default ''
     */
    title?: string;

    /**
     * A secondary line under the title.
     *
     * @default ''
     */
    subtitle?: string;

    /**
     * CSS classes of the header icon. Empty shows the built-in shield.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * The risk level, shown as a badge and as `data-risk`. `null` shows no badge.
     *
     * @isenumeration true
     * @default null
     * @asptype RiskLevel
     */
    risk?: RiskLevel;

    /**
     * Why the agent wants the action, shown as text under a "Why" label.
     *
     * @default ''
     */
    reason?: string;

    /**
     * The records or resources the action affects.
     *
     * @default []
     */
    affectedItems?: ApprovalAffectedItemModel[];

    /**
     * The number of affected items shown before the "+N more" button.
     *
     * @default 5
     */
    maxVisibleItems?: number;

    /**
     * The action arguments. The DOM, templates and the JSON editor only show a redacted copy; events carry real values.
     *
     * @default null
     */
    args?: object;

    /**
     * The execution preview: its type and content.
     *
     * @default {}
     */
    preview?: ApprovalPreviewModel;

    /**
     * The built-in editor of the Edit button. `None` hides the Edit button.
     *
     * @isenumeration true
     * @default 'Json'
     * @asptype ApprovalEditMode
     */
    editMode?: ApprovalEditMode;

    /**
     * The fields of the `Fields` editor.
     *
     * @default []
     */
    editableFields?: ApprovalEditFieldModel[];

    /**
     * The approval state. Set by the application; the card never changes it.
     *
     * @isenumeration true
     * @default 'Pending'
     * @asptype ApprovalCardState
     */
    state?: ApprovalCardState;

    /**
     * The recorded outcome (decision, by, at, reason, edited), shown on the receipt.
     *
     * @default {}
     */
    resolution?: ApprovalResolutionModel;

    /**
     * Whether a decision is being processed. The card sets it after an uncancelled `decision` event; it is cleared
     * when the application changes `state` or sets it to false. While busy, every action is disabled.
     *
     * @default false
     */
    busy?: boolean;

    /**
     * Shows the Always allow button.
     *
     * @default false
     */
    allowAlwaysAllow?: boolean;

    /**
     * Requires a reason before Confirm reject raises the `decision` event.
     *
     * @default false
     */
    requireRejectReason?: boolean;

    /**
     * The expiry in epoch milliseconds. While set and `Pending`, the header shows a countdown; at zero the card raises
     * `expire` once and disables its actions. `null` means no expiry.
     *
     * @default null
     */
    expiresAt?: number;

    /**
     * The Approve button label (for example 'Send'). Empty uses the localized text.
     *
     * @default ''
     */
    approveText?: string;

    /**
     * The Reject button label. Empty uses the localized text.
     *
     * @default ''
     */
    rejectText?: string;

    /**
     * The Always allow button label. Empty uses the localized text.
     *
     * @default ''
     */
    alwaysAllowText?: string;

    /**
     * Receipt texts by state (for example `{ Approved: 'Sent' }`). A state that is not listed uses the built-in text.
     *
     * @default null
     */
    resolvedText?: { [state: string]: string };

    /**
     * Redaction applied to `args` before they reach the DOM, templates and the JSON editor. When `null`, the default
     * key matcher and mask are used.
     *
     * @default null
     */
    redactionSettings?: RedactionSettings;

    /**
     * Shows the "Why" line.
     *
     * @default true
     */
    showReason?: boolean;

    /**
     * Shows the affected items.
     *
     * @default true
     */
    showAffectedItems?: boolean;

    /**
     * Shows the execution preview.
     *
     * @default true
     */
    showPreview?: boolean;

    /**
     * Shows "by {by} · {time}" on the receipt.
     *
     * @default true
     */
    showResolution?: boolean;

    /**
     * CSS classes of the Edit button icon. Empty shows the built-in pencil.
     *
     * @default ''
     */
    editIconCss?: string;

    /**
     * CSS classes of the affected item icons. Empty shows the built-in file icon.
     *
     * @default ''
     */
    itemIconCss?: string;

    /**
     * CSS classes of the receipt icon by state (for example `{ Approved: 'e-icons e-check' }`). A state that is not
     * listed shows its built-in icon.
     *
     * @default null
     */
    stateIconCss?: { [state: string]: string };

    /**
     * Template of the header content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    headerTemplate?: string | Function;

    /**
     * Template of each affected item. Receives `{ data, state, actions }` with one item as `data`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    affectedItemTemplate?: string | Function;

    /**
     * Template of the preview content. Receives `{ data, state, actions }` with the redacted arguments.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    previewTemplate?: string | Function;

    /**
     * Template of the editor content. `actions.apply(args, selectedItems)` applies without validation and
     * `actions.cancelEdit()` discards.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    editTemplate?: string | Function;

    /**
     * Template of the receipt content of a resolved card.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    resolvedTemplate?: string | Function;

    /**
     * Template of the actions content of a pending card (instead of the built-in buttons). Its actions raise the same
     * events as the buttons.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    footerTemplate?: string | Function;

    /**
     * Triggers when the control is rendered.
     *
     * @event created
     */
    created?: EmitType<Object>;

    /**
     * Triggers when Approve, Always allow or Confirm reject is used. The card does not change `state`.
     *
     * @event decision
     */
    decision?: EmitType<ApprovalDecisionEventArgs>;

    /**
     * Triggers before the editor opens, applies valid changes, or discards the draft.
     *
     * @event edit
     */
    edit?: EmitType<ApprovalEditEventArgs>;

    /**
     * Triggers once when `expiresAt` is reached while the card is pending.
     *
     * @event expire
     */
    expire?: EmitType<ApprovalExpireEventArgs>;

}