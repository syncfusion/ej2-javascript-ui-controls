import { decodeBase64, encodeBase64 } from '../../core/compat/base64';
import { PackageError } from '../../core/errors/docx-error';
import { ContentTypeRecord, ContentTypes, RELATIONSHIPS_CONTENT_TYPE, serializeContentTypes, CONTENT_TYPES_ZIP_ITEM } from '../../core/opc/content-types';
import { OpcPackage, PackagePart, PartRelationshipSet } from '../../core/opc/package';
import { isPackageRelationshipsPartName, isRelationshipsPartName, packageRelationshipsPartName, partName, partNameKey, partRelationshipsPartName, zipItemFromPartName, PartName } from '../../core/opc/part-name';
import { serializeRelationships } from '../../core/opc/relationships';
import { ResourceLimitOverrides, resolveResourceLimits, ResourceLimits } from '../../core/security/limits';
import { OpenXmlChild, OpenXmlElement } from '../../core/xml/model';
import { decodeXmlBytes, parseXml } from '../../core/xml/parse';
import { serializeXml } from '../../core/xml/serialize';
import { writeZip } from '../../core/zip/write';
import { ZipEntry } from '../../core/zip/zip-entry';

/**
 * Namespace of the Flat OPC (`pkg:package`) document, as declared by `Syncfusion.DocIO` `DocxConstants.PKG_namespace`.
 *
 * @private
 */
export const FLAT_OPC_NAMESPACE: string = 'http://schemas.microsoft.com/office/2006/xmlPackage';

const utf8: TextEncoder = new TextEncoder();

function attributeValue(element: OpenXmlElement, localName: string): string | undefined {
    for (const attribute of element.attributes) {
        if (attribute.localName === localName && (attribute.namespaceUri === FLAT_OPC_NAMESPACE || attribute.namespaceUri === '')) {
            return attribute.value;
        }
    }
    return undefined;
}

