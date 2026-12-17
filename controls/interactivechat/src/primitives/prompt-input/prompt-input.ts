// eslint-disable-next-line @typescript-eslint/triple-slash-reference
///<reference path='../common/base-model.d.ts'/>
import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Complex, Collection, ChildProperty, EventHandler, getUniqueID, extend, Browser } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { TextArea } from '@syncfusion/ej2-inputs';
import { Message, MessageCloseEventArgs } from '@syncfusion/ej2-notifications';
import { Tooltip, TooltipEventArgs } from '@syncfusion/ej2-popups';
import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';
import { FloatingHandle, openFloating } from '../common/floating';
import { renderIcon, PrimitiveIconName } from '../common/icons';
import { formatBytes } from '../common/format';
import { createSafeLink, isSafeUrl } from '../common/url';
import { setTokens } from '../common/dom';
import { PromptInputStatus, PromptInputMode, PromptInputAttachmentStatus, PromptInputRejectReason, PromptInputMethod, PromptInputLayout, PromptInputSubmitView, PromptInputFileLike, canSend, submitView, validateFiles, resolveMode, clampRows, counterState, fileKind, fileExtension, middleEllipsis, inputMethodOf, isRunning, isSafePreviewSource } from './core';
import { PromptInputPrimitiveModel, PromptInputAttachmentModel, PromptInputContextItemModel, PromptInputToolbarItemModel, PromptInputDictationSettingsModel } from './prompt-input-model';

export { PromptInputStatus, PromptInputMode, PromptInputAttachmentStatus, PromptInputRejectReason, PromptInputMethod };

/**
 * An attachment of the message. The application owns the upload: it sets `status` and reports progress with
 * `updateAttachment`.
 */
export class PromptInputAttachment extends ChildProperty<PromptInputAttachment> {
    /**
     * The attachment id. Generated when empty.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * The file name.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * The MIME type.
     *
     * @default ''
     */
    @Property('')
    public type: string;

    /**
     * The size in bytes.
     *
     * @default 0
     */
    @Property(0)
    public size: number;

    /**
     * The attachment status.
     *
     * @isenumeration true
     * @default 'Ready'
     * @asptype PromptInputAttachmentStatus
     */
    @Property('Ready')
    public status: PromptInputAttachmentStatus;

    /**
     * The upload progress, from 0 to 100. `null` is indeterminate while uploading.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType double?
     */
    @Property(null)
    public progress: number;

    /**
     * The final location. Rendered as an Open link in the preview only when it passes `isSafeUrl`.
     *
     * @default ''
     */
    @Property('')
    public url: string;

    /**
     * The thumbnail source.
     *
     * @default ''
     */
    @Property('')
    public previewUrl: string;

    /**
     * The error text shown on the chip when `status` is `Error`.
     *
     * @default ''
     */
    @Property('')
    public errorText: string;

    /**
     * Application data. Passed through in the payload and never rendered.
     *
     * @default null
     * @aspdefaultvalueignore
     */
    @Property(null)
    public data: Object;
}

/**
 * A context item sent with the message and shown as a chip above the input.
 */
export class PromptInputContextItem extends ChildProperty<PromptInputContextItem> {
    /**
     * The item id.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * The kind (for example `file`, `selection`, `url` or `mention`), written as `data-kind`.
     *
     * @default ''
     */
    @Property('')
    public kind: string;

    /**
     * The chip label.
     *
     * @default ''
     */
    @Property('')
    public label: string;

    /**
     * The value sent in the payload. Never rendered.
     *
     * @default null
     * @aspdefaultvalueignore
     */
    @Property(null)
    public value: Object | string;

    /**
     * CSS classes of the chip icon.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * Whether the chip can be removed.
     *
     * @default true
     */
    @Property(true)
    public removable: boolean;

    /**
     * Whether the item survives `clearOnSend`.
     *
     * @default false
     */
    @Property(false)
    public persistent: boolean;
}

/**
 * A toolbar button.
 */
export class PromptInputToolbarItem extends ChildProperty<PromptInputToolbarItem> {
    /**
     * The item id.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * The accessible name. Shown next to the icon at `wide`.
     *
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * CSS classes of the icon.
     *
     * @default ''
     */
    @Property('')
    public iconCss: string;

    /**
     * The tooltip. The accessible name is used when empty.
     *
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * The group the item belongs to.
     *
     * @isenumeration true
     * @default 'Start'
     * @aspdefaultvalue 'Start'
     */
    @Property('Start')
    public align: 'Start' | 'End';

    /**
     * Whether the item is a toggle. `aria-pressed` follows `pressed`; the application flips it.
     *
     * @default false
     */
    @Property(false)
    public toggle: boolean;

    /**
     * The pressed state of a toggle item.
     *
     * @default false
     */
    @Property(false)
    public pressed: boolean;

    /**
     * Whether the item is disabled.
     *
     * @default false
     */
    @Property(false)
    public disabled: boolean;
}

/**
 * A dictation engine that replaces the Web Speech API.
 */
export interface PromptInputDictationProvider {
    /**
     * Starts recognition. `onResult` receives the transcript and whether it is final; `onEnd` ends the session,
     * with an error name when recognition failed.
     *
     * @param {Function} onResult - Called with the transcript.
     * @param {Function} onEnd - Called when recognition ends.
     * @returns {void}
     */
    start(onResult: (text: string, isFinal: boolean) => void, onEnd: (error?: string) => void): void;

    /**
     * Stops recognition and keeps the transcript.
     *
     * @returns {void}
     */
    stop(): void;

    /**
     * Aborts recognition and discards the transcript.
     *
     * @returns {void}
     */
    abort(): void;
}

/**
 * Dictation settings.
 */
export class PromptInputDictationSettings extends ChildProperty<PromptInputDictationSettings> {
    /**
     * The recognition language (for example `en-US`). Empty uses the control locale, then `en-US`.
     *
     * @default ''
     */
    @Property('')
    public lang: string;

    /**
     * A custom recognition engine. Empty uses the Web Speech API.
     *
     * @default null
     * @aspdefaultvalueignore
     */
    @Property(null)
    public provider: PromptInputDictationProvider;
}

/**
 * The message sent by the control.
 */
export interface PromptInputPayload {
    /**
     * The text, trimmed unless `trimOnSend` is false.
     */
    text: string;
    /**
     * The `Ready` attachments.
     */
    attachments: PromptInputAttachmentModel[];
    /**
     * The context items.
     */
    context: PromptInputContextItemModel[];
    /**
     * A deep copy of `payloadData`.
     */
    data: Object;
    /**
     * How the text was entered.
     */
    inputMethod: PromptInputMethod;
}

/**
 * Arguments of the `valueChange` event.
 */
export interface PromptInputValueEventArgs {
    /**
     * The new value.
     */
    value: string;
    /**
     * The previous value.
     */
    previousValue: string;
    /**
     * `true` when the user typed the change.
     */
    isInteracted: boolean;
}

/**
 * Arguments of the `beforeSend` event, raised before a message is sent.
 */
export interface PromptInputSendEventArgs {
    /**
     * The message to send.
     */
    payload: PromptInputPayload;
    /**
     * Set to `true` to keep the draft.
     */
    cancel: boolean;
}

/**
 * Arguments of the `beforeStop` event, raised before a run is stopped.
 */
export interface PromptInputStopEventArgs {
    /**
     * The status at the time of the request.
     */
    status: PromptInputStatus;
    /**
     * Set to `true` to keep the run going.
     */
    cancel: boolean;
}

/**
 * Arguments of the attachment events.
 */
export interface PromptInputAttachmentEventArgs {
    /**
     * The attachment.
     */
    attachment: PromptInputAttachmentModel;
    /**
     * The file, when the user just added it.
     */
    file?: File;
    /**
     * Set to `true` to cancel the add, removal or preview.
     */
    cancel: boolean;
}

/**
 * Arguments of the `attachmentRejected` event.
 */
export interface PromptInputAttachmentRejectedEventArgs {
    /**
     * The rejected file.
     */
    file: File;
    /**
     * Why it was rejected.
     */
    reason: PromptInputRejectReason;
    /**
     * The localized message shown in the notice.
     */
    message: string;
}

/**
 * Arguments of the `contextRemove` event.
 */
export interface PromptInputContextEventArgs {
    /**
     * The context item.
     */
    item: PromptInputContextItemModel;
    /**
     * Set to `true` to keep the item.
     */
    cancel: boolean;
}

/**
 * Arguments of the `toolbarItemClick` event.
 */
export interface PromptInputToolbarEventArgs {
    /**
     * The toolbar item.
     */
    item: PromptInputToolbarItemModel;
    /**
     * Set to `true` to cancel.
     */
    cancel: boolean;
}

/**
 * Arguments of the dictation events.
 */
export interface PromptInputDictationEventArgs {
    /**
     * The transcript, on `dictationEnd`.
     */
    transcript?: string;
    /**
     * `true` when the user cancelled.
     */
    cancelled?: boolean;
    /**
     * The error name, when recognition failed.
     */
    error?: string;
    /**
     * Set to `true` to cancel the start.
     */
    cancel?: boolean;
}

interface SpeechResultEvent {
    resultIndex: number;
    results: { isFinal: boolean; 0: { transcript: string } }[];
}

interface SpeechErrorEvent {
    error: string;
}

interface SpeechRecognizer {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    onresult: (event: SpeechResultEvent) => void;
    onerror: (event: SpeechErrorEvent) => void;
    onend: () => void;
    start(): void;
    stop(): void;
    abort(): void;
}

interface RecognizerWindow extends Window {
    SpeechRecognition?: new () => SpeechRecognizer;
    webkitSpeechRecognition?: new () => SpeechRecognizer;
}

const CONTEXT_ICONS: { [kind: string]: PrimitiveIconName } = { selection: 'edit', sql: 'code', table: 'file', url: 'external', file: 'file' };

interface AttachmentView {
    id: string;
    chip: HTMLElement;
    body: HTMLButtonElement;
    remove: HTMLButtonElement;
    bodyButton: Button;
    removeButton: Button;
    status?: string;
    objectUrl: string;
}

const NOTICE_MS: number = 5000;
const COUNTER_RATIO: number = 0.8;
const NAME_LIMIT: number = 28;

/**
 * The PromptInput primitive is the composer of a chat: a text input with a send button, attachment chips, context
 * chips, a dropzone and dictation. It never uploads and never changes `status`; the application owns both.
 * ```html
 * <div id="prompt"></div>
 * ```
 * ```typescript
 * <script>
 *   var prompt = new PromptInputPrimitive({ placeholder: 'Ask anything' });
 *   prompt.appendTo('#prompt');
 * </script>
 * ```
 */
@NotifyPropertyChanges
export class PromptInputPrimitive extends PrimitiveBase implements INotifyPropertyChanged {
    /**
     * The text of the input.
     *
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * The placeholder. Empty uses the localized `Ask anything…`.
     *
     * @default ''
     */
    @Property('')
    public placeholder: string;

    /**
     * The layout mode.
     *
     * @isenumeration true
     * @default 'Auto'
     * @asptype PromptInputMode
     */
    @Property('Auto')
    public mode: PromptInputMode;

    /**
     * The smallest number of rows in the multi-row layout.
     *
     * @default 1
     */
    @Property(1)
    public minRows: number;

    /**
     * The largest number of rows before the input scrolls.
     *
     * @default 8
     */
    @Property(8)
    public maxRows: number;

    /**
     * The soft character limit. Empty means no limit. Typing past it is allowed; sending is not.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType int?
     */
    @Property(null)
    public maxLength: number;

    /**
     * Whether the counter is shown once the text reaches 80% of `maxLength`.
     *
     * @default true
     */
    @Property(true)
    public showCounter: boolean;

    /**
     * The accessible name of the input. Empty uses the localized `Message`.
     *
     * @default ''
     */
    @Property('')
    public ariaLabel: string;

    /**
     * The run state. The application sets it; the control never changes it.
     *
     * @isenumeration true
     * @default 'Ready'
     * @asptype PromptInputStatus
     */
    @Property('Ready')
    public status: PromptInputStatus;

