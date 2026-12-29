/**
 * Writer helpers: automatic style table, manifest and document headers.
 *
 * @packageDocumentation
 */
import { ODF_PRESENTATION_MEDIA_TYPE } from '../../core/package/odf-detect';
import { NS_ANIM, NS_DC, NS_DRAW, NS_FO, NS_MANIFEST, NS_META, NS_OFFICE, NS_PRESENTATION, NS_SMIL, NS_STYLE, NS_SVG,
    NS_TABLE, NS_TEXT, NS_XLINK, NS_DATASTYLE } from './odf-namespaces';
import { escapeAttribute } from './odf-xml';

/** ODF version written to every root element (ODF 1.4 Part 3 §19.390 `office:version`). */
export const ODF_VERSION: string = '1.4';

/** XML declaration for every written part. */
export const XML_DECLARATION: string = '<?xml version="1.0" encoding="UTF-8"?>\n';

/** Namespace declarations shared by `content.xml` and `styles.xml`. */
export const DOCUMENT_NAMESPACES: string =
    ' xmlns:office="' + NS_OFFICE + '"'
    + ' xmlns:style="' + NS_STYLE + '"'
    + ' xmlns:text="' + NS_TEXT + '"'
    + ' xmlns:table="' + NS_TABLE + '"'
    + ' xmlns:draw="' + NS_DRAW + '"'
    + ' xmlns:fo="' + NS_FO + '"'
    + ' xmlns:xlink="' + NS_XLINK + '"'
    + ' xmlns:dc="' + NS_DC + '"'
    + ' xmlns:meta="' + NS_META + '"'
    + ' xmlns:svg="' + NS_SVG + '"'
    + ' xmlns:presentation="' + NS_PRESENTATION + '"'
    + ' xmlns:smil="' + NS_SMIL + '"'
    + ' xmlns:anim="' + NS_ANIM + '"'
    + ' xmlns:number="' + NS_DATASTYLE + '"';

/** Property groups of one automatic style, each keyed `prefix:local`. */
export interface StyleProperties {
    [group: string]: { [key: string]: string };
}

interface WrittenStyle {
    name: string;
    xml: string;
}

/**
 * Table of automatic styles with one entry per distinct family, parent and property set.
 */
export class AutoStyles {
    private readonly byKey: { [key: string]: WrittenStyle } = {};
    private readonly ordered: WrittenStyle[] = [];

    /**
     * @param {string} prefix - Prefix for generated names, for example `P`.
     */
    constructor(private readonly prefix: string) {
    }

    /**
     * Adds a style, or returns the name of an identical one.
     *
     * @param {string} family - Style family such as `paragraph`, `text` or `graphic`.
     * @param {StyleProperties} properties - Property groups.
     * @param {string} parent - Optional parent style name.
     * @returns {string} The style name.
     */
    add(family: string, properties: StyleProperties, parent?: string): string {
        const groups: string[] = Object.keys(properties).sort();
        const parts: string[] = [];
        for (let g: number = 0; g < groups.length; g++) {
            const values: { [key: string]: string } = properties[groups[g]];
            const keys: string[] = Object.keys(values).sort();
            if (keys.length === 0) {
                continue;
            }
            let attrs: string = '';
            for (let k: number = 0; k < keys.length; k++) {
                attrs += ' ' + keys[k] + '="' + escapeAttribute(values[keys[k]]) + '"';
            }
            parts.push('<style:' + groups[g] + attrs + '/>');
        }
        const body: string = parts.join('');
        const identity: string = family + '\u0000' + (parent || '') + '\u0000' + body;
        const existing: WrittenStyle | undefined = this.byKey[identity];
        if (existing !== undefined) {
            return existing.name;
        }
        const name: string = this.prefix + (this.ordered.length + 1);
        const open: string = '<style:style style:name="' + name + '" style:family="' + family + '"'
            + (parent === undefined ? '' : ' style:parent-style-name="' + escapeAttribute(parent) + '"');
        const written: WrittenStyle = { name, xml: body.length === 0 ? open + '/>' : open + '>' + body + '</style:style>' };
        this.byKey[identity] = written;
        this.ordered.push(written);
        return name;
    }

    /**
     * Serializes all styles in the order they were added.
     *
     * @returns {string} Style elements without a wrapper.
     */
    toXml(): string {
        return this.ordered.map((s: WrittenStyle): string => s.xml).join('');
    }
}

/** One non-root file listed in the manifest. */
export interface ManifestFile {
    /** Entry name, for example `content.xml`. */
    readonly name: string;
    /** Media type, for example `text/xml`. */
    readonly mediaType: string;
}

/**
 * Builds `META-INF/manifest.xml` (ODF 1.4 Part 2 §3.2, §4.2, §4.3).
 *
 * @param {ReadonlyArray<ManifestFile>} files - Every file except `mimetype` and `META-INF/*`.
 * @returns {string} Manifest XML.
 */
export function buildManifest(files: ReadonlyArray<ManifestFile>): string {
    let xml: string = XML_DECLARATION
        + '<manifest:manifest xmlns:manifest="' + NS_MANIFEST + '" manifest:version="' + ODF_VERSION + '">'
        + '<manifest:file-entry manifest:full-path="/" manifest:version="' + ODF_VERSION
        + '" manifest:media-type="' + ODF_PRESENTATION_MEDIA_TYPE + '"/>';
    for (let i: number = 0; i < files.length; i++) {
        xml += '<manifest:file-entry manifest:full-path="' + escapeAttribute(files[i].name)
            + '" manifest:media-type="' + escapeAttribute(files[i].mediaType) + '"/>';
    }
    return xml + '</manifest:manifest>';
}
