import { L10n, EventHandler, Browser, createElement } from '@syncfusion/ej2-base';
import { FileInfo } from '@syncfusion/ej2-inputs';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { VideoSettingsModel } from '../../richtexteditor-ui/model/video-settings-model';
import { EditorDialog, EditorDialogModel, withEditorDialogEvents } from '../../base/renderer/editor-dialog';
import { EditorUploadPopup } from '../../base/renderer/editor-upload-popup';
import {
    BeforeDialogCloseEventArgs, BeforeFileUploadEventArgs, FileUploadingEventArgs, FileSelectedEventArgs,
    FileUploadSuccessEventArgs, FileUploadFailedEventArgs, FileRemovingEventArgs,
    ResizeStartEventArgs, ResizingEventArgs, ResizeStopEventArgs
} from '../../common/interface';
import { EditorCommandName, VideoInsertCommand, VideoPlaybackCommand } from '../../controller/interface';
import { VideoEventArgs } from './interface';
import * as events from '../../common/constant';

/** Quick toolbar commands that carry the value of a dropdown item. */
const VALUE_COMMANDS: string[] = ['alignVideo', 'setAlignVideo', 'wrapTextVideo', 'setWrapTextVideo', 'displayVideo'];

/** Quick toolbar commands that act on the selected video without a value. */
const PLAIN_COMMANDS: string[] = ['inlineVideo', 'breakVideo', 'captionVideo', 'removeVideo'];

/** Names of the video dialogs the module can own. */
type VideoDialogKey = 'dialog' | 'replaceDialog' | 'dimensionDialog' | 'playbackDialog';

/** Attributes of the selected video node that the dialogs read. */
interface ISelectedVideo {
    dom: HTMLElement | null;
    attrs: Record<string, unknown>;
}

interface IVideoResizePayload {
    element: HTMLElement;
    currentWidth: number;
    currentHeight: number;
    originalWidth?: number;
    originalHeight?: number;
    cancel?: boolean;
}

interface IVideoResizeBus {
    subscribe(type: string, handler: (event: { payload: IVideoResizePayload }) => void): { dispose(): void };
}

interface IVideoEditor {
    can(): { insertVideo(payload: { src: string }): boolean };
    getSelectedNode(): { node: { type: string; attrs: Record<string, unknown> }; dom: HTMLElement | null } | null;
    eventBus?: IVideoResizeBus;
}

// why: same class-level exemption as ImageModule (the `@private` tag trips valid-jsdoc)
// eslint-disable-next-line jsdoc/require-param, valid-jsdoc
/**
 * Owns the Video dialogs (insert, edit, size, playback settings), the upload flow and the
 * quick toolbar actions. Every document change goes through the editor controller, which
 * reaches the headless video commands. The module never edits the video DOM.
 *
 * @private
 */
export class VideoModule {

    /** The Insert Video dialog, created on `show()`. */
    public dialog: EditorDialog | null = null;
    /** The Edit Video dialog opened by Replace. */
    private replaceDialog: EditorDialog | null = null;
    /** The Video Size dialog. */
    private dimensionDialog: EditorDialog | null = null;
    /** The Playback Settings dialog. */
    private playbackDialog: EditorDialog | null = null;

    /** The shared upload popup that owns the EJ2 `Uploader`. */
    private uploadPopup: EditorUploadPopup | null = null;
    private fileInput: HTMLInputElement | null = null;
    private urlInput: HTMLInputElement | null = null;

    /** The editor that owns the module. */
    public parent: RichTextEditorUI;
    private locale: L10n;

    /** Staged file: set by the uploader's `selected` callback and read by the Insert button. */
    private pending: { name: string; type: string; size: number; url: string; title: string } | null = null;

    /** Object URLs (Blob mode) revoked on destroy. */
    private blobUrls: Set<string> = new Set<string>();

    private resizeSubscriptions: { dispose(): void }[] = [];

    /** Models of the open dialogs, so a commit can keep the new video selected. */
    private dialogModels: Partial<Record<VideoDialogKey, EditorDialogModel>> = {};

    private isDestroyed: boolean = false;

    constructor(parent: RichTextEditorUI, locale: L10n) {
        this.parent = parent;
        this.locale = locale;
        this.addEventListener();
        this.bindVideoResizeEvents();
        this.parent.openVideoDialog = (): void => {
            this.show();
        };
    }