    /**
     * The error text shown above the input when `status` is `Error`.
     *
     * @default ''
     */
    @Property('')
    public errorText: string;

    /**
     * Whether the submit button offers Stop while a run is in progress.
     *
     * @default true
     */
    @Property(true)
    public showStop: boolean;

    /**
     * Whether Enter sends. When false, Enter inserts a line break and Ctrl/Cmd+Enter sends.
     *
     * @default true
     */
    @Property(true)
    public submitOnEnter: boolean;

    /**
     * Whether a successful send clears the draft.
     *
     * @default true
     */
    @Property(true)
    public clearOnSend: boolean;

    /**
     * Whether the sent text is trimmed.
     *
     * @default true
     */
    @Property(true)
    public trimOnSend: boolean;

    /**
     * Whether an empty input can be sent.
     *
     * @default false
     */
    @Property(false)
    public allowEmptySend: boolean;

    /**
     * Application data copied into the payload. Never rendered.
     *
     * @default null
     * @aspdefaultvalueignore
     */
    @Property(null)
    public payloadData: Object;

    /**
     * Whether files can be attached.
     *
     * @default true
     */
    @Property(true)
    public allowAttachments: boolean;

    /**
     * The accepted file types: comma-separated MIME types, `type/*` wildcards or extensions. Empty accepts any type.
     *
     * @default ''
     */
    @Property('')
    public allowedTypes: string;

    /**
     * The maximum number of attachments.
     *
     * @default 10
     */
    @Property(10)
    public maxAttachments: number;

    /**
     * The maximum file size in bytes.
     *
     * @default 20971520
     */
    @Property(20971520)
    public maxFileSize: number;

    /**
     * The attachments.
     *
     * @default []
     */
    @Collection<PromptInputAttachmentModel>([], PromptInputAttachment)
    public attachments: PromptInputAttachmentModel[];

    /**
     * Where files can be dropped: `Self`, `Document` or a CSS selector.
     *
     * @default 'Self'
     */
    @Property('Self')
    public dropTarget: string;

    /**
     * Whether the inline dropzone is shown.
     *
     * @default false
     */
    @Property(false)
    public showDropzone: boolean;

    /**
     * The context items, shown as chips above the input.
     *
     * @default []
     */
    @Collection<PromptInputContextItemModel>([], PromptInputContextItem)
    public contextItems: PromptInputContextItemModel[];

    /**
     * Whether dictation is offered.
     *
     * @default true
     */
    @Property(true)
    public allowDictation: boolean;

    /**
     * The dictation settings.
     *
     * @default {}
     */
    @Complex<PromptInputDictationSettingsModel>({}, PromptInputDictationSettings)
    public dictationSettings: PromptInputDictationSettingsModel;

    /**
     * The extra toolbar buttons.
     *
     * @default []
     */
    @Collection<PromptInputToolbarItemModel>([], PromptInputToolbarItem)
    public toolbarItems: PromptInputToolbarItemModel[];

    /**
     * Whether the control is disabled.
     *
     * @default false
     */
    @Property(false)
    public disabled: boolean;

    /**
     * Whether the control is read-only.
     *
     * @default false
     */
    @Property(false)
    public readonly: boolean;

    /**
     * CSS classes of the attach icon. Empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public attachIconCss: string;

    /**
     * CSS classes of the microphone icon. Empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public micIconCss: string;

    /**
     * CSS classes of the send icon. Empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public sendIconCss: string;

    /**
     * CSS classes of the stop icon. Empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public stopIconCss: string;

    /**
     * CSS classes of the remove icon. Empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public removeIconCss: string;

    /**
     * CSS classes of the dropzone icon. Empty uses the built-in icon.
     *
     * @default ''
     */
    @Property('')
    public dropIconCss: string;

    /**
     * CSS classes of the file glyph by extension (for example `{ pdf: 'e-icons e-pdf' }`).
     *
     * @default null
     * @aspdefaultvalueignore
     */
    @Property(null)
    public fileIconCss: { [extension: string]: string };

    /**
     * The template rendered above the context row. Receives `{ data, state, actions }`.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType string
     */
    @Property(null)
    public headerTemplate: string | Function;

    /**
     * The template rendered below the toolbar. Receives `{ data, state, actions }`.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType string
     */
    @Property(null)
    public footerTemplate: string | Function;

    /**
     * The template rendered in the tools group. Receives `{ data, state, actions }`.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType string
     */
    @Property(null)
    public toolsTemplate: string | Function;

    /**
     * The template rendered in the actions group. Receives `{ data, state, actions }`.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType string
     */
    @Property(null)
    public actionsTemplate: string | Function;

    /**
     * The template rendered inside an attachment chip. Receives `{ data, state, actions }`.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType string
     */
    @Property(null)
    public attachmentTemplate: string | Function;

    /**
     * The template rendered inside a context chip. Receives `{ data, state, actions }`.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType string
     */
    @Property(null)
    public contextItemTemplate: string | Function;

    /**
     * Triggers when the PromptInput is created.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Object>;

    /**
     * Triggers when `value` changes.
     *
     * @event valueChange
     */
    @Event()
    public valueChange: EmitType<PromptInputValueEventArgs>;

    /**
     * Triggers before a message is sent. Cancel it to keep the draft.
     *
     * @event beforeSend
     */
    @Event()
    public beforeSend: EmitType<PromptInputSendEventArgs>;

    /**
     * Triggers before a run is stopped. Cancel it to keep the run going. The control never changes `status`.
     *
     * @event beforeStop
     */
    @Event()
    public beforeStop: EmitType<PromptInputStopEventArgs>;

    /**
     * Triggers before an attachment is added. The handler may set `attachment.status` to `Uploading`.
     *
     * @event attachmentAdd
     */
    @Event()
    public attachmentAdd: EmitType<PromptInputAttachmentEventArgs>;

    /**
     * Triggers before an attachment is removed.
     *
     * @event attachmentRemove
     */
    @Event()
    public attachmentRemove: EmitType<PromptInputAttachmentEventArgs>;

    /**
     * Triggers before an attachment preview opens.
     *
     * @event attachmentPreview
     */
    @Event()
    public attachmentPreview: EmitType<PromptInputAttachmentEventArgs>;

    /**
     * Triggers when a file is rejected.
     *
     * @event attachmentRejected
     */
    @Event()
    public attachmentRejected: EmitType<PromptInputAttachmentRejectedEventArgs>;

    /**
     * Triggers before a context item is removed.
     *
     * @event contextRemove
     */
    @Event()
    public contextRemove: EmitType<PromptInputContextEventArgs>;

    /**
     * Triggers when a toolbar item is clicked.
     *
     * @event toolbarItemClick
     */
    @Event()
    public toolbarItemClick: EmitType<PromptInputToolbarEventArgs>;

    /**
     * Triggers before dictation starts.
     *
     * @event dictationStart
     */
    @Event()
    public dictationStart: EmitType<PromptInputDictationEventArgs>;

    /**
     * Triggers when dictation ends.
     *
     * @event dictationEnd
     */
    @Event()
    public dictationEnd: EmitType<PromptInputDictationEventArgs>;

    private inputEl: HTMLTextAreaElement;
    private textArea: TextArea;
    private mainEl: HTMLElement;
    private bodyEl: HTMLElement;
    private inputGroup: HTMLElement;
    private toolbarEl: HTMLElement;
    private toolsEl: HTMLElement;
    private toolsHost: HTMLElement;
    private actionsEl: HTMLElement;
    private actionsHost: HTMLElement;
    private counterEl: HTMLElement;
    private recordingEl: HTMLElement;
    private interimEl: HTMLElement;
    private timerEl: HTMLElement;
    private recordStarted: number;
    private recordTimer: number;
    private attachEl: HTMLButtonElement;
    private attachButton: Button;
    private fileInput: HTMLInputElement;
    private micEl: HTMLButtonElement;
    private micButton: Button;
    private submitEl: HTMLButtonElement;
    private submitButton: Button;
    private moreEl: HTMLButtonElement;
    private moreButton: Button;
    private headerEl: HTMLElement;
    private footerEl: HTMLElement;
    private errorHost: HTMLElement;
    private errorMessage: Message;
    private noticeHost: HTMLElement;
    private noticeMessage: Message;
    private noticeTimer: number;
    private contextEl: HTMLElement;

    private attachmentsEl: HTMLElement;
    private attachmentViews: { [id: string]: AttachmentView };
    private dropzoneEl: HTMLElement;
    private overlayEl: HTMLElement;
    private browseButton: Button;
    private tooltip: Tooltip;
    private itemButtons: Button[];
    private floating: FloatingHandle;
    private dragTarget: EventTarget;
    private dragDepth: number;
    private composing: boolean;
    private layoutMode: PromptInputLayout;
    private sizeName: string;
    private resizeObserver: { disconnect(): void; observe(element: Element): void };
    private resizeFrame: number;
    private heightFrame: number;
    private usedKeyboard: boolean;
    private usedVoice: boolean;
    private recording: boolean;
    private recognizer: SpeechRecognizer;
    private providerActive: boolean;
    private pendingFiles: { [id: string]: File };
    private objectUrls: { [id: string]: string };
    private idPrefix: string;

    /**
     * Constructor of the PromptInput.
     *
     * @param {PromptInputPrimitiveModel} options - The model.
     * @param {string | HTMLElement} element - The element or selector to render on.
     */
    public constructor(options?: PromptInputPrimitiveModel, element?: string | HTMLElement) {
        super(options, element);
    }

    /**
     * Returns the component name.
     *
     * @returns {string} `promptinput`.
     * @private
     */
    protected getComponentName(): string {
        return 'promptinput';
    }

    /**
     * Returns the persisted state: `value` only. Attachments are never persisted.
     *
     * @returns {string} The persisted data.
     * @private
     */
    protected getPersistData(): string {
        return this.addOnPersist(['value']);
    }

    /**
     * Returns the default English strings of the `promptinput` L10n namespace.
     *
     * @returns {Object} The strings by key.
     * @private
     */
    protected defaultLocale(): { [key: string]: string } {
        return {
            placeholder: 'Ask anything…', message: 'Message', send: 'Send', stop: 'Stop', attach: 'Attach files',
            attachments: 'Attachments', removeFile: 'Remove {0}', removeContext: 'Remove {0}', preview: 'Preview {0}',
            open: 'Open', uploading: 'Uploading… {0}', uploadFailed: 'Upload failed', waitForUploads: 'Wait for uploads to finish',
            dropTitle: 'Drop files to attach', dropLimits: 'Up to {0} files, {1} each', dropBrowse: 'Browse files',
            dropInline: 'Drag and drop files here', rejectCount: 'You can attach up to {0} files.',
            rejectType: '{0} isn\'t a supported file type.', rejectSize: '{0} is larger than {1}.', dictate: 'Dictate',
            dictation: 'Dictation', listening: 'Listening…', cancelDictation: 'Cancel', insertTranscript: 'Done',
            micBlocked: 'Microphone access is blocked.', more: 'More', fileAttached: '{0} attached', fileRemoved: '{0} removed',
            dictationStarted: 'Dictation started', dictationEnded: 'Dictation ended', messageSent: 'Message sent'
        };
    }

    /**
     * Renders the composer: header, messages, dropzone, chips, the input and the toolbar.
     *
     * @returns {void}
     * @private
     */
    protected render(): void {
        this.idPrefix = this.element.id || getUniqueID('e-promptinput');
        this.attachmentViews = {};
        this.pendingFiles = {};
        this.objectUrls = {};
        this.itemButtons = [];
        this.layoutMode = 'single';
        this.sizeName = 'wide';
        this.usedKeyboard = !!(this.value || '').length;
        this.buildStructure();
        this.buildInput();
        this.buildToolbar();
        this.buildTooltip();
        this.renderMessages();
        this.renderContext();
        this.renderAttachments();
        this.renderDropzone();
        this.renderRegions();
        this.wireInput();
        this.wireDrag();
        this.observeSize();
        this.updateAll();
    }

