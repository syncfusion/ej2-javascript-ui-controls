import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Interface for a class ClearFormatSettings
 */
export interface ClearFormatSettingsModel {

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
    clearInlineFormat?: boolean;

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
    clearBlockFormat?: boolean;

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
    clearProtectedFormat?: boolean;

}