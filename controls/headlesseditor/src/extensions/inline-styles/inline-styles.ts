import { defineExtension } from '../../core/extensions/define-extension';
import type {
    ExtensionDefinition,
    ExtensionScope,
    GlobalAttributeDefinition,
    GlobalAttributeParseContext
} from '../../core/extensions/types';
import {
    CssDeclaration,
    isUniformBorderSide,
    isUnsafeCssDeclaration,
    parseCssDeclarations,
    serializeCssDeclarations
} from '../../core/utils/css-declarations';

/** Node types whose uniform border attributes make a matching per-side border redundant. */
const BORDER_OWNERS: ReadonlyArray<string> = ['table', 'tableCell', 'tableHeader'];

/**
 * Configuration options for the inline styles extension.
 */
export interface InlineStylesOptions {
    /**
     * CSS properties to keep. `null` keeps every property that is not denied,
     * unsafe or already represented by another attribute. An entry ending in
     * `*` matches a prefix, for example `'border*'`.
     *
     * @default null
     */
    allowedProperties?: readonly string[] | null;
    /**
     * CSS properties that are never kept. An entry ending in `*` matches a prefix.
     *
     * @default ['mso-*']
     */
    deniedProperties?: readonly string[];
    /**
     * Node types that receive the `inlineStyles` attribute; `'*'` means every node
     * except the document root and text.
     *
     * @default ['*']
     */
    nodes?: readonly string[];
    /**
     * Node types skipped by the `'*'` node target.
     *
     * @default ['hard_break', 'codeBlock', 'image', 'imageInline']
     */
    excludeNodes?: readonly string[];
    /**
     * Mark types that receive the `inlineStyles` attribute; `'*'` means every mark.
     *
     * @default ['*']
     */
    marks?: readonly string[];
    /**
     * Mark types skipped by the `'*'` mark target.
     *
     * @default ['commentThread', 'trackedDeletion']
     */
    excludeMarks?: readonly string[];
}

/** Name of the attribute contributed to every targeted node and mark. */
export const INLINE_STYLES_ATTRIBUTE: string = 'inlineStyles';

/**
 * CSS properties a node type already stores in its own attributes, mapped to
 * those attribute names. A property is dropped from `inlineStyles` when the
 * owning extension read a value for one of the listed attributes, so the
 * toolbar keeps control of it.
 */
const BLOCK_FORMAT_PROPERTIES: Readonly<Record<string, readonly string[]>> = {
    'text-align': ['align'],
    'margin-left': ['indent'],
    'line-height': ['lineHeight']
};

const ALIGN_PROPERTIES: Readonly<Record<string, readonly string[]>> = {
    'text-align': ['align']
};

const LIST_PROPERTIES: Readonly<Record<string, readonly string[]>> = {
    'list-style-type': ['listStyleType'],
    'list-style': ['listStyleType']
};

const BORDER_ATTRIBUTES: readonly string[] = ['borderWidth', 'borderStyle', 'borderColor'];

const TABLE_PROPERTIES: Readonly<Record<string, readonly string[]>> = {
    'width': ['width'],
    'background-color': ['backgroundColor'],
    'background': ['backgroundColor'],
    'border-color': ['borderColor'],
    'border-width': ['borderWidth'],
    'border-style': ['borderStyle'],
    'border': BORDER_ATTRIBUTES
};

const TABLE_CELL_PROPERTIES: Readonly<Record<string, readonly string[]>> = {
    'width': ['width'],
    'background-color': ['backgroundColor'],
    'background': ['backgroundColor'],
    'border-color': ['borderColor'],
    'border-width': ['borderWidth'],
    'border-style': ['borderStyle'],
    'border': BORDER_ATTRIBUTES,
    'text-align': ['align'],
    'vertical-align': ['verticalAlign'],
    'color': ['color'],
    'height': ['height'],
    'padding': ['padding']
};

