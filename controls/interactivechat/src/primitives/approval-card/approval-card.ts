// eslint-disable-next-line @typescript-eslint/triple-slash-reference
///<reference path='../common/base-model.d.ts'/>
import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Complex, Collection, ChildProperty } from '@syncfusion/ej2-base';
import { EventHandler, getUniqueID, Internationalization } from '@syncfusion/ej2-base';
import { Button, CheckBox, Switch } from '@syncfusion/ej2-buttons';
import { TextBox, TextArea, NumericTextBox } from '@syncfusion/ej2-inputs';
import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';
import { RiskLevel } from '../common/status';
import { RedactionSettings, redactValue, redactSecretsInText, DEFAULT_REDACTION_MASK } from '../common/redact';
import { renderJson } from '../common/json-view';
import { renderDiff, DiffFile } from '../common/diff';
import { renderIcon, PrimitiveIconName } from '../common/icons';
import { createSafeLink } from '../common/url';
import { ApprovalCardState, ApprovalCardDecision, ApprovalPreviewType, ApprovalEditMode, ApprovalFieldType, ApprovalCardView } from './core';
import { normalizeApprovalState, normalizeRisk, normalizePreviewType, normalizeEditMode, approveVariant, receiptText } from './core';
import { validateJson, validateFields, validateSelection, mergeRedacted, cloneData, valueText, previewFields, filesForSelection } from './core';
import { countdown, ApprovalCountdown, ApprovalPreviewRow } from './core';
import { ApprovalCardPrimitiveModel, ApprovalAffectedItemModel, ApprovalPreviewModel, ApprovalPreviewFieldModel } from './approval-card-model';
import { ApprovalDiffFileModel, ApprovalEditFieldModel, ApprovalResolutionModel } from './approval-card-model';

/**
 * Arguments of the `decision` event, raised when Approve, Always allow or Confirm reject is used.
 */
export interface ApprovalDecisionEventArgs {
    /**
     * The decision.
     */
    decision: ApprovalCardDecision;
    /**
     * The final arguments with real values: the working copy, with every value the user left masked restored.
     */
    args: object;
    /**
     * `true` when the user applied an edit.
     */
    edited: boolean;
    /**
     * The ids of the selected affected items.
     */
    selectedItems: string[];
    /**
     * The trimmed rejection reason; empty for Approve and Always allow.
     */
    reason: string;
    /**
     * Set to `true` to cancel: the card then stays in its current view with its actions enabled. Otherwise the card
     * becomes `busy` until the application changes `state` or sets `busy` to false.
     */
    cancel: boolean;
}

/**
 * Arguments of the `edit` event, raised when the editor opens, applies or cancels.
 */
export interface ApprovalEditEventArgs {
    /**
     * `Start` before the editor opens, `Apply` before valid changes are applied, `Cancel` before the draft is discarded.
     */
    action: 'Start' | 'Apply' | 'Cancel';
    /**
     * The arguments with real values: the current working copy, or for `Apply` the new one.
     */
    args: object;
    /**
     * The selected item ids: the current selection, or for `Apply` the new one.
     */
    selectedItems: string[];
    /**
     * Set to `true` to keep the current view.
     */
    cancel: boolean;
}

/**
 * Arguments of the `expire` event.
 */
export interface ApprovalExpireEventArgs {
    /**
     * The expiry in epoch milliseconds.
     */
    expiresAt: number;
}

/**
 * A record or resource the action affects.
 */
export class ApprovalAffectedItem extends ChildProperty<ApprovalAffectedItem> {
    /**
     * The item id, used by the selection, `selectedItems` and `ApprovalDiffFile.itemId`. When empty, `label` is used.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * The item label, shown as text.
     *
     * @default ''
     */
    @Property('')
    public label: string;

    /**
     * An optional description, shown as text after the label.
     *
     * @default ''
     */
    @Property('')
    public description: string;

    /**
     * CSS classes of the item icon. Empty uses `itemIconCss`, then the built-in file icon.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * An optional link. It is rendered as a link only when it is an `http:`, `https:`, `mailto:` or relative URL.
     *
     * @default ''
     */
    @Property('')
    public url: string;
}

/**
 * One label/value row of the `Fields` preview.
 */
export class ApprovalPreviewField extends ChildProperty<ApprovalPreviewField> {
    /**
     * The row label.
     *
     * @default ''
     */
    @Property('')
    public label: string;

    /**
     * The argument key whose (redacted, edited) value is shown.
     *
     * @default ''
     */
    @Property('')
    public key: string;

    /**
     * A literal value, shown when `key` is empty.
     *
     * @default ''
     */
    @Property('')
    public value: string;
}

/**
 * One file of the `Diff` preview.
 */
export class ApprovalDiffFile extends ChildProperty<ApprovalDiffFile> {
    /**
     * The id of the affected item the file belongs to. The file is shown only while that item is selected; a file
     * with no `itemId` is always shown.
     *
     * @default ''
     */
    @Property('')
    public itemId: string;

    /**
     * The file path, shown in the file header.
     *
     * @default ''
     */
    @Property('')
    public path: string;

    /**
     * The current text.
     *
     * @default ''
     */
    @Property('')
    public before: string;

    /**
     * The text after the action.
     *
     * @default ''
     */
    @Property('')
    public after: string;
}

/**
 * The execution preview.
 */
export class ApprovalPreview extends ChildProperty<ApprovalPreview> {
    /**
     * The preview type.
     *
     * @isenumeration true
     * @default 'Json'
     * @asptype ApprovalPreviewType
     */
    @Property('Json')
    public type: ApprovalPreviewType;

    /**
     * The command of the `Command` preview, shown as monospace text.
     *
     * @default ''
     */
    @Property('')
    public command: string;

    /**
     * The text of the `Text` preview, shown as pre-wrapped text.
     *
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * The rows of the `Fields` preview.
     *
     * @default []
     */
    @Collection<ApprovalPreviewFieldModel>([], ApprovalPreviewField)
    public fields: ApprovalPreviewFieldModel[];

    /**
     * The argument key shown as the body of the `Fields` preview.
     *
     * @default ''
     */
    @Property('')
    public bodyKey: string;

    /**
     * The files of the `Diff` preview.
     *
     * @default []
     */
    @Collection<ApprovalDiffFileModel>([], ApprovalDiffFile)
    public files: ApprovalDiffFileModel[];
}

/**
 * One field of the `Fields` editor.
 */
export class ApprovalEditField extends ChildProperty<ApprovalEditField> {
    /**
     * The argument key.
     *
     * @default ''
     */
    @Property('')
    public key: string;

    /**
     * The field label; the key is used when empty.
     *
     * @default ''
     */
    @Property('')
    public label: string;

    /**
     * The field type.
     *
     * @isenumeration true
     * @default 'Text'
     * @asptype ApprovalFieldType
     */
    @Property('Text')
    public type: ApprovalFieldType;

    /**
     * Whether a value is required.
     *
     * @default false
     */
    @Property(false)
    public required: boolean;

    /**
     * A RegExp source a non-empty text value must match, checked on Apply.
     *
     * @default ''
     */
    @Property('')
    public pattern: string;

    /**
     * The placeholder text.
     *
     * @default ''
     */
    @Property('')
    public placeholder: string;
}

/**
 * The recorded outcome of a resolved approval, set by the application.
 */
export class ApprovalResolution extends ChildProperty<ApprovalResolution> {
    /**
     * The recorded decision.
     *
     * @isenumeration true
     * @default null
     * @asptype ApprovalCardDecision
     */
    @Property(null)
    public decision: ApprovalCardDecision;

    /**
     * Who decided, shown as "by {by}".
     *
     * @default ''
     */
    @Property('')
    public by: string;

    /**
     * When the decision was made, in epoch milliseconds.
     *
     * @default null
     */
    @Property(null)
    public at: number;

    /**
     * The rejection reason, shown as "Rejected: {reason}".
     *
     * @default ''
     */
    @Property('')
    public reason: string;

    /**
     * Whether the action was approved with edits.
     *
     * @default false
     */
    @Property(false)
    public edited: boolean;
}

// Regions in update order.
const ALL_REGIONS: string[] = ['state', 'aria', 'header', 'reason', 'affects', 'preview', 'editor', 'reject', 'actions', 'receipt', 'timer'];
const VIEW_REGIONS: string[] = ['state', 'preview', 'editor', 'reject', 'actions'];

// The regions each property affects (design A-4).
const PROP_REGIONS: { [prop: string]: string[] } = {
    title: ['aria', 'header'],
    subtitle: ['header'],
    iconCss: ['header'],
    risk: ['state', 'aria', 'header', 'actions'],
    reason: ['aria', 'reason'],
    showReason: ['aria', 'reason'],
    affectedItems: ['affects', 'preview', 'editor', 'actions'],
    maxVisibleItems: ['affects'],
    itemIconCss: ['affects'],
    showAffectedItems: ['affects'],
    affectedItemTemplate: ['affects'],
    args: ['preview', 'editor'],
    preview: ['preview'],
    showPreview: ['preview'],
    previewTemplate: ['preview'],
    redactionSettings: ['preview', 'editor'],
    editMode: ['state', 'preview', 'editor', 'actions'],
    editableFields: ['editor'],
    editTemplate: ['editor', 'actions'],
    state: ['state', 'aria', 'header', 'preview', 'editor', 'reject', 'actions', 'receipt', 'timer'],
    resolution: ['receipt'],
    resolvedText: ['receipt'],
    stateIconCss: ['receipt'],
    showResolution: ['receipt'],
    resolvedTemplate: ['receipt'],
    busy: ['state', 'actions'],
    allowAlwaysAllow: ['actions'],
    requireRejectReason: ['reject'],
    approveText: ['actions'],
    rejectText: ['actions'],
    alwaysAllowText: ['actions'],
    editIconCss: ['actions'],
    expiresAt: ['state', 'header', 'actions', 'timer'],
    headerTemplate: ['aria', 'header', 'timer'],
    footerTemplate: ['actions'],
    enableRtl: ['affects', 'editor', 'reject', 'actions'],
    locale: ['aria', 'header', 'reason', 'affects', 'preview', 'editor', 'reject', 'actions', 'receipt']
};

// Properties that discard the draft of an open editor.
const DRAFT_RESET_PROPS: string[] = ['args', 'affectedItems', 'editableFields', 'editMode', 'redactionSettings', 'editTemplate'];

// Properties in the template context ({ data, state }): a change re-renders every templated region.
const TEMPLATE_DATA_PROPS: string[] = ['title', 'subtitle', 'risk', 'reason', 'affectedItems', 'args', 'preview', 'resolution', 'state', 'busy',
    'redactionSettings', 'expiresAt'];

