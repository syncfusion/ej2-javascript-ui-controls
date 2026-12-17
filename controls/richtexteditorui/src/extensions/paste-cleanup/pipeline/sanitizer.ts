/**
 * Allowlist sanitizer - the final security boundary of the paste pipeline.
 *
 * It runs after every normalization and image stage, so nothing that a later
 * stage produced can reach the editor without passing it. It is independent of
 * the source normalizers: source detection never relaxes it.
 *
 * Policy:
 * - Elements on `DROP_WITH_CONTENT` are removed together with their subtree.
 * - Elements on `ALLOWED_TAGS` are kept; every other element is unwrapped (its text is kept).
 * - Attributes are kept only when listed for the tag (or globally) - every `on*`
 *   handler, `srcdoc`, `formaction`, namespace attribute, etc. is removed.
 * - URLs are validated with `url-policy.ts`; style values that can execute or
 *   fetch (`expression(`, `url(`, `javascript:`, `behavior`, `-moz-binding`) are removed.
 * - Comments and processing instructions are removed.
 * - Structural wrappers (`section`, `article`, ...) are kept for the headless block
 *   container normalization; they carry only `style`, `dir`, `title` and `lang`.
 * - Elements matching a schema-protected selector are not unwrapped, and keep the
 *   classes and attributes those selectors use (never `on*`, `style` or URL attributes).
 */

import { IPasteDiagnostics, IProtectedSelectors } from './types';
import { createProtectedIndex, IProtectedIndex } from './protected-selectors';
import { collectElements, unwrap, removeNode, StyleDeclarations, rewriteStyle, StyleMemo, hasStyleAttr, STYLE_ALIAS } from './dom-utils';
import { sanitizeLinkHref, isDangerousUrl, isHostedUrl, isRasterDataUrl, getScheme } from './url-policy';

/**
 * Tags removed together with their content.
 *
 * `form` and `fieldset` are not listed: whole web pages are often wrapped in a form
 * (for example ASP.NET pages), so they are unwrapped (not on `ALLOWED_TAGS`) and
 * only the form controls below are removed.
 */
const DROP_WITH_CONTENT: { [tag: string]: boolean } = {
    script: true, style: true, iframe: true, frame: true, frameset: true, object: true, embed: true,
    applet: true, noscript: true, noembed: true, noframes: true, template: true, link: true, meta: true,
    base: true, title: true, head: true, svg: true, math: true, canvas: true, video: true, audio: true,
    source: true, track: true, input: true, select: true, textarea: true, button: true,
    xml: true, param: true, dialog: true, portal: true, marquee: true, colgroup: true, col: true
};

/** Tags kept by the sanitizer (the structures the editor schema can model, plus neutral wrappers). */
const ALLOWED_TAGS: { [tag: string]: boolean } = {
    p: true, br: true, h1: true, h2: true, h3: true, h4: true, h5: true, h6: true, ul: true, ol: true,
    li: true, table: true, thead: true, tbody: true, tfoot: true, tr: true, td: true, th: true,
    caption: true, blockquote: true, pre: true, code: true, hr: true, a: true, img: true, figure: true,
    figcaption: true, b: true, strong: true, i: true, em: true, u: true, s: true, del: true, sub: true,
    sup: true, span: true, div: true, section: true, article: true, aside: true, header: true, footer: true,
    main: true, nav: true
};

/** Structural wrappers: kept, with the global attributes only. */
const STRUCTURAL_TAGS: { [tag: string]: boolean } = {
    section: true, article: true, aside: true, header: true, footer: true, main: true, nav: true
};

/** Attributes allowed on every kept element. */
const GLOBAL_ATTRS: { [attr: string]: boolean } = { style: true, dir: true, title: true, lang: true };

/** Attributes allowed per tag. */
const TAG_ATTRS: { [tag: string]: { [attr: string]: boolean } } = {
    a: { href: true, target: true, rel: true },
    img: { src: true, alt: true, width: true, height: true },
    video: { class: true, controls: true, autoplay: true, loop: true, muted: true, width: true, height: true, preload: true,
        'data-source-type': true },
    source: { src: true, type: true },
    figure: { class: true },
    figcaption: { class: true },
    td: { colspan: true, rowspan: true },
    th: { colspan: true, rowspan: true, scope: true },
    ol: { start: true, type: true },
    ul: { type: true },
    li: { value: true },
    code: { class: true },
    pre: { class: true }
};

