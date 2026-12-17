import { isSafeUrl, normalizeUrl } from '../common/url';

/**
 * Pure helpers of the PromptInput primitive. Nothing here touches the DOM, so every rule is unit-tested on its own.
 */

/**
 * Run state of the application, aligned with the AI SDK chat status.
 * ```props
 * Ready :- Idle; the user can send.
 * Submitted :- The request was sent and no answer has started.
 * Streaming :- The answer is streaming.
 * Error :- The last run failed; the user can send again.
 * ```
 */
export type PromptInputStatus = 'Ready' | 'Submitted' | 'Streaming' | 'Error';

/**
 * Layout mode of the input.
 * ```props
 * Single :- One row; line breaks are never inserted.
 * Multi :- Starts at `minRows` with the toolbar on its own row.
 * Auto :- One row until the content wraps, then the multi-row layout.
 * ```
 */
export type PromptInputMode = 'Single' | 'Multi' | 'Auto';

/**
 * Status of an attachment.
 * ```props
 * Uploading :- The application is uploading the file.
 * Ready :- The file can be sent.
 * Error :- The upload failed.
 * ```
 */
export type PromptInputAttachmentStatus = 'Uploading' | 'Ready' | 'Error';

/**
 * Why a file was rejected.
 * ```props
 * Count :- `maxAttachments` is reached.
 * Type :- The type is not in `allowedTypes`.
 * Size :- The file is larger than `maxFileSize`.
 * ```
 */
export type PromptInputRejectReason = 'Count' | 'Type' | 'Size';

/**
 * How the text of a message was entered.
 * ```props
 * Keyboard :- Typed or pasted.
 * Voice :- Dictated only.
 * Mixed :- Typed and dictated.
 * ```
 */
export type PromptInputMethod = 'Keyboard' | 'Voice' | 'Mixed';

/**
 * Resolved layout of the input.
 */
export type PromptInputLayout = 'single' | 'multi';

/**
 * Submit button view of a status.
 */
export interface PromptInputSubmitView {
    /**
     * The icon layer that is active.
     */
    icon: 'send' | 'spinner' | 'stop';
    /**
     * The localization key of the accessible name.
     */
    labelKey: 'send' | 'stop';
    /**
     * What a click does.
     */
    action: 'send' | 'stop';
    /**
     * `true` when the button is shown but cannot be used (a run with `showStop` off).
     */
    disabled: boolean;
}

/**
 * Everything that decides whether sending is available.
 */
export interface PromptInputSendState {
    text: string;
    attachments: { status: string }[];
    contextCount: number;
    disabled: boolean;
    readonly: boolean;
    maxLength: number;
    recording: boolean;
    allowEmptySend: boolean;
}

/**
 * The part of a file the validation reads.
 */
export interface PromptInputFileLike {
    name: string;
    type: string;
    size: number;
}

/**
 * Limits applied to new files.
 */
export interface PromptInputFileLimits {
    allowedTypes: string;
    maxAttachments: number;
    maxFileSize: number;
}

/**
 * Result of `validateFiles`.
 */
export interface PromptInputValidation<T extends PromptInputFileLike> {
    accepted: T[];
    rejected: { file: T; reason: PromptInputRejectReason }[];
}

/**
 * Facts `resolveMode` reads in `Auto`.
 */
export interface PromptInputModeState {
    hasLineBreak: boolean;
    wraps: boolean;
    hasChips: boolean;
    narrow: boolean;
    recording?: boolean;
    focusedWithContent: boolean;
    previous: PromptInputLayout;
}

const AI_SDK_STATUS: { [name: string]: PromptInputStatus } = {
    ready: 'Ready',
    submitted: 'Submitted',
    streaming: 'Streaming',
    error: 'Error'
};

/**
 * Converts the AI SDK `useChat().status` string.
 *
 * @param {string} status - `ready`, `submitted`, `streaming` or `error`.
 * @returns {PromptInputStatus} The status, or `null` for any other input.
 */
export function fromAiSdkChatStatus(status: string): PromptInputStatus {
    if (typeof status !== 'string' || !Object.prototype.hasOwnProperty.call(AI_SDK_STATUS, status)) {
        return null;
    }
    return AI_SDK_STATUS[status as string];
}

/**
 * Tells whether a run is in progress.
 *
 * @param {string} status - The status.
 * @returns {boolean} `true` for `Submitted` and `Streaming`.
 */
export function isRunning(status: string): boolean {
    return status === 'Submitted' || status === 'Streaming';
}

/**
 * Tells whether sending is available (REQ-PRIM-PIN-005). The control also requires a status other than `Submitted`
 * and `Streaming` (REQ-PRIM-PIN-004).
 *
 * @param {PromptInputSendState} state - The input state.
 * @returns {boolean} `true` when the message can be sent.
 */
