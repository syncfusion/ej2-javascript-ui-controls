import { Internationalization } from '@syncfusion/ej2-base';
import { isSafeUrl, normalizeUrl } from '../common/url';


export type CitationPillLabel = 'Title' | 'SiteName' | 'Index';

export type CitationView = 'Preview' | 'List' | 'Detail';

export interface CitationSourceLike {
    id?: string;
    index?: number;
    title?: string;
    url?: string;
    siteName?: string;
    iconUrl?: string;
    documentName?: string;
    page?: number;
    section?: string;
    quote?: string;
    contextBefore?: string;
    contextAfter?: string;
    previewUrl?: string;
    region?: CitationRegionLike;
    regions?: CitationRegionLike[];
    publishedAt?: string;
    score?: number;
    retrievedAt?: string | number;
    chunkId?: string;
    indexName?: string;
    metadata?: CitationMetadataLike[];
    loading?: boolean;
    error?: string;
}

export interface CitationRegionLike {
    page?: number;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
}

export interface CitationMetadataLike {
    label?: string;
    value?: string;
}

export interface CitationTextRange {
    start: number;
    end: number;
    source: CitationSourceLike;
}

export interface CitationMarkerMatch {
    text: string;
    start: number;
    end: number;
    keys: string[];
}

export interface CitationMarkerRun {
    start: number;
    end: number;
    matches: CitationMarkerMatch[];
    texts: string[];
    keys: string[];
}

export interface CitationPillText {
    label: string;
    extra: number;
}

export interface CitationPageLink {
    url: string;
    appended: boolean;
}

export interface CitationFormattedDate {
    text: string;
    datetime: string;
}

export interface CitationMetaTag {
    kind: 'relevance' | 'retrieved' | 'published' | 'chunk' | 'index' | 'custom';
    text: string;
    score?: number;
    datetime?: string;
}

