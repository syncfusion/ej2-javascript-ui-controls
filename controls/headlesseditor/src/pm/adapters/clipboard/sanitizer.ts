/**
 * SanitizeHtmlHelper for sanitize the value.
 *
 * Extracted from ej2-base/src/sanitize-helper.ts
 */

interface BeforeSanitizeHtml {
    /** Illustrates whether the current action needs to be prevented or not. */
    cancel?: boolean;
    /** It is a callback function and executed it before our inbuilt action. It should return HTML as a string.
     *
     * @function
     * @param {string} value - Returns the value.
     * @returns {string}
     */
    /** Returns the selectors object which carrying both tags and attributes selectors to block list of cross-site scripting attack.
     *  Also possible to modify the block list in this event.
     */
    selectors?: SanitizeSelectors;
}

interface SanitizeSelectors {
    /** Returns the tags. */
    tags?: string[];
    /** Returns the attributes. */
    attributes?: SanitizeRemoveAttrs[];
}

interface SanitizeRemoveAttrs {
    /** Defines the attribute name to sanitize */
    attribute?: string;
    /** Defines the selector that sanitize the specified attributes within the selector */
    selector?: string;
}

const removeTags: string[] = [
    'script',
    'style',
    'iframe[src]',
    'iframe[srcdoc]',
    'link[href*="javascript:"]',
    'object[type="text/x-scriptlet"]',
    'object[data^="data:text/html;base64"]',
    'img[src^="data:text/html;base64"]',
    'img[src^="data:image/svg+xml"]',
    '[src^="javascript:"]',
    '[dynsrc^="javascript:"]',
    '[lowsrc^="javascript:"]',
    '[type^="application/x-shockwave-flash"]'
];

const removeAttrs: SanitizeRemoveAttrs[] = [
    { attribute: 'href', selector: '[href*="javascript:"]' },
    { attribute: 'href', selector: 'a[href]' },
    { attribute: 'background', selector: '[background^="javascript:"]' },
    { attribute: 'style', selector: '[style*="javascript:"]' },
    { attribute: 'style', selector: '[style*="expression("]' },
    { attribute: 'href', selector: 'a[href^="data:text/html;base64"]' },
    { attribute: 'src', selector: 'img[src^="data:image/svg+xml"]' }];

const jsEvents: string[] = ['onchange',
    'onclick',
    'onmouseover',
    'onmouseout',
    'onkeydown',
    'onload',
    'onerror',
    'onblur',
    'onfocus',
    'onbeforeload',
    'onbeforeunload',
    'onkeyup',
    'onsubmit',
    'onafterprint',
    'onbeforeonload',
    'onbeforeprint',
    'oncanplay',
    'oncanplaythrough',
    'oncontentvisibilityautostatechange',
    'oncontextmenu',
    'ondblclick',
    'ondrag',
    'ondragend',
    'ondragenter',
    'ondragleave',
    'ondragover',
    'ondragstart',
    'ondrop',
    'ondurationchange',
    'onemptied',
    'onended',
    'onformchange',
    'onforminput',
    'onhaschange',
    'oninput',
    'oninvalid',
    'onkeypress',
    'onloadeddata',
    'onloadedmetadata',
    'onloadstart',
    'onmessage',
    'onmousedown',
    'onmousemove',
    'onmouseup',
    'onmousewheel',
    'onoffline',
    'onoine',
    'ononline',
    'onpagehide',
    'onpageshow',
    'onpause',
    'onplay',
    'onplaying',
    'onpopstate',
    'onprogress',
    'onratechange',
    'onreadystatechange',
    'onredo',
    'onresize',
    'onscroll',
    'onseeked',
    'onseeking',
    'onselect',
    'onstalled',
    'onstorage',
    'onsuspend',
    'ontimeupdate',
    'onundo',
    'onunload',
    'onvolumechange',
    'onwaiting',
    'onmouseenter',
    'onmouseleave',
    'onstart',
    'onpropertychange',
    'oncopy',
    'ontoggle',
    'onpointerout',
    'onpointermove',
    'onpointerleave',
    'onpointerenter',
    'onpointerrawupdate',
    'onpointerover',
    'onbeforecopy',
    'onbeforecut',
    'onbeforeinput'
];
/** Attributes that carry URLs. */
const URL_ATTRIBUTE_MAP: { [attr: string]: boolean } = {
    href: true, src: true, action: true, formaction: true, 'xlink:href': true, background: true, dynsrc: true,
    lowsrc: true, poster: true, data: true, srcset: true
};