    /**
     * Applies property changes, patching only the affected regions.
     *
     * @param {PromptInputPrimitiveModel} newProp - The new values.
     * @param {PromptInputPrimitiveModel} oldProp - The old values.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: PromptInputPrimitiveModel, oldProp: PromptInputPrimitiveModel): void {
        super.onPropertyChanged(newProp, oldProp);
        const props: string[] = Object.keys(newProp);
        if (props.indexOf('value') !== -1) {
            this.applyValue(false);
        }
        if (props.indexOf('attachments') !== -1) {
            this.renderAttachments();
        }
        if (props.indexOf('contextItems') !== -1) {
            this.renderContext();
        }
        if (this.needsToolbar(props)) {
            this.renderToolbarItems();
        }
        if (props.indexOf('showDropzone') !== -1 || props.indexOf('allowAttachments') !== -1 || props.indexOf('allowedTypes') !== -1 ||
            props.indexOf('maxAttachments') !== -1 || props.indexOf('maxFileSize') !== -1) {
            this.renderDropzone();
            this.syncAttach();
        }
        if (props.indexOf('dropTarget') !== -1) {
            this.unwireDrag();
            this.wireDrag();
        }
        if (props.indexOf('headerTemplate') !== -1 || props.indexOf('footerTemplate') !== -1 ||
            props.indexOf('toolsTemplate') !== -1 || props.indexOf('actionsTemplate') !== -1 ||
            props.indexOf('attachmentTemplate') !== -1 || props.indexOf('contextItemTemplate') !== -1) {
            this.renderRegions();
        }
        if (props.indexOf('cssClass') !== -1) {
            this.readSizeLimits();
        }
        this.updateAll();
        this.forwardToChildren(props);
    }

    /**
     * Destroys the PromptInput and removes everything it added.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        if (this.recording) {
            this.stopDictation(false);
        }
        this.closeFloating();
        this.clearNoticeTimer();
        this.cancelFrames();
        this.unwireDrag();
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        this.revokeAll();
        this.destroyChildren();
        this.removeOwnedNodes();
        super.destroy();
    }

    /**
     * Moves focus to the input.
     *
     * @returns {void}
     */
    public focusInput(): void {
        if (this.inputEl) {
            this.inputEl.focus();
        }
    }

    /**
     * Clears the value, the attachments and the context items whose `persistent` is false, and revokes every object
     * URL the control created.
     *
     * @returns {void}
     */
    public clear(): void {
        const kept: PromptInputContextItemModel[] = (this.contextItems || [])
            .filter((item: PromptInputContextItemModel): boolean => !!item.persistent);
        this.revokeAll();
        this.setProperties({ value: '', attachments: [], contextItems: kept }, false);
    }

    /**
     * Adds files through the same validation as the attach button, paste and drop.
     *
     * @param {File[] | FileList} files - The files.
     * @returns {void}
     */
    public addFiles(files: File[] | FileList): void {
        this.intake(files, false);
    }

    /**
     * Reports an attachment change, for example upload progress. Unknown ids are ignored.
     *
     * @param {string} id - The attachment id.
     * @param {PromptInputAttachmentModel} changes - The changed fields.
     * @returns {void}
     */
    public updateAttachment(id: string, changes: PromptInputAttachmentModel): void {
        const current: PromptInputAttachmentModel[] = (this.attachments || []).slice();
        const index: number = this.indexOf(current, id);
        if (index === -1) {
            return;
        }
        const next: PromptInputAttachmentModel = extend({}, current[index as number], {}, true) as PromptInputAttachmentModel;
        extend(next, changes || {}, {}, true);
        current[index as number] = next;
        this.setProperties({ attachments: current }, false);
    }

    /**
     * Removes an attachment without raising `attachmentRemove`, and revokes its object URL.
     *
     * @param {string} id - The attachment id.
     * @returns {void}
     */
    public removeAttachment(id: string): void {
        this.dropAttachment(id);
    }

    /**
     * Returns the payload the next send would carry.
     *
     * @returns {PromptInputPayload} The payload.
     */
    public getPayload(): PromptInputPayload {
        return this.buildPayload();
    }

    /**
     * Sends the current draft, exactly like the submit button.
     *
     * @returns {boolean} `false` when sending is unavailable or the event was cancelled.
     */
    public send(): boolean {
        return this.requestSend();
    }

    /**
     * Requests a stop, exactly like the submit button during a run. The control does not change `status`.
     *
     * @returns {void}
     */
    public stop(): void {
        this.requestStop();
    }

    /**
     * Starts dictation, exactly like the microphone button.
     *
     * @returns {void}
     */
    public startDictation(): void {
        this.beginDictation();
    }

    /**
     * Stops dictation.
     *
     * @param {boolean} insert - Whether the transcript is inserted. Default `true`.
     * @returns {void}
     */
    public stopDictation(insert: boolean = true): void {
        this.endDictation(insert);
    }

    private buildStructure(): void {
        this.element.setAttribute('role', 'group');
        this.headerEl = this.part('div', 'e-promptinput-header');
        this.errorHost = this.part('div', 'e-promptinput-error');
        this.noticeHost = this.part('div', 'e-promptinput-notice');
        this.dropzoneEl = this.part('div', 'e-promptinput-dropzone');
        this.contextEl = this.part('div', 'e-promptinput-context');
        this.attachmentsEl = this.part('div', 'e-promptinput-attachments');
        this.mainEl = this.part('div', 'e-promptinput-main');
        this.bodyEl = this.part('div', 'e-promptinput-body');
        this.toolbarEl = this.part('div', 'e-promptinput-toolbar');
        this.footerEl = this.part('div', 'e-promptinput-footer');
        this.overlayEl = this.part('div', 'e-promptinput-dropzone');
        this.overlayEl.setAttribute('data-variant', 'overlay');
        this.overlayEl.hidden = true;
        this.mainEl.appendChild(this.bodyEl);
        this.mainEl.appendChild(this.toolbarEl);
        const nodes: HTMLElement[] = [this.headerEl, this.errorHost, this.noticeHost, this.dropzoneEl, this.contextEl,
            this.attachmentsEl, this.mainEl, this.footerEl, this.overlayEl];
        for (const node of nodes) {
            this.element.appendChild(node);
        }
        this.moveLiveRegion();
    }

    private buildInput(): void {
        this.inputEl = this.createElement('textarea', { className: 'e-promptinput-textarea' }) as HTMLTextAreaElement;
        this.bodyEl.appendChild(this.inputEl);
        this.textArea = new TextArea({
            value: this.value || '', placeholder: this.placeholderText(), floatLabelType: 'Never', resizeMode: 'None',
            rows: this.rowCount(this.minRows), enabled: !this.disabled, readonly: this.readonly, enableRtl: this.enableRtl,
            cssClass: 'e-promptinput-input', locale: this.locale
        });
        this.textArea.appendTo(this.inputEl);
        this.inputGroup = this.inputEl.parentElement;
        this.inputEl.setAttribute('aria-label', this.labelText());
        this.inputEl.setAttribute('aria-multiline', 'false');
    }

    private buildToolbar(): void {
        this.toolsEl = this.part('div', 'e-promptinput-tools');
        this.toolsHost = this.part('span', 'e-promptinput-tools-host');
        this.actionsEl = this.part('div', 'e-promptinput-actions');
        this.actionsHost = this.part('span', 'e-promptinput-actions-host');
        this.counterEl = this.part('span', 'e-promptinput-counter');
        this.attachEl = this.iconButton('e-promptinput-attach', 'attach');
        this.micEl = this.iconButton('e-promptinput-mic', 'mic');
        this.submitEl = this.createElement('button', { attrs: { type: 'button' } }) as HTMLButtonElement;
        this.toolsEl.appendChild(this.attachEl);
        this.toolsEl.appendChild(this.toolsHost);
        this.actionsEl.appendChild(this.counterEl);
        this.actionsEl.appendChild(this.actionsHost);
        this.moreEl = this.iconButton('e-promptinput-more', 'more');
        this.moreEl.hidden = true;
        this.actionsEl.appendChild(this.moreEl);
        this.actionsEl.appendChild(this.micEl);
        this.actionsEl.appendChild(this.submitEl);
        this.toolbarEl.appendChild(this.toolsEl);
        this.toolbarEl.appendChild(this.part('span', 'e-promptinput-spacer'));
        this.toolbarEl.appendChild(this.actionsEl);
        this.buildRecordingBar();
        this.buildMirror();
        this.attachButton = this.mountButton(this.attachEl, 'e-flat e-icon-btn', false);
        this.micButton = this.mountButton(this.micEl, 'e-flat e-icon-btn', false);
        this.submitButton = this.mountButton(this.submitEl, 'e-icon-btn e-promptinput-submit', true);
        this.moreButton = this.mountButton(this.moreEl, 'e-flat e-icon-btn', false);
        this.buildSubmitLayers();
        this.fileInput = this.createElement('input', {
            attrs: { type: 'file', tabindex: '-1', 'aria-hidden': 'true' }
        }) as HTMLInputElement;
        this.fileInput.className = 'e-promptinput-file';
        this.toolsEl.appendChild(this.fileInput);
        EventHandler.add(this.attachEl, 'click', this.onAttachClick, this);
        EventHandler.add(this.fileInput, 'change', this.onFileChange, this);
        EventHandler.add(this.micEl, 'click', this.onMicClick, this);
        EventHandler.add(this.moreEl, 'click', this.onMoreClick, this);
        EventHandler.add(this.submitEl, 'click', this.onSubmitClick, this);
        this.renderToolbarItems();
    }

    private buildRecordingBar(): void {
        this.recordingEl = this.part('div', 'e-promptinput-recording');
        this.recordingEl.setAttribute('role', 'group');
        this.recordingEl.setAttribute('aria-label', this.getLocaleString('dictation'));
        this.recordingEl.hidden = true;
        const cancel: HTMLButtonElement = this.part('button', 'e-promptinput-record-cancel') as HTMLButtonElement;
        cancel.type = 'button';
        cancel.disabled = this.disabled;
        cancel.textContent = this.getLocaleString('cancelDictation');
        const status: HTMLElement = this.part('span', 'e-promptinput-record-status');
        status.appendChild(this.part('span', 'e-promptinput-record-dot'));
        status.appendChild(this.part('span', 'e-promptinput-record-label', this.getLocaleString('listening')));
        const meter: HTMLElement = this.part('span', 'e-promptinput-record-meter');
        meter.setAttribute('aria-hidden', 'true');
        this.timerEl = this.part('span', 'e-promptinput-record-timer', '0:00');
        this.timerEl.setAttribute('role', 'timer');
        const done: HTMLButtonElement = this.part('button', 'e-promptinput-record-done') as HTMLButtonElement;
        done.type = 'button';
        done.disabled = this.disabled;
        done.textContent = this.getLocaleString('insertTranscript');
        this.recordingEl.appendChild(cancel);
        this.recordingEl.appendChild(status);
        this.recordingEl.appendChild(meter);
        this.recordingEl.appendChild(this.timerEl);
        this.recordingEl.appendChild(done);
        this.toolbarEl.appendChild(this.recordingEl);
        EventHandler.add(cancel, 'click', (): void => this.stopDictation(false), this);
        EventHandler.add(done, 'click', (): void => this.stopDictation(true), this);
    }

    private buildMirror(): void {
        const mirror: HTMLElement = this.part('div', 'e-promptinput-mirror');
        mirror.setAttribute('aria-hidden', 'true');
        this.interimEl = this.part('span', 'e-promptinput-interim');
        mirror.appendChild(this.interimEl);
        this.bodyEl.appendChild(mirror);
    }

