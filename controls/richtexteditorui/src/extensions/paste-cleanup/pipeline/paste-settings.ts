/**
 * Paste settings stage: resolves `pasteCleanupSettings` and applies the
 * mode-specific and user-configured rules (`deniedTags`, `deniedAttrs`,
 * clean-format stripping). The style allowlist (`allowedCssProperties`) is
 * enforced by the final sanitizer so later stages cannot bypass it.
 */

import { IResolvedPasteSettings, PasteMode, IPasteDiagnostics } from './types';
import { collectElements, unwrap, readStyle, writeStyle, StyleDeclarations, getDeclaration, hasStyleAttr, styleAttrName } from './dom-utils';

/** Tags considered equivalent when denied (legacy `pasteCleanupGroupingTags`). */
const TAG_GROUPS: { [tag: string]: string[] } = {
    b: ['strong'], strong: ['b'], i: ['em', 'cite'], em: ['i', 'cite'], cite: ['i', 'em'], s: ['strike', 'del'],
    strike: ['s', 'del']
};

/**
 * Settings model accepted by the resolver (mirrors `PasteCleanupSettingsModel`).
 *
 * @hidden
 */
export interface IPasteSettingsInput {
    prompt?: boolean;
    plainText?: boolean;
    keepFormat?: boolean;
    deniedTags?: string[] | null;
    deniedAttrs?: string[] | null;

}

/**
 * Lower-cases, trims and de-duplicates a list.
 *
 * @param {string[] | null | undefined} list - Input list.
 * @returns {string[]} Normalized list.
 */
function normalizeList(list: string[] | null | undefined): string[] {
    const result: string[] = [];
    if (!list) {
        return result;
    }
    for (let i: number = 0; i < list.length; i++) {
        const value: string = String(list[i as number] || '').trim().toLowerCase();
        if (value && result.indexOf(value) === -1) {
            result.push(value);
        }
    }
    return result;
}

/**
 * Resolves the public settings into a frozen, normalized object. Does not mutate the input.
 *
 * @param {IPasteSettingsInput} input - Settings model.
 * @returns {IResolvedPasteSettings} Resolved settings.
 * @hidden
 */
export function resolvePasteSettings(input: IPasteSettingsInput | null | undefined): IResolvedPasteSettings {
    const source: IPasteSettingsInput = input || {};


    return Object.freeze({
        prompt: source.prompt === true,
        plainText: source.plainText === true,
        keepFormat: source.keepFormat !== false,
        deniedTags: Object.freeze(normalizeList(source.deniedTags)),
        deniedAttrs: Object.freeze(normalizeList(source.deniedAttrs))

    }) as IResolvedPasteSettings;
}

/**
 * Resolves the effective paste mode. `plainText` wins over `keepFormat`; a prompt
 * choice (when present) wins over both.
 *
 * @param {IResolvedPasteSettings} settings - Resolved settings.
 * @param {PasteMode | null} [choice] - Mode chosen in the prompt.
 * @returns {PasteMode} Effective mode.
 * @hidden
 */
export function resolveMode(settings: IResolvedPasteSettings, choice?: PasteMode | null): PasteMode {
    if (choice) {
        return choice;
    }
    if (settings.plainText) {
        return 'plainText';
    }
    return settings.keepFormat ? 'keepFormat' : 'cleanFormat';
}

/** Parsed `deniedTags` entry. */
interface IDeniedTagRule {
    readonly tag: string;
    /** Element is denied only when it has all of these attributes. */
    readonly withAttrs: string[];
    /** Element is denied only when it lacks all of these attributes (`!attr`). */
    readonly withoutAttrs: string[];
}

const NAME_PATTERN: RegExp = /^[a-z][a-z0-9-]*$/;

/**
 * Parses `deniedTags` entries such as `a`, `a[href]`, `a[!href]`, `img[src,!alt]`.
 * Invalid entries are ignored (they are never used as raw selectors).
 *
 * @param {ReadonlyArray<string>} deniedTags - Normalized denied tags.
 * @returns {IDeniedTagRule[]} Rules, including grouped equivalents.
 * @hidden
 */
