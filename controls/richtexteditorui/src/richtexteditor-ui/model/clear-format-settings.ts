import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Configures the Clear Format behavior of the Modern Rich Text Editor
 * based on the specified formatting options.
 *
 * `clearInlineFormat` removes inline marks, including bold,
 * italic, underline, strikethrough, fonts, colors, and hyperlinks.
 *
 * `clearBlockFormat` normalizes eligible block nodes, including
 * headings, blockquotes, alignment, indentation, and lists, to the default paragraph.
 *
 * `clearProtectedFormat` removes normally preserved marks, such
 * as hyperlinks and when `clearInlineFormat` is true`.
 *
 * This configuration preserves the historical inline-only behavior by default.
 */
export class ClearFormatSettings extends ChildProperty<ClearFormatSettings> {
    /**
     * Specifies whether inline formatting marks should be removed
     * during Clear Format execution.
     *
     * When `true`, inline formatting such as bold, italic, underline,
     * strikethrough, font family, font size, font color, background color,
     * **and hyperlinks** is removed from the selection. When `false`,
     * the inline marks are left untouched and only the block-level and
     * non-clearable-mark options apply.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public clearInlineFormat: boolean;

    /**
     * Specifies whether block-level formatting should be removed
     * during Clear Format execution.
     *
     * When `true`, eligible block-level formatting (such as headings,
     * blockquote, paragraph alignment, indent, list type, and similar
     * structural marks) is normalized back to the default paragraph.
     * When `false`, only inline marks are cleared and the block structure
     * is left intact.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public clearBlockFormat: boolean;

    /**
     * Specifies whether preserved marks should also be removed
     * during Clear Format execution.
     *
     * When set to `true`, marks that are normally retained by
     * the Clear Format action become eligible for removal.
     * These marks are removed only when both
     * `clearInlineFormat` and `clearProtectedFormat` are set
     * to `true`. When set to `false`, preserved marks remain
     * unchanged.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public clearProtectedFormat: boolean;
}
