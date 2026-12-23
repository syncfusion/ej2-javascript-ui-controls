/**
 * OLE object OOXML codec: enums and the plain-data reader / writer for the `w:object` element.
 *
 * The OLE object DOM ({@link OleObject}) owns its state. This module only converts between that state and
 * OOXML: {@link readOleObjectXml} reads the modeled attributes of a parsed `w:object` into a plain record and
 * {@link buildOleObjectXml} generates the `w:object` element from one. Neither keeps an XML tree alive.
 *
 * Two schema-backed encodings are read:
 * - `o:OLEObject` (transitional `vml-officeDrawing.xsd` `CT_OLEObject`, ECMA-376-4 §19.2.2.20), the form Word and
 *   DocIO write;
 * - `w:objectEmbed` / `w:objectLink` (transitional `wml.xsd` `CT_ObjectEmbed` / `CT_ObjectLink`,
 *   ECMA-376-1 §17.3.3.20 / §17.3.3.21).
 *
 * Security (`.agent/policies/security.md`): nothing here executes, activates or fetches anything.
 *
 * @packageDocumentation
 */
import { pointToTwips, twipsToPoint } from '../document/length';
import { OpenXmlAttribute, OpenXmlElement, OpenXmlChild } from '../../core/xml/index';
import { NamespaceDeclaration } from '../../core/xml/model';

/**
 * Office namespace for VML Office Drawing / `o:OLEObject`.
 *
 * @private
 */
export const OFFICE_OLE_NAMESPACE: string = 'urn:schemas-microsoft-com:office:office';
const WML_NS: string = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const VML_NS: string = 'urn:schemas-microsoft-com:vml';
const W14_NS: string = 'http://schemas.microsoft.com/office/word/2010/wordml';
const R_NS: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

/**
 * Specifies the type of the OLE object field (embedded or linked). Matches DocIO `OleLinkType`.
 *
 * @public
 */
export enum OleLinkType {
    /** OLE object field type is EMBED. */
    Embed = 'embed',
    /** OLE object field type is LINK. */
    Link = 'link'
}

/**
 * Link refresh mode (`o:OLEObject/@UpdateMode`): `Always` or `OnCall`. Matches DocIO `UpdateMode` (internal there).
 *
 * @private
 */
export enum OleUpdateMode {
    /** Update automatically. */
    Always = 'always',
    /** Update on caller request. */
    OnCall = 'onCall'
}

/**
 * The modeled content of a `w:object` element that holds an OLE object.
 *
 * @private
 */
export interface OleObjectXmlData {
    linkType: OleLinkType;
    progId: string | undefined;
    /** Storage name from `@ObjectID` without the leading underscore. */
    oleStorageName: string | undefined;
    /** `true` for `DrawAspect="Icon"`, `false` for `Content`, `undefined` when absent. */
    displayAsIcon: boolean | undefined;
    updateMode: OleUpdateMode | undefined;
    lockedField: boolean | undefined;
    linkTypeDescription: string | undefined;
    fieldCodes: string | undefined;
    /** `@r:id` of the OLE element (embedding part or external link). */
    relationshipId: string | undefined;
    /** `v:imagedata/@r:id` (the picture of the object). */
    imageRelationshipId: string | undefined;
    /** Size of the placeholder shape in points. */
    width: number | undefined;
    height: number | undefined;
    /** `v:shape/@alt`. */
    alternativeText: string | undefined;
    /** `v:shape/@title`. */
    title: string | undefined;
}

function elementChildren(el: OpenXmlElement): ReadonlyArray<OpenXmlElement> {
    return el.children.filter((c: OpenXmlChild): c is OpenXmlElement => c.kind === 'element');
}

function attributeValue(el: OpenXmlElement, namespaceUri: string, localName: string): string | undefined {
    const found: OpenXmlAttribute | undefined = el.attributes.find(
        (a: OpenXmlAttribute): boolean => a.localName === localName && (a.namespaceUri === namespaceUri)
    );
    return found === undefined ? undefined : found.value;
}

/**
 * Attribute written unqualified by the schema but `w:`-qualified by Word.
 *
 * @param {OpenXmlElement} el - The element.
 * @param {string} localName - The attribute local name.
 * @returns {string | undefined} The value.
 */
