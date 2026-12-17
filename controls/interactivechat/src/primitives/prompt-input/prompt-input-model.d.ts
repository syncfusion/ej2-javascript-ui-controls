import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Complex, Collection, ChildProperty, EventHandler, getUniqueID, extend, Browser } from '@syncfusion/ej2-base';import { Button } from '@syncfusion/ej2-buttons';import { TextArea } from '@syncfusion/ej2-inputs';import { Message, MessageCloseEventArgs } from '@syncfusion/ej2-notifications';import { Tooltip, TooltipEventArgs } from '@syncfusion/ej2-popups';import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';import { FloatingHandle, openFloating } from '../common/floating';import { renderIcon, PrimitiveIconName } from '../common/icons';import { formatBytes } from '../common/format';import { createSafeLink, isSafeUrl } from '../common/url';import { setTokens } from '../common/dom';import { PromptInputStatus, PromptInputMode, PromptInputAttachmentStatus, PromptInputRejectReason, PromptInputMethod, PromptInputLayout, PromptInputSubmitView, PromptInputFileLike, canSend, submitView, validateFiles, resolveMode, clampRows, counterState, fileKind, fileExtension, middleEllipsis, inputMethodOf, isRunning, isSafePreviewSource } from './core';
import {PromptInputDictationProvider,PromptInputValueEventArgs,PromptInputSendEventArgs,PromptInputStopEventArgs,PromptInputAttachmentEventArgs,PromptInputAttachmentRejectedEventArgs,PromptInputContextEventArgs,PromptInputToolbarEventArgs,PromptInputDictationEventArgs} from "./prompt-input";
import {PrimitiveBaseModel} from "../common/base-model";

/**
 * Interface for a class PromptInputAttachment
 */
export interface PromptInputAttachmentModel {

    /**
     * The attachment id. Generated when empty.
     *
     * @default ''
     */
    id?: string;

    /**
     * The file name.
     *
     * @default ''
     */
    name?: string;

    /**
     * The MIME type.
     *
     * @default ''
     */
    type?: string;

    /**
     * The size in bytes.
     *
     * @default 0
     */
    size?: number;

    /**
     * The attachment status.
     *
     * @isenumeration true
     * @default 'Ready'
     * @asptype PromptInputAttachmentStatus
     */
    status?: PromptInputAttachmentStatus;

    /**
     * The upload progress, from 0 to 100. `null` is indeterminate while uploading.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType double?
     */
    progress?: number;

    /**
     * The final location. Rendered as an Open link in the preview only when it passes `isSafeUrl`.
     *
     * @default ''
     */
    url?: string;

    /**
     * The thumbnail source.
     *
     * @default ''
     */
    previewUrl?: string;

    /**
     * The error text shown on the chip when `status` is `Error`.
     *
     * @default ''
     */
    errorText?: string;

    /**
     * Application data. Passed through in the payload and never rendered.
     *
     * @default null
     * @aspdefaultvalueignore
     */
    data?: Object;

}

/**
 * Interface for a class PromptInputContextItem
 */
export interface PromptInputContextItemModel {

    /**
     * The item id.
     *
     * @default ''
     */
    id?: string;

    /**
     * The kind (for example `file`, `selection`, `url` or `mention`), written as `data-kind`.
     *
     * @default ''
     */
    kind?: string;

    /**
     * The chip label.
     *
     * @default ''
     */
    label?: string;

    /**
     * The value sent in the payload. Never rendered.
     *
     * @default null
     * @aspdefaultvalueignore
     */
    value?: Object | string;

    /**
     * CSS classes of the chip icon.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * Whether the chip can be removed.
     *
     * @default true
     */
    removable?: boolean;

    /**
     * Whether the item survives `clearOnSend`.
     *
     * @default false
     */
    persistent?: boolean;

}

/**
 * Interface for a class PromptInputToolbarItem
 */
export interface PromptInputToolbarItemModel {

    /**
     * The item id.
     *
     * @default ''
     */
    id?: string;

    /**
     * The accessible name. Shown next to the icon at `wide`.
     *
     * @default ''
     */
    text?: string;

    /**
     * CSS classes of the icon.
     *
     * @default ''
     */
    iconCss?: string;

    /**
     * The tooltip. The accessible name is used when empty.
     *
     * @default ''
     */
    tooltip?: string;

    /**
     * The group the item belongs to.
     *
     * @isenumeration true
     * @default 'Start'
     * @aspdefaultvalue 'Start'
     */
    align?: 'Start' | 'End';

