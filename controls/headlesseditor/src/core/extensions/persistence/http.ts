/**
 * Small JSON-over-HTTP helper shared by the remote providers.
 */

/**
 * Connection options every remote provider accepts.
 *
 * @hidden
 */
export interface HttpOptions {
    /** Base URL without a trailing slash. */
    readonly baseUrl: string;
    /** Extra headers, such as an authorization header, or a function called for every request. */
    readonly headers?: Readonly<Record<string, string>> | (() => Readonly<Record<string, string>>);
    /** Replaces `fetch`. */
    readonly fetchImpl?: typeof fetch;
}

/**
 * Error thrown for a non-2xx answer. `status` lets callers treat 404 specially.
 *
 * @hidden
 */
export class HttpError extends Error {
    public readonly status: number;

    /**
     * @param {string} message Description of the failed call.
     * @param {number} status HTTP status code.
     */
    public constructor(message: string, status: number) {
        super(message);
        Object.setPrototypeOf(this, new.target.prototype);
        this.name = 'HttpError';
        this.status = status;
    }
}

/**
 * True when `error` is an `HttpError` with the given status.
 *
 * Compares the shape instead of using `instanceof`, so it still works when the
 * module is loaded twice (for example in two bundles).
 *
 * @param {unknown} error The caught value.
 * @param {number} status Status code to look for.
 * @returns {boolean} Whether the error is an HTTP error with that status.
 * @hidden
 */
export function isHttpStatus(error: unknown, status: number): boolean {
    const candidate: { name?: string; status?: number } | null = typeof error === 'object' ? error : null;
    return candidate !== null && candidate.name === 'HttpError' && candidate.status === status;
}

/**
 * Sends one JSON request and throws `HttpError` unless the answer is 2xx.
 *
 * @param {HttpOptions} options Connection options.
 * @param {string} label Feature name used in the error message.
 * @param {string} method HTTP verb.
 * @param {string} path Path appended to `baseUrl`.
 * @param {unknown} body Optional payload sent as JSON.
 * @returns {Promise} The successful response.
 * @hidden
 */
export async function sendJson(options: HttpOptions, label: string, method: string, path: string, body?: unknown): Promise<Response> {
    const doFetch: typeof fetch = options.fetchImpl ?? fetch;
    const extra: Readonly<Record<string, string>> | undefined = typeof options.headers === 'function'
        ? options.headers()
        : options.headers;
    const response: Response = await doFetch(options.baseUrl + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(extra ?? {}) },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (!response.ok) {
        throw new HttpError(`${label} server answered ${response.status} for ${method} ${path}.`, response.status);
    }
    return response;
}
