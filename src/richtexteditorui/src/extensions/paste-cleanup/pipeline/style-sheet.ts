/**
 * Bounded CSS rule parser for clipboard style sheets.
 *
 * Office (`.xl65`, `p.MsoListParagraph`, `@list l0:level1`) and Apple (`p.p1`)
 * clipboard HTML keep formatting in `<style>` blocks that the headless security
 * sanitizer removes. Only declaration text is extracted from the raw style
 * sheet; it is later merged into inline `style` attributes of the sanitized
 * content and filtered by the style allowlist. Nothing from the style sheet is
 * ever inserted as markup.
 */

import { IStyleSheet, ITagStyleRules } from './types';
import { parseStyle, StyleDeclarations, serializeStyle, readStyle, writeStyle, getStyleAttr, setStyleAttr } from './dom-utils';

/**
 * Empty style sheet singleton.
 *
 * @hidden
 */
export const EMPTY_STYLE_SHEET: IStyleSheet = Object.freeze({ rules: {}, lists: {}, isEmpty: true }) as IStyleSheet;

/**
 * Removes CSS comments and HTML comment delimiters with a linear scan.
 *
 * @param {string} css - Style text.
 * @returns {string} Style text without comments.
 */
function stripCssComments(css: string): string {
    const parts: string[] = [];
    let cursor: number = 0;
    for (;;) {
        const open: number = css.indexOf('/*', cursor);
        if (open === -1) {
            parts.push(css.slice(cursor));
            break;
        }
        parts.push(css.slice(cursor, open));
        const close: number = css.indexOf('*/', open + 2);
        if (close === -1) {
            break;
        }
        cursor = close + 2;
    }
    return parts.join('').split('<!--').join('').split('-->').join('');
}

/**
 * Tests for `tag`, `.class` or `tag.class` selectors.
 *
 * @param {string} selector - Lower-case selector.
 * @returns {boolean} True for a supported simple selector.
 */
function isSimpleSelector(selector: string): boolean {
    if (!selector) {
        return false;
    }
    const dot: number = selector.indexOf('.');
    if (dot === -1) {
        return /^[a-z0-9]+$/.test(selector);
    }
    return /^[a-z0-9]*$/.test(selector.slice(0, dot)) && /^[a-z0-9_-]+$/.test(selector.slice(dot + 1));
}

/**
 * Parses style text into simple-selector rules and Word list (at-list) definitions.
 * Complex selectors (descendant, attribute, pseudo) are ignored. Nested blocks
 * such as `@media` are skipped. Runs in linear time over the input.
 *
 * @param {string} css - Style sheet text.
 * @returns {IStyleSheet} Parsed rules.
 * @hidden
 */
export function parseStyleSheet(css: string): IStyleSheet {
    if (!css || !css.trim()) {
        return EMPTY_STYLE_SHEET;
    }
    const text: string = stripCssComments(css);
    const rules: { [selector: string]: string } = {};
    const lists: { [key: string]: string } = {};
    let count: number = 0;
    let cursor: number = 0;
    const length: number = text.length;
    while (cursor < length) {
        const open: number = text.indexOf('{', cursor);
        if (open === -1) {
            break;
        }
        const prelude: string = text.slice(cursor, open).trim();
        // Find the matching close brace, skipping nested blocks.
        let depth: number = 1;
        let i: number = open + 1;
        while (i < length && depth > 0) {
            const ch: string = text.charAt(i);
            if (ch === '{') {
                depth++;
            } else if (ch === '}') {
                depth--;
            }
            i++;
        }
        const body: string = text.slice(open + 1, i - 1);
        cursor = i;
        if (!prelude) {
            continue;
        }
        if (prelude.charAt(0) === '@') {
            const listMatch: RegExpMatchArray | null = /^@list\s+(l[0-9]+)/i.exec(prelude);
            if (listMatch) {
                const level: RegExpMatchArray | null = /^:(level[0-9]+)/i.exec(prelude.slice(listMatch[0].length));
                lists[(listMatch[1] + (level ? ':' + level[1] : '')).toLowerCase()] = body.trim();
                count++;
            }
            continue;
        }
        const selectors: string[] = prelude.split(',');
        for (let s: number = 0; s < selectors.length; s++) {
            const selector: string = selectors[s as number].trim().toLowerCase();
            if (!isSimpleSelector(selector)) {
                continue;
            }
            rules[selector as string] = rules[selector as string] ? rules[selector as string] + ';' + body : body;
            count++;
        }
    }
    return { rules: rules, lists: lists, isEmpty: count === 0 };
}