    /**
     * Module identifier used by the RTE module loader.
     *
     * @returns {string} The module name.
     * @hidden
     */
    public getModuleName(): string {
        return 'video';
    }

    /**
     * Returns true when any video dialog is open.
     *
     * @returns {boolean} Whether a video dialog exists.
     * @hidden
     */
    public hasOpenDialog(): boolean {
        return !!(this.dialog || this.replaceDialog || this.dimensionDialog || this.playbackDialog);
    }

    private get settings(): VideoSettingsModel {
        return this.parent.videoSettings;
    }

    private get editorId(): string {
        return this.parent.element.id;
    }

    private process(name: EditorCommandName, payload?: unknown): void {
        this.parent.editorController.process(this.parent, name, undefined, payload, { source: 'dialog' });
    }

    /**
     * Asks the headless editor whether it accepts a source. The headless editor owns the rules
     * for allowed schemes and hosts, so the editor never re-implements them.
     *
     * @param {string} src - Video address or file URL.
     * @returns {boolean} True when the headless editor accepts the source.
     */
    private isAcceptedSource(src: string): boolean {
        const editor: IVideoEditor = (this.parent.baseEditorCore as unknown as { editor: IVideoEditor }).editor;
        return src !== '' && editor.can().insertVideo({ src: src });
    }

    private getSelectedVideo(): ISelectedVideo | null {
        const editor: IVideoEditor = (this.parent.baseEditorCore as unknown as { editor: IVideoEditor }).editor;
        const selected: ReturnType<IVideoEditor['getSelectedNode']> = editor.getSelectedNode();
        if (!selected || !selected.node || (selected.node.type !== 'video' && selected.node.type !== 'videoInline')) {
            return null;
        }
        return { dom: selected.dom, attrs: selected.node.attrs };
    }

    /**
     * Runs a quick toolbar action on the selected video.
     *
     * @param {string} command - Controller command name.
     * @param {unknown} [value] - Value carried by a dropdown item.
     * @returns {void}
     * @hidden
     */
    public executeQuickToolbarAction(command: string, value?: unknown): void {
        if (this.parent.isDestroyed) {
            return;
        }
        if (VALUE_COMMANDS.indexOf(command) !== -1) {
            this.process(command as EditorCommandName, value);
        } else if (PLAIN_COMMANDS.indexOf(command) !== -1) {
            this.process(command as EditorCommandName);
        } else if (command === 'dimensionVideo') {
            this.openDimensionDialog();
        } else if (command === 'replaceVideo') {
            this.openReplaceDialog();
        } else if (command === 'playbackVideo') {
            this.openPlaybackDialog();
        } else {
            return;
        }
        this.parent.quickToolbarModule.hideQuickToolbars(true);
    }

    private commitDimensions(width: number | null, height: number | null): void {
        this.process('dimensionVideo', { width: width, height: height });
    }

    private commitPlayback(options: VideoPlaybackCommand): void {
        this.process('playbackVideo', options);
    }

    /**
     * Fires the cancelable `fileRemoving` event, then replaces the source of the selected video.
     * Size, layout, caption and playback settings stay as they are.
     *
     * @param {string} src - The new video source.
     * @param {string} replacedSrc - The source being replaced.
     * @returns {void}
     */
    private commitReplace(src: string, replacedSrc: string): void {
        const removeArgs: { name: string; source: string; src: string; cancel: boolean } = {
            name: 'fileRemoving',
            source: 'Video',
            src: replacedSrc,
            cancel: false
        };
        this.parent.trigger('fileRemoving', removeArgs as FileRemovingEventArgs, (args: { cancel?: boolean }): void => {
            if (args && args.cancel) {
                return;
            }
            this.process('replaceVideo', { src: src });
        });
    }

    private destroyDialog(key: VideoDialogKey): void {
        const existing: EditorDialog | null = this[key as VideoDialogKey];
        this[key as VideoDialogKey] = null;
        delete this.dialogModels[key as VideoDialogKey];
        if (existing) {
            try {
                existing.destroy();
            } catch (_err) { /* already destroyed */ }
        }
    }

    private destroyUploadPopup(): void {
        if (this.uploadPopup) {
            // No `hide()` first: it restores the selection saved when the popup opened, which would
            // unselect a video that was just inserted. The dialog restores the selection on cancel.
            try {
                this.uploadPopup.destroy();
            } catch (_err) { /* already destroyed */ }
            this.uploadPopup = null;
        }
        this.detachUrlInput();
        this.fileInput = null;
    }