// The template property of each region.
const REGION_TEMPLATES: { [region: string]: string } = {
    header: 'headerTemplate',
    affects: 'affectedItemTemplate',
    preview: 'previewTemplate',
    editor: 'editTemplate',
    receipt: 'resolvedTemplate',
    actions: 'footerTemplate'
};

const STATE_ICONS: { [state: string]: PrimitiveIconName } = {
    Approved: 'check',
    Rejected: 'cancel',
    Expired: 'clock',
    Cancelled: 'status-cancelled'
};

// Root attributes the card sets; destroy() restores the values the host had.
const ROOT_ATTRIBUTES: string[] = ['role', 'aria-label', 'aria-labelledby', 'aria-describedby', 'aria-busy'];

interface CardButton {
    group: string;
    button: Button;
    element: HTMLElement;
    label: Text;
    handler: () => void;
}

interface CardButtonSpec {
    className: string;
    label: string;
    variant: 'primary' | 'danger' | 'outline' | 'flat';
    handler: () => void;
    iconCss?: string;
    iconName?: PrimitiveIconName;
}

interface CardControl {
    destroy: () => void;
    setEnabled: (enabled: boolean) => void;
}

interface FieldEditor {
    field: ApprovalEditFieldModel;
    secret: boolean;
    input: HTMLElement;
    error: HTMLElement;
    read: () => unknown;
}

interface EditorDraft {
    json?: string;
    values?: { [key: string]: unknown };
    selection?: string[];
}

/**
 * The ApprovalCard primitive asks a person to approve an action with side effects. It shows the proposed action, why
 * the agent wants it, the affected records, the risk and an execution preview, and offers Approve, Reject (with an
 * optional reason), Edit and an opt-in Always allow. It is a controlled control: the application owns `state` and
 * `resolution`, and every decision only raises a cancelable `decision` event.
 * ```html
 * <div id="approval"></div>
 * ```
 * ```typescript
 * <script>
 *   var card = new ApprovalCardPrimitive({ title: 'Delete conversations', risk: 'High', args: { ids: [1, 2] } });
 *   card.appendTo('#approval');
 * </script>
 * ```
 */
@NotifyPropertyChanges
export class ApprovalCardPrimitive extends PrimitiveBase implements INotifyPropertyChanged {
    /**
     * The proposed action, shown as the card title.
     *
     * @default ''
     */
    @Property('')
    public title: string;

    /**
     * A secondary line under the title.
     *
     * @default ''
     */
    @Property('')
    public subtitle: string;

    /**
     * CSS classes of the header icon. Empty shows the built-in shield.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * The risk level, shown as a badge and as `data-risk`. `null` shows no badge.
     *
     * @isenumeration true
     * @default null
     * @asptype RiskLevel
     */
    @Property(null)
    public risk: RiskLevel;

    /**
     * Why the agent wants the action, shown as text under a "Why" label.
     *
     * @default ''
     */
    @Property('')
    public reason: string;

    /**
     * The records or resources the action affects.
     *
     * @default []
     */
    @Collection<ApprovalAffectedItemModel>([], ApprovalAffectedItem)
    public affectedItems: ApprovalAffectedItemModel[];

    /**
     * The number of affected items shown before the "+N more" button.
     *
     * @default 5
     */
    @Property(5)
    public maxVisibleItems: number;

    /**
     * The action arguments. The DOM, templates and the JSON editor only show a redacted copy; events carry real values.
     *
     * @default null
     */
    @Property(null)
    public args: object;

    /**
     * The execution preview: its type and content.
     *
     * @default {}
     */
    @Complex<ApprovalPreviewModel>({}, ApprovalPreview)
    public preview: ApprovalPreviewModel;

    /**
     * The built-in editor of the Edit button. `None` hides the Edit button.
     *
     * @isenumeration true
     * @default 'Json'
     * @asptype ApprovalEditMode
     */
    @Property('Json')
    public editMode: ApprovalEditMode;

    /**
     * The fields of the `Fields` editor.
     *
     * @default []
     */
    @Collection<ApprovalEditFieldModel>([], ApprovalEditField)
    public editableFields: ApprovalEditFieldModel[];

    /**
     * The approval state. Set by the application; the card never changes it.
     *
     * @isenumeration true
     * @default 'Pending'
     * @asptype ApprovalCardState
     */
    @Property('Pending')
    public state: ApprovalCardState;

    /**
     * The recorded outcome (decision, by, at, reason, edited), shown on the receipt.
     *
     * @default {}
     */
    @Complex<ApprovalResolutionModel>({}, ApprovalResolution)
    public resolution: ApprovalResolutionModel;

    /**
     * Whether a decision is being processed. The card sets it after an uncancelled `decision` event; it is cleared
     * when the application changes `state` or sets it to false. While busy, every action is disabled.
     *
     * @default false
     */
    @Property(false)
    public busy: boolean;

    /**
     * Shows the Always allow button.
     *
     * @default false
     */
    @Property(false)
    public allowAlwaysAllow: boolean;

    /**
     * Requires a reason before Confirm reject raises the `decision` event.
     *
     * @default false
     */
    @Property(false)
    public requireRejectReason: boolean;

    /**
     * The expiry in epoch milliseconds. While set and `Pending`, the header shows a countdown; at zero the card raises
     * `expire` once and disables its actions. `null` means no expiry.
     *
     * @default null
     */
    @Property(null)
    public expiresAt: number;

    /**
     * The Approve button label (for example 'Send'). Empty uses the localized text.
     *
     * @default ''
     */
    @Property('')
    public approveText: string;

    /**
     * The Reject button label. Empty uses the localized text.
     *
     * @default ''
     */
    @Property('')
    public rejectText: string;

    /**
     * The Always allow button label. Empty uses the localized text.
     *
     * @default ''
     */
    @Property('')
    public alwaysAllowText: string;

    /**
     * Receipt texts by state (for example `{ Approved: 'Sent' }`). A state that is not listed uses the built-in text.
     *
     * @default null
     */
    @Property(null)
    public resolvedText: { [state: string]: string };

    /**
     * Redaction applied to `args` before they reach the DOM, templates and the JSON editor. When `null`, the default
     * key matcher and mask are used.
     *
     * @default null
     */
    @Property(null)
    public redactionSettings: RedactionSettings;

    /**
     * Shows the "Why" line.
     *
     * @default true
     */
    @Property(true)
    public showReason: boolean;

    /**
     * Shows the affected items.
     *
     * @default true
     */
    @Property(true)
    public showAffectedItems: boolean;

    /**
     * Shows the execution preview.
     *
     * @default true
     */
    @Property(true)
    public showPreview: boolean;

    /**
     * Shows "by {by} · {time}" on the receipt.
     *
     * @default true
     */
    @Property(true)
    public showResolution: boolean;

    /**
     * CSS classes of the Edit button icon. Empty shows the built-in pencil.
     *
     * @default ''
     */
    @Property('')
    public editIconCss: string;

    /**
     * CSS classes of the affected item icons. Empty shows the built-in file icon.
     *
     * @default ''
     */
    @Property('')
    public itemIconCss: string;

    /**
     * CSS classes of the receipt icon by state (for example `{ Approved: 'e-icons e-check' }`). A state that is not
     * listed shows its built-in icon.
     *
     * @default null
     */
    @Property(null)
    public stateIconCss: { [state: string]: string };

    /**
     * Template of the header content. Receives `{ data, state, actions }`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public headerTemplate: string | Function;

    /**
     * Template of each affected item. Receives `{ data, state, actions }` with one item as `data`.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public affectedItemTemplate: string | Function;

    /**
     * Template of the preview content. Receives `{ data, state, actions }` with the redacted arguments.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public previewTemplate: string | Function;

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
    @Property(null)
    public editTemplate: string | Function;

    /**
     * Template of the receipt content of a resolved card.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public resolvedTemplate: string | Function;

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
    @Property(null)
    public footerTemplate: string | Function;

    /**
     * Triggers when the control is rendered.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Object>;

    /**
     * Triggers when Approve, Always allow or Confirm reject is used. The card does not change `state`.
     *
     * @event decision
     */
    @Event()
    public decision: EmitType<ApprovalDecisionEventArgs>;

    /**
     * Triggers before the editor opens, applies valid changes, or discards the draft.
     *
     * @event edit
     */
    @Event()
    public edit: EmitType<ApprovalEditEventArgs>;

    /**
     * Triggers once when `expiresAt` is reached while the card is pending.
     *
     * @event expire
     */
    @Event()
    public expire: EmitType<ApprovalExpireEventArgs>;

    private idPrefix: string;
    private headerEl: HTMLElement;
    private descriptionEl: HTMLElement;
    private reasonEl: HTMLElement;
    private reasonLabel: HTMLElement;
    private reasonText: HTMLElement;
    private affectsEl: HTMLElement;
    private affectsLabel: HTMLElement;
    private itemsEl: HTMLElement;
    private itemHosts: HTMLElement[];
    private previewEl: HTMLElement;
    private previewLabel: HTMLElement;
    private previewHost: HTMLElement;
    private editorEl: HTMLElement;
    private rejectEl: HTMLElement;
    private actionsEl: HTMLElement;
    private receiptEl: HTMLElement;
    private expiryEl: HTMLElement;
    private buttons: CardButton[];
    private editorControls: CardControl[];
    private rejectControls: CardControl[];
    private fieldEditors: FieldEditor[];
    private jsonInput: HTMLTextAreaElement;
    private jsonError: HTMLElement;
    private selectionBoxes: { id: string; box: CheckBox }[];
    private selectionError: HTMLElement;
    private rejectInput: HTMLTextAreaElement;
    private rejectError: HTMLElement;
    private rejectInvalid: boolean;
    private view: ApprovalCardView;
    private edited: boolean;
    private workingArgs: object;
    private selected: string[];
    private moreExpanded: boolean;
    private expiredPending: boolean;
    private minuteAnnounced: boolean;
    private timerId: number;
    private actionsKey: string;
    private resetDraft: boolean;
    private lastState: ApprovalCardState;
    private redactedCache: { value: object };
    private actions: { [name: string]: Function };
    private rootAttributes: { [name: string]: string };

    /**
     * Constructor for creating the ApprovalCard primitive.
     *
     * @param {ApprovalCardPrimitiveModel} options - The ApprovalCard model.
     * @param {string | HTMLElement} element - The element or selector to render the ApprovalCard on.
     */
    public constructor(options?: ApprovalCardPrimitiveModel, element?: string | HTMLElement) {
        super(options, element);
    }

    /**
     * Raises `decision` with `Approve`, the final arguments and the selection, as the Approve button does. Does
     * nothing unless the card is pending, in the review view, not busy and not expired.
     *
     * @returns {void}
     */
    public approve(): void {
        if (this.canAct() && this.view === 'review') {
            this.decide('Approve', '');
        }
    }