/** Class prefix of the editor's own video markup. Only classes with this prefix survive on video elements. */
const VIDEO_CLASS_PREFIX: string = 'e-video-';

/**
 * Whether a `<video>` is one the editor itself produced (so a copied editor video is kept
 * while a video from another page is still dropped).
 *
 * @param {Element} element - Element to test.
 * @returns {boolean} True for an editor video element.
 */
function isEditorVideo(element: Element): boolean {
    return element.tagName.toLowerCase() === 'video' && element.classList.contains('e-video-core-element');
}

/**
 * Keeps only the editor's `e-video-*` classes on an element.
 *
 * @param {Element} element - Element.
 * @returns {void}
 */
function keepVideoClasses(element: Element): void {
    const kept: string[] = (element.getAttribute('class') || '').split(/\s+/).filter((name: string): boolean => {
        return name.indexOf(VIDEO_CLASS_PREFIX) === 0;
    });
    if (kept.length) {
        element.setAttribute('class', kept.join(' '));
    } else {
        element.removeAttribute('class');
    }
}

/** Data attributes the editor schema reads (callouts, collapsibles, task lists, code blocks). */
const DATA_ATTR_PATTERN: RegExp = /^data-(type|checked|variant|collapsed|role|item-type|language)$/;

/** Style values that can execute script or fetch resources. */
const UNSAFE_STYLE_VALUE: RegExp = /(expression\s*\(|url\s*\(|image-set\s*\(|javascript:|vbscript:|-moz-binding|behavior\s*:|@import|\\)/i;

/** Style properties that are never kept, regardless of configuration. */
const UNSAFE_STYLE_PROPS: { [prop: string]: boolean } = {
    behavior: true, '-moz-binding': true, content: true, 'mask-image': true, 'border-image': true, cursor: true
};

/** Style properties the editor structure depends on, kept per tag even when not in `allowedCssProperties`. */
const STRUCTURAL_TAG_STYLES: { [tag: string]: { [prop: string]: boolean } } = {
    img: { display: true },
    ul: { 'list-style-type': true },
    ol: { 'list-style-type': true }
};

/**
 * Options of a sanitizer run.
 * @hidden
 */
export interface ISanitizeOptions {
    /** Lower-cased style properties allowed to survive. */
    readonly allowedCssProperties: ReadonlyArray<string>;
    /** Base URL used to resolve relative links. */
    readonly baseUrl: string;
    readonly diagnostics: IPasteDiagnostics;
    /** Schema-protected selectors (`editor.getSchemaProtectedSelectors()`). */
    readonly protectedSelectors?: IProtectedSelectors | null;
}

/**
 * Validates an image `src`. Allowed: hosted `http(s)` URLs, raster `data:` URLs and
 * same-document `blob:` URLs created by the pipeline.
 *
 * @param {string} src - Image source.
 * @returns {boolean} True when the source is allowed.
 * @hidden
 */
export function isAllowedImageSrc(src: string): boolean {
    if (!src || isDangerousUrl(src)) {
        return false;
    }
    if (isHostedUrl(src) || isRasterDataUrl(src)) {
        return true;
    }
    if (getScheme(src) === 'blob:' && typeof location !== 'undefined') {
        return src.indexOf('blob:' + location.origin + '/') === 0;
    }
    return false;
}

/**
 * Filters a style attribute by the allowlist and the unsafe-value rules.
 *
 * @param {Element} element - Element.
 * @param {Object} allowed - Allowed property map.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @param {StyleMemo} memo - Per-run rewrite cache.
 * @returns {void}
 */
function sanitizeStyle(element: Element, allowed: { [prop: string]: boolean }, diagnostics: IPasteDiagnostics, memo: StyleMemo): void {
    rewriteStyle(element, memo, (declarations: StyleDeclarations, tag: string): StyleDeclarations =>
        filterStyle(declarations, STRUCTURAL_TAG_STYLES[tag as string] || {}, allowed, diagnostics));
}

/**
 * Keeps only allowed, safe declarations.
 *
 * @param {StyleDeclarations} declarations - Parsed declarations.
 * @param {Object} structural - Properties always kept for this tag.
 * @param {Object} allowed - Allowed property map.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @returns {StyleDeclarations} Kept declarations.
 */
function filterStyle(declarations: StyleDeclarations, structural: { [prop: string]: boolean },
                     allowed: { [prop: string]: boolean }, diagnostics: IPasteDiagnostics): StyleDeclarations {
    const kept: StyleDeclarations = [];
    for (let i: number = 0; i < declarations.length; i++) {
        const prop: string = declarations[i as number][0];
        const value: string = declarations[i as number][1];
        if (UNSAFE_STYLE_PROPS[prop as string] || UNSAFE_STYLE_VALUE.test(value)) {
            diagnostics.sanitize('unsafe-style:' + prop);
            continue;
        }
        if (!allowed[prop as string] && !structural[prop as string]) {
            continue;
        }
        kept.push([prop, value.replace(/\s*!important\s*$/i, '')]);
    }
    return kept;
}

/**
 * Sanitizes the subtree of `root` in place.
 *
 * @param {HTMLElement} root - Root of an inert document fragment.
 * @param {ISanitizeOptions} options - Sanitizer options.
 * @returns {void}
 * @hidden
 */
export function sanitizeTree(root: HTMLElement, options: ISanitizeOptions): void {
    const diagnostics: IPasteDiagnostics = options.diagnostics;
    const allowedStyles: { [prop: string]: boolean } = {};
    for (let i: number = 0; i < options.allowedCssProperties.length; i++) {
        allowedStyles[options.allowedCssProperties[i as number]] = true;
    }
    removeComments(root);
    const styleMemo: StyleMemo = {};
    const guard: IProtectedIndex | null = createProtectedIndex(options.protectedSelectors);
    const elements: Element[] = collectElements(root);
    for (let i: number = 0; i < elements.length; i++) {
        const element: Element = elements[i as number];
        if (!element.parentNode) {
            continue;
        }
        const tag: string = element.tagName.toLowerCase();
        const keepVideo: boolean = isEditorVideo(element);
        const keepSource: boolean = tag === 'source' && !!element.parentElement && isEditorVideo(element.parentElement);
        if (!keepVideo && !keepSource &&
            (DROP_WITH_CONTENT[tag as string] || tag.indexOf('v:') === 0 || (tag.indexOf('o:') === 0 && tag !== 'o:p'))) {
            removeNode(element);
            diagnostics.sanitize('drop:' + tag);
            continue;
        }
        const isProtected: boolean = !!guard && element.hasAttributes() && guard.matches(element);
        // Attributes first, so unwrapped children never inherit anything.
        const tagAttrs: { [attr: string]: boolean } = TAG_ATTRS[tag as string] || {};
        const structural: boolean = !!STRUCTURAL_TAGS[tag as string];
        const attrNames: string[] = element.hasAttributes() ? element.getAttributeNames() : [];
        for (let a: number = attrNames.length - 1; a >= 0; a--) {
            const rawName: string = attrNames[a as number].toLowerCase();
            const name: string = rawName === STYLE_ALIAS ? 'style' : rawName;
            if (GLOBAL_ATTRS[name as string] || tagAttrs[name as string] || (!structural && DATA_ATTR_PATTERN.test(name))) {
                continue;
            }
            if (isProtected && (guard as IProtectedIndex).keepsAttribute(element, name)) {
                if (name === 'class') {
                    const value: string = (guard as IProtectedIndex).filterClass(element, element.getAttribute('class') || '');
                    if (value) {
                        element.setAttribute('class', value);
                        continue;
                    }
                } else {
                    continue;
                }
            }
            element.removeAttribute(attrNames[a as number]);
            if (name.indexOf('on') === 0) {
                diagnostics.sanitize('event-handler');
            }
        }
        if (!ALLOWED_TAGS[tag as string] && !isProtected && !keepVideo && !keepSource) {
            unwrap(element);
            continue;
        }
        if (hasStyleAttr(element)) {
            sanitizeStyle(element, allowedStyles, diagnostics, styleMemo);
        }
        if (tag === 'a') {
            const href: string = element.getAttribute('href') || '';
            const safe: string = href ? sanitizeLinkHref(href, options.baseUrl) : '';
            if (!safe) {
                if (href) {
                    diagnostics.sanitize('unsafe-href');
                }
                unwrap(element);
                continue;
            }
            element.setAttribute('href', safe);
            const target: string = (element.getAttribute('target') || '').toLowerCase();
            if (target && target !== '_blank' && target !== '_self') {
                element.removeAttribute('target');
            }
            if (element.getAttribute('target') === '_blank') {
                element.setAttribute('rel', 'noopener noreferrer');
            }
        } else if (tag === 'img') {
            const src: string = element.getAttribute('src') || '';
            if (!isAllowedImageSrc(src)) {
                removeNode(element);
                diagnostics.sanitize('unsafe-img-src');
                continue;
            }
            sanitizeDimension(element, 'width');
            sanitizeDimension(element, 'height');
        } else if (tag === 'source') {
            if (!isAllowedImageSrc(element.getAttribute('src') || '')) {
                removeNode(element);
                diagnostics.sanitize('unsafe-video-src');
            }
        } else if (keepVideo || tag === 'figure' || tag === 'figcaption') {
            keepVideoClasses(element);
            if (keepVideo) {
                sanitizeDimension(element, 'width');
                sanitizeDimension(element, 'height');
            }
        } else if (tag === 'code' || tag === 'pre') {
            const cls: string = element.getAttribute('class') || '';
            const language: RegExpMatchArray | null = /(?:^|\s)(language-[a-z0-9+#_-]{1,32})(?:\s|$)/i.exec(cls);
            if (language) {
                element.setAttribute('class', language[1].toLowerCase());
            } else {
                element.removeAttribute('class');
            }
        } else if (tag === 'td' || tag === 'th') {
            clampSpan(element, 'colspan');
            clampSpan(element, 'rowspan');
        }
    }
}

/**
 * Keeps a numeric width/height attribute only when it is a positive integer.
 *
 * @param {Element} element - Image element.
 * @param {string} attr - `width` or `height`.
 * @returns {void}
 */
function sanitizeDimension(element: Element, attr: string): void {
    const value: string | null = element.getAttribute(attr);
    if (value === null) {
        return;
    }
    const parsed: number = parseInt(value, 10);
    if (!/^\s*[0-9]+\.?[0-9]*(px)?\s*$/i.test(value) || !(parsed > 0) || parsed > 20000) {
        element.removeAttribute(attr);
    } else {
        element.setAttribute(attr, String(parsed));
    }
}

/**
 * Clamps `colspan` / `rowspan` to a sane integer range.
 *
 * @param {Element} element - Cell element.
 * @param {string} attr - Attribute name.
 * @returns {void}
 */
function clampSpan(element: Element, attr: string): void {
    const value: string | null = element.getAttribute(attr);
    if (value === null) {
        return;
    }
    const parsed: number = parseInt(value, 10);
    if (!(parsed > 1)) {
        element.removeAttribute(attr);
    } else {
        element.setAttribute(attr, String(Math.min(parsed, 1000)));
    }
}

/**
 * Removes comment and processing-instruction nodes below `root`.
 *
 * @param {Node} root - Root node.
 * @returns {void}
 * @hidden
 */
export function removeComments(root: Node): void {
    const doc: Document = (root.ownerDocument || root) as Document;
    // 128 = NodeFilter.SHOW_COMMENT, 64 = SHOW_PROCESSING_INSTRUCTION
    const walker: TreeWalker = doc.createTreeWalker(root, 128 | 64);
    const nodes: Node[] = [];
    while (walker.nextNode()) {
        nodes.push(walker.currentNode);
    }
    for (let i: number = 0; i < nodes.length; i++) {
        removeNode(nodes[i as number]);
    }
}