    private buildSubmitLayers(): void {
        for (const icon of ['send', 'spinner', 'stop']) {
            const layer: HTMLElement = this.part('span', 'e-promptinput-submit-icon');
            layer.setAttribute('data-icon', icon);
            layer.setAttribute('aria-hidden', 'true');
            const css: string = icon === 'send' ? this.sendIconCss : (icon === 'stop' ? this.stopIconCss : '');
            const name: PrimitiveIconName = icon === 'spinner' ? 'status-running' : icon as PrimitiveIconName;
            layer.appendChild(renderIcon(css, name));
            this.submitEl.appendChild(layer);
        }
    }

    private buildTooltip(): void {
        this.tooltip = new Tooltip({
            target: '[data-pin-tip]', opensOn: 'Hover Focus', openDelay: 400, closeDelay: 0, showTipPointer: false,
            cssClass: 'e-promptinput-tooltip', position: 'BottomCenter', windowCollision: true,
            beforeRender: (args: TooltipEventArgs): void => {
                const target: HTMLElement = args.target as HTMLElement;
                const text: string = target ? target.getAttribute('data-pin-tip') : '';
                if (!text || (window.matchMedia && window.matchMedia('(hover: none)').matches)) {
                    args.cancel = true;
                    return;
                }
                this.tooltip.content = text;
            }
        });
        this.tooltip.appendTo(this.element);
    }

    private wireInput(): void {
        EventHandler.add(this.inputEl, 'input', this.onInput, this);
        EventHandler.add(this.inputEl, 'keydown', this.onKeyDown, this);
        EventHandler.add(this.inputEl, 'paste', this.onPaste, this);
        EventHandler.add(this.inputEl, 'compositionstart', this.onCompositionStart, this);
        EventHandler.add(this.inputEl, 'compositionend', this.onCompositionEnd, this);
        EventHandler.add(this.inputEl, 'blur', this.onBlur, this);
        EventHandler.add(this.attachmentsEl, 'click', this.onAttachmentClick, this);
        EventHandler.add(this.attachmentsEl, 'keydown', this.onAttachmentKey, this);
    }

    private updateAll(): void {
        this.syncInput();
        this.syncSubmit();
        this.syncCounter();
        this.syncMessages();
        this.syncAttach();
        this.syncMic();
        this.syncMore();
        this.syncRecordingButtons();
        this.syncDisabled();
        this.applyLayout();
    }

    private applyValue(interacted: boolean): void {
        const next: string = this.value || '';
        if (this.inputEl && this.inputEl.value !== next) {
            this.inputEl.value = next;
            if (this.textArea) {
                this.textArea.setProperties({ value: next }, true);
            }
        }
        this.syncInput();
        this.syncCounter();
        this.syncSubmit();
        this.applyLayout();
        if (!interacted) {
            this.raiseValue(next, false);
        }
    }

    private raiseValue(next: string, interacted: boolean): void {
        const args: PromptInputValueEventArgs = { value: next, previousValue: this.value, isInteracted: interacted };
        if (interacted) {
            this.setProperties({ value: next }, true);
        }
        this.trigger('valueChange', args);
    }

    private syncInput(): void {
        if (!this.inputEl) {
            return;
        }
        this.inputEl.setAttribute('placeholder', this.placeholderText());
        this.inputEl.setAttribute('aria-label', this.labelText());
        this.inputEl.setAttribute('enterkeyhint', this.submitOnEnter ? 'send' : 'enter');
        this.inputEl.readOnly = this.readonly || this.recording;
        this.inputEl.disabled = this.disabled;
        this.measureHeight();
    }

    private syncSubmit(): void {
        const view: PromptInputSubmitView = submitView(this.status, this.showStop);
        const running: boolean = isRunning(this.status);
        const available: boolean = canSend(this.sendState());
        const enabled: boolean = !this.disabled && (running ? !view.disabled : available);
        for (const layer of this.layers()) {
            layer.setAttribute('data-active', layer.getAttribute('data-icon') === view.icon ? 'true' : 'false');
        }
        this.submitEl.disabled = !enabled;
        this.submitEl.setAttribute('aria-label', this.getLocaleString(view.labelKey));
        this.submitEl.setAttribute('data-status', String(this.status || 'Ready').toLowerCase());
        if (this.status === 'Submitted') {
            this.submitEl.setAttribute('aria-busy', 'true');
        } else {
            this.submitEl.removeAttribute('aria-busy');
        }
        const waiting: boolean = !running && this.hasUploading();
        this.tip(this.submitEl, waiting ? this.getLocaleString('waitForUploads') : '');
        this.setState({ status: this.status || 'Ready', canSend: !running && available });
    }

    private syncCounter(): void {
        const state: { visible: boolean; over: boolean } = counterState((this.value || '').length, this.maxLength);
        const show: boolean = this.showCounter && state.visible;
        this.counterEl.textContent = show ? (this.value || '').length + '/' + this.maxLength : '';
        this.counterEl.setAttribute('data-over', state.over ? 'true' : 'false');
        this.counterEl.hidden = !show;
        this.describe();
    }

    private syncMessages(): void {
        const failed: boolean = this.status === 'Error' && !!this.errorText;
        this.errorHost.hidden = !failed;
        if (this.errorMessage) {
            this.errorMessage.content = this.errorText || '';
            this.errorMessage.visible = failed;
            this.errorMessage.dataBind();
        } else if (failed) {
            this.errorMessage = this.mountMessage(this.errorHost, 'Error', this.errorText, false);
        }
        if (failed) {
            this.announce(this.errorText, true);
        }
        this.setState({ status: this.status || 'Ready' });
    }

    private syncAttach(): void {
        const allowed: boolean = this.allowAttachments && !this.disabled && !this.readonly;
        this.attachEl.hidden = !this.allowAttachments;
        this.attachEl.disabled = !allowed;
        this.fileInput.hidden = true;
        this.fileInput.multiple = this.maxAttachments !== 1;
        this.fileInput.accept = this.allowedTypes || '';
        this.fileInput.disabled = !allowed;
        this.tip(this.attachEl, this.getLocaleString('attach'));
        this.attachEl.setAttribute('aria-label', this.getLocaleString('attach'));
    }

    private syncMic(): void {
        const supported: boolean = this.dictationAvailable();
        this.micEl.hidden = !supported;
        this.micEl.disabled = !supported || this.disabled || this.readonly || isRunning(this.status) || this.recording;
        this.tip(this.micEl, this.getLocaleString('dictate'));
        this.micEl.setAttribute('aria-label', this.getLocaleString('dictate'));
    }

    private syncRecordingButtons(): void {
        if (!this.recordingEl) {
            return;
        }
        const buttons: HTMLButtonElement[] = Array.prototype.slice.call(this.recordingEl.querySelectorAll('button'));
        for (const button of buttons) {
            button.disabled = this.disabled;
        }
    }

    private syncDisabled(): void {
        this.setState({ disabled: this.disabled || null, readonly: this.readonly || null,
            hasAttachments: (this.attachments || []).length > 0 || null });
        if (this.disabled) {
            this.element.setAttribute('aria-disabled', 'true');
        } else {
            this.element.removeAttribute('aria-disabled');
        }
    }

    private applyLayout(): void {
        const resolved: PromptInputLayout = resolveMode(this.mode, {
            hasLineBreak: (this.value || '').indexOf('\n') !== -1, wraps: this.wraps(),
            hasChips: (this.attachments || []).length > 0 || (this.contextItems || []).length > 0,
            narrow: this.sizeName === 'narrow', recording: this.recording,
            focusedWithContent: this.inputEl && document.activeElement === this.inputEl && !!(this.value || '').length,
            previous: this.layoutMode
        });
        this.layoutMode = resolved;
        this.setState({ mode: resolved });
        this.inputEl.setAttribute('aria-multiline', resolved === 'multi' ? 'true' : 'false');
        this.element.setAttribute('aria-label', this.labelText());
    }

    private measureHeight(): void {
        if (this.heightFrame) {
            window.cancelAnimationFrame(this.heightFrame);
        }
        this.heightFrame = window.requestAnimationFrame((): void => this.writeRows());
    }

    private writeRows(): void {
        this.heightFrame = 0;
        if (!this.inputEl || this.isDestroyed) {
            return;
        }
        const multi: boolean = this.layoutMode === 'multi';
        this.inputEl.rows = 1;
        const style: CSSStyleDeclaration = window.getComputedStyle(this.inputEl);
        const line: number = parseFloat(style.lineHeight) || 0;
        const padding: number = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
        const content: number = line > 0 ? Math.max(1, Math.round((this.inputEl.scrollHeight - padding) / line)) : 1;
        const min: number = this.rowCount(this.minRows);
        const max: number = this.rowCount(this.maxRows);
        const clamped: { rows: number; overflow: boolean } = clampRows(content, min, max);
        const rows: number = multi ? clamped.rows : 1;
        setTokens(this.element, { '--e-promptinput-rows': String(rows) });
        this.inputEl.rows = rows;
        this.setState({ overflow: multi && clamped.overflow || null });
    }

    private wraps(): boolean {
        if (!this.inputEl || this.layoutMode === 'multi') {
            return false;
        }
        return this.inputEl.scrollWidth > this.inputEl.clientWidth + 1;
    }

    private onInput(): void {
        let next: string = this.inputEl.value;
        if (this.mode === 'Single' && next.indexOf('\n') !== -1) {
            next = next.replace(/\r?\n/g, ' ');
            this.inputEl.value = next;
        }
        this.usedKeyboard = true;
        this.raiseValue(next, true);
        this.syncCounter();
        this.syncSubmit();
        this.applyLayout();
        this.measureHeight();
    }

    private onKeyDown(event: KeyboardEvent): void {
        const composing: boolean = !!(event as KeyboardEvent & { isComposing?: boolean }).isComposing || this.composing;
        if (event.key === 'Enter' && !event.shiftKey && !event.altKey && !composing) {
            if (this.recording) {
                event.preventDefault();
                this.stopDictation(true);
                return;
            }
            this.onEnter(event);
        } else if (event.key === 'Escape' && this.recording) {
            event.preventDefault();
            this.stopDictation(false);
        } else if (event.key === 'Escape' && isRunning(this.status)) {
            event.preventDefault();
            this.requestStop();
        } else if (event.key === 'Backspace' && !this.inputEl.value && this.inputEl.selectionStart === 0) {
            const chips: HTMLElement[] = this.chipBodies();
            if (chips.length) {
                event.preventDefault();
                chips[chips.length - 1].focus();
            }
        }
    }

    private onEnter(event: KeyboardEvent): void {
        const combo: boolean = this.submitOnEnter ? !event.ctrlKey && !event.metaKey : event.ctrlKey || event.metaKey;
        if (!combo) {
            return;
        }
        event.preventDefault();
        if (!isRunning(this.status)) {
            this.requestSend();
        }
    }

    private onPaste(event: ClipboardEvent): void {
        const data: DataTransfer = event.clipboardData;
        if (!data) {
            return;
        }
        const files: File[] = Array.prototype.slice.call(data.files || []);
        if (files.length) {
            event.preventDefault();
            if (this.allowAttachments) {
                this.intake(files, true);
            }
            return;
        }
        const text: string = data.getData('text/plain');
        if (this.mode === 'Single' && text.indexOf('\n') !== -1) {
            event.preventDefault();
            this.inputEl.setRangeText(text.replace(/\r?\n/g, ' '), this.inputEl.selectionStart, this.inputEl.selectionEnd, 'end');
            this.onInput();
        }
    }

    private onCompositionStart(): void {
        this.composing = true;
    }

    private onCompositionEnd(): void {
        this.composing = false;
    }

    private onBlur(): void {
        if (this.mode === 'Auto') {
            this.applyLayout();
        }
    }

    private onAttachClick(): void {
        if (!this.fileInput.disabled) {
            this.fileInput.click();
        }
    }

    private onFileChange(): void {
        this.intake(this.fileInput.files, true);
        this.fileInput.value = '';
    }

    private onSubmitClick(): void {
        if (isRunning(this.status)) {
            this.requestStop();
        } else {
            this.requestSend();
        }
    }

    private onMicClick(): void {
        this.beginDictation();
    }

