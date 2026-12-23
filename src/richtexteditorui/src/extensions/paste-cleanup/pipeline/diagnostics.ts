/**
 * Paste diagnostics.
 *
 * Collects pipeline metadata (source, applied rules, sanitizer actions, image
 * classification, stage timings, recoverable errors). Clipboard contents are
 * never recorded: image sources are truncated and only rule names are stored.
 */

import { IPasteDiagnostics, PasteMode, PasteSource } from './types';

/**
 * Returns a high-resolution timestamp in milliseconds.
 *
 * @returns {number} Current time.
 * @hidden
 */
export function now(): number {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
}

/**
 * Truncates a URL so data URLs and long query strings never leak clipboard data into logs.
 *
 * @param {string} src - Source URL.
 * @returns {string} Safe, shortened form.
 * @hidden
 */
export function redactSource(src: string): string {
    if (!src) {
        return '';
    }
    const lower: string = src.slice(0, 16).toLowerCase();
    if (lower.indexOf('data:') === 0) {
        const comma: number = src.indexOf(',');
        return src.slice(0, comma > 0 && comma < 64 ? comma : 32) + ',\u2026';
    }
    return src.length > 96 ? src.slice(0, 96) + '\u2026' : src;
}

/**
 * Creates a diagnostics sink.
 *
 * @param {boolean} enabled - When false, `rule` and `sanitize` are no-ops so production pastes pay nothing.
 * @returns {IPasteDiagnostics} New diagnostics object.
 * @hidden
 */
export function createDiagnostics(enabled: boolean): IPasteDiagnostics {
    const ruleSet: { [name: string]: boolean } = {};
    const sanitizeSet: { [name: string]: boolean } = {};
    const diagnostics: IPasteDiagnostics = {
        enabled: enabled,
        source: 'generic' as PasteSource,
        confidence: 0,
        mode: 'keepFormat' as PasteMode,
        rules: [],
        sanitizer: [],
        images: [],
        errors: [],
        timings: {},
        rule: (name: string): void => {
            if (enabled && !ruleSet[name as string]) {
                ruleSet[name as string] = true;
                diagnostics.rules.push(name);
            }
        },
        sanitize: (action: string): void => {
            if (enabled && !sanitizeSet[action as string]) {
                sanitizeSet[action as string] = true;
                diagnostics.sanitizer.push(action);
            }
        },
        error: (message: string): void => {
            diagnostics.errors.push(message);
        }
    };
    return diagnostics;
}