    private detachUrlInput(): void {
        if (this.urlInput) {
            EventHandler.remove(this.urlInput, 'input', this.refreshInsertButtonState);
            EventHandler.remove(this.urlInput, 'keyup', this.refreshInsertButtonState);
            this.urlInput = null;
        }
    }

    private focusEditor(): void {
        this.parent.inputElement.focus({ preventScroll: true });
    }

    private dialogTarget(): HTMLElement {
        return this.parent.getDialogOverlayOptions().isModal ? document.body : this.parent.getDialogTarget();
    }

    private label(key: string, fallback: string): string {
        return this.locale.getConstant(key) || fallback;
    }

    // Builds a dialog shared by the four video dialogs.
    private createDialog(
        key: VideoDialogKey, idSuffix: string, header: string, cssClass: string, content: HTMLElement,
        width: string, buttons: EditorDialogModel['buttons'], extra?: Partial<EditorDialogModel>
    ): EditorDialog {
        const model: EditorDialogModel = {
            header: header,
            content: content,
            width: width,
            isModal: this.parent.getDialogOverlayOptions().isModal,
            cssClass: cssClass,
            source: 'Video',
            animationSettings: { effect: 'None' },
            buttons: buttons,
            beforeDialogClose: (args: BeforeDialogCloseEventArgs): void => {
                if (!args.cancel) {
                    if (key === 'dialog' || key === 'replaceDialog') {
                        this.destroyUploadPopup();
                    }
                    this.destroyDialog(key);
                }
                this.focusEditor();
            }
        };
        if (extra) {
            Object.keys(extra).forEach((name: string): void => {
                (model as unknown as Record<string, unknown>)[name as string] = (extra as Record<string, unknown>)[name as string];
            });
        }
        this.dialogModels[key as VideoDialogKey] = model;
        const created: EditorDialog = new EditorDialog(
            this.parent, this.editorId + idSuffix, this.dialogTarget(), withEditorDialogEvents(this.parent, model));
        this[key as VideoDialogKey] = created;
        return created;
    }

    private footerButtons(
        primaryLabel: string, onPrimary: () => void, primaryDisabled: boolean = false
    ): EditorDialogModel['buttons'] {
        return [
            { buttonModel: { content: primaryLabel, isPrimary: true, disabled: primaryDisabled }, click: onPrimary },
            { buttonModel: { content: this.label('dialogCancel', 'Cancel') }, click: (): void => this.hide() }
        ];
    }

    private openDimensionDialog(): void {
        this.destroyDialog('dimensionDialog');
        const selected: ISelectedVideo | null = this.getSelectedVideo();
        const media: HTMLElement | null = selected && selected.dom
            ? (selected.dom.querySelector('.e-video-core-element') as HTMLElement | null) || selected.dom : null;
        const rect: DOMRect | null = media ? media.getBoundingClientRect() : null;
        const current: (name: 'width' | 'height') => string = (name: 'width' | 'height'): string => {
            const stored: unknown = selected ? selected.attrs[name as string] : null;
            return stored ? String(stored) : (rect ? String(Math.round(rect[name as 'width' | 'height'])) : '');
        };
        const body: HTMLElement = createElement('div', { className: 'e-img-sizewrap' });
        const fields: { label: string; cls: string; initial: string }[] = [
            { label: this.label('imageWidth', 'Width'), cls: 'e-video-width', initial: current('width') },
            { label: this.label('imageHeight', 'Height'), cls: 'e-video-height', initial: current('height') }
        ];
        const inputs: HTMLInputElement[] = [];
        for (const field of fields) {
            body.appendChild(createElement('div', { className: 'e-rte-ui-label', innerHTML: field.label }));
            const wrap: HTMLElement = createElement('div', { className: 'e-rte-ui-field' });
            const input: HTMLInputElement = createElement('input', {
                attrs: { type: 'text', spellcheck: 'false', placeholder: field.label, 'aria-label': field.label },
                className: 'e-input ' + field.cls
            }) as HTMLInputElement;
            input.value = field.initial;
            wrap.appendChild(input);
            body.appendChild(wrap);
            inputs.push(input);
        }
        const update: () => void = (): void => {
            const width: number | null = inputs[0].value.trim() === '' ? null : Number(inputs[0].value);
            const height: number | null = inputs[1].value.trim() === '' ? null : Number(inputs[1].value);
            if ((width === null || isFinite(width)) && (height === null || isFinite(height))) {
                this.commitDimensions(width, height);
            }
            this.hide();
        };
        const header: string = this.label('videoChangeSize', 'Video Size');
        const dialog: EditorDialog = this.createDialog('dimensionDialog', '_video_dimension', header,
                                                       'e-rte-ui-video-dimension-dialog', body, '300px',
                                                       this.footerButtons(this.label('dialogUpdate', 'Update'), update));
        dialog.show();
        inputs[0].focus();
    }