function unqualifiedOrWml(el: OpenXmlElement, localName: string): string | undefined {
    const plain: string | undefined = attributeValue(el, '', localName);
    return plain !== undefined ? plain : attributeValue(el, WML_NS, localName);
}

function childText(el: OpenXmlElement, localName: string): string | undefined {
    const child: OpenXmlElement | undefined = elementChildren(el).find(
        (c: OpenXmlElement): boolean => c.namespaceUri === OFFICE_OLE_NAMESPACE && c.localName === localName
    );
    if (child === undefined) {
        return undefined;
    }
    let text: string = '';
    for (const part of child.children) {
        if (part.kind === 'text') {
            text += part.value;
        }
    }
    return text;
}

function parseTrueFalseBlank(value: string): boolean | undefined {
    const normalized: string = value.trim().toLowerCase();
    if (normalized === '' || normalized === 't' || normalized === 'true' || normalized === 'on' || normalized === '1') {
        return true;
    }
    if (normalized === 'f' || normalized === 'false' || normalized === 'off' || normalized === '0') {
        return false;
    }
    return undefined;
}

function parsePoints(value: string): number | undefined {
    const trimmed: string = value.trim();
    // eslint-disable-next-line security/detect-unsafe-regex
    const match: RegExpExecArray | null = /^(-?\d+(?:\.\d+)?)pt$/.exec(trimmed);
    if (match === null) {
        return undefined;
    }
    const points: number = Number(match[1]);
    return isFinite(points) ? points : undefined;
}

function styleMeasure(style: string, name: string): number | undefined {
    for (const declaration of style.split(';')) {
        const at: number = declaration.indexOf(':');
        if (at > 0 && declaration.slice(0, at).trim().toLowerCase() === name) {
            return parsePoints(declaration.slice(at + 1));
        }
    }
    return undefined;
}

function twipsAsPoints(value: string | undefined): number | undefined {
    if (value === undefined) {
        return undefined;
    }
    const twips: number = Number(value.trim());
    return isFinite(twips) ? twipsToPoint(twips) : undefined;
}

/**
 * Reads the modeled content of a `w:object` element.
 *
 * @param {OpenXmlElement} objectElement - The `w:object` element.
 * @returns {OleObjectXmlData | undefined} The data, `undefined` when the element holds no OLE object.
 * @private
 */
