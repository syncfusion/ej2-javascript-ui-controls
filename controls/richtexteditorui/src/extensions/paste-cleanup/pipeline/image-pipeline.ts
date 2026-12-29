/**
 * Image stage: classifies every pasted image and applies the image policy.
 *
 * `Classify -> Resolve binary data -> Validate -> Create preview -> Queue upload -> Apply size/display`
 *
 * - Hosted (`http(s)`) images are kept as they are: no preview, no upload, no events.
 * - Local images with recoverable binary data (data URLs, RTF pictures, a clipboard
 *   file that reliably belongs to the image) are validated against `allowedTypes`
 *   and `maxFileSize`, receive a preview source in the configured `saveFormat`,
 *   and are queued for upload when an upload URL is configured.
 * - `file:` (Word) and `cid:` (Outlook) images take their binary data from the RTF flavour,
 *   matched by order. Unresolvable local references (no RTF picture, foreign `blob:`)
 *   and unsafe sources are removed and reported.
 *
 * The stage runs before the final sanitizer, which re-validates every `src`.
 */

import { IPasteContext, IPendingImage, IImageReport, ImageSourceKind, PasteSource } from './types';
import { readStyle, writeStyle, StyleDeclarations, getDeclaration, setDeclaration, removeNode, isVisuallyEmpty } from './dom-utils';
import { isDangerousUrl, isHostedUrl, isRasterDataUrl, getScheme, dataUrlMime, resolveUrl } from './url-policy';
import { extractRtfPictures, hexToBytes, bytesToBase64, dataUrlToBytes, IRtfPicture } from './rtf-images';
import { redactSource } from './diagnostics';

/** Sources whose clipboard image files are renderings of the whole selection, never a single picture. */
const SELECTION_RENDERING_SOURCES: { [source: string]: boolean } = {
    word: true, excel: true, outlook: true, oneNote: true, googleSheets: true
};

/** MIME type -> extensions accepted by `allowedTypes`. */
const MIME_EXTENSIONS: { [mime: string]: string[] } = {
    'image/png': ['.png'],
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/jpg': ['.jpg', '.jpeg'],
    'image/gif': ['.gif'],
    'image/bmp': ['.bmp'],
    'image/webp': ['.webp'],
    'image/avif': ['.avif']
};

let pasteCounter: number = 0;

/** Binary data resolved for one local image. */
interface IResolvedBinary {
    readonly bytes: Uint8Array | null;
    readonly blob: Blob | null;
    readonly mime: string;
    readonly origin: IPendingImage['origin'];
    /** Existing data URL that can be reused as the Base64 preview. */
    readonly dataUrl: string;
}

/**
 * Returns true when the MIME type is allowed by `allowedTypes`.
 *
 * @param {string} mime - Image MIME type.
 * @param {ReadonlyArray<string>} allowedTypes - Allowed extensions.
 * @returns {boolean} True when allowed.
 * @hidden
 */
export function isAllowedImageType(mime: string, allowedTypes: ReadonlyArray<string>): boolean {
    const extensions: string[] | undefined = MIME_EXTENSIONS[mime as string];
    if (!extensions) {
        return false;
    }
    if (!allowedTypes || allowedTypes.length === 0) {
        return true;
    }
    for (let i: number = 0; i < extensions.length; i++) {
        if (allowedTypes.indexOf(extensions[i as number]) !== -1) {
            return true;
        }
    }
    return false;
}

/**
 * Classifies an image source without resolving binary data.
 *
 * @param {string} src - Image source.
 * @returns {ImageSourceKind} Classification.
 * @hidden
 */
export function classifyImageSource(src: string): ImageSourceKind {
    const value: string = (src || '').trim();
    if (!value || isDangerousUrl(value)) {
        return 'rejected';
    }
    if (isHostedUrl(value)) {
        return 'hosted';
    }
    if (isRasterDataUrl(value)) {
        return 'local';
    }
    const scheme: string = getScheme(value);
    if (scheme === 'blob:' && typeof location !== 'undefined' && value.indexOf('blob:' + location.origin + '/') === 0) {
        return 'local';
    }
    return 'unresolved';
}

/**
 * Builds a unique file name for a pasted image.
 *
 * @param {string} mime - MIME type.
 * @param {number} index - Image index in the paste.
 * @returns {string} File name.
 */
function fileName(mime: string, index: number): string {
    const extension: string = (MIME_EXTENSIONS[mime as string] || ['.png'])[0];
    return 'pasted-image-' + Date.now().toString(36) + '-' + (++pasteCounter) + '-' + index + extension;
}

