/**
 * Upload progress and status indicators for pasted images.
 *
 * Contributed to the headless image NodeView through `ImageOptions.addNodeView`.
 * The UI lives in the NodeView's non-editable UI slot, so it is never part of
 * the document: it is not serialized by `getHtml()`/value/Source Code view,
 * not stored in undo history and not copied to the clipboard.
 *
 * Only images pasted from the clipboard that are uploaded to `imageSettings.uploadUrl`
 * get the indicators (see `pasted-upload-tracker.ts`). Toolbar, file-picker,
 * drag-and-drop and API uploads are left alone.
 *
 * States:
 * - uploading: circular ProgressBar with the real percentage; the image is dimmed to 0.5.
 * - completed: green tick for 2500 ms; the image opacity is restored.
 * - failed: red cross for 2500 ms, then the failed image is removed without an undo step.
 * - cancelled: the image is removed.
 */

import { ProgressBar, ProgressAnnotation } from '@syncfusion/ej2-progressbar';
import { ImageUIContribution, ImageUploadState, getUploadIdAtPosition } from './headless-upload-api';
import { isPastedUpload } from './pasted-upload-tracker';
import { MediaKind } from './media-descriptor';
import { RichTextEditorUI } from '../../../richtexteditor-ui/richtexteditor-ui';

ProgressBar.Inject(ProgressAnnotation);

/** How long the success and failure indicators stay visible, in milliseconds. */
const STATUS_DURATION: number = 2500;
const UPLOADING_IMAGE_CLASS: string = 'e-rte-image-uploading';
const SVG_NAMESPACE: string = 'http://www.w3.org/2000/svg';
let progressSequence: number = 0;

/** Minimal surface of the headless editor used by the badge. */
interface IBadgeEditor {
    getFileHandler(): {
        getPendingUpload(uploadId: string): { file: File } | undefined;
    };
}

/** Minimal surface of the ProseMirror view handed to NodeView factories (never typed with PM). */
interface IBadgeView {
    state: {
        doc: { nodeAt(pos: number): { nodeSize: number; attrs: { [key: string]: unknown } } | null };
        tr: { delete(from: number, to: number): { setMeta(key: string, value: unknown): unknown } };
    };
    dispatch(tr: unknown): void;
}

/** A status indicator that is still running; kept outside the NodeView so a recreated NodeView can resume it. */
interface IStatusRecord {
    status: 'success' | 'failure';
    expires: number;
}

/**
 * Returns a localized string with an English fallback.
 *
 * @param {RichTextEditorUI} parent - Editor.
 * @param {string} key - Locale key.
 * @param {string} fallback - Fallback text.
 * @returns {string} Text.
 */
function localize(parent: RichTextEditorUI, key: string, fallback: string): string {
    try {
        const value: string = parent.localeObj ? parent.localeObj.getConstant(key) : '';
        return value || fallback;
    } catch (_e) {
        return fallback;
    }
}

interface IUploadThemeColors {
    progressColor: string;
    trackColor: string;
}

/**
 * Detects the editor theme using the theme indicator CSS pseudo-element.
 *
 * @param {HTMLElement} container - Theme detection element.
 * @returns {string} Detected theme.
 */
