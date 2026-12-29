import { decodeBase64 } from '../../core/compat/base64';
import { PackageError } from '../../core/errors/docx-error';
import { ContentTypeRecord, CONTENT_TYPES_ZIP_ITEM, RELATIONSHIPS_CONTENT_TYPE, serializeContentTypes } from '../../core/opc/content-types';
import { partName, zipItemFromPartName } from '../../core/opc/part-name';
import { relationshipId, serializeRelationships, TargetMode, OpcRelationship } from '../../core/opc/relationships';
import { resolveResourceLimits, ResourceLimitOverrides, ResourceLimits } from '../../core/security/limits';
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement, WML_TRANSITIONAL_NAMESPACE, XML_NAMESPACE } from '../../core/xml/model';
import { decodeXmlBytes, parseXml } from '../../core/xml/parse';
import { serializeXml } from '../../core/xml/serialize';
import { writeZip } from '../../core/zip/write';
import { ZipEntry } from '../../core/zip/zip-entry';
import {
    AML_NAMESPACE, ATTRIBUTE_RENAMES, camelCase, DROPPED_NAMESPACES, DT_NAMESPACE, ELEMENT_RENAMES, ENUMERATED_VALUE_ELEMENTS,
    IMAGE_CONTENT_TYPES, NUMBER_FORMAT_CODES, O_NAMESPACE, PART_TYPES, R_NAMESPACE, SETTINGS_ELEMENT_ORDER, TABLE_LOOK_FLAGS,
    TEXT_ELEMENTS, V_NAMESPACE, VALUE_RENAMES, W10_NAMESPACE, WORDML_2003_NAMESPACE, WX_NAMESPACE
} from './wordml-2003-maps';

export { WORDML_2003_NAMESPACE } from './wordml-2003-maps';

const utf8: TextEncoder = new TextEncoder();
const W: string = WML_TRANSITIONAL_NAMESPACE;

/**
 * Outcome of reading a Word 2003 XML document.
 *
 * @private
 */
export interface WordMl2003Conversion {
    /** The ZIP package bytes holding the equivalent ECMA-376 WordprocessingML document. */
    readonly zip: Uint8Array;
    /** Word 2003 content that has no representation and was not carried over, as readable messages. */
    readonly unsupported: ReadonlyArray<string>;
}

/** Relationships and image references of one output part. */
class PartContext {
    readonly relationships: OpcRelationship[] = [];
    private readonly byImage: Map<string, string> = new Map<string, string>();
    private counter: number = 0;

    readonly name: string;

    constructor(name: string) {
        this.name = name;
    }

    add(type: string, target: string, external: boolean): string {
        this.counter++;
        const id: string = 'rId' + this.counter;
        this.relationships.push({
            id: relationshipId(id),
            type,
            target,
            ...(external ? { targetMode: TargetMode.External } : {}),
            extraAttributes: [],
            children: []
        });
        return id;
    }

    imageRelationship(binaryName: string, target: string): string {
        const existing: string | undefined = this.byImage.get(binaryName);
        if (existing !== undefined) {
            return existing;
        }
        const id: string = this.add(PART_TYPES.image.relationship, target, false);
        this.byImage.set(binaryName, id);
        return id;
    }
}

interface ImageBinary {
    readonly extension: string;
    readonly data: Uint8Array;
    readonly target: string;
}

interface CommentInfo {
    readonly id: string;
    readonly author: string;
    readonly date: string;
    readonly initials: string;
    readonly children: OpenXmlChild[];
}

interface NoteInfo {
    readonly id: number;
    readonly children: OpenXmlChild[];
}

interface SeparatorNote {
    readonly type: string;
    readonly id: number;
    readonly children: OpenXmlChild[];
}

interface OutputPart {
    readonly name: string;
    readonly contentType: string;
    readonly data: Uint8Array;
}

interface SectionInfo {
    readonly blocks: OpenXmlChild[];
    sectPr: OpenXmlElement | undefined;
}

function wAttr(localName: string, value: string): OpenXmlAttribute {
    return { namespaceUri: W, localName, prefix: 'w', value };
}

function rAttr(localName: string, value: string): OpenXmlAttribute {
    return { namespaceUri: R_NAMESPACE, localName, prefix: 'r', value };
}

function wElement(
    localName: string,
    attributes: ReadonlyArray<OpenXmlAttribute> = [],
    children: ReadonlyArray<OpenXmlChild> = []
): OpenXmlElement {
    return { kind: 'element', namespaceUri: W, localName, prefix: 'w', attributes, namespaceDeclarations: [], children };
}

function elementChildren(element: OpenXmlElement): OpenXmlElement[] {
    return element.children.filter((child: OpenXmlChild): child is OpenXmlElement => child.kind === 'element');
}

function attributeOf(element: OpenXmlElement, namespaceUri: string, localName: string): string | undefined {
    for (const attribute of element.attributes) {
        if (attribute.localName === localName && attribute.namespaceUri === namespaceUri) {
            return attribute.value;
        }
    }
    return undefined;
}

// Reads a `w:` attribute of an element of the 2003 vocabulary.
function isHyphenatedWord(value: string): boolean {
    return value.indexOf('-') > 0 && value.charAt(value.length - 1) !== '-' && value.indexOf('--') < 0 && /^[a-z0-9-]+$/.test(value);
}

function wordAttribute(element: OpenXmlElement, localName: string): string | undefined {
    return attributeOf(element, WORDML_2003_NAMESPACE, localName);
}

function textOf(element: OpenXmlElement): string {
    let text: string = '';
    for (const child of element.children) {
        if (child.kind === 'text') {
            text += child.value;
        }
    }
    return text;
}

// True when the last block is a paragraph whose properties already carry a section break.
function endsWithSectionBreak(blocks: OpenXmlChild[]): boolean {
    const last: OpenXmlChild | undefined = blocks[blocks.length - 1];
    if (last === undefined || last.kind !== 'element' || last.localName !== 'p') {
        return false;
    }
    return last.children.some((pPr: OpenXmlChild) => pPr.kind === 'element' && pPr.localName === 'pPr' &&
        pPr.children.some((c: OpenXmlChild) => c.kind === 'element' && c.localName === 'sectPr'));
}

function isWord(element: OpenXmlElement, localName: string): boolean {
    return element.namespaceUri === WORDML_2003_NAMESPACE && element.localName === localName;
}

// Converts a camel case name to the hyphenated form of Word 2003 XML, for example `firstRow` to `first-row`.
function hyphenated(name: string): string {
    return name.replace(/[A-Z]/g, (letter: string) => '-' + letter.toLowerCase());
}