    private openPlaybackDialog(): void {
        this.destroyDialog('playbackDialog');
        const selected: ISelectedVideo | null = this.getSelectedVideo();
        const defaults: VideoPlaybackCommand = this.settings.playback;
        const read: (name: 'controls' | 'autoplay' | 'loop' | 'muted', fallback: boolean) => boolean =
            (name: 'controls' | 'autoplay' | 'loop' | 'muted', fallback: boolean): boolean => {
                const stored: unknown = selected ? selected.attrs[name as string] : undefined;
                return typeof stored === 'boolean' ? stored : fallback;
            };
        const entries: { name: 'controls' | 'autoplay' | 'loop' | 'muted'; label: string; checked: boolean }[] = [
            { name: 'controls', label: this.label('videoControls', 'Controls'), checked: read('controls', defaults.controls !== false) },
            { name: 'autoplay', label: this.label('videoAutoplay', 'Autoplay'), checked: read('autoplay', !!defaults.autoplay) },
            { name: 'loop', label: this.label('videoLoop', 'Loop'), checked: read('loop', !!defaults.loop) },
            { name: 'muted', label: this.label('videoMuted', 'Muted'), checked: read('muted', !!defaults.muted) }
        ];
        const body: HTMLElement = createElement('div', { className: 'e-video-playback-wrap' });
        const checkboxes: { name: 'controls' | 'autoplay' | 'loop' | 'muted'; input: HTMLInputElement }[] = [];
        for (const entry of entries) {
            const row: HTMLElement = createElement('div', { className: 'e-rte-ui-field e-video-playback-option' });
            const label: HTMLElement = createElement('label', { className: 'e-video-playback-label' });
            const input: HTMLInputElement = createElement('input', {
                attrs: { type: 'checkbox', name: entry.name }, className: 'e-video-playback-' + entry.name
            }) as HTMLInputElement;
            input.checked = entry.checked;
            label.appendChild(input);
            label.appendChild(createElement('span', { innerHTML: entry.label }));
            row.appendChild(label);
            body.appendChild(row);
            checkboxes.push({ name: entry.name, input: input });
        }
        const update: () => void = (): void => {
            const options: VideoPlaybackCommand = {};
            checkboxes.forEach((item: { name: 'controls' | 'autoplay' | 'loop' | 'muted'; input: HTMLInputElement }): void => {
                options[item.name] = item.input.checked;
            });
            // One command for every option, so a single Undo restores them together.
            this.commitPlayback(options);
            this.hide();
        };
        const header: string = this.label('videoPlaybackSettings', 'Playback Settings');
        const dialog: EditorDialog = this.createDialog('playbackDialog', '_video_playback', header,
                                                       'e-rte-ui-video-playback-dialog', body, '300px',
                                                       this.footerButtons(this.label('dialogUpdate', 'Update'), update));
        dialog.show();
    }

    private openReplaceDialog(): void {
        const replaced: ISelectedVideo | null = this.getSelectedVideo();
        const replacedSrc: string = replaced ? String(replaced.attrs['src']) : '';
        this.destroyDialog('replaceDialog');
        this.destroyUploadPopup();
        const update: () => void = (): void => {
            // The button is enabled only for a source the headless editor accepts.
            this.commitReplace(this.resolveSource(), replacedSrc);
            this.hide();
        };
        const dialog: EditorDialog = this.buildUploadDialog(
            'replaceDialog', '_video_replace', this.label('replaceVideo', 'Edit Video'),
            'e-rte-ui-img-dialog e-rte-ui-video-dialog e-rte-ui-video-replace-dialog', this.label('dialogUpdate', 'Update'), update);
        dialog.show();
        this.urlInput.focus();
    }

