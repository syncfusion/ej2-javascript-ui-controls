/**
 * A minimal XML element tree that serializes to text with escaping.
 *
 * @private
 */
export class XmlElement {
    public attributes: [string, string][] = [];
    public children: (XmlElement | string)[] = [];

    public name: string;
    /** The page of the diagram interchange this element belongs to, used by the writer. */
    public owner: string;

    constructor(name: string) {
        // The name is the qualified name, for example `bpmn:task`.
        this.name = name;
    }

    /**
     * Sets an attribute. An undefined value is skipped.
     *
     * @param {string} name - The attribute name.
     * @param {string | number | boolean} value - The value.
     * @returns {XmlElement} This element.
     */
    public attr(name: string, value: string | number | boolean): XmlElement {
        if (value !== undefined && value !== null) {
            this.attributes.push([name, String(value)]);
        }
        return this;
    }

    /**
     * Sets the text content.
     *
     * @param {string} value - The text.
     * @returns {XmlElement} This element.
     */
    public text(value: string): XmlElement {
        this.children.push(value);
        return this;
    }

    /**
     * Tells whether an attribute is set.
     *
     * @param {string} name - The attribute name.
     * @returns {boolean} True when set.
     */
    public hasAttr(name: string): boolean {
        return this.attributes.some((a: [string, string]) => a[0] === name);
    }

    /**
     * Removes an attribute.
     *
     * @param {string} name - The attribute name.
     * @returns {XmlElement} This element.
     */
    public removeAttr(name: string): XmlElement {
        this.attributes = this.attributes.filter((a: [string, string]) => a[0] !== name);
        return this;
    }

    /**
     * Adds a child element and returns it.
     *
     * @param {string} name - The qualified name.
     * @param {string} text - Optional text content.
     * @returns {XmlElement} The child.
     */
    public add(name: string, text?: string): XmlElement {
        const child: XmlElement = new XmlElement(name);
        if (text) { child.children.push(text); }
        this.children.push(child);
        return child;
    }

    /**
     * Serializes the element without added white space.
     *
     * @private
     * @returns {string} The XML text.
     */
    public inline(): string {
        let out: string = '<' + this.name;
        this.attributes.forEach((a: [string, string]) => { out += ' ' + a[0] + '="' + escapeXmlAttribute(a[1]) + '"'; });
        if (!this.children.length) { return out + '/>'; }
        return out + '>' + this.children.map((c: XmlElement | string) => typeof c === 'string' ? escapeXml(c) : c.inline()).join('') +
            '</' + this.name + '>';
    }

    /**
     * Serializes the element with indentation.
     *
     * @private
     * @param {number} depth - The indentation depth.
     * @returns {string} The XML text.
     */
    public toString(depth: number = 0): string {
        const pad: string = new Array(depth + 1).join('  ');
        let out: string = pad + '<' + this.name;
        for (let i: number = 0; i < this.attributes.length; i++) {
            out += ' ' + this.attributes[parseInt(i.toString(), 10)][0] + '="' +
                escapeXmlAttribute(this.attributes[parseInt(i.toString(), 10)][1]) + '"';
        }
        if (!this.children.length) { return out + '/>\n'; }
        if (this.children.length === 1 && typeof this.children[0] === 'string') {
            return out + '>' + escapeXml(this.children[0] as string) + '</' + this.name + '>\n';
        }
        if (this.children.some((c: XmlElement | string) => typeof c === 'string')) {
            // Mixed content is written without added white space, so the text keeps its value.
            return out + '>' + this.children.map((c: XmlElement | string) => typeof c === 'string' ? escapeXml(c) : c.inline()).join('') +
                '</' + this.name + '>\n';
        }
        out += '>\n';
        for (let i: number = 0; i < this.children.length; i++) {
            const child: XmlElement | string = this.children[parseInt(i.toString(), 10)];
            out += typeof child === 'string' ? pad + '  ' + escapeXml(child) + '\n' : child.toString(depth + 1);
        }
        return out + pad + '</' + this.name + '>\n';
    }
}

/**
 * Escapes text for XML and removes characters XML 1.0 does not allow.
 *
 * @private
 * @param {string} text - The text.
 * @returns {string} The escaped text.
 */
export function escapeXml(text: string): string {
    // eslint-disable-next-line no-control-regex
    return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
        // A parser turns a literal carriage return into a line feed, so one the text holds is written as a character reference.
        .replace(/\r/g, '&#13;');
}

/**
 * Escapes an attribute value. Line breaks and tabs are written as character references, because a parser turns a literal one in an
 * attribute into a space (multi-line names would lose their line breaks).
 *
 * @private
 * @param {string} text - The value.
 * @returns {string} The escaped value.
 */
export function escapeXmlAttribute(text: string): string {
    return escapeXml(text).replace(/\r/g, '&#13;').replace(/\n/g, '&#10;').replace(/\t/g, '&#9;');
}

/**
 * Returns a valid XML id (NCName) for a diagram id. A valid id is kept as it is.
 *
 * @private
 * @param {string} id - The diagram id.
 * @returns {string} The XML id.
 */
export function toXmlId(id: string): string {
    return /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(id) ? id : 'id_' + id.replace(/[^A-Za-z0-9_.-]/g, '_');
}