    /**
     * Whether the item is a toggle. `aria-pressed` follows `pressed`; the application flips it.
     *
     * @default false
     */
    toggle?: boolean;

    /**
     * The pressed state of a toggle item.
     *
     * @default false
     */
    pressed?: boolean;

    /**
     * Whether the item is disabled.
     *
     * @default false
     */
    disabled?: boolean;

}

/**
 * Interface for a class PromptInputDictationSettings
 */
export interface PromptInputDictationSettingsModel {

    /**
     * The recognition language (for example `en-US`). Empty uses the control locale, then `en-US`.
     *
     * @default ''
     */
    lang?: string;

    /**
     * A custom recognition engine. Empty uses the Web Speech API.
     *
     * @default null
     * @aspdefaultvalueignore
     */
    provider?: PromptInputDictationProvider;

}

/**
 * Interface for a class PromptInputPrimitive
 */
export interface PromptInputPrimitiveModel extends PrimitiveBaseModel{

    /**
     * The text of the input.
     *
     * @default ''
     */
    value?: string;

    /**
     * The placeholder. Empty uses the localized `Ask anything…`.
     *
     * @default ''
     */
    placeholder?: string;

    /**
     * The layout mode.
     *
     * @isenumeration true
     * @default 'Auto'
     * @asptype PromptInputMode
     */
    mode?: PromptInputMode;

    /**
     * The smallest number of rows in the multi-row layout.
     *
     * @default 1
     */
    minRows?: number;

    /**
     * The largest number of rows before the input scrolls.
     *
     * @default 8
     */
    maxRows?: number;

    /**
     * The soft character limit. Empty means no limit. Typing past it is allowed; sending is not.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType int?
     */
    maxLength?: number;

    /**
     * Whether the counter is shown once the text reaches 80% of `maxLength`.
     *
     * @default true
     */
    showCounter?: boolean;

    /**
     * The accessible name of the input. Empty uses the localized `Message`.
     *
     * @default ''
     */
    ariaLabel?: string;

    /**
     * The run state. The application sets it; the control never changes it.
     *
     * @isenumeration true
     * @default 'Ready'
     * @asptype PromptInputStatus
     */
    status?: PromptInputStatus;

    /**
     * The error text shown above the input when `status` is `Error`.
     *
     * @default ''
     */
    errorText?: string;

    /**
     * Whether the submit button offers Stop while a run is in progress.
     *
     * @default true
     */
    showStop?: boolean;

    /**
     * Whether Enter sends. When false, Enter inserts a line break and Ctrl/Cmd+Enter sends.
     *
     * @default true
     */
    submitOnEnter?: boolean;

    /**
     * Whether a successful send clears the draft.
     *
     * @default true
     */
    clearOnSend?: boolean;

    /**
     * Whether the sent text is trimmed.
     *
     * @default true
     */
    trimOnSend?: boolean;

    /**
     * Whether an empty input can be sent.
     *
     * @default false
     */
    allowEmptySend?: boolean;

    /**
     * Application data copied into the payload. Never rendered.
     *
     * @default null
     * @aspdefaultvalueignore
     */
    payloadData?: Object;

    /**
     * Whether files can be attached.
     *
     * @default true
     */
    allowAttachments?: boolean;

    /**
     * The accepted file types: comma-separated MIME types, `type/*` wildcards or extensions. Empty accepts any type.
     *
     * @default ''
     */
    allowedTypes?: string;

    /**
     * The maximum number of attachments.
     *
     * @default 10
     */
    maxAttachments?: number;

    /**
     * The maximum file size in bytes.
     *
     * @default 20971520
     */
    maxFileSize?: number;

    /**
     * The attachments.
     *
     * @default []
     */
    attachments?: PromptInputAttachmentModel[];

    /**
     * Where files can be dropped: `Self`, `Document` or a CSS selector.
     *
     * @default 'Self'
     */
    dropTarget?: string;

    /**
     * Whether the inline dropzone is shown.
     *
     * @default false
     */
    showDropzone?: boolean;

    /**
     * The context items, shown as chips above the input.
     *
     * @default []
     */
    contextItems?: PromptInputContextItemModel[];

    /**
     * Whether dictation is offered.
     *
     * @default true
     */
    allowDictation?: boolean;

    /**
     * The dictation settings.
     *
     * @default {}
     */
    dictationSettings?: PromptInputDictationSettingsModel;