function getTheme(container: HTMLElement): string {
    const theme: string = window.getComputedStyle(container, ':after').getPropertyValue('content');
    return theme.replace(/['"]+/g, '');
}

/**
 * Returns the upload progress colors for the detected theme.
 *
 * @param {string} theme - Detected theme.
 * @returns {IUploadThemeColors} Theme colors.
 */
function getUploadThemeColors(theme: string): IUploadThemeColors {
    let progressColor: string = '#D0BCFF';
    let trackColor: string = 'rgba(229, 231, 235)';

    switch (theme.toLowerCase()) {
    case 'material':
        progressColor = '#e91e63';
        trackColor = '#f8c2d4';
        break;
    case 'fabric':
        progressColor = '#0078D6';
        break;
    case 'bootstrap':
        progressColor = '#317ab9';
        break;
    case 'tailwind':
    case 'tailwind3':
        progressColor = '#4F46E5';
        break;
    case 'highcontrast':
        progressColor = '#FFD939';
        break;
    case 'bootstrap-dark':
    case 'fabric-dark':
    case 'material-dark':
        progressColor = '#9A9A9A';
        break;
    case 'tailwind-dark':
        progressColor = '#22D3EE';
        break;
    case 'tailwind3-dark':
        progressColor = '#6366F1';
        break;
    case 'bootstrap4':
        progressColor = '#007bff';
        break;
    case 'bootstrap5':
    case 'bootstrap5-dark':
    case 'fluentui':
    case 'fluentui-dark':
        progressColor = '#0D6EFD';
        break;
    case 'material3':
        progressColor = '#6750A4';
        break;
    case 'material3-dark':
        progressColor = '#D0BCFF';
        break;
    case 'fluent2':
        progressColor = '#0F6CBD';
        break;
    case 'fluent2-highcontrast':
        progressColor = '#1AEBFF';
        break;
    case 'fluent2-dark':
        progressColor = '#115EA3';
        break;
    }

    return { progressColor, trackColor };
}

/**
 * Builds the white tick or cross glyph drawn inside the status circle.
 *
 * @param {Document} doc - Owner document.
 * @param {string} status - `success` for a tick, `failure` for a cross.
 * @returns {SVGElement} Glyph.
 */
function createGlyph(doc: Document, status: string): SVGElement {
    const svg: SVGElement = doc.createElementNS(SVG_NAMESPACE, 'svg') as SVGElement;
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path: SVGElement = doc.createElementNS(SVG_NAMESPACE, 'path') as SVGElement;
    path.setAttribute('d', status === 'success' ? 'M3.5 8.5l3 3 6-7' : 'M4 4l8 8M12 4l-8 8');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#fff');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
}

/** Surface of the headless upload state registry used by the controller. */
interface IUploadRegistry {
    subscribe(uploadId: string, listener: (state: ImageUploadState) => void): () => void;
}

/** What the controller needs from one live image NodeView. */
interface IIndicatorHandle {
    /**
     * Upload id the NodeView resolved while uploading.
     *
     * @returns {string} Upload id, empty when unknown.
     */
    uploadId(): string;
    /**
     * Current `src` of the image node.
     *
     * @returns {string} Source.
     */
    source(): string;
    /**
     * Whether no success or failure indicator is showing.
     *
     * @returns {boolean} `true` when idle.
     */
    idle(): boolean;
    /**
     * Whether the NodeView is still in the document (or not yet added to it).
     * The headless audio and video NodeViews do not call `destroy` on their contribution.
     *
     * @returns {boolean} `false` once the NodeView was removed.
     */
    isAlive(): boolean;
    /**
     * Shows the upload progress.
     *
     * @param {number} percentage - Progress from 0 to 100.
     * @returns {void}
     */
    progress(percentage: number): void;
    /**
     * Shows the success or failure indicator for the given time.
     *
     * @param {string} status - `success` or `failure`.
     * @param {number} duration - Visible time in milliseconds.
     * @param {string} source - Image source the indicator belongs to.
     * @returns {void}
     */
    showStatus(status: 'success' | 'failure', duration: number, source: string): void;
    /**
     * Removes the image if it still has the given source.
     *
     * @param {string} source - Source captured when the failure started.
     * @returns {void}
     */
    removeImage(source: string): void;
}

/**
 * Owns the lifecycle of pasted-image uploads for one editor.
 *
 * The headless upload plugin swaps the preview `src` for the server URL in the same
 * listener round that reports completion, which can destroy and recreate the image NodeView.
 * A NodeView therefore cannot be relied on to see the terminal state, so the controller keeps
 * its own registry subscription and pushes the result to whichever NodeView currently shows the image.
 */
class UploadIndicatorController {
    private readonly records: Map<string, IStatusRecord> = new Map<string, IStatusRecord>();
    private readonly views: Set<IIndicatorHandle> = new Set<IIndicatorHandle>();
    private readonly subscriptions: Map<string, () => void> = new Map<string, () => void>();
    private readonly parent: RichTextEditorUI;

    constructor(parent: RichTextEditorUI) {
        this.parent = parent;
    }

    /**
     * Registers a live NodeView.
     *
     * @param {IIndicatorHandle} handle - NodeView handle.
     * @returns {void}
     */
    public attach(handle: IIndicatorHandle): void {
        this.views.add(handle);
    }

    /**
     * Unregisters a NodeView that was destroyed.
     *
     * @param {IIndicatorHandle} handle - NodeView handle.
     * @returns {void}
     */
    public detach(handle: IIndicatorHandle): void {
        this.views.delete(handle);
    }

    /**
     * Returns the running status indicator for an image source, dropping it when expired.
     *
     * @param {string} source - Image source.
     * @returns {IStatusRecord | undefined} Running indicator.
     */
    public running(source: string): IStatusRecord | undefined {
        const record: IStatusRecord | undefined = this.records.get(source);
        if (record && record.expires <= Date.now()) {
            this.records.delete(source);
            return undefined;
        }
        return record;
    }

    /**
     * Forgets the status indicator of an image source.
     *
     * @param {string} source - Image source.
     * @returns {void}
     */
    public clear(source: string): void {
        this.records.delete(source);
    }

    /**
     * Starts following an upload until it reaches a terminal state.
     *
     * @param {string} uploadId - Upload id.
     * @returns {void}
     */
    public track(uploadId: string): void {
        if (this.subscriptions.has(uploadId) || !this.parent.baseEditorCore) {
            return;
        }
        const registry: IUploadRegistry | undefined =
            (this.parent.baseEditorCore.editor as unknown as { uploadStateRegistry?: IUploadRegistry }).uploadStateRegistry;
        if (!registry) {
            return;
        }
        this.subscriptions.set(uploadId, registry.subscribe(uploadId, (state: ImageUploadState): void => {
            this.onState(uploadId, state);
        }));
    }

    /**
     * Releases every subscription, indicator record and NodeView reference.
     *
     * @returns {void}
     */
    public dispose(): void {
        this.subscriptions.forEach((unsubscribe: () => void): void => {
            unsubscribe();
        });
        this.subscriptions.clear();
        this.records.clear();
        this.views.clear();
    }

    private onState(uploadId: string, state: ImageUploadState): void {
        this.views.forEach((candidate: IIndicatorHandle): void => {
            if (!candidate.isAlive()) {
                this.views.delete(candidate);
            }
        });
        if (state && state.status === 'uploading') {
            // The headless NodeView only subscribes when it can read its upload id while it is built,
            // so progress is also pushed from here.
            this.views.forEach((candidate: IIndicatorHandle): void => {
                if (candidate.uploadId() === uploadId) {
                    candidate.progress(Math.max(0, Math.min(100, Math.round(state.percentage || 0))));
                }
            });
            return;
        }
        if (!state || (state.status !== 'completed' && state.status !== 'failed' && state.status !== 'cancelled')) {
            return;
        }
        const unsubscribe: (() => void) | undefined = this.subscriptions.get(uploadId);
        if (unsubscribe) {
            unsubscribe();
            this.subscriptions.delete(uploadId);
        }
        const url: string = state.result && state.result.url ? state.result.url : '';
        let handle: IIndicatorHandle | undefined;
        // The NodeView that followed the upload is the exact match. A NodeView rebuilt by the source swap
        // no longer knows the upload id, so it is found by the new URL.
        this.views.forEach((candidate: IIndicatorHandle): void => {
            if (candidate.uploadId() === uploadId && candidate.isAlive()) {
                handle = candidate;
            }
        });
        if (!handle && url) {
            this.views.forEach((candidate: IIndicatorHandle): void => {
                if (!handle && candidate.idle() && candidate.source() === url) {
                    handle = candidate;
                }
            });
        }
        if (state.status === 'cancelled') {

            if (handle) {
                handle.removeImage(handle.source());
            }
        } else if (state.status === 'completed') {
            this.record('success', url || (handle ? handle.source() : ''), handle);
        } else if (handle) {
            this.record('failure', handle.source(), handle);
        }
    }

    private record(status: 'success' | 'failure', source: string, handle: IIndicatorHandle | undefined): void {
        if (!source) {
            return;
        }
        const now: number = Date.now();
        this.records.forEach((record: IStatusRecord, key: string): void => {
            if (record.expires <= now) {
                this.records.delete(key);
            }
        });
        this.records.set(source, { status: status, expires: now + STATUS_DURATION });
        if (handle) {
            handle.showStatus(status, STATUS_DURATION, source);
        }
    }
}

const controllers: WeakMap<RichTextEditorUI, UploadIndicatorController> = new WeakMap<RichTextEditorUI, UploadIndicatorController>();

/**
 * Returns the upload indicator controller of an editor, creating it on first use.
 *
 * @param {RichTextEditorUI} parent - Editor.
 * @returns {UploadIndicatorController} Controller.
 */
function getController(parent: RichTextEditorUI): UploadIndicatorController {
    let controller: UploadIndicatorController | undefined = controllers.get(parent);
    if (!controller) {
        controller = new UploadIndicatorController(parent);
        controllers.set(parent, controller);
    }
    return controller;
}

/**
 * Releases the upload subscriptions and indicator state of an editor. Called when the editor is destroyed.
 *
 * @param {RichTextEditorUI} parent - Editor.
 * @returns {void}
 * @hidden
 */
export function disposeUploadIndicators(parent: RichTextEditorUI): void {
    const controller: UploadIndicatorController | undefined = controllers.get(parent);
    if (controller) {
        controller.dispose();
        controllers.delete(parent);
    }
}

/** NodeView contribution factory signature used by the headless image extension. */
type BadgeFactory = (attrs: Record<string, unknown>, view: unknown, getPos: () => number | undefined) => ImageUIContribution;

/**
 * Creates the badge factory consumed by the headless image extension.
 *
 * @param {RichTextEditorUI} parent - Editor.
 * @returns {Function} `addNodeView` implementation.
 * @hidden
 */
export function createUploadBadgeNodeView(parent: RichTextEditorUI): () => Record<string, BadgeFactory> {
    return (): Record<string, BadgeFactory> => ({
        image: (attrs: Record<string, unknown>, view: unknown, getPos: () => number | undefined): ImageUIContribution =>
            createBadge(parent, attrs, view as IBadgeView, 'Image', getPos),
        imageInline: (attrs: Record<string, unknown>, view: unknown, getPos: () => number | undefined): ImageUIContribution =>
            createBadge(parent, attrs, view as IBadgeView, 'Image', getPos),
        audio: (attrs: Record<string, unknown>, view: unknown, getPos: () => number | undefined): ImageUIContribution =>
            createBadge(parent, attrs, view as IBadgeView, 'Audio', getPos),
        video: (attrs: Record<string, unknown>, view: unknown, getPos: () => number | undefined): ImageUIContribution =>
            createBadge(parent, attrs, view as IBadgeView, 'Video', getPos)
    });
}

/**
 * Builds one upload UI contribution.
 *
 * @param {RichTextEditorUI} parent - Editor.
 * @param {Record<string, unknown>} attrs - Image attributes at NodeView creation.
 * @param {IBadgeView} view - Editor view (opaque).
 * @param {MediaKind} kind - Media kind of the node.
 * @param {Function} getPos - Node position getter.
 * @returns {ImageUIContribution} Contribution.
 */
function createBadge(
    parent: RichTextEditorUI,
    attrs: Record<string, unknown>,
    view: IBadgeView,
    kind: MediaKind,
    getPos: () => number | undefined
): ImageUIContribution {
    const doc: Document = (parent.inputElement && parent.inputElement.ownerDocument) || document;
    const timerWindow: Window = doc.defaultView || window;
    const overlay: HTMLElement = doc.createElement('span');
    overlay.className = 'e-rte-upload-ui-overlay';
    if (parent.enableRtl) {
        overlay.setAttribute('dir', 'rtl');
    }
    let uploadId: string = '';
    let tracked: boolean = false;
    let destroyed: boolean = false;
    let wasConnected: boolean = false;
    let progressDeferred: boolean = false;
    let latestPercentage: number = 0;
    /**
     * The headless video NodeView renders a `<source>` only for http, https and blob sources, and later source
     * changes only update an existing `<source>`. A pasted video starts with a data URL preview, so it would have
     * no source at all and keep none after the preview is swapped for the final URL. Adding the `<source>` here
     * keeps the preview playable and lets the headless NodeView update it.
     *
     * @returns {void}
     */
    const ensureVideoSource: () => void = (): void => {
        const host: Element | null = kind === 'Video' ? overlay.closest('.e-video-figure') : null;
        const video: HTMLVideoElement | null = host ? host.querySelector('video') : null;
        const src: string = currentSource();
        if (!video || video.querySelector('source') || !/^(data:video\/|blob:|https?:)/i.test(src)) {
            return;
        }
        const source: HTMLSourceElement = doc.createElement('source');
        source.src = src;
        video.appendChild(source);

    };
    if (kind === 'Video') {
        Promise.resolve().then((): void => {
            if (!destroyed) {
                ensureVideoSource();
            }
        }).catch((): void => undefined);
    }
    const controller: UploadIndicatorController = getController(parent);
    let statusTimer: number | undefined;
    let progress: ProgressBar | null = null;
    let progressHost: HTMLElement | null = null;
    let statusElement: HTMLElement | null = null;

    const editor: () => IBadgeEditor | null = (): IBadgeEditor | null =>
        parent.baseEditorCore ? parent.baseEditorCore.editor as unknown as IBadgeEditor : null;
    const currentSource: () => string = (): string => {
        const pos: number | undefined = getPos();
        const node: { attrs: { [key: string]: unknown } } | null =
            pos !== undefined && view && view.state ? view.state.doc.nodeAt(pos) : null;
        return node ? String(node.attrs['src']) : String(attrs['src']);
    };
    const imageElement: () => HTMLElement | null = (): HTMLElement | null => {
        const host: Element | null = overlay.closest('.e-img-figure, .e-img-inline-host, .e-audio-figure, .e-video-figure');
        return host ? host.querySelector<HTMLElement>('img, audio, video') : null;
    };
    const setDimmed: (dimmed: boolean) => void = (dimmed: boolean): void => {
        const image: HTMLElement | null = imageElement();
        if (image) {
            image.classList.toggle(UPLOADING_IMAGE_CLASS, dimmed);
        }
    };
    const clearStatusTimer: () => void = (): void => {
        if (statusTimer !== undefined) {
            timerWindow.clearTimeout(statusTimer);
            statusTimer = undefined;
        }
    };
    /**
     * A pasted upload is recognised from the file the upload was started with.
     * The result is latched because the pending entry is gone after a terminal state.
     *
     * @returns {boolean} `true` for uploads of pasted images.
     */
    const resolveTracked: () => boolean = (): boolean => {
        if (tracked) {
            return true;
        }
        const instance: IBadgeEditor | null = editor();
        if (!instance || !uploadId) {
            return false;
        }
        const pending: { file: File } | undefined = instance.getFileHandler().getPendingUpload(uploadId);
        tracked = !!pending && isPastedUpload(pending.file);
        return tracked;
    };
    const resolveUploadId: () => void = (): void => {
        if (uploadId) {
            return;
        }
        const pos: number | undefined = getPos();
        if (pos !== undefined && view && view.state) {
            uploadId = getUploadIdAtPosition(view.state as unknown as Parameters<typeof getUploadIdAtPosition>[0], pos) || '';
        }
    };

    const destroyProgress: () => void = (): void => {
        if (progress) {
            progress.destroy();
            progress = null;
        }
        if (progressHost) {
            if (progressHost.parentNode) {
                progressHost.parentNode.removeChild(progressHost);
            }
            progressHost = null;
        }
    };
    const destroyStatus: () => void = (): void => {
        if (statusElement) {
            if (statusElement.parentNode) {
                statusElement.parentNode.removeChild(statusElement);
            }
            statusElement = null;
        }
    };

    const applyProgressText: () => void = (): void => {
        const text: Element | null = progressHost ? progressHost.querySelector('.e-rte-upload-percent') : null;
        if (text) {
            text.textContent = latestPercentage + '%';
            text.setAttribute('style', 'color: ' + getUploadThemeColors(getTheme(parent.element)).progressColor);
        }
    };

    const updateProgress: (percentage: number) => void = (percentage: number): void => {
        if (progress && !overlay.isConnected) {
            // The ProgressBar finds its drawing by id in the document, so it is only created and redrawn while attached.
            // The NodeView is added to the document shortly after it is built, so retry a few times.
            if (!progressDeferred) {
                progressDeferred = true;
                let attempts: number = 0;
                const retryDraw: () => void = (): void => {
                    attempts++;
                    if (destroyed) {
                        progressDeferred = false;
                    } else if (overlay.isConnected) {
                        progressDeferred = false;
                        updateProgress(latestPercentage);
                    } else if (attempts < 20) {
                        timerWindow.setTimeout(retryDraw, 10);
                    } else {
                        progressDeferred = false;
                    }
                };
                timerWindow.setTimeout(retryDraw, 0);
            }
            latestPercentage = percentage;
            return;
        }
        const theme: string = getTheme(parent.element);
        const colors: IUploadThemeColors = getUploadThemeColors(theme);
        if (!progress) {
            progressSequence++;
            progressHost = doc.createElement('div');
            progressHost.id = 'e-rte-upload-progress-' + progressSequence;
            progressHost.className = 'e-rte-upload-progress';
            progressHost.setAttribute('role', 'progressbar');
            progressHost.setAttribute('aria-valuemin', '0');
            progressHost.setAttribute('aria-valuemax', '100');
            progressHost.setAttribute('aria-label', kind === 'Image' ?
                localize(parent, 'imageUploading', 'Uploading image') : 'Uploading ' + kind.toLowerCase());
            overlay.appendChild(progressHost);
            progress = new ProgressBar({
                type: 'Circular',
                startAngle: 180,
                endAngle: 540,
                value: percentage,
                width: '42px',
                height: '42px',
                enableRtl: !!parent.enableRtl,
                margin: { left: 0, right: 0, top: 0, bottom: 0 },
                trackThickness: 80,
                progressThickness: 4,
                trackColor: colors.trackColor,
                progressColor: colors.progressColor,
                cornerRadius: 'Round',
                animation: { enable: false },
                loaded: (): void => { applyProgressText(); },
                annotations: [{
                    content: '<span class="e-rte-upload-percent"></span>'
                }]
            });
            progress.appendTo(progressHost);
            // The percentage annotation can be drawn after the first render, so apply the text again on the next turn.
            applyProgressText();
            progressHost.setAttribute('aria-busy', 'true');
            timerWindow.setTimeout(applyProgressText, 0);
        } else if (progress.value !== percentage && progressHost && progressHost.isConnected) {
            // The ProgressBar looks its drawing up by id, so it cannot redraw while the NodeView is detached.
            progress.value = percentage;
            // Apply the change now: left pending, the redraw runs later and fails once the NodeView DOM was replaced.
            progress.dataBind();
        }
        const text: Element | null = progressHost ? progressHost.querySelector('.e-rte-upload-percent') : null;
        if (text) {
            latestPercentage = percentage;
            applyProgressText();
            progressHost.setAttribute('aria-busy', 'true');
        }
        if (progressHost) {
            progressHost.setAttribute('aria-valuenow', String(percentage));
            progressHost.setAttribute('aria-valuetext', percentage + '%');
        }
        setDimmed(true);
    };

    /**
     * Removes the image only when the node at the remembered position is still the same image,
     * so a delayed callback can never delete a different or replacement node.
     * The removal is not an undo step.
     *
     * @param {string} source - Source the image had when the upload ended.
     * @returns {void}
     */
    const removeImage: (source: string) => void = (source: string): void => {
        const pos: number | undefined = getPos();
        if (destroyed || pos === undefined || !view || !view.state) {
            return;
        }
        const node: { nodeSize: number; attrs: { [key: string]: unknown } } | null = view.state.doc.nodeAt(pos);
        if (!node || String(node.attrs['src']) !== source) {
            return;
        }
        const tr: { setMeta(key: string, value: unknown): unknown } = view.state.tr.delete(pos, pos + node.nodeSize);
        tr.setMeta('addToHistory', false);
        view.dispatch(tr);
    };

    /**
     * Shows the success or failure indicator for the remaining time.
     *
     * @param {string} status - `success` or `failure`.
     * @param {number} duration - Remaining visibility in milliseconds.
     * @param {string} source - Image source the indicator belongs to.
     * @returns {void}
     */
    const showStatus: (status: 'success' | 'failure', duration: number, source: string) => void =
        (status: 'success' | 'failure', duration: number, source: string): void => {
            if (destroyed) {
                return;
            }
            clearStatusTimer();
            destroyStatus();
            destroyProgress();
            if (status === 'success') {
                setDimmed(false);
            }
            statusElement = doc.createElement('span');
            statusElement.className = 'e-rte-upload-status e-upload-' + status;
            statusElement.setAttribute('role', 'status');
            statusElement.setAttribute('aria-label', status === 'success' ?
                (kind === 'Image' ? localize(parent, 'imageUploadSuccess', 'Image uploaded successfully') :
                    kind + ' uploaded successfully') :
                localize(parent, 'imageUploadFailed', 'Upload failed'));
            statusElement.appendChild(createGlyph(doc, status));
            overlay.appendChild(statusElement);
            statusTimer = timerWindow.setTimeout((): void => {
                statusTimer = undefined;
                controller.clear(source);
                destroyStatus();
                if (status === 'failure') {
                    removeImage(source);
                }
            }, duration);
        };
    const handle: IIndicatorHandle = {
        uploadId: (): string => uploadId,
        source: currentSource,
        idle: (): boolean => !statusElement,
        isAlive: (): boolean => {
            wasConnected = wasConnected || overlay.isConnected;
            return !destroyed && (overlay.isConnected || !wasConnected);
        },
        progress: (percentage: number): void => {
            if (!destroyed && tracked && !statusElement) {
                updateProgress(percentage);
            }
        },
        showStatus: showStatus,
        removeImage: (source: string): void => {
            destroyProgress();
            removeImage(source);
        }
    };
    controller.attach(handle);

    // A NodeView recreated while an indicator is still running picks it up for the remaining time.
    const resumed: IStatusRecord | undefined = controller.running(String(attrs['src']));
    if (resumed) {
        showStatus(resumed.status, resumed.expires - Date.now(), String(attrs['src']));
        if (resumed.status === 'failure') {
            timerWindow.setTimeout((): void => {
                setDimmed(true);
            }, 0);
        }
    }

    /**
     * Shows progress for an upload of a pasted image.
     *
     * @param {ImageUploadState} state - Upload state.
     * @param {boolean} retry - Whether the upload id may still be resolved on a later turn.
     * @returns {void}
     */
    const handleUploading: (state: ImageUploadState, retry: boolean) => void = (state: ImageUploadState, retry: boolean): void => {
        if (destroyed) {
            return;
        }
        resolveUploadId();
        if (!resolveTracked()) {
            // While the NodeView is being built the editor view still holds the previous state,
            // so the association may only be readable one turn later.
            if (retry) {
                Promise.resolve().then((): void => handleUploading(state, false)).catch((): void => undefined);
            }
            return;
        }
        controller.track(uploadId);
        updateProgress(Math.max(0, Math.min(100, Math.round(state.percentage || 0))));
    };

    return {
        dom: overlay,
        placement: 'top-right',
        onUploadState: (state: ImageUploadState): void => {
            ensureVideoSource();
            // Terminal states are handled by the controller, which outlives this NodeView.
            if (state && state.status === 'uploading') {
                handleUploading(state, true);
            }
        },
        destroy: (): void => {
            destroyed = true;
            controller.detach(handle);
            clearStatusTimer();
            destroyProgress();
            destroyStatus();
        }
    };
}