    /**
     * Opens the Insert Video dialog.
     *
     * @returns {void}
     * @hidden
     */
    public show(): void {
        if (this.parent.isDestroyed) {
            return;
        }
        this.parent.quickToolbarModule.hideQuickToolbars(true);
        this.hide();
        const dialog: EditorDialog = this.buildUploadDialog(
            'dialog', '_video', this.label('insertVideo', 'Insert Video'), 'e-rte-ui-img-dialog e-rte-ui-video-dialog',
            this.label('dialogInsert', 'Insert'), (): void => this.commitSelection());
        dialog.show();
    }

    /**
     * Closes every video dialog. Idempotent.
     *
     * @returns {void}
     * @hidden
     */
    public hide(): void {
        (['dialog', 'replaceDialog', 'dimensionDialog', 'playbackDialog'] as VideoDialogKey[]).forEach((key: VideoDialogKey): void => {
            const dialog: EditorDialog | null = this[key as VideoDialogKey];
            if (dialog) {
                // `beforeDialogClose` destroys the dialog unless the app cancels the close.
                dialog.hide();
            }
        });
    }

    // Builds the drop area, Browse button and URL row shared by Insert and Edit Video.
    private buildUploadDialog(
        key: 'dialog' | 'replaceDialog', idSuffix: string, header: string, cssClass: string,
        primaryLabel: string, onPrimary: () => void
    ): EditorDialog {
        const editorId: string = this.editorId;
        const dropArea: HTMLElement = createElement('div', { className: 'e-img-uploadwrap e-droparea' });
        const message: HTMLElement = createElement('span', { className: 'e-droptext' });
        message.appendChild(createElement('span', {
            className: 'e-rte-ui-upload-text',
            innerHTML: Browser.isDevice ? 'Tap to upload' : 'Drop video here or browse to upload'
        }));
        const browseBtn: HTMLElement = createElement('button', {
            className: 'e-browsebtn e-control e-btn e-lib',
            attrs: { id: editorId + idSuffix + '_browse', type: 'button', autofocus: 'true' }
        });
        browseBtn.textContent = this.label('browse', 'Browse');
        message.appendChild(browseBtn);
        dropArea.appendChild(message);
        EventHandler.add(browseBtn, 'click', (): void => this.fileInput.click());
        EventHandler.add(dropArea, 'click', (ev: Event): void => {
            if (ev.target !== browseBtn) {
                this.fileInput.click();
            }
        });
        const urlLabel: HTMLElement = createElement('div', {
            className: 'e-linkheader',
            innerHTML: this.label('provideLink', 'You can also provide a link from the web')
        });
        const urlRow: HTMLElement = createElement('div', { className: 'imgUrl' });
        const urlInput: HTMLInputElement = createElement('input', {
            attrs: {
                type: 'text', spellcheck: 'false', placeholder: 'https://example.com/video.mp4',
                'aria-label': 'You can also provide a link from the web'
            },
            className: 'e-input e-video-url'
        }) as HTMLInputElement;
        this.urlInput = urlInput;
        urlRow.appendChild(urlInput);
        EventHandler.add(urlInput, 'input', this.refreshInsertButtonState, this);
        EventHandler.add(urlInput, 'keyup', this.refreshInsertButtonState, this);
        const body: HTMLElement = createElement('div', { className: 'e-img-content' });
        body.appendChild(dropArea);
        body.appendChild(urlLabel);
        body.appendChild(urlRow);
        this.ensureUploadPopup(editorId, dropArea);
        this.fileInput = this.uploadPopup.getInputElement();
        this.fileInput.id = editorId + idSuffix + '_upload';
        this.fileInput.classList.add('e-rte-ui-video-file-input');
        const beforeDialogOpen: () => void = (): void => {
            this.pending = null;
            urlInput.value = '';
            this.fileInput.value = '';
            this.uploadPopup.show();
            this.refreshInsertButtonState();
        };
        return this.createDialog(key, idSuffix, header, cssClass, body, Browser.isDevice ? '290px' : '340px',
                                 this.footerButtons(primaryLabel, onPrimary, true), { beforeDialogOpen: beforeDialogOpen });
    }