    /**
     * Raises `decision` with `Reject` and the trimmed reason, as Confirm reject does. When `requireRejectReason` is
     * true and the reason is empty, the reject view opens with an error instead.
     *
     * @param {string} reason - The rejection reason. When omitted in the reject view, the reason box is used.
     * @returns {void}
     */
    public reject(reason?: string): void {
        if (!this.canAct() || this.view === 'edit') {
            return;
        }
        let text: string = typeof reason === 'string' ? reason : '';
        if (typeof reason !== 'string' && this.view === 'reject' && this.rejectInput) {
            text = this.rejectInput.value;
        }
        text = text.trim();
        if (this.requireRejectReason && !text) {
            if (this.view !== 'reject') {
                this.setView('reject', 'e-approvalcard-reject-input');
            }
            this.showRejectError();
            return;
        }
        this.decide('Reject', text);
    }

    /**
     * Raises `decision` with `AlwaysAllow`, as the Always allow button does. Does nothing unless `allowAlwaysAllow` is
     * true and Approve is available.
     *
     * @returns {void}
     */
    public alwaysAllow(): void {
        if (this.allowAlwaysAllow && this.canAct() && this.view === 'review') {
            this.decide('AlwaysAllow', '');
        }
    }

    /**
     * Opens the editor, as the Edit button does: raises `edit` with `Start` and, unless it is cancelled, switches to
     * the edit view.
     *
     * @returns {void}
     */
    public startEdit(): void {
        if (!this.canAct() || this.view !== 'review' || this.getEditMode() === 'None') {
            return;
        }
        const args: ApprovalEditEventArgs = { action: 'Start', args: this.copyArgs(this.workingArgs), selectedItems: this.selected.slice(), cancel: false };
        this.trigger('edit', args, (eventArgs: ApprovalEditEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed || this.view !== 'review' || !this.canAct()) {
                return;
            }
            this.resetDraft = true;
            this.setView('edit', 'e-approvalcard-input');
            this.announce(this.getLocaleString('editing'));
        });
    }

    /**
     * Closes the editor, as Cancel and Escape do: raises `edit` with `Cancel` and, unless it is cancelled, discards
     * the draft and returns to the review view.
     *
     * @returns {void}
     */
    public cancelEdit(): void {
        if (this.view !== 'edit') {
            return;
        }
        const args: ApprovalEditEventArgs = { action: 'Cancel', args: this.copyArgs(this.workingArgs), selectedItems: this.selected.slice(), cancel: false };
        this.trigger('edit', args, (eventArgs: ApprovalEditEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed || this.view !== 'edit') {
                return;
            }
            this.setView('review', 'e-approvalcard-edit');
        });
    }

    /**
     * Returns the component name.
     *
     * @returns {string} `approvalcard`.
     * @private
     */
    protected getComponentName(): string {
        return 'approvalcard';
    }

    /**
     * Returns the default English strings of the `approvalcard` L10n namespace.
     *
     * @returns {Object} The strings by key.
     * @private
     */
    protected defaultLocale(): { [key: string]: string } {
        return {
            why: 'Why',
            affects: 'Affects {0}',
            preview: 'Preview',
            edited: 'edited',
            moreItems: '+{0} more',
            fewerItems: 'Show fewer',
            approve: 'Approve',
            reject: 'Reject',
            alwaysAllow: 'Always allow',
            edit: 'Edit',
            apply: 'Apply changes',
            cancel: 'Cancel',
            back: 'Back',
            confirmReject: 'Confirm reject',
            reasonLabel: 'Reason for rejecting',
            reasonRequired: 'Enter a reason to reject.',
            approved: 'Approved',
            approvedWithEdits: 'Approved with edits',
            alwaysAllowed: 'Always allowed',
            rejected: 'Rejected',
            rejectedReason: 'Rejected: {0}',
            expired: 'Expired',
            cancelled: 'Cancelled',
            byAt: 'by {0} · {1}',
            by: 'by {0}',
            justNow: 'just now',
            expiresIn: 'Expires in {0}',
            arguments: 'Arguments (JSON)',
            unchanged: 'Unchanged',
            editing: 'Editing',
            changesApplied: 'Changes applied',
            invalidJson: 'Enter valid JSON: an object or an array.',
            selectOne: 'Select at least one item.',
            fieldRequired: '{0} is required.',
            fieldPattern: '{0} is not in the expected format.',
            needsApproval: '{0} needs approval',
            showMore: 'Show more',
            added: 'added',
            removed: 'removed',
            unchangedLines: '{0} unchanged lines'
        };
    }

    /**
     * Builds the DOM skeleton once: header, reason, affected items, preview, editor, reject box, actions, receipt and
     * the live region. The region wrappers stay in place in every state.
     *
     * @returns {void}
     * @private
     */
    protected render(): void {
        this.idPrefix = this.element.id || getUniqueID('e-approvalcard');
        this.buttons = [];
        this.editorControls = [];
        this.rejectControls = [];
        this.fieldEditors = [];
        this.selectionBoxes = [];
        this.itemHosts = [];
        this.jsonInput = this.jsonError = this.selectionError = this.rejectInput = this.rejectError = this.expiryEl = null;
        this.rejectInvalid = false;
        this.view = 'review';
        this.edited = false;
        this.workingArgs = this.args;
        this.selected = this.getItemIds();
        this.moreExpanded = false;
        this.expiredPending = false;
        this.minuteAnnounced = false;
        this.timerId = null;
        this.actionsKey = null;
        this.resetDraft = false;
        this.redactedCache = null;
        this.actions = {
            approve: (): void => this.approve(),
            reject: (reason?: string): void => this.reject(typeof reason === 'string' ? reason : ''),
            alwaysAllow: (): void => this.alwaysAllow(),
            startEdit: (): void => this.startEdit(),
            cancelEdit: (): void => this.cancelEdit(),
            apply: (args?: object, selectedItems?: string[]): void => this.applyFromTemplate(args, selectedItems)
        };
        this.rootAttributes = {};
        for (const name of ROOT_ATTRIBUTES) {
            this.rootAttributes[name as string] = this.element.getAttribute(name);
        }
        this.headerEl = this.part('div', 'e-approvalcard-header');
        this.descriptionEl = this.part('span', 'e-approvalcard-description');
        this.descriptionEl.id = this.idPrefix + '_description';
        this.descriptionEl.setAttribute('hidden', '');
        this.reasonEl = this.part('div', 'e-approvalcard-reason');
        this.reasonLabel = this.part('span', 'e-approvalcard-label');
        this.reasonText = this.part('span', 'e-approvalcard-reason-text');
        this.reasonText.id = this.idPrefix + '_reason';
        this.reasonEl.appendChild(this.reasonLabel);
        this.reasonEl.appendChild(this.reasonText);
        this.affectsEl = this.part('div', 'e-approvalcard-affects');
        this.affectsLabel = this.part('span', 'e-approvalcard-label');
        this.affectsLabel.id = this.idPrefix + '_affects';
        this.itemsEl = this.part('ul', 'e-approvalcard-items');
        this.itemsEl.id = this.idPrefix + '_items';
        this.itemsEl.setAttribute('aria-labelledby', this.affectsLabel.id);
        this.affectsEl.appendChild(this.affectsLabel);
        this.affectsEl.appendChild(this.itemsEl);
        this.previewEl = this.part('div', 'e-approvalcard-preview');
        this.previewLabel = this.part('span', 'e-approvalcard-label');
        this.previewHost = this.part('div', 'e-approvalcard-preview-content');
        this.previewEl.appendChild(this.previewLabel);
        this.previewEl.appendChild(this.previewHost);
        this.editorEl = this.part('div', 'e-approvalcard-editor');
        this.rejectEl = this.part('div', 'e-approvalcard-reject');
        this.actionsEl = this.part('div', 'e-approvalcard-actions');
        this.receiptEl = this.part('div', 'e-approvalcard-receipt');
        this.receiptEl.setAttribute('role', 'status');
        for (const part of [this.headerEl, this.reasonEl, this.affectsEl, this.previewEl, this.editorEl, this.rejectEl, this.actionsEl,
            this.receiptEl, this.descriptionEl]) {
            this.element.appendChild(part);
        }
        const live: HTMLElement = findChild(this.element, 'e-primitive-live');
        if (live) {
            live.classList.add('e-approvalcard-live');
            this.element.appendChild(live);
        }
        this.element.setAttribute('role', 'group');
        EventHandler.add(this.element, 'keydown', this.onKeyDown, this);
        this.lastState = this.getState();
        this.updateRegions(ALL_REGIONS);
        if (this.getState() === 'Pending') {
            this.announceArrival();
        }
    }

    /**
     * Applies property changes. Only the regions a property affects are updated; the skeleton is never rebuilt.
     *
     * @param {ApprovalCardPrimitiveModel} newProp - The new values.
     * @param {ApprovalCardPrimitiveModel} oldProp - The old values.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: ApprovalCardPrimitiveModel, oldProp: ApprovalCardPrimitiveModel): void {
        super.onPropertyChanged(newProp, oldProp);
        const changed: (name: string) => boolean = (name: string): boolean => Object.prototype.hasOwnProperty.call(newProp, name);
        const dirty: string[] = [];
        const add: (regions: string[]) => void = (regions: string[]): void => {
            for (const region of regions) {
                if (dirty.indexOf(region) === -1) {
                    dirty.push(region);
                }
            }
        };
        const previousState: ApprovalCardState = this.lastState;
        const stateChanged: boolean = changed('state') && this.getState() !== previousState;
        this.lastState = this.getState();
        if (changed('args')) {
            this.workingArgs = this.args;
            this.edited = false;
            this.redactedCache = null;
            add(['state']);
        }
        if (changed('affectedItems')) {
            this.selected = this.getItemIds();
            this.edited = false;
            add(['state']);
        }
        if (changed('redactionSettings')) {
            this.redactedCache = null;
        }
        if (changed('expiresAt')) {
            this.expiredPending = false;
            this.minuteAnnounced = false;
        }
        if (stateChanged) {
            this.view = 'review';
            this.expiredPending = false;
            this.minuteAnnounced = false;
            this.rejectInvalid = false;
            if (this.busy) {
                this.setProperties({ busy: false }, true);
            }
        }
        if (changed('editMode') && this.getEditMode() === 'None' && this.view === 'edit') {
            this.view = 'review';
            add(VIEW_REGIONS);
        }
        for (const prop of Object.keys(newProp)) {
            add(PROP_REGIONS[prop as string] || []);
            if (DRAFT_RESET_PROPS.indexOf(prop) !== -1) {
                this.resetDraft = true;
            }
            if (TEMPLATE_DATA_PROPS.indexOf(prop) !== -1) {
                add(this.getTemplatedRegions());
            }
        }
        const focusInside: boolean = this.hasFocus();
        this.updateRegions(dirty);
        if (stateChanged) {
            if (this.getState() === 'Pending') {
                this.announceArrival();
            } else if (focusInside && !this.hasVisibleFocus()) {
                // The focused action went away with the resolved state: keep focus on the receipt.
                this.receiptEl.setAttribute('tabindex', '-1');
                this.receiptEl.focus();
            }
        }
    }

    /**
     * Destroys the control and restores the host.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.stopTimer();
        this.destroyControls(this.editorControls);
        this.destroyControls(this.rejectControls);
        this.editorControls = [];
        this.rejectControls = [];
        this.destroyButtons();
        EventHandler.remove(this.element, 'keydown', this.onKeyDown);
        super.destroy();
        for (const part of [this.headerEl, this.reasonEl, this.affectsEl, this.previewEl, this.editorEl, this.rejectEl, this.actionsEl,
            this.receiptEl, this.descriptionEl]) {
            if (part && part.parentNode) {
                part.parentNode.removeChild(part);
            }
        }
        for (const name of ROOT_ATTRIBUTES) {
            const value: string = this.rootAttributes ? this.rootAttributes[name as string] : null;
            if (value === null || value === undefined) {
                this.element.removeAttribute(name);
            } else {
                this.element.setAttribute(name, value);
            }
        }
        this.headerEl = this.descriptionEl = this.reasonEl = this.reasonLabel = this.reasonText = this.affectsEl = this.affectsLabel = null;
        this.itemsEl = this.previewEl = this.previewLabel = this.previewHost = this.editorEl = this.rejectEl = this.actionsEl = null;
        this.receiptEl = this.expiryEl = this.jsonInput = this.jsonError = this.selectionError = this.rejectInput = this.rejectError = null;
        this.itemHosts = [];
        this.fieldEditors = [];
        this.selectionBoxes = [];
        this.workingArgs = null;
        this.redactedCache = null;
    }

    // ---- regions ----

    private updateRegions(regions: string[]): void {
        for (const region of ALL_REGIONS) {
            if (regions.indexOf(region) === -1) {
                continue;
            }
            switch (region) {
            case 'state':
                this.updateState();
                break;
            case 'aria':
                this.updateAria();
                break;
            case 'header':
                this.renderHeader();
                break;
            case 'reason':
                this.renderReason();
                break;
            case 'affects':
                this.renderAffects();
                break;
            case 'preview':
                this.renderPreview();
                break;
            case 'editor':
                this.renderEditor();
                break;
            case 'reject':
                this.renderReject();
                break;
            case 'actions':
                this.renderActions();
                break;
            case 'receipt':
                this.renderReceipt();
                break;
            case 'timer':
                this.updateTimer();
                break;
            }
        }
        this.updateDisabled();
    }

    private getTemplatedRegions(): string[] {
        const regions: string[] = [];
        for (const region of Object.keys(REGION_TEMPLATES)) {
            if ((this as unknown as { [prop: string]: unknown })[REGION_TEMPLATES[region as string]]) {
                regions.push(region);
            }
        }
        return regions;
    }

    private updateState(): void {
        const risk: RiskLevel = normalizeRisk(this.risk);
        this.setState({
            state: this.getState(),
            view: this.view,
            risk: risk,
            edited: this.edited ? true : null,
            busy: this.busy ? true : null,
            expiredPending: this.expiredPending ? true : null
        });
        if (this.busy) {
            this.element.setAttribute('aria-busy', 'true');
        } else {
            this.element.removeAttribute('aria-busy');
        }
    }

    private updateAria(): void {
        const title: string = this.title == null ? '' : String(this.title);
        if (this.headerTemplate) {
            this.element.removeAttribute('aria-labelledby');
            if (title) {
                this.element.setAttribute('aria-label', title);
            } else {
                this.element.removeAttribute('aria-label');
            }
        } else {
            this.element.removeAttribute('aria-label');
            this.element.setAttribute('aria-labelledby', this.idPrefix + '_title');
        }
        const risk: RiskLevel = normalizeRisk(this.risk);
        this.descriptionEl.textContent = risk ? this.getRiskLabel(risk) : '';
        const described: string[] = [];
        if (this.isReasonVisible()) {
            described.push(this.reasonText.id);
        }
        if (risk) {
            described.push(this.descriptionEl.id);
        }
        if (described.length) {
            this.element.setAttribute('aria-describedby', described.join(' '));
        } else {
            this.element.removeAttribute('aria-describedby');
        }
    }

    private renderHeader(): void {
        this.expiryEl = null;
        this.renderRegion(this.headerEl, this.headerTemplate, this.contextFor(this.headerTemplate), 'headerTemplate',
                          (): void => this.renderHeaderContent());
    }

    private renderHeaderContent(): void {
        const header: HTMLElement = this.headerEl;
        clearChildren(header);
        const tile: HTMLElement = this.part('span', 'e-approvalcard-icon');
        tile.appendChild(renderIcon(this.iconCss, 'shield'));
        header.appendChild(tile);
        const heading: HTMLElement = this.part('div', 'e-approvalcard-heading');
        const title: HTMLElement = this.part('span', 'e-approvalcard-title', this.title == null ? '' : String(this.title));
        title.id = this.idPrefix + '_title';
        heading.appendChild(title);
        if (this.subtitle) {
            heading.appendChild(this.part('span', 'e-approvalcard-subtitle', String(this.subtitle)));
        }
        header.appendChild(heading);
        const risk: RiskLevel = normalizeRisk(this.risk);
        if (risk) {
            header.appendChild(this.part('span', 'e-approvalcard-risk', this.getRiskLabel(risk)));
        }
        if (this.hasExpiry()) {
            this.expiryEl = this.part('span', 'e-approvalcard-expiry', this.getExpiryText());
            this.expiryEl.setAttribute('aria-hidden', 'true');
            header.appendChild(this.expiryEl);
        }
    }

    private isReasonVisible(): boolean {
        return !!this.showReason && !!this.reason;
    }

    private renderReason(): void {
        const visible: boolean = this.isReasonVisible();
        toggleHidden(this.reasonEl, !visible);
        this.reasonLabel.textContent = this.getLocaleString('why');
        this.reasonText.textContent = visible ? String(this.reason) : '';
    }

    private renderAffects(): void {
        const items: ApprovalAffectedItemModel[] = this.affectedItems || [];
        const visible: boolean = !!this.showAffectedItems && items.length > 0;
        toggleHidden(this.affectsEl, !visible);
        this.affectsLabel.textContent = this.format('affects', String(this.countSelected()));
        const max: number = this.getMaxVisible();
        const count: number = visible ? items.length : 0;
        for (let index: number = 0; index < count; index++) {
            const item: ApprovalAffectedItemModel = items[index as number];
            let host: HTMLElement = this.itemHosts[index as number];
            if (!host) {
                host = this.part('li', 'e-approvalcard-item');
                this.itemHosts.push(host);
            }
            if (this.itemsEl.children[index as number] !== host) {
                this.itemsEl.insertBefore(host, this.itemsEl.children[index as number] || null);
            }
            const id: string = itemId(item);
            host.setAttribute('data-selected', String(this.selected.indexOf(id) !== -1));
            toggleHidden(host, !this.moreExpanded && index >= max);
            const template: string | Function = this.affectedItemTemplate;
            this.renderRegion(host, template, template ? this.itemContext(item) : null, 'affectedItemTemplate',
                              (): void => this.renderItemContent(host, item));
        }
        for (let index: number = count; index < this.itemHosts.length; index++) {
            const host: HTMLElement = this.itemHosts[index as number];
            this.renderRegion(host, null, null, 'affectedItemTemplate', (): void => clearChildren(host));
            if (host.parentNode) {
                host.parentNode.removeChild(host);
            }
        }
        this.renderMore(count - max);
    }

    private renderItemContent(host: HTMLElement, item: ApprovalAffectedItemModel): void {
        clearChildren(host);
        host.appendChild(partIcon(item.iconCss || this.itemIconCss, 'file', 'e-approvalcard-item-icon'));
        const text: string = item.label == null ? '' : String(item.label);
        const label: HTMLElement = item.url ? createSafeLink(item.url, text || String(item.url)) : this.part('span', '', text);
        label.classList.add('e-approvalcard-item-label');
        host.appendChild(label);
        if (item.description) {
            host.appendChild(this.part('span', 'e-approvalcard-item-description', String(item.description)));
        }
    }

    private renderMore(hiddenCount: number): void {
        const existing: CardButton = this.findButton('more');
        if (hiddenCount <= 0) {
            this.moreExpanded = false;
            this.destroyButtons('more');
            return;
        }
        const label: string = this.moreExpanded ? this.getLocaleString('fewerItems') : this.format('moreItems', String(hiddenCount));
        if (existing && existing.button.enableRtl === !!this.enableRtl) {
            existing.label.textContent = label;
            existing.element.setAttribute('aria-expanded', String(this.moreExpanded));
            return;
        }
        const focus: boolean = !!existing && document.activeElement === existing.element;
        this.destroyButtons('more');
        const button: HTMLElement = this.addButton(this.affectsEl, 'more', {
            className: 'e-approvalcard-more', label: label, variant: 'flat', handler: this.onMoreClick
        });
        button.setAttribute('aria-expanded', String(this.moreExpanded));
        button.setAttribute('aria-controls', this.itemsEl.id);
        if (focus) {
            button.focus();
        }
    }

    private onMoreClick(): void {
        this.moreExpanded = !this.moreExpanded;
        this.renderAffects();
    }

    private renderPreview(): void {
        const type: ApprovalPreviewType = this.getPreviewType();
        const visible: boolean = type !== 'None' && this.view !== 'edit';
        toggleHidden(this.previewEl, !visible);
        this.previewEl.setAttribute('data-preview', type.toLowerCase());
        clearChildren(this.previewLabel);
        this.previewLabel.appendChild(document.createTextNode(this.getLocaleString('preview')));
        if (this.edited) {
            this.previewLabel.appendChild(this.part('span', 'e-approvalcard-edited', ' · ' + this.getLocaleString('edited')));
        }
        const template: string | Function = visible ? this.previewTemplate : null;
        const focus: string = this.captureFocus(this.previewHost);
        this.renderRegion(this.previewHost, template, this.contextFor(template), 'previewTemplate', (): void => {
            clearChildren(this.previewHost);
            if (visible) {
                this.renderPreviewContent(type);
            }
        });
        this.restoreFocus(this.previewHost, focus);
    }

    private renderPreviewContent(type: ApprovalPreviewType): void {
        const preview: ApprovalPreviewModel = this.preview || {};
        const host: HTMLElement = this.previewHost;
        switch (type) {
        case 'Command':
            host.appendChild(this.part('pre', 'e-primitive-code e-approvalcard-code', this.scrub(preview.command)));
            break;
        case 'Text':
            host.appendChild(this.part('div', 'e-approvalcard-text', this.scrub(preview.text)));
            break;
        case 'Fields':
            this.renderFieldsPreview(preview);
            break;
        case 'Diff': {
            const selected: ApprovalDiffFileModel[] = filesForSelection(preview.files || [], this.selected);
            const files: DiffFile[] = selected.map((file: ApprovalDiffFileModel): DiffFile => ({
                path: file.path, before: this.scrub(file.before), after: this.scrub(file.after)
            }));
            host.appendChild(renderDiff(files, { t: (key: string): string => this.getLocaleString(key) }));
            break;
        }
        default: {
            const args: object = this.getRedactedArgs();
            const pre: HTMLElement = renderJson(args === null || args === undefined ? {} : args,
                                                { t: (key: string): string => this.getLocaleString(key) });
            pre.classList.add('e-approvalcard-code');
            host.appendChild(pre);
        }
        }
    }

    private renderFieldsPreview(preview: ApprovalPreviewModel): void {
        const args: object = this.getRedactedArgs();
        const list: HTMLElement = this.part('dl', 'e-approvalcard-fields');
        for (const row of previewFields(preview, args) as ApprovalPreviewRow[]) {
            const field: HTMLElement = this.part('div', 'e-approvalcard-field');
            field.appendChild(this.part('dt', 'e-approvalcard-field-label', row.label));
            field.appendChild(this.part('dd', 'e-approvalcard-field-value', row.value));
            list.appendChild(field);
        }
        this.previewHost.appendChild(list);
        if (preview.bodyKey) {
            const source: { [key: string]: unknown } = args && typeof args === 'object' ? args as { [key: string]: unknown } : {};
            const body: unknown = Object.prototype.hasOwnProperty.call(source, preview.bodyKey) ? source[preview.bodyKey as string] : '';
            this.previewHost.appendChild(this.part('div', 'e-approvalcard-body', valueText(body)));
        }
    }

    // ---- editor ----

    private renderEditor(): void {
        const editing: boolean = this.view === 'edit' && this.getState() === 'Pending';
        const draft: EditorDraft = editing && !this.resetDraft ? this.readDraft() : null;
        this.resetDraft = false;
        const focus: string = this.captureFocus(this.editorEl);
        this.destroyControls(this.editorControls);
        this.editorControls = [];
        this.fieldEditors = [];
        this.selectionBoxes = [];
        this.jsonInput = this.jsonError = this.selectionError = null;
        toggleHidden(this.editorEl, !editing);
        const template: string | Function = editing ? this.editTemplate : null;
        this.renderRegion(this.editorEl, template, this.contextFor(template), 'editTemplate', (): void => {
            clearChildren(this.editorEl);
            if (editing) {
                this.renderEditorContent(draft);
            }
        });
        this.restoreFocus(this.editorEl, focus);
    }

    private renderEditorContent(draft: EditorDraft): void {
        switch (this.getEditMode()) {
        case 'Fields':
            this.renderFieldsEditor(draft);
            break;
        case 'Selection':
            this.renderSelectionEditor(draft);
            break;
        default:
            this.renderJsonEditor(draft);
        }
    }

    private renderJsonEditor(draft: EditorDraft): void {
        const id: string = this.idPrefix + '_json';
        const wrapper: HTMLElement = this.part('div', 'e-approvalcard-edit-field');
        const label: HTMLElement = this.part('label', 'e-approvalcard-label', this.getLocaleString('arguments'));
        label.setAttribute('for', id);
        const args: object = this.getRedactedArgs();
        const value: string = draft && typeof draft.json === 'string' ? draft.json :
            JSON.stringify(args === null || args === undefined ? {} : args, null, 2);
        const input: HTMLTextAreaElement = this.part('textarea', 'e-approvalcard-input e-approvalcard-json-input') as HTMLTextAreaElement;
        input.id = id;
        input.setAttribute('spellcheck', 'false');
        input.value = value;
        this.jsonError = this.errorPart(id);
        wrapper.appendChild(label);
        wrapper.appendChild(input);
        wrapper.appendChild(this.jsonError);
        this.editorEl.appendChild(wrapper);
        this.jsonInput = input;
        const area: TextArea = new TextArea({ value: value, rows: 8, resizeMode: 'Vertical', enableRtl: this.enableRtl }, input);
        this.editorControls.push(inputControl(area));
    }

    private renderFieldsEditor(draft: EditorDraft): void {
        const working: { [key: string]: unknown } = this.getRedactedArgs() && typeof this.getRedactedArgs() === 'object' ?
            this.getRedactedArgs() as { [key: string]: unknown } : {};
        const values: { [key: string]: unknown } = draft && draft.values ? draft.values : null;
        let index: number = 0;
        for (const field of this.editableFields || []) {
            if (!field || !field.key) {
                continue;
            }
            const id: string = this.idPrefix + '_field_' + index++;
            const secret: boolean = this.isSecretKey(field.key);
            const hasDraft: boolean = !!values && Object.prototype.hasOwnProperty.call(values, field.key);
            const current: unknown = hasDraft ? values[field.key as string] :
                (secret ? '' : (Object.prototype.hasOwnProperty.call(working, field.key) ? working[field.key as string] : null));
            const wrapper: HTMLElement = this.part('div', 'e-approvalcard-edit-field');
            wrapper.setAttribute('data-key', field.key);
            const label: HTMLElement = this.part('label', 'e-approvalcard-label', field.label || field.key);
            label.id = id + '_label';
            label.setAttribute('for', id);
            if (field.required) {
                const marker: HTMLElement = this.part('span', 'e-approvalcard-required', ' *');
                marker.setAttribute('aria-hidden', 'true');
                label.appendChild(marker);
            }
            wrapper.appendChild(label);
            const error: HTMLElement = this.errorPart(id);
            const editor: FieldEditor = this.createFieldControl(wrapper, field, id, secret, current);
            editor.error = error;
            if (field.required && field.type !== 'Boolean') {
                editor.input.setAttribute('aria-required', 'true');
            }
            wrapper.appendChild(error);
            this.editorEl.appendChild(wrapper);
            this.fieldEditors.push(editor);
        }
    }

    private createFieldControl(wrapper: HTMLElement, field: ApprovalEditFieldModel, id: string, secret: boolean,
                               current: unknown): FieldEditor {
        const type: ApprovalFieldType = field.type;
        const rtl: boolean = this.enableRtl;
        if (type === 'Boolean') {
            const input: HTMLInputElement = this.part('input', 'e-approvalcard-input') as HTMLInputElement;
            input.type = 'checkbox';
            input.id = id;
            wrapper.appendChild(input);
            // A secret switch starts off; left untouched it reads as unchanged and keeps the real value.
            const touched: { value: boolean } = { value: false };
            const toggle: Switch = new Switch({
                checked: secret ? false : !!current, enableRtl: rtl, change: (): void => { touched.value = true; }
            }, input);
            this.editorControls.push(checkControl(toggle));
            return {
                field: field, secret: secret, input: input, error: null,
                read: (): unknown => secret && !touched.value ? null : !!toggle.checked
            };
        }
        if (type === 'Number') {
            const input: HTMLInputElement = this.part('input', 'e-approvalcard-input') as HTMLInputElement;
            input.id = id;
            wrapper.appendChild(input);
            const numeric: number = typeof current === 'number' ? current : (current === null || current === '' ? NaN : Number(current));
            const box: NumericTextBox = new NumericTextBox({
                value: isFinite(numeric) ? numeric : null, placeholder: secret ? this.getLocaleString('unchanged') : (field.placeholder || ''),
                showSpinButton: false, enableRtl: rtl
            }, input);
            this.editorControls.push(inputControl(box));
            return { field: field, secret: secret, input: input, error: null, read: (): unknown => box.value };
        }
        if (type === 'MultilineText') {
            const input: HTMLTextAreaElement = this.part('textarea', 'e-approvalcard-input') as HTMLTextAreaElement;
            input.id = id;
            const value: string = valueText(current);
            input.value = value;
            wrapper.appendChild(input);
            const area: TextArea = new TextArea({
                value: value, placeholder: secret ? this.getLocaleString('unchanged') : (field.placeholder || ''), rows: 4, enableRtl: rtl
            }, input);
            this.editorControls.push(inputControl(area));
            return { field: field, secret: secret, input: input, error: null, read: (): unknown => input.value };
        }
        const input: HTMLInputElement = this.part('input', 'e-approvalcard-input') as HTMLInputElement;
        input.id = id;
        input.type = secret ? 'password' : 'text';
        const text: string = valueText(current);
        input.value = text;
        wrapper.appendChild(input);
        const box: TextBox = new TextBox({
            value: text, type: secret ? 'password' : 'text', placeholder: secret ? this.getLocaleString('unchanged') : (field.placeholder || ''),
            enableRtl: rtl
        }, input);
        this.editorControls.push(inputControl(box));
        return { field: field, secret: secret, input: input, error: null, read: (): unknown => input.value };
    }

    private renderSelectionEditor(draft: EditorDraft): void {
        const chosen: string[] = draft && draft.selection ? draft.selection : this.selected;
        const group: HTMLElement = this.part('div', 'e-approvalcard-selection');
        group.setAttribute('role', 'group');
        const label: HTMLElement = this.part('span', 'e-approvalcard-label', this.format('affects', String(chosen.length)));
        label.id = this.idPrefix + '_selection_label';
        group.setAttribute('aria-labelledby', label.id);
        group.appendChild(label);
        this.selectionError = this.errorPart(this.idPrefix + '_selection');
        let index: number = 0;
        for (const item of this.affectedItems || []) {
            const id: string = itemId(item);
            const option: HTMLElement = this.part('div', 'e-approvalcard-edit-option');
            const input: HTMLInputElement = this.part('input', 'e-approvalcard-input') as HTMLInputElement;
            input.type = 'checkbox';
            input.id = this.idPrefix + '_option_' + index++;
            input.setAttribute('data-item-id', id);
            option.appendChild(input);
            group.appendChild(option);
            const box: CheckBox = new CheckBox({ checked: chosen.indexOf(id) !== -1, enableRtl: this.enableRtl }, input);
            // The label is added as text: CheckBox would parse its `label` as HTML.
            const holder: Element = option.getElementsByTagName('label')[0];
            const text: HTMLElement = this.part('span', 'e-label', item.label == null ? '' : String(item.label));
            if (holder) {
                holder.appendChild(text);
            } else {
                option.appendChild(text);
            }
            this.editorControls.push(checkControl(box));
            this.selectionBoxes.push({ id: id, box: box });
        }
        group.setAttribute('aria-describedby', this.selectionError.id);
        group.appendChild(this.selectionError);
        this.editorEl.appendChild(group);
    }

    private readDraft(): EditorDraft {
        if (this.jsonInput) {
            return { json: this.jsonInput.value };
        }
        if (this.fieldEditors.length) {
            const values: { [key: string]: unknown } = {};
            for (const editor of this.fieldEditors) {
                values[editor.field.key as string] = editor.read();
            }
            return { values: values };
        }
        if (this.selectionBoxes.length) {
            return { selection: this.selectionBoxes.filter((entry: { id: string; box: CheckBox }): boolean => !!entry.box.checked)
                .map((entry: { id: string; box: CheckBox }): string => entry.id) };
        }
        return null;
    }

    private onApplyClick(): void {
        if (this.view !== 'edit' || !this.canAct()) {
            return;
        }
        this.clearEditorErrors();
        const mode: ApprovalEditMode = this.getEditMode();
        if (mode === 'Json' && this.jsonInput) {
            const result: { ok: boolean; value: object } = validateJson(this.jsonInput.value);
            if (!result.ok) {
                this.showError(this.jsonInput, this.jsonError, this.getLocaleString('invalidJson'));
                this.announce(this.getLocaleString('invalidJson'), true);
                return;
            }
            this.commitApply(mergeRedacted(this.workingArgs, result.value, this.getMask()) as object, this.selected.slice());
        } else if (mode === 'Fields') {
            this.applyFields();
        } else if (mode === 'Selection') {
            const ids: string[] = this.readDraft() ? this.readDraft().selection || [] : [];
            if (!validateSelection(ids)) {
                this.selectionError.textContent = this.getLocaleString('selectOne');
                toggleHidden(this.selectionError, false);
                this.announce(this.getLocaleString('selectOne'), true);
                return;
            }
            this.commitApply(this.workingArgs, ids);
        }
    }

    private applyFields(): void {
        const real: { [key: string]: unknown } = this.workingArgs && typeof this.workingArgs === 'object' && !Array.isArray(this.workingArgs) ?
            this.workingArgs as { [key: string]: unknown } : {};
        const values: { [key: string]: unknown } = {};
        for (const editor of this.fieldEditors) {
            const key: string = editor.field.key;
            const raw: unknown = editor.read();
            const unchangedSecret: boolean = editor.secret && (raw === '' || raw === null || raw === undefined);
            values[key as string] = unchangedSecret && Object.prototype.hasOwnProperty.call(real, key) ? real[key as string] : raw;
        }
        const errors: { [key: string]: string } = validateFields(this.editableFields, values);
        let first: string = null;
        for (const editor of this.fieldEditors) {
            const errorKey: string = errors[editor.field.key as string];
            if (errorKey) {
                const message: string = this.format(errorKey, editor.field.label || editor.field.key);
                this.showError(editor.input, editor.error, message);
                first = first || message;
            }
        }
        if (first) {
            this.announce(first, true);
            return;
        }
        const next: { [key: string]: unknown } = cloneData(real) as { [key: string]: unknown };
        for (const editor of this.fieldEditors) {
            const key: string = editor.field.key;
            let value: unknown = values[key as string];
            if (editor.field.type === 'Number') {
                value = value === null || value === undefined || value === '' ? null : Number(value);
            }
            next[key as string] = value;
        }
        this.commitApply(mergeRedacted(real, next, this.getMask()) as object, this.selected.slice());
    }

    private applyFromTemplate(args?: object, selectedItems?: string[]): void {
        if (this.view !== 'edit' || !this.canAct()) {
            return;
        }
        const nextArgs: object = args === undefined ? this.workingArgs : mergeRedacted(this.workingArgs, args, this.getMask()) as object;
        const nextSelected: string[] = Array.isArray(selectedItems) ? selectedItems.map(String) : this.selected.slice();
        this.commitApply(nextArgs, nextSelected);
    }

    private commitApply(nextArgs: object, nextSelected: string[]): void {
        const argsRef: object = this.args;
        const itemsRef: ApprovalAffectedItemModel[] = this.affectedItems;
        const args: ApprovalEditEventArgs = { action: 'Apply', args: this.copyArgs(nextArgs), selectedItems: nextSelected.slice(), cancel: false };
        this.trigger('edit', args, (eventArgs: ApprovalEditEventArgs) => {
            if (eventArgs.cancel || this.isDestroyed || this.view !== 'edit') {
                return;
            }
            // A handler that set args or affectedItems has reset the working copy itself.
            if (this.args === argsRef && this.affectedItems === itemsRef) {
                this.workingArgs = nextArgs;
                this.selected = nextSelected;
                this.edited = true;
                this.redactedCache = null;
            }
            this.view = 'review';
            const focusInside: boolean = this.hasFocus();
            this.updateRegions(['state', 'affects', 'preview', 'editor', 'reject', 'actions'].concat(this.getTemplatedRegions()));
            this.focusPart(focusInside, 'e-approvalcard-edit');
            this.announce(this.getLocaleString('changesApplied'));
        });
    }

    private clearEditorErrors(): void {
        for (const editor of this.fieldEditors) {
            hideError(editor.input, editor.error);
        }
        hideError(this.jsonInput, this.jsonError);
        hideError(null, this.selectionError);
    }

    private showError(input: HTMLElement, error: HTMLElement, message: string): void {
        if (!error) {
            return;
        }
        error.textContent = message;
        toggleHidden(error, false);
        if (input) {
            input.setAttribute('aria-invalid', 'true');
            input.setAttribute('aria-describedby', error.id);
        }
    }

    private errorPart(id: string): HTMLElement {
        const error: HTMLElement = this.part('div', 'e-approvalcard-error');
        error.id = id + '_error';
        error.setAttribute('hidden', '');
        return error;
    }

    // ---- reject ----

    private renderReject(): void {
        const visible: boolean = this.view === 'reject' && this.getState() === 'Pending';
        const draft: string = this.rejectInput ? this.rejectInput.value : '';
        const focus: string = this.captureFocus(this.rejectEl);
        this.destroyControls(this.rejectControls);
        this.rejectControls = [];
        this.rejectInput = this.rejectError = null;
        clearChildren(this.rejectEl);
        toggleHidden(this.rejectEl, !visible);
        if (!visible) {
            this.rejectInvalid = false;
            return;
        }
        const id: string = this.idPrefix + '_reject_reason';
        const label: HTMLElement = this.part('label', 'e-approvalcard-label', this.getLocaleString('reasonLabel'));
        label.setAttribute('for', id);
        const input: HTMLTextAreaElement = this.part('textarea', 'e-approvalcard-input e-approvalcard-reject-input') as HTMLTextAreaElement;
        input.id = id;
        input.value = draft;
        if (this.requireRejectReason) {
            input.setAttribute('aria-required', 'true');
        }
        this.rejectError = this.errorPart(id);
        this.rejectEl.appendChild(label);
        this.rejectEl.appendChild(input);
        this.rejectEl.appendChild(this.rejectError);
        this.rejectInput = input;
        const area: TextArea = new TextArea({ value: draft, rows: 3, enableRtl: this.enableRtl }, input);
        this.rejectControls.push(inputControl(area));
        if (this.rejectInvalid) {
            this.showError(input, this.rejectError, this.getLocaleString('reasonRequired'));
        }
        this.restoreFocus(this.rejectEl, focus);
    }

    private showRejectError(): void {
        this.rejectInvalid = true;
        if (this.rejectInput) {
            this.showError(this.rejectInput, this.rejectError, this.getLocaleString('reasonRequired'));
        }
        this.announce(this.getLocaleString('reasonRequired'), true);
    }

    private onRejectClick(): void {
        if (this.canAct() && this.view === 'review') {
            this.setView('reject', 'e-approvalcard-reject-input');
        }
    }

    private onBackClick(): void {
        if (this.view === 'reject') {
            this.rejectInvalid = false;
            this.setView('review', 'e-approvalcard-reject-button');
        }
    }

    private onConfirmRejectClick(): void {
        this.reject(this.rejectInput ? this.rejectInput.value : '');
    }

    // ---- actions ----

    private getActionSpecs(): CardButtonSpec[] {
        const specs: CardButtonSpec[] = [];
        if (this.getState() !== 'Pending') {
            return specs;
        }
        if (this.view === 'edit') {
            specs.push({ className: 'e-approvalcard-cancel', label: this.getLocaleString('cancel'), variant: 'outline', handler: this.onCancelClick });
            if (!this.editTemplate) {
                specs.push({ className: 'e-approvalcard-apply', label: this.getLocaleString('apply'), variant: 'primary', handler: this.onApplyClick });
            }
        } else if (this.view === 'reject') {
            specs.push({ className: 'e-approvalcard-back', label: this.getLocaleString('back'), variant: 'outline', handler: this.onBackClick });
            specs.push({
                className: 'e-approvalcard-confirm-reject', label: this.getLocaleString('confirmReject'), variant: 'danger',
                handler: this.onConfirmRejectClick
            });
        } else {
            if (this.getEditMode() !== 'None') {
                specs.push({
                    className: 'e-approvalcard-edit', label: this.getLocaleString('edit'), variant: 'flat', handler: this.onEditClick,
                    iconCss: this.editIconCss, iconName: 'edit'
                });
            }
            specs.push({
                className: 'e-approvalcard-reject-button', label: this.rejectText || this.getLocaleString('reject'), variant: 'outline',
                handler: this.onRejectClick
            });
            if (this.allowAlwaysAllow) {
                specs.push({
                    className: 'e-approvalcard-always', label: this.alwaysAllowText || this.getLocaleString('alwaysAllow'), variant: 'outline',
                    handler: this.onAlwaysAllowClick
                });
            }
            specs.push({
                className: 'e-approvalcard-approve', label: this.approveText || this.getLocaleString('approve'),
                variant: approveVariant(normalizeRisk(this.risk)), handler: this.onApproveClick
            });
        }
        return specs;
    }

    private renderActions(): void {
        const pending: boolean = this.getState() === 'Pending';
        toggleHidden(this.actionsEl, !pending);
        if (!pending) {
            this.actionsEl.removeAttribute('tabindex');
        }
        const specs: CardButtonSpec[] = pending && !this.footerTemplate ? this.getActionSpecs() : [];
        const key: string = this.footerTemplate && pending ? null : this.view + '|' + this.getState() + '|' + !!this.enableRtl + '|' +
            specs.map((spec: CardButtonSpec): string => spec.className + ':' + spec.variant + ':' + (spec.iconCss || '')).join(',');
        if (key !== null && key === this.actionsKey) {
            // The same buttons stay: update their labels in place, so a focused button keeps focus.
            let index: number = 0;
            for (const entry of this.buttons) {
                if (entry.group === 'actions') {
                    entry.label.textContent = specs[index++].label;
                }
            }
            return;
        }
        const focus: string = this.captureFocus(this.actionsEl);
        this.destroyButtons('actions');
        const template: string | Function = pending ? this.footerTemplate : null;
        this.renderRegion(this.actionsEl, template, this.contextFor(template), 'footerTemplate', (): void => {
            clearChildren(this.actionsEl);
            for (const spec of specs) {
                const element: HTMLElement = this.addButton(this.actionsEl, 'actions', spec);
                if (spec.className === 'e-approvalcard-approve') {
                    element.setAttribute('data-variant', spec.variant);
                }
            }
        });
        this.actionsKey = key;
        this.restoreFocus(this.actionsEl, focus);
    }

    private onApproveClick(): void {
        this.approve();
    }

    private onAlwaysAllowClick(): void {
        this.alwaysAllow();
    }

    private onEditClick(): void {
        this.startEdit();
    }

    private onCancelClick(): void {
        this.cancelEdit();
    }

    private addButton(parent: HTMLElement, group: string, spec: CardButtonSpec): HTMLElement {
        const element: HTMLButtonElement = this.part('button', spec.className) as HTMLButtonElement;
        element.type = 'button';
        if (spec.iconName) {
            element.appendChild(partIcon(spec.iconCss, spec.iconName, 'e-approvalcard-button-icon'));
        }
        // The label is a text node: Button gets no `content`, so nothing is parsed as HTML.
        const text: Text = document.createTextNode(spec.label);
        element.appendChild(text);
        parent.appendChild(element);
        const cssClass: string = spec.variant === 'danger' ? 'e-danger' : (spec.variant === 'outline' ? 'e-outline' :
            (spec.variant === 'flat' ? 'e-flat' : ''));
        const button: Button = new Button({ isPrimary: spec.variant === 'primary', cssClass: cssClass, enableRtl: this.enableRtl }, element);
        EventHandler.add(element, 'click', spec.handler, this);
        this.buttons.push({ group: group, button: button, element: element, label: text, handler: spec.handler });
        return element;
    }

    private findButton(group: string): CardButton {
        for (const entry of this.buttons) {
            if (entry.group === group) {
                return entry;
            }
        }
        return null;
    }

    private destroyButtons(group?: string): void {
        const kept: CardButton[] = [];
        for (const entry of this.buttons || []) {
            if (group && entry.group !== group) {
                kept.push(entry);
                continue;
            }
            EventHandler.remove(entry.element, 'click', entry.handler);
            entry.button.destroy();
            if (entry.element.parentNode) {
                entry.element.parentNode.removeChild(entry.element);
            }
        }
        this.buttons = kept;
    }

    private destroyControls(controls: CardControl[]): void {
        for (const control of controls || []) {
            control.destroy();
        }
    }

    private updateDisabled(): void {
        const disabled: boolean = !this.canAct();
        const hadFocus: boolean = this.hasVisibleFocus();
        for (const entry of this.buttons) {
            if (entry.group === 'actions' && entry.button.disabled !== disabled) {
                entry.button.disabled = disabled;
                entry.button.dataBind();
            }
        }
        for (const control of this.editorControls.concat(this.rejectControls)) {
            control.setEnabled(!disabled);
        }
        if (disabled && hadFocus && !this.hasVisibleFocus() && !this.actionsEl.hasAttribute('hidden')) {
            // A disabled control drops focus: keep it in the card on the actions region while busy or expired.
            this.actionsEl.setAttribute('tabindex', '-1');
            this.actionsEl.focus();
        } else if (!disabled && this.actionsEl.hasAttribute('tabindex')) {
            const refocus: boolean = document.activeElement === this.actionsEl;
            this.actionsEl.removeAttribute('tabindex');
            const target: HTMLElement = (this.actionsEl.querySelector('.e-approvalcard-approve') ||
                this.actionsEl.querySelector('button')) as HTMLElement;
            if (refocus && target) {
                target.focus();
            }
        }
    }

    // ---- receipt ----

    private renderReceipt(): void {
        const state: ApprovalCardState = this.getState();
        const resolved: boolean = state !== 'Pending';
        toggleHidden(this.receiptEl, !resolved);
        if (!resolved) {
            this.receiptEl.removeAttribute('tabindex');
        }
        const template: string | Function = resolved ? this.resolvedTemplate : null;
        this.renderRegion(this.receiptEl, template, this.contextFor(template), 'resolvedTemplate', (): void => {
            clearChildren(this.receiptEl);
            if (resolved) {
                this.renderReceiptContent(state);
            }
        });
    }

    private renderReceiptContent(state: ApprovalCardState): void {
        const resolution: ApprovalResolutionModel = this.resolution || {};
        this.receiptEl.appendChild(partIcon(this.getStateIconCss(state), STATE_ICONS[state as string] || 'circle', 'e-approvalcard-receipt-icon'));
        const text: string = receiptText(state, resolution, this.resolvedText, (key: string): string => this.getLocaleString(key));
        this.receiptEl.appendChild(this.part('span', 'e-approvalcard-receipt-text', text));
        const meta: string = this.showResolution ? this.getResolutionMeta(resolution) : '';
        if (meta) {
            this.receiptEl.appendChild(this.part('span', 'e-approvalcard-receipt-meta', meta));
        }
    }

    private getResolutionMeta(resolution: ApprovalResolutionModel): string {
        const by: string = resolution.by ? String(resolution.by) : '';
        const time: string = isNumber(resolution.at) ? this.formatTime(resolution.at) : '';
        if (by && time) {
            return this.getLocaleString('byAt').split('{0}').join(by).split('{1}').join(time);
        }
        if (by) {
            return this.format('by', by);
        }
        return time;
    }

    private formatTime(at: number): string {
        const elapsed: number = Date.now() - at;
        if (elapsed >= 0 && elapsed < 60000) {
            return this.getLocaleString('justNow');
        }
        try {
            return new Internationalization(this.locale || undefined).formatDate(new Date(at), { type: 'dateTime', skeleton: 'short' });
        } catch (e) {
            return new Date(at).toLocaleString();
        }
    }

    private getStateIconCss(state: ApprovalCardState): string {
        const map: { [state: string]: string } = this.stateIconCss;
        if (map && typeof map === 'object' && Object.prototype.hasOwnProperty.call(map, state) && typeof map[state as string] === 'string') {
            return map[state as string];
        }
        return '';
    }

    // ---- expiry ----

    private hasExpiry(): boolean {
        return isNumber(this.expiresAt) && this.getState() === 'Pending';
    }

    private getExpiryText(): string {
        if (this.expiredPending) {
            return this.getLocaleString('expired');
        }
        return this.format('expiresIn', countdown(this.expiresAt, Date.now()).text);
    }

    private updateTimer(): void {
        const live: boolean = this.hasExpiry() && !this.expiredPending;
        if (live && this.timerId === null) {
            const left: ApprovalCountdown = countdown(this.expiresAt, Date.now());
            // A card that arrives with a minute or less left is announced on arrival; no second announcement.
            this.minuteAnnounced = this.minuteAnnounced || left.remainingMs <= 60000;
            this.timerId = window.setInterval(this.onTick.bind(this), 1000);
            if (left.expired) {
                this.onExpired();
            }
        } else if (!live) {
            this.stopTimer();
        }
    }

    private stopTimer(): void {
        if (this.timerId !== null && this.timerId !== undefined) {
            window.clearInterval(this.timerId);
        }
        this.timerId = null;
    }

    private onTick(): void {
        if (this.isDestroyed || !this.hasExpiry()) {
            this.stopTimer();
            return;
        }
        const left: ApprovalCountdown = countdown(this.expiresAt, Date.now());
        if (left.expired) {
            this.onExpired();
            return;
        }
        if (this.expiryEl) {
            this.expiryEl.textContent = this.format('expiresIn', left.text);
        }
        if (!this.minuteAnnounced && left.remainingMs <= 60000) {
            this.minuteAnnounced = true;
            this.announce(this.format('expiresIn', left.text));
        }
    }

    private onExpired(): void {
        this.stopTimer();
        if (this.expiredPending) {
            return;
        }
        this.expiredPending = true;
        if (this.expiryEl) {
            this.expiryEl.textContent = this.getLocaleString('expired');
        }
        this.updateRegions(['state', 'actions'].concat(this.getTemplatedRegions()));
        const args: ApprovalExpireEventArgs = { expiresAt: this.expiresAt };
        this.trigger('expire', args);
    }

    // ---- view, decisions and helpers ----

    private canAct(): boolean {
        return !this.isDestroyed && this.getState() === 'Pending' && !this.busy && !this.expiredPending;
    }

    private decide(decision: ApprovalCardDecision, reason: string): void {
        const args: ApprovalDecisionEventArgs = {
            decision: decision, args: this.copyArgs(this.workingArgs), edited: this.edited, selectedItems: this.selected.slice(),
            reason: reason, cancel: false
        };
        this.trigger('decision', args, (eventArgs: ApprovalDecisionEventArgs) => {
            // A handler that already resolved the card (changed state) leaves it not busy.
            if (eventArgs.cancel || this.isDestroyed || this.getState() !== 'Pending' || this.busy) {
                return;
            }
            this.setProperties({ busy: true }, true);
            this.updateRegions(['state', 'actions'].concat(this.getTemplatedRegions()));
        });
    }

    private setView(view: ApprovalCardView, focusClass: string): void {
        const focusInside: boolean = this.hasFocus();
        this.view = view;
        this.updateRegions(VIEW_REGIONS.concat(this.getTemplatedRegions()));
        this.focusPart(focusInside, focusClass);
    }

    private focusPart(focusInside: boolean, className: string): void {
        const active: Element = document.activeElement;
        if (!focusInside || (active && active !== document.body && this.element.contains(active) && active.classList.contains(className))) {
            return;
        }
        const target: HTMLElement = this.element.getElementsByClassName(className)[0] as HTMLElement;
        if (target && typeof target.focus === 'function') {
            target.focus();
        }
    }

    /**
     * Tells whether focus is on a usable element inside the card: not disabled and not inside a hidden region.
     *
     * @returns {boolean} `true` when the card holds usable focus.
     */
    private hasVisibleFocus(): boolean {
        if (!this.hasFocus()) {
            return false;
        }
        let node: Element = document.activeElement;
        if ((node as HTMLButtonElement).disabled === true) {
            return false;
        }
        while (node && node !== this.element) {
            if (node.hasAttribute('hidden')) {
                return false;
            }
            node = node.parentElement;
        }
        return true;
    }

    private hasFocus(): boolean {
        const active: Element = document.activeElement;
        return !!active && active !== this.element && this.element.contains(active);
    }

    private onKeyDown(event: KeyboardEvent): void {
        const composing: boolean = !!(event as KeyboardEvent & { isComposing?: boolean }).isComposing;
        if ((event.key !== 'Escape' && event.key !== 'Esc') || composing || event.defaultPrevented) {
            return;
        }
        if (this.view === 'edit') {
            event.stopPropagation();
            this.cancelEdit();
        } else if (this.view === 'reject') {
            event.stopPropagation();
            this.onBackClick();
        }
    }

    private announceArrival(): void {
        const risk: RiskLevel = normalizeRisk(this.risk);
        const title: string = this.title == null ? '' : String(this.title);
        this.announce(this.format('needsApproval', title) + (risk ? ', ' + this.getRiskLabel(risk) : ''), true);
    }

    /**
     * Returns the part class (or first class) of the focused element when focus is inside `host`, otherwise null.
     *
     * @param {HTMLElement} host - The region.
     * @returns {string} The class to restore focus to, or null.
     */
    private captureFocus(host: HTMLElement): string {
        const active: Element = document.activeElement;
        if (!active || active === host || !host.contains(active)) {
            return null;
        }
        if (active.id) {
            return '#' + active.id;
        }
        const classes: string[] = (active.getAttribute('class') || '').split(/\s+/).filter((name: string): boolean => !!name);
        const part: string[] = classes.filter((name: string): boolean => name.indexOf('e-approvalcard-') === 0);
        return part[0] || classes[0] || '';
    }

    /**
     * After a region re-render, moves focus that was inside it to the new element with the same id or class.
     *
     * @param {HTMLElement} host - The region.
     * @param {string} key - The value from `captureFocus`.
     * @returns {void}
     */
    private restoreFocus(host: HTMLElement, key: string): void {
        if (key === null || host.hasAttribute('hidden')) {
            return;
        }
        const active: Element = document.activeElement;
        if (active && active !== document.body && host.contains(active)) {
            return;
        }
        let target: HTMLElement = null;
        if (key.charAt(0) === '#') {
            target = document.getElementById(key.slice(1));
            target = target && host.contains(target) ? target : null;
        } else if (key) {
            target = host.getElementsByClassName(key)[0] as HTMLElement;
        }
        target = target || host.querySelector('button, textarea, input') as HTMLElement;
        if (target && typeof target.focus === 'function') {
            target.focus();
        }
    }

    private contextFor(template: string | Function): PrimitiveTemplateContext {
        return template ? this.getContext() : null;
    }

    private getContext(): PrimitiveTemplateContext {
        const preview: ApprovalPreviewModel = this.preview || {};
        const resolution: ApprovalResolutionModel = this.resolution || {};
        return {
            data: {
                title: this.title,
                subtitle: this.subtitle,
                risk: normalizeRisk(this.risk),
                reason: this.reason,
                affectedItems: (this.affectedItems || []).map((item: ApprovalAffectedItemModel): object => plainItem(item)),
                selectedItems: this.selected.slice(),
                args: this.getRedactedArgs(),
                preview: {
                    type: this.getPreviewType(),
                    command: this.scrub(preview.command),
                    text: this.scrub(preview.text),
                    fields: (preview.fields || []).map((field: ApprovalPreviewFieldModel): object => ({
                        label: field.label, key: field.key, value: field.value
                    })),
                    bodyKey: preview.bodyKey,
                    files: (preview.files || []).map((file: ApprovalDiffFileModel): object => ({
                        itemId: file.itemId, path: file.path, before: this.scrub(file.before), after: this.scrub(file.after)
                    }))
                },
                resolution: {
                    decision: resolution.decision, by: resolution.by, at: resolution.at, reason: resolution.reason,
                    edited: resolution.edited
                }
            },
            state: this.getTemplateState(),
            actions: this.actions
        };
    }

    private itemContext(item: ApprovalAffectedItemModel): PrimitiveTemplateContext {
        return { data: plainItem(item), state: this.getTemplateState(), actions: this.actions };
    }

    private getTemplateState(): Object {
        return { state: this.getState(), view: this.view, busy: !!this.busy, edited: this.edited, expired: this.expiredPending };
    }

    private getState(): ApprovalCardState {
        return normalizeApprovalState(this.state);
    }

    private getPreviewType(): ApprovalPreviewType {
        return this.showPreview ? normalizePreviewType(this.preview ? this.preview.type : null) : 'None';
    }

    private getEditMode(): ApprovalEditMode {
        return normalizeEditMode(this.editMode);
    }

    private getItemIds(): string[] {
        return (this.affectedItems || []).map((item: ApprovalAffectedItemModel): string => itemId(item));
    }

    private countSelected(): number {
        return this.getItemIds().filter((id: string): boolean => this.selected.indexOf(id) !== -1).length;
    }

    private getMaxVisible(): number {
        const max: number = this.maxVisibleItems;
        if (typeof max !== 'number' || !isFinite(max)) {
            return 5;
        }
        return Math.max(0, Math.floor(max));
    }

    // One mask for redaction and for restoring masked values on Apply, so `mask: ''` cannot overwrite real secrets.
    private getRedactionOptions(): RedactionSettings {
        const settings: RedactionSettings = this.redactionSettings || {};
        const options: RedactionSettings = {};
        for (const key of Object.keys(settings)) {
            (options as { [key: string]: unknown })[key as string] = (settings as { [key: string]: unknown })[key as string];
        }
        options.mask = this.getMask();
        return options;
    }

    private getMask(): string {
        const settings: RedactionSettings = this.redactionSettings || {};
        return typeof settings.mask === 'string' && settings.mask ? settings.mask : DEFAULT_REDACTION_MASK;
    }

    // The redacted copy is memoized and rebuilt only when the working copy or redactionSettings change.
    private getRedactedArgs(): object {
        if (!this.redactedCache) {
            this.redactedCache = {
                value: this.workingArgs === null || this.workingArgs === undefined ? null :
                    redactValue(this.workingArgs, this.getRedactionOptions()) as object
            };
        }
        return this.redactedCache.value;
    }

    private isSecretKey(key: string): boolean {
        const probe: { [key: string]: unknown } = {};
        probe[key as string] = 'x';
        const redacted: { [key: string]: unknown } = redactValue(probe, this.getRedactionOptions()) as { [key: string]: unknown };
        return redacted[key as string] !== 'x';
    }

    private copyArgs(value: object): object {
        return value === null || value === undefined ? null : cloneData(value) as object;
    }

    /**
     * Masks bearer tokens and provider keys in free text (command, text, diff content) unless redaction is disabled.
     *
     * @param {string} text - The text.
     * @returns {string} The text with secrets masked.
     */
    private scrub(text: string): string {
        const value: string = text == null ? '' : String(text);
        const settings: RedactionSettings = this.redactionSettings || {};
        if (!value || settings.enabled === false) {
            return value;
        }
        return redactSecretsInText(value, this.getMask());
    }

    private format(key: string, value: string): string {
        return this.getLocaleString(key).split('{0}').join(value);
    }

    private part(tag: string, className: string, text?: string): HTMLElement {
        const element: HTMLElement = this.createElement(tag, className ? { className: className } : {});
        if (text !== undefined) {
            element.textContent = text;
        }
        return element;
    }
}