/**
 * Applies `imageSettings` display and dimension constraints to one image.
 *
 * @param {Element} img - Image element.
 * @param {IPasteContext} context - Paste context.
 * @returns {void}
 * @hidden
 */
export function applyImageLayout(img: Element, context: IPasteContext): void {
    const policy: IPasteContext['images'] = context.images;
    let width: number = parseInt(img.getAttribute('width') || '', 10);
    let height: number = parseInt(img.getAttribute('height') || '', 10);
    const declarations: StyleDeclarations = readStyle(img);
    if (!(width > 0)) {
        width = parseInt(getDeclaration(declarations, 'width'), 10);
    }
    if (!(height > 0)) {
        height = parseInt(getDeclaration(declarations, 'height'), 10);
    }
    if (policy.width !== null && policy.width > 0) {
        if (height > 0 && width > 0) {
            height = Math.round(height * policy.width / width);
        }
        width = policy.width;
    }
    if (policy.height !== null && policy.height > 0) {
        height = policy.height;
    }
    const ratio: number = width > 0 && height > 0 ? height / width : 0;
    if (width > 0) {
        if (policy.maxWidth !== null && policy.maxWidth > 0 && width > policy.maxWidth) {
            width = policy.maxWidth;
            height = ratio ? Math.round(width * ratio) : height;
        }
        if (policy.minWidth !== null && policy.minWidth > 0 && width < policy.minWidth) {
            width = policy.minWidth;
            height = ratio ? Math.round(width * ratio) : height;
        }
    }
    if (height > 0) {
        if (policy.maxHeight !== null && policy.maxHeight > 0 && height > policy.maxHeight) {
            height = policy.maxHeight;
            width = ratio ? Math.round(height / ratio) : width;
        }
        if (policy.minHeight !== null && policy.minHeight > 0 && height < policy.minHeight) {
            height = policy.minHeight;
            width = ratio ? Math.round(height / ratio) : width;
        }
    }
    if (width > 0) {
        img.setAttribute('width', String(Math.round(width)));
    }
    if (height > 0) {
        img.setAttribute('height', String(Math.round(height)));
    }
    const kept: StyleDeclarations = [];
    const display: string = getDeclaration(declarations, 'display');
    if (policy.display === 'break' || display === 'block' || (img.parentElement && img.parentElement.tagName.toLowerCase() === 'figure')) {
        setDeclaration(kept, 'display', 'block');
    }
    writeStyle(img, kept);
}

/** Blocks removed together with an image they contained only. */
const IMAGE_ONLY_BLOCKS: { [tag: string]: boolean } = {
    p: true, div: true, figure: true, h1: true, h2: true, h3: true, h4: true, h5: true, h6: true
};

/**
 * Removes an image; a paragraph (or figure) that contained only this image is
 * removed too, so no empty line is left behind.
 *
 * @param {Element} img - Image element.
 * @returns {void}
 */
function removeImage(img: Element): void {
    let block: Element | null = img.parentElement;
    while (block && !IMAGE_ONLY_BLOCKS[block.tagName.toLowerCase()] && block.tagName.toLowerCase() !== 'body') {
        block = block.parentElement;
    }
    removeNode(img);
    if (block && IMAGE_ONLY_BLOCKS[block.tagName.toLowerCase()] && isVisuallyEmpty(block) && block.parentNode) {
        removeNode(block);
    }
}

/** Attributes lazy-loading scripts use for the real image source, in order of preference. */
const LAZY_SOURCE_ATTRS: string[] = ['data-src', 'data-original', 'data-lazy-src', 'data-lazy', 'data-url'];

/** Attributes holding a lazy or responsive candidate list (`url 2x, url 800w`). */
const LAZY_SRCSET_ATTRS: string[] = ['data-srcset', 'data-lazy-srcset', 'srcset'];

