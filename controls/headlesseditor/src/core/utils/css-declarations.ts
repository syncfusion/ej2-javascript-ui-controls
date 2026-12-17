/**
 * css-declarations.ts — small, DOM-free helpers for inline CSS text.
 *
 * Used by the extension compiler (to merge an owner's `style` with a style
 * contributed through `globalAttributes`) and by the inline styles extension
 * (to filter the CSS kept from parsed HTML).
 */

/**
 * One CSS declaration: a lower-case property name and its value.
 *
 * @hidden
 */
export interface CssDeclaration {
    /** Lower-case CSS property name, for example `border-left`. */
    readonly property: string;
    /** Declaration value as written, trimmed. */
    readonly value: string;
}

/** CSS properties that can run code in old browsers. */
const UNSAFE_PROPERTIES: readonly string[] = ['behavior', '-moz-binding'];

/** Value fragments that can run code or load script. */
const UNSAFE_VALUE_PATTERNS: readonly RegExp[] = [
    /javascript\s*:/i,
    /vbscript\s*:/i,
    /expression\s*\(/i,
    /url\s*\(\s*['"]?\s*data\s*:\s*text\/html/i
];

/**
 * Splits CSS text on `;`, ignoring separators inside parentheses or quotes
 * (for example `url("a;b")` or `rgb(0, 0, 0)`).
 *
 * @param {string} cssText - Raw CSS declaration text.
 * @returns {string[]} The raw declaration chunks.
 */
function splitDeclarations(cssText: string): string[] {
    const chunks: string[] = [];
    let depth: number = 0;
    let quote: string = '';
    let current: string = '';
    for (let index: number = 0; index < cssText.length; index++) {
        const char: string = cssText.charAt(index);
        if (quote) {
            if (char === quote) {
                quote = '';
            }
        } else if (char === '"' || char === '\'') {
            quote = char;
        } else if (char === '(') {
            depth++;
        } else if (char === ')' && depth > 0) {
            depth--;
        } else if (char === ';' && depth === 0) {
            chunks.push(current);
            current = '';
            continue;
        }
        current += char;
    }
    chunks.push(current);
    return chunks;
}

/**
 * Parses inline CSS text into declarations. Empty and malformed declarations
 * are skipped; a property that appears twice keeps its last value, as in CSS.
 *
 * @param {string | null | undefined} cssText - Inline CSS text such as an element's `style` attribute.
 * @returns {CssDeclaration[]} The parsed declarations in source order.
 * @hidden
 */
export function parseCssDeclarations(cssText: string | null | undefined): CssDeclaration[] {
    if (!cssText) {
        return [];
    }
    const result: CssDeclaration[] = [];
    const positions: Record<string, number> = {};
    for (const chunk of splitDeclarations(cssText)) {
        const colon: number = chunk.indexOf(':');
        if (colon <= 0) {
            continue;
        }
        const property: string = chunk.slice(0, colon).trim().toLowerCase();
        const value: string = chunk.slice(colon + 1).trim();
        if (!property || !value) {
            continue;
        }
        if (Object.prototype.hasOwnProperty.call(positions, property)) {
            result[positions[`${property}`]] = { property, value };
        } else {
            positions[`${property}`] = result.length;
            result.push({ property, value });
        }
    }
    return result;
}

/**
 * Serializes declarations back to inline CSS text (`a: 1; b: 2`).
 *
 * @param {ReadonlyArray<CssDeclaration>} declarations - Declarations to serialize.
 * @returns {string} The CSS text, or an empty string when there are no declarations.
 * @hidden
 */
export function serializeCssDeclarations(declarations: readonly CssDeclaration[]): string {
    return declarations
        .map((declaration: CssDeclaration): string => `${declaration.property}: ${declaration.value}`)
        .join('; ');
}

/**
 * Returns `true` when a declaration could run script (`expression()`,
 * `javascript:` URLs, `behavior`, `-moz-binding` and similar).
 *
 * @param {CssDeclaration} declaration - Declaration to test.
 * @returns {boolean} True when the declaration must be dropped.
 * @hidden
 */
export function isUnsafeCssDeclaration(declaration: CssDeclaration): boolean {
    if (UNSAFE_PROPERTIES.indexOf(declaration.property) !== -1) {
        return true;
    }
    return UNSAFE_VALUE_PATTERNS.some((pattern: RegExp): boolean => pattern.test(declaration.value));
}

/**
 * Merges two inline CSS texts. Every declaration of `primary` is kept;
 * a declaration of `secondary` is appended only when `primary` does not set
 * the same property, so `primary` wins on conflicts.
 *
 * @param {string | null | undefined} primary - CSS that takes precedence (for example the owner's style).
 * @param {string | null | undefined} secondary - CSS appended after it (for example preserved inline styles).
 * @returns {string} The merged CSS text, or an empty string when both are empty.
 * @hidden
 */
export function mergeCssText(primary: string | null | undefined, secondary: string | null | undefined): string {
    const first: CssDeclaration[] = parseCssDeclarations(primary);
    const seen: Record<string, boolean> = {};
    first.forEach((declaration: CssDeclaration): void => {
        seen[declaration.property] = true;
    });
    const rest: CssDeclaration[] = parseCssDeclarations(secondary)
        .filter((declaration: CssDeclaration): boolean => !seen[declaration.property]);
    return serializeCssDeclarations(first.concat(rest));
}

/**
 * Merges DOM attribute bags. Values from `extra` replace those in `base`,
 * except `style`, which is merged with {@link mergeCssText} so the base
 * declarations win.
 *
 * @param {Object} base - Attributes produced by the owning DOM spec.
 * @param {Record<string, string>} extra - Attributes contributed on top of them.
 * @returns {Object} The merged attribute bag.
 * @hidden
 */
export function mergeDomAttributes(base: Record<string, unknown>, extra: Record<string, string>): Record<string, unknown> {
    const merged: Record<string, unknown> = {};
    Object.keys(base).forEach((name: string): void => {
        merged[`${name}`] = base[`${name}`];
    });
    Object.keys(extra).forEach((name: string): void => {
        merged[`${name}`] = name === 'style' && typeof base['style'] === 'string' && base['style']
            ? mergeCssText(base['style'] as string, extra['style'])
            : extra[`${name}`];
    });
    return merged;
}

/** One side of a resolved border. */
export interface BorderSide {
    width?: string;
    style?: string;
    color?: string;
}

/** Border sides in CSS order. */
const BORDER_SIDES: ReadonlyArray<string> = ['top', 'right', 'bottom', 'left'];

const BORDER_STYLE_KEYWORDS: RegExp = /^(none|hidden|dotted|dashed|solid|double|groove|ridge|inset|outset)$/i;

const BORDER_WIDTH_VALUE: RegExp = /^(thin|medium|thick|0|[0-9]*\.?[0-9]+(px|pt|pc|em|rem|ex|ch|cm|mm|in|q|vw|vh)?)$/i;

/** CSS system colours that Office writes for its default border and text colour. */
const SYSTEM_COLORS: Readonly<Record<string, string>> = {
    windowtext: '#000000', buttontext: '#000000', captiontext: '#000000', infotext: '#000000',
    window: '#ffffff', buttonface: '#f0f0f0', canvastext: '#000000', canvas: '#ffffff'
};

/**
 * Splits a CSS value on whitespace outside parentheses (`1px solid rgb(0, 0, 0)`).
 *
 * @param {string} value - CSS value.
 * @returns {string[]} Tokens.
 */
function splitCssValue(value: string): string[] {
    const tokens: string[] = [];
    let depth: number = 0;
    let current: string = '';
    for (let i: number = 0; i < value.length; i++) {
        const ch: string = value.charAt(i);
        if (ch === '(') {
            depth++;
        } else if (ch === ')') {
            depth = Math.max(0, depth - 1);
        }
        if (/\s/.test(ch) && depth === 0) {
            if (current) {
                tokens.push(current);
            }
            current = '';
        } else {
            current += ch;
        }
    }
    if (current) {
        tokens.push(current);
    }
    return tokens;
}

/**
 * Normalizes a border colour token (system colours become hex).
 *
 * @param {string} token - Colour token.
 * @returns {string} Colour.
 */
function normalizeBorderColor(token: string): string {
    const mapped: string | undefined = SYSTEM_COLORS[token.toLowerCase()];
    return mapped ? mapped : token;
}

/**
 * Normalizes a border width token: point widths (Word, Outlook, Google Docs) become
 * pixels, so `1.0pt` is stored and edited as `1.33px`.
 *
 * @param {string} token - Width token.
 * @returns {string} Width.
 */
function normalizeBorderWidth(token: string): string {
    const match: RegExpMatchArray | null = /^(\d*\.?\d+)pt$/i.exec(token.trim());
    if (!match) {
        return token.trim();
    }
    const px: number = Math.round(parseFloat(match[1]) * 4 / 3 * 100) / 100;
    return `${px}px`;
}

/**
 * Normalizes one border part (`width`, `style` or `color`) value.
 *
 * @param {string} part - Part name.
 * @param {string} value - Value.
 * @returns {string} Normalized value.
 */
function normalizeBorderPart(part: string, value: string): string {
    if (part === 'color') {
        return normalizeBorderColor(value.trim());
    }
    return part === 'width' ? normalizeBorderWidth(value) : value.trim().toLowerCase();
}

/**
 * Parses a `border` / `border-<side>` shorthand value. Tokens may appear in any order.
 *
 * @param {string} value - Shorthand value.
 * @returns {BorderSide} The width, style and colour it sets.
 * @hidden
 */
export function parseBorderShorthand(value: string): BorderSide {
    const side: BorderSide = {};
    const tokens: string[] = splitCssValue(value.replace(/!important/i, '').trim());
    for (let i: number = 0; i < tokens.length; i++) {
        const token: string = tokens[i as number];
        if (BORDER_STYLE_KEYWORDS.test(token)) {
            side.style = token.toLowerCase();
        } else if (BORDER_WIDTH_VALUE.test(token)) {
            side.width = token.toLowerCase() === '0' ? '0px' : normalizeBorderWidth(token);
        } else {
            side.color = normalizeBorderColor(token);
        }
    }
    if (side.style === 'none' || side.style === 'hidden') {
        side.width = side.width || '0px';
    }
    return side;
}

/**
 * Expands a 1-4 value list (`border-width: 1px 2px`) to the four sides.
 *
 * @param {string} value - Value list.
 * @returns {string[]} Top, right, bottom, left.
 */
function expandBoxValues(value: string): string[] {
    const tokens: string[] = splitCssValue(value.replace(/!important/i, '').trim());
    const top: string = tokens[0];
    const right: string = tokens.length > 1 ? tokens[1] : top;
    const bottom: string = tokens.length > 2 ? tokens[2] : top;
    const left: string = tokens.length > 3 ? tokens[3] : right;
    return [top, right, bottom, left];
}

/**
 * Resolves the border of an element from its `style` attribute: `border`, `border-<side>`,
 * `border-width|style|color` (1-4 values) and `border-<side>-<part>`, applied in order.
 *
 * @param {string} cssText - Style attribute value.
 * @returns {Record<string, BorderSide> | null} The four sides, or `null` when no border is declared.
 * @hidden
 */
export function resolveBorderSides(cssText: string | null | undefined): Record<string, BorderSide> | null {
    const declarations: CssDeclaration[] = parseCssDeclarations(cssText);
    const sides: Record<string, BorderSide> = { top: {}, right: {}, bottom: {}, left: {} };
    let found: boolean = false;
    for (let i: number = 0; i < declarations.length; i++) {
        const property: string = declarations[i as number].property;
        const value: string = declarations[i as number].value;
        if (property.indexOf('border') !== 0 || property === 'border-collapse' || property === 'border-spacing' ||
            property.indexOf('radius') !== -1 || property.indexOf('image') !== -1) {
            continue;
        }
        found = true;
        if (property === 'border') {
            const parsed: BorderSide = parseBorderShorthand(value);
            BORDER_SIDES.forEach((name: string): void => {
                sides[`${name}`] = { width: parsed.width, style: parsed.style, color: parsed.color };
            });
            continue;
        }
        const part: RegExpMatchArray | null = /^border-(width|style|color)$/.exec(property);
        if (part) {
            const values: string[] = expandBoxValues(value);
            BORDER_SIDES.forEach((name: string, index: number): void => {
                (sides[`${name}`] as Record<string, string>)[part[1]] = normalizeBorderPart(part[1], values[index as number]);
            });
            continue;
        }
        const sideMatch: RegExpMatchArray | null = /^border-(top|right|bottom|left)(?:-(width|style|color))?$/.exec(property);
        if (!sideMatch) {
            continue;
        }
        if (!sideMatch[2]) {
            const parsed: BorderSide = parseBorderShorthand(value);
            sides[sideMatch[1]] = { width: parsed.width, style: parsed.style, color: parsed.color };
        } else {
            (sides[sideMatch[1]] as Record<string, string>)[sideMatch[2]] = normalizeBorderPart(sideMatch[2], value);
        }
    }
    return found ? sides : null;
}

/**
 * Returns the most common border of the four sides (ties: the first side in CSS order).
 * Used for the uniform table and cell border attributes; sides that differ are kept as
 * inline styles by the inline styles extension.
 *
 * @param {string} cssText - Style attribute value.
 * @returns {BorderSide | null} The dominant side, or `null` when no border is declared.
 * @hidden
 */
export function resolveUniformBorder(cssText: string | null | undefined): BorderSide | null {
    const sides: Record<string, BorderSide> | null = resolveBorderSides(cssText);
    if (!sides) {
        return null;
    }
    const counts: Record<string, number> = {};
    let best: BorderSide | null = null;
    let bestCount: number = 0;
    BORDER_SIDES.forEach((name: string): void => {
        const side: BorderSide = sides[`${name}`];
        if (!side.width && !side.style && !side.color) {
            return;
        }
        const key: string = [side.width || '', side.style || '', (side.color || '').toLowerCase()].join('|');
        counts[`${key}`] = (counts[`${key}`] || 0) + 1;
        if (counts[`${key}`] > bestCount) {
            best = side;
            bestCount = counts[`${key}`];
        }
    });
    return best;
}

/**
 * True when a per-side border declaration sets exactly the given uniform border, so a
 * kept copy of it would only duplicate (and later override) the owner's attributes.
 *
 * @param {string} property - Lower-case property (`border-left`, `border-top-color`, ...).
 * @param {string} value - Declaration value.
 * @param {BorderSide} uniform - Owner's uniform border.
 * @returns {boolean} True when the declaration matches the uniform border.
 * @hidden
 */
export function isUniformBorderSide(property: string, value: string, uniform: BorderSide): boolean {
    const match: RegExpMatchArray | null = /^border-(top|right|bottom|left)(?:-(width|style|color))?$/.exec(property);
    if (!match) {
        return false;
    }
    const same: (a?: string, b?: string) => boolean = (a?: string, b?: string): boolean =>
        (a || '').toLowerCase() === (b || '').toLowerCase();
    if (match[2]) {
        const expected: string | undefined = (uniform as Record<string, string | undefined>)[match[2]];
        const actual: string = normalizeBorderPart(match[2], value);
        return !!expected && same(actual, expected);
    }
    const side: BorderSide = parseBorderShorthand(value);
    return same(side.width, uniform.width) && same(side.style, uniform.style) && same(side.color, uniform.color);
}


/**
 * Reads a dimension from an element.
 *
 * @param {Element} element - Element to read.
 * @param {string} property - `width` or `height`.
 * @returns {number | null} The size, or null when none is specified.
 * @hidden
 */
export function readElementDimension(element: Element, property: 'width' | 'height'): number | null {
    // Parse all CSS declarations from the element's inline style attribute.
    // Example: style="width: 300px; height: 200px"
    const declarations: CssDeclaration[] = parseCssDeclarations(element.getAttribute('style'));
    // Find the declaration matching the requested property (width or height).
    const fromStyle: CssDeclaration | undefined = declarations.filter(
        (declaration: CssDeclaration): boolean => declaration.property === property
    )[0];
    // Check the dimension value from the inline style first.
    // If it is not specified, use the value from the HTML attribute.
    const candidates: (string | null)[] = [fromStyle ? fromStyle.value : null, element.getAttribute(property)];
    // Examine each candidate value until a valid dimension is found.
    for (const candidate of candidates) {
        // Normalize the value:
        // - Trim whitespace.
        // - Convert to lowercase.
        // - Remove the optional "px" suffix.
        // Example: "300px" -> "300"
        const text: string = candidate ? candidate.trim().toLowerCase().replace(/px$/, '') : '';
        // Convert the normalized value to a number.
        const size: number = Number(text);
        // Accept only valid non-negative numeric values.
        // Reject:
        // - Empty values
        // - NaN
        // - Negative numbers
        // - Scientific notation (e.g., "1e3")
        // - Unsupported units that leave trailing characters
        if (text !== '' && isFinite(size) && size >= 0 && text.indexOf('e') === -1 && text.indexOf('x') === -1) {
            return size;
        }
    }
    // No valid dimension found in either style or attribute.
    return null;
}
