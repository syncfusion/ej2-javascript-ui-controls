/**
 * URL security policy for pasted links and images.
 *
 * Browsers ignore ASCII whitespace and control characters inside a URL scheme
 * (`java\tscript:` executes), and schemes are case-insensitive. Every check
 * therefore runs on a canonical form with those characters removed.
 */

/** Schemes allowed for links. */
const LINK_SCHEMES: { [scheme: string]: boolean } = {
    'http:': true, 'https:': true, 'mailto:': true, 'tel:': true, 'ftp:': true, 'ftps:': true
};

/** Raster image MIME types allowed in data URLs. SVG is never allowed (it can carry script). */
const RASTER_DATA_TYPES: { [mime: string]: boolean } = {
    'image/png': true, 'image/jpeg': true, 'image/jpg': true, 'image/gif': true,
    'image/webp': true, 'image/bmp': true, 'image/avif': true
};

/**
 * Canonical form used for scheme checks: control characters and whitespace removed, lower-cased.
 *
 * @param {string} url - Raw URL attribute value.
 * @returns {string} Canonical form.
 * @hidden
 */
export function canonicalUrl(url: string): string {
    // why: stripping control characters out of a URL is the purpose of this line
    // eslint-disable-next-line no-control-regex
    return (url || '').replace(/[\u0000- \u007f-\u009f\u00ad\u200b-\u200f\u2028\u2029\ufeff]+/g, '').toLowerCase();
}

/**
 * Returns the lower-cased scheme of a URL (including the colon), or an empty string for relative URLs.
 *
 * @param {string} url - URL to inspect.
 * @returns {string} Scheme such as `https:`.
 * @hidden
 */
export function getScheme(url: string): string {
    const canonical: string = canonicalUrl(url);
    const match: RegExpMatchArray | null = /^([a-z][a-z0-9+.-]{0,31}):/.exec(canonical);
    return match ? match[1] + ':' : '';
}

/**
 * True for schemes that execute script or render active documents.
 *
 * @param {string} url - URL to inspect.
 * @returns {boolean} True when the URL is dangerous.
 * @hidden
 */
export function isDangerousUrl(url: string): boolean {
    const canonical: string = canonicalUrl(url);
    if (/^(javascript|vbscript|livescript|mocha|jar|view-source):/.test(canonical)) {
        return true;
    }
    if (canonical.indexOf('data:') === 0) {
        return !isRasterDataUrl(url);
    }
    return false;
}

/**
 * True when the URL is a `data:` URL for an allowed raster image type.
 *
 * @param {string} url - URL to inspect.
 * @returns {boolean} True for `data:image/png;base64,...` and similar.
 * @hidden
 */
export function isRasterDataUrl(url: string): boolean {
    const canonical: string = canonicalUrl(url.slice(0, 64));
    const match: RegExpMatchArray | null = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+)[;,]/.exec(canonical);
    return !!match && RASTER_DATA_TYPES[match[1]] === true;
}

/**
 * True when the URL is an absolute `http:`/`https:` URL.
 *
 * @param {string} url - URL to inspect.
 * @returns {boolean} True for hosted URLs.
 * @hidden
 */
export function isHostedUrl(url: string): boolean {
    const scheme: string = getScheme(url);
    return scheme === 'http:' || scheme === 'https:';
}

/**
 * Resolves a relative URL against a base URL. Returns an empty string when the
 * URL cannot be resolved safely.
 *
 * @param {string} url - Possibly relative URL.
 * @param {string} baseUrl - Absolute base URL or an empty string.
 * @returns {string} Absolute URL, the original URL when it is already absolute, or an empty string.
 * @hidden
 */
export function resolveUrl(url: string, baseUrl: string): string {
    const trimmed: string = (url || '').trim();
    if (!trimmed) {
        return '';
    }
    if (getScheme(trimmed)) {
        return trimmed;
    }
    if (trimmed.charAt(0) === '#') {
        // In-document fragment links are meaningless once pasted elsewhere.
        return '';
    }
    if (!baseUrl || !isHostedUrl(baseUrl)) {
        return '';
    }
    try {
        return new URL(trimmed, baseUrl).href;
    } catch (_e) {
        return '';
    }
}

/**
 * Validates and normalizes a link `href`. Returns an empty string when the link must be removed.
 * Root-relative links (`/path`) are kept, matching the headless link allowlist.
 *
 * @param {string} href - Raw href value.
 * @param {string} baseUrl - Source document base URL, if known.
 * @returns {string} Safe href or an empty string.
 * @hidden
 */
export function sanitizeLinkHref(href: string, baseUrl: string): string {
    const trimmed: string = (href || '').trim();
    if (!trimmed || isDangerousUrl(trimmed)) {
        return '';
    }
    const scheme: string = getScheme(trimmed);
    if (scheme) {
        return LINK_SCHEMES[scheme as string] ? trimmed : '';
    }
    if (trimmed.charAt(0) === '/' && trimmed.charAt(1) !== '/') {
        return baseUrl ? resolveUrl(trimmed, baseUrl) || trimmed : trimmed;
    }
    if (trimmed.indexOf('//') === 0) {
        return resolveUrl('https:' + trimmed, '');
    }
    return resolveUrl(trimmed, baseUrl);
}

/**
 * Returns the MIME type of a data URL, lower-cased, or an empty string.
 *
 * @param {string} url - Data URL.
 * @returns {string} MIME type.
 * @hidden
 */
export function dataUrlMime(url: string): string {
    const match: RegExpMatchArray | null = /^data:([^;,]+)[;,]/i.exec(url.slice(0, 96));
    return match ? match[1].trim().toLowerCase() : '';
}