/**
 * Returns the id of an affected item: its `id`, or its `label` when the id is empty.
 *
 * @param {ApprovalAffectedItemModel} item - The item.
 * @returns {string} The id.
 */
function itemId(item: ApprovalAffectedItemModel): string {
    return String((item && (item.id || item.label)) || '');
}

/**
 * Returns a plain copy of an affected item for templates.
 *
 * @param {ApprovalAffectedItemModel} item - The item.
 * @returns {Object} The copy.
 */
function plainItem(item: ApprovalAffectedItemModel): object {
    return { id: itemId(item), label: item.label, description: item.description, iconCss: item.iconCss, url: item.url };
}

/**
 * Wraps a TextBox, TextArea or NumericTextBox as a destroyable, enable-able control.
 *
 * @param {Object} control - The control.
 * @returns {CardControl} The wrapper.
 */
function inputControl(control: TextBox | TextArea | NumericTextBox): CardControl {
    return {
        destroy: (): void => control.destroy(),
        setEnabled: (enabled: boolean): void => {
            if (control.enabled !== enabled) {
                control.enabled = enabled;
                control.dataBind();
            }
        }
    };
}

/**
 * Wraps a CheckBox or Switch as a destroyable, enable-able control.
 *
 * @param {Object} control - The control.
 * @returns {CardControl} The wrapper.
 */