function escapeText(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttribute(value: string): string {
    return escapeText(value).replace(/"/g, '&quot;');
}

/**
 * Reports whether a parsed XML root is a Word 2003 XML document (`w:wordDocument`).
 *
 * @param {OpenXmlElement} root - The document element.
 * @returns {boolean} `true` for the Word 2003 root element.
 * @private
 */
export function isWordMl2003Root(root: OpenXmlElement): boolean {
    return root.localName === 'wordDocument' && root.namespaceUri === WORDML_2003_NAMESPACE;
}

class Converter {
    readonly unsupported: string[] = [];
    private readonly limits: ResourceLimits;
    private readonly images: Map<string, ImageBinary> = new Map<string, ImageBinary>();
    private readonly imageParts: OutputPart[] = [];
    private readonly comments: CommentInfo[] = [];
    private readonly footnotes: NoteInfo[] = [];
    private readonly endnotes: NoteInfo[] = [];
    private readonly headersFooters: OutputPart[] = [];
    private readonly headerFooterRelationships: Array<{ part: PartContext }> = [];
    private noteCounter: number = 0;
    private headerCounter: number = 0;
    private footerCounter: number = 0;
    private preserveSpace: boolean = false;
    private current: PartContext = new PartContext('/word/document.xml');
    private readonly documentContext: PartContext = this.current;
    private readonly noted: Set<string> = new Set<string>();

    constructor(limits: ResourceLimits) {
        this.limits = limits;
    }

    note(message: string): void {
        if (!this.noted.has(message)) {
            this.noted.add(message);
            this.unsupported.push(message);
        }
    }

    convert(root: OpenXmlElement): Uint8Array {
        this.preserveSpace = attributeOf(root, XML_NAMESPACE, 'space') === 'preserve';
        this.collectBinaryData(root);
        const parts: OutputPart[] = [];
        const documentRels: PartContext = this.documentContext;

        let fontsElement: OpenXmlElement | undefined;
        let listsElement: OpenXmlElement | undefined;
        let stylesElement: OpenXmlElement | undefined;
        let docPrElement: OpenXmlElement | undefined;
        let bodyElement: OpenXmlElement | undefined;
        let propertiesElement: OpenXmlElement | undefined;
        let customElement: OpenXmlElement | undefined;
        for (const child of elementChildren(root)) {
            if (child.namespaceUri === WORDML_2003_NAMESPACE) {
                switch (child.localName) {
                case 'fonts': fontsElement = child; break;
                case 'lists': listsElement = child; break;
                case 'styles': stylesElement = child; break;
                case 'docPr': docPrElement = child; break;
                case 'body': bodyElement = child; break;
                case 'docOleData': this.note('w:docOleData (embedded OLE objects) is not read, as in DocIO'); break;
                case 'shapeDefaults': case 'ignoreSubtree': case 'ignoreElements': break;
                default: this.note('w:' + child.localName + ' (document level) is not read'); break;
                }
            } else if (child.namespaceUri === O_NAMESPACE) {
                if (child.localName === 'DocumentProperties') {
                    propertiesElement = child;
                } else if (child.localName === 'CustomDocumentProperties') {
                    customElement = child;
                }
            }
        }

        // The static parts take the first relationship identifiers.
        documentRels.add(PART_TYPES.styles.relationship, 'styles.xml', false);
        documentRels.add(PART_TYPES.settings.relationship, 'settings.xml', false);
        if (fontsElement !== undefined) {
            documentRels.add(PART_TYPES.fontTable.relationship, 'fontTable.xml', false);
        }
        if (listsElement !== undefined) {
            documentRels.add(PART_TYPES.numbering.relationship, 'numbering.xml', false);
        }

        const bodyXml: string = this.convertBody(bodyElement);
        const stylesXml: string = this.convertStyles(stylesElement, fontsElement);
        const settingsXml: string = this.convertSettings(docPrElement);

        parts.push({ name: '/word/styles.xml', contentType: PART_TYPES.styles.contentType, data: utf8.encode(stylesXml) });
        parts.push({ name: '/word/settings.xml', contentType: PART_TYPES.settings.contentType, data: utf8.encode(settingsXml) });
        if (fontsElement !== undefined) {
            parts.push({ name: '/word/fontTable.xml', contentType: PART_TYPES.fontTable.contentType, data: utf8.encode(this.convertFontTable(fontsElement)) });
        }
        if (listsElement !== undefined) {
            parts.push({ name: '/word/numbering.xml', contentType: PART_TYPES.numbering.contentType, data: utf8.encode(this.convertNumbering(listsElement)) });
        }
        const noteParts: OutputPart[] = this.buildNoteAndCommentParts(documentRels);
        for (const part of this.headersFooters) {
            parts.push(part);
        }
        for (const part of noteParts) {
            parts.push(part);
        }
        for (const part of this.imageParts) {
            parts.push(part);
        }
        const packageRelationships: OpcRelationship[] = [{
            id: relationshipId('rId1'),
            type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument',
            target: 'word/document.xml',
            extraAttributes: [],
            children: []
        }];
        const properties: { core: string; app: string } = this.convertProperties(propertiesElement);
        parts.push({ name: '/docProps/core.xml', contentType: PART_TYPES.core.contentType, data: utf8.encode(properties.core) });
        parts.push({ name: '/docProps/app.xml', contentType: PART_TYPES.app.contentType, data: utf8.encode(properties.app) });
        packageRelationships.push({ id: relationshipId('rId2'), type: PART_TYPES.core.relationship, target: 'docProps/core.xml', extraAttributes: [], children: [] });
        packageRelationships.push({ id: relationshipId('rId3'), type: PART_TYPES.app.relationship, target: 'docProps/app.xml', extraAttributes: [], children: [] });
        if (customElement !== undefined) {
            const custom: string | undefined = this.convertCustomProperties(customElement);
            if (custom !== undefined) {
                parts.push({ name: '/docProps/custom.xml', contentType: PART_TYPES.custom.contentType, data: utf8.encode(custom) });
                packageRelationships.push({ id: relationshipId('rId4'), type: PART_TYPES.custom.relationship, target: 'docProps/custom.xml', extraAttributes: [], children: [] });
            }
        }
        parts.unshift({ name: '/word/document.xml', contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml', data: utf8.encode(bodyXml) });

        return this.zipPackage(parts, packageRelationships, documentRels);
    }

    private zipPackage(parts: OutputPart[], packageRelationships: OpcRelationship[], documentRels: PartContext): Uint8Array {
        const records: ContentTypeRecord[] = [{ kind: 'default', extension: 'rels', contentType: RELATIONSHIPS_CONTENT_TYPE }];
        const entries: ZipEntry[] = [];
        const relsFor: Map<string, PartContext> = new Map<string, PartContext>();
        relsFor.set('/word/document.xml', documentRels);
        for (const holder of this.headerFooterRelationships) {
            relsFor.set(holder.part.name, holder.part);
        }
        for (const part of parts) {
            records.push({ kind: 'override', partName: part.name, contentType: part.contentType });
            entries.push({ name: zipItemFromPartName(partName(part.name)), data: part.data });
        }
        entries.push({
            name: '_rels/.rels',
            data: utf8.encode(serializeRelationships({ items: packageRelationships, opaque: [] }))
        });
        relsFor.forEach((context: PartContext, name: string) => {
            if (context.relationships.length > 0) {
                const slash: number = name.lastIndexOf('/');
                const relsName: string = name.slice(1, slash) + '/_rels/' + name.slice(slash + 1) + '.rels';
                entries.push({ name: relsName, data: utf8.encode(serializeRelationships({ items: context.relationships, opaque: [] })) });
            }
        });
        entries.unshift({ name: CONTENT_TYPES_ZIP_ITEM, data: utf8.encode(serializeContentTypes({ records })) });
        return writeZip(entries);
    }

    // ---------------------------------------------------------------------------------------------------------------------------
    // Binary data (images)

    private collectBinaryData(element: OpenXmlElement): void {
        for (const child of elementChildren(element)) {
            if (isWord(child, 'docOleData')) {
                continue;
            }
            if (isWord(child, 'binData')) {
                const name: string | undefined = wordAttribute(child, 'name');
                if (name !== undefined && !this.images.has(name)) {
                    this.registerImage(name, textOf(child));
                }
                continue;
            }
            this.collectBinaryData(child);
        }
    }

    private registerImage(name: string, base64: string): void {
        let data: Uint8Array;
        try {
            data = decodeBase64(base64.replace(/\s+/g, ''));
        } catch {
            this.note('A w:binData element holds invalid base64 data and was not read');
            return;
        }
        if (data.byteLength > this.limits.singlePartUncompressedSize) {
            throw new PackageError('security/limit-exceeded', 'A w:binData element exceeds the resource limits');
        }
        const dot: number = name.lastIndexOf('.');
        const extension: string = dot < 0 ? 'png' : name.slice(dot + 1).toLowerCase();
        const target: string = 'media/image' + (this.images.size + 1) + '.' + extension;
        this.images.set(name, { extension, data, target });
        this.imageParts.push({
            name: '/word/' + target,
            // eslint-disable-next-line security/detect-object-injection
            contentType: IMAGE_CONTENT_TYPES[extension] === undefined ? 'application/octet-stream' : IMAGE_CONTENT_TYPES[extension],
            data
        });
    }

    // ---------------------------------------------------------------------------------------------------------------------------
    // Generic element conversion

    private convertAttributes(element: OpenXmlElement, localName: string): OpenXmlAttribute[] {
        const attributes: OpenXmlAttribute[] = [];
        for (const attribute of element.attributes) {
            if (attribute.namespaceUri === WORDML_2003_NAMESPACE) {
                // eslint-disable-next-line security/detect-object-injection
                const renamed: string | undefined = ATTRIBUTE_RENAMES[attribute.localName];
                const name: string = renamed === undefined ? camelCase(attribute.localName) : renamed;
                // The font hint value `fareast` is `eastAsia` in ECMA-376.
                const value: string = localName === 'rFonts' && name === 'hint' && attribute.value === 'fareast'
                    ? 'eastAsia' : this.convertValue(localName, attribute.value);
                attributes.push(wAttr(name, value));
            } else if (attribute.namespaceUri === XML_NAMESPACE) {
                attributes.push(attribute);
            } else if (attribute.namespaceUri === '' || attribute.namespaceUri === V_NAMESPACE || attribute.namespaceUri === O_NAMESPACE
                || attribute.namespaceUri === W10_NAMESPACE) {
                attributes.push(attribute);
            } else if (attribute.namespaceUri === WX_NAMESPACE || attribute.namespaceUri === AML_NAMESPACE
                || attribute.namespaceUri === DT_NAMESPACE || DROPPED_NAMESPACES.indexOf(attribute.namespaceUri) >= 0) {
                continue;
            } else {
                attributes.push(attribute);
            }
        }
        return attributes;
    }

    private convertValue(elementName: string, value: string): string {
        if (ENUMERATED_VALUE_ELEMENTS.indexOf(elementName) < 0) {
            return value;
        }
        // eslint-disable-next-line security/detect-object-injection
        const renamed: string | undefined = VALUE_RENAMES[value];
        if (renamed !== undefined) {
            return renamed;
        }
        return isHyphenatedWord(value) ? camelCase(value) : value;
    }

    // Converts the children of an element, dropping the white space between elements.
    private convertChildren(element: OpenXmlElement, textElement: boolean): OpenXmlChild[] {
        const children: OpenXmlChild[] = [];
        for (const child of element.children) {
            if (child.kind === 'text') {
                if (textElement || child.value.trim().length > 0) {
                    children.push(child);
                }
            } else {
                for (const converted of this.convertNode(child, element)) {
                    children.push(converted);
                }
            }
        }
        return children;
    }

    private convertNode(node: OpenXmlElement, parent: OpenXmlElement): OpenXmlChild[] {
        if (node.namespaceUri === WORDML_2003_NAMESPACE) {
            return this.convertWordElement(node, parent);
        }
        if (node.namespaceUri === AML_NAMESPACE) {
            return node.localName === 'annotation' ? this.convertAnnotation(node, parent) : [];
        }
        if (node.namespaceUri === WX_NAMESPACE) {
            if (node.localName === 'sub-section' || node.localName === 'pBdrGroup' || node.localName === 'sect') {
                return this.convertChildren(node, false);
            }
            return [];
        }
        if (DROPPED_NAMESPACES.indexOf(node.namespaceUri) >= 0) {
            return [];
        }
        return [this.convertForeignElement(node)];
    }

    // Keeps an element of another vocabulary (VML, math) and converts the 2003 content inside it.
    private convertForeignElement(node: OpenXmlElement): OpenXmlElement {
        let attributes: OpenXmlAttribute[] = this.convertAttributes(node, node.localName);
        if (node.namespaceUri === V_NAMESPACE && node.localName === 'imagedata') {
            attributes = this.convertImageData(attributes);
        }
        return {
            kind: 'element',
            namespaceUri: node.namespaceUri,
            localName: node.localName,
            prefix: node.prefix,
            attributes,
            namespaceDeclarations: node.namespaceDeclarations,
            children: this.convertChildren(node, false)
        };
    }

    private convertImageData(attributes: OpenXmlAttribute[]): OpenXmlAttribute[] {
        const result: OpenXmlAttribute[] = [];
        for (const attribute of attributes) {
            if (attribute.namespaceUri === '' && attribute.localName === 'src' && attribute.value.indexOf('wordml://') === 0) {
                const image: ImageBinary | undefined = this.images.get(attribute.value);
                if (image === undefined) {
                    this.note('A picture refers to missing binary data ' + attribute.value);
                    continue;
                }
                result.push(rAttr('id', this.current.imageRelationship(attribute.value, image.target)));
            } else {
                result.push(attribute);
            }
        }
        return result;
    }

    private convertWordElement(node: OpenXmlElement, parent: OpenXmlElement): OpenXmlChild[] {
        const local: string = node.localName;
        switch (local) {
        case 'binData':
        case 'proofErr':
        case 'hdr':
        case 'ftr':
            return [];
        case 'object':
            this.note('w:object (embedded OLE object) is not read, as in DocIO');
            return [];
        case 'hlink':
            return [this.convertHyperlink(node)];
        case 'footnote':
        case 'endnote':
            return this.convertNote(node, local === 'footnote', parent);
        case 'tblLook':
            return [this.convertTableLook(node)];
        case 'nfc':
            return [wElement('numFmt', [wAttr('val', this.numberFormat(wordAttribute(node, 'val')))])];
        default:
            break;
        }
        // eslint-disable-next-line security/detect-object-injection
        const renamed: string | undefined = ELEMENT_RENAMES[local];
        const name: string = renamed === undefined ? camelCase(local) : renamed;
        if (local === 'lvl') {
            return [this.convertListLevel(node)];
        }
        const textElement: boolean = TEXT_ELEMENTS.indexOf(name) >= 0;
        const attributes: OpenXmlAttribute[] = this.convertAttributes(node, name);
        if (textElement && this.preserveSpace && attributeOf(node, XML_NAMESPACE, 'space') === undefined) {
            attributes.push({ namespaceUri: XML_NAMESPACE, localName: 'space', prefix: 'xml', value: 'preserve' });
        }
        return [wElement(name, attributes, this.convertChildren(node, textElement))];
    }

    // A list level without `w:nfc` numbers with the decimal format, which ECMA-376 states explicitly.
    private convertListLevel(node: OpenXmlElement): OpenXmlElement {
        const converted: OpenXmlElement = wElement('lvl', this.convertAttributes(node, 'lvl'), this.convertChildren(node, false));
        if (elementChildren(node).some((c: OpenXmlElement) => isWord(c, 'nfc'))) {
            return converted;
        }
        const children: OpenXmlChild[] = converted.children.slice();
        const start: number = children.findIndex((c: OpenXmlChild) => c.kind === 'element' && c.localName === 'start');
        children.splice(start + 1, 0, wElement('numFmt', [wAttr('val', 'decimal')]));
        return { ...converted, children };
    }

    private numberFormat(value: string | undefined): string {
        if (value === undefined) {
            return 'decimal';
        }
        // eslint-disable-next-line security/detect-object-injection
        const format: string | undefined = NUMBER_FORMAT_CODES[value];
        return format === undefined ? 'decimal' : format;
    }

    private convertTableLook(node: OpenXmlElement): OpenXmlElement {
        const attributes: OpenXmlAttribute[] = [];
        let value: number = 0;
        let hasValue: boolean = false;
        const explicit: string | undefined = wordAttribute(node, 'val');
        if (explicit !== undefined && /^[0-9a-fA-F]+$/.test(explicit)) {
            value = parseInt(explicit, 16);
            hasValue = true;
            attributes.push(wAttr('val', explicit));
            // Word writes the individual flags next to the hexadecimal value.
            for (const flag of TABLE_LOOK_FLAGS) {
                if (wordAttribute(node, flag.name) === undefined && wordAttribute(node, hyphenated(flag.name)) === undefined) {
                    attributes.push(wAttr(flag.name, (value & flag.bit) === 0 ? '0' : '1'));
                }
            }
        }
        for (const flag of TABLE_LOOK_FLAGS) {
            const raw: string | undefined = wordAttribute(node, hyphenated(flag.name));
            const alternative: string | undefined = raw === undefined ? wordAttribute(node, flag.name) : raw;
            if (alternative !== undefined) {
                const on: boolean = alternative === 'on' || alternative === '1' || alternative === 'true';
                attributes.push(wAttr(flag.name, on ? '1' : '0'));
                if (!hasValue) {
                    value = on ? value | flag.bit : value & ~flag.bit;
                }
            }
        }
        if (!hasValue && attributes.length > 0) {
            let hex: string = value.toString(16).toUpperCase();
            while (hex.length < 4) {
                hex = '0' + hex;
            }
            attributes.unshift(wAttr('val', hex));
        }
        return wElement('tblLook', attributes);
    }

    private convertHyperlink(node: OpenXmlElement): OpenXmlElement {
        const attributes: OpenXmlAttribute[] = [];
        const destination: string | undefined = wordAttribute(node, 'dest');
        const bookmark: string | undefined = wordAttribute(node, 'bookmark');
        const tip: string | undefined = wordAttribute(node, 'screenTip');
        const frame: string | undefined = wordAttribute(node, 'target');
        if (destination !== undefined && destination.length > 0) {
            attributes.push(rAttr('id', this.current.add(PART_TYPES.hyperlink.relationship, destination, true)));
        }
        if (bookmark !== undefined && bookmark.length > 0) {
            attributes.push(wAttr('anchor', bookmark));
        }
        if (tip !== undefined) {
            attributes.push(wAttr('tooltip', tip));
        }
        if (frame !== undefined) {
            attributes.push(wAttr('tgtFrame', frame));
        }
        return wElement('hyperlink', attributes, this.convertChildren(node, false));
    }

    // ---------------------------------------------------------------------------------------------------------------------------
    // Annotations: bookmarks, comments and revisions

    private convertAnnotation(node: OpenXmlElement, parent: OpenXmlElement): OpenXmlChild[] {
        const type: string | undefined = wordAttribute(node, 'type');
        const id: string = attributeOf(node, AML_NAMESPACE, 'id') === undefined ? '0' : attributeOf(node, AML_NAMESPACE, 'id');
        switch (type) {
        case 'Word.Bookmark.Start': {
            const name: string | undefined = wordAttribute(node, 'name');
            const attributes: OpenXmlAttribute[] = [wAttr('id', id), wAttr('name', name === undefined ? '' : name)];
            const first: string | undefined = wordAttribute(node, 'colFirst');
            const last: string | undefined = wordAttribute(node, 'colLast');
            if (first !== undefined) {
                attributes.push(wAttr('colFirst', first));
            }
            if (last !== undefined) {
                attributes.push(wAttr('colLast', last));
            }
            return [wElement('bookmarkStart', attributes)];
        }
        case 'Word.Bookmark.End':
            return [wElement('bookmarkEnd', [wAttr('id', id)])];
        case 'Word.Comment.Start':
            return [wElement('commentRangeStart', [wAttr('id', id)])];
        case 'Word.Comment.End':
            return [wElement('commentRangeEnd', [wAttr('id', id)])];
        case 'Word.Comment':
            return this.convertComment(node, id, parent);
        case 'Word.Insertion':
        case 'Word.Deletion':
            return this.convertRevision(node, id, type === 'Word.Deletion');
        default:
            this.note('Annotation ' + (type === undefined ? '(untyped)' : type) + ' is not read');
            return [];
        }
    }

    private convertComment(node: OpenXmlElement, id: string, parent: OpenXmlElement): OpenXmlChild[] {
        const content: OpenXmlElement | undefined = elementChildren(node).filter((c: OpenXmlElement) => c.namespaceUri === AML_NAMESPACE && c.localName === 'content')[0];
        const outer: PartContext = this.current;
        if (this.commentContext === undefined) {
            this.commentContext = new PartContext('/word/comments.xml');
            this.headerFooterRelationships.push({ part: this.commentContext });
        }
        this.current = this.commentContext;
        const children: OpenXmlChild[] = content === undefined ? [] : this.convertChildren(content, false);
        this.current = outer;
        const author: string | undefined = attributeOf(node, AML_NAMESPACE, 'author');
        const date: string | undefined = attributeOf(node, AML_NAMESPACE, 'createdate');
        const initials: string | undefined = wordAttribute(node, 'initials');
        this.comments.push({
            id,
            author: author === undefined ? '' : author,
            date: date === undefined ? '' : date,
            initials: initials === undefined ? '' : initials,
            children
        });
        const reference: OpenXmlElement = wElement('commentReference', [wAttr('id', id)]);
        return parent.localName === 'r' && parent.namespaceUri === WORDML_2003_NAMESPACE ? [reference] : [wElement('r', [], [reference])];
    }

    private convertRevision(node: OpenXmlElement, id: string, deleted: boolean): OpenXmlChild[] {
        const content: OpenXmlElement | undefined = elementChildren(node).filter((c: OpenXmlElement) => c.namespaceUri === AML_NAMESPACE && c.localName === 'content')[0];
        const author: string | undefined = attributeOf(node, AML_NAMESPACE, 'author');
        const date: string | undefined = attributeOf(node, AML_NAMESPACE, 'createdate');
        const attributes: OpenXmlAttribute[] = [wAttr('id', id), wAttr('author', author === undefined ? '' : author)];
        if (date !== undefined) {
            attributes.push(wAttr('date', date));
        }
        const children: OpenXmlChild[] = content === undefined ? [] : this.convertChildren(content, false);
        const wrapped: OpenXmlChild[] = deleted ? children.map((child: OpenXmlChild) => this.toDeletedText(child)) : children;
        return [wElement(deleted ? 'del' : 'ins', attributes, wrapped)];
    }

    private toDeletedText(node: OpenXmlChild): OpenXmlChild {
        if (node.kind !== 'element') {
            return node;
        }
        const name: string = node.localName === 't' ? 'delText' : node.localName === 'instrText' ? 'delInstrText' : node.localName;
        return { ...node, localName: name, children: node.children.map((child: OpenXmlChild) => this.toDeletedText(child)) };
    }

    // ---------------------------------------------------------------------------------------------------------------------------
    // Footnotes and endnotes

    private convertNote(node: OpenXmlElement, isFootnote: boolean, parent: OpenXmlElement): OpenXmlChild[] {
        const id: number = ++this.noteCounter;
        const outer: PartContext = this.current;
        this.current = this.noteContext(isFootnote);
        const children: OpenXmlChild[] = this.convertChildren(node, false);
        this.current = outer;
        (isFootnote ? this.footnotes : this.endnotes).push({ id, children });
        const reference: OpenXmlElement = wElement(isFootnote ? 'footnoteReference' : 'endnoteReference', [wAttr('id', String(id))]);
        return parent.localName === 'r' ? [reference] : [wElement('r', [], [reference])];
    }

    private commentContext: PartContext | undefined;
    private footnoteContext: PartContext | undefined;
    private endnoteContext: PartContext | undefined;

    private noteContext(isFootnote: boolean): PartContext {
        if (isFootnote) {
            if (this.footnoteContext === undefined) {
                this.footnoteContext = new PartContext('/word/footnotes.xml');
                this.headerFooterRelationships.push({ part: this.footnoteContext });
            }
            return this.footnoteContext;
        }
        if (this.endnoteContext === undefined) {
            this.endnoteContext = new PartContext('/word/endnotes.xml');
            this.headerFooterRelationships.push({ part: this.endnoteContext });
        }
        return this.endnoteContext;
    }

    private buildNoteAndCommentParts(documentRels: PartContext): OutputPart[] {
        const result: OutputPart[] = [];
        if (this.footnotes.length > 0) {
            result.push(this.notePart('footnotes', 'footnote', this.footnotes));
            documentRels.add(PART_TYPES.footnotes.relationship, 'footnotes.xml', false);
        }
        if (this.endnotes.length > 0) {
            result.push(this.notePart('endnotes', 'endnote', this.endnotes));
            documentRels.add(PART_TYPES.endnotes.relationship, 'endnotes.xml', false);
        }
        if (this.comments.length > 0) {
            const comments: OpenXmlElement[] = this.comments.map((comment: CommentInfo) => {
                const attributes: OpenXmlAttribute[] = [wAttr('id', comment.id), wAttr('author', comment.author)];
                if (comment.date.length > 0) {
                    attributes.push(wAttr('date', comment.date));
                }
                if (comment.initials.length > 0) {
                    attributes.push(wAttr('initials', comment.initials));
                }
                return wElement('comment', attributes, comment.children);
            });
            result.push({
                name: '/word/comments.xml',
                contentType: PART_TYPES.comments.contentType,
                data: utf8.encode(this.serializeRoot('comments', comments))
            });
            documentRels.add(PART_TYPES.comments.relationship, 'comments.xml', false);
        }
        return result;
    }

    private notePart(root: string, item: string, notes: NoteInfo[]): OutputPart {
        const elements: OpenXmlElement[] = this.separatorsFor(item).map((separator: SeparatorNote) =>
            wElement(item, [wAttr('type', separator.type), wAttr('id', String(separator.id))], separator.children));
        for (const note of notes) {
            elements.push(wElement(item, [wAttr('id', String(note.id))], note.children));
        }
        return {
            name: '/word/' + root + '.xml',
            contentType: root === 'footnotes' ? PART_TYPES.footnotes.contentType : PART_TYPES.endnotes.contentType,
            data: utf8.encode(this.serializeRoot(root, elements))
        };
    }

    private serializeRoot(
        rootName: string,
        children: ReadonlyArray<OpenXmlChild>,
        attributes: ReadonlyArray<OpenXmlAttribute> = []
    ): string {
        const root: OpenXmlElement = {
            kind: 'element',
            namespaceUri: W,
            localName: rootName,
            prefix: 'w',
            attributes,
            namespaceDeclarations: [
                { prefix: 'w', namespaceUri: W },
                { prefix: 'r', namespaceUri: R_NAMESPACE },
                { prefix: 'v', namespaceUri: V_NAMESPACE },
                { prefix: 'o', namespaceUri: O_NAMESPACE },
                { prefix: 'w10', namespaceUri: W10_NAMESPACE }
            ],
            children
        };
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' + serializeXml(root);
    }

    // ---------------------------------------------------------------------------------------------------------------------------
    // Body and sections

    private convertBody(body: OpenXmlElement | undefined): string {
        const sections: SectionInfo[] = [];
        let open: SectionInfo = { blocks: [], sectPr: undefined };
        const pendingHeaders: OpenXmlElement[] = [];
        if (body !== undefined) {
            for (const child of elementChildren(body)) {
                if (child.namespaceUri === WX_NAMESPACE && child.localName === 'sect') {
                    const section: SectionInfo = { blocks: [], sectPr: undefined };
                    for (const inner of child.children) {
                        if (inner.kind !== 'element') {
                            continue;
                        }
                        if (isWord(inner, 'sectPr')) {
                            section.sectPr = inner;
                        } else {
                            for (const converted of this.convertNode(inner, child)) {
                                section.blocks.push(converted);
                            }
                        }
                    }
                    if (open.blocks.length > 0) {
                        sections.push(open);
                        open = { blocks: [], sectPr: undefined };
                    }
                    sections.push(section);
                } else if (isWord(child, 'sectPr')) {
                    open.sectPr = child;
                    sections.push(open);
                    open = { blocks: [], sectPr: undefined };
                } else if (isWord(child, 'hdr') || isWord(child, 'ftr')) {
                    pendingHeaders.push(child);
                } else {
                    for (const converted of this.convertNode(child, body)) {
                        open.blocks.push(converted);
                    }
                }
            }
        }
        if (open.blocks.length > 0 || sections.length === 0) {
            sections.push(open);
        }
        if (pendingHeaders.length > 0) {
            const last: SectionInfo = sections[sections.length - 1];
            last.sectPr = this.mergeHeaders(last.sectPr, pendingHeaders);
        }
        const bodyChildren: OpenXmlChild[] = [];
        sections.forEach((section: SectionInfo, index: number) => {
            const isLast: boolean = index === sections.length - 1;
            const sectPr: OpenXmlElement = this.convertSectionProperties(section.sectPr);
            const blocks: OpenXmlChild[] = section.blocks.slice();
            if (isLast) {
                blocks.push(sectPr);
            } else if (section.sectPr !== undefined || !endsWithSectionBreak(blocks)) {
                // Otherwise Word 2003 already placed this section's properties in its last paragraph.
                blocks.push(this.attachSectionBreak(blocks, sectPr));
            }
            for (const block of blocks) {
                bodyChildren.push(block);
            }
        });
        const root: OpenXmlElement = wElement('body', [], bodyChildren);
        return this.serializeRoot('document', [root]);
    }

    private mergeHeaders(sectPr: OpenXmlElement | undefined, headers: OpenXmlElement[]): OpenXmlElement {
        const base: OpenXmlElement = sectPr === undefined
            ? { kind: 'element', namespaceUri: WORDML_2003_NAMESPACE, localName: 'sectPr', prefix: 'w', attributes: [], namespaceDeclarations: [], children: [] }
            : sectPr;
        return { ...base, children: headers.concat(base.children as OpenXmlElement[]) };
    }

    // Puts the section properties into the last paragraph of the section, adding an empty paragraph after a table.
    private attachSectionBreak(content: OpenXmlChild[], sectPr: OpenXmlElement): OpenXmlChild {
        const last: OpenXmlChild | undefined = content[content.length - 1];
        if (last !== undefined && last.kind === 'element' && last.namespaceUri === W && last.localName === 'p') {
            content.pop();
            const children: OpenXmlChild[] = last.children.slice();
            const hasProperties: boolean = children.some((c: OpenXmlChild) => c.kind === 'element' && c.localName === 'pPr');
            if (!hasProperties) {
                children.unshift(wElement('pPr', [], [sectPr]));
                return { ...last, children };
            }
            return {
                ...last,
                children: children.map((c: OpenXmlChild): OpenXmlChild => c.kind === 'element' && c.localName === 'pPr'
                    ? { ...c, children: c.children.concat([sectPr]) }
                    : c)
            };
        }
        return wElement('p', [], [wElement('pPr', [], [sectPr])]);
    }

    private convertSectionProperties(source: OpenXmlElement | undefined): OpenXmlElement {
        const references: OpenXmlElement[] = [];
        const children: OpenXmlChild[] = [];
        if (source !== undefined) {
            for (const child of elementChildren(source)) {
                if (isWord(child, 'hdr') || isWord(child, 'ftr')) {
                    references.push(this.convertHeaderFooter(child));
                } else {
                    for (const converted of this.convertNode(child, source)) {
                        children.push(converted);
                    }
                }
            }
        }
        if (children.length === 0 && references.length === 0) {
            children.push(wElement('pgSz', [wAttr('w', '12240'), wAttr('h', '15840')]));
            children.push(wElement('pgMar', [wAttr('top', '1440'), wAttr('right', '1440'), wAttr('bottom', '1440'), wAttr('left', '1440'),
                wAttr('header', '720'), wAttr('footer', '720'), wAttr('gutter', '0')]));
        }
        return wElement('sectPr', [], (references as OpenXmlChild[]).concat(children));
    }

    private convertHeaderFooter(node: OpenXmlElement): OpenXmlElement {
        const isHeader: boolean = node.localName === 'hdr';
        const type: string | undefined = wordAttribute(node, 'type');
        const mapped: string = type === 'even' ? 'even' : type === 'first' ? 'first' : 'default';
        const index: number = isHeader ? ++this.headerCounter : ++this.footerCounter;
        const name: string = '/word/' + (isHeader ? 'header' : 'footer') + index + '.xml';
        const outer: PartContext = this.current;
        const part: PartContext = new PartContext(name);
        this.current = part;
        const children: OpenXmlChild[] = this.convertChildren(node, false);
        this.current = outer;
        this.headerFooterRelationships.push({ part });
        this.headersFooters.push({
            name,
            contentType: isHeader ? PART_TYPES.header.contentType : PART_TYPES.footer.contentType,
            data: utf8.encode(this.serializeRoot(isHeader ? 'hdr' : 'ftr', children))
        });
        const id: string = this.documentContext.add(isHeader ? PART_TYPES.header.relationship : PART_TYPES.footer.relationship, name.slice('/word/'.length), false);
        return wElement(isHeader ? 'headerReference' : 'footerReference', [wAttr('type', mapped), rAttr('id', id)]);
    }

    // ---------------------------------------------------------------------------------------------------------------------------
    // Styles, fonts, numbering and settings

    private convertStyles(styles: OpenXmlElement | undefined, fonts: OpenXmlElement | undefined): string {
        const children: OpenXmlChild[] = [];
        let hasDefaults: boolean = false;
        if (styles !== undefined) {
            for (const child of elementChildren(styles)) {
                if (isWord(child, 'versionOfBuiltInStylenames')) {
                    continue;
                }
                if (isWord(child, 'docDefaults')) {
                    hasDefaults = true;
                }
                for (const converted of this.convertNode(child, styles)) {
                    children.push(converted);
                }
            }
        }
        if (!hasDefaults && fonts !== undefined) {
            const defaults: OpenXmlElement | undefined = elementChildren(fonts).filter((c: OpenXmlElement) => isWord(c, 'defaultFonts'))[0];
            if (defaults !== undefined) {
                const attributes: OpenXmlAttribute[] = this.convertAttributes(defaults, 'rFonts');
                children.unshift(wElement('docDefaults', [], [wElement('rPrDefault', [], [wElement('rPr', [], [wElement('rFonts', attributes)])])]));
            }
        }
        return this.serializeRoot('styles', children);
    }

    private convertFontTable(fonts: OpenXmlElement): string {
        const children: OpenXmlChild[] = [];
        for (const child of elementChildren(fonts)) {
            if (isWord(child, 'defaultFonts')) {
                continue;
            }
            for (const converted of this.convertNode(child, fonts)) {
                children.push(converted);
            }
        }
        return this.serializeRoot('fonts', children);
    }

    private convertNumbering(lists: OpenXmlElement): string {
        const children: OpenXmlChild[] = [];
        for (const child of elementChildren(lists)) {
            for (const converted of this.convertNode(child, lists)) {
                children.push(converted);
            }
        }
        return this.serializeRoot('numbering', children);
    }

    private convertSettings(docPr: OpenXmlElement | undefined): string {
        const byName: Map<string, OpenXmlElement> = new Map<string, OpenXmlElement>();
        if (docPr !== undefined) {
            for (const child of elementChildren(docPr)) {
                if (child.namespaceUri !== WORDML_2003_NAMESPACE) {
                    continue;
                }
                if (child.localName === 'footnotePr' || child.localName === 'endnotePr') {
                    byName.set(child.localName, this.convertNoteProperties(child));
                    continue;
                }
                const converted: OpenXmlChild[] = this.convertNode(child, docPr);
                const first: OpenXmlChild | undefined = converted[0];
                if (SETTINGS_ELEMENT_ORDER.indexOf(child.localName) >= 0 && first !== undefined && first.kind === 'element') {
                    byName.set(child.localName, first);
                } else if (child.localName !== 'rsids') {
                    this.note('w:docPr/w:' + child.localName + ' is not carried over to the settings');
                }
            }
        }
        const children: OpenXmlChild[] = [];
        for (const name of SETTINGS_ELEMENT_ORDER) {
            let element: OpenXmlElement | undefined = byName.get(name);
            if (name === 'compat') {
                element = this.withCompatibilityMode(element);
            } else if (name === 'footnotePr' && this.footnotes.length > 0) {
                element = this.withSeparatorReferences(element, 'footnotePr', 'footnote');
            } else if (name === 'endnotePr' && this.endnotes.length > 0) {
                element = this.withSeparatorReferences(element, 'endnotePr', 'endnote');
            }
            // The empty note properties left by moved separators carry nothing.
            if (element !== undefined && !((name === 'footnotePr' || name === 'endnotePr') && element.children.length === 0)) {
                children.push(element);
            }
        }
        // Word 2003 XML documents use the Word 2003 compatibility mode (DocIO: CompatibilityMode.Word2003).
        return this.serializeRoot('settings', children);
    }

    // Converts `w:footnotePr` / `w:endnotePr` of `w:docPr`. Word 2003 XML keeps the separator notes there; they are moved to
    // the notes part and only the number properties stay in the settings.
    private convertNoteProperties(node: OpenXmlElement): OpenXmlElement {
        const isFootnote: boolean = node.localName === 'footnotePr';
        const item: string = isFootnote ? 'footnote' : 'endnote';
        const properties: OpenXmlChild[] = [];
        const separators: SeparatorNote[] = [];
        for (const child of elementChildren(node)) {
            if (isWord(child, item)) {
                const type: string = camelCase(wordAttribute(child, 'type') === undefined ? 'separator' : wordAttribute(child, 'type'));
                const outer: PartContext = this.current;
                this.current = this.noteContext(isFootnote);
                const children: OpenXmlChild[] = this.convertChildren(child, false);
                this.current = outer;
                const id: number = type === 'separator' ? -1 : type === 'continuationSeparator' ? 0 : -2;
                separators.push({ type, id, children });
            } else {
                for (const converted of this.convertNode(child, node)) {
                    properties.push(converted);
                }
            }
        }
        if (isFootnote) {
            this.footnoteSeparators = separators;
        } else {
            this.endnoteSeparators = separators;
        }
        return wElement(node.localName, [], properties);
    }

    private footnoteSeparators: SeparatorNote[] = [];
    private endnoteSeparators: SeparatorNote[] = [];

    private separatorsFor(item: string): SeparatorNote[] {
        const defined: SeparatorNote[] = item === 'footnote' ? this.footnoteSeparators : this.endnoteSeparators;
        if (defined.length > 0) {
            return defined;
        }
        const spacing: OpenXmlElement = wElement('pPr', [], [wElement('spacing', [wAttr('after', '0'), wAttr('line', '240'), wAttr('lineRule', 'auto')])]);
        return [
            { type: 'separator', id: -1, children: [wElement('p', [], [spacing, wElement('r', [], [wElement('separator')])])] },
            { type: 'continuationSeparator', id: 0, children: [wElement('p', [], [spacing, wElement('r', [], [wElement('continuationSeparator')])])] }
        ];
    }

    // Word lists the separator notes of the notes part in the settings, after the number properties.
    private withSeparatorReferences(properties: OpenXmlElement | undefined, name: string, item: string): OpenXmlElement {
        const references: OpenXmlElement[] = this.separatorsFor(item).filter((s: SeparatorNote) => s.type !== 'continuationNotice')
            .map((separator: SeparatorNote) => wElement(item, [wAttr('id', String(separator.id))]));
        return properties === undefined
            ? wElement(name, [], references)
            : { ...properties, children: properties.children.concat(references) };
    }

    private withCompatibilityMode(compat: OpenXmlElement | undefined): OpenXmlElement {
        const setting: OpenXmlElement = wElement('compatSetting', [wAttr('name', 'compatibilityMode'), wAttr('uri', 'http://schemas.microsoft.com/office/word'), wAttr('val', '11')]);
        if (compat === undefined) {
            return wElement('compat', [], [setting]);
        }
        const existing: boolean = compat.children.some((c: OpenXmlChild) => c.kind === 'element' && c.localName === 'compatSetting');
        return existing ? compat : { ...compat, children: compat.children.concat([setting]) };
    }

    // ---------------------------------------------------------------------------------------------------------------------------
    // Document properties

    private convertProperties(properties: OpenXmlElement | undefined): { core: string; app: string } {
        const values: Map<string, string> = new Map<string, string>();
        if (properties !== undefined) {
            for (const child of elementChildren(properties)) {
                values.set(child.localName, textOf(child));
            }
        }
        const core: string[] = [];
        const push: (tag: string, key: string, extra?: string) => void = (tag: string, key: string, extra: string = ''): void => {
            const value: string | undefined = values.get(key);
            if (value !== undefined && value.length > 0) {
                core.push('<' + tag + extra + '>' + escapeText(value) + '</' + tag + '>');
            }
        };
        push('dc:title', 'Title');
        push('dc:subject', 'Subject');
        push('dc:creator', 'Author');
        push('cp:keywords', 'Keywords');
        push('dc:description', 'Description');
        push('cp:lastModifiedBy', 'LastAuthor');
        push('cp:revision', 'Revision');
        push('dcterms:created', 'Created', ' xsi:type="dcterms:W3CDTF"');
        push('dcterms:modified', 'LastSaved', ' xsi:type="dcterms:W3CDTF"');
        push('cp:category', 'Category');
        const coreXml: string = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
            + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" '
            + 'xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
            + core.join('') + '</cp:coreProperties>';
        const app: string[] = [];
        const pushApp: (tag: string, key: string) => void = (tag: string, key: string): void => {
            const value: string | undefined = values.get(key);
            if (value !== undefined && value.length > 0) {
                app.push('<' + tag + '>' + escapeText(value) + '</' + tag + '>');
            }
        };
        pushApp('Template', 'Template');
        pushApp('TotalTime', 'TotalTime');
        pushApp('Pages', 'Pages');
        pushApp('Words', 'Words');
        pushApp('Characters', 'Characters');
        pushApp('Application', 'Application');
        pushApp('Lines', 'Lines');
        pushApp('Paragraphs', 'Paragraphs');
        pushApp('Company', 'Company');
        pushApp('Manager', 'Manager');
        pushApp('CharactersWithSpaces', 'CharactersWithSpaces');
        const version: string | undefined = values.get('Version');
        const versionParts: string[] = version === undefined ? [] : version.trim().split('.');
        if (versionParts.length >= 1 && versionParts.length <= 2 && /^\d{1,2}$/.test(versionParts[0])
            && (versionParts.length === 1 || /^\d{1,4}$/.test(versionParts[1]))) {
            // Extended properties require the AppVersion in the form XX.YYYY; Word 2003 writes a bare number.
            const fraction: string = (versionParts.length === 2 ? versionParts[1] : '') + '0000';
            app.push('<AppVersion>' + versionParts[0] + '.' + fraction.slice(0, 4) + '</AppVersion>');
        }
        const appXml: string = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
            + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" '
            + 'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' + app.join('') + '</Properties>';
        return { core: coreXml, app: appXml };
    }

    private convertCustomProperties(custom: OpenXmlElement): string | undefined {
        const properties: string[] = [];
        let id: number = 1;
        for (const child of elementChildren(custom)) {
            const name: string = child.localName.replace(/_x([0-9A-Fa-f]{4})_/g, (_m: string, hex: string) => String.fromCharCode(parseInt(hex, 16)));
            const type: string | undefined = attributeOf(child, DT_NAMESPACE, 'dt');
            const text: string = textOf(child);
            let value: string;
            switch (type) {
            case 'boolean':
                value = '<vt:bool>' + (text === 'true' || text === '1' ? 'true' : 'false') + '</vt:bool>';
                break;
            case 'i4':
            case 'int':
                value = '<vt:i4>' + escapeText(text) + '</vt:i4>';
                break;
            case 'float':
            case 'r8':
                value = '<vt:r8>' + escapeText(text) + '</vt:r8>';
                break;
            case 'date':
            case 'dateTime':
                value = '<vt:filetime>' + escapeText(text) + '</vt:filetime>';
                break;
            default:
                value = '<vt:lpwstr>' + escapeText(text) + '</vt:lpwstr>';
                break;
            }
            id++;
            properties.push('<property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="' + id + '" name="' + escapeAttribute(name) + '">' + value + '</property>');
        }
        if (properties.length === 0) {
            return undefined;
        }
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
            + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" '
            + 'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' + properties.join('') + '</Properties>';
    }
}

/**
 * Converts a parsed Word 2003 XML document (`w:wordDocument`) into a ZIP package of the equivalent ECMA-376 document and
 * reports the content that has no representation.
 *
 * `Syncfusion.DocIO` reads the 2003 vocabulary with its DOCX parser using hyphenated attribute names; this converter does the
 * same renaming up front, so the DOCX reader of this library opens the result.
 *
 * @param {OpenXmlElement} root - The parsed `w:wordDocument` element.
 * @param {ResourceLimitOverrides} limits - The optional resource limit overrides.
 * @returns {WordMl2003Conversion} The package bytes and the unsupported content messages.
 * @throws PackageError when the element is not a Word 2003 XML document.
 * @private
 */
export function convertWordMl2003(root: OpenXmlElement, limits?: ResourceLimitOverrides): WordMl2003Conversion {
    if (!isWordMl2003Root(root)) {
        throw new PackageError('package/invalid-wordml', 'The specified file is not a Word 2003 XML file');
    }
    const converter: Converter = new Converter(resolveResourceLimits(limits));
    const zip: Uint8Array = converter.convert(root);
    return { zip, unsupported: converter.unsupported };
}

/**
 * Converts a parsed Word 2003 XML document into the bytes of a ZIP package. See {@link convertWordMl2003}.
 *
 * @param {OpenXmlElement} root - The parsed `w:wordDocument` element.
 * @param {ResourceLimitOverrides} limits - The optional resource limit overrides.
 * @returns {Uint8Array} The ZIP package bytes.
 * @private
 */
export function wordMl2003RootToZip(root: OpenXmlElement, limits?: ResourceLimitOverrides): Uint8Array {
    return convertWordMl2003(root, limits).zip;
}

/**
 * Converts the bytes of a Word 2003 XML document into the bytes of a ZIP package. See {@link convertWordMl2003}.
 *
 * @param {Uint8Array} bytes - The XML document bytes.
 * @param {ResourceLimitOverrides} limits - The optional resource limit overrides.
 * @returns {Uint8Array} The ZIP package bytes.
 * @private
 */
export function wordMl2003ToZip(bytes: Uint8Array, limits?: ResourceLimitOverrides): Uint8Array {
    return wordMl2003RootToZip(parseXml(decodeXmlBytes(bytes), limits), limits);
}