    private requestSend(): boolean {
        if (isRunning(this.status) || !canSend(this.sendState())) {
            return false;
        }
        const args: PromptInputSendEventArgs = { payload: this.buildPayload(), cancel: false };
        this.trigger('beforeSend', args, (observed: PromptInputSendEventArgs): void => {
            if (!observed.cancel) {
                this.afterSend();
            }
        });
        return !args.cancel;
    }

    private afterSend(): void {
        this.announce(this.getLocaleString('messageSent'), false);
        this.usedKeyboard = false;
        this.usedVoice = false;
        if (this.clearOnSend) {
            this.clear();
        }
    }

    private requestStop(): void {
        if (!isRunning(this.status)) {
            return;
        }
        const args: PromptInputStopEventArgs = { status: this.status, cancel: false };
        this.trigger('beforeStop', args);
    }

    private buildPayload(): PromptInputPayload {
        const text: string = this.value || '';
        const typed: boolean = this.usedKeyboard || (!this.usedVoice && !!text);
        const ready: PromptInputAttachmentModel[] = (this.attachments || [])
            .filter((item: PromptInputAttachmentModel): boolean => item.status === 'Ready')
            .map((item: PromptInputAttachmentModel): PromptInputAttachmentModel => ({
                id: item.id, name: item.name, type: item.type, size: item.size, url: item.url, data: item.data
            }));
        const context: PromptInputContextItemModel[] = (this.contextItems || [])
            .map((item: PromptInputContextItemModel): PromptInputContextItemModel => ({
                id: item.id, kind: item.kind, label: item.label, value: item.value
            }));
        return {
            text: this.trimOnSend ? text.trim() : text, attachments: ready, context: context,
            data: extend({}, this.payloadData || {}, {}, true) as object,
            inputMethod: inputMethodOf(typed, this.usedVoice)
        };
    }

    private intake(files: File[] | FileList, shake: boolean): void {
        const list: File[] = Array.prototype.slice.call(files || []);
        if (!list.length || !this.allowAttachments || this.disabled || this.readonly) {
            return;
        }
        const checked: { accepted: File[]; rejected: { file: File; reason: PromptInputRejectReason }[] } =
            validateFiles(list, (this.attachments || []).length, {
                allowedTypes: this.allowedTypes, maxAttachments: this.maxAttachments, maxFileSize: this.maxFileSize
            });
        for (const rejected of checked.rejected) {
            this.reject(rejected.file, rejected.reason, shake);
        }
        for (const accepted of checked.accepted) {
            this.accept(accepted);
        }
    }

    private reject(file: File, reason: PromptInputRejectReason, shake: boolean): void {
        const message: string = this.rejectMessage(file, reason);
        this.trigger('attachmentRejected', { file: file, reason: reason, message: message });
        this.showNotice(message, 'Error');
        if (shake) {
            this.shake();
        }
    }

    private rejectMessage(file: File, reason: PromptInputRejectReason): string {
        const name: string = file.name || '';
        if (reason === 'Type') {
            return this.format('rejectType', name);
        }
        if (reason === 'Size') {
            return this.format('rejectSize', name, formatBytes(this.maxFileSize, this.locale));
        }
        return this.format('rejectCount', String(this.maxAttachments));
    }

    private accept(file: File): void {
        const attachment: PromptInputAttachmentModel = {
            id: getUniqueID('e-pin-file'), name: file.name, type: file.type, size: file.size, status: 'Ready'
        };
        const args: PromptInputAttachmentEventArgs = { file: file, attachment: attachment, cancel: false };
        this.trigger('attachmentAdd', args, (observed: PromptInputAttachmentEventArgs): void => {
            if (!observed.cancel) {
                this.commitAttachment(observed.attachment, file);
            }
        });
    }

    private commitAttachment(attachment: PromptInputAttachmentModel, file: File): void {
        this.pendingFiles[attachment.id] = file;
        const next: PromptInputAttachmentModel[] = (this.attachments || []).slice();
        next.push(attachment);
        this.setProperties({ attachments: next }, false);
        this.announce(this.format('fileAttached', attachment.name), false);
    }

    private dropAttachment(id: string): void {
        const current: PromptInputAttachmentModel[] = this.attachments || [];
        if (this.indexOf(current, id) === -1) {
            return;
        }
        this.revokeOne(id);
        delete this.pendingFiles[id as string];
        this.setProperties({ attachments: current.filter((item: PromptInputAttachmentModel): boolean => item.id !== id) }, false);
    }

    private renderAttachments(): void {
        const current: PromptInputAttachmentModel[] = this.attachments || [];
        const ids: string[] = current.map((item: PromptInputAttachmentModel): string => item.id);
        for (const id of Object.keys(this.attachmentViews)) {
            if (ids.indexOf(id) === -1) {
                this.removeChip(id);
            }
        }
        current.forEach((item: PromptInputAttachmentModel, index: number): void => this.upsertChip(item, index));
        this.attachmentsEl.hidden = !current.length;
        this.attachmentsEl.setAttribute('role', 'list');
        this.attachmentsEl.setAttribute('aria-label', this.getLocaleString('attachments'));
        this.syncSubmit();
        this.applyLayout();
        this.setState({ hasAttachments: current.length > 0 || null });
    }

    private upsertChip(item: PromptInputAttachmentModel, index: number): void {
        let view: AttachmentView = this.attachmentViews[item.id];
        if (!view) {
            view = this.createChip(item);
            this.attachmentViews[item.id] = view;
            view.chip.setAttribute('data-entering', 'true');
        }
        this.fillChip(view, item, index);
        const chips: HTMLElement[] = Array.prototype.slice.call(this.attachmentsEl.children);
        if (chips[index as number] !== view.chip) {
            this.attachmentsEl.insertBefore(view.chip, chips[index as number] || null);
        }
    }

    private createChip(item: PromptInputAttachmentModel): AttachmentView {
        const chip: HTMLElement = this.part('div', 'e-promptinput-attachment');
        chip.setAttribute('role', 'listitem');
        chip.setAttribute('data-id', item.id);
        const body: HTMLButtonElement = this.createElement('button', {
            className: 'e-promptinput-attachment-body', attrs: { type: 'button' }
        }) as HTMLButtonElement;
        const remove: HTMLButtonElement = this.createElement('button', {
            className: 'e-promptinput-attachment-remove', attrs: { type: 'button' }
        }) as HTMLButtonElement;
        remove.appendChild(renderIcon(this.removeIconCss, 'close'));
        chip.appendChild(body);
        chip.appendChild(remove);
        return {
            id: item.id, chip: chip, body: body, remove: remove,
            bodyButton: this.mountButton(body, 'e-flat', false), removeButton: this.mountButton(remove, 'e-flat e-icon-btn', false),
            objectUrl: ''
        };
    }

    private fillChip(view: AttachmentView, item: PromptInputAttachmentModel, index: number): void {
        const kind: 'image' | 'file' = fileKind(item.type) === 'image' && this.previewSource(view, item) ? 'image' : 'file';
        view.chip.setAttribute('data-kind', kind);
        view.chip.setAttribute('data-status', String(item.status || 'Ready').toLowerCase());
        view.chip.style.setProperty('--e-promptinput-chip-index', String(Math.min(index, 4)));
        view.body.setAttribute('aria-label', this.format('preview', item.name));
        view.remove.hidden = this.readonly;
        view.remove.setAttribute('aria-label', this.format('removeFile', item.name));
        this.tip(view.remove, this.format('removeFile', item.name));
        const previous: string = view.status || '';
        this.fillChipBody(view, item, kind);
        this.syncProgress(view, item, previous);
        view.status = String(item.status || 'Ready');
    }

    private fillChipBody(view: AttachmentView, item: PromptInputAttachmentModel, kind: 'image' | 'file'): void {
        const host: HTMLElement = view.body;
        while (host.firstChild) {
            host.removeChild(host.firstChild);
        }
        if (this.attachmentTemplate) {
            const context: PrimitiveTemplateContext = this.templateContext(item);
            this.renderRegion(host, this.attachmentTemplate, context, 'attachmentTemplate', (): void => { return; });
            return;
        }
        if (kind === 'image') {
            host.appendChild(this.thumbnail(view, item));
        } else {
            const text: HTMLElement = this.part('span', 'e-promptinput-attachment-text');
            text.appendChild(this.part('span', 'e-promptinput-attachment-name', this.shortName(item.name)));
            text.appendChild(this.part('span', 'e-promptinput-attachment-meta', this.metaOf(item)));
            host.appendChild(this.glyph(item));
            host.appendChild(text);
        }
    }

    private thumbnail(view: AttachmentView, item: PromptInputAttachmentModel): HTMLElement {
        const image: HTMLImageElement = this.createElement('img', { className: 'e-promptinput-attachment-thumb' }) as HTMLImageElement;
        image.alt = item.name || '';
        const source: string = this.previewSource(view, item);
        if (source) {
            image.src = source;
        }
        return image;
    }

    private previewSource(view: AttachmentView, item: PromptInputAttachmentModel): string {
        if (isSafePreviewSource(item.previewUrl)) {
            return item.previewUrl;
        }
        const file: File = this.pendingFiles[item.id];
        if (file && fileKind(file.type) === 'image') {
            if (!view.objectUrl) {
                view.objectUrl = URL.createObjectURL(file);
                this.objectUrls[item.id] = view.objectUrl;
            }
            return view.objectUrl;
        }
        return isSafePreviewSource(item.url) ? item.url : '';
    }

    private glyph(item: PromptInputAttachmentModel): HTMLElement {
        const host: HTMLElement = this.part('span', 'e-promptinput-attachment-glyph');
        const extension: string = fileExtension(item.name);
        const mapped: string = this.fileIconCss && extension ? this.fileIconCss[extension as string] : '';
        host.appendChild(renderIcon(mapped || '', fileKind(item.type) === 'image' ? 'image' : 'file'));
        return host;
    }

    private syncProgress(view: AttachmentView, item: PromptInputAttachmentModel, previous: string): void {
        const host: Element = view.body.querySelector('.e-promptinput-attachment-glyph') || view.body;
        let progress: HTMLElement = view.body.querySelector('.e-promptinput-attachment-progress') as HTMLElement;
        if (item.status === 'Uploading') {
            const determinate: boolean = item.progress != null;
            if (!progress || (progress.getAttribute('data-determinate') === 'true') !== determinate) {
                progress = this.progressOf(item, determinate);
                host.appendChild(progress);
            }
            if (determinate) {
                const value: string = String(Math.round(item.progress));
                setTokens(progress, { '--e-promptinput-upload-progress': value });
                progress.setAttribute('aria-valuenow', value);
            }
        } else {
            const stale: HTMLElement = view.body.querySelector('.e-promptinput-attachment-progress') as HTMLElement;
            if (stale) {
                stale.parentNode.removeChild(stale);
            }
            if (previous === 'Uploading' && item.status === 'Ready' && !this.reducedMotion()) {
                this.showCheck(host);
            }
        }
    }

    private progressOf(item: PromptInputAttachmentModel, determinate: boolean): HTMLElement {
        const progress: HTMLElement = this.part('span', 'e-promptinput-attachment-progress');
        progress.setAttribute('data-determinate', String(determinate));
        progress.setAttribute('role', 'progressbar');
        progress.setAttribute('aria-label', this.format('uploading', item.name));
        progress.setAttribute('aria-valuemin', '0');
        progress.setAttribute('aria-valuemax', '100');
        if (determinate) {
            const svg: Element = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('viewBox', '0 0 24 24');
            svg.setAttribute('aria-hidden', 'true');
            for (const name of ['pin-track', 'pin-bar']) {
                const circle: Element = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                circle.setAttribute('cx', '12');
                circle.setAttribute('cy', '12');
                circle.setAttribute('r', '9');
                circle.setAttribute('pathLength', '100');
                circle.setAttribute('class', name);
                svg.appendChild(circle);
            }
            progress.appendChild(svg);
        } else {
            progress.appendChild(renderIcon('', 'status-running'));
        }
        return progress;
    }