    private ensureUploadPopup(editorId: string, relateTo: HTMLElement): void {
        const settings: VideoSettingsModel = this.settings;
        this.uploadPopup = new EditorUploadPopup(this.parent, editorId + '_video_upload', relateTo, {
            type: 'Videos',
            relateTo: relateTo,
            inline: true,
            viewPortElement: this.parent.element,
            saveUrl: settings.uploadUrl || '',
            removeUrl: settings.removeUrl || '',
            allowedExtensions: settings.allowedTypes.join(',') as string & string[],
            maxFileSize: settings.maxFileSize,
            beforeFileUpload: (args: BeforeFileUploadEventArgs): void => {
                this.parent.trigger('beforeFileUpload', args);
            },
            fileUploading: (args: FileUploadingEventArgs): void => {
                this.parent.trigger('fileUploading', args);
            },
            fileSelected: (args: FileSelectedEventArgs): void => {
                this.parent.trigger('fileSelected', args, (selectedArgs: FileSelectedEventArgs): void => {
                    if (selectedArgs.cancel) {
                        return;
                    }
                    const file: FileInfo = selectedArgs.filesData[0];
                    // A file that fails the type or size check has status code '0' and is not staged.
                    if (file.statusCode === '0') {
                        this.pending = null;
                        this.refreshInsertButtonState();
                        return;
                    }
                    if (!this.settings.uploadUrl) {
                        this.stageFile(file);
                    } else {
                        this.pending = null;
                        this.refreshInsertButtonState();
                    }
                });
            },
            fileUploadSuccess: (args: FileUploadSuccessEventArgs): void => {
                this.parent.trigger('fileUploadSuccess', args, (e: FileUploadSuccessEventArgs): void => {
                    if (e.operation.toLowerCase() === 'upload') {
                        this.handleUploadSuccess(e);
                    }
                });
            },
            fileUploadFailed: (args: FileUploadFailedEventArgs): void => {
                this.parent.trigger('fileUploadFailed', args);
            },
            fileRemoving: (args: FileRemovingEventArgs): void => {
                this.parent.trigger('fileRemoving', args);
            }
        });
    }

    private handleUploadSuccess(args: FileUploadSuccessEventArgs): void {
        const file: FileInfo = args.file;
        const videoUrl: string = this.settings.videoUrl || '';
        const returnedSource: string = typeof file.fileSource === 'string' ? file.fileSource : '';
        const src: string = videoUrl ? videoUrl + file.name : returnedSource;
        if (!src) {
            this.parent.trigger('fileUploadFailed', {
                name: 'fileUploadFailed',
                source: 'Video',
                message: 'videoUrl is not configured for the uploaded video.'
            });
            return;
        }
        this.pending = {
            name: file.name,
            type: file.type,
            size: file.size,
            url: src,
            title: file.name.replace(/\.[a-zA-Z0-9]+$/, '')
        };
        this.refreshInsertButtonState();
    }

    private onVideoSettingsChanged(): void {
        if (this.uploadPopup) {
            this.syncUploadPopupSettings(this.uploadPopup, this.settings);
        }
    }

    private syncUploadPopupSettings(uploadPopup: EditorUploadPopup, settings: VideoSettingsModel): void {
        uploadPopup.allowedExtensions = settings.allowedTypes.join(',') as string & string[];
        uploadPopup.maxFileSize = settings.maxFileSize;
        uploadPopup.saveUrl = settings.uploadUrl || '';
        uploadPopup.removeUrl = settings.removeUrl || '';
    }

    // Stages the picked file as a `data:` URI (Base64 mode) or `blob:` URL (Blob mode).
    private stageFile(fileInfo: FileInfo): void {
        const settings: VideoSettingsModel = this.settings;
        const rawFile: Blob = fileInfo.rawFile as Blob;
        const name: string = fileInfo.name;
        const type: string = fileInfo.type.toLowerCase();
        const size: number = fileInfo.size;
        const title: string = name.replace(/\.[a-zA-Z0-9]+$/, '');
        const hostedUrl: string | undefined = settings.videoUrl ? settings.videoUrl + name : undefined;
        if (settings.saveFormat === 'Base64') {
            const reader: FileReader = new FileReader();
            reader.onload = (): void => {
                const dataUrl: string = hostedUrl ? hostedUrl : reader.result as string;
                this.pending = { name: name, type: type, size: size, url: dataUrl, title: title };
                this.refreshInsertButtonState();
            };
            reader.onerror = (): void => {
                this.parent.trigger('fileUploadFailed', {
                    name: 'fileUploadFailed', source: 'Video', message: 'Failed to read the selected file.'
                });
                this.refreshInsertButtonState();
            };
            reader.readAsDataURL(rawFile);
            return;
        }
        const blobUrl: string = URL.createObjectURL(rawFile);
        this.blobUrls.add(blobUrl);
        this.pending = { name: name, type: type, size: size, url: hostedUrl ? hostedUrl : blobUrl, title: title };
        this.refreshInsertButtonState();
    }