export function readOleObjectXml(objectElement: OpenXmlElement): OleObjectXmlData | undefined {
    let office: OpenXmlElement | undefined;
    let wml: OpenXmlElement | undefined;
    let shape: OpenXmlElement | undefined;
    for (const child of elementChildren(objectElement)) {
        if (child.namespaceUri === OFFICE_OLE_NAMESPACE && child.localName === 'OLEObject' && office === undefined) {
            office = child;
        } else if (child.namespaceUri === WML_NS && (child.localName === 'objectEmbed' || child.localName === 'objectLink')
            && wml === undefined) {
            wml = child;
        } else if (child.namespaceUri === VML_NS && (child.localName === 'shape' || child.localName === 'rect') && shape === undefined) {
            shape = child;
        }
    }
    const data: OleObjectXmlData = {
        linkType: OleLinkType.Embed,
        progId: undefined,
        oleStorageName: undefined,
        displayAsIcon: undefined,
        updateMode: undefined,
        lockedField: undefined,
        linkTypeDescription: undefined,
        fieldCodes: undefined,
        relationshipId: undefined,
        imageRelationshipId: undefined,
        width: undefined,
        height: undefined,
        alternativeText: undefined,
        title: undefined
    };
    if (office !== undefined) {
        data.linkType = attributeValue(office, '', 'Type') === 'Link' ? OleLinkType.Link : OleLinkType.Embed;
        data.progId = attributeValue(office, '', 'ProgID');
        const objectId: string | undefined = attributeValue(office, '', 'ObjectID');
        data.oleStorageName = objectId === undefined ? undefined : objectId.split('_').join('');
        const aspect: string | undefined = attributeValue(office, '', 'DrawAspect');
        data.displayAsIcon = aspect === undefined ? undefined : aspect === 'Icon';
        const update: string | undefined = attributeValue(office, '', 'UpdateMode');
        data.updateMode = update === undefined ? undefined : update.toLowerCase() === 'oncall' ? OleUpdateMode.OnCall : OleUpdateMode.Always;
        const locked: string | undefined = childText(office, 'LockedField');
        data.lockedField = locked === undefined ? undefined : parseTrueFalseBlank(locked);
        data.linkTypeDescription = childText(office, 'LinkType');
        data.fieldCodes = childText(office, 'FieldCodes');
        data.relationshipId = attributeValue(office, R_NS, 'id');
    } else if (wml !== undefined) {
        data.linkType = wml.localName === 'objectLink' ? OleLinkType.Link : OleLinkType.Embed;
        data.progId = attributeValue(wml, '', 'progId');
        const aspect: string | undefined = attributeValue(wml, '', 'drawAspect');
        data.displayAsIcon = aspect === undefined ? undefined : aspect === 'icon';
        const update: string | undefined = attributeValue(wml, '', 'updateMode');
        data.updateMode = update === undefined ? undefined : update === 'onCall' ? OleUpdateMode.OnCall : OleUpdateMode.Always;
        const locked: string | undefined = attributeValue(wml, '', 'lockedField');
        data.lockedField = locked === undefined ? undefined : parseTrueFalseBlank(locked);
        data.relationshipId = attributeValue(wml, R_NS, 'id');
    } else {
        return undefined;
    }
    if (shape !== undefined) {
        const style: string | undefined = attributeValue(shape, '', 'style');
        data.width = style === undefined ? undefined : styleMeasure(style, 'width');
        data.height = style === undefined ? undefined : styleMeasure(style, 'height');
        data.alternativeText = attributeValue(shape, '', 'alt');
        data.title = attributeValue(shape, '', 'title');
        for (const shapeChild of elementChildren(shape)) {
            if (shapeChild.namespaceUri === VML_NS && shapeChild.localName === 'imagedata') {
                const id: string | undefined = attributeValue(shapeChild, R_NS, 'id');
                if (id !== undefined && id.length > 0) {
                    data.imageRelationshipId = id;
                }
                break;
            }
        }
    }
    if (data.width === undefined) {
        data.width = twipsAsPoints(unqualifiedOrWml(objectElement, 'dxaOrig'));
    }
    if (data.height === undefined) {
        data.height = twipsAsPoints(unqualifiedOrWml(objectElement, 'dyaOrig'));
    }
    return data;
}

/**
 * Everything the `w:object` element is generated from.
 *
 * @private
 */
export interface OleObjectXmlSource {
    linkType: OleLinkType;
    /** `@ProgID`. */
    progId: string;
    oleStorageName: string;
    displayAsIcon: boolean;
    updateMode: OleUpdateMode;
    lockedField: boolean | undefined;
    linkTypeDescription: string | undefined;
    fieldCodes: string | undefined;
    /** `@r:id` of the OLE element; empty when the object has no part or link yet. */
    relationshipId: string;
    /** `v:imagedata/@r:id`; empty when the picture has no media yet. */
    imageRelationshipId: string;
    /** Size of the placeholder shape in points. */
    width: number;
    height: number;
    alternativeText: string | undefined;
    title: string | undefined;
    /** Identifier of the placeholder shape (`v:shape/@id`, `@ShapeID`). */
    shapeId: string;
    /** `w14:anchorId`. */
    anchorId: string;
}

function attr(localName: string, value: string): OpenXmlAttribute {
    return { namespaceUri: '', prefix: '', localName, value };
}

function el(
    namespaceUri: string,
    prefix: string,
    localName: string,
    attributes: ReadonlyArray<OpenXmlAttribute>,
    children: ReadonlyArray<OpenXmlChild> = [],
    namespaceDeclarations: ReadonlyArray<NamespaceDeclaration> = []
): OpenXmlElement {
    return { kind: 'element', namespaceUri, prefix, localName, attributes, namespaceDeclarations: [...namespaceDeclarations], children };
}

function formatPoints(points: number): string {
    return String(Math.round(points * 100) / 100);
}

