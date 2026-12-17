/**
 * Shared building blocks for block-level line height.
 *
 * Text blocks that support line height (paragraph, heading) share:
 *
 *   1. A `lineHeight: string | null` node attribute. `null` means the block
 *      uses the editor's inherited / computed line height.
 *   2. Positive unitless CSS multipliers.
 *   3. A `toDOM` helper that merges `line-height: <value>` onto an existing
 *      HTML attribute bag without dropping other inline styles.
 *
 * This module is the single source of truth for all three. Block extensions
 * import `lineHeightAttribute` and `mergeLineHeightStyle`. Commands import
 * `isLineHeight` / `normalizeLineHeight` so validation stays in one place.
 */

import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';

/**
 * Common unitless line-height presets.
 *
 * The line-height API also accepts other positive unitless multipliers.
 *
 * @hidden
 */
export const LINE_HEIGHT_VALUES: readonly ['1', '1.15', '1.5', '2', '2.5', '3'] = [
    '1',
    '1.15',
    '1.5',
    '2',
    '2.5',
    '3'
] as const;

/**
 * A supported line-height preset.
 *
 * @hidden
 */
export type LineHeightValue = typeof LINE_HEIGHT_VALUES[number];

/**
 * The `lineHeight` node attribute, shared by every line-height-capable block.
 *
 * `default: null` matches `align`: absence means "no explicit formatting",
 * which both HTML serialization and `unsetLineHeight` treat as a no-op.
 */
export const lineHeightAttribute: AttributeDefinition = {
    name: 'lineHeight',
    type: 'string',
    default: null,
    // Left out of the document JSON while it is `null`.
    omitWhenDefault: true
};

/**
 * Checks whether a value is a positive unitless line-height multiplier.
 *
 * @param {unknown} value Candidate value (command payload or node attribute).
 * @returns {boolean} `true` when `value` is a positive unitless decimal.
 * @hidden
 */
export function isLineHeight(value: unknown): boolean {
    if (typeof value !== 'string') {
        return false;
    }
    const normalized: string = value.trim();
    if (normalized.length === 0) {
        return false;
    }

    let hasDigit: boolean = false;
    let hasDecimalPoint: boolean = false;
    for (let index: number = 0; index < normalized.length; index++) {
        const character: string = normalized.charAt(index);
        if (character >= '0' && character <= '9') {
            hasDigit = true;
        } else if (character === '.' && !hasDecimalPoint) {
            hasDecimalPoint = true;
        } else {
            return false;
        }
    }
    if (!hasDigit) {
        return false;
    }

    const multiplier: number = Number(normalized);
    return Number.isFinite(multiplier) && multiplier > 0;
}

/**
 * Normalizes a line-height candidate to a positive unitless multiplier, or `null`.
 *
 * Trims surrounding whitespace while preserving the supplied decimal text.
 * Values with units, keywords, malformed numbers, zero, or negative values
 * are rejected.
 *
 * @param {unknown} value Candidate value.
 * @returns {string | null} The normalized multiplier, or `null` when unsupported.
 * @hidden
 */
export function normalizeLineHeight(value: unknown): string | null {
    if (typeof value !== 'string') {
        return null;
    }
    const trimmed: string = value.trim();
    return isLineHeight(trimmed) ? trimmed : null;
}

/**
 * Merge a `line-height` declaration onto a base attribute bag when `lineHeight`
 * is a supported unitless multiplier; otherwise return a shallow copy of the bag.
 *
 * Existing `style` declarations are preserved and a previous `line-height`
 * declaration is replaced so repeated updates do not duplicate the property.
 *
 * @param {Record<string, unknown>} baseAttributes Existing HTML attribute bag.
 * @param {unknown} lineHeight Candidate line-height value.
 * @returns {Record<string, unknown>} A new bag, with `style` updated when applicable.
 * @hidden
 */
export function mergeLineHeightStyle(
    baseAttributes: Record<string, unknown>,
    lineHeight: unknown
): Record<string, unknown> {
    const normalizedLineHeight: string | null = normalizeLineHeight(lineHeight);
    if (normalizedLineHeight === null) {
        return Object.assign({}, baseAttributes);
    }
    const currentStyle: string = typeof baseAttributes['style'] === 'string'
        ? baseAttributes['style'].trim()
        : '';
    const withoutLineHeight: string = currentStyle
        .split(';')
        .map((declaration: string): string => declaration.trim())
        .filter((declaration: string): boolean => {
            if (declaration === '') {
                return false;
            }
            const colonIndex: number = declaration.indexOf(':');
            if (colonIndex < 0) {
                return true;
            }
            return declaration.slice(0, colonIndex).trim().toLowerCase() !== 'line-height';
        })
        .join('; ');
    const lineHeightStyle: string = `line-height: ${normalizedLineHeight}`;
    const style: string = withoutLineHeight === ''
        ? lineHeightStyle
        : `${withoutLineHeight}; ${lineHeightStyle}`;
    const merged: Record<string, unknown> = Object.assign({}, baseAttributes);
    merged['style'] = style;
    return merged;
}