    // Returns the typed address when the headless editor accepts it, else the staged file URL.
    private resolveSource(): string {
        const typed: string = this.urlInput.value.trim();
        if (typed !== '') {
            return this.isAcceptedSource(typed) ? typed : '';
        }
        return this.pending && this.isAcceptedSource(this.pending.url) ? this.pending.url : '';
    }

    // Enables the primary button when a file is staged or the address is a valid video link.
    private refreshInsertButtonState(): void {
        const active: EditorDialog = this.dialog || this.replaceDialog;
        const typed: string = this.urlInput.value.trim();
        const fromUrl: boolean = typed !== '' && this.isAcceptedSource(typed);
        const fromFile: boolean = !!(this.pending && this.isAcceptedSource(this.pending.url) &&
            this.pending.size <= this.settings.maxFileSize);
        const ready: boolean = typed !== '' ? fromUrl : fromFile;
        const primary: { disabled: boolean; dataBind(): void } = active.getButtons(0) as { disabled: boolean; dataBind(): void };
        primary.disabled = !ready;
        primary.dataBind();
        this.urlInput.disabled = !!this.pending;
    }

    // Inserts the staged file or typed address through the editor controller.
    private commitSelection(): void {
        const src: string = this.resolveSource();
        const typed: boolean = this.urlInput.value.trim() !== '';
        const settings: VideoSettingsModel = this.settings;
        const playback: VideoPlaybackCommand = settings.playback;
        const payload: VideoInsertCommand = {
            src: src,
            display: settings.display === 'break' ? 'block' : 'inline',
            controls: playback.controls !== false,
            autoplay: !!playback.autoplay,
            loop: !!playback.loop,
            muted: !!playback.muted
        };
        if (!typed && this.pending && this.pending.title) {
            payload.title = this.pending.title;
        }
        const dim: { width?: string | number; height?: string | number } = settings.dimension;
        const widthPx: number | undefined = this.coerceDimensionPx(dim.width);
        const heightPx: number | undefined = this.coerceDimensionPx(dim.height);
        if (typeof widthPx === 'number') {
            payload.width = widthPx;
        }
        if (typeof heightPx === 'number') {
            payload.height = heightPx;
        }
        this.process('videoInsert', payload);
        this.pending = null;
        // Closing the dialog restores the selection from before it opened, which would
        // unselect the video that was just inserted and that the quick toolbar acts on.
        this.dialogModels.dialog.restoreSelection = false;
        this.hide();
        this.scheduleQuickToolbar();
    }

    // Opens the Video quick toolbar on the video that was just inserted.
    private scheduleQuickToolbar(): void {
        setTimeout((): void => {
            if (this.parent.isDestroyed || !this.parent.inputElement) {
                return;
            }
            const selected: ISelectedVideo | null = this.getSelectedVideo();
            if (selected) {
                const media: HTMLElement = selected.dom.matches('.e-video-core-element') ? selected.dom
                    : selected.dom.querySelector('.e-video-core-element') as HTMLElement;
                this.parent.quickToolbarModule.showVideoToolbarAfterInsert(media);
            }
        }, 0);
    }

    private coerceDimensionPx(value: string | number | null | undefined): number | undefined {
        if (typeof value === 'number' && isFinite(value)) {
            return Math.round(value);
        }
        if (typeof value === 'string') {
            const trimmed: string = value.trim();
            if (trimmed === '' || trimmed === 'auto' || /%$/.test(trimmed)) {
                return undefined;
            }
            const parsed: number = Number(trimmed.replace(/px$/i, ''));
            if (isFinite(parsed)) {
                return Math.round(parsed);
            }
        }
        return undefined;
    }