export function canSend(state: PromptInputSendState): boolean {
    if (state.disabled || state.readonly || state.recording) {
        return false;
    }
    const text: string = state.text || '';
    if (typeof state.maxLength === 'number' && state.maxLength > 0 && text.length > state.maxLength) {
        return false;
    }
    const attachments: { status: string }[] = state.attachments || [];
    if (attachments.some((attachment: { status: string }): boolean => attachment.status === 'Uploading')) {
        return false;
    }
    if (state.allowEmptySend) {
        return true;
    }
    return text.trim().length > 0 || state.contextCount > 0 ||
        attachments.some((attachment: { status: string }): boolean => attachment.status === 'Ready');
}

/**
 * Returns the submit button view of a status (design PIN-1).
 *
 * @param {PromptInputStatus} status - The status.
 * @param {boolean} showStop - Whether the Stop action is offered during a run.
 * @returns {PromptInputSubmitView} The icon, label key and action.
 */
export function submitView(status: PromptInputStatus, showStop: boolean): PromptInputSubmitView {
    if (status === 'Submitted' || status === 'Streaming') {
        if (!showStop) {
            return { icon: 'send', labelKey: 'send', action: 'send', disabled: true };
        }
        return { icon: status === 'Submitted' ? 'spinner' : 'stop', labelKey: 'stop', action: 'stop', disabled: false };
    }
    return { icon: 'send', labelKey: 'send', action: 'send', disabled: false };
}

/**
 * Tells whether a file matches `allowedTypes`: comma-separated MIME types, `type/*` wildcards and extensions,
 * case-insensitive. An empty list matches every file.
 *
 * @param {PromptInputFileLike} file - The file.
 * @param {string} allowedTypes - The allowed types.
 * @returns {boolean} `true` when the file is allowed.
 */
export function matchesType(file: PromptInputFileLike, allowedTypes: string): boolean {
    const tokens: string[] = (allowedTypes || '').split(',').map((token: string): string => token.trim().toLowerCase())
        .filter((token: string): boolean => !!token);
    if (!tokens.length) {
        return true;
    }
    const name: string = (file.name || '').toLowerCase();
    const type: string = (file.type || '').toLowerCase();
    return tokens.some((token: string): boolean => {
        if (token.charAt(0) === '.') {
            return name.length > token.length && name.slice(-token.length) === token;
        }
        if (token.slice(-2) === '/*') {
            return type.indexOf(token.slice(0, -1)) === 0;
        }
        return type === token;
    });
}

/**
 * Checks new files in the order of REQ-PRIM-PIN-008: the count limit first (once it is reached every remaining file
 * is rejected as `Count`), then the type, then the size.
 *
 * @param {PromptInputFileLike[]} files - The new files.
 * @param {number} existingCount - Attachments already present.
 * @param {PromptInputFileLimits} limits - The limits.
 * @returns {PromptInputValidation} The accepted and rejected files.
 */
export function validateFiles<T extends PromptInputFileLike>(files: T[], existingCount: number,
                                                             limits: PromptInputFileLimits): PromptInputValidation<T> {
    const result: PromptInputValidation<T> = { accepted: [], rejected: [] };
    let count: number = existingCount;
    for (const file of files) {
        if (count >= limits.maxAttachments) {
            result.rejected.push({ file: file, reason: 'Count' });
        } else if (!matchesType(file, limits.allowedTypes)) {
            result.rejected.push({ file: file, reason: 'Type' });
        } else if (limits.maxFileSize > 0 && file.size > limits.maxFileSize) {
            result.rejected.push({ file: file, reason: 'Size' });
        } else {
            result.accepted.push(file);
            count++;
        }
    }
    return result;
}

/**
 * Resolves the layout of the input (REQ-PRIM-PIN-002).
 *
 * @param {PromptInputMode} mode - The `mode` property.
 * @param {PromptInputModeState} state - What `Auto` reads.
 * @returns {PromptInputLayout} `single` or `multi`.
 */
export function resolveMode(mode: PromptInputMode, state: PromptInputModeState): PromptInputLayout {
    if (mode === 'Single') {
        return 'single';
    }
    if (mode === 'Multi') {
        return 'multi';
    }
    if (state.hasLineBreak || state.wraps || state.hasChips || state.narrow || state.recording) {
        return 'multi';
    }
    return state.previous === 'multi' && state.focusedWithContent ? 'multi' : 'single';
}

/**
 * Clamps the content height in rows between `minRows` and `maxRows`.
 *
 * @param {number} contentRows - Rows the content needs.
 * @param {number} minRows - Minimum rows.
 * @param {number} maxRows - Maximum rows.
 * @returns {Object} The rows to show and whether the content overflows.
 */