/** Attributes whose URL is fetched/rendered as a resource: the element is removed when unsafe. */
const RESOURCE_ATTRIBUTES: { [attr: string]: boolean } = { src: true, dynsrc: true, lowsrc: true, data: true, srcset: true, poster: true };

/**
 * Creates a container element owned by an inert document.
 *
 * @returns {HTMLElement} Container element.
 * @hidden
 */
function createInertContainer(): HTMLElement {
    const inertDocument: Document = document.implementation.createHTMLDocument('');
    return inertDocument.createElement('div');
}

/**
 * Returns `true` when a URL attribute value uses a scheme that can run script
 * or render an active document.
 *
 * @param {string} value - Attribute value.
 * @param {string} attr - Attribute name.
 * @returns {boolean} True when unsafe.
 * @hidden
 */
function isUnsafeUrl(value: string, attr: string): boolean {
    // eslint-disable-next-line no-control-regex
    const canonical: string = value.replace(/[\u0000-\u0020\u007f-\u009f\u00ad\u200b-\u200f\u2028\u2029\ufeff]+/g, '').toLowerCase();
    if (/(^|,)(javascript|vbscript|livescript|mocha):/.test(canonical)) {
        return true;
    }
    if (canonical.indexOf('data:') === 0 || canonical.indexOf(',data:') !== -1) {
        if (attr === 'href' || attr === 'action' || attr === 'formaction' || attr === 'xlink:href' || attr === 'data') {
            return true;
        }
        return /data:(text\/html|image\/svg|application\/(xhtml|xml|javascript)|text\/(javascript|xml))/.test(canonical);
    }
    return false;
}

export class SanitizeHtmlHelper {
    public static removeAttrs: SanitizeRemoveAttrs[];
    public static removeTags: string[];
    public static wrapElement: HTMLElement;
    public static beforeSanitize(): BeforeSanitizeHtml {
        return {
            selectors: {
                tags: removeTags,
                attributes: removeAttrs
            }
        };
    }
    public static sanitize(value: string, preserveEntities: boolean = false): string {
        if (!(value)) { return value; }
        const item: BeforeSanitizeHtml = this.beforeSanitize();
        const output: string = this.serializeValue(item, value, preserveEntities);
        return output;
    }

    public static serializeValue(item: BeforeSanitizeHtml, value: string, preserveEntities: boolean = false): string {
        this.removeAttrs = item.selectors.attributes;
        this.removeTags = item.selectors.tags;
        // Parse inside an inert document (no browsing context): images, media and
        // style sheets are never fetched and event handlers can never fire while
        // the untrusted markup is being cleaned. A `div` of the live document
        // would start network requests for every `<img>` immediately.
        this.wrapElement = createInertContainer();
        this.wrapElement.innerHTML = value;
        this.removeXssTags();
        // One pass over the elements removes event handlers and unsafe URLs.
        this.removeJsEventsAndUnsafeUrls();
        this.removeXssAttrs();
        const tempEleValue: string = this.wrapElement.innerHTML;
        this.removeElement();
        this.wrapElement = null;
        return preserveEntities ? tempEleValue : tempEleValue.replace(/&amp;/g, '&');
    }

    private static removeElement(): void {
        // Removes an element's attibute to avoid html tag validation
        const nodes: HTMLCollection = this.wrapElement.children;
        for (let j: number = 0; j < nodes.length; j++) {
            const attribute: NamedNodeMap = nodes[parseInt(j.toString(), 10)].attributes;
            for (let i: number = 0; i < attribute.length; i++) {
                this.wrapElement.children[parseInt(j.toString(), 10)].removeAttribute(attribute[parseInt(i.toString(), 10)].localName);
            }
        }
    }

