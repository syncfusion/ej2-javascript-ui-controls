/**
 * Paste cleanup pipeline orchestrator.
 *
 * Clipboard read -> Source detection -> Bounded pre-processing -> Inert parsing ->
 * Class-style resolution -> Source normalization -> Common cleanup -> Paste settings ->
 * Image processing -> Sanitization (final allowlist) -> serialized HTML.
 *
 * The orchestrator is synchronous and UI-free: it is called from the headless
 * `EditorConfig.clipboard.transformHTML` hook, which ProseMirror invokes
 * synchronously during the paste event. The input HTML has already passed the
 * headless security sanitizer, which removes only XSS vectors (script, event
 * handlers, unsafe URLs and CSS) and keeps `class` / `data-*`. The raw clipboard
 * HTML is parsed inertly for source metadata and normalization, and everything it
 * produces passes the final allowlist sanitizer.
 *
 * Internal copy: content copied from an editor with the same schema carries
 * `data-sf-schema="<hash>"`. It skips source normalization, common cleanup, class
 * styles and the default Clean Format pass, but always runs the final sanitizer:
 * the marker is never trusted for security.
 */

import {
    IPasteInput, IPasteResult, IPasteContext, IPasteDiagnostics, ISourceNormalizer, PasteSource, IStyleSheet
} from './types';
import { NormalizerRegistry, IDetection } from './source-detector';
import { createDiagnostics, now } from './diagnostics';
import { parseInert, stripComments, extractStyleText } from './parser';
import { parseStyleSheet, applyClassStyles, EMPTY_STYLE_SHEET } from './style-sheet';
import { runCommonCleanup } from './common-cleanup';
import { applyCleanFormat, applyDeniedTags, applyDeniedAttributes, parseDeniedTags } from './paste-settings';
import { resolveInlineStyleProperties } from '../../../common/inline-style-properties';
import { processImages } from './image-pipeline';
import { sanitizeTree } from './sanitizer';
import { plainTextToHtml, htmlToText } from './plain-text';
import { collectElements, detachStyles, serializeDetached } from './dom-utils';

/**
 * Runs a stage and records its duration when diagnostics are enabled.
 *
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @param {string} name - Stage name.
 * @param {Function} stage - Stage body.
 * @returns {void}
 */
function timed(diagnostics: IPasteDiagnostics, name: string, stage: () => void): void {
    if (!diagnostics.enabled) {
        stage();
        return;
    }
    const start: number = now();
    stage();
    diagnostics.timings[name as string] = Math.round((now() - start) * 100) / 100;
}

/** Upper bound of the clipboard prefix searched for the copy marker. */
const MARKER_SCAN_LIMIT: number = 4096;

/**
 * True when the raw clipboard HTML was copied from an editor with the same schema:
 * the first element carries `data-sf-schema` equal to the editor's schema hash. Only
 * a bounded prefix is inspected. Generated or forced-source pastes never qualify.
 *
 * @param {IPasteInput} input - Pipeline input.
 * @returns {boolean} True for an internal copy.
 * @hidden
 */