function checkControl(control: CheckBox | Switch): CardControl {
    return {
        destroy: (): void => control.destroy(),
        setEnabled: (enabled: boolean): void => {
            if (control.disabled !== !enabled) {
                control.disabled = !enabled;
                control.dataBind();
            }
        }
    };
}

/**
 * Removes the error state of an input.
 *
 * @param {HTMLElement} input - The input, or null.
 * @param {HTMLElement} error - The error element, or null.
 * @returns {void}
 */
function hideError(input: HTMLElement, error: HTMLElement): void {
    if (input) {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
    }
    if (error) {
        error.textContent = '';
        error.setAttribute('hidden', '');
    }
}

/**
 * Tells whether a value is a finite number.
 *
 * @param {number} value - The value.
 * @returns {boolean} `true` for a finite number.
 */
function isNumber(value: number): boolean {
    return typeof value === 'number' && isFinite(value);
}

/**
 * Renders an icon slot with a part class.
 *
 * @param {string} iconCss - Custom icon classes, or empty for the built-in SVG.
 * @param {PrimitiveIconName} name - The built-in icon.
 * @param {string} className - The part class.
 * @returns {Element} The icon.
 */
function partIcon(iconCss: string, name: PrimitiveIconName, className: string): Element {
    const icon: Element = renderIcon(iconCss, name);
    icon.setAttribute('class', icon.getAttribute('class') + ' ' + className);
    return icon;
}

/**
 * Returns the first direct child with a class.
 *
 * @param {HTMLElement} parent - The parent.
 * @param {string} className - The class.
 * @returns {HTMLElement} The child, or null.
 */
function findChild(parent: HTMLElement, className: string): HTMLElement {
    for (let index: number = 0; index < parent.children.length; index++) {
        if (parent.children[index as number].classList.contains(className)) {
            return parent.children[index as number] as HTMLElement;
        }
    }
    return null;
}

/**
 * Removes every child node of an element.
 *
 * @param {HTMLElement} element - The element.
 * @returns {void}
 */
function clearChildren(element: HTMLElement): void {
    while (element.firstChild) {
        element.removeChild(element.firstChild);
    }
}

/**
 * Sets or removes the `hidden` attribute.
 *
 * @param {HTMLElement} element - The element.
 * @param {boolean} hide - `true` to hide.
 * @returns {void}
 */
function toggleHidden(element: HTMLElement, hide: boolean): void {
    if (hide) {
        element.setAttribute('hidden', '');
    } else {
        element.removeAttribute('hidden');
    }
}