    private showCheck(host: Element): void {
        const check: HTMLElement = this.part('span', 'e-promptinput-attachment-check');
        check.setAttribute('aria-hidden', 'true');
        check.appendChild(renderIcon('', 'check'));
        host.appendChild(check);
        window.setTimeout((): void => {
            if (check.parentNode) {
                check.parentNode.removeChild(check);
            }
        }, this.motionMs() * 2.5);
    }

    private metaOf(item: PromptInputAttachmentModel): string {
        if (item.status === 'Uploading') {
            return this.format('uploading', item.progress == null ? '' : Math.round(item.progress) + '%').trim();
        }
        if (item.status === 'Error') {
            return item.errorText || this.getLocaleString('uploadFailed');
        }
        const extension: string = fileExtension(item.name).toUpperCase();
        const size: string = formatBytes(item.size, this.locale);
        return extension && size ? extension + ' · ' + size : extension || size;
    }

    private reducedMotion(): boolean {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    private motionMs(): number {
        const raw: string = window.getComputedStyle(this.element).getPropertyValue('--e-promptinput-motion-duration');
        const parsed: number = parseFloat(raw);
        return raw.indexOf('ms') === -1 && parsed <= 10 ? parsed * 1000 : (parsed || 200);
    }

    private shortName(name: string): string {
        return middleEllipsis(name || '', NAME_LIMIT);
    }

    private removeChip(id: string): void {
        const view: AttachmentView = this.attachmentViews[id as string];
        if (!view) {
            return;
        }
        delete this.attachmentViews[id as string];
        this.revokeOne(id);
        view.chip.setAttribute('data-leaving', 'true');
        view.chip.setAttribute('aria-hidden', 'true');
        view.chip.setAttribute('inert', '');
        const drop: () => void = (): void => {
            if (view.chip.parentNode) {
                view.chip.parentNode.removeChild(view.chip);
            }
            this.destroyButton(view.bodyButton);
            this.destroyButton(view.removeButton);
        };
        if (this.reducedMotion()) {
            drop();
            return;
        }
        const timer: number = window.setTimeout(drop, this.motionMs());
        EventHandler.add(view.chip, 'animationend', (): void => {
            window.clearTimeout(timer);
            drop();
        }, this);
    }

    private onAttachmentClick(event: MouseEvent): void {
        const chip: HTMLElement = this.chipFrom(event.target as HTMLElement);
        if (!chip) {
            return;
        }
        const id: string = chip.getAttribute('data-id');
        if ((event.target as HTMLElement).closest('.e-promptinput-attachment-remove')) {
            this.requestRemoval(id);
        } else if ((event.target as HTMLElement).closest('.e-promptinput-attachment-body')) {
            this.requestPreview(id, chip);
        }
    }

    private onAttachmentKey(event: KeyboardEvent): void {
        const body: HTMLElement = (event.target as HTMLElement).closest('.e-promptinput-attachment-body') as HTMLElement;
        if (!body) {
            return;
        }
        const bodies: HTMLElement[] = this.chipBodies();
        const index: number = bodies.indexOf(body);
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            const forward: boolean = (event.key === 'ArrowRight') !== this.enableRtl;
            const next: HTMLElement = bodies[index + (forward ? 1 : -1)];
            if (next) {
                next.focus();
            }
        } else if ((event.key === 'Delete' || event.key === 'Backspace') && !this.readonly) {
            event.preventDefault();
            this.requestRemoval(body.parentElement.getAttribute('data-id'));
        }
    }

    private requestRemoval(id: string): void {
        const item: PromptInputAttachmentModel = this.attachmentById(id);
        if (!item) {
            return;
        }
        const args: PromptInputAttachmentEventArgs = { attachment: item, cancel: false };
        this.trigger('attachmentRemove', args, (observed: PromptInputAttachmentEventArgs): void => {
            if (!observed.cancel) {
                this.announce(this.format('fileRemoved', item.name), false);
                this.dropAttachment(id);
            }
        });
    }

    private requestPreview(id: string, anchor: HTMLElement): void {
        const item: PromptInputAttachmentModel = this.attachmentById(id);
        if (!item) {
            return;
        }
        const args: PromptInputAttachmentEventArgs = { attachment: item, cancel: false };
        this.trigger('attachmentPreview', args, (observed: PromptInputAttachmentEventArgs): void => {
            if (!observed.cancel) {
                this.openPreview(item, anchor);
            }
        });
    }

    private openPreview(item: PromptInputAttachmentModel, anchor: HTMLElement): void {
        this.closeFloating();
        const content: HTMLElement = this.part('div', 'e-promptinput-preview');
        content.appendChild(this.part('span', 'e-promptinput-preview-name', item.name || ''));
        content.appendChild(this.part('span', 'e-promptinput-preview-meta', this.metaOf(item)));
        if (isSafeUrl(item.url)) {
            const link: HTMLElement = createSafeLink(item.url, this.getLocaleString('open'));
            link.classList.add('e-promptinput-preview-open');
            content.appendChild(link);
        }
        this.floating = openFloating({
            anchor: anchor, content: content, label: this.format('preview', item.name), mode: 'Auto', rtl: this.enableRtl,
            cssClass: 'e-promptinput-floating', onClose: (): void => { this.floating = null; }
        });
    }

    private renderContext(): void {
        const items: PromptInputContextItem[] = (this.contextItems || []) as PromptInputContextItem[];
        while (this.contextEl.firstChild) {
            this.contextEl.removeChild(this.contextEl.firstChild);
        }
        this.contextEl.hidden = !items.length;
        if (!items.length) {
            this.applyLayout();
            return;
        }
        this.contextEl.className = 'e-promptinput-context e-chip-set';
        this.contextEl.setAttribute('role', 'listbox');
        items.forEach((item: PromptInputContextItem): void => {
            const chip: HTMLElement = this.part('div', 'e-chip e-promptinput-context-item');
            chip.setAttribute('data-id', item.id || '');
            chip.setAttribute('data-kind', item.kind || '');
            const glyph: HTMLElement = this.part('span', 'e-chip-icon');
            glyph.setAttribute('aria-hidden', 'true');
            glyph.appendChild(renderIcon(item.iconCss || '', CONTEXT_ICONS[item.kind as string] || 'file'));
            chip.appendChild(glyph);
            chip.appendChild(this.part('span', 'e-chip-text', item.label || ''));
            this.contextEl.appendChild(chip);
            if (item.removable === false || this.readonly) {
                return;
            }
            const remove: HTMLButtonElement = this.createElement('button', {
                className: 'e-chip-delete e-dlt-btn e-promptinput-context-remove', attrs: { type: 'button', 'aria-label': this.format('remove', item.label || '') }
            }) as HTMLButtonElement;
            remove.appendChild(renderIcon('', 'close'));
            chip.appendChild(remove);
            EventHandler.add(remove, 'click', (): void => this.removeContext(item.id), this);
        });
        this.applyLayout();
    }

    private removeContext(id: string): void {
        const item: PromptInputContextItemModel = (this.contextItems || [])
            .filter((entry: PromptInputContextItemModel): boolean => entry.id === id)[0];
        if (!item || item.removable === false) {
            return;
        }
        const eventArgs: PromptInputContextEventArgs = { item: item, cancel: false };
        this.trigger('contextRemove', eventArgs);
        if (eventArgs.cancel) {
            return;
        }
        this.setProperties({
            contextItems: (this.contextItems || []).filter((entry: PromptInputContextItemModel): boolean => entry.id !== id)
        }, true);
        this.renderContext();
    }

    private renderDropzone(): void {
        while (this.dropzoneEl.firstChild) {
            this.dropzoneEl.removeChild(this.dropzoneEl.firstChild);
        }
        this.destroyButton(this.browseButton);
        this.browseButton = null;
        this.dropzoneEl.hidden = !this.showDropzone;
        this.dropzoneEl.setAttribute('data-variant', 'inline');
        if (!this.showDropzone) {
            return;
        }
        this.fillDropzone(this.dropzoneEl, true);
        this.dropzoneEl.setAttribute('role', 'button');
        this.dropzoneEl.setAttribute('tabindex', '0');
        EventHandler.add(this.dropzoneEl, 'click', this.onDropzoneClick, this);
        EventHandler.add(this.dropzoneEl, 'keydown', this.onDropzoneKey, this);
    }

    private fillDropzone(host: HTMLElement, inline: boolean): void {
        const icon: HTMLElement = this.part('span', 'e-promptinput-dropzone-icon');
        icon.appendChild(renderIcon(this.dropIconCss, 'upload'));
        host.appendChild(icon);
        const title: string = this.getLocaleString(inline ? 'dropInline' : 'dropTitle');
        host.appendChild(this.part('span', 'e-promptinput-dropzone-title', title));
        const limits: string = this.format('dropLimits', String(this.maxAttachments), formatBytes(this.maxFileSize, this.locale));
        host.appendChild(this.part('span', 'e-promptinput-dropzone-limits', limits));
        if (inline) {
            const types: string = this.typesLabel();
            if (types) {
                host.appendChild(this.part('span', 'e-promptinput-dropzone-types', types));
            }
            const browse: HTMLButtonElement = this.createElement('button', {
                className: 'e-promptinput-dropzone-browse', attrs: { type: 'button' }
            }) as HTMLButtonElement;
            browse.textContent = this.getLocaleString('dropBrowse');
            host.appendChild(browse);
            this.browseButton = this.mountButton(browse, '', false);
        }
    }

    private typesLabel(): string {
        const labels: string[] = [];
        for (const raw of (this.allowedTypes || '').split(',')) {
            const token: string = raw.trim().toLowerCase();
            const label: string = token === 'image/*' ? 'Images' : token.replace(/^\./, '').replace(/^[a-z]+\//, '').toUpperCase();
            if (token && token !== '*/*' && labels.indexOf(label) === -1) {
                labels.push(label);
            }
        }
        return labels.join(', ');
    }

    private onDropzoneClick(event: MouseEvent): void {
        if (!(event.target as HTMLElement).closest('button')) {
            this.onAttachClick();
        }
    }

    private onDropzoneKey(event: KeyboardEvent): void {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            this.onAttachClick();
        }
    }

    private wireDrag(): void {
        const target: EventTarget = this.dragTargetOf();
        if (!target) {
            return;
        }
        this.dragTarget = target;
        this.dragDepth = 0;
        EventHandler.add(target as HTMLElement, 'dragenter', this.onDragEnter, this);
        EventHandler.add(target as HTMLElement, 'dragover', this.onDragOver, this);
        EventHandler.add(target as HTMLElement, 'dragleave', this.onDragLeave, this);
        EventHandler.add(target as HTMLElement, 'drop', this.onDrop, this);
    }

    private unwireDrag(): void {
        const target: EventTarget = this.dragTarget;
        if (!target) {
            return;
        }
        EventHandler.remove(target as HTMLElement, 'dragenter', this.onDragEnter);
        EventHandler.remove(target as HTMLElement, 'dragover', this.onDragOver);
        EventHandler.remove(target as HTMLElement, 'dragleave', this.onDragLeave);
        EventHandler.remove(target as HTMLElement, 'drop', this.onDrop);
        this.dragTarget = null;
        this.dragDepth = 0;
    }

    private dragTargetOf(): EventTarget {
        if (!this.allowAttachments) {
            return null;
        }
        if (this.dropTarget === 'Document') {
            return document;
        }
        if (!this.dropTarget || this.dropTarget === 'Self') {
            return this.element;
        }
        return document.querySelector(this.dropTarget);
    }

    private onDragEnter(event: DragEvent): void {
        if (!this.fileDrag(event)) {
            return;
        }
        event.preventDefault();
        if (this.dragDepth++ === 0) {
            this.showOverlay();
        }
    }

    private onDragOver(event: DragEvent): void {
        if (this.fileDrag(event)) {
            event.preventDefault();
        }
    }

    private onDragLeave(event: DragEvent): void {
        if (!this.fileDrag(event)) {
            return;
        }
        if (--this.dragDepth <= 0) {
            this.dragDepth = 0;
            this.hideOverlay();
        }
    }