/** File names lazy-loading libraries use for placeholder images. */
const PLACEHOLDER_NAME: RegExp = /(^|[/_.-])(placeholder|spacer|blank|transparent|lazy|loading|loader|pixel|1x1|grey|gray)[^/]*\.(gif|png|svg|webp|jpe?g)(\?|#|$)/i;

/**
 * Returns true when `src` is missing or a lazy-loading placeholder rather than the real image.
 *
 * @param {string} src - Current `src`.
 * @returns {boolean} True for an empty source, a small inline placeholder or a placeholder file name.
 * @hidden
 */
export function isPlaceholderSource(src: string): boolean {
    const value: string = (src || '').trim();
    if (!value || value === '#' || value === 'about:blank') {
        return true;
    }
    if (getScheme(value) === 'data:') {
        // Real pasted pictures are kilobytes long; lazy placeholders are a few dozen bytes.
        return value.length < 512 || /^data:image\/svg\+xml/i.test(value);
    }
    return PLACEHOLDER_NAME.test(value);
}

/**
 * Picks the best candidate of a `srcset` list: the largest width (`w`) or density (`x`) descriptor.
 *
 * @param {string} srcset - Candidate list.
 * @returns {string} The chosen URL, or an empty string.
 * @hidden
 */
export function pickSrcsetCandidate(srcset: string): string {
    let best: string = '';
    let bestScore: number = -1;
    const parts: string[] = (srcset || '').split(/,\s+/);
    for (let i: number = 0; i < parts.length; i++) {
        const tokens: string[] = parts[i as number].trim().split(/\s+/);
        const url: string = tokens[0] || '';
        if (!url) {
            continue;
        }
        const descriptor: string = (tokens[1] || '1x').toLowerCase();
        const amount: number = parseFloat(descriptor) || 1;
        // Width descriptors (800w) outrank density descriptors (2x) of the same list.
        const score: number = descriptor.charAt(descriptor.length - 1) === 'w' ? amount : amount * 1000;
        if (score > bestScore) {
            best = url;
            bestScore = score;
        }
    }
    return best;
}

/**
 * Replaces a lazy-loading placeholder `src` with the real image source kept in a
 * `data-*` or `srcset` attribute (web pages copy the placeholder, not the image).
 * Only hosted (`http(s)`) candidates are used; relative ones are resolved against
 * the clipboard base URL.
 *
 * @param {HTMLImageElement} img - Image element.
 * @param {string} baseUrl - Source document base URL, if known.
 * @returns {boolean} True when the source was replaced.
 * @hidden
 */
export function resolveLazyImageSource(img: HTMLImageElement, baseUrl: string): boolean {
    if (!isPlaceholderSource(img.getAttribute('src') || '')) {
        return false;
    }
    const candidates: string[] = [];
    for (let i: number = 0; i < LAZY_SOURCE_ATTRS.length; i++) {
        candidates.push(img.getAttribute(LAZY_SOURCE_ATTRS[i as number]) || '');
    }
    for (let i: number = 0; i < LAZY_SRCSET_ATTRS.length; i++) {
        candidates.push(pickSrcsetCandidate(img.getAttribute(LAZY_SRCSET_ATTRS[i as number]) || ''));
    }
    for (let i: number = 0; i < candidates.length; i++) {
        const candidate: string = resolveUrl(candidates[i as number], baseUrl);
        if (candidate && isHostedUrl(candidate) && !isDangerousUrl(candidate) && !isPlaceholderSource(candidate)) {
            img.setAttribute('src', candidate);
            return true;
        }
    }
    return false;
}

/**
 * Runs the image stage on the inert tree.
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteContext} context - Paste context (receives pending images and object URLs).
 * @returns {void}
 * @hidden
 */
export function processImages(root: HTMLElement, context: IPasteContext): void {
    const images: HTMLCollectionOf<HTMLImageElement> = root.getElementsByTagName('img');
    if (images.length === 0) {
        return;
    }
    const list: HTMLImageElement[] = [];
    for (let i: number = 0; i < images.length; i++) {
        list.push(images[i as number]);
    }
    for (let i: number = 0; i < list.length; i++) {
        if (resolveLazyImageSource(list[i as number], context.clipboard.baseUrl)) {
            context.diagnostics.rule('image:lazy-source');
        }
    }
    let rtfPictures: IRtfPicture[] | null = null;
    let fileIndex: number = 0;
    // Word puts local pictures in the RTF flavour as `file:` images; Outlook
    // (Word-based editor) uses `cid:` references with the same RTF pictures.
    let rtfReferences: number = 0;
    let cidReferences: number = 0;
    for (let i: number = 0; i < list.length; i++) {
        const scheme: string = getScheme((list[i as number].getAttribute('src') || '').trim());
        if (scheme === 'file:' || scheme === 'cid:') {
            rtfReferences++;
            if (scheme === 'cid:') {
                cidReferences++;
            }
        }
    }
    // A lone clipboard file can be associated only with a lone unresolved image,
    // and never for sources whose clipboard file is a rendering of the selection.
    let unresolvedCount: number = 0;
    for (let i: number = 0; i < list.length; i++) {
        if (classifyImageSource(list[i as number].getAttribute('src') || '') === 'unresolved') {
            unresolvedCount++;
        }
    }
    const loneFile: File | null = (unresolvedCount === 1 && context.clipboard.files.length === 1 &&
        !SELECTION_RENDERING_SOURCES[context.source as PasteSource]) ? context.clipboard.files[0] : null;
    for (let i: number = 0; i < list.length; i++) {
        const img: HTMLImageElement = list[i as number];
        const src: string = (img.getAttribute('src') || '').trim();
        const kind: ImageSourceKind = classifyImageSource(src);
        if (kind === 'rejected') {
            report(context, { kind: kind, src: src, action: 'removed', reason: 'unsafe-source' });
            removeImage(img);
            continue;
        }
        if (kind === 'hosted') {
            applyImageLayout(img, context);
            report(context, { kind: kind, src: src, action: 'kept' });
            continue;
        }
        let binary: IResolvedBinary | null = null;
        if (isRasterDataUrl(src)) {
            const bytes: Uint8Array | null = dataUrlToBytes(src);
            binary = bytes ? { bytes: bytes, blob: null, mime: dataUrlMime(src), origin: 'dataUrl', dataUrl: src } : null;
        } else if (getScheme(src) === 'blob:' && kind === 'local') {
            // Same-document blob URL (copied inside this page). It is still valid here and is
            // not re-uploaded: its owner already decided how to persist it.
            applyImageLayout(img, context);
            report(context, { kind: 'local', src: src, action: 'kept' });
            continue;
        } else if (getScheme(src) === 'file:' || getScheme(src) === 'cid:') {
            if (rtfPictures === null) {
                rtfPictures = extractRtfPictures(context.clipboard.rtf);
            }
            // Pictures are matched by order. `cid:` images are matched only when every
            // local reference has exactly one picture, so a mismatch never swaps images.
            const matchable: boolean = cidReferences === 0 || rtfPictures.length === rtfReferences;
            const picture: IRtfPicture | undefined = matchable ? rtfPictures[fileIndex as number] : undefined;
            fileIndex++;
            if (picture && picture.type && picture.hex) {
                binary = { bytes: hexToBytes(picture.hex), blob: null, mime: picture.type, origin: 'rtf', dataUrl: '' };
            }
        }
        if (!binary && loneFile) {
            binary = { bytes: null, blob: loneFile, mime: (loneFile.type || '').toLowerCase(), origin: 'clipboardFile', dataUrl: '' };
        }
        if (!binary) {
            report(context, { kind: 'unresolved', src: src, action: 'removed', reason: 'binary-data-unavailable' });
            context.diagnostics.error('Unresolved local image removed: ' + redactSource(src));
            removeImage(img);
            continue;
        }
        if (!isAllowedImageType(binary.mime, context.images.allowedTypes)) {
            report(context, { kind: 'rejected', src: src, action: 'removed', reason: 'type-not-allowed' });
            context.diagnostics.error('Image type not allowed: ' + binary.mime);
            removeImage(img);
            continue;
        }
        const size: number = binary.bytes ? binary.bytes.length : (binary.blob as Blob).size;
        if (context.images.maxFileSize > 0 && size > context.images.maxFileSize) {
            report(context, { kind: 'rejected', src: src, action: 'removed', reason: 'max-file-size' });
            context.diagnostics.error('Image exceeds maxFileSize: ' + size + ' bytes');
            removeImage(img);
            continue;
        }
        const file: File = binary.blob instanceof File ? binary.blob :
            new File([binary.bytes ? binary.bytes : (binary.blob as Blob)], fileName(binary.mime, i), { type: binary.mime });
        let preview: string;
        if (context.images.saveFormat === 'Base64') {
            if (binary.dataUrl) {
                preview = binary.dataUrl;
            } else if (binary.bytes) {
                preview = 'data:' + binary.mime + ';base64,' + bytesToBase64(binary.bytes);
            } else {
                // A clipboard File cannot be read synchronously: preview with an object URL;
                // the upload/finalize step replaces it with the final source.
                preview = URL.createObjectURL(file);
                context.objectUrls.push(preview);
            }
        } else {
            preview = URL.createObjectURL(file);
            context.objectUrls.push(preview);
        }
        img.setAttribute('src', preview);
        if (!img.getAttribute('alt')) {
            img.setAttribute('alt', '');
        }
        applyImageLayout(img, context);
        const queued: boolean = context.images.upload || (context.images.saveFormat === 'Base64' && preview.indexOf('blob:') === 0);
        if (queued) {
            context.pendingImages.push({ previewSrc: preview, file: file, origin: binary.origin });
        }
        report(context, { kind: 'local', src: preview, action: queued ? 'uploadQueued' : 'preview' });
    }
}

/**
 * Records an image report.
 *
 * @param {IPasteContext} context - Paste context.
 * @param {IImageReport} entry - Report entry.
 * @returns {void}
 */
function report(context: IPasteContext, entry: IImageReport): void {
    context.diagnostics.images.push(entry);
}
