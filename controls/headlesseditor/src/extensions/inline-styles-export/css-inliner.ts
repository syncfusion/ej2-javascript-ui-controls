/**
 * css-inliner.ts — writes stylesheet declarations into `style` attributes.
 *
 * The browser does the heavy lifting: it parses the CSS, matches selectors
 * (`querySelectorAll`) and merges declarations (`style.setProperty`). The only
 * logic kept here is the part the CSSOM does not expose: selector specificity
 * and the order in which matching declarations are applied.
 *
 * Everything happens in a detached, inert document. The live document, the
 * editor view and `getComputedStyle` are never used.
 */

import { isUnsafeCssDeclaration, parseCssDeclarations } from '../../core/utils/css-declarations';
import { EDITOR_THEME_CONSTANTS, EditorThemeConstants } from '../../core/utils/theme-constants';

/** Class of the element that every Theme Studio content selector is nested under. */
const WRAPPER_CLASS: string = 'e-headless-editor';

/** Class of ProseMirror's content element, the first child of the wrapper. */
const CONTENT_CLASS: string = 'ProseMirror';

/** Selectors of the Theme Studio rule whose `content` is the theme key (`$theme`). */
const THEME_MARKER_SELECTORS: string[] = ['.e-headless-editor::after', '.e-headless-editor:after'];

/** Selector specificity as `[ids, classes/attributes/pseudo-classes, types/pseudo-elements]`. */
export type Specificity = number[];

/** One declaration collected from a matching style rule. */
interface Candidate {
    property: string;
    value: string;
    important: boolean;
    specificity: Specificity;
    order: number;
}

/** Result of removing one kind of token from a selector. */
interface StripResult {
    count: number;
    rest: string;
}

/** A declaration ready to be written with `setProperty`. */
interface Declaration {
    property: string;
    value: string;
    important: boolean;
}