    private onDrop(event: DragEvent): void {
        if (!this.fileDrag(event)) {
            return;
        }
        event.preventDefault();
        this.dragDepth = 0;
        this.hideOverlay();
        this.intake(event.dataTransfer.files, true);
        this.focusInput();
    }

    private fileDrag(event: DragEvent): boolean {
        const types: string[] = event.dataTransfer ? Array.prototype.slice.call(event.dataTransfer.types || []) : [];
        return this.allowAttachments && !this.disabled && !this.readonly && types.indexOf('Files') !== -1;
    }

    private showOverlay(): void {
        while (this.overlayEl.firstChild) {
            this.overlayEl.removeChild(this.overlayEl.firstChild);
        }
        this.fillDropzone(this.overlayEl, false);
        this.overlayEl.hidden = false;
        this.setState({ dragging: true });
    }

    private hideOverlay(): void {
        this.overlayEl.hidden = true;
        this.setState({ dragging: null });
    }

    private renderToolbarItems(): void {
        const items: PromptInputToolbarItemModel[] = this.toolbarItems || [];
        for (const button of this.itemButtons) {
            this.destroyButton(button);
        }
        this.itemButtons = [];
        for (const host of [this.toolsEl, this.actionsEl]) {
            const stale: HTMLElement[] = Array.prototype.slice.call(host.querySelectorAll('.e-promptinput-toolbar-item'));
            for (const node of stale) {
                host.removeChild(node);
            }
        }
        items.forEach((item: PromptInputToolbarItemModel, index: number): void => this.addToolbarItem(item, index));
    }

    private addToolbarItem(item: PromptInputToolbarItemModel, index: number): void {
        const button: HTMLButtonElement = this.createElement('button', {
            className: 'e-promptinput-toolbar-item', attrs: { type: 'button', 'data-id': item.id || '' }
        }) as HTMLButtonElement;
        button.setAttribute('aria-label', item.text || '');
        if (item.toggle) {
            button.setAttribute('aria-pressed', item.pressed ? 'true' : 'false');
        }
        button.disabled = !!item.disabled || this.disabled;
        this.tip(button, item.tooltip || item.text || '');
        const label: string = item.text || '';
        if (item.iconCss) {
            const icon: HTMLElement = this.part('span', 'e-btn-icon');
            icon.appendChild(renderIcon(item.iconCss, 'circle'));
            button.appendChild(icon);
        }
        if (label) {
            const text: HTMLElement = this.part('span', 'e-promptinput-toolbar-item-text', label);
            text.setAttribute('aria-hidden', 'true');
            button.appendChild(text);
        }
        const group: HTMLElement = item.align === 'End' ? this.actionsEl : this.toolsEl;
        group.appendChild(button);
        const control: Button = this.mountButton(button, label ? 'e-flat' : 'e-flat e-icon-btn', false);
        this.itemButtons.push(control);
        EventHandler.add(button, 'click', (): void => this.onToolbarItem(index), this);
    }

    private onToolbarItem(index: number): void {
        const item: PromptInputToolbarItemModel = (this.toolbarItems || [])[index as number];
        if (!item) {
            return;
        }
        this.trigger('toolbarItemClick', { item: item, cancel: false });
    }

    private renderRegions(): void {
        const context: PrimitiveTemplateContext = this.templateContext(null);
        this.renderRegion(this.headerEl, this.headerTemplate, context, 'headerTemplate', (): void => {
            this.headerEl.hidden = true;
        });
        this.headerEl.hidden = !this.headerTemplate;
        this.renderRegion(this.footerEl, this.footerTemplate, context, 'footerTemplate', (): void => {
            this.footerEl.hidden = true;
        });
        this.footerEl.hidden = !this.footerTemplate;
        this.renderRegion(this.toolsHost, this.toolsTemplate, context, 'toolsTemplate', (): void => { return; });
        this.renderRegion(this.actionsHost, this.actionsTemplate, context, 'actionsTemplate', (): void => { return; });
    }

    private templateContext(attachment: PromptInputAttachmentModel): PrimitiveTemplateContext {
        return {
            data: {
                value: this.value, attachments: this.attachments, contextItems: this.contextItems, attachment: attachment,
                maxLength: this.maxLength, payloadData: this.payloadData
            },
            state: {
                status: this.status, mode: this.layoutMode, canSend: canSend(this.sendState()), recording: this.recording,
                dragging: !!this.element.getAttribute('data-dragging'), disabled: this.disabled, readonly: this.readonly,
                size: this.sizeName
            },
            actions: {
                send: (): boolean => this.requestSend(), stop: (): void => this.requestStop(),
                attach: (): void => this.onAttachClick(), removeAttachment: (id: string): void => this.requestRemoval(id),
                previewAttachment: (id: string): void => this.requestPreview(id, this.element),
                removeContext: (id: string): void => this.removeContextById(id),
                startDictation: (): void => this.beginDictation(), focus: (): void => this.focusInput()
            }
        };
    }

    private removeContextById(id: string): void {
        const item: PromptInputContextItemModel = (this.contextItems || [])
            .filter((entry: PromptInputContextItemModel): boolean => entry.id === id)[0];
        if (!item) {
            return;
        }
        const args: PromptInputContextEventArgs = { item: item, cancel: false };
        this.trigger('contextRemove', args, (observed: PromptInputContextEventArgs): void => {
            if (!observed.cancel) {
                this.setProperties({
                    contextItems: (this.contextItems || []).filter((entry: PromptInputContextItemModel): boolean => entry.id !== id)
                }, false);
            }
        });
    }

    private beginDictation(): void {
        if (this.recording || !this.dictationAvailable() || this.disabled || this.readonly || isRunning(this.status)) {
            return;
        }
        const args: PromptInputDictationEventArgs = { cancel: false };
        this.trigger('dictationStart', args, (observed: PromptInputDictationEventArgs): void => {
            if (!observed.cancel) {
                this.openRecognizer();
            }
        });
    }

    private openRecognizer(): void {
        const provider: PromptInputDictationProvider = this.dictationSettings ? this.dictationSettings.provider : null;
        this.recording = true;
        this.setState({ recording: true });
        this.showRecording(true);
        this.announce(this.getLocaleString('dictationStarted'), false);
        if (provider) {
            this.providerActive = true;
            const onText: (text: string, isFinal: boolean) => void = (text: string, isFinal: boolean): void => {
                this.onRecognizerResult(text, isFinal);
            };
            const onError: (error?: string) => void = (error?: string): void => { this.onRecognizerEnd(error); };
            provider.start(onText, onError);
        } else {
            const win: RecognizerWindow = window as RecognizerWindow;
            const Ctor: new () => SpeechRecognizer = win.SpeechRecognition || win.webkitSpeechRecognition;
            this.recognizer = new Ctor();
            this.recognizer.lang = (this.dictationSettings && this.dictationSettings.lang) || this.locale || 'en-US';
            this.recognizer.interimResults = true;
            this.recognizer.continuous = true;
            this.recognizer.onresult = (event: SpeechResultEvent): void => this.onSpeechResult(event);
            this.recognizer.onerror = (event: SpeechErrorEvent): void => this.onRecognizerEnd(event.error);
            this.recognizer.onend = (): void => this.onRecognizerEnd();
            this.recognizer.start();
        }
        this.syncMic();
    }

    private onSpeechResult(event: SpeechResultEvent): void {
        for (let index: number = event.resultIndex; index < event.results.length; index++) {
            const result: { isFinal: boolean; 0: { transcript: string } } = event.results[index as number];
            this.onRecognizerResult(result[0].transcript, result.isFinal);
        }
    }

    private onRecognizerResult(text: string, isFinal: boolean): void {
        if (isFinal) {
            this.insertTranscript(text);
            this.interimEl.textContent = '';
        } else if (this.interimEl) {
            this.interimEl.textContent = text || '';
        }
    }

    private insertTranscript(text: string): void {
        const clean: string = (text || '').trim();
        if (!clean) {
            return;
        }
        const start: number = this.inputEl.selectionStart || (this.value || '').length;
        const gap: string = start > 0 && (this.value || '').charAt(start - 1) !== ' ' ? ' ' : '';
        const next: string = (this.value || '').slice(0, start) + gap + clean + (this.value || '').slice(start);
        this.usedVoice = true;
        this.setProperties({ value: next }, false);
    }

    private onRecognizerEnd(error?: string): void {
        if (!this.recording) {
            return;
        }
        this.recording = false;
        this.recognizer = null;
        this.providerActive = false;
        this.showRecording(false);
        this.setState({ recording: null });
        if (error === 'not-allowed' || error === 'service-not-allowed') {
            this.showNotice(this.getLocaleString('micBlocked'), 'Error');
        }
        this.trigger('dictationEnd', { transcript: '', cancelled: false, error: error });
        this.syncMic();
    }

    private endDictation(insert: boolean): void {
        if (!this.recording) {
            return;
        }
        const provider: PromptInputDictationProvider = this.dictationSettings ? this.dictationSettings.provider : null;
        if (provider && this.providerActive) {
            if (insert) {
                provider.stop();
            } else {
                provider.abort();
            }
        } else if (this.recognizer) {
            if (insert) {
                this.recognizer.stop();
            } else {
                this.recognizer.abort();
            }
        }
        this.recording = false;
        this.showRecording(false);
        this.setState({ recording: null });
        this.announce(this.getLocaleString('dictationEnded'), false);
        this.trigger('dictationEnd', { transcript: insert ? (this.value || '') : '', cancelled: !insert });
        this.syncMic();
        this.syncInput();
    }

    private showRecording(active: boolean): void {
        if (!this.recordingEl) {
            return;
        }
        this.recordingEl.hidden = !active;
        this.toolbarEl.setAttribute('data-recording', active ? 'true' : 'false');
        if (active) {
            this.recordStarted = Date.now();
            this.writeRecordTime();
            this.recordTimer = window.setInterval((): void => this.writeRecordTime(), 1000);
            this.applyLayout();
        } else {
            this.clearRecordTimer();
            if (this.interimEl) {
                this.interimEl.textContent = '';
            }
        }
        this.syncInput();
    }

    private writeRecordTime(): void {
        const elapsed: number = Math.max(0, Math.floor((Date.now() - this.recordStarted) / 1000));
        const minutes: number = Math.floor(elapsed / 60);
        const seconds: number = elapsed % 60;
        this.timerEl.textContent = minutes + ':' + (seconds < 10 ? '0' : '') + seconds;
    }

    private clearRecordTimer(): void {
        if (this.recordTimer) {
            window.clearInterval(this.recordTimer);
            this.recordTimer = 0;
        }
    }

    private dictationAvailable(): boolean {
        if (!this.allowDictation) {
            return false;
        }
        if (this.dictationSettings && this.dictationSettings.provider) {
            return true;
        }
        const win: RecognizerWindow = window as RecognizerWindow;
        return !!(win.SpeechRecognition || win.webkitSpeechRecognition);
    }

    private observeSize(): void {
        type SizeObserver = { new (callback: () => void): { disconnect(): void; observe(element: Element): void } };
        const Observer: SizeObserver = (window as Window & { ResizeObserver?: SizeObserver }).ResizeObserver;
        if (typeof Observer !== 'function') {
            return;
        }
        this.readSizeLimits();
        this.resizeObserver = new Observer((): void => {
            if (this.resizeFrame) {
                window.cancelAnimationFrame(this.resizeFrame);
            }
            this.resizeFrame = window.requestAnimationFrame((): void => this.applySize());
        });
        this.resizeObserver.observe(this.element);
    }

    private readSizeLimits(): void {
        this.applySize();
    }

    private applySize(): void {
        this.resizeFrame = 0;
        if (this.isDestroyed) {
            return;
        }
        const style: CSSStyleDeclaration = window.getComputedStyle(this.element);
        const medium: number = parseFloat(style.getPropertyValue('--e-promptinput-medium')) || 768;
        const narrow: number = parseFloat(style.getPropertyValue('--e-promptinput-narrow')) || 480;
        const width: number = this.element.clientWidth;
        const size: string = width <= narrow ? 'narrow' : (width <= medium ? 'medium' : 'wide');
        if (size === this.sizeName && this.element.getAttribute('data-size') === size) {
            return;
        }
        this.sizeName = size;
        this.setState({ size: size });
        this.applyLayout();
        this.syncMore();
    }

