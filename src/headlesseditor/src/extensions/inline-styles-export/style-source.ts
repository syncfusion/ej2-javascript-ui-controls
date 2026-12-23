/**
 * style-source.ts — resolves a style entry that is either CSS text or a URL.
 *
 * An entry is treated as a location when it contains no braces or whitespace and
 * is an `http(s)` URL, a root-relative or dot-relative path, or a `.css` file name.
 * Locations are fetched with `fetch()`; everything else is used as CSS text.
 */

/** Largest stylesheet accepted from a URL, in characters. */
const MAX_STYLE_LENGTH: number = 2 * 1024 * 1024;

/** Fetched stylesheets by resolved URL. Failed requests are removed so they can be retried. */
const styleCache: Map<string, Promise<string>> = new Map<string, Promise<string>>();

/**
 * Tells whether a style entry is a location to fetch rather than CSS text.
 *
 * @param {string} entry - A `stylesheets` entry.
 * @returns {boolean} True when the entry should be fetched.
 */
export function isStyleUrl(entry: string): boolean {
    const value: string = entry.trim();
    if (value === '' || /[{}\s]/.test(value)) {
        return false;
    }
    return /^https?:\/\//i.test(value) || /^\.{0,2}\//.test(value) || /\.css$/i.test(value.split(/[?#]/)[0]);
}

/**
 * Loads a stylesheet from a URL or path.
 *
 * @param {string} entry - Absolute URL, or a path resolved against the page address.
 * @returns {Promise<string>} The CSS text.
 * @throws {Error} When the scheme is not `http(s)`, the request fails, the status is not OK,
 * the response is not `text/css`, or the file is larger than 2 MB.
 */
export function loadStyle(entry: string): Promise<string> {
    let url: URL;
    try {
        url = new URL(entry.trim(), document.baseURI);
    } catch {
        return Promise.reject(new Error(`Invalid style URL: ${entry}`));
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return Promise.reject(new Error(`Unsupported style URL scheme "${url.protocol}": ${entry}`));
    }
    const key: string = url.href;
    const cached: Promise<string> | undefined = styleCache.get(key);
    if (cached) {
        return cached;
    }
    const request: Promise<string> = fetchStyle(key);
    styleCache.set(key, request);
    request.catch((): void => {
        styleCache.delete(key);
    });
    return request;
}

/**
 * @param {string} href - Resolved `http(s)` URL.
 * @returns {Promise<string>} The CSS text.
 */
function fetchStyle(href: string): Promise<string> {
    if (typeof fetch !== 'function') {
        return Promise.reject(new Error(`Cannot load style "${href}": fetch() is not available.`));
    }
    return fetch(href).then(
        (response: Response): Promise<string> => {
            if (!response.ok) {
                throw new Error(`Failed to load style "${href}": HTTP ${response.status}`);
            }
            const contentType: string = response.headers.get('content-type') || '';
            if (contentType.toLowerCase().indexOf('text/css') === -1) {
                throw new Error(`Failed to load style "${href}": expected text/css but received "${contentType}"`);
            }
            return response.text().then((text: string): string => {
                if (text.length > MAX_STYLE_LENGTH) {
                    throw new Error(`Failed to load style "${href}": file is larger than 2 MB`);
                }
                return text;
            });
        },
        (error: unknown): never => {
            throw new Error(`Failed to load style "${href}": ${error instanceof Error ? error.message : String(error)}`);
        }
    );
}

/**
 * Resolves every entry to CSS text. Locations are fetched in parallel; the result keeps the entry order.
 *
 * @param {string[]} entries - CSS texts and locations, lowest priority first.
 * @returns {Promise<string[]>} CSS texts in the same order.
 */
export function resolveStyles(entries: string[]): Promise<string[]> {
    return Promise.all(entries.map((entry: string): Promise<string> => {
        return isStyleUrl(entry) ? loadStyle(entry) : Promise.resolve(entry);
    }));
}