    private static removeXssTags(): void {
        const elements: NodeListOf<HTMLElement> = this.wrapElement.querySelectorAll(this.removeTags.join(','));
        if (elements.length > 0) {
            elements.forEach((element: Element) => {
                element.parentElement.removeChild(element);
            });
        } else {
            return;
        }
    }

    /**
     * Removes every `on*` event-handler attribute and every URL-bearing attribute
     * whose scheme can execute script, in a single pass. Matching handlers by
     * prefix (instead of only the documented list) also covers handlers added to
     * the platform later (`onpointerdown`, `onanimationstart`, `onbeforematch`, ...).
     * Browsers ignore case, ASCII whitespace and control characters inside a
     * scheme (`JaVa\tScRiPt:` executes), so URL checks run on a canonical form.
     * Elements whose resource URL is unsafe are removed entirely.
     *
     * @returns {void}
     * @hidden
     */
    private static removeJsEventsAndUnsafeUrls(): void {
        const elements: NodeListOf<Element> = this.wrapElement.querySelectorAll('*');
        for (let i: number = elements.length - 1; i >= 0; i--) {
            const element: Element = elements[i as number];
            let removeElement: boolean = false;
            for (let a: number = element.attributes.length - 1; a >= 0; a--) {
                const attribute: Attr = element.attributes[a as number];
                const lower: string = attribute.name.toLowerCase();
                if ((lower.length > 2 && lower.charCodeAt(0) === 111 && lower.charCodeAt(1) === 110) || jsEvents.indexOf(lower) !== -1) {
                    element.removeAttribute(attribute.name);
                    continue;
                }
                if (URL_ATTRIBUTE_MAP[lower as string] && isUnsafeUrl(attribute.value, lower)) {
                    if (RESOURCE_ATTRIBUTES[lower as string]) {
                        removeElement = true;
                    }
                    element.removeAttribute(attribute.name);
                }
            }
            if (removeElement && element.parentNode) {
                element.parentNode.removeChild(element);
            }
        }
    }

    private static removeXssAttrs(): void {
        this.removeAttrs.forEach((item: { [key: string]: string }) => {
            const elements: NodeListOf<HTMLElement> = this.wrapElement.querySelectorAll(item.selector);
            if (elements.length > 0) {
                if (item.selector === 'a[href]') {
                    elements.forEach((element: Element) => {
                        if ((element.getAttribute(item.attribute)).replace(/\t|\s|&/, '').indexOf('javascript:alert') !== -1) {
                            element.removeAttribute(item.attribute);
                        }
                    });
                } else {
                    elements.forEach((element: Element) => {
                        element.removeAttribute(item.attribute);
                    });
                }
            }
        });
    }
}

/**
 * Sanitizes clipboard HTML before it is parsed by ProseMirror.
 *
 * This is the Headless security boundary — non-overridable, always-on.
 * It runs as the first stage of the composed `transformPastedHTML` hook,
 * ahead of any product-supplied `transformHTML`, so products cannot
 * bypass it. It strips XSS vectors (script tags, event-handler
 * attributes, `javascript:`/`vbscript:` URLs, `data:text/html`, and
 * `data:image/svg+xml` which can execute script) while preserving
 * semantic content and raster `data:image/*` URLs that image paste
 * relies on.
 *
 * By default the output has `&amp;` collapsed back to `&`, which is what the
 * clipboard path has always produced. That step also turns escaped text such
 * as `&amp;lt;` into `&lt;`, which the next parse reads as a real `<`. Callers
 * that must keep escaped text intact (Markdown HTML import) pass
 * `preserveEntities: true` to skip it.
 *
 * @param {string} html - Raw clipboard HTML.
 * @param {boolean} [preserveEntities] - Skip the final `&amp;` to `&` step.
 * @returns {string} Sanitized HTML safe to feed into ProseMirror's parser.
 * @hidden
 */
export function sanitizeClipboardHTML(html: string, preserveEntities: boolean = false): string {
    if (!html) {
        return html;
    }
    return SanitizeHtmlHelper.sanitize(html, preserveEntities);
}