const NODE_OWNED_PROPERTIES: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
    paragraph: BLOCK_FORMAT_PROPERTIES,
    heading: BLOCK_FORMAT_PROPERTIES,
    listItem: ALIGN_PROPERTIES,
    taskItem: ALIGN_PROPERTIES,
    bulletList: LIST_PROPERTIES,
    orderedList: LIST_PROPERTIES,
    table: TABLE_PROPERTIES,
    tableCell: TABLE_CELL_PROPERTIES,
    tableHeader: TABLE_CELL_PROPERTIES
};

/**
 * CSS properties never kept on a mark: they are represented by marks
 * themselves (`textStyle` colours and fonts, bold, italic, underline,
 * strikethrough, subscript, superscript). Keeping them on another mark would
 * fight the toolbar, because an outer element's value can hide the inner one.
 */
const MARK_OWNED_PROPERTIES: readonly string[] = [
    'color', 'background-color', 'background', 'font-family', 'font-size',
    'font-weight', 'font-style', 'text-decoration', 'text-decoration-line', 'vertical-align'
];

/**
 * Returns `true` when an owner attribute value means "the owner captured it".
 *
 * @param {*} value - Owner attribute value read from the element.
 * @returns {boolean} True when the value is set (not empty, zero or false).
 */
function isCaptured(value: unknown): boolean {
    return value !== undefined && value !== null && value !== '' && value !== 0 && value !== false;
}

/**
 * Matches a CSS property against a list of names, where an entry ending in `*`
 * matches a prefix.
 *
 * @param {string} property - Lower-case CSS property name.
 * @param {ReadonlyArray<string>} patterns - Names or prefix patterns.
 * @returns {boolean} True when one pattern matches.
 */
function matchesProperty(property: string, patterns: readonly string[]): boolean {
    return patterns.some((pattern: string): boolean => {
        const lower: string = pattern.toLowerCase();
        return lower.charAt(lower.length - 1) === '*'
            ? property.indexOf(lower.slice(0, -1)) === 0
            : property === lower;
    });
}

/**
 * Returns `true` when the owning node or mark already represents the property.
 *
 * @param {string} property - Lower-case CSS property name.
 * @param {GlobalAttributeParseContext} [context] - The parse context of the matched rule.
 * @param {string} [value] - The declaration value, used to compare per-side borders with the uniform border.
 * @returns {boolean} True when the property must not be kept in `inlineStyles`.
 */
function isOwnedProperty(property: string, context?: GlobalAttributeParseContext, value?: string): boolean {
    if (!context) {
        return false;
    }
    if (context.kind === 'mark') {
        return MARK_OWNED_PROPERTIES.indexOf(property) !== -1;
    }
    if (value !== undefined && BORDER_OWNERS.indexOf(context.typeName) !== -1 && /^border-(top|right|bottom|left)/.test(property)) {
        // A per-side border equal to the uniform border attributes is represented by them;
        // a side that differs (Word's `border-left: none`) is kept.
        return isUniformBorderSide(property, value, {
            width: context.ownerAttrs['borderWidth'] as string,
            style: context.ownerAttrs['borderStyle'] as string,
            color: context.ownerAttrs['borderColor'] as string
        });
    }
    const owned: Readonly<Record<string, readonly string[]>> | undefined = NODE_OWNED_PROPERTIES[context.typeName];
    const attributes: readonly string[] | undefined = owned ? owned[`${property}`] : undefined;
    return !!attributes && attributes.some((name: string): boolean => isCaptured(context.ownerAttrs[`${name}`]));
}

/**
 * Reads the CSS to keep from an element's `style` attribute.
 *
 * Drops unsafe declarations, denied or not-allowed properties and the
 * properties the owning node or mark already represents.
 *
 * @param {string | null} style - The element's `style` attribute.
 * @param {InlineStylesOptions} options - Extension options.
 * @param {GlobalAttributeParseContext} [context] - The parse context of the matched rule.
 * @returns {string | undefined} The CSS to keep, or `undefined` when nothing is kept.
 * @hidden
 */
