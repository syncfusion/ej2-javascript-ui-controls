/**
 * Configuration resolution (source spec 12-core-runtime.md §11): built-in defaults → server config → host config.
 * Arrays replace, objects merge.
 */
import { Config } from './types';

/** Built-in defaults. */
export const BUILT_IN_CONFIG: Config = {
    assistant: { name: 'Assistant' },
    user: {},
    models: [],
    connectors: [],
    skills: [],
    composerTools: [],
    starterPrompts: [],
    recentFiles: [],
    attachedFiles: {
        allowedExtensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'pdf', 'txt', 'md', 'csv', 'json', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'],
        maxBytes: 20971520,
        maxFiles: 5
    },
    limits: { promptMaxChars: 32000 },
    features: { threads: 'client' },
    trustedDomains: []
};

/**
 * True for a non-null, non-array object.
 *
 * @param {*} v - Value.
 * @returns {boolean} True for a plain object.
 */
function isPlainObject(v: unknown): boolean {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/**
 * Deep merge where arrays replace and undefined/null values are skipped.
 *
 * @param {Object} base - Base.
 * @param {Object[]} layers - Layers applied in order.
 * @returns {Object} Merged copy.
 */
export function deepMerge<T>(base: T, ...layers: Object[]): T {
    const out: { [key: string]: unknown } = Object.assign({}, base) as { [key: string]: unknown };
    for (const layer of layers) {
        if (!layer) {
            continue;
        }
        const src: { [key: string]: unknown } = layer as { [key: string]: unknown };
        for (const key of Object.keys(src)) {
            const value: unknown = src[key as string];
            if (value === undefined || value === null) {
                continue;
            }
            out[key as string] = isPlainObject(value) && isPlainObject(out[key as string]) ?
                deepMerge(out[key as string] as Object, value as Object) : Array.isArray(value) ? (value as unknown[]).slice() : value;
        }
    }
    return out as T;
}

/**
 * Resolves the configuration.
 *
 * @param {Config} server - Server config (GET /config) or null.
 * @param {Config} host - Host-provided config.
 * @returns {Config} Resolved config.
 */
export function resolveConfig(server: Config, host: Config): Config {
    const out: Config = deepMerge(BUILT_IN_CONFIG, server, host);
    // The server (or provider) enforces its own limits, so a host value can only make a limit stricter: the smaller number
    // applies, and a host that allows every file type ([]) keeps the server's list.
    const att: Config['attachedFiles'] = server && server.attachedFiles;
    if (att && out.attachedFiles) {
        const item: Config['attachedFiles'] = out.attachedFiles = Object.assign({}, out.attachedFiles);
        const limit: { [key: string]: number } = att as { [key: string]: number };
        const merged: { [key: string]: number } = item as { [key: string]: number };
        for (const key of ['maxBytes', 'maxFiles', 'thumbnailMaxBytes']) {
            if (typeof limit[key as string] === 'number' && limit[key as string] > 0 && !(merged[key as string] <= limit[key as string])) {
                merged[key as string] = limit[key as string];
            }
        }
        if (att.allowedExtensions && att.allowedExtensions.length && item.allowedExtensions && !item.allowedExtensions.length) {
            item.allowedExtensions = att.allowedExtensions.slice();
        }
    }
    const lim: Config['limits'] = server && server.limits;
    if (lim && typeof lim.promptMaxChars === 'number' && lim.promptMaxChars > 0 && out.limits &&
        !(out.limits.promptMaxChars <= lim.promptMaxChars)) {
        out.limits = Object.assign({}, out.limits, { promptMaxChars: lim.promptMaxChars });
    }
    return out;
}
