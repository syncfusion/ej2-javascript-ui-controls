/**
 * A minimal XML element tree that serializes to text with escaping.
 *
 * @private
 */
export declare class XmlElement {
    attributes: [string, string][];
    children: (XmlElement | string)[];
    name: string;
    /** The page of the diagram interchange this element belongs to, used by the writer. */
    owner: string;
    constructor(name: string);
    /**
     * Sets an attribute. An undefined value is skipped.
     *
     * @param {string} name - The attribute name.
     * @param {string | number | boolean} value - The value.
     * @returns {XmlElement} This element.
     */
    attr(name: string, value: string | number | boolean): XmlElement;
    /**
     * Sets the text content.
     *
     * @param {string} value - The text.
     * @returns {XmlElement} This element.
     */
    text(value: string): XmlElement;
    /**
     * Tells whether an attribute is set.
     *
     * @param {string} name - The attribute name.
     * @returns {boolean} True when set.
     */
    hasAttr(name: string): boolean;
    /**
     * Removes an attribute.
     *
     * @param {string} name - The attribute name.
     * @returns {XmlElement} This element.
     */
    removeAttr(name: string): XmlElement;
    /**
     * Adds a child element and returns it.
     *
     * @param {string} name - The qualified name.
     * @param {string} text - Optional text content.
     * @returns {XmlElement} The child.
     */
    add(name: string, text?: string): XmlElement;
    /**
     * Serializes the element without added white space.
     *
     * @private
     * @returns {string} The XML text.
     */
    inline(): string;
    /**
     * Serializes the element with indentation.
     *
     * @private
     * @param {number} depth - The indentation depth.
     * @returns {string} The XML text.
     */
    toString(depth?: number): string;
}
/**
 * Escapes text for XML and removes characters XML 1.0 does not allow.
 *
 * @private
 * @param {string} text - The text.
 * @returns {string} The escaped text.
 */
export declare function escapeXml(text: string): string;
/**
 * Escapes an attribute value. Line breaks and tabs are written as character references, because a parser turns a literal one in an
 * attribute into a space (multi-line names would lose their line breaks).
 *
 * @private
 * @param {string} text - The value.
 * @returns {string} The escaped value.
 */
export declare function escapeXmlAttribute(text: string): string;
/**
 * Returns a valid XML id (NCName) for a diagram id. A valid id is kept as it is.
 *
 * @private
 * @param {string} id - The diagram id.
 * @returns {string} The XML id.
 */
export declare function toXmlId(id: string): string;