/**
 * Word revision classes. Their rules are export-only revision marks (red strikethrough,
 * teal underline); tracked changes are applied by the Office normalizers instead.
 */
const REVISION_CLASSES: { [cls: string]: boolean } = { msoins: true, msodel: true, msochangeprop: true };

/**
 * Returns the bare tag rule allowed for `tag` by the tag-rule policy.
 *
 * @param {IStyleSheet} sheet - Parsed style sheet.
 * @param {string} tag - Lower-case tag name.
 * @param {boolean | ITagStyleRules} policy - Tag-rule policy (see `applyClassStyles`).
 * @returns {string} The rule body, or an empty string.
 */
function readTagRule(sheet: IStyleSheet, tag: string, policy: boolean | ITagStyleRules): string {
    if (!policy) {
        return '';
    }
    const rule: string = sheet.rules[tag as string] || '';
    if (!rule || policy === true) {
        return rule;
    }
    if ((policy as ITagStyleRules).tags.indexOf(tag) === -1) {
        return '';
    }
    const properties: ReadonlyArray<string> | undefined = (policy as ITagStyleRules).properties;
    if (!properties) {
        return rule;
    }
    return serializeStyle(parseStyle(rule).filter((declaration: [string, string]): boolean =>
        properties.indexOf(declaration[0]) !== -1));
}

/**
 * Merges class-based declarations into the inline style of every element that
 * carries a class. Precedence (lowest first): `tag`, `.class`, `tag.class`, inline.
 *
 * @param {Element[]} elements - Elements to process.
 * @param {IStyleSheet} sheet - Parsed style sheet.
 * @param {boolean | ITagStyleRules} includeTagRules - `true` applies every bare tag rule (`td { ... }`), an
 *   `ITagStyleRules` applies only the listed tags (and, when given, only the listed properties of them),
 *   `false` applies none.
 * @returns {number} Number of elements updated.
 * @hidden
 */
export function applyClassStyles(elements: Element[], sheet: IStyleSheet, includeTagRules: boolean | ITagStyleRules): number {
    if (sheet.isEmpty) {
        return 0;
    }
    let updated: number = 0;
    // Cells and runs repeat the same class/inline-style combinations: resolve each once.
    const memo: { [key: string]: string } = {};
    for (let i: number = 0; i < elements.length; i++) {
        const element: Element = elements[i as number];
        const className: string = element.getAttribute('class') || '';
        const tag: string = element.tagName.toLowerCase();
        const tagRule: string = readTagRule(sheet, tag, includeTagRules);
        if (!className && !tagRule) {
            continue;
        }
        const memoKey: string = tag + '|' + className + '|' + (getStyleAttr(element) || '');
        const cached: string | undefined = memo[memoKey as string];
        if (cached !== undefined) {
            if (cached) {
                setStyleAttr(element, cached);
                updated++;
            }
            continue;
        }
        const pieces: string[] = [];
        if (tagRule) {
            pieces.push(tagRule);
        }
        if (className) {
            const classes: string[] = className.toLowerCase().split(/\s+/);
            for (let c: number = 0; c < classes.length; c++) {
                const cls: string = classes[c as number];
                if (!cls || REVISION_CLASSES[cls as string]) {
                    continue;
                }
                const classRule: string = sheet.rules['.' + cls];
                const tagClassRule: string = sheet.rules[tag + '.' + cls];
                if (classRule) {
                    pieces.push(classRule);
                }
                if (tagClassRule) {
                    pieces.push(tagClassRule);
                }
            }
        }
        if (pieces.length === 0) {
            memo[memoKey as string] = '';
            continue;
        }
        const merged: StyleDeclarations = parseStyle(pieces.join(';'));
        const inline: StyleDeclarations = readStyle(element);
        const result: { [prop: string]: string } = {};
        const order: string[] = [];
        const add: (decls: StyleDeclarations) => void = (decls: StyleDeclarations): void => {
            for (let d: number = 0; d < decls.length; d++) {
                const prop: string = decls[d as number][0];
                if (result[prop as string] === undefined) {
                    order.push(prop);
                }
                result[prop as string] = decls[d as number][1];
            }
        };
        add(merged);
        add(inline);
        const finalDecls: StyleDeclarations = [];
        for (let o: number = 0; o < order.length; o++) {
            finalDecls.push([order[o as number], result[order[o as number]]]);
        }
        writeStyle(element, finalDecls);
        memo[memoKey as string] = getStyleAttr(element) || '';
        updated++;
    }
    return updated;
}

/**
 * Serializes declarations; re-exported for normalizers that build styles.
 * @hidden
 */
export { serializeStyle };