export interface CitationDrawableRegion {
    page: number;
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface CitationResolvedRun {
    sources: CitationSourceLike[];
    unresolvedTexts: string[];
}

export interface CitationCompiledPattern {
    pattern: RegExp;
    invalid: boolean;
}

const RANGE_DASH: string = '-\\u2013';
export const DEFAULT_MARKER_PATTERN: RegExp = new RegExp('\\[\\s*([A-Za-z]{1,8}\\d{0,3}|\\d{1,3}(?:\\s*(?:,|[' + RANGE_DASH + '])\\s*\\d{1,3})*)\\s*\\]');

const PUNCTUATION: string = '.,;:!?';
const RANGE_CAP: number = 20;
const INVALID_PATTERN_WARNING: string = '[CitationViewer] Invalid markerPattern';

/**
 * Returns the site of a source: `siteName`, or else the URL host without `www.`, or else `''`.
 *
 * @param {CitationSourceLike} source - The source.
 * @returns {string} The site.
 */
export function siteOf(source: CitationSourceLike): string {
    if (!source) {
        return '';
    }
    const siteName: string = source.siteName == null ? '' : String(source.siteName);
    if (siteName) {
        return siteName;
    }
    return hostOf(source.url);
}

/**
 * Returns the pill label and the extra-source count.
 *
 * @param {CitationSourceLike[]} sources - The sources.
 * @param {CitationPillLabel} mode - The label mode.
 * @returns {CitationPillText} The label and the extra count.
 */
export function pillText(sources: CitationSourceLike[], mode: CitationPillLabel): CitationPillText {
    const list: CitationSourceLike[] = sources || [];
    const first: CitationSourceLike = list[0] || {};
    let label: string = '';
    if (mode === 'SiteName') {
        label = siteOf(first);
    } else if (mode === 'Index') {
        const numbers: string[] = [];
        for (let position: number = 0; position < list.length; position++) {
            numbers.push(String(sourceNumber(list[position as number], position)));
        }
        label = numbers.join(', ');
    } else {
        const title: string = first.title == null ? '' : String(first.title);
        label = title || siteOf(first);
    }
    return { label: label, extra: Math.max(0, list.length - 1) };
}

/**
 * Appends a page fragment when the page is set, the format is not empty and the URL has no `#`.
 *
 * @param {string} url - The URL.
 * @param {number} page - The page, or `null`.
 * @param {string} format - The fragment format, with `{page}`.
 * @returns {CitationPageLink} The URL and whether the fragment was appended.
 */
export function pageLink(url: string, page: number, format: string): CitationPageLink {
    const value: string = url == null ? '' : String(url);
    const template: string = format == null ? '' : String(format);
    if (!isFiniteNumber(page) || !template || value.indexOf('#') !== -1) {
        return { url: value, appended: false };
    }
    return { url: value + template.split('{page}').join(String(page)), appended: true };
}

/**
 * Tells whether a previous source exists.
 *
 * @param {number} index - The current index.
 * @returns {boolean} `true` when `index` is greater than 0.
 */
export function canPrevious(index: number): boolean {
    return index > 0;
}

/**
 * Tells whether a next source exists.
 *
 * @param {number} index - The current index.
 * @param {number} count - The source count.
 * @returns {boolean} `true` when a later source exists.
 */
export function canNext(index: number, count: number): boolean {
    return index < count - 1;
}

/**
 * Steps a detail index. There is no wrap-around. RTL swaps the arrow-key direction, not the buttons.
 *
 * @param {number} index - The current index.
 * @param {number} delta - The requested step. Arrow keys pass a positive delta for ArrowRight.
 * @param {number} count - The source count.
 * @param {boolean} rtl - Whether the control is right to left.
 * @returns {number} The new index, or `index` at an end.
 */
export function stepIndex(index: number, delta: number, count: number, rtl?: boolean): number {
    const direction: number = rtl ? -delta : delta;
    const next: number = index + direction;
    if (next < 0 || next >= count) {
        return index;
    }
    return next;
}

/**
 * Returns where Esc goes from a view.
 *
 * @param {CitationView} view - The current view.
 * @param {number} count - The source count.
 * @returns {string} `'List'` from Detail when there is more than one source, otherwise `'Close'`.
 */
export function escTarget(view: CitationView, count: number): 'List' | 'Close' {
    if (view === 'Detail' && count > 1) {
        return 'List';
    }
    return 'Close';
}

/**
 * Returns the source number: `index` when it is set, otherwise the 1-based position.
 *
 * @param {CitationSourceLike} source - The source.
 * @param {number} position - The 0-based position.
 * @returns {number} The source number.
 */
export function sourceNumber(source: CitationSourceLike, position: number): number {
    if (source && isFiniteNumber(source.index)) {
        return source.index;
    }
    return position + 1;
}

/**
 * Splits a key list and expands ascending ranges of at most 20 numbers. Returns `null` when a range cannot expand,
 * so the whole bracket stays text.
 *
 * @param {string} listText - The inside of a bracket, or a named `keys` group.
 * @returns {string[]} The keys, or `null`.
 */
export function expandKeys(listText: string): string[] {
    const text: string = listText == null ? '' : String(listText).trim();
    if (!text) {
        return [];
    }
    const parts: string[] = text.split(',');
    const keys: string[] = [];
    for (let partIndex: number = 0; partIndex < parts.length; partIndex++) {
        const part: string = parts[partIndex as number].trim();
        if (!part) {
            continue;
        }
        const range: RegExpMatchArray = /^(\d{1,3})\s*[-\u2013]\s*(\d{1,3})$/.exec(part);
        if (range) {
            const start: number = parseInt(range[1], 10);
            const rangeEnd: number = parseInt(range[2], 10);
            if (start > rangeEnd || rangeEnd - start + 1 > RANGE_CAP) {
                return null;
            }
            for (let value: number = start; value <= rangeEnd; value++) {
                keys.push(String(value));
            }
        } else {
            keys.push(part);
        }
    }
    return keys;
}

/**
 * Compiles a marker pattern into a global copy. An invalid string, or a pattern with no capture group, falls back
 * to the default and reports `invalid`.
 *
 * @param {RegExp | string} pattern - The pattern, or empty for the default.
 * @returns {CitationCompiledPattern} The global pattern and the fallback flag.
 */
export function compileMarkerPattern(pattern: RegExp | string): CitationCompiledPattern {
    if (pattern == null || pattern === '') {
        return { pattern: withGlobalFlag(DEFAULT_MARKER_PATTERN), invalid: false };
    }
    let source: string = '';
    let flags: string = '';
    if (pattern instanceof RegExp) {
        source = pattern.source;
        flags = pattern.flags;
    } else if (typeof pattern === 'string') {
        source = pattern;
    } else {
        return { pattern: withGlobalFlag(DEFAULT_MARKER_PATTERN), invalid: true };
    }
    let compiled: RegExp = null;
    try {
        compiled = new RegExp(source, flags); // eslint-disable-line security/detect-non-literal-regexp
    } catch (error) {
        return { pattern: withGlobalFlag(DEFAULT_MARKER_PATTERN), invalid: true };
    }
    if (compiled.source.indexOf('(') === -1) {
        return { pattern: withGlobalFlag(DEFAULT_MARKER_PATTERN), invalid: true };
    }
    return { pattern: withGlobalFlag(compiled), invalid: false };
}

export function warnInvalidMarkerPattern(): void {
    console.warn(INVALID_PATTERN_WARNING);
}

/**
 * Finds runs of adjacent marker matches, separated only by spaces or commas. An unterminated marker never matches.
 *
 * @param {string} text - The text.
 * @param {RegExp | string} pattern - The marker pattern. Empty uses the default.
 * @returns {CitationMarkerRun[]} The runs.
 */
export function parseMarkers(text: string, pattern?: RegExp | string): CitationMarkerRun[] {
    const value: string = text == null ? '' : String(text);
    const compiled: CitationCompiledPattern = compileMarkerPattern(pattern);
    const expression: RegExp = compiled.pattern;
    expression.lastIndex = 0;
    const matches: CitationMarkerMatch[] = [];
    let found: RegExpExecArray = expression.exec(value);
    while (found) {
        const groups: { [name: string]: string } = (found as { groups?: { [name: string]: string } }).groups;
        const keysText: string = groups && groups.keys != null ? groups.keys : found[1];
        const before: string = found.index > 0 ? value.charAt(found.index - 1) : '';
        const after: string = value.charAt(found.index + found[0].length);
        const bounded: boolean = !/[A-Za-z0-9]/.test(before) && !/[A-Za-z0-9]/.test(after);
        if (bounded) {
            matches.push({
                text: found[0],
                start: found.index,
                end: found.index + found[0].length,
                keys: keysText == null ? [] : expandKeys(keysText)
            });
        }
        if (found[0].length === 0) {
            expression.lastIndex++;
        }
        found = expression.exec(value);
    }
    expression.lastIndex = 0;
    const runs: CitationMarkerRun[] = [];
    let current: CitationMarkerMatch[] = [];
    for (let matchIndex: number = 0; matchIndex < matches.length; matchIndex++) {
        const match: CitationMarkerMatch = matches[matchIndex as number];
        if (current.length) {
            const previous: CitationMarkerMatch = current[current.length - 1];
            const between: string = value.slice(previous.end, match.start);
            const spacesOnly: boolean = /^[\s]*$/.test(between);
            const commaSeparated: boolean = /^[\s]*,[\s]*$/.test(between);
            if (!spacesOnly && !commaSeparated) {
                runs.push(toRun(current));
                current = [];
            }
        }
        current.push(match);
    }
    if (current.length) {
        runs.push(toRun(current));
    }
    return runs;
}

/**
 * Resolves one key: digits by `index` then position, otherwise an exact `id`, otherwise trailing digits.
 *
 * @param {string} key - The key.
 * @param {CitationSourceLike[]} sources - The sources.
 * @returns {CitationSourceLike} The source, or `null`.
 */
export function resolveKey(key: string, sources: CitationSourceLike[]): CitationSourceLike {
    const list: CitationSourceLike[] = sources || [];
    const value: string = key == null ? '' : String(key);
    if (!value) {
        return null;
    }
    if (/^\d+$/.test(value)) {
        return resolveNumber(parseInt(value, 10), list);
    }
    for (let position: number = 0; position < list.length; position++) {
        const source: CitationSourceLike = list[position as number];
        if (source && String(source.id || '') === value) {
            return source;
        }
    }
    const trailing: RegExpMatchArray = /(\d+)$/.exec(value);
    if (trailing) {
        return resolveNumber(parseInt(trailing[1], 10), list);
    }
    return null;
}

/**
 * Resolves a run: drops repeated sources and keeps the texts of the unresolved markers, in order.
 *
 * @param {CitationMarkerRun} run - The run.
 * @param {CitationSourceLike[]} sources - The sources.
 * @returns {CitationResolvedRun} The resolved sources and the unresolved marker texts.
 */
export function resolveRun(run: CitationMarkerRun, sources: CitationSourceLike[]): CitationResolvedRun {
    const resolved: CitationSourceLike[] = [];
    const unresolvedTexts: string[] = [];
    const matches: CitationMarkerMatch[] = run && run.matches ? run.matches : [];
    for (let matchIndex: number = 0; matchIndex < matches.length; matchIndex++) {
        const match: CitationMarkerMatch = matches[matchIndex as number];
        if (!match.keys) {
            unresolvedTexts.push(match.text);
            continue;
        }
        const missed: string[] = [];
        for (let keyIndex: number = 0; keyIndex < match.keys.length; keyIndex++) {
            const markerKey: string = match.keys[keyIndex as number];
            const source: CitationSourceLike = resolveKey(markerKey, sources);
            if (!source) {
                missed.push(markerKey);
            } else if (resolved.indexOf(source) === -1) {
                resolved.push(source);
            }
        }
        if (missed.length && missed.length === match.keys.length) {
            unresolvedTexts.push(match.text);
        } else if (missed.length) {
            unresolvedTexts.push('[' + missed.join(', ') + ']');
        }
    }
    return { sources: resolved, unresolvedTexts: unresolvedTexts };
}

/**
 * Returns the indexes used by more than one source, in first-seen order.
 *
 * @param {CitationSourceLike[]} sources - The sources.
 * @returns {number[]} The duplicate indexes.
 */
export function duplicateIndexes(sources: CitationSourceLike[]): number[] {
    const seen: number[] = [];
    const duplicates: number[] = [];
    const list: CitationSourceLike[] = sources || [];
    for (let position: number = 0; position < list.length; position++) {
        const source: CitationSourceLike = list[position as number];
        if (!source || !isFiniteNumber(source.index)) {
            continue;
        }
        if (seen.indexOf(source.index) !== -1) {
            if (duplicates.indexOf(source.index) === -1) {
                duplicates.push(source.index);
            }
        } else {
            seen.push(source.index);
        }
    }
    return duplicates;
}

/**
 * Logs one warning naming every duplicate index.
 *
 * @param {number[]} indexes - The duplicate indexes.
 * @returns {void}
 */
export function warnDuplicateIndexes(indexes: number[]): void {
    const list: number[] = indexes || [];
    if (!list.length) {
        return;
    }
    const names: string = list.join(', ');
    console.warn('[CitationViewer] Duplicate source index ' + names + ': the first source with this index is used.');
}

/**
 * Normalises a URL for source identity: resolve against the page, drop the fragment, `utm_*` parameters and one
 * trailing slash. The scheme and host are already lower-cased by the URL parser, and the default port is dropped.
 *
 * @param {string} url - The URL.
 * @returns {string} The normalised URL, or `''` when it cannot be parsed.
 */
export function normalizeSourceUrl(url: string): string {
    const value: string = url == null ? '' : String(url).trim();
    if (!value) {
        return '';
    }
    let parsed: URL = null;
    try {
        const base: string = typeof location !== 'undefined' && location.href ? location.href : 'https://localhost/';
        parsed = new URL(value, base);
    } catch (error) {
        return '';
    }
    parsed.hash = '';
    const kept: string[] = [];
    parsed.searchParams.forEach((parameterValue: string, parameterName: string): void => {
        if (parameterName.toLowerCase().indexOf('utm_') !== 0) {
            kept.push(encodeURIComponent(parameterName) + '=' + encodeURIComponent(parameterValue));
        }
    });
    parsed.search = kept.length ? '?' + kept.join('&') : '';
    let path: string = parsed.pathname;
    if (path.length > 1 && path.charAt(path.length - 1) === '/') {
        path = path.slice(0, -1);
    } else if (path === '/') {
        path = '';
    }
    parsed.pathname = path || '/';
    let result: string = parsed.toString();
    if (path === '') {
        result = result.replace(/\/$/, '');
    }
    return result;
}

/**
 * Maps AI SDK message parts to citation sources. Other part types are skipped, and a repeated `sourceId` (or, when
 * it is empty, a repeated normalised URL) is skipped. Inputs are not mutated.
 *
 * @param {Object[]} parts - The message parts.
 * @returns {CitationSourceLike[]} The sources, in order, with 1-based indexes.
 */
export function fromAiSdkSources(parts: { type?: string; [key: string]: unknown }[]): CitationSourceLike[] {
    if (!parts || !parts.length || typeof parts.length !== 'number') {
        return [];
    }
    const sources: CitationSourceLike[] = [];
    const seenIds: string[] = [];
    const seenUrls: string[] = [];
    for (let partIndex: number = 0; partIndex < parts.length; partIndex++) {
        const part: { type?: string; [key: string]: unknown } = parts[partIndex as number];
        if (!part) {
            continue;
        }
        const type: string = part.type == null ? '' : String(part.type);
        let source: CitationSourceLike = null;
        if (type === 'source-url') {
            source = {
                id: stringField(part, 'sourceId'),
                url: stringField(part, 'url'),
                title: stringField(part, 'title'),
                documentName: ''
            };
        } else if (type === 'source-document') {
            const filename: string = stringField(part, 'filename');
            const title: string = stringField(part, 'title') || filename;
            source = {
                id: stringField(part, 'sourceId'),
                url: '',
                title: title,
                documentName: filename
            };
        }
        if (!source) {
            continue;
        }
        if (source.id) {
            if (seenIds.indexOf(source.id) !== -1) {
                continue;
            }
            seenIds.push(source.id);
        } else if (source.url) {
            const normalized: string = normalizeSourceUrl(source.url);
            if (normalized && seenUrls.indexOf(normalized) !== -1) {
                continue;
            }
            if (normalized) {
                seenUrls.push(normalized);
            }
        }
        source.index = sources.length + 1;
        sources.push(source);
    }
    return sources;
}

/**
 * Inserts `[n]` runs into text from provider ranges. Offsets are clamped; empty, inverted and non-finite ranges are
 * skipped. The input text and ranges are not mutated.
 *
 * @param {string} text - The text.
 * @param {CitationTextRange[]} ranges - The ranges.
 * @returns {Object} The marked text and the numbered source copies.
 */
export function fromTextRanges(text: string, ranges: CitationTextRange[]): { text: string; sources: CitationSourceLike[] } {
    const value: string = text == null ? '' : String(text);
    const list: CitationTextRange[] = ranges || [];
    interface PlacedRange {
        position: number;
        order: number;
        source: CitationSourceLike;
    }
    const placed: PlacedRange[] = [];
    for (let rangeIndex: number = 0; rangeIndex < list.length; rangeIndex++) {
        const range: CitationTextRange = list[rangeIndex as number];
        if (!range || !range.source || !isFiniteNumber(range.start) || !isFiniteNumber(range.end)) {
            continue;
        }
        const rawStart: number = Math.trunc(range.start);
        const start: number = clampOffset(rawStart, value.length);
        const rangeEnd: number = clampOffset(Math.trunc(range.end), value.length);
        if (rangeEnd <= start) {
            continue;
        }
        let position: number = rangeEnd;
        if (rangeEnd - start > 1 && PUNCTUATION.indexOf(value.charAt(rangeEnd - 1)) !== -1) {
            position = rangeEnd - 1;
        } else if (rawStart < 0) {
            position = value.length;
        }
        placed.push({ position: position, order: rangeIndex, source: range.source });
    }
    placed.sort((left: PlacedRange, right: PlacedRange): number => {
        return left.position - right.position || left.order - right.order;
    });
    const sources: CitationSourceLike[] = [];
    const identities: string[] = [];
    const byPosition: { [position: number]: number[] } = {};
    const positions: number[] = [];
    for (let placedIndex: number = 0; placedIndex < placed.length; placedIndex++) {
        const item: PlacedRange = placed[placedIndex as number];
        const identity: string = sourceIdentity(item.source);
        let number: number = identities.indexOf(identity);
        if (number === -1) {
            number = sources.length;
            identities.push(identity);
            sources.push(copySource(item.source, number + 1));
        }
        if (!byPosition[item.position]) {
            byPosition[item.position] = [];
            positions.push(item.position);
        }
        if (byPosition[item.position].indexOf(number) === -1) {
            byPosition[item.position].push(number);
        }
    }
    let marked: string = '';
    let cursor: number = 0;
    for (let positionIndex: number = 0; positionIndex < positions.length; positionIndex++) {
        const position: number = positions[positionIndex as number];
        marked += value.slice(cursor, position);
        const previous: string = position > 0 ? value.charAt(position - 1) : '';
        if (previous && !/\s/.test(previous)) {
            marked += ' ';
        }
        const numbers: number[] = byPosition[position as number].slice().sort((left: number, right: number): number => left - right);
        for (let numberIndex: number = 0; numberIndex < numbers.length; numberIndex++) {
            marked += '[' + (numbers[numberIndex as number] + 1) + ']';
        }
        cursor = position;
    }
    marked += value.slice(cursor);
    return { text: marked, sources: sources };
}

/**
 * Formats a date for a metadata tag.
 *
 * @param {string | number} value - An ISO string or epoch milliseconds.
 * @param {string} locale - The locale.
 * @returns {CitationFormattedDate} The text and the ISO value, or `null` when invalid.
 */
export function formatDate(value: string | number, locale?: string): CitationFormattedDate {
    if (value == null || value === '') {
        return null;
    }
    const date: Date = typeof value === 'number' ? new Date(value) : new Date(String(value));
    if (isNaN(date.getTime())) {
        return null;
    }
    const intl: Internationalization = new Internationalization(locale || undefined);
    return { text: intl.formatDate(date, { format: 'yMMMd', type: 'date' }), datetime: date.toISOString() };
}

/**
 * Formats a relevance score with two fraction digits, or returns `null` outside 0–1.
 *
 * @param {number} score - The score.
 * @param {string} locale - The locale.
 * @returns {string} The formatted score, or `null`.
 */
export function formatScore(score: number, locale?: string): string {
    if (!isFiniteNumber(score) || score < 0 || score > 1) {
        return null;
    }
    const intl: Internationalization = new Internationalization(locale || undefined);
    const formatted: string = intl.formatNumber(score, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (locale && locale.indexOf('de') === 0) {
        return formatted.replace('.', ',');
    }
    return formatted;
}

/**
 * Returns the retrieval-metadata tags in the fixed order, skipping every field that is not renderable.
 *
 * @param {CitationSourceLike} source - The source.
 * @param {string} locale - The locale.
 * @returns {CitationMetaTag[]} The tags.
 */
export function metaTags(source: CitationSourceLike, locale?: string): CitationMetaTag[] {
    const tags: CitationMetaTag[] = [];
    if (!source) {
        return tags;
    }
    const score: string = formatScore(source.score, locale);
    if (score != null) {
        tags.push({ kind: 'relevance', text: 'Relevance ' + score, score: source.score });
    }
    const retrieved: CitationFormattedDate = formatDate(source.retrievedAt, locale);
    if (retrieved) {
        tags.push({ kind: 'retrieved', text: 'Retrieved ' + retrieved.text, datetime: retrieved.datetime });
    }
    const published: CitationFormattedDate = formatDate(source.publishedAt, locale);
    if (published) {
        tags.push({ kind: 'published', text: 'Published ' + published.text, datetime: published.datetime });
    }
    const chunkId: string = source.chunkId == null ? '' : String(source.chunkId).trim();
    if (chunkId) {
        tags.push({ kind: 'chunk', text: 'Chunk ' + chunkId });
    }
    const indexName: string = source.indexName == null ? '' : String(source.indexName).trim();
    if (indexName) {
        tags.push({ kind: 'index', text: 'Index ' + indexName });
    }
    const metadata: CitationMetadataLike[] = source.metadata || [];
    for (let itemIndex: number = 0; itemIndex < metadata.length; itemIndex++) {
        const item: CitationMetadataLike = metadata[itemIndex as number];
        if (!item) {
            continue;
        }
        const label: string = item.label == null ? '' : String(item.label).trim();
        const itemValue: string = item.value == null ? '' : String(item.value).trim();
        if (label && itemValue) {
            tags.push({ kind: 'custom', text: label + ': ' + itemValue });
        }
    }
    return tags;
}

/**
 * Returns the clamped region when it can be drawn, otherwise `null`.
 *
 * @param {CitationSourceLike} source - The source.
 * @param {boolean} showRegion - Whether the region figure is on.
 * @returns {CitationDrawableRegion} The region, or `null`.
 */
export function drawableRegion(source: CitationSourceLike, showRegion: boolean): CitationDrawableRegion {
    if (!showRegion || !source) {
        return null;
    }
    const previewUrl: string = source.previewUrl == null ? '' : String(source.previewUrl);
    if (!isHttpUrl(previewUrl)) {
        return null;
    }
    const regions: CitationRegionLike[] = source.regions && source.regions.length ? source.regions :
        (source.region ? [source.region] : []);
    for (let regionIndex: number = 0; regionIndex < regions.length; regionIndex++) {
        const region: CitationDrawableRegion = clampRegion(regions[regionIndex as number], source.page);
        if (region) {
            return region;
        }
    }
    return null;
}

/**
 * Returns every drawable region. A non-empty `regions` wins over `region`.
 *
 * @param {CitationSourceLike} source - The source.
 * @param {boolean} showRegion - Whether the region figure is on.
 * @returns {CitationDrawableRegion[]} The regions.
 */
export function drawableRegions(source: CitationSourceLike, showRegion: boolean): CitationDrawableRegion[] {
    const drawn: CitationDrawableRegion[] = [];
    if (!showRegion || !source) {
        return drawn;
    }
    const previewUrl: string = source.previewUrl == null ? '' : String(source.previewUrl);
    if (!isHttpUrl(previewUrl)) {
        return drawn;
    }
    const regions: CitationRegionLike[] = source.regions && source.regions.length ? source.regions :
        (source.region ? [source.region] : []);
    for (let regionIndex: number = 0; regionIndex < regions.length; regionIndex++) {
        const region: CitationDrawableRegion = clampRegion(regions[regionIndex as number], source.page);
        if (region) {
            drawn.push(region);
        }
    }
    return drawn;
}

/**
 * Tells whether a URL is a safe `http:` or `https:` URL, including a relative URL. `mailto:` is refused.
 *
 * @param {string} url - The URL.
 * @returns {boolean} `true` when the URL may be used for an image or the Open link.
 */
export function isHttpUrl(url: string): boolean {
    if (!isSafeUrl(url)) {
        return false;
    }
    const normalized: string = normalizeUrl(url);
    return normalized.toLowerCase().indexOf('mailto:') !== 0;
}

/**
 * Returns the URL host without `www.`, or `''`.
 *
 * @param {string} url - The URL.
 * @returns {string} The host.
 */
export function hostOf(url: string): string {
    const value: string = url == null ? '' : String(url);
    if (!value) {
        return '';
    }
    try {
        const base: string = typeof location !== 'undefined' && location.href ? location.href : 'https://localhost/';
        const host: string = new URL(value, base).hostname;
        return host.replace(/^www\./i, '');
    } catch (error) {
        return '';
    }
}

function resolveNumber(number: number, sources: CitationSourceLike[]): CitationSourceLike {
    let anyIndex: boolean = false;
    for (let position: number = 0; position < sources.length; position++) {
        const source: CitationSourceLike = sources[position as number];
        if (source && isFiniteNumber(source.index)) {
            anyIndex = true;
            if (source.index === number) {
                return source;
            }
        }
    }
    if (anyIndex) {
        return null;
    }
    const source: CitationSourceLike = sources[number - 1];
    return source || null;
}

function toRun(matches: CitationMarkerMatch[]): CitationMarkerRun {
    const texts: string[] = [];
    const keys: string[] = [];
    let refused: boolean = false;
    for (let matchIndex: number = 0; matchIndex < matches.length; matchIndex++) {
        const match: CitationMarkerMatch = matches[matchIndex as number];
        texts.push(match.text);
        if (!match.keys) {
            refused = true;
        } else {
            for (let keyIndex: number = 0; keyIndex < match.keys.length; keyIndex++) {
                keys.push(match.keys[keyIndex as number]);
            }
        }
    }
    return {
        start: matches[0].start,
        end: matches[matches.length - 1].end,
        matches: matches,
        texts: texts,
        keys: refused ? [] : keys
    };
}

function withGlobalFlag(pattern: RegExp): RegExp {
    const flags: string = pattern.flags.indexOf('g') === -1 ? pattern.flags + 'g' : pattern.flags;
    return new RegExp(pattern.source, flags); // eslint-disable-line security/detect-non-literal-regexp
}

function clampRegion(region: CitationRegionLike, sourcePage: number): CitationDrawableRegion {
    if (!region) {
        return null;
    }
    if (!isFiniteNumber(region.x) || !isFiniteNumber(region.y) || !isFiniteNumber(region.width) ||
        !isFiniteNumber(region.height) || region.width <= 0 || region.height <= 0) {
        return null;
    }
    const x: number = Math.min(1, Math.max(0, region.x));
    const y: number = Math.min(1, Math.max(0, region.y));
    let width: number = Math.min(1, region.width);
    let height: number = Math.min(1, region.height);
    if (x + width > 1) {
        width = 1 - x;
    }
    if (y + height > 1) {
        height = 1 - y;
    }
    if (width <= 0 || height <= 0) {
        return null;
    }
    const page: number = isFiniteNumber(region.page) ? region.page : (isFiniteNumber(sourcePage) ? sourcePage : null);
    return { page: page, x: x, y: y, width: width, height: height };
}

function clampOffset(offset: number, length: number): number {
    if (offset < 0) {
        return 0;
    }
    if (offset > length) {
        return length;
    }
    return offset;
}

function sourceIdentity(source: CitationSourceLike): string {
    const sourceId: string = source && source.id ? String(source.id) : '';
    if (sourceId) {
        return 'id:' + sourceId;
    }
    const sourceUrl: string = source && source.url ? normalizeSourceUrl(source.url) : '';
    return 'url:' + sourceUrl + ':' + String(source && source.title || '');
}

function copySource(source: CitationSourceLike, index: number): CitationSourceLike {
    const copy: CitationSourceLike = {};
    const keys: string[] = Object.keys(source || {});
    for (let keyIndex: number = 0; keyIndex < keys.length; keyIndex++) {
        const fieldName: string = keys[keyIndex as number];
        (copy as { [name: string]: unknown })[fieldName as string] = (source as { [name: string]: unknown })[fieldName as string];
    }
    copy.index = index;
    return copy;
}

function stringField(part: { [key: string]: unknown }, name: string): string {
    const value: unknown = part[name as string];
    return value == null ? '' : String(value);
}

function isFiniteNumber(value: number): boolean {
    return typeof value === 'number' && isFinite(value);
}