    private addEventListener(): void {
        this.parent.on(events.videoOperations, this.handleVideoQuickToolbarCommand, this);
        this.parent.on(events.editorKeydown, this.onKeyboardShortcut, this);
        this.parent.on(events.insertVideo, this.show, this);
        this.parent.on(events.closeVideoDialog, this.hide, this);
        this.parent.on(events.videoModelChanged, this.onVideoSettingsChanged, this);
        this.parent.element.addEventListener('mousedown', this.onResizeStart, true);
        this.parent.element.addEventListener('touchstart', this.onResizeStart, true);
    }

    private removeEventListener(): void {
        this.parent.off(events.videoOperations, this.handleVideoQuickToolbarCommand);
        this.parent.off(events.editorKeydown, this.onKeyboardShortcut);
        this.parent.off(events.insertVideo, this.show);
        this.parent.off(events.closeVideoDialog, this.hide);
        this.parent.off(events.videoModelChanged, this.onVideoSettingsChanged);
        this.parent.element.removeEventListener('mousedown', this.onResizeStart, true);
        this.parent.element.removeEventListener('touchstart', this.onResizeStart, true);
    }

    // Forwards the headless resize lifecycle to `resizeStart`, `resizing` and `resizeStop`.
    // The image module forwards the same bus events when it is loaded, so this module only
    // does it when the image module is absent.
    private bindVideoResizeEvents(): void {
        const bus: IVideoResizeBus = (this.parent.baseEditorCore as unknown as { editor: { eventBus: IVideoResizeBus } }).editor.eventBus;
        const names: ('resizeStart' | 'resizing' | 'resizeStop')[] = ['resizeStart', 'resizing', 'resizeStop'];
        names.forEach((name: 'resizeStart' | 'resizing' | 'resizeStop'): void => {
            this.resizeSubscriptions.push(bus.subscribe(name, (event: { payload: IVideoResizePayload }): void => {
                const payload: IVideoResizePayload = event.payload;
                if (this.parent.imageModule) {
                    return;
                }
                if (name === 'resizeStart') {
                    const startArgs: ResizeStartEventArgs = {
                        element: payload.element, cancel: false, width: payload.currentWidth, height: payload.currentHeight
                    };
                    this.parent.trigger(name, startArgs);
                    if (startArgs.cancel) {
                        payload.cancel = true;
                    }
                    return;
                }
                const args: ResizingEventArgs | ResizeStopEventArgs = {
                    element: payload.element,
                    width: payload.currentWidth,
                    height: payload.currentHeight,
                    originalWidth: payload.originalWidth,
                    originalHeight: payload.originalHeight
                };
                this.parent.trigger(name, args);
            }));
        });
    }

    private onResizeStart = (event: MouseEvent | TouchEvent): void => {
        const target: Element | null = event.target instanceof Element ? event.target : null;
        if (!target || !this.parent.inputElement || !this.parent.inputElement.contains(target) ||
            !target.closest('[data-resize-handle]')) {
            return;
        }
        this.parent.quickToolbarModule.hideQuickToolbars(true);
    };

    private handleVideoQuickToolbarCommand(args: VideoEventArgs): void {
        if (!args || !args.item || !args.item.command) {
            return;
        }
        this.executeQuickToolbarAction(args.item.command, args.value);
    }

    private onKeyboardShortcut(args: { originalEvent?: KeyboardEvent; action?: string }): void {
        if (!args || args.action !== 'video' || this.parent.isDestroyed || !this.parent.enabled ||
            this.parent.readOnly || !this.parent.isSelectionInEditor()) {
            return;
        }
        args.originalEvent.preventDefault();
        this.show();
    }

    /**
     * Tears down the dialogs, uploader, tracked blob URLs and listeners. Idempotent.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.isDestroyed = true;
        this.blobUrls.forEach((url: string): void => {
            try {
                URL.revokeObjectURL(url);
            } catch (_err) { /* ignore */ }
        });
        this.blobUrls.clear();
        this.destroyUploadPopup();
        (['dialog', 'replaceDialog', 'dimensionDialog', 'playbackDialog'] as VideoDialogKey[]).forEach((key: VideoDialogKey): void => {
            this.destroyDialog(key);
        });
        this.pending = null;
        this.parent.openVideoDialog = undefined;
        this.resizeSubscriptions.forEach((subscription: { dispose(): void }): void => subscription.dispose());
        this.resizeSubscriptions = [];
        this.removeEventListener();
    }
}