    /**
     * The extra toolbar buttons.
     *
     * @default []
     */
    toolbarItems?: PromptInputToolbarItemModel[];

    /**
     * Whether the control is disabled.
     *
     * @default false
     */
    disabled?: boolean;

    /**
     * Whether the control is read-only.
     *
     * @default false
     */
    readonly?: boolean;

    /**
     * CSS classes of the attach icon. Empty uses the built-in icon.
     *
     * @default ''
     */
    attachIconCss?: string;

    /**
     * CSS classes of the microphone icon. Empty uses the built-in icon.
     *
     * @default ''
     */
    micIconCss?: string;

    /**
     * CSS classes of the send icon. Empty uses the built-in icon.
     *
     * @default ''
     */
    sendIconCss?: string;

    /**
     * CSS classes of the stop icon. Empty uses the built-in icon.
     *
     * @default ''
     */
    stopIconCss?: string;

    /**
     * CSS classes of the remove icon. Empty uses the built-in icon.
     *
     * @default ''
     */
    removeIconCss?: string;

    /**
     * CSS classes of the dropzone icon. Empty uses the built-in icon.
     *
     * @default ''
     */
    dropIconCss?: string;

    /**
     * CSS classes of the file glyph by extension (for example `{ pdf: 'e-icons e-pdf' }`).
     *
     * @default null
     * @aspdefaultvalueignore
     */
    fileIconCss?: { [extension: string]: string };

    /**
     * The template rendered above the context row. Receives `{ data, state, actions }`.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType string
     */
    headerTemplate?: string | Function;

    /**
     * The template rendered below the toolbar. Receives `{ data, state, actions }`.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType string
     */
    footerTemplate?: string | Function;

    /**
     * The template rendered in the tools group. Receives `{ data, state, actions }`.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType string
     */
    toolsTemplate?: string | Function;

    /**
     * The template rendered in the actions group. Receives `{ data, state, actions }`.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType string
     */
    actionsTemplate?: string | Function;

    /**
     * The template rendered inside an attachment chip. Receives `{ data, state, actions }`.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType string
     */
    attachmentTemplate?: string | Function;

    /**
     * The template rendered inside a context chip. Receives `{ data, state, actions }`.
     *
     * @default null
     * @aspdefaultvalueignore
     * @aspType string
     */
    contextItemTemplate?: string | Function;

    /**
     * Triggers when the PromptInput is created.
     *
     * @event created
     */
    created?: EmitType<Object>;

    /**
     * Triggers when `value` changes.
     *
     * @event valueChange
     */
    valueChange?: EmitType<PromptInputValueEventArgs>;

    /**
     * Triggers before a message is sent. Cancel it to keep the draft.
     *
     * @event beforeSend
     */
    beforeSend?: EmitType<PromptInputSendEventArgs>;

    /**
     * Triggers before a run is stopped. Cancel it to keep the run going. The control never changes `status`.
     *
     * @event beforeStop
     */
    beforeStop?: EmitType<PromptInputStopEventArgs>;

    /**
     * Triggers before an attachment is added. The handler may set `attachment.status` to `Uploading`.
     *
     * @event attachmentAdd
     */
    attachmentAdd?: EmitType<PromptInputAttachmentEventArgs>;

    /**
     * Triggers before an attachment is removed.
     *
     * @event attachmentRemove
     */
    attachmentRemove?: EmitType<PromptInputAttachmentEventArgs>;

    /**
     * Triggers before an attachment preview opens.
     *
     * @event attachmentPreview
     */
    attachmentPreview?: EmitType<PromptInputAttachmentEventArgs>;

    /**
     * Triggers when a file is rejected.
     *
     * @event attachmentRejected
     */
    attachmentRejected?: EmitType<PromptInputAttachmentRejectedEventArgs>;

    /**
     * Triggers before a context item is removed.
     *
     * @event contextRemove
     */
    contextRemove?: EmitType<PromptInputContextEventArgs>;

    /**
     * Triggers when a toolbar item is clicked.
     *
     * @event toolbarItemClick
     */
    toolbarItemClick?: EmitType<PromptInputToolbarEventArgs>;

    /**
     * Triggers before dictation starts.
     *
     * @event dictationStart
     */
    dictationStart?: EmitType<PromptInputDictationEventArgs>;

    /**
     * Triggers when dictation ends.
     *
     * @event dictationEnd
     */
    dictationEnd?: EmitType<PromptInputDictationEventArgs>;

}