/**
 * URL safety for links rendered by the primitives.
 */

const SAFE_SCHEMES: string[] = ['http:', 'https:', 'mailto:'];

/**
 * Normalises a URL the way the safety checks read it: ASCII control characters, spaces and DEL are removed
 * (browsers ignore them inside a scheme, e.g. "java\tscript:") and backslashes become slashes (browsers read
 * `\\host` as `//host`).
 *
 * @param {string} url - The URL.
 * @returns {string} The normalised URL; empty for a non-string value.
 */
export function normalizeUrl(url: string): string {
    if (typeof url !== 'string') {
        return '';
    }
    // eslint-disable-next-line no-control-regex
    return url.replace(/[\u0000- \u007f]/g, '').replace(/\\/g, '/');
}

/**
 * Tells whether a URL may be rendered as a link: `http:`, `https:` and `mailto:` URLs and relative URLs are safe;
 * every other scheme (`javascript:`, `data:`, `vbscript:`, …) is not.
 *
 * @param {string} url - The URL to check.
 * @returns {boolean} `true` when the URL is safe.
 */
export function isSafeUrl(url: string): boolean {
    const normalized: string = normalizeUrl(url);
    if (!normalized) {
        return false;
    }
    const scheme: RegExpMatchArray = /^([a-z][a-z0-9+.-]*):/i.exec(normalized);
    if (!scheme) {
        return true;
    }
    return SAFE_SCHEMES.indexOf(scheme[1].toLowerCase() + ':') !== -1;
}

/**
 * Tells whether a URL is absolute: after normalisation (see `normalizeUrl`) it has a scheme or starts with `//`.
 *
 * @param {string} url - The URL.
 * @returns {boolean} `true` for an absolute URL.
 */
export function isAbsoluteUrl(url: string): boolean {
    return /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(normalizeUrl(url));
}

/**
 * Creates a link for a safe URL, or a plain text span when the URL is not safe. The normalised URL is written to
 * `href`. Absolute links open in a new tab with `rel="noopener noreferrer"`. The text is written with `textContent`.
 *
 * @param {string} url - The link target.
 * @param {string} text - The link text; the URL is used when empty.
 * @returns {HTMLElement} An `a` element for a safe URL, otherwise a `span`.
 */
export function createSafeLink(url: string, text?: string): HTMLElement {
    const label: string = text ? text : String(url == null ? '' : url);
    if (!isSafeUrl(url)) {
        const span: HTMLElement = document.createElement('span');
        span.textContent = label;
        return span;
    }
    const anchor: HTMLAnchorElement = document.createElement('a');
    anchor.setAttribute('href', normalizeUrl(url));
    anchor.textContent = label;
    if (isAbsoluteUrl(url)) {
        anchor.setAttribute('target', '_blank');
        anchor.setAttribute('rel', 'noopener noreferrer');
    }
    return anchor;
}
