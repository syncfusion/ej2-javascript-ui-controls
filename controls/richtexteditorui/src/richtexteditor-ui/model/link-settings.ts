import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Configures the link settings of the RichTextEditor.
 */
export class LinkSettings extends ChildProperty<LinkSettings> {
    /**
     * Specifies whether pasting a URL over selected text converts it into a link.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public linkOnPaste: boolean;

    /**
     * Specifies the default target for newly created links.
     * Possible values: `''`, `'_self'`, `'_blank'`, `'_parent'`, `'_top'`.
     *
     * @type {string}
     * @default '_blank'
     */
    @Property('_blank')
    public defaultTarget: string;

    /**
     * Specifies whether to automatically prepend a protocol (such as `https://`)
     * to URLs that do not contain one.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public autoPrependProtocol: boolean;

    /**
     * Specifies the protocol to prepend when `autoPrependProtocol` is enabled
     * and the URL lacks a protocol.
     *
     * @type {string}
     * @default 'https'
     */
    @Property('https')
    public defaultProtocol: string;

    /**
     * Specifies the list of allowed protocols for link URLs.
     * URLs with a protocol outside this list are rejected.
     * Relative URLs, query strings, and fragments skip this validation.
     *
     * @type {string[]}
     * @default ['http', 'https', 'mailto', 'tel']
     */
    @Property(['http', 'https', 'mailto', 'tel'])
    public allowedProtocols: string[];
}