export function parseDeniedTags(deniedTags: ReadonlyArray<string>): IDeniedTagRule[] {
    const rules: IDeniedTagRule[] = [];
    for (let i: number = 0; i < deniedTags.length; i++) {
        const entry: string = deniedTags[i as number];
        const bracket: number = entry.indexOf('[');
        const tag: string = (bracket === -1 ? entry : entry.slice(0, bracket)).trim();
        if (!NAME_PATTERN.test(tag)) {
            continue;
        }
        const withAttrs: string[] = [];
        const withoutAttrs: string[] = [];
        if (bracket !== -1) {
            const inner: string = entry.slice(bracket + 1, entry.lastIndexOf(']') === -1 ? entry.length : entry.lastIndexOf(']'));
            const parts: string[] = inner.split(',');
            for (let p: number = 0; p < parts.length; p++) {
                const part: string = parts[p as number].trim();
                if (part.charAt(0) === '!' && NAME_PATTERN.test(part.slice(1).trim())) {
                    withoutAttrs.push(part.slice(1).trim());
                } else if (NAME_PATTERN.test(part)) {
                    withAttrs.push(part);
                }
            }
        }
        rules.push({ tag: tag, withAttrs: withAttrs, withoutAttrs: withoutAttrs });
        const group: string[] | undefined = TAG_GROUPS[tag as string];
        if (group && bracket === -1) {
            for (let g: number = 0; g < group.length; g++) {
                rules.push({ tag: group[g as number], withAttrs: [], withoutAttrs: [] });
            }
        }
    }
    return rules;
}

/**
 * Unwraps every element matching a denied-tag rule (children are kept, as in the legacy editor).
 *
 * @param {HTMLElement} root - Root element.
 * @param {IDeniedTagRule[]} rules - Parsed rules.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @returns {void}
 * @hidden
 */
export function applyDeniedTags(root: HTMLElement, rules: IDeniedTagRule[], diagnostics: IPasteDiagnostics): void {
    for (let r: number = 0; r < rules.length; r++) {
        const rule: IDeniedTagRule = rules[r as number];
        const matches: HTMLCollectionOf<Element> = root.getElementsByTagName(rule.tag);
        const snapshot: Element[] = [];
        for (let m: number = 0; m < matches.length; m++) {
            snapshot.push(matches[m as number]);
        }
        for (let m: number = snapshot.length - 1; m >= 0; m--) {
            const element: Element = snapshot[m as number];
            let denied: boolean = true;
            for (let a: number = 0; a < rule.withAttrs.length && denied; a++) {
                denied = element.hasAttribute(attrName(element, rule.withAttrs[a as number]));
            }
            for (let a: number = 0; a < rule.withoutAttrs.length && denied; a++) {
                denied = !element.hasAttribute(attrName(element, rule.withoutAttrs[a as number]));
            }
            if (denied) {
                unwrap(element);
                diagnostics.rule('deniedTag:' + rule.tag);
            }
        }
    }
}

/**
 * Maps a configured attribute name to the attribute that holds it now
 * (`style` is held in `STYLE_ALIAS` while the pipeline runs).
 *
 * @param {Element} element - Element.
 * @param {string} name - Configured attribute name.
 * @returns {string} Attribute name to query.
 */
function attrName(element: Element, name: string): string {
    return name === 'style' ? styleAttrName(element) : name;
}

/**
 * Removes denied attributes from every element.
 *
 * @param {HTMLElement} root - Root element.
 * @param {ReadonlyArray<string>} deniedAttrs - Lower-cased attribute names.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @returns {void}
 * @hidden
 */
export function applyDeniedAttributes(root: HTMLElement, deniedAttrs: ReadonlyArray<string>, diagnostics: IPasteDiagnostics): void {
    if (deniedAttrs.length === 0) {
        return;
    }
    const elements: Element[] = collectElements(root);
    for (let i: number = 0; i < elements.length; i++) {
        for (let a: number = 0; a < deniedAttrs.length; a++) {
            const name: string = attrName(elements[i as number], deniedAttrs[a as number]);
            if (elements[i as number].hasAttribute(name)) {
                elements[i as number].removeAttribute(name);
                diagnostics.rule('deniedAttr:' + deniedAttrs[a as number]);
            }
        }
    }
}

/**
 * Clean-format: keeps document structure (paragraphs, headings, lists, tables,
 * quotes, code, links, images) and semantic inline tags, removes presentational
 * styling (inline styles, spans, fonts, colours, sizes).
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteDiagnostics} diagnostics - Diagnostics sink.
 * @returns {void}
 * @hidden
 */
export function applyCleanFormat(root: HTMLElement, diagnostics: IPasteDiagnostics): void {
    const elements: Element[] = collectElements(root);
    for (let i: number = elements.length - 1; i >= 0; i--) {
        const element: Element = elements[i as number];
        const tag: string = element.tagName.toLowerCase();
        if (hasStyleAttr(element)) {
            const declarations: StyleDeclarations = readStyle(element);
            const kept: StyleDeclarations = [];
            const listStyle: string = getDeclaration(declarations, 'list-style-type');
            if (listStyle && (tag === 'ol' || tag === 'ul')) {
                kept.push(['list-style-type', listStyle]);
            }
            if (tag === 'img') {
                const display: string = getDeclaration(declarations, 'display');
                if (display) {
                    kept.push(['display', display]);
                }
            }
            writeStyle(element, kept);
        }
        if (tag === 'span' || tag === 'font') {
            unwrap(element);
        }
    }
    diagnostics.rule('mode:cleanFormat');
}