export function filterInlineStyles(
    style: string | null,
    options: InlineStylesOptions,
    context?: GlobalAttributeParseContext
): string | undefined {
    const allowed: readonly string[] | null = options.allowedProperties ?? null;
    const denied: readonly string[] = options.deniedProperties ?? [];
    const kept: CssDeclaration[] = parseCssDeclarations(style).filter((declaration: CssDeclaration): boolean =>
        !isUnsafeCssDeclaration(declaration)
        && !matchesProperty(declaration.property, denied)
        && (allowed === null || matchesProperty(declaration.property, allowed))
        && !isOwnedProperty(declaration.property, context, declaration.value));
    return kept.length > 0 ? serializeCssDeclarations(kept) : undefined;
}

/**
 * Inline styles extension for the Syncfusion Headless Editor.
 *
 * Keeps the inline `style` of HTML elements that the editor parses into nodes
 * and marks. Every targeted node and mark gets an `inlineStyles` attribute
 * (CSS text, default `null`) holding the CSS that no other attribute
 * represents; it is written back as the element's `style` when rendering.
 *
 * **Contributes:**
 * - The `inlineStyles` attribute on nodes and marks, through `globalAttributes`
 * - A `<span>` with only kept CSS now creates a `textStyle` mark
 *
 * **Rules:**
 * - Properties the owner stores itself (`text-align`, `margin-left`,
 *   `line-height`, list style, table and cell styles) are dropped when the owner
 *   read a value for them, so toolbar actions stay in control.
 * - On marks, colour, font, weight, style, decoration and vertical alignment are
 *   never kept: those are represented by marks.
 * - When rendering, the owner's own declarations win over kept ones.
 * - Unsafe declarations (`expression()`, `javascript:` URLs, `behavior`,
 *   `-moz-binding`) are never kept.
 *
 * @type {ExtensionDefinition<InlineStylesOptions>}
 *
 * @example
 * ```typescript
 * const editor = HeadlessEditor.create({
 *   content: '<p style="border: 1px solid #ccc">Hello</p>',
 *   contentFormat: 'html',
 *   extensions: [basicExtensions, inlineStylesExtension]
 * });
 * editor.getDocument().children[0].attrs.inlineStyles; // 'border: 1px solid #ccc'
 * ```
 */
export const inlineStylesExtension: ExtensionDefinition<InlineStylesOptions> = defineExtension<InlineStylesOptions>({
    name: 'inlineStyles',

    /**
     * Default options for the inline styles extension.
     *
     * @returns {InlineStylesOptions} The default options.
     */
    defineOptions(): InlineStylesOptions {
        return {
            allowedProperties: null,
            deniedProperties: ['mso-*'],
            nodes: ['*'],
            excludeNodes: ['hard_break', 'codeBlock', 'image', 'imageInline'],
            marks: ['*'],
            excludeMarks: ['commentThread', 'trackedDeletion']
        };
    },

    /**
     * Contributes the `inlineStyles` attribute to the targeted nodes and marks.
     *
     * @param {ExtensionScope<InlineStylesOptions>} this - Extension scope carrying the options.
     * @returns {GlobalAttributeDefinition[]} The global attribute definition.
     */
    globalAttributes(this: ExtensionScope<InlineStylesOptions>): readonly GlobalAttributeDefinition[] {
        const options: InlineStylesOptions = this.options ?? {};
        return [{
            types: options.nodes ?? ['*'],
            exclude: options.excludeNodes ?? [],
            marks: options.marks ?? ['*'],
            excludeMarks: options.excludeMarks ?? [],
            parseRejectedBy: ['textStyle'],
            attributes: {
                [INLINE_STYLES_ATTRIBUTE]: {
                    type: 'string',
                    default: null,
                    omitWhenNull: true,
                    parseHTML: (element: HTMLElement, context?: GlobalAttributeParseContext): string | undefined =>
                        filterInlineStyles(element.getAttribute('style'), options, context),
                    renderHTML: (value: unknown): Record<string, string> | null =>
                        typeof value === 'string' && value ? { style: value } : null
                }
            }
        }];
    }
});

export default inlineStylesExtension;
