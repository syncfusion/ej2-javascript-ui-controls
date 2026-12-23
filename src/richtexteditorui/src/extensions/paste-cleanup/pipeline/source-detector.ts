/**
 * Source detection and the normalizer registry.
 *
 * Detection is deterministic and bounded:
 * 1. A single probe is computed from the first `PROBE_LENGTH` characters of the
 *    raw HTML (lower-cased once) plus clipboard MIME types.
 * 2. Every registered normalizer returns a confidence in `[0, 1]`.
 * 3. The highest confidence wins; ties go to the higher `priority`, then to the
 *    earlier registration.
 * 4. A winner below `MIN_CONFIDENCE` falls back to the `generic` normalizer.
 *
 * Detection never affects sanitization: every source goes through the same
 * final sanitizer.
 */

import { IClipboardContext, ISourceNormalizer, ISourceProbe, PasteSource } from './types';

/**
 * Number of raw HTML characters inspected by detectors.
 *
 * @hidden
 */
export const PROBE_LENGTH: number = 16384;

/**
 * Below this confidence the generic normalizer is used.
 *
 * @hidden
 */
export const MIN_CONFIDENCE: number = 0.3;

/** Precompiled matchers for the meta names read by the probe. */
const META_NAME_PATTERNS: { [name: string]: RegExp } = {
    generator: /name\s*=\s*["']?generator["'\s>]/,
    progid: /name\s*=\s*["']?progid["'\s>]/
};

/**
 * Reads the `content` of a `<meta name="...">` element from the probe.
 *
 * @param {string} head - Lower-cased HTML head.
 * @param {string} name - Meta name (lower-case).
 * @returns {string} Content, lower-cased, or an empty string.
 */
function readMeta(head: string, name: string): string {
    let cursor: number = 0;
    for (;;) {
        const at: number = head.indexOf('<meta', cursor);
        if (at === -1) {
            return '';
        }
        const end: number = head.indexOf('>', at);
        const tag: string = head.slice(at, end === -1 ? at + 512 : end);
        cursor = at + 5;
        if (META_NAME_PATTERNS[name as string].test(tag + '>')) {
            const content: RegExpMatchArray | null = /content\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/.exec(tag);
            return content ? (content[1] || content[2] || content[3] || '') : '';
        }
    }
}

/**
 * Builds the shared detection probe.
 *
 * @param {IClipboardContext} clipboard - Clipboard snapshot.
 * @returns {ISourceProbe} Probe.
 * @hidden
 */
export function createProbe(clipboard: IClipboardContext): ISourceProbe {
    const head: string = clipboard.html ? clipboard.html.slice(0, PROBE_LENGTH).toLowerCase() : '';
    return {
        head: head,
        generator: head ? readMeta(head, 'generator') : '',
        progId: head ? readMeta(head, 'progid') : '',
        hasHtml: !!clipboard.html && /<[a-z!]/i.test(clipboard.html.slice(0, 4096))
    };
}

/**
 * Detection result.
 * @hidden
 */
export interface IDetection {
    readonly normalizer: ISourceNormalizer;
    readonly source: PasteSource;
    readonly confidence: number;
}

/**
 * Ordered registry of source normalizers.
 * @hidden
 */
export class NormalizerRegistry {
    private readonly normalizers: ISourceNormalizer[] = [];
    private fallback: ISourceNormalizer | null = null;

    /**
     * Registers a normalizer. A later registration with the same name replaces the earlier one.
     *
     * @param {ISourceNormalizer} normalizer - Normalizer.
     * @returns {NormalizerRegistry} The registry (chainable).
     * @hidden
     */
    public register(normalizer: ISourceNormalizer): NormalizerRegistry {
        for (let i: number = 0; i < this.normalizers.length; i++) {
            if (this.normalizers[i as number].name === normalizer.name) {
                this.normalizers[i as number] = normalizer;
                return this;
            }
        }
        this.normalizers.push(normalizer);
        return this;
    }

    /**
     * Sets the normalizer used when no detector is confident enough.
     *
     * @param {ISourceNormalizer} normalizer - Generic normalizer.
     * @returns {NormalizerRegistry} The registry (chainable).
     * @hidden
     */
    public setFallback(normalizer: ISourceNormalizer): NormalizerRegistry {
        this.fallback = normalizer;
        return this;
    }

    /**
     * Returns a registered normalizer by source name.
     *
     * @param {PasteSource} name - Source name.
     * @returns {ISourceNormalizer | null} Normalizer.
     * @hidden
     */
    public get(name: PasteSource): ISourceNormalizer | null {
        for (let i: number = 0; i < this.normalizers.length; i++) {
            if (this.normalizers[i as number].name === name) {
                return this.normalizers[i as number];
            }
        }
        return this.fallback && this.fallback.name === name ? this.fallback : null;
    }

    /**
     * Returns a copy of the registered normalizers in registration order.
     *
     * @returns {ISourceNormalizer[]} Normalizers.
     * @hidden
     */
    public list(): ISourceNormalizer[] {
        return this.normalizers.slice();
    }

    /**
     * Detects the most likely source.
     *
     * @param {IClipboardContext} clipboard - Clipboard snapshot.
     * @returns {IDetection} Winner (or the fallback).
     * @hidden
     */
    public detect(clipboard: IClipboardContext): IDetection {
        const probe: ISourceProbe = createProbe(clipboard);
        let best: ISourceNormalizer | null = null;
        let bestScore: number = -1;
        for (let i: number = 0; i < this.normalizers.length; i++) {
            const normalizer: ISourceNormalizer = this.normalizers[i as number];
            let score: number = 0;
            try {
                score = normalizer.detect(clipboard, probe);
            } catch (_e) {
                score = 0;
            }
            score = score > 1 ? 1 : (score < 0 || isNaN(score) ? 0 : score);
            if (score > bestScore || (score === bestScore && best && normalizer.priority > best.priority)) {
                best = normalizer;
                bestScore = score;
            }
        }
        if (!best || bestScore < MIN_CONFIDENCE) {
            const fallback: ISourceNormalizer = this.fallback || best;
            return { normalizer: fallback, source: fallback.name, confidence: best ? Math.max(bestScore, 0) : 0 };
        }
        return { normalizer: best, source: best.name, confidence: bestScore };
    }
}
