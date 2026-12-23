/**
 * Inline style allowlist shared by the inline-styles extension (`value`, `setContent()`,
 * `insertContent()`) and the paste cleanup pipeline. Built from the root `allowedCssProperties` setting.
 */

/**
 * Default value of `allowedCssProperties`.
 *
 * Starts from the classic Rich Text Editor default, with these changes:
 * - Added: character spacing and small caps (`letter-spacing`, `word-spacing`,
 *   `font-variant`, `font-variant-caps`), `text-decoration-line`, `border-color`
 *   and the per-side border longhands, so Word and web formatting survives.
 * - Removed: `cursor` (always removed by the sanitizer as unsafe) and layout
 *   properties that let pasted content escape or break the editing surface
 *   (`position`, `top`, `left`, `right`, `overflow`, `overflow-x`, `overflow-y`,
 *   `visibility`, `display`, `flex-direction`). Image `display` is still kept by the
 *   sanitizer's structural styles. Applications can add any of them back.
 *
 * @hidden
 */
export const DEFAULT_ALLOWED_CSS_PROPERTIES: string[] = [
    'background', 'background-color', 'border', 'border-bottom', 'border-left', 'border-radius', 'border-right',
    'border-style', 'border-top', 'border-width', 'border-color',
    'border-top-color', 'border-top-width', 'border-top-style', 'border-right-color', 'border-right-width',
    'border-right-style', 'border-bottom-color', 'border-bottom-width', 'border-bottom-style', 'border-left-color',
    'border-left-width', 'border-left-style', 'clear', 'color', 'direction', 'font',
    'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant', 'font-variant-caps', 'height',
    'letter-spacing', 'word-spacing', 'line-height', 'list-style-type',
    'margin', 'margin-top', 'margin-left', 'margin-right', 'margin-bottom', 'max-height', 'max-width', 'min-height',
    'min-width', 'padding', 'padding-bottom', 'padding-left',
    'padding-right', 'padding-top', 'table-layout', 'text-align', 'text-decoration', 'text-decoration-line',
    'text-transform', 'text-indent', 'vertical-align', 'white-space', 'width',
    'border-collapse', 'border-spacing'
];

/**
 * Style properties always kept because the editor structure depends on them
 * (added to `allowedCssProperties` for the paste sanitizer and the `inlineStyles` extension).
 *
 * @hidden
 */
export const STRUCTURAL_CSS_PROPERTIES: string[] = ['list-style-type', 'list-style'];

/**
 * Builds the `inlineStylesExtension.allowedProperties` list from `allowedCssProperties`:
 * the configured properties plus the structural ones, lower-cased and de-duplicated.
 * `null` / `undefined` uses the default list.
 *
 * @param {string[] | null | undefined} allowedCssProperties - Root `allowedCssProperties` setting.
 * @returns {string[]} Allowed inline style properties.
 * @hidden
 */
export function resolveInlineStyleProperties(allowedCssProperties: string[] | null | undefined): string[] {
    const source: string[] = (allowedCssProperties === null || allowedCssProperties === undefined ?
        DEFAULT_ALLOWED_CSS_PROPERTIES : allowedCssProperties).concat(STRUCTURAL_CSS_PROPERTIES);
    const result: string[] = [];
    for (let i: number = 0; i < source.length; i++) {
        const value: string = String(source[i as number] || '').trim().toLowerCase();
        if (value && result.indexOf(value) === -1) {
            result.push(value);
        }
    }
    return result;
}
