import { ChildProperty, Property } from '@syncfusion/ej2-base';


/**
 * Specifies the paste cleanup options.
 *
 * @public
 */
export class PasteCleanupSettings extends ChildProperty<PasteCleanupSettings> {
    /**
     * Shows a dialog before pasting so the user can keep formatting, clean formatting, or paste plain text.
     * A pasted web address is still inserted as a link. Ctrl+Shift+V (Cmd+Shift+V on macOS) pastes plain text without the dialog.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public prompt: boolean;

    /**
     * Pastes the content as plain text. This takes precedence over `keepFormat`.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public plainText: boolean;

    /**
     * Keeps the formatting from the pasted content.
     * When `false`, font, color, size, and other appearance styles are removed. Paragraphs, headings, lists,
     * tables, links, images, and basic formatting such as bold and italic are kept.
     * This setting is ignored when `plainText` is `true`.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public keepFormat: boolean;

    /**
     * Specifies the HTML tags to remove from pasted content. The tag is removed and its text is kept.
     * Use `a[href]` to remove only links that have an `href`, or `a[!href]` to remove only links that do not.
     * `b` and `strong` are treated as the same tag, as are `i` and `em`.
     *
     * @type {string[]}
     * @default null
     */
    @Property(null)
    public deniedTags: string[];

    /**
     * Specifies the attributes to remove from pasted elements.
     *
     * @type {string[]}
     * @default null
     */
    @Property(null)
    public deniedAttrs: string[];
}