function childElements(element: OpenXmlElement): OpenXmlElement[] {
    return element.children.filter((child: OpenXmlChild): child is OpenXmlElement => child.kind === 'element');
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

/**
 * Copies the namespace declarations in scope from the ancestors onto the part root so that the serialized part is self contained.
 *
 * @param {OpenXmlElement} element - The part root.
 * @param {ReadonlyArray<OpenXmlElement>} ancestors - The `pkg:package`, `pkg:part` and `pkg:xmlData` elements.
 * @returns {OpenXmlElement} The part root with the inherited declarations.
 * @private
 */
function withInheritedNamespaces(element: OpenXmlElement, ancestors: ReadonlyArray<OpenXmlElement>): OpenXmlElement {
    const declared: Set<string> = new Set<string>(element.namespaceDeclarations.map((d: { prefix: string }) => d.prefix));
    const inherited: Array<{ prefix: string; namespaceUri: string }> = [];
    for (let i: number = ancestors.length - 1; i >= 0; i--) {
        // eslint-disable-next-line security/detect-object-injection
        for (const declaration of ancestors[i].namespaceDeclarations) {
            if (!declared.has(declaration.prefix) && declaration.namespaceUri !== FLAT_OPC_NAMESPACE) {
                declared.add(declaration.prefix);
                inherited.push({ prefix: declaration.prefix, namespaceUri: declaration.namespaceUri });
            }
        }
    }
    if (inherited.length === 0) {
        return element;
    }
    return {
        kind: 'element',
        namespaceUri: element.namespaceUri,
        localName: element.localName,
        prefix: element.prefix,
        attributes: element.attributes,
        namespaceDeclarations: element.namespaceDeclarations.concat(inherited),
        children: element.children
    };
}

/**
 * Reports whether the root element of an XML document is a Flat OPC package.
 *
 * @param {OpenXmlElement} root - The document element.
 * @returns {boolean} `true` for `pkg:package` in the Flat OPC namespace.
 * @private
 */
export function isFlatOpcRoot(root: OpenXmlElement): boolean {
    return root.localName === 'package' && root.namespaceUri === FLAT_OPC_NAMESPACE;
}

/**
 * Converts a Flat OPC (`pkg:package`) XML document into the bytes of an equivalent ZIP based Open Packaging package.
 *
 * Mirrors `DocxParser.OpenFlatOPC` of DocIO: every `pkg:part` becomes a package item, `pkg:xmlData` is written as an XML
 * part and `pkg:binaryData` is base64 decoded.
 *
 * @param {Uint8Array} bytes - The XML document bytes.
 * @param {ResourceLimitOverrides} limits - The optional resource limit overrides.
 * @returns {Uint8Array} The ZIP package bytes.
 * @throws PackageError when the document is not a well formed Flat OPC package.
 * @private
 */
export function flatOpcToZip(bytes: Uint8Array, limits?: ResourceLimitOverrides): Uint8Array {
    return flatOpcRootToZip(parseXml(decodeXmlBytes(bytes), limits), limits);
}

/**
 * Converts the parsed root of a Flat OPC document into ZIP package bytes. See {@link flatOpcToZip}.
 *
 * @param {OpenXmlElement} root - The parsed `pkg:package` element.
 * @param {ResourceLimitOverrides} limits - The optional resource limit overrides.
 * @returns {Uint8Array} The ZIP package bytes.
 * @private
 */
export function flatOpcRootToZip(root: OpenXmlElement, limits?: ResourceLimitOverrides): Uint8Array {
    const resolved: ResourceLimits = resolveResourceLimits(limits);
    if (!isFlatOpcRoot(root)) {
        throw new PackageError('package/invalid-flat-opc', 'The XML document is not a Flat OPC package');
    }
    const records: ContentTypeRecord[] = [{ kind: 'default', extension: 'rels', contentType: RELATIONSHIPS_CONTENT_TYPE }];
    const entries: ZipEntry[] = [];
    const seen: Set<string> = new Set<string>();
    let total: number = 0;
    for (const part of childElements(root)) {
        if (part.localName !== 'part' || part.namespaceUri !== FLAT_OPC_NAMESPACE) {
            continue;
        }
        const name: string | undefined = attributeValue(part, 'name');
        const contentType: string | undefined = attributeValue(part, 'contentType');
        if (name === undefined || name.charAt(0) !== '/') {
            throw new PackageError('package/invalid-flat-opc', 'A Flat OPC part is missing its name');
        }
        const logical: PartName = partName(name);
        const key: string = partNameKey(logical);
        if (seen.has(key)) {
            throw new PackageError('package/duplicate-zip-entry', 'Duplicate Flat OPC part ' + name);
        }
        seen.add(key);
        let data: Uint8Array | undefined;
        for (const content of childElements(part)) {
            if (content.namespaceUri !== FLAT_OPC_NAMESPACE) {
                continue;
            }
            if (content.localName === 'xmlData') {
                const rootsOfData: OpenXmlElement[] = childElements(content);
                if (rootsOfData.length > 0) {
                    data = utf8.encode(serializeXml(withInheritedNamespaces(rootsOfData[0], [root, part, content])));
                }
            } else if (content.localName === 'binaryData') {
                data = decodeBase64(textOf(content).replace(/\s+/g, ''));
            }
        }
        if (data === undefined) {
            data = new Uint8Array(0);
        }
        total += data.byteLength;
        if (data.byteLength > resolved.singlePartUncompressedSize || total > resolved.totalUncompressedSize) {
            throw new PackageError('security/limit-exceeded', 'The Flat OPC package exceeds the resource limits');
        }
        if (!isRelationshipsPartName(logical) && contentType !== undefined) {
            records.push({ kind: 'override', partName: name, contentType });
        }
        entries.push({ name: zipItemFromPartName(logical), data });
    }
    if (entries.length > resolved.entryCount) {
        throw new PackageError('security/limit-exceeded', 'The Flat OPC package has too many parts');
    }
    const contentTypes: ContentTypes = { records };
    entries.unshift({ name: CONTENT_TYPES_ZIP_ITEM, data: utf8.encode(serializeContentTypes(contentTypes)) });
    return writeZip(entries);
}

function isXmlContentType(contentType: string): boolean {
    return /\+xml$/i.test(contentType) || contentType === 'application/xml' || contentType === 'text/xml';
}

/**
 * Removes the XML declaration, so that the part can be embedded in a `pkg:xmlData` element.
 *
 * @param {string} xml - The part text.
 * @returns {string | undefined} The XML without declaration, or `undefined` when the text is not an XML element.
 * @private
 */
function embeddableXml(xml: string): string | undefined {
    const stripped: string = xml.replace(/^\uFEFF/, '').replace(/^\s*<\?xml[^>]*\?>/i, '').replace(/^\s+/, '');
    return stripped.charAt(0) === '<' && !/<!DOCTYPE/i.test(stripped) ? stripped : undefined;
}

function xmlDataPart(name: string, contentType: string, xml: string): string {
    return '<pkg:part pkg:name="' + escapeAttribute(name) + '" pkg:contentType="' + escapeAttribute(contentType) + '">'
        + '<pkg:xmlData>' + xml + '</pkg:xmlData></pkg:part>';
}

function binaryDataPart(name: string, contentType: string, data: Uint8Array): string {
    return '<pkg:part pkg:name="' + escapeAttribute(name) + '" pkg:contentType="' + escapeAttribute(contentType) + '" pkg:compression="store">'
        + '<pkg:binaryData>' + encodeBase64(data) + '</pkg:binaryData></pkg:part>';
}

function escapeAttribute(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Serializes an in-memory package as a Flat OPC (`pkg:package`) XML document with the `mso-application` instruction of
 * Word, the layout `DocxSerializator.SerializeWordML` of DocIO writes.
 *
 * @param {OpcPackage} pkg - The package.
 * @param {PartName} main - The main document part name, written first.
 * @returns {Uint8Array} The UTF-8 bytes of the XML document.
 * @private
 */
export function packageToFlatOpc(pkg: OpcPackage, main: PartName): Uint8Array {
    const mainKey: string = partNameKey(main);
    const chunks: string[] = [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n',
        '<?mso-application progid="Word.Document"?>\r\n',
        '<pkg:package xmlns:pkg="' + FLAT_OPC_NAMESPACE + '">'
    ];
    const packageRelationshipsXml: string = stripDeclaration(serializeRelationships(pkg.packageRelationships));
    chunks.push(xmlDataPart(packageRelationshipsPartName(), RELATIONSHIPS_CONTENT_TYPE, packageRelationshipsXml));
    const relsOf: (set: PartRelationshipSet) => string = (set: PartRelationshipSet): string => xmlDataPart(
        partRelationshipsPartName(set.source), RELATIONSHIPS_CONTENT_TYPE, stripDeclaration(serializeRelationships(set.relationships))
    );
    const ordered: PackagePart[] = pkg.parts.filter((p: PackagePart) => partNameKey(p.name) === mainKey)
        .concat(pkg.parts.filter((p: PackagePart) => partNameKey(p.name) !== mainKey));
    const emitted: Set<string> = new Set<string>();
    const emitRels: (source: PartName) => void = (source: PartName): void => {
        for (const set of pkg.partRelationships) {
            if (partNameKey(set.source) === partNameKey(source) && !emitted.has(partNameKey(source))
                && (set.relationships.items.length > 0 || set.relationships.opaque.length > 0)) {
                emitted.add(partNameKey(source));
                chunks.push(relsOf(set));
            }
        }
    };
    for (const part of ordered) {
        if (isRelationshipsPartName(part.name) || isPackageRelationshipsPartName(part.name)) {
            continue;
        }
        let rendered: string | undefined;
        if (isXmlContentType(part.contentType)) {
            const xml: string | undefined = embeddableXml(decodeXmlBytes(part.data));
            if (xml !== undefined) {
                rendered = xmlDataPart(part.name, part.contentType, xml);
            }
        }
        chunks.push(rendered === undefined ? binaryDataPart(part.name, part.contentType, part.data) : rendered);
        emitRels(part.name);
    }
    for (const set of pkg.partRelationships) {
        emitRels(set.source);
    }
    chunks.push('</pkg:package>');
    return utf8.encode(chunks.join(''));
}

function stripDeclaration(xml: string): string {
    return xml.replace(/^\s*<\?xml[^>]*\?>\s*/i, '');
}