/**
 * Generates the `w:object` element of an OLE object (always the `o:OLEObject` form Word writes; DocIO
 * `DocxDocumentBodySerializer.SerializeOleObject`):
 *
 * ```xml
 * <w:object w:dxaOrig w:dyaOrig w14:anchorId>
 *   <v:shape id type style o:ole="" [alt] [title]><v:imagedata r:id o:title=""/></v:shape>
 *   <o:OLEObject Type ProgID ShapeID DrawAspect [UpdateMode | ObjectID] r:id>
 *     [o:LinkType][o:LockedField][o:FieldCodes]
 *   </o:OLEObject>
 * </w:object>
 * ```
 *
 * @param {OleObjectXmlSource} source - The state of the object.
 * @returns {OpenXmlElement} The element.
 * @private
 */
export function buildOleObjectXml(source: OleObjectXmlSource): OpenXmlElement {
    const link: boolean = source.linkType === OleLinkType.Link;
    const shapeAttributes: OpenXmlAttribute[] = [
        attr('id', source.shapeId),
        attr('type', '#_x0000_t75'),
        attr('style', `width:${formatPoints(source.width)}pt;height:${formatPoints(source.height)}pt`),
        { namespaceUri: OFFICE_OLE_NAMESPACE, prefix: 'o', localName: 'ole', value: '' }
    ];
    if (source.alternativeText !== undefined && source.alternativeText.length > 0) {
        shapeAttributes.push(attr('alt', source.alternativeText));
    }
    if (source.title !== undefined && source.title.length > 0) {
        shapeAttributes.push(attr('title', source.title));
    }
    const imageDataAttributes: OpenXmlAttribute[] = [];
    if (source.imageRelationshipId.length > 0) {
        imageDataAttributes.push({ namespaceUri: R_NS, prefix: 'r', localName: 'id', value: source.imageRelationshipId });
    }
    imageDataAttributes.push({ namespaceUri: OFFICE_OLE_NAMESPACE, prefix: 'o', localName: 'title', value: source.title === undefined ? '' : source.title });
    const shape: OpenXmlElement = el(VML_NS, 'v', 'shape', shapeAttributes, [el(VML_NS, 'v', 'imagedata', imageDataAttributes)]);

    const oleAttributes: OpenXmlAttribute[] = [
        attr('Type', link ? 'Link' : 'Embed'),
        attr('ProgID', source.progId),
        attr('ShapeID', source.shapeId),
        attr('DrawAspect', source.displayAsIcon ? 'Icon' : 'Content')
    ];
    if (link) {
        oleAttributes.push(attr('UpdateMode', source.updateMode === OleUpdateMode.OnCall ? 'OnCall' : 'Always'));
    } else {
        oleAttributes.push(attr('ObjectID', '_' + source.oleStorageName));
    }
    if (source.relationshipId.length > 0) {
        oleAttributes.push({ namespaceUri: R_NS, prefix: 'r', localName: 'id', value: source.relationshipId });
    }
    const oleChildren: OpenXmlElement[] = [];
    if (link) {
        if (source.linkTypeDescription !== undefined) {
            oleChildren.push(el(OFFICE_OLE_NAMESPACE, 'o', 'LinkType', [], [{ kind: 'text', value: source.linkTypeDescription }]));
        }
        if (source.lockedField !== undefined) {
            oleChildren.push(el(OFFICE_OLE_NAMESPACE, 'o', 'LockedField', [], [{ kind: 'text', value: source.lockedField ? 'true' : 'false' }]));
        }
        if (source.fieldCodes !== undefined) {
            oleChildren.push(el(OFFICE_OLE_NAMESPACE, 'o', 'FieldCodes', [], [{ kind: 'text', value: source.fieldCodes }]));
        }
    }
    const ole: OpenXmlElement = el(OFFICE_OLE_NAMESPACE, 'o', 'OLEObject', oleAttributes, oleChildren);
    return el(WML_NS, 'w', 'object', [
        { namespaceUri: WML_NS, prefix: 'w', localName: 'dxaOrig', value: String(pointToTwips(source.width)) },
        { namespaceUri: WML_NS, prefix: 'w', localName: 'dyaOrig', value: String(pointToTwips(source.height)) },
        { namespaceUri: W14_NS, prefix: 'w14', localName: 'anchorId', value: source.anchorId }
    ], [shape, ole], [
        { prefix: 'w14', namespaceUri: W14_NS },
        { prefix: 'v', namespaceUri: VML_NS },
        { prefix: 'o', namespaceUri: OFFICE_OLE_NAMESPACE },
        { prefix: 'r', namespaceUri: R_NS }
    ]);
}