export function isInternalCopy(input: IPasteInput): boolean {
    const hash: string = input.schemaHash || '';
    const html: string = input.clipboard.html;
    if (!hash || !html || input.clipboard.generated || input.forcedSource || !/^[\w-]+$/.test(hash)) {
        return false;
    }
    const head: string = html.length > MARKER_SCAN_LIMIT ? html.slice(0, MARKER_SCAN_LIMIT) : html;
    const match: RegExpExecArray | null = /data-sf-schema\s*=\s*["']?([\w-]+)/i.exec(head);
    return !!match && match[1] === hash;
}

/**
 * Runs the pipeline for one paste.
 *
 * @param {IPasteInput} input - Pipeline input.
 * @param {NormalizerRegistry} registry - Source normalizer registry.
 * @returns {IPasteResult} Result.
 * @hidden
 */
export function runPastePipeline(input: IPasteInput, registry: NormalizerRegistry): IPasteResult {
    const diagnostics: IPasteDiagnostics = createDiagnostics(!!input.debug);
    const total: number = now();
    diagnostics.mode = input.mode;
    const context: IPasteContext = {
        clipboard: input.clipboard,
        settings: input.settings,
        images: input.images,
        mode: input.mode,
        source: 'generic',
        styleSheet: EMPTY_STYLE_SHEET,
        diagnostics: diagnostics,
        pendingImages: [],
        objectUrls: [],
        protectedSelectors: input.protectedSelectors || null
    };
    const allowedStyles: string[] = resolveInlineStyleProperties(input.allowedCssProperties as string[] | null | undefined);
    let root: HTMLElement;
    let source: PasteSource = 'plainText';
    let confidence: number = 1;
    if (input.mode === 'plainText') {
        // Plain-text mode: text only, images dropped, HTML parsed only when no text flavour exists.
        timed(diagnostics, 'plainText', (): void => {
            let text: string = input.clipboard.text;
            if (!text && input.sanitizedHtml) {
                text = htmlToText(parseInert(input.sanitizedHtml));
            }
            root = parseInert(plainTextToHtml(text));
        });
        diagnostics.rule('mode:plainText');
    } else if (isInternalCopy(input)) {
        source = 'internal';
        (context as { source: PasteSource }).source = source;
        diagnostics.rule('internal-copy');
        timed(diagnostics, 'parse', (): void => {
            root = parseInert(stripComments(input.clipboard.html));
            detachStyles(root);
        });
        timed(diagnostics, 'settings', (): void => {
            if (input.mode === 'cleanFormat' && input.explicitMode) {
                applyCleanFormat(root, diagnostics);
            }
            const denied: ReturnType<typeof parseDeniedTags> = parseDeniedTags(input.settings.deniedTags);
            if (denied.length) {
                applyDeniedTags(root, denied, diagnostics);
            }
            applyDeniedAttributes(root, input.settings.deniedAttrs, diagnostics);
        });
        timed(diagnostics, 'images', (): void => {
            processImages(root, context);
        });
    } else {
        let normalizer: ISourceNormalizer;
        timed(diagnostics, 'detect', (): void => {
            const forced: ISourceNormalizer | null = input.forcedSource ? registry.get(input.forcedSource) : null;
            if (forced) {
                normalizer = forced;
                confidence = 1;
            } else {
                const detection: IDetection = registry.detect(input.clipboard);
                normalizer = detection.normalizer;
                confidence = detection.confidence;
            }
            source = normalizer.name;
        });
        (context as { source: PasteSource }).source = source;
        // Prefer the raw clipboard HTML. The headless security sanitizer strips
        // every attribute (including role, class and data-*), which is exactly
        // what source detection and the Word/Google normalizers read. The output
        // is still parsed inertly and passed through the final allowlist sanitizer.
        let html: string = input.clipboard.html && !input.clipboard.generated ? input.clipboard.html : input.sanitizedHtml;
        if (!input.clipboard.generated && !html && normalizer.fromText && input.clipboard.text) {
            html = normalizer.fromText(input.clipboard.text, input.clipboard);
        }
        timed(diagnostics, 'preprocess', (): void => {
            html = stripComments(html);
            if (normalizer.preStrip) {
                html = normalizer.preStrip(html);
            }
        });
        timed(diagnostics, 'parse', (): void => {
            root = parseInert(html);
            // Styles live in a plain attribute while the stages rewrite them (see STYLE_ALIAS).
            detachStyles(root);
        });
        if (normalizer.usesClassStyles && input.clipboard.html) {
            timed(diagnostics, 'classStyles', (): void => {
                const sheet: IStyleSheet = parseStyleSheet(extractStyleText(input.clipboard.html));
                (context as { styleSheet: IStyleSheet }).styleSheet = sheet;
                if (!sheet.isEmpty) {
                    applyClassStyles(collectElements(root), sheet, normalizer.tagStyleRules || false);
                    diagnostics.rule('class-styles');
                    if (normalizer.tagStyleRules) {
                        diagnostics.rule('class-styles:tag-rules:' + normalizer.tagStyleRules.tags.join(','));
                    }
                }
            });
        }
        const deniedTagRules: ReturnType<typeof parseDeniedTags> = parseDeniedTags(input.settings.deniedTags);
        if (deniedTagRules.length) {
            applyDeniedTags(root, deniedTagRules, diagnostics);
        }
        timed(diagnostics, 'normalize:' + source, (): void => {
            try {
                normalizer.normalize(root, context);
            } catch (error) {
                // A failing normalizer must not break paste: continue with the generic stages.
                diagnostics.error('Normalizer "' + source + '" failed: ' + (error && (error as Error).message));
            }
        });
        timed(diagnostics, 'commonCleanup', (): void => {
            runCommonCleanup(root, context, normalizer.removeEmptyParagraphs);
        });
        timed(diagnostics, 'settings', (): void => {
            if (input.mode === 'cleanFormat') {
                applyCleanFormat(root, diagnostics);
            }
            if (deniedTagRules.length) {
                applyDeniedTags(root, deniedTagRules, diagnostics);
            }
            applyDeniedAttributes(root, input.settings.deniedAttrs, diagnostics);
        });
        timed(diagnostics, 'images', (): void => {
            processImages(root, context);
        });
    }
    timed(diagnostics, 'sanitize', (): void => {
        sanitizeTree(root, {
            allowedCssProperties: allowedStyles, baseUrl: input.clipboard.baseUrl, diagnostics: diagnostics,
            protectedSelectors: input.protectedSelectors || null
        });
    });
    const output: string = serializeDetached(root);
    diagnostics.source = source;
    diagnostics.confidence = confidence;
    if (diagnostics.enabled) {
        diagnostics.timings['total'] = Math.round((now() - total) * 100) / 100;
    }
    return {
        html: output,
        source: source,
        confidence: confidence,
        mode: input.mode,
        pendingImages: context.pendingImages,
        objectUrls: context.objectUrls,
        diagnostics: diagnostics
    };
}