/** `:root` has no element inside the wrapper; it maps to the wrapper, which has the same specificity as a class. */
const ROOT_PATTERN: RegExp = /:root\b/g;
const FUNCTIONAL_PSEUDO_PATTERN: RegExp = /^:([\w-]+)\(/;
const PSEUDO_ELEMENT_PATTERN: RegExp = /::[\w-]+|:(?:before|after|first-line|first-letter)\b/g;
const PSEUDO_CLASS_PATTERN: RegExp = /:[\w-]+/g;
const ID_PATTERN: RegExp = /#[\w-]+/g;
const CLASS_PATTERN: RegExp = /\.[\w-]+/g;
const TYPE_PATTERN: RegExp = /^[a-zA-Z][\w-]*$/;
const MATCHES_ANY: string[] = ['not', 'is', 'matches', 'any', '-webkit-any', '-moz-any', 'has'];

/**
 * Splits a selector list at top-level commas, ignoring commas inside
 * parentheses, brackets and quotes.
 *
 * @param {string} selectorText - A selector list such as `h1, p:not(.a, .b)`.
 * @returns {string[]} The trimmed, non-empty selectors.
 */
export function splitSelectorList(selectorText: string): string[] {
    const parts: string[] = [];
    let depth: number = 0;
    let quote: string = '';
    let start: number = 0;
    for (let i: number = 0; i < selectorText.length; i++) {
        const ch: string = selectorText.charAt(i);
        if (quote) {
            if (ch === '\\') {
                i++;
            } else if (ch === quote) {
                quote = '';
            }
        } else if (ch === '"' || ch === '\'') {
            quote = ch;
        } else if (ch === '(' || ch === '[') {
            depth++;
        } else if (ch === ')' || ch === ']') {
            depth--;
        } else if (ch === ',' && depth === 0) {
            parts.push(selectorText.slice(start, i));
            start = i + 1;
        }
    }
    parts.push(selectorText.slice(start));
    return parts.map((part: string): string => part.trim()).filter((part: string): boolean => part.length > 0);
}

/**
 * Compares two specificities.
 *
 * @param {Specificity} left - First specificity.
 * @param {Specificity} right - Second specificity.
 * @returns {number} Negative when `left` is lower, positive when higher, 0 when equal.
 */
function compareSpecificity(left: Specificity, right: Specificity): number {
    for (let i: number = 0; i < 3; i++) {
        if (left[i as number] !== right[i as number]) {
            return left[i as number] - right[i as number];
        }
    }
    return 0;
}

/**
 * Finds the index of the parenthesis that closes the one opened just before `from`.
 *
 * @param {string} text - Text to scan.
 * @param {number} from - Index right after the opening parenthesis.
 * @returns {number} Index of the closing parenthesis, or the text length when unbalanced.
 */
function findClosingParen(text: string, from: number): number {
    let depth: number = 1;
    for (let i: number = from; i < text.length; i++) {
        const ch: string = text.charAt(i);
        if (ch === '(') {
            depth++;
        } else if (ch === ')') {
            depth--;
            if (depth === 0) {
                return i;
            }
        }
    }
    return text.length;
}

/**
 * Counts regex matches in `text` and returns the text with them removed.
 *
 * @param {string} text - Text to scan.
 * @param {RegExp} pattern - Global pattern to count.
 * @returns {StripResult} The match count and the remaining text.
 */
function stripAndCount(text: string, pattern: RegExp): StripResult {
    let count: number = 0;
    const rest: string = text.replace(pattern, (): string => {
        count++;
        return ' ';
    });
    return { count, rest };
}

/**
 * Removes attribute selectors (`[a="b]"]`) from a selector, counting them.
 *
 * @param {string} selector - Selector text.
 * @returns {StripResult} The attribute count and the selector without them.
 */
function stripAttributes(selector: string): StripResult {
    let count: number = 0;
    let rest: string = '';
    let quote: string = '';
    let inside: boolean = false;
    for (let i: number = 0; i < selector.length; i++) {
        const ch: string = selector.charAt(i);
        if (!inside) {
            if (ch === '[') {
                inside = true;
                count++;
            } else {
                rest += ch;
            }
        } else if (quote) {
            quote = ch === quote ? '' : quote;
        } else if (ch === '"' || ch === '\'') {
            quote = ch;
        } else if (ch === ']') {
            inside = false;
        }
    }
    return { count, rest };
}

/**
 * Computes the specificity of one complex selector (no top-level commas).
 * `:not()`, `:is()`, `:has()` and friends take their most specific argument;
 * `:where()` counts as nothing.
 *
 * @param {string} selector - A single selector such as `.e-headless-editor h1`.
 * @returns {Specificity} `[ids, classes, types]`.
 */
export function computeSpecificity(selector: string): Specificity {
    let ids: number = 0;
    let classes: number = 0;
    let types: number = 0;
    const withoutAttributes: StripResult = stripAttributes(selector);
    classes += withoutAttributes.count;
    const text: string = withoutAttributes.rest;
    let rest: string = '';
    let i: number = 0;
    while (i < text.length) {
        const functional: RegExpExecArray | null = text.charAt(i) === ':' && text.charAt(i + 1) !== ':'
            ? FUNCTIONAL_PSEUDO_PATTERN.exec(text.slice(i)) : null;
        if (!functional) {
            rest += text.charAt(i);
            i++;
        } else {
            const name: string = functional[1].toLowerCase();
            const argStart: number = i + functional[0].length;
            const argEnd: number = findClosingParen(text, argStart);
            if (MATCHES_ANY.indexOf(name) !== -1) {
                let widest: Specificity = [0, 0, 0];
                splitSelectorList(text.slice(argStart, argEnd)).forEach((arg: string): void => {
                    const current: Specificity = computeSpecificity(arg);
                    widest = compareSpecificity(current, widest) > 0 ? current : widest;
                });
                ids += widest[0];
                classes += widest[1];
                types += widest[2];
            } else if (name !== 'where') {
                classes++;
            }
            i = argEnd + 1;
        }
    }
    const pseudoElements: StripResult = stripAndCount(rest, PSEUDO_ELEMENT_PATTERN);
    types += pseudoElements.count;
    const pseudoClasses: StripResult = stripAndCount(pseudoElements.rest, PSEUDO_CLASS_PATTERN);
    classes += pseudoClasses.count;
    const idMatches: StripResult = stripAndCount(pseudoClasses.rest, ID_PATTERN);
    ids += idMatches.count;
    const classMatches: StripResult = stripAndCount(idMatches.rest, CLASS_PATTERN);
    classes += classMatches.count;
    classMatches.rest.split(/[\s>+~]+/).forEach((token: string): void => {
        if (TYPE_PATTERN.test(token)) {
            types++;
        }
    });
    return [ids, classes, types];
}

/**
 * Orders candidates by specificity, then source order.
 *
 * @param {Candidate} left - First candidate.
 * @param {Candidate} right - Second candidate.
 * @returns {number} Sort comparison result.
 */
function compareCandidates(left: Candidate, right: Candidate): number {
    return compareSpecificity(left.specificity, right.specificity) || left.order - right.order;
}

/** Custom property values by name. */
type CustomProperties = Record<string, string>;

/** Resolves a custom property name: its value, `null` when invalid (cycle, unresolved), `undefined` when not defined. */
type VariableLookup = (name: string, stack: string[]) => string | null | undefined;

/**
 * Reads the declarations of a style block. Shorthands that contain `var()` have no
 * longhand values in the CSSOM (they are empty), so they are read from the serialized text.
 *
 * @param {CSSStyleDeclaration} style - A rule or element style block.
 * @returns {Declaration[]} The declarations, without unsafe ones.
 */
function readDeclarations(style: CSSStyleDeclaration): Declaration[] {
    const declarations: Declaration[] = [];
    const seen: string[] = [];
    for (let i: number = 0; i < style.length; i++) {
        const property: string = style[i as number];
        seen.push(property);
        const value: string = style.getPropertyValue(property);
        if (value !== '') {
            declarations.push({ property, value, important: style.getPropertyPriority(property) === 'important' });
        }
    }
    parseCssDeclarations(style.cssText).forEach((declaration: { property: string; value: string }): void => {
        if (seen.indexOf(declaration.property) === -1 && declaration.value.indexOf('var(') !== -1) {
            declarations.push({
                property: declaration.property,
                value: style.getPropertyValue(declaration.property),
                important: style.getPropertyPriority(declaration.property) === 'important'
            });
        }
    });
    return declarations.filter((declaration: Declaration): boolean => {
        return declaration.value !== '' && !isUnsafeCssDeclaration({ property: declaration.property.toLowerCase(), value: declaration.value });
    });
}

/**
 * Replaces every `var(--name, fallback)` in a value. Nested references and
 * fallbacks are resolved recursively.
 *
 * @param {string} value - A declaration value.
 * @param {VariableLookup} lookup - Resolves custom property names.
 * @param {string[]} stack - Names being resolved, used to detect cycles.
 * @returns {string | null} The value without `var()`, or `null` when a reference cannot be resolved.
 */
function resolveVariables(value: string, lookup: VariableLookup, stack: string[]): string | null {
    let result: string = '';
    let index: number = 0;
    for (;;) {
        const start: number = value.indexOf('var(', index);
        if (start === -1) {
            return result + value.slice(index);
        }
        const end: number = findClosingParen(value, start + 4);
        if (end === value.length) {
            return null;
        }
        const args: string = value.slice(start + 4, end);
        const comma: number = args.indexOf(',');
        const name: string = (comma === -1 ? args : args.slice(0, comma)).trim();
        const fallback: string | undefined = comma === -1 ? undefined : args.slice(comma + 1).trim();
        let replacement: string | null | undefined = lookup(name, stack);
        if ((replacement === undefined || replacement === null) && fallback !== undefined) {
            replacement = resolveVariables(fallback, lookup, stack);
        }
        if (replacement === undefined || replacement === null) {
            return null;
        }
        result += value.slice(index, start) + replacement;
        index = end + 1;
    }
}

/**
 * Collects the declarations of every style rule that matches an element.
 *
 * @param {Document} doc - The inert document holding the wrapper.
 * @param {string[]} cssTexts - CSS texts, lowest priority first.
 * @returns {Map<Element, Candidate[]>} Candidates per matched element.
 */
function collectCandidates(doc: Document, cssTexts: string[]): Map<Element, Candidate[]> {
    const matched: Map<Element, Candidate[]> = new Map<Element, Candidate[]>();
    let order: number = 0;
    cssTexts.forEach((cssText: string): void => {
        const styleElement: HTMLStyleElement = doc.createElement('style');
        styleElement.textContent = cssText;
        doc.head.appendChild(styleElement);
        const rules: CSSRuleList = styleElement.sheet ? (styleElement.sheet as CSSStyleSheet).cssRules : ([] as unknown as CSSRuleList);
        for (let r: number = 0; r < rules.length; r++) {
            const rule: CSSRule = rules[r as number];
            if (!(rule instanceof CSSStyleRule)) {
                continue;
            }
            order++;
            const declarations: Candidate[] = readDeclarations(rule.style).map((declaration: Declaration): Candidate => {
                return { ...declaration, order, specificity: [0, 0, 0] };
            });
            splitSelectorList(rule.selectorText.replace(ROOT_PATTERN, '.' + WRAPPER_CLASS)).forEach((selector: string): void => {
                let elements: NodeListOf<Element>;
                try {
                    elements = doc.body.querySelectorAll(selector);
                } catch {
                    return;
                }
                const specificity: Specificity = computeSpecificity(selector);
                for (let e: number = 0; e < elements.length; e++) {
                    const list: Candidate[] = matched.get(elements[e as number]) || [];
                    declarations.forEach((declaration: Candidate): void => {
                        list.push({ ...declaration, specificity });
                    });
                    matched.set(elements[e as number], list);
                }
            });
        }
    });
    return matched;
}

/**
 * Applies declarations to an element's inline style.
 *
 * @param {HTMLElement} element - Target element.
 * @param {Declaration[]} declarations - Declarations in apply order.
 * @returns {void}
 */
function applyDeclarations(
    element: HTMLElement,
    declarations: Declaration[]
): void {
    declarations.forEach((declaration: Declaration): void => {
        element.style.setProperty(declaration.property, declaration.value, declaration.important ? 'important' : '');
    });
}

/**
 * Reads the theme key from the `.e-headless-editor::after { content: "<key>" }` rule that the Theme Studio
 * content stylesheets emit, and returns that theme's original values. The last such rule wins. When the supplied
 * CSS names no known theme, the `::after` content of the editor's own root element is used instead, so each
 * editor instance can resolve its own theme.
 *
 * @param {Document} doc - The inert document used to parse the stylesheets.
 * @param {string[]} cssTexts - CSS texts, lowest priority first.
 * @param {Element} [editorElement] - The mounted editor root, used only when the CSS has no known theme.
 * @returns {EditorThemeConstants | undefined} The values of the detected theme, if the marker names one.
 */
function detectEditorTheme(doc: Document, cssTexts: string[], editorElement?: Element): EditorThemeConstants | undefined {
    let key: string = '';
    cssTexts.forEach((cssText: string): void => {
        const styleElement: HTMLStyleElement = doc.createElement('style');
        styleElement.textContent = cssText;
        doc.head.appendChild(styleElement);
        const rules: CSSRuleList = styleElement.sheet ? (styleElement.sheet as CSSStyleSheet).cssRules : ([] as unknown as CSSRuleList);
        for (let r: number = 0; r < rules.length; r++) {
            const rule: CSSRule = rules[r as number];
            if (!(rule instanceof CSSStyleRule)) {
                continue;
            }
            const isMarker: boolean = splitSelectorList(rule.selectorText).some((selector: string): boolean => {
                return THEME_MARKER_SELECTORS.indexOf(selector) !== -1;
            });
            const content: string = rule.style.getPropertyValue('content').replace(/['"]+/g, '');
            if (isMarker && content !== '') {
                key = content;
            }
        }
    });
    if (!Object.prototype.hasOwnProperty.call(EDITOR_THEME_CONSTANTS, key) && editorElement && typeof window !== 'undefined') {
        key = window.getComputedStyle(editorElement, '::after').getPropertyValue('content').replace(/['"]+/g, '').trim();
    }
    return Object.prototype.hasOwnProperty.call(EDITOR_THEME_CONSTANTS, key) ? EDITOR_THEME_CONSTANTS[key as string] : undefined;
}

/**
 * Writes the matching declarations of the given CSS texts into `style`
 * attributes of `html`, inside the `.e-headless-editor > .ProseMirror`
 * wrapper the Theme Studio selectors expect.
 *
 * Cascade per element: stylesheet normal declarations (by specificity, then
 * order) < existing inline styles < stylesheet `!important` < inline `!important`.
 * Elements no rule matches keep their markup untouched.
 *
 * @param {string} html - Content HTML, normally the output of `getHtml()`.
 * @param {string[]} cssTexts - CSS texts, lowest priority first.
 * @param {Element} [editorElement] - Mounted editor root; its `::after` content names the theme when the CSS does not.
 * @returns {string} The wrapper's HTML with styles inlined.
 */
export function inlineStyles(html: string, cssTexts: string[], editorElement?: Element): string {
    const doc: Document = document.implementation.createHTMLDocument('');
    const wrapper: HTMLElement = doc.createElement('div');
    wrapper.className = WRAPPER_CLASS;
    const content: HTMLElement = doc.createElement('div');
    content.className = CONTENT_CLASS;
    content.innerHTML = html;
    wrapper.appendChild(content);
    doc.body.appendChild(wrapper);

    const matched: Map<Element, Candidate[]> = collectCandidates(doc, cssTexts);
    // Theme values are the outermost scope: every explicit declaration on the wrapper or below overrides them.
    const themeScope: CustomProperties = detectEditorTheme(doc, cssTexts, editorElement) || {};
    const scopes: Map<Element, CustomProperties> = new Map<Element, CustomProperties>();
    const elements: HTMLElement[] = [wrapper];
    const descendants: NodeListOf<Element> = wrapper.querySelectorAll('*');
    for (let i: number = 0; i < descendants.length; i++) {
        elements.push(descendants[i as number] as HTMLElement);
    }
    // Document order: a parent's custom properties are resolved before its children inherit them.
    elements.forEach((target: HTMLElement): void => {
        const parentScope: CustomProperties = (target.parentElement && scopes.get(target.parentElement)) || themeScope;
        const inline: Declaration[] = readDeclarations(target.style);
        const sorted: Candidate[] = (matched.get(target) || []).sort(compareCandidates);
        const normal: Declaration[] = sorted.filter((c: Candidate): boolean => !c.important)
            .concat(inline.filter((c: Declaration): boolean => !c.important) as Candidate[]);
        const important: Declaration[] = sorted.filter((c: Candidate): boolean => c.important)
            .concat(inline.filter((c: Declaration): boolean => c.important) as Candidate[]);
        const ordered: Declaration[] = normal.concat(important);
        const own: CustomProperties = {};
        ordered.forEach((declaration: Declaration): void => {
            if (declaration.property.indexOf('--') === 0) {
                own[declaration.property] = declaration.value;
            }
        });
        const usesVariables: boolean = ordered.some((declaration: Declaration): boolean => declaration.value.indexOf('var(') !== -1);
        const hasOwn: boolean = Object.keys(own).length > 0;
        const cache: Record<string, string | null> = {};
        const lookup: VariableLookup = (name: string, stack: string[]): string | null | undefined => {
            if (!Object.prototype.hasOwnProperty.call(own, name)) {
                return parentScope[name as string];
            }
            if (stack.indexOf(name) !== -1) {
                return null;
            }
            if (!Object.prototype.hasOwnProperty.call(cache, name)) {
                cache[name as string] = resolveVariables(own[name as string], lookup, stack.concat(name));
            }
            return cache[name as string];
        };
        const scope: CustomProperties = hasOwn ? { ...parentScope } : parentScope;
        Object.keys(own).forEach((name: string): void => {
            const resolved: string | null | undefined = lookup(name, []);
            if (typeof resolved === 'string') {
                scope[name as string] = resolved;
            } else {
                delete scope[name as string];
            }
        });
        scopes.set(target, scope);
        if (!matched.has(target) && !usesVariables) {
            return;
        }
        const resolve: (declarations: Declaration[]) => Declaration[] = (declarations: Declaration[]): Declaration[] => {
            const resolved: Declaration[] = [];
            declarations.forEach((declaration: Declaration): void => {
                if (declaration.value.indexOf('var(') === -1) {
                    resolved.push(declaration);
                    return;
                }
                const value: string | null = resolveVariables(declaration.value, lookup, []);
                if (value !== null) {
                    resolved.push({ property: declaration.property, value, important: declaration.important });
                }
            });
            return resolved;
        };
        target.removeAttribute('style');
        applyDeclarations(target, resolve(normal));
        applyDeclarations(target, resolve(important));
    });
    return wrapper.outerHTML;
}