export function clampRows(contentRows: number, minRows: number, maxRows: number): { rows: number; overflow: boolean } {
    const min: number = Math.max(1, Math.floor(minRows) || 1);
    const max: number = Math.max(min, Math.floor(maxRows) || min);
    const content: number = Math.max(0, Math.ceil(contentRows) || 0);
    return { rows: Math.min(max, Math.max(min, content)), overflow: content > max };
}

/**
 * Returns the counter state: visible from 80% of `maxLength`, over above it.
 *
 * @param {number} length - Text length.
 * @param {number} maxLength - The limit; `null` or `0` means none.
 * @returns {Object} Whether the counter shows and whether the text is over the limit.
 */
export function counterState(length: number, maxLength: number): { visible: boolean; over: boolean } {
    if (typeof maxLength !== 'number' || !(maxLength > 0)) {
        return { visible: false, over: false };
    }
    return { visible: length >= maxLength * 0.8, over: length > maxLength };
}

/**
 * Inserts text over a selection. A space is added where the text would otherwise touch a word on either side.
 *
 * @param {string} value - The current value.
 * @param {number} start - Selection start.
 * @param {number} end - Selection end.
 * @param {string} text - The text to insert.
 * @returns {Object} The new value and the caret position after the inserted text.
 */
export function insertAtCaret(value: string, start: number, end: number, text: string): { value: string; caret: number } {
    const source: string = value || '';
    const from: number = Math.max(0, Math.min(start, source.length));
    const to: number = Math.max(from, Math.min(end, source.length));
    const before: string = source.slice(0, from);
    const after: string = source.slice(to);
    if (!text) {
        return { value: before + after, caret: from };
    }
    const lead: string = before && !/\s$/.test(before) && !/^\s/.test(text) ? ' ' : '';
    const tail: string = after && !/^\s/.test(after) && !/\s$/.test(text) ? ' ' : '';
    const inserted: string = lead + text + tail;
    return { value: before + inserted + after, caret: before.length + lead.length + text.length };
}

/**
 * Returns the kind of an attachment from its MIME type.
 *
 * @param {string} type - The MIME type.
 * @returns {string} `image` or `file`.
 */
export function fileKind(type: string): 'image' | 'file' {
    return typeof type === 'string' && type.toLowerCase().indexOf('image/') === 0 ? 'image' : 'file';
}

/**
 * Returns the lower-case extension of a file name without the dot.
 *
 * @param {string} name - The file name.
 * @returns {string} The extension, or an empty string.
 */
export function fileExtension(name: string): string {
    const text: string = typeof name === 'string' ? name : '';
    const dot: number = text.lastIndexOf('.');
    return dot > 0 && dot < text.length - 1 ? text.slice(dot + 1).toLowerCase() : '';
}

/**
 * Shortens a file name in the middle and keeps its extension (`quarterly-revenue…summary.pdf`).
 *
 * @param {string} name - The file name.
 * @param {number} max - Maximum length, including the ellipsis.
 * @returns {string} The shortened name; the name itself when it fits.
 */
export function middleEllipsis(name: string, max: number): string {
    const text: string = typeof name === 'string' ? name : '';
    if (text.length <= max || max < 2) {
        return text.length <= max ? text : text.slice(0, Math.max(0, max));
    }
    const keep: number = max - 1;
    const extension: string = fileExtension(text) ? '.' + fileExtension(text) : '';
    const tail: number = Math.min(keep - 1, Math.max(extension.length, Math.ceil(keep / 2)));
    return text.slice(0, keep - tail) + '\u2026' + text.slice(text.length - tail);
}

/**
 * Returns how the text of a message was entered.
 *
 * @param {boolean} typed - The user typed or pasted text.
 * @param {boolean} dictated - The user dictated text.
 * @returns {PromptInputMethod} `Keyboard`, `Voice` or `Mixed`.
 */
export function inputMethodOf(typed: boolean, dictated: boolean): PromptInputMethod {
    if (typed && dictated) {
        return 'Mixed';
    }
    return dictated ? 'Voice' : 'Keyboard';
}

/**
 * Tells whether a URL may be used as the source of a preview image (REQ-PRIM-PIN-017): `blob:` object URLs,
 * `data:image/*` URLs and URLs that pass `isSafeUrl` (but not `mailto:`).
 *
 * @param {string} url - The URL.
 * @returns {boolean} `true` when the URL may be an image source.
 */
export function isSafePreviewSource(url: string): boolean {
    const normalized: string = normalizeUrl(url);
    if (!normalized) {
        return false;
    }
    if (/^blob:/i.test(normalized) || /^data:image\//i.test(normalized)) {
        return true;
    }
    return isSafeUrl(url) && !/^mailto:/i.test(normalized);
}