    private syncMore(): void {
        const items: PromptInputToolbarItemModel[] = this.toolbarItems || [];
        const narrow: boolean = this.sizeName === 'narrow' && items.length > 0;
        this.moreEl.hidden = !narrow;
        this.moreEl.disabled = this.disabled;
        this.moreEl.setAttribute('aria-label', this.getLocaleString('more'));
        this.tip(this.moreEl, this.getLocaleString('more'));
        for (const button of Array.prototype.slice.call(this.element.querySelectorAll('.e-promptinput-toolbar-item')) as HTMLElement[]) {
            button.hidden = narrow;
        }
    }

    private onMoreClick(): void {
        this.closeFloating();
        const menu: HTMLElement = this.part('div', 'e-promptinput-more-menu');
        (this.toolbarItems || []).forEach((item: PromptInputToolbarItemModel, index: number): void => {
            const row: HTMLButtonElement = this.part('button', 'e-promptinput-more-item') as HTMLButtonElement;
            row.type = 'button';
            if (item.iconCss) {
                row.appendChild(renderIcon(item.iconCss, 'circle'));
            }
            row.appendChild(this.part('span', 'e-promptinput-more-item-text', item.text || item.id || ''));
            row.disabled = !!item.disabled;
            EventHandler.add(row, 'click', (): void => {
                this.closeFloating();
                this.onToolbarItem(index);
            }, this);
            menu.appendChild(row);
        });
        this.floating = openFloating({
            anchor: this.moreEl, content: menu, label: this.getLocaleString('more'), mode: 'Auto', rtl: this.enableRtl,
            cssClass: 'e-promptinput-floating', onClose: (): void => { this.floating = null; }
        });
    }

    private renderMessages(): void {
        this.errorHost.hidden = true;
        this.noticeHost.hidden = true;
    }

    private showNotice(message: string, severity: 'Error' | 'Warning'): void {
        this.noticeHost.hidden = false;
        if (!this.noticeMessage) {
            this.noticeMessage = this.mountMessage(this.noticeHost, severity, message, true);
        } else {
            this.noticeMessage.severity = severity;
            this.noticeMessage.content = message;
            this.noticeMessage.visible = true;
            this.noticeMessage.dataBind();
        }
        this.announce(message, true);
        this.clearNoticeTimer();
        this.noticeTimer = window.setTimeout((): void => this.hideNotice(), NOTICE_MS);
    }

    private hideNotice(): void {
        this.noticeHost.hidden = true;
        if (this.noticeMessage) {
            this.noticeMessage.visible = false;
            this.noticeMessage.dataBind();
        }
    }

    private mountMessage(host: HTMLElement, severity: string, content: string, close: boolean): Message {
        const element: HTMLElement = this.part('div', '');
        host.appendChild(element);
        const message: Message = new Message({
            content: content, severity: severity, variant: 'Text', showCloseIcon: close, visible: true,
            enableRtl: this.enableRtl, locale: this.locale,
            closed: (args: MessageCloseEventArgs): void => {
                if (args.isInteracted) {
                    this.hideNotice();
                }
            }
        });
        message.appendTo(element);
        return message;
    }

    private shake(): void {
        this.element.setAttribute('data-shake', 'true');
        const clear: () => void = (): void => {
            this.element.removeAttribute('data-shake');
            EventHandler.remove(this.element, 'animationend', clear);
        };
        EventHandler.add(this.element, 'animationend', clear, this);
    }

    private describe(): void {
        const ids: string[] = [];
        if (!this.counterEl.hidden) {
            this.counterEl.id = this.counterEl.id || this.idPrefix + '_counter';
            ids.push(this.counterEl.id);
        }
        if (!this.noticeHost.hidden) {
            this.noticeHost.id = this.noticeHost.id || this.idPrefix + '_notice';
            ids.push(this.noticeHost.id);
        }
        if (ids.length) {
            this.inputEl.setAttribute('aria-describedby', ids.join(' '));
        } else {
            this.inputEl.removeAttribute('aria-describedby');
        }
    }

    private forwardToChildren(props: string[]): void {
        if (props.indexOf('enableRtl') === -1 && props.indexOf('locale') === -1) {
            return;
        }
        const patch: { enableRtl?: boolean; locale?: string } = {};
        if (props.indexOf('enableRtl') !== -1) {
            patch.enableRtl = this.enableRtl;
        }
        if (props.indexOf('locale') !== -1) {
            patch.locale = this.locale;
            this.refreshLocale();
        }
        for (const child of this.children()) {
            child.setProperties(patch, false);
        }
    }

    private refreshLocale(): void {
        if (this.recordingEl) {
            this.recordingEl.setAttribute('aria-label', this.getLocaleString('dictation'));
            const cancel: HTMLElement = this.recordingEl.querySelector('.e-promptinput-record-cancel');
            const done: HTMLElement = this.recordingEl.querySelector('.e-promptinput-record-done');
            const label: HTMLElement = this.recordingEl.querySelector('.e-promptinput-record-label');
            if (cancel) { cancel.textContent = this.getLocaleString('cancelDictation'); }
            if (done) { done.textContent = this.getLocaleString('insertTranscript'); }
            if (label) { label.textContent = this.getLocaleString('listening'); }
        }
        this.renderDropzone();
        this.renderAttachments();
        this.renderContext();
    }

    private children(): { setProperties: Function }[] {
        const list: { setProperties: Function }[] = [this.textArea, this.attachButton, this.micButton, this.submitButton,
            this.errorMessage, this.noticeMessage, this.browseButton, this.tooltip];
        return list.filter((child: { setProperties: Function }): boolean => !!child);
    }

    private needsToolbar(props: string[]): boolean {
        return props.indexOf('toolbarItems') !== -1;
    }

    private sendState(): { text: string; attachments: { status: string }[]; contextCount: number; disabled: boolean;
        readonly: boolean; maxLength: number; recording: boolean; allowEmptySend: boolean } {
        return {
            text: this.value || '',
            attachments: (this.attachments || []).map((item: PromptInputAttachmentModel): { status: string } => ({ status: item.status })),
            contextCount: (this.contextItems || []).length,
            disabled: this.disabled, readonly: this.readonly, maxLength: this.maxLength, recording: this.recording,
            allowEmptySend: this.allowEmptySend
        };
    }

    private hasUploading(): boolean {
        return (this.attachments || []).some((item: PromptInputAttachmentModel): boolean => item.status === 'Uploading');
    }

    private attachmentById(id: string): PromptInputAttachmentModel {
        return (this.attachments || []).filter((item: PromptInputAttachmentModel): boolean => item.id === id)[0] || null;
    }

    private indexOf(items: PromptInputAttachmentModel[], id: string): number {
        for (let index: number = 0; index < items.length; index++) {
            if (items[index as number].id === id) {
                return index;
            }
        }
        return -1;
    }

    private chipBodies(): HTMLElement[] {
        return Array.prototype.slice.call(
            this.attachmentsEl.querySelectorAll('.e-promptinput-attachment:not([data-leaving]) .e-promptinput-attachment-body'));
    }

    private chipFrom(target: HTMLElement): HTMLElement {
        const chip: HTMLElement = target ? target.closest('.e-promptinput-attachment') as HTMLElement : null;
        return chip && !chip.hasAttribute('data-leaving') ? chip : null;
    }

    private layers(): HTMLElement[] {
        return Array.prototype.slice.call(this.submitEl.querySelectorAll('.e-promptinput-submit-icon'));
    }

    private placeholderText(): string {
        return this.placeholder || this.getLocaleString('placeholder');
    }

    private labelText(): string {
        return this.ariaLabel || this.getLocaleString('message');
    }

    private rowCount(value: number): number {
        return typeof value === 'number' && value > 0 ? Math.round(value) : 1;
    }

    private format(key: string, first: string, second?: string): string {
        return this.getLocaleString(key).split('{0}').join(first == null ? '' : first).split('{1}').join(second == null ? '' : second);
    }

    private tip(element: HTMLElement, text: string): void {
        if (text) {
            element.setAttribute('data-pin-tip', text);
        } else {
            element.removeAttribute('data-pin-tip');
        }
    }

    private part(tag: string, className: string, text?: string): HTMLElement {
        const element: HTMLElement = this.createElement(tag, className ? { className: className } : {});
        if (text !== undefined) {
            element.textContent = text;
        }
        return element;
    }

    private iconButton(className: string, icon: PrimitiveIconName): HTMLButtonElement {
        const button: HTMLButtonElement = this.createElement('button', {
            className: className, attrs: { type: 'button' }
        }) as HTMLButtonElement;
        button.appendChild(renderIcon(icon === 'attach' ? this.attachIconCss : this.micIconCss, icon === 'attach' ? 'plus' : icon));
        return button;
    }

    private mountButton(element: HTMLButtonElement, cssClass: string, primary: boolean): Button {
        const button: Button = new Button({ cssClass: cssClass, isPrimary: primary, enableRtl: this.enableRtl, locale: this.locale });
        button.appendTo(element);
        return button;
    }

    private moveLiveRegion(): void {
        const live: Element = this.element.querySelector('.e-primitive-live');
        if (live) {
            live.classList.add('e-promptinput-live');
            this.element.appendChild(live);
        }
    }

    private revokeOne(id: string): void {
        const url: string = this.objectUrls[id as string];
        if (url) {
            URL.revokeObjectURL(url);
            delete this.objectUrls[id as string];
        }
    }

    private revokeAll(): void {
        for (const id of Object.keys(this.objectUrls)) {
            URL.revokeObjectURL(this.objectUrls[id as string]);
        }
        this.objectUrls = {};
    }

    private clearNoticeTimer(): void {
        if (this.noticeTimer) {
            window.clearTimeout(this.noticeTimer);
            this.noticeTimer = 0;
        }
    }

    private cancelFrames(): void {
        if (this.resizeFrame) {
            window.cancelAnimationFrame(this.resizeFrame);
            this.resizeFrame = 0;
        }
        if (this.heightFrame) {
            window.cancelAnimationFrame(this.heightFrame);
            this.heightFrame = 0;
        }
    }

    private closeFloating(): void {
        if (this.floating) {
            this.floating.close('Api');
            this.floating = null;
        }
    }

    private destroyButton(button: Button): void {
        if (button && !button.isDestroyed) {
            button.destroy();
        }
    }

    private destroyChildren(): void {
        for (const id of Object.keys(this.attachmentViews)) {
            this.removeChip(id);
        }
        for (const button of [this.attachButton, this.micButton, this.submitButton, this.browseButton, this.moreButton]) {
            this.destroyButton(button);
        }
        for (const button of this.itemButtons || []) {
            this.destroyButton(button);
        }
        this.itemButtons = [];
        if (this.textArea && !this.textArea.isDestroyed) {
            this.textArea.destroy();
        }
        if (this.errorMessage && !this.errorMessage.isDestroyed) {
            this.errorMessage.destroy();
        }
        if (this.noticeMessage && !this.noticeMessage.isDestroyed) {
            this.noticeMessage.destroy();
        }
        if (this.tooltip && !this.tooltip.isDestroyed) {
            this.tooltip.destroy();
        }
        this.textArea = this.errorMessage = this.noticeMessage = this.tooltip = null;
        this.attachButton = this.micButton = this.submitButton = this.browseButton = null;
    }

    private removeOwnedNodes(): void {
        const owned: HTMLElement[] = [this.headerEl, this.errorHost, this.noticeHost, this.dropzoneEl, this.contextEl,
            this.attachmentsEl, this.mainEl, this.footerEl, this.overlayEl];
        for (const node of owned) {
            if (node && node.parentNode) {
                node.parentNode.removeChild(node);
            }
        }
    }
}
