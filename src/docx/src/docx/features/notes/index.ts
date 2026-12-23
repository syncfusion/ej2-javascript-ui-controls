import { DetachedObjectError, DocxError } from '../../core/errors/docx-error';
import { parseBodyBlocks, serializeBodyBlocks } from '../document/body-blocks';
import { BodyBlockParseContext } from '../../core/registry/block-handlers';
import { WordDocument, FeaturePartState } from '../document/document';
import { Body } from '../document/body';
import { ParagraphElementType, registerParagraphElementClassifier } from '../document/element-type';
import { EntityType } from '../document/entity-type';
import { FeatureMultiPackagePart } from '../document/feature-multi-package-part';
import { FeatureRunLeaf } from '../document/feature-run-leaf';
import { CharacterFormat, CharacterFormatHost, CharacterFormatSnapshot, SubSuperScript } from '../document/character-format';
import { BlockContent, Paragraph } from '../document/paragraph';
import { ParagraphItemOwner } from '../document/paragraph-item';
import { FeatureRunParagraphItem, ParagraphItem, SpecialCharacterType, Symbol as SymbolParagraphItem, TextRange, WireRunGroup, createTextAndTabItems } from '../document/text-range';
import { elementChildren, isWml, wmlAttr, wmlElement, xmlSpacePreserve } from '../document/wml';
import { allocateRelationshipId, OpcRelationship, RelationshipId } from '../../core/opc/relationships';
import { partByName, relationshipsForPart, OpcPackage, PackagePart } from '../../core/opc/package';
import { partName, partNameKey, resolveInternalTarget, PartName } from '../../core/opc/part-name';
import { featureId, isFeatureRegistered, registerFeature, registerFeatureMultiPartHandler, registerFeatureMaterializeHandler, registerFeatureRunLeafHandler, replaceOrAddPackagePart, usedMainDocumentRelationshipIds, visitParagraphsInDocumentOrder } from '../../core/registry/index';
import { settingsFor, SettingsPart } from '../settings/index';
import { EndnoteProperties, FootnoteProperties } from '../settings/footnote-properties';
import { FeatureMultiPartLoadContext } from '../../core/registry/multi-part-handlers';
import { parseXml, serializeXml, closePartNamespaces, learnNamespaceDeclarations, WML_TRANSITIONAL_NAMESPACE, OpenXmlElement } from '../../core/xml/index';
import { FeatureId } from '../../core/registry/feature-registry';
import { OpenXmlAttribute } from '../../core/xml/model';
import { FootnoteType, NoteMarkOptions, MAX_CUSTOM_MARKER_LENGTH, normalizeSymbolCode } from './note-types';
export { FootnoteType, FootEndnoteNumberFormat, FootnoteRestartIndex, EndnoteRestartIndex, FootnotePosition, EndnotePosition, NoteMarkOptions } from './note-types';
const NOTES: FeatureId = featureId('notes');
const WML: string = WML_TRANSITIONAL_NAMESPACE;
const utf8Decoder: TextDecoder = new TextDecoder('utf-8');
const utf8: TextEncoder = new TextEncoder();
/**
 * Transitional footnotes relationship (ECMA-376-4 Â§9.2.6).
 *
 * @private
 * Transitional footnotes relationship (ECMA-376-4 §9.2.6). */
export const FOOTNOTES_RELATIONSHIP_TYPE: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes';
/**
 * Transitional endnotes relationship (ECMA-376-4 Â§9.2.5).
 *
 * @private
 * Transitional endnotes relationship (ECMA-376-4 §9.2.5). */
export const ENDNOTES_RELATIONSHIP_TYPE: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/endnotes';
/**
 * Strict footnotes relationship.
 *
 * @private
 */
export const STRICT_FOOTNOTES_RELATIONSHIP_TYPE: string = 'http://purl.oclc.org/ooxml/officeDocument/relationships/footnotes';
/**
 * Strict endnotes relationship.
 *
 * @private
 */
export const STRICT_ENDNOTES_RELATIONSHIP_TYPE: string = 'http://purl.oclc.org/ooxml/officeDocument/relationships/endnotes';
/**
 * @private
 */
export const FOOTNOTES_CONTENT_TYPE: string = 'application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml';
/**
 * @private
 */
export const ENDNOTES_CONTENT_TYPE: string = 'application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml';
const FOOTNOTES_RELATIONSHIP_TYPES: string[] = [
    FOOTNOTES_RELATIONSHIP_TYPE,
    STRICT_FOOTNOTES_RELATIONSHIP_TYPE
];
const ENDNOTES_RELATIONSHIP_TYPES: string[] = [
    ENDNOTES_RELATIONSHIP_TYPE,
    STRICT_ENDNOTES_RELATIONSHIP_TYPE
];
const ALL_RELATIONSHIP_TYPES: string[] = [...FOOTNOTES_RELATIONSHIP_TYPES, ...ENDNOTES_RELATIONSHIP_TYPES];
/**
 * @private
 * Internal note kind; maps one-to-one onto {@link FootnoteType}.
 */
export type NoteKind = 'footnote' | 'endnote';
/**
 * @private
 */
export type FtnEdnType = 'normal' | 'separator' | 'continuationSeparator' | 'continuationNotice';
/**
 * @private
 * Special story of a notes part.
 */
export type NoteSpecialType = 'separator' | 'continuationSeparator' | 'continuationNotice';
const FOOTNOTE_REFERENCE_STYLE: string = 'FootnoteReference';
const ENDNOTE_REFERENCE_STYLE: string = 'EndnoteReference';
function wmlAttribute(el: OpenXmlElement, localName: string): string | undefined {
    const found: OpenXmlAttribute = el.attributes.find((a: OpenXmlAttribute) => a.localName === localName && (a.namespaceUri === '' || a.prefix === 'w'));
    return found == null ? undefined : found.value;
}
function parseNoteId(raw: string | undefined): number | undefined {
    if (raw === undefined || !/^-?\d+$/.test(raw)) {
        return undefined;
    }
    return Number.parseInt(raw, 10);
}
/**
 * ST_OnOff (ECMA-376-1 §22.9.2.7): true|1|on, false|0|off.
 *
 * @param {string} raw - The raw attribute.
 * @returns {boolean | undefined} The value, or undefined when absent or not a valid ST_OnOff.
 */
function parseOnOff(raw: string | undefined): boolean | undefined {
    if (raw === '1' || raw === 'true' || raw === 'on') {
        return true;
    }
    if (raw === '0' || raw === 'false' || raw === 'off') {
        return false;
    }
    return undefined;
}
/**
 * Attributes of `w:footnoteReference` / `w:endnoteReference` (CT_FtnEdnRef): `customMarkFollows`, `id`.
 *
 * @param {number} noteId - The note id.
 * @param {boolean} customMarkFollows - The custom mark flag, when present.
 * @returns {OpenXmlAttribute[]} The attributes.
 */
function referenceAttributes(noteId: number, customMarkFollows: boolean | undefined): OpenXmlAttribute[] {
    const attributes: OpenXmlAttribute[] = [];
    if (customMarkFollows !== undefined) {
        attributes.push(wmlAttr('customMarkFollows', customMarkFollows ? '1' : '0'));
    }
    attributes.push(wmlAttr('id', String(noteId)));
    return attributes;
}
function parseFtnEdnType(raw: string | undefined): FtnEdnType | undefined {
    if (raw === 'normal' ||
        raw === 'separator' ||
        raw === 'continuationSeparator' ||
        raw === 'continuationNotice') {
        return raw;
    }
    return undefined;
}
function isSpecialNoteEntry(noteId: number, noteType: FtnEdnType | undefined): boolean {
    return (noteId <= 0 ||
        noteType === 'separator' ||
        noteType === 'continuationSeparator' ||
        noteType === 'continuationNotice');
}
function rootLocalName(kind: NoteKind): 'footnotes' | 'endnotes' {
    return kind === 'footnote' ? 'footnotes' : 'endnotes';
}
function entryLocalName(kind: NoteKind): 'footnote' | 'endnote' {
    return kind === 'footnote' ? 'footnote' : 'endnote';
}
function contentTypeForKind(kind: NoteKind): string {
    return kind === 'footnote' ? FOOTNOTES_CONTENT_TYPE : ENDNOTES_CONTENT_TYPE;
}
function relationshipTypeForKind(kind: NoteKind): string {
    return kind === 'footnote' ? FOOTNOTES_RELATIONSHIP_TYPE : ENDNOTES_RELATIONSHIP_TYPE;
}
function relativeTarget(partNameValue: PartName): string {
    return partNameValue.slice('/word/'.length);
}
function kindForRelationshipType(type: string): NoteKind | undefined {
    if (FOOTNOTES_RELATIONSHIP_TYPES.indexOf(type) !== -1) {
        return 'footnote';
    }
    if (ENDNOTES_RELATIONSHIP_TYPES.indexOf(type) !== -1) {
        return 'endnote';
    }
    return undefined;
}
function referenceStyleOf(kind: NoteKind): string {
    return kind === 'footnote' ? FOOTNOTE_REFERENCE_STYLE : ENDNOTE_REFERENCE_STYLE;
}
function typeOfKind(kind: NoteKind): FootnoteType {
    return kind === 'footnote' ? FootnoteType.Footnote : FootnoteType.Endnote;
}
/**
 * Validates a public {@link FootnoteType} and maps it to the internal kind.
 *
 * @param {FootnoteType} type - The type.
 * @returns {NoteKind} The kind.
 * @throws RangeError when `type` is not a {@link FootnoteType} member.
 */
function kindOfType(type: FootnoteType): NoteKind {
    if (type === FootnoteType.Footnote) {
        return 'footnote';
    }
    if (type === FootnoteType.Endnote) {
        return 'endnote';
    }
    throw new RangeError('footnoteType must be FootnoteType.Footnote or FootnoteType.Endnote');
}
/**
 * @param {ParagraphItem} item - The item.
 * @returns {boolean} Whether the item is the auto-number marker run leaf (`w:footnoteRef` / `w:endnoteRef`).
 */
function isAutoMarkerItem(item: ParagraphItem): boolean {
    return item instanceof TextRange && (item.specialCharacter === SpecialCharacterType.FootnoteReference
        || item.specialCharacter === SpecialCharacterType.EndnoteReference);
}
/**
 * Parse context for note content before its Body exists. Paragraphs are re-attached to the Body when it is built.
 *
 * @param {WordDocument} document - The owning document, when known.
 * @returns {BodyBlockParseContext} The context.
 */
function parseContext(document: WordDocument | undefined): BodyBlockParseContext {
    return {
        assertAttachedParagraph(): void {
            return;
        },
        owningDocument(): WordDocument {
            if (document === undefined) {
                throw new DetachedObjectError('Note content is not in a WordDocument');
            }
            return document;
        }
    };
}
function bindDocumentToFeatureBlock(value: unknown, document: WordDocument): void {
    if (typeof value !== 'object' || value === null || !('bindDocument' in value)) {
        return;
    }
    const bindDocument: (doc: WordDocument) => void = (value as {
        bindDocument: (doc: WordDocument) => void;
    }).bindDocument;
    bindDocument.call(value, document);
}
function releaseFeatureBlockContent(value: unknown): void {
    if (typeof value !== 'object' || value === null || !('releaseContent' in value)) {
        return;
    }
    const releaseContent: () => void = (value as {
        releaseContent?: () => void;
    }).releaseContent;
    if (typeof releaseContent === 'function') {
        (releaseContent as (this: object) => void).call(value);
    }
}
function detachNoteBlocks(blocks: ReadonlyArray<BlockContent>): void {
    for (const block of blocks) {
        if (block.type === 'paragraph') {
            block.paragraph.detach();
        }
        else if (block.type === 'feature') {
            releaseFeatureBlockContent(block.value);
        }
    }
}
function superscriptRunProperties(kind: NoteKind): OpenXmlElement {
    return wmlElement('rPr', {
        children: [
            wmlElement('rStyle', { attributes: [wmlAttr('val', referenceStyleOf(kind))] }),
            wmlElement('vertAlign', { attributes: [wmlAttr('val', 'superscript')] })
        ]
    });
}
function textRun(text: string, preserve: boolean): OpenXmlElement {
    return wmlElement('r', {
        children: [wmlElement('t', {
            attributes: preserve ? [xmlSpacePreserve()] : [],
            children: [{ kind: 'text', value: text }]
        })]
    });
}
/**
 * Resolved marker of a note being created.
 *
 * @private
 */
interface ResolvedMark {
    readonly customMarker: string | undefined;
    readonly symbol: { readonly font: string; readonly char: string } | undefined;
}
/**
 * Validates marker options before any DOM change and resolves precedence
 * (symbol over custom text, DocIO `SymbolCode != 0`).
 *
 * @param {NoteMarkOptions} options - The options.
 * @returns {ResolvedMark} The resolved marker (both members undefined for an automatic marker).
 * @throws RangeError for an invalid combination.
 */
function resolveMark(options: NoteMarkOptions | undefined): ResolvedMark {
    if (options === undefined || options === null) {
        return { customMarker: undefined, symbol: undefined };
    }
    const code: string | undefined = options.symbolCode;
    const font: string | undefined = options.symbolFontName;
    const custom: string | undefined = options.customMarker;
    if (custom !== undefined && typeof custom !== 'string') {
        throw new RangeError('customMarker must be a string');
    }
    if (custom !== undefined && custom.length > MAX_CUSTOM_MARKER_LENGTH) {
        throw new RangeError('customMarker is limited to ' + String(MAX_CUSTOM_MARKER_LENGTH) + ' characters');
    }
    if (code !== undefined && code !== '') {
        const normalized: string = normalizeSymbolCode(code);
        if (typeof font !== 'string' || font.length === 0) {
            throw new RangeError('symbolFontName is required when symbolCode is supplied');
        }
        return { customMarker: undefined, symbol: { font, char: normalized } };
    }
    if (custom !== undefined && custom.length > 0) {
        return { customMarker: custom, symbol: undefined };
    }
    return { customMarker: undefined, symbol: undefined };
}
/**
 * Body blocks of a newly created note: marker run, then a run holding the separator space and the text
 * (DocIO `WFootnote.EnsureFtnMarker` / `AppendMarker` order).
 *
 * @param {NoteKind} kind - The note kind.
 * @param {string} text - The content text.
 * @param {ResolvedMark} mark - The marker.
 * @returns {BlockContent[]} The blocks.
 */
function blocksWithMarker(kind: NoteKind, text: string, mark: ResolvedMark): BlockContent[] {
    let markerLeaf: OpenXmlElement;
    if (mark.symbol !== undefined) {
        markerLeaf = wmlElement('sym', { attributes: [wmlAttr('font', mark.symbol.font), wmlAttr('char', mark.symbol.char)] });
    }
    else if (mark.customMarker !== undefined) {
        markerLeaf = wmlElement('t', { children: [{ kind: 'text', value: mark.customMarker }] });
    }
    else {
        markerLeaf = wmlElement(kind === 'footnote' ? 'footnoteRef' : 'endnoteRef');
    }
    return parseBodyBlocks([
        wmlElement('p', {
            children: [
                wmlElement('r', { children: [superscriptRunProperties(kind), markerLeaf] }),
                textRun(' ' + text, true)
            ]
        })
    ], parseContext(undefined));
}
function defaultSeparatorEntries(kind: NoteKind): NoteEntry[] {
    const childName: NoteKind = entryLocalName(kind);
    return [
        {
            noteId: -1,
            noteType: 'separator',
            body: undefined,
            baseline: undefined,
            sourceXml: wmlElement(childName, {
                attributes: [wmlAttr('type', 'separator'), wmlAttr('id', '-1')],
                children: [
                    wmlElement('p', {
                        children: [wmlElement('r', { children: [wmlElement('separator')] })]
                    })
                ]
            })
        },
        {
            noteId: 0,
            noteType: 'continuationSeparator',
            body: undefined,
            baseline: undefined,
            sourceXml: wmlElement(childName, {
                attributes: [wmlAttr('type', 'continuationSeparator'), wmlAttr('id', '0')],
                children: [
                    wmlElement('p', {
                        children: [wmlElement('r', { children: [wmlElement('continuationSeparator')] })]
                    })
                ]
            })
        }
    ];
}
/**
 * Footnote reference run leaf (`w:footnoteReference`).
 *
 * @private
 */
export class FootnoteReference implements FeatureRunLeaf {
    /**
     * Stable id linking this reference to its footnote body.
     *
     * @private
     * Id linking this reference to its footnote entry. */
    noteId: number;
    /**
     * @private
     * `w:customMarkFollows` (ST_OnOff) as read; `undefined` when the attribute is absent. */
    customMarkFollows: boolean | undefined;
    /**
     * @private
     * Document the reference was last seen in; lets a detached clone still resolve its {@link Footnote}. */
    documentHint: WordDocument | undefined;
    private noteValue: Footnote | undefined;
    /**
     * @param {number} noteId - The note id.
     * @param {boolean} customMarkFollows - The `w:customMarkFollows` value, when present.
     * @private
     */
    constructor(noteId: number, customMarkFollows?: boolean) {
        this.noteId = noteId;
        this.customMarkFollows = customMarkFollows;
    }
    /**
     * Remembers the document of the wrapper this reference is cloned from.
     *
     * @param {FeatureRunParagraphItem} source - The wrapper being cloned.
     * @returns {void} Nothing is returned.
     * @private
     */
    adoptContextFrom(source: FeatureRunParagraphItem): void {
        const document: WordDocument | undefined = documentOfWrapper(source);
        if (document !== undefined) {
            this.documentHint = document;
        }
    }
    /**
     * @private
     * Note kind. */
    get noteKind(): NoteKind {
        return 'footnote';
    }
    /**
     * @private
     * Whether the mark is generated automatically (`false` when `w:customMarkFollows` is on). */
    get isAutoNumbered(): boolean {
        return this.customMarkFollows !== true;
    }
    /**
     * Public paragraph item for the wrapper that stores this reference: its {@link Footnote}.
     *
     * @param {FeatureRunParagraphItem} wrapper - The storage wrapper in the paragraph.
     * @returns {ParagraphItem | undefined} The note.
     * @private
     */
    projectPublic(wrapper: FeatureRunParagraphItem): ParagraphItem | undefined {
        return projectReference(wrapper, this);
    }
    /**
     * The public {@link Footnote} of this reference: created once, so every read returns the same object.
     *
     * @private
     */
    get note(): Footnote {
        if (this.noteValue === undefined) {
            this.noteValue = new Footnote(this);
        }
        return this.noteValue;
    }
    /**
     * @returns {FootnoteReference} The copy.
     * @private
     */
    clone(): FootnoteReference {
        const copy: FootnoteReference = new FootnoteReference(this.noteId, this.customMarkFollows);
        copy.documentHint = this.documentHint;
        return copy;
    }
    /**
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        return wmlElement('footnoteReference', { attributes: referenceAttributes(this.noteId, this.customMarkFollows) });
    }
}
/**
 * Endnote reference run leaf (`w:endnoteReference`).
 *
 * @private
 */
export class EndnoteReference implements FeatureRunLeaf {
    /**
     * Stable id linking this reference to its endnote body.
     *
     * @private
     * Id linking this reference to its endnote entry. */
    noteId: number;
    /**
     * @private
     * `w:customMarkFollows` (ST_OnOff) as read; `undefined` when the attribute is absent. */
    customMarkFollows: boolean | undefined;
    /**
     * @private
     * Document the reference was last seen in; lets a detached clone still resolve its {@link Footnote}. */
    documentHint: WordDocument | undefined;
    private noteValue: Footnote | undefined;
    /**
     * @param {number} noteId - The note id.
     * @param {boolean} customMarkFollows - The `w:customMarkFollows` value, when present.
     * @private
     */
    constructor(noteId: number, customMarkFollows?: boolean) {
        this.noteId = noteId;
        this.customMarkFollows = customMarkFollows;
    }
    /**
     * Remembers the document of the wrapper this reference is cloned from.
     *
     * @param {FeatureRunParagraphItem} source - The wrapper being cloned.
     * @returns {void} Nothing is returned.
     * @private
     */
    adoptContextFrom(source: FeatureRunParagraphItem): void {
        const document: WordDocument | undefined = documentOfWrapper(source);
        if (document !== undefined) {
            this.documentHint = document;
        }
    }
    /**
     * @private
     * Note kind. */
    get noteKind(): NoteKind {
        return 'endnote';
    }
    /**
     * @private
     * Whether the mark is generated automatically (`false` when `w:customMarkFollows` is on). */
    get isAutoNumbered(): boolean {
        return this.customMarkFollows !== true;
    }
    /**
     * Public paragraph item for the wrapper that stores this reference: its {@link Footnote}.
     *
     * @param {FeatureRunParagraphItem} wrapper - The storage wrapper in the paragraph.
     * @returns {ParagraphItem | undefined} The note.
     * @private
     */
    projectPublic(wrapper: FeatureRunParagraphItem): ParagraphItem | undefined {
        return projectReference(wrapper, this);
    }
    /**
     * The public {@link Footnote} of this reference: created once, so every read returns the same object.
     *
     * @private
     */
    get note(): Footnote {
        if (this.noteValue === undefined) {
            this.noteValue = new Footnote(this);
        }
        return this.noteValue;
    }
    /**
     * @returns {EndnoteReference} The copy.
     * @private
     */
    clone(): EndnoteReference {
        const copy: EndnoteReference = new EndnoteReference(this.noteId, this.customMarkFollows);
        copy.documentHint = this.documentHint;
        return copy;
    }
    /**
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        return wmlElement('endnoteReference', { attributes: referenceAttributes(this.noteId, this.customMarkFollows) });
    }
}
type NoteReference = FootnoteReference | EndnoteReference;
function documentOfWrapper(wrapper: FeatureRunParagraphItem): WordDocument | undefined {
    const paragraph: Paragraph | undefined = wrapper.ownerParagraph;
    if (paragraph === undefined) {
        return undefined;
    }
    try {
        return paragraph.owningDocument();
    }
    catch (_e) {
        return undefined;
    }
}
function projectReference(wrapper: FeatureRunParagraphItem, reference: NoteReference): ParagraphItem | undefined {
    const note: Footnote = reference.note;
    note.bindWrapper(wrapper);
    return note;
}
function newReference(kind: NoteKind, noteId: number, customMarkFollows: boolean | undefined): NoteReference {
    return kind === 'footnote' ? new FootnoteReference(noteId, customMarkFollows) : new EndnoteReference(noteId, customMarkFollows);
}
/**
 * One entry of a notes part.
 *
 * `sourceXml` is the entry as loaded (or last written) and is written back verbatim while the entry's body
 * is untouched. `body` is built lazily the first time the entry is read through the DOM; `baseline` is its
 * serialization at that moment, so a later difference means the body was edited.
 *
 * @private
 */
interface NoteEntry {
    readonly noteId: number;
    readonly noteType: FtnEdnType | undefined;
    sourceXml: OpenXmlElement | undefined;
    body: Body | undefined;
    baseline: string | undefined;
}
/**
 * @private
 */
interface NotePartState {
    readonly partName: PartName;
    readonly relationshipId: RelationshipId;
    readonly relationshipType: string;
    readonly kind: NoteKind;
    readonly rootExtra: Pick<OpenXmlElement, 'attributes' | 'namespaceDeclarations'>;
    entries: NoteEntry[];
    dirty: boolean;
    pendingRelationship: OpcRelationship | undefined;
}
function bodyChildren(entry: NoteEntry): OpenXmlElement[] {
    return serializeBodyBlocks(entry.body.listBlocks());
}
/**
 * Serialization of an entry's modeled body, used to detect edits.
 *
 * @param {NoteEntry} entry - A modeled entry.
 * @returns {string} The signature.
 */
function entrySignature(entry: NoteEntry): string {
    const children: OpenXmlElement[] = bodyChildren(entry);
    return serializeXml(wmlElement('x', {
        namespaceDeclarations: closePartNamespaces([{ prefix: 'w', namespaceUri: WML }], children, []),
        children
    }));
}
function entryChanged(entry: NoteEntry): boolean {
    if (entry.body === undefined) {
        return false;
    }
    return entry.baseline === undefined || entrySignature(entry) !== entry.baseline;
}
function serializeNotePart(state: NotePartState): Uint8Array {
    const childName: NoteKind = entryLocalName(state.kind);
    const children: OpenXmlElement[] = [];
    const written: OpenXmlElement[] = [];
    for (const entry of state.entries) {
        let element: OpenXmlElement;
        if (entry.sourceXml !== undefined && !entryChanged(entry)) {
            element = entry.sourceXml;
        }
        else {
            let attributes: OpenXmlAttribute[];
            if (entry.sourceXml !== undefined) {
                // Keep every loaded attribute (unknown ones included) of an edited entry.
                attributes = entry.sourceXml.attributes.slice();
            }
            else {
                // DocIO (DocxFootEndnoteSerializer) writes w:type before w:id.
                attributes = [];
                if (entry.noteType !== undefined && entry.noteType !== 'normal') {
                    attributes.push(wmlAttr('type', entry.noteType));
                }
                attributes.push(wmlAttr('id', String(entry.noteId)));
            }
            element = wmlElement(childName, {
                attributes,
                namespaceDeclarations: entry.sourceXml === undefined ? undefined : entry.sourceXml.namespaceDeclarations,
                children: entry.body === undefined ? [] : bodyChildren(entry)
            });
        }
        children.push(element);
        written.push(element);
    }
    const root: OpenXmlElement = wmlElement(rootLocalName(state.kind), {
        attributes: state.rootExtra.attributes,
        namespaceDeclarations: closePartNamespaces(state.rootExtra.namespaceDeclarations.length > 0
            ? state.rootExtra.namespaceDeclarations
            : [{ prefix: 'w', namespaceUri: WML }], children, state.rootExtra.attributes),
        children
    });
    const bytes: Uint8Array = utf8.encode(serializeXml(root));
    // The part now holds exactly these elements: later saves compare against them.
    state.entries.forEach((entry: NoteEntry, index: number) => {
        // eslint-disable-next-line security/detect-object-injection -- index is bounds-checked by the surrounding loop
        entry.sourceXml = written[index];
        entry.baseline = entry.body === undefined ? undefined : entrySignature(entry);
    });
    return bytes;
}
function parseNotePart(part: PackagePart, relationship: OpcRelationship, kind: NoteKind): NotePartState | undefined {
    const root: OpenXmlElement = parseXml(utf8Decoder.decode(part.data));
    if (!isWml(root, rootLocalName(kind))) {
        return undefined;
    }
    const entries: NoteEntry[] = [];
    const childName: NoteKind = entryLocalName(kind);
    for (const child of elementChildren(root)) {
        if (!isWml(child, childName)) {
            continue;
        }
        const noteId: number = parseNoteId(wmlAttribute(child, 'id'));
        if (noteId === undefined) {
            continue;
        }
        const noteType: FtnEdnType = parseFtnEdnType(wmlAttribute(child, 'type'));
        entries.push({
            noteId,
            noteType: noteType != null ? noteType : 'normal',
            sourceXml: child,
            body: undefined,
            baseline: undefined
        });
    }
    return {
        partName: part.name,
        relationshipId: relationship.id,
        relationshipType: relationship.type,
        kind,
        rootExtra: {
            attributes: root.attributes,
            namespaceDeclarations: learnNamespaceDeclarations(root.namespaceDeclarations).length > 0
                ? root.namespaceDeclarations
                : [{ prefix: 'w', namespaceUri: WML }]
        },
        entries,
        dirty: false,
        pendingRelationship: undefined
    };
}
function allocatePartName(kind: NoteKind, used: ReadonlySet<string>): PartName {
    const base: string = kind === 'footnote' ? 'footnotes.xml' : 'endnotes.xml';
    const primary: PartName = partName(`/word/${base}`);
    if (!used.has(partNameKey(primary))) {
        return primary;
    }
    let index: number = 2;
    while (used.has(partNameKey(partName(`/word/${kind}${String(index)}.xml`)))) {
        index += 1;
    }
    return partName(`/word/${kind}${String(index)}.xml`);
}
function allocateNoteId(entries: ReadonlyArray<NoteEntry>): number {
    let max: number = 0;
    for (const entry of entries) {
        if (entry.noteId > max && !isSpecialNoteEntry(entry.noteId, entry.noteType)) {
            max = entry.noteId;
        }
    }
    return max + 1;
}
function pendingKey(kind: NoteKind, type: NoteSpecialType): string {
    return kind + ':' + type;
}
/**
 * Footnotes and endnotes parts linked from the Main WordDocument.
 *
 * @private
 */
export class NotesCatalog implements FeatureMultiPackagePart {
    private readonly parts: Map<NoteKind, NotePartState>;
    private boundDocument: WordDocument | undefined;
    private readonly pendingSpecials: Map<string, Body>;
    /**
     * @param {Map<NoteKind, NotePartState>} parts - The parts.
     * @private
     */
    constructor(parts: Map<NoteKind, NotePartState>) {
        this.parts = parts;
        this.boundDocument = undefined;
        this.pendingSpecials = new Map<string, Body>();
    }
    /**
     * Bind this catalog to a live WordDocument so note bodies can resolve their owner.
     *
     * @param {WordDocument} WordDocument - The word document.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindDocument(WordDocument: WordDocument): void {
        this.boundDocument = WordDocument;
    }
    private requireBoundDocument(): WordDocument {
        if (this.boundDocument === undefined) {
            throw new DocxError('content/unknown-note', 'Notes catalog is not bound to a WordDocument');
        }
        return this.boundDocument;
    }
    private requirePart(kind: NoteKind): NotePartState {
        const part: NotePartState = this.parts.get(kind);
        if (part === undefined) {
            throw new DocxError('content/unknown-note', 'Notes part is not loaded');
        }
        return part;
    }
    /**
     * Whether the part of `kind` exists.
     *
     * @param {NoteKind} kind - The kind.
     * @returns {boolean} The result.
     * @private
     */
    hasPart(kind: NoteKind): boolean {
        return this.parts.has(kind);
    }
    /**
     * Creates a body for edits made before the notes part exists: a pending special story with content
     * is turned into a real entry (and the part is created) when the document is saved.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    private materializePendingSpecials(): void {
        if (this.pendingSpecials.size === 0 || this.boundDocument === undefined) {
            return;
        }
        for (const key of Array.from(this.pendingSpecials.keys())) {
            const body: Body = this.pendingSpecials.get(key);
            if (body.rawBlocks().length === 0) {
                continue;
            }
            const kind: NoteKind = key.slice(0, key.indexOf(':')) as NoteKind;
            const type: NoteSpecialType = key.slice(key.indexOf(':') + 1) as NoteSpecialType;
            this.ensurePart(kind, usedRelationshipIds(this.boundDocument), usedPartNameKeys(this.boundDocument));
            const entry: NoteEntry = this.specialEntry(kind, type);
            if (entry === undefined) {
                this.adoptSpecial(kind, type, body);
            }
            else if (entry.body !== body) {
                entry.body = body;
                entry.baseline = undefined;
            }
            this.pendingSpecials.delete(key);
            this.requirePart(kind).dirty = true;
        }
    }
    private adoptSpecial(kind: NoteKind, type: NoteSpecialType, body: Body): NoteEntry {
        const part: NotePartState = this.requirePart(kind);
        const reserved: Record<string, number> = { separator: -1, continuationSeparator: 0, continuationNotice: 1 };
        // eslint-disable-next-line security/detect-object-injection -- key is a closed NoteSpecialType union member, not user input
        let noteId: number = reserved[type];
        while (part.entries.some((candidate: NoteEntry) => candidate.noteId === noteId)) {
            noteId = allocateNoteId(part.entries);
        }
        const entry: NoteEntry = { noteId, noteType: type, sourceXml: undefined, body, baseline: undefined };
        part.entries = [...part.entries, entry];
        part.dirty = true;
        return entry;
    }
    /**
     * Registers the separator entries that exist in the notes parts under `w:settings/w:footnotePr` and
     * `w:settings/w:endnotePr` (`w:footnote` / `w:endnote` with the reserved ids), so that Word shows custom
     * separator content. The two kinds are handled independently; a kind without a notes part is left alone.
     *
     * @param {SettingsPart} settings - The settings part of the document.
     * @returns {void} Nothing is returned.
     * @private
     */
    syncSeparatorReferences(settings: SettingsPart): void {
        this.materializePendingSpecials();
        const kinds: NoteKind[] = ['footnote', 'endnote'];
        for (const kind of kinds) {
            const part: NotePartState = this.parts.get(kind);
            if (part === undefined) {
                continue;
            }
            const props: FootnoteProperties | EndnoteProperties | undefined =
                kind === 'footnote' ? settings.footnoteProperties : settings.endnoteProperties;
            const current: number[] = props === undefined ? [] : props.separatorReferenceIds();
            const wanted: number[] = [];
            const separatorTypes: FtnEdnType[] = ['separator', 'continuationSeparator'];
            for (const type of separatorTypes) {
                const entry: NoteEntry = part.entries.find((candidate: NoteEntry) => candidate.noteType === type);
                if (entry !== undefined && wanted.indexOf(entry.noteId) < 0) {
                    wanted.push(entry.noteId);
                }
            }
            for (const id of current) {
                const entry: NoteEntry = part.entries.find((candidate: NoteEntry) => candidate.noteId === id);
                if (entry !== undefined && isSpecialNoteEntry(entry.noteId, entry.noteType) && wanted.indexOf(id) < 0) {
                    wanted.push(id);
                }
            }
            if (props === undefined && wanted.length === 0) {
                continue;
            }
            const target: FootnoteProperties | EndnoteProperties =
                props !== undefined ? props : (kind === 'footnote' ? settings.ensureFootnoteProperties() : settings.ensureEndnoteProperties());
            target.setSeparatorReferences(wanted);
        }
    }
    /**
     * @returns {ReadonlyArray<string>} The relationship ids reserved by not yet saved note parts.
     * @private
     */
    pendingRelationshipIds(): ReadonlyArray<string> {
        const ids: string[] = [];
        for (const part of this.parts.values()) {
            if (part.pendingRelationship !== undefined) {
                ids.push(part.pendingRelationship.id);
            }
        }
        return ids;
    }
    /**
     * @returns {boolean} The result.
     * @private
     */
    isDirty(): boolean {
        this.materializePendingSpecials();
        for (const part of this.parts.values()) {
            if (part.dirty || part.pendingRelationship !== undefined) {
                return true;
            }
            if (part.entries.some(entryChanged)) {
                return true;
            }
        }
        return false;
    }
    /**
     * @param {OpcPackage} pkg - The pkg.
     * @param {PartName} mainPartName - The main part name.
     * @returns {OpcPackage} The result.
     * @private
     */
    applyToPackage(pkg: OpcPackage, mainPartName: PartName): OpcPackage {
        this.materializePendingSpecials();
        let next: OpcPackage = pkg;
        for (const part of this.parts.values()) {
            if (!part.dirty && part.pendingRelationship === undefined && !part.entries.some(entryChanged)) {
                continue;
            }
            const data: Uint8Array = serializeNotePart(part);
            const rel: OpcRelationship =
                part.pendingRelationship != null
                    ? part.pendingRelationship
                    : relationshipsForPart(next, mainPartName).items.find((item: OpcRelationship) => item.id === part.relationshipId);
            next = replaceOrAddPackagePart(next, mainPartName, part.partName, contentTypeForKind(part.kind), data, rel);
            part.dirty = false;
            part.pendingRelationship = undefined;
        }
        return next;
    }
    /**
     * @param {NoteKind} kind - The kind.
     * @param {ReadonlySet<string>} usedRelIds - The used rel ids.
     * @param {ReadonlySet<string>} usedPartNames - The used part names.
     * @returns {NotePartState} The result.
     * @private
     */
    ensurePart(kind: NoteKind, usedRelIds: ReadonlySet<string>, usedPartNames: ReadonlySet<string>): NotePartState {
        const existing: NotePartState = this.parts.get(kind);
        if (existing !== undefined) {
            return existing;
        }
        const partNameValue: PartName = allocatePartName(kind, usedPartNames);
        let relId: RelationshipId = allocateRelationshipId(usedRelIds);
        while ([...this.parts.values()].some((part: NotePartState) => part.relationshipId === relId)) {
            relId = allocateRelationshipId(new Set([...usedRelIds, relId]));
        }
        const created: NotePartState = {
            partName: partNameValue,
            relationshipId: relId,
            relationshipType: relationshipTypeForKind(kind),
            kind,
            rootExtra: {
                attributes: [],
                namespaceDeclarations: [{ prefix: 'w', namespaceUri: WML }]
            },
            entries: defaultSeparatorEntries(kind),
            dirty: true,
            pendingRelationship: {
                id: relId,
                type: relationshipTypeForKind(kind),
                target: relativeTarget(partNameValue),
                extraAttributes: [],
                children: []
            }
        };
        this.parts.set(kind, created);
        this.adoptPendingSpecials(kind, created);
        return created;
    }
    /**
     * A special Body handed out before the part existed keeps its identity: it becomes the body of the
     * new default entry (filled with the default content when the caller has not added any).
     *
     * @param {NoteKind} kind - The kind.
     * @param {NotePartState} part - The new part.
     * @returns {void} Nothing is returned.
     */
    private adoptPendingSpecials(kind: NoteKind, part: NotePartState): void {
        for (const entry of part.entries) {
            if (entry.noteType !== 'separator' && entry.noteType !== 'continuationSeparator') {
                continue;
            }
            const key: string = pendingKey(kind, entry.noteType);
            const pending: Body = this.pendingSpecials.get(key);
            if (pending === undefined) {
                continue;
            }
            if (pending.rawBlocks().length === 0) {
                pending.replaceItems(parseBodyBlocks(entry.sourceXml.children, parseContext(this.boundDocument)));
                this.bindFeatureBlocks(pending);
                entry.body = pending;
                entry.baseline = entrySignature(entry);
            }
            else {
                entry.body = pending;
                entry.baseline = undefined;
            }
            this.pendingSpecials.delete(key);
        }
    }
    private bindFeatureBlocks(body: Body): void {
        const document: WordDocument = this.requireBoundDocument();
        for (const block of body.rawBlocks()) {
            if (block.type === 'feature') {
                bindDocumentToFeatureBlock(block.value, document);
            }
        }
    }
    /**
     * Allocates a normal entry whose body is the new note body (marker, separator space, text).
     *
     * @param {NoteKind} kind - The kind.
     * @param {string} text - The text.
     * @param {ResolvedMark} mark - The resolved marker.
     * @returns {number} The note id.
     * @private
     */
    addNormalEntry(kind: NoteKind, text: string, mark: ResolvedMark): number {
        const part: NotePartState = this.requirePart(kind);
        const noteId: number = allocateNoteId(part.entries);
        const body: Body = new Body(this.requireBoundDocument(), blocksWithMarker(kind, text, mark));
        const entry: NoteEntry = { noteId, noteType: 'normal', sourceXml: undefined, body, baseline: undefined };
        part.entries = [...part.entries, entry];
        part.dirty = true;
        return noteId;
    }
    /**
     * Adds a normal entry holding an already built body (cross-document copy).
     * Prefer {@link NotesCatalog.itemsForNote}.
     *
     * @param {NoteKind} kind - The kind.
     * @param {BlockContent[]} blocks - The blocks, already cloned.
     * @returns {number} The note id.
     * @private
     */
    addClonedEntry(kind: NoteKind, blocks: ReadonlyArray<BlockContent>): number {
        const part: NotePartState = this.requirePart(kind);
        const noteId: number = allocateNoteId(part.entries);
        const body: Body = new Body(this.requireBoundDocument(), blocks);
        this.bindFeatureBlocks(body);
        part.entries = [...part.entries, { noteId, noteType: 'normal', sourceXml: undefined, body, baseline: undefined }];
        part.dirty = true;
        return noteId;
    }
    /**
     * Any entry (normal or special) by id.
     * Prefer {@link NotesCatalog.itemsForNote} for mixed body content.
     *
     * @param {NoteKind} kind - The kind.
     * @param {number} noteId - The note id.
     * @returns {NoteEntry | undefined} The result.
     * @private
     */
    entryById(kind: NoteKind, noteId: number): NoteEntry | undefined {
        const part: NotePartState = this.parts.get(kind);
        return part === undefined ? undefined : part.entries.find((candidate: NoteEntry) => candidate.noteId === noteId);
    }
    /**
     * The typed special entry (`separator`, `continuationSeparator`, `continuationNotice`), if the part has one.
     *
     * @param {NoteKind} kind - The kind.
     * @param {FtnEdnType} type - The special type.
     * @returns {NoteEntry | undefined} The result.
     * @private
     */
    specialEntry(kind: NoteKind, type: FtnEdnType): NoteEntry | undefined {
        const part: NotePartState = this.parts.get(kind);
        return part === undefined ? undefined : part.entries.find((candidate: NoteEntry) => candidate.noteType === type);
    }
    /**
     * Normal (non special) entry by id.
     *
     * @param {NoteKind} kind - The kind.
     * @param {number} noteId - The note id.
     * @returns {NoteEntry | undefined} The result.
     * @private
     */
    normalEntry(kind: NoteKind, noteId: number): NoteEntry | undefined {
        const entry: NoteEntry = this.entryById(kind, noteId);
        if (entry === undefined || isSpecialNoteEntry(entry.noteId, entry.noteType)) {
            return undefined;
        }
        return entry;
    }
    /**
     * The Body of an entry. Built on first use from the loaded XML; the XML stays the source of truth until the
     * body is edited.
     *
     * @param {NoteEntry} entry - The entry.
     * @returns {Body} The body.
     */
    private ensureBody(entry: NoteEntry): Body {
        if (entry.body === undefined) {
            const document: WordDocument = this.requireBoundDocument();
            const blocks: BlockContent[] = entry.sourceXml === undefined
                ? []
                : parseBodyBlocks(entry.sourceXml.children, parseContext(document));
            const body: Body = new Body(document, blocks);
            entry.body = body;
            this.bindFeatureBlocks(body);
            entry.baseline = entrySignature(entry);
        }
        return entry.body;
    }
    /**
     * Part that stores the given note body (a body returned by {@link NotesCatalog.bodyForNote} or
     * {@link NotesCatalog.specialBody}).
     *
     * @param {Body} body - The note body.
     * @returns {PartName | undefined} The part name, or `undefined` when the body belongs to no loaded note.
     * @private
     */
    partNameForBody(body: Body): PartName | undefined {
        for (const part of this.parts.values()) {
            if (part.entries.some((entry: NoteEntry): boolean => entry.body === body)) {
                return part.partName;
            }
        }
        return undefined;
    }
    /**
     * Body of a normal note.
     *
     * @param {NoteKind} kind - The kind.
     * @param {number} noteId - The note id.
     * @returns {Body} The body.
     * @throws DocxError when the note does not exist.
     * @private
     */
    bodyForNote(kind: NoteKind, noteId: number): Body {
        const entry: NoteEntry = this.normalEntry(kind, noteId);
        if (entry === undefined) {
            throw new DocxError('content/unknown-note', 'Note id ' + String(noteId) + ' is not in this WordDocument');
        }
        return this.ensureBody(entry);
    }
    /**
     * Body of a special story. Absent stories answer a stable empty Body; the notes part and entry are created
     * only if that Body is given content before the document is saved.
     *
     * @param {NoteKind} kind - The kind.
     * @param {NoteSpecialType} type - The special type.
     * @returns {Body} The body.
     * @private
     */
    specialBody(kind: NoteKind, type: NoteSpecialType): Body {
        const key: string = pendingKey(kind, type);
        const pending: Body = this.pendingSpecials.get(key);
        if (pending !== undefined) {
            return pending;
        }
        const entry: NoteEntry = this.specialEntry(kind, type);
        if (entry !== undefined) {
            return this.ensureBody(entry);
        }
        const created: Body = new Body(this.requireBoundDocument(), []);
        this.pendingSpecials.set(key, created);
        return created;
    }
    /**
     * Removes a normal entry and detaches its body.
     *
     * @param {NoteKind} kind - The kind.
     * @param {number} noteId - The note id.
     * @returns {void} Nothing is returned.
     * @private
     */
    removeNormalEntry(kind: NoteKind, noteId: number): void {
        const part: NotePartState = this.requirePart(kind);
        const target: NoteEntry = this.normalEntry(kind, noteId);
        if (target === undefined) {
            throw new DocxError('content/unknown-note', `Note id ${String(noteId)} is not in this WordDocument`);
        }
        part.entries = part.entries.filter((entry: NoteEntry) => entry !== target);
        part.dirty = true;
        if (target.body !== undefined) {
            const blocks: BlockContent[] = target.body.rawBlocks().slice();
            detachNoteBlocks(blocks);
            target.body.replaceRawBlocks([]);
            target.body.setOwningDocument(undefined);
        }
    }
    /**
     * Ids of the normal entries, in part order.
     *
     * @param {NoteKind} kind - The kind.
     * @returns {number[]} The ids.
     * @private
     */
    normalIds(kind: NoteKind): number[] {
        const part: NotePartState = this.parts.get(kind);
        if (part === undefined) {
            return [];
        }
        return part.entries
            .filter((entry: NoteEntry) => !isSpecialNoteEntry(entry.noteId, entry.noteType))
            .map((entry: NoteEntry) => entry.noteId);
    }
}
function loadCatalog(pkg: OpcPackage, mainPartName: PartName): NotesCatalog {
    const parts: Map<NoteKind, NotePartState> = new Map<NoteKind, NotePartState>();
    for (const rel of relationshipsForPart(pkg, mainPartName).items) {
        const kind: NoteKind = kindForRelationshipType(rel.type);
        if (kind === undefined) {
            continue;
        }
        const target: PartName = resolveInternalTarget(rel.target, mainPartName);
        const part: PackagePart = partByName(pkg, target);
        if (part === undefined) {
            continue;
        }
        const parsed: NotePartState = parseNotePart(part, rel, kind);
        if (parsed !== undefined) {
            parts.set(kind, parsed);
        }
    }
    return new NotesCatalog(parts);
}
function usedRelationshipIds(WordDocument: WordDocument): Set<string> {
    return usedMainDocumentRelationshipIds(WordDocument);
}
function usedPartNameKeys(WordDocument: WordDocument): Set<string> {
    const used: Set<string> = new Set<string>();
    for (const part of WordDocument.opcPackage().parts) {
        used.add(partNameKey(part.name));
    }
    return used;
}
let registered: boolean = false;
/**
 * Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetNotesFeatureForTests(): void {
    registered = false;
}
/**
 * Register note reference and notes-part handlers. Idempotent.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerNotesFeature(): void {
    if (registered) {
        return;
    }
    registered = true;
    registerFeature({ id: NOTES });
    registerFeatureMultiPartHandler({
        featureId: NOTES,
        relationshipTypes: ALL_RELATIONSHIP_TYPES,
        loadParts(pkg: OpcPackage, ctx: FeatureMultiPartLoadContext): NotesCatalog {
            return loadCatalog(pkg, ctx.mainPartName);
        }
    });
    registerFeatureMaterializeHandler({
        featureId: NOTES,
        materialize(document: WordDocument): void {
            const part: unknown = document.featurePart(NOTES);
            if (part instanceof NotesCatalog && isFeatureRegistered(featureId('settings'))) {
                part.syncSeparatorReferences(settingsFor(document));
            }
        }
    });
    registerParagraphElementClassifier((item: ParagraphItem): ParagraphElementType | undefined => (item instanceof Footnote ? 'note' : undefined));
    registerFeatureRunLeafHandler({
        featureId: NOTES,
        wmlLocalName: 'footnoteReference',
        tryParse(element: OpenXmlElement): FootnoteReference | undefined {
            if (!isWml(element, 'footnoteReference')) {
                return undefined;
            }
            const noteId: number = parseNoteId(wmlAttribute(element, 'id'));
            if (noteId === undefined) {
                return undefined;
            }
            return new FootnoteReference(noteId, parseOnOff(wmlAttribute(element, 'customMarkFollows')));
        }
    });
    registerFeatureRunLeafHandler({
        featureId: NOTES,
        wmlLocalName: 'endnoteReference',
        tryParse(element: OpenXmlElement): EndnoteReference | undefined {
            if (!isWml(element, 'endnoteReference')) {
                return undefined;
            }
            const noteId: number = parseNoteId(wmlAttribute(element, 'id'));
            if (noteId === undefined) {
                return undefined;
            }
            return new EndnoteReference(noteId, parseOnOff(wmlAttribute(element, 'customMarkFollows')));
        }
    });
}
/**
 * Notes catalog for a WordDocument.
 *
 * On a loaded package this is the catalog built from footnotes/endnotes parts.
 * On a newly authored WordDocument there may be no notes parts yet, so this function
 * attaches an empty catalog on first use when the feature is registered. An empty catalog
 * writes nothing.
 *
 * @param {WordDocument} WordDocument - The word document.
 * @returns {NotesCatalog} The result.
 * @throws DocxError `feature/not-registered` when the module was not registered.
 *
 * @private
 */
export function notesFor(WordDocument: WordDocument): NotesCatalog {
    const part: FeaturePartState = WordDocument.featurePart(NOTES);
    if (part instanceof NotesCatalog) {
        part.bindDocument(WordDocument);
        return part;
    }
    if (part !== undefined) {
        throw new DocxError('feature/not-registered', 'Notes feature state was replaced with an unexpected part type');
    }
    if (!isFeatureRegistered(NOTES)) {
        throw new DocxError('feature/not-registered', 'Notes feature is not registered; call registerNotesFeature() before use');
    }
    const created: NotesCatalog = new NotesCatalog(new Map());
    created.bindDocument(WordDocument);
    WordDocument.setFeaturePart(NOTES, created);
    return created;
}
function isReferenceItem(item: ParagraphItem): item is FeatureRunParagraphItem & { value: NoteReference } {
    return item instanceof FeatureRunParagraphItem && item.featureId === NOTES &&
        (item.value instanceof FootnoteReference || item.value instanceof EndnoteReference);
}
/**
 * Where a note's reference lives in the main story.
 *
 * @private
 */
interface ReferenceLocation {
    readonly paragraph: Paragraph;
    readonly item: FeatureRunParagraphItem;
    readonly reference: NoteReference;
}
function referenceMarkItems(paragraph: Paragraph, referenceItem: FeatureRunParagraphItem): ParagraphItem[] {
    const all: ParagraphItem[] = paragraph.items.snapshot();
    const at: number = all.indexOf(referenceItem);
    if (at < 0) {
        throw new DocxError('content/unknown-note', 'Note reference is not in this paragraph');
    }
    const group: WireRunGroup = referenceItem.wireGroup;
    const marks: ParagraphItem[] = [];
    for (let i: number = at + 1; i < all.length; i += 1) {
        // eslint-disable-next-line security/detect-object-injection -- index is bounds-checked by the surrounding loop
        const next: ParagraphItem = all[i];
        const member: { wireGroup: WireRunGroup } = next as unknown as { wireGroup: WireRunGroup };
        if (!(next instanceof TextRange || next instanceof SymbolParagraphItem) || member.wireGroup !== group) {
            break;
        }
        marks.push(next);
    }
    return marks;
}
/**
 * Custom text mark that follows a reference in its run (DocIO `GetCustomMarkerValue`): at most ten characters,
 * cut at the first space.
 *
 * @param {ParagraphItem[]} marks - The mark items.
 * @returns {string} The marker, empty when there is none.
 */
function customTextOf(marks: ReadonlyArray<ParagraphItem>): string {
    let text: string = '';
    for (const item of marks) {
        if (item instanceof TextRange) {
            text += item.text;
        }
    }
    if (text.length >= MAX_CUSTOM_MARKER_LENGTH) {
        const space: number = text.indexOf(' ');
        if (space >= 0) {
            return text.slice(0, Math.min(space, MAX_CUSTOM_MARKER_LENGTH));
        }
        return text.slice(0, MAX_CUSTOM_MARKER_LENGTH);
    }
    return text;
}
function symbolOf(marks: ReadonlyArray<ParagraphItem>): { readonly font: string; readonly char: string } | undefined {
    for (const item of marks) {
        if (item instanceof SymbolParagraphItem) {
            return { font: item.font, char: item.char };
        }
    }
    return undefined;
}
/** Interned notes per document, keyed by `kind:noteId`. */
const noteViews: WeakMap<WordDocument, Map<string, Footnote>> = new WeakMap<WordDocument, Map<string, Footnote>>();
/**
 * Marker of a note, resolved from the live DOM.
 *
 * @private
 */
type MarkerMode = { readonly mode: 'auto' } | { readonly mode: 'text'; readonly text: string } | { readonly mode: 'symbol'; readonly font: string; readonly char: string };
function copyFormatInto(snapshot: CharacterFormatSnapshot, group: WireRunGroup): void {
    // Shading and fonts records are edited in place by the setters, so each location gets its own copy.
    const holder: CharacterFormat = new CharacterFormat(undefined);
    holder.hydrate(snapshot);
    group.characterFormat.hydrate(holder.clone().snapshot());
}
/**
 * A footnote or an endnote. One class represents both kinds; {@link Footnote.footnoteType} says which.
 *
 * - {@link FootnoteType.Footnote}: `w:footnoteReference` in the main story, `w:footnote` in footnotes.xml.
 * - {@link FootnoteType.Endnote}: `w:endnoteReference` in the main story, `w:endnote` in endnotes.xml.
 *
 * Each reference is one concrete item of `paragraph.items`; footnote 1 and endnote 1 are different objects, and
 * every API that returns a note returns the object of its first reference. The content of the note is the
 * {@link Body} returned by {@link Footnote.body}, the same DOM as a section body.
 *
 * Create notes with {@link Paragraph.appendFootnote}. The type of a note is fixed at creation.
 *
 * @public
 */
export class Footnote extends ParagraphItem implements CharacterFormatHost {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.Footnote;
    }
    /**
     * Gets the entity type of the item. Always {@link EntityType.Footnote}; endnotes use the same value and are told
     * apart by {@link Footnote.footnoteType}.
     *
     * @public
     */
    readonly type: EntityType.Footnote = EntityType.Footnote;
    private readonly leaf: NoteReference;
    private wrapper: FeatureRunParagraphItem | undefined;
    private removed: boolean = false;
    private markerFormat: CharacterFormat | undefined;
    private syncingFormat: boolean = false;
    private customPreference: string | undefined;
    private pendingSymbolCode: string | undefined;
    private pendingSymbolFont: string | undefined;
    private located: ReferenceLocation | undefined;
    /**
     * @param {NoteReference} leaf - The reference this note is the public item of.
     * @param {WordDocument} document - The owning document, when known before the note is placed.
     * @private
     */
    constructor(leaf: NoteReference, document?: WordDocument) {
        super();
        this.leaf = leaf;
        if (document !== undefined) {
            leaf.documentHint = document;
        }
    }
    private get kind(): NoteKind {
        return this.leaf.noteKind;
    }
    private get id(): number {
        return this.leaf.noteId;
    }
    private get document(): WordDocument {
        const fromWrapper: WordDocument | undefined = this.wrapper === undefined ? undefined : documentOfWrapper(this.wrapper);
        if (fromWrapper !== undefined) {
            this.leaf.documentHint = fromWrapper;
            return fromWrapper;
        }
        if (this.leaf.documentHint !== undefined) {
            return this.leaf.documentHint;
        }
        throw new DetachedObjectError('This note is not in a document');
    }
    /**
     * @param {FeatureRunParagraphItem} wrapper - The storage item that holds this note's reference.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindWrapper(wrapper: FeatureRunParagraphItem): void {
        this.wrapper = wrapper;
    }
    /**
     * Paragraph that holds the first reference of this note, or `undefined` for an unreferenced note.
     *
     * @public
     */
    get ownerParagraph(): Paragraph | undefined {
        if (this.wrapper !== undefined && this.wrapper.ownerParagraph !== undefined) {
            return this.wrapper.ownerParagraph;
        }
        const where: ReferenceLocation = this.removed ? undefined : this.locate();
        return where === undefined ? undefined : where.paragraph;
    }
    /**
     * Owner of the first reference of this note, or `undefined` for an unreferenced note.
     *
     * @public
     */
    get owner(): ParagraphItemOwner | undefined {
        return this.ownerParagraph;
    }
    /**
     * Creates a copy of this note: a new note entry of the same type with a copy of the body. The copy is not
     * referenced from the main story until it is added to a paragraph with `paragraph.items.add(copy)`.
     *
     * @returns {Footnote} The new note.
     * @throws DetachedObjectError after the note has been removed.
     * @public
     */
    clone(): Footnote {
        this.assertLive();
        const catalog: NotesCatalog = notesFor(this.document);
        const copy: Body = this.body.clone();
        const newId: number = catalog.addClonedEntry(this.kind, copy.rawBlocks().slice());
        const result: Footnote = newReference(this.kind, newId, undefined).note;
        result.leaf.documentHint = this.document;
        if (!this.isAutoNumbered) {
            result.isAutoNumbered = true;
        }
        return result;
    }
    /**
     * Applies the reference run style to the wrapper that stores this note inside a paragraph.
     *
     * @param {FeatureRunParagraphItem} wrapper - The storage wrapper.
     * @returns {void} Nothing is returned.
     * @private
     */
    configureWrapper(wrapper: FeatureRunParagraphItem): void {
        wrapper.wireGroup.characterFormat.characterStyle = referenceStyleOf(this.kind);
        wrapper.wireGroup.characterFormat.subSuperScript = SubSuperScript.SuperScript;
    }
    /**
     * Creates the reference leaf that stores this note inside a paragraph; used when the note is added to
     * `paragraph.items`.
     *
     * @returns {FeatureRunLeaf} This note's reference, or a copy of it when the note is already in a paragraph.
     * @private
     */
    referenceLeaf(): FeatureRunLeaf {
        this.assertLive();
        const placed: boolean = this.wrapper !== undefined && this.wrapper.owner !== undefined;
        return placed ? this.leaf.clone() : this.leaf;
    }
    /**
     * Id of the note entry in its notes part (`w:id`). Footnote ids and endnote ids are independent.
     *
     * @public
     */
    get noteId(): number {
        return this.id;
    }
    /**
     * Whether this object is a footnote or an endnote. Read-only; fixed when the note is created.
     *
     * @public
     */
    get footnoteType(): FootnoteType {
        return typeOfKind(this.kind);
    }
    /**
     * Content of the note: the note body of footnotes.xml or endnotes.xml for {@link Footnote.footnoteType}.
     *
     * The same {@link Body} instance is returned on every access. Reading it does not modify the notes part;
     * the part is rewritten only when the body is edited.
     *
     * @throws DetachedObjectError after the note has been removed.
     * @public
     */
    get body(): Body {
        this.assertLive();
        return notesFor(this.document).bodyForNote(this.kind, this.id);
    }
    /**
     * Whether the marker is generated automatically (DocIO `IsAutoNumbered`).
     *
     * - `true`: `w:footnoteRef` / `w:endnoteRef` in the body and no `w:customMarkFollows` on the reference.
     * - `false`: a custom text or symbol marker.
     *
     * Setting `true` removes a custom text or symbol marker from the reference and the body. Setting `false`
     * requires an assigned {@link Footnote.customMarker} or a {@link Footnote.symbolCode} with
     * {@link Footnote.symbolFontName}.
     *
     * @throws RangeError when switching to `false` without a marker to use.
     * @throws DetachedObjectError after the note has been removed.
     * @public
     */
    get isAutoNumbered(): boolean {
        this.assertLive();
        const where: ReferenceLocation = this.locate();
        if (where !== undefined) {
            return where.reference.isAutoNumbered;
        }
        return this.bodyHasAutoMarker();
    }
    set isAutoNumbered(value: boolean) {
        this.assertLive();
        if (typeof value !== 'boolean') {
            throw new RangeError('isAutoNumbered must be a boolean');
        }
        if (value) {
            this.customPreference = undefined;
            this.pendingSymbolCode = undefined;
            this.pendingSymbolFont = undefined;
            this.applyMarker({ mode: 'auto' });
            return;
        }
        this.applyMarker(this.manualMode());
    }
    /**
     * Custom text marker (DocIO `CustomMarker`), at most ten characters. Empty for an automatic marker.
     *
     * Setting a non-empty value switches to a custom text marker and makes any symbol marker inactive; the
     * reference and the body marker change together. Clearing it restores automatic numbering unless a symbol
     * marker is active.
     *
     * @throws RangeError when the value is not a string or is longer than ten characters.
     * @throws DetachedObjectError after the note has been removed.
     * @public
     */
    get customMarker(): string {
        this.assertLive();
        const current: MarkerMode = this.currentMode();
        if (current.mode === 'text') {
            return current.text;
        }
        return this.customPreference === undefined ? '' : this.customPreference;
    }
    set customMarker(value: string) {
        this.assertLive();
        if (typeof value !== 'string') {
            throw new RangeError('customMarker must be a string');
        }
        if (value.length > MAX_CUSTOM_MARKER_LENGTH) {
            throw new RangeError('customMarker is limited to ' + String(MAX_CUSTOM_MARKER_LENGTH) + ' characters');
        }
        this.customPreference = value.length === 0 ? undefined : value;
        if (value.length > 0) {
            this.pendingSymbolCode = undefined;
            this.pendingSymbolFont = undefined;
            this.applyMarker({ mode: 'text', text: value });
            return;
        }
        if (this.currentMode().mode !== 'symbol') {
            this.applyMarker({ mode: 'auto' });
        }
    }
    /**
     * Symbol character code of a symbol marker (`w:sym/@w:char`), uppercase hexadecimal text such as `F021`.
     * Empty when no symbol marker is active.
     *
     * Setting a code together with {@link Footnote.symbolFontName} switches to a symbol marker, which takes
     * precedence over a custom text marker. Clearing it restores an assigned {@link Footnote.customMarker},
     * otherwise automatic numbering. A code is never written without a font. A loaded code is returned as read.
     *
     * @throws RangeError when the code is not one to four hexadecimal digits.
     * @throws DetachedObjectError after the note has been removed.
     * @public
     */
    get symbolCode(): string {
        this.assertLive();
        const current: MarkerMode = this.currentMode();
        if (current.mode === 'symbol') {
            return current.char;
        }
        return this.pendingSymbolCode === undefined ? '' : this.pendingSymbolCode;
    }
    set symbolCode(value: string) {
        this.assertLive();
        if (typeof value !== 'string') {
            throw new RangeError('symbolCode must be a string');
        }
        if (value.length === 0) {
            this.pendingSymbolCode = undefined;
            this.leaveSymbol();
            return;
        }
        this.pendingSymbolCode = normalizeSymbolCode(value);
        this.activateSymbolIfComplete();
    }
    /**
     * Symbol font of a symbol marker (`w:sym/@w:font`). Empty when no symbol marker is active.
     *
     * @throws RangeError when the value is not a string.
     * @throws DetachedObjectError after the note has been removed.
     * @public
     */
    get symbolFontName(): string {
        this.assertLive();
        const current: MarkerMode = this.currentMode();
        if (current.mode === 'symbol') {
            return current.font;
        }
        return this.pendingSymbolFont === undefined ? '' : this.pendingSymbolFont;
    }
    set symbolFontName(value: string) {
        this.assertLive();
        if (typeof value !== 'string') {
            throw new RangeError('symbolFontName must be a string');
        }
        this.pendingSymbolFont = value.length === 0 ? undefined : value;
        if (value.length === 0) {
            this.leaveSymbol();
            return;
        }
        this.activateSymbolIfComplete();
    }
    /**
     * Formatting of the marker. Changes are applied to the marker run of the reference and to the marker run
     * at the start of the note body. New notes use the built-in `FootnoteReference` / `EndnoteReference`
     * character style with superscript.
     *
     * @throws DetachedObjectError after the note has been removed.
     * @public
     */
    get markerCharacterFormat(): CharacterFormat {
        this.assertLive();
        if (this.markerFormat === undefined) {
            const created: CharacterFormat = new CharacterFormat(this);
            const where: ReferenceLocation = this.locate();
            const source: WireRunGroup = where !== undefined ? where.item.wireGroup : this.bodyMarkerGroup();
            if (source !== undefined) {
                created.hydrate(source.characterFormat.clone().snapshot());
            }
            this.markerFormat = created;
        }
        return this.markerFormat;
    }
    /**
     * Removes the note: its reference in the main story and its entry in the notes part, with the body.
     *
     * When several references share the note, the entry is kept until the last reference is removed.
     * Afterwards mutating this object or its body throws {@link DetachedObjectError}.
     *
     * @returns {void} Nothing is returned.
     * @throws DetachedObjectError when the note was already removed.
     * @public
     */
    remove(): void {
        this.assertLive();
        const where: ReferenceLocation = this.locate();
        if (where === undefined) {
            this.dropEntry();
            return;
        }
        removeReferenceFromParagraph(this.document, where.paragraph, where.item);
    }
    /**
     * @param {boolean} value - Unused.
     * @returns {void} Nothing is returned.
     * @private
     * Marker format change: mirror it to the reference run and the body marker run.
     */
    notifyCharacterFormatMutation(): void {
        if (this.syncingFormat || this.markerFormat === undefined || this.removed) {
            return;
        }
        this.syncingFormat = true;
        try {
            const snapshot: CharacterFormatSnapshot = this.markerFormat.snapshot();
            const where: ReferenceLocation = this.locate();
            if (where !== undefined) {
                copyFormatInto(snapshot, where.item.wireGroup);
            }
            const group: WireRunGroup = this.bodyMarkerGroup();
            if (group !== undefined) {
                copyFormatInto(snapshot, group);
            }
        }
        finally {
            this.syncingFormat = false;
        }
    }
    /**
     * @param {WordDocument} document - The document.
     * @returns {boolean} Whether this note belongs to `document`.
     * @private
     */
    ownedBy(document: WordDocument): boolean {
        return this.leaf.documentHint === document || (this.wrapper !== undefined && documentOfWrapper(this.wrapper) === document);
    }
    /**
     * @returns {boolean} Whether the note has been removed.
     * @private
     */
    isRemoved(): boolean {
        return this.removed;
    }
    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    markRemoved(): void {
        this.removed = true;
        this.located = undefined;
        const map: Map<string, Footnote> = this.leaf.documentHint === undefined ? undefined : noteViews.get(this.leaf.documentHint);
        if (map !== undefined && map.get(this.kind + ':' + String(this.id)) === this) {
            map.delete(this.kind + ':' + String(this.id));
        }
    }
    /**
     * Applies the format given in the creation options to both marker runs.
     *
     * @param {CharacterFormat} format - The source format; copied.
     * @returns {void} Nothing is returned.
     * @private
     */
    adoptCreationFormat(format: CharacterFormat): void {
        const copy: CharacterFormat = format.clone();
        if (copy.characterStyle === undefined) {
            copy.characterStyle = referenceStyleOf(this.kind);
        }
        const own: CharacterFormat = this.markerCharacterFormat;
        this.syncingFormat = true;
        try {
            own.hydrate(copy.snapshot());
        }
        finally {
            this.syncingFormat = false;
        }
        this.notifyCharacterFormatMutation();
    }
    private assertLive(): void {
        if (this.removed) {
            throw new DetachedObjectError('This note has been removed');
        }
    }
    private dropEntry(): void {
        const catalog: NotesCatalog = notesFor(this.document);
        if (catalog.normalEntry(this.kind, this.id) !== undefined) {
            catalog.removeNormalEntry(this.kind, this.id);
        }
        this.markRemoved();
    }
    /**
     * First reference of this note in the main story (cached while still in place).
     *
     * @returns {ReferenceLocation | undefined} The location, or undefined for an unreferenced note.
     * @private
     */
    locate(): ReferenceLocation | undefined {
        if (this.wrapper !== undefined && this.wrapper.ownerParagraph !== undefined && this.wrapper.value === this.leaf
            && this.wrapper.ownerParagraph.items.indexOf(this.wrapper) >= 0) {
            return { paragraph: this.wrapper.ownerParagraph, item: this.wrapper, reference: this.leaf };
        }
        const cached: ReferenceLocation = this.located;
        if (cached !== undefined && cached.paragraph.items.indexOf(cached.item) >= 0 && cached.reference.noteId === this.id) {
            return cached;
        }
        let found: ReferenceLocation;
        const kind: NoteKind = this.kind;
        const id: number = this.id;
        visitParagraphsInDocumentOrder(this.document, (paragraph: Paragraph) => {
            if (found !== undefined) {
                return;
            }
            for (const item of paragraph.items.snapshot()) {
                if (isReferenceItem(item) && item.value.noteKind === kind && item.value.noteId === id) {
                    found = { paragraph, item, reference: item.value };
                    return;
                }
            }
        });
        this.located = found;
        return found;
    }
    private firstBodyParagraph(): Paragraph | undefined {
        const blocks: ReadonlyArray<BlockContent> = this.body.listBlocks();
        for (const block of blocks) {
            if (block.type === 'paragraph') {
                return block.paragraph;
            }
        }
        return undefined;
    }
    private bodyAutoMarker(paragraph: Paragraph): ParagraphItem | undefined {
        return paragraph.items.find((item: ParagraphItem) => isAutoMarkerItem(item));
    }
    private bodyHasAutoMarker(): boolean {
        const paragraph: Paragraph = this.firstBodyParagraph();
        return paragraph !== undefined && this.bodyAutoMarker(paragraph) !== undefined;
    }
    /**
     * Marker items at the start of the body: the auto-number run item, or, for a custom reference, the leading
     * text/symbol items of the first run. Located by structure (position and run), never by text search.
     *
     * @param {Paragraph} paragraph - The first body paragraph.
     * @param {boolean} custom - Whether the reference declares a custom mark.
     * @returns {ParagraphItem[]} The items.
     */
    private bodyMarkerItems(paragraph: Paragraph, custom: boolean): ParagraphItem[] {
        const auto: ParagraphItem = this.bodyAutoMarker(paragraph);
        if (auto !== undefined) {
            return [auto];
        }
        if (!custom) {
            return [];
        }
        const all: ParagraphItem[] = paragraph.items.toArray();
        const out: ParagraphItem[] = [];
        let group: WireRunGroup;
        for (const item of all) {
            if (!(item instanceof TextRange || item instanceof SymbolParagraphItem)) {
                break;
            }
            const itemGroup: WireRunGroup = (item as { wireGroup: WireRunGroup }).wireGroup;
            if (group === undefined) {
                group = itemGroup;
            }
            else if (itemGroup !== group) {
                break;
            }
            out.push(item);
        }
        return out;
    }
    private bodyMarkerGroup(): WireRunGroup | undefined {
        const paragraph: Paragraph = this.firstBodyParagraph();
        if (paragraph === undefined) {
            return undefined;
        }
        const where: ReferenceLocation = this.locate();
        const custom: boolean = where !== undefined ? where.reference.customMarkFollows === true : false;
        const items: ParagraphItem[] = this.bodyMarkerItems(paragraph, custom);
        if (items.length === 0) {
            return undefined;
        }
        return (items[0] as unknown as { wireGroup: WireRunGroup }).wireGroup;
    }
    private currentMode(): MarkerMode {
        const where: ReferenceLocation = this.locate();
        if (where === undefined || where.reference.isAutoNumbered) {
            return { mode: 'auto' };
        }
        const marks: ParagraphItem[] = referenceMarkItems(where.paragraph, where.item);
        const symbol: { readonly font: string; readonly char: string } = symbolOf(marks);
        if (symbol !== undefined) {
            return { mode: 'symbol', font: symbol.font, char: symbol.char };
        }
        const text: string = customTextOf(marks);
        return text.length > 0 ? { mode: 'text', text } : { mode: 'auto' };
    }
    private manualMode(): MarkerMode {
        if (this.pendingSymbolCode !== undefined && this.pendingSymbolFont !== undefined) {
            return { mode: 'symbol', font: this.pendingSymbolFont, char: this.pendingSymbolCode };
        }
        if (this.customPreference !== undefined && this.customPreference.length > 0) {
            return { mode: 'text', text: this.customPreference };
        }
        const current: MarkerMode = this.currentMode();
        if (current.mode !== 'auto') {
            return current;
        }
        throw new RangeError('isAutoNumbered = false requires a customMarker, or a symbolCode with symbolFontName');
    }
    private activateSymbolIfComplete(): void {
        if (this.pendingSymbolCode !== undefined && this.pendingSymbolFont !== undefined) {
            this.applyMarker({ mode: 'symbol', font: this.pendingSymbolFont, char: this.pendingSymbolCode });
        }
    }
    private leaveSymbol(): void {
        if (this.currentMode().mode !== 'symbol') {
            return;
        }
        if (this.customPreference !== undefined && this.customPreference.length > 0) {
            this.applyMarker({ mode: 'text', text: this.customPreference });
        }
        else {
            this.applyMarker({ mode: 'auto' });
        }
    }
    /**
     * Changes the marker of the reference and of the body together.
     *
     * @param {MarkerMode} mode - The new marker.
     * @returns {void} Nothing is returned.
     * @private
     */
    applyMarker(mode: MarkerMode): void {
        const where: ReferenceLocation = this.locate();
        const body: Body = this.body;
        const paragraph: Paragraph = this.firstBodyParagraph();
        const format: CharacterFormat = this.markerCharacterFormat;
        const snapshot: CharacterFormatSnapshot = format.snapshot();
        const previousCustom: boolean = where !== undefined && where.reference.customMarkFollows === true;
        if (where !== undefined) {
            this.replaceReferenceMarker(where, mode, snapshot);
        }
        this.replaceBodyMarker(body, paragraph, mode, previousCustom, snapshot);
    }
    private markerItems(mode: MarkerMode, group: WireRunGroup): ParagraphItem[] {
        if (mode.mode === 'symbol') {
            return [new SymbolParagraphItem(mode.font, mode.char, group)];
        }
        if (mode.mode === 'text') {
            return createTextAndTabItems(mode.text, group);
        }
        return [];
    }
    private replaceReferenceMarker(where: ReferenceLocation, mode: MarkerMode, snapshot: CharacterFormatSnapshot): void {
        const paragraph: Paragraph = where.paragraph;
        for (const item of referenceMarkItems(paragraph, where.item)) {
            paragraph.items.remove(item);
        }
        if (mode.mode === 'auto') {
            where.reference.customMarkFollows = where.reference.customMarkFollows === false ? false : undefined;
            return;
        }
        where.reference.customMarkFollows = true;
        let at: number = paragraph.items.indexOf(where.item) + 1;
        for (const item of this.markerItems(mode, where.item.wireGroup)) {
            paragraph.items.insert(at, item);
            at += 1;
        }
        copyFormatInto(snapshot, where.item.wireGroup);
    }
    private replaceBodyMarker(
        body: Body, paragraph: Paragraph | undefined, mode: MarkerMode, previousCustom: boolean, snapshot: CharacterFormatSnapshot
    ): void {
        let target: Paragraph = paragraph;
        if (target === undefined) {
            target = body.appendParagraph();
        }
        for (const item of this.bodyMarkerItems(target, previousCustom)) {
            target.items.remove(item);
        }
        const group: WireRunGroup = new WireRunGroup();
        copyFormatInto(snapshot, group);
        let items: ParagraphItem[];
        if (mode.mode === 'auto') {
            const mark: TextRange = new TextRange(undefined, group);
            mark.setSpecialCharacter(this.kind === 'footnote' ? SpecialCharacterType.FootnoteReference : SpecialCharacterType.EndnoteReference);
            items = [mark];
        }
        else {
            items = this.markerItems(mode, group);
        }
        let at: number = 0;
        for (const item of items) {
            target.items.insert(at, item);
            at += 1;
        }
        // The separator space after the marker (DocIO AppendMarker writes marker + " " + content).
        // eslint-disable-next-line security/detect-object-injection -- index is bounds-checked by the surrounding loop
        const following: ParagraphItem = target.items.toArray()[at];
        const hasSpace: boolean = following instanceof TextRange && following.text.charAt(0) === ' ';
        if (!hasSpace) {
            const spaceItems: ParagraphItem[] = createTextAndTabItems(' ', new WireRunGroup());
            for (const item of spaceItems) {
                target.items.insert(at, item);
                at += 1;
            }
        }
    }
}
function viewMap(document: WordDocument): Map<string, Footnote> {
    let map: Map<string, Footnote> = noteViews.get(document);
    if (map === undefined) {
        map = new Map<string, Footnote>();
        noteViews.set(document, map);
    }
    return map;
}
/**
 * Interned {@link Footnote} for `(document, kind, noteId)`.
 *
 * @param {WordDocument} document - The document.
 * @param {NoteKind} kind - The kind.
 * @param {number} noteId - The note id.
 * @returns {Footnote} The note.
 * @private
 */
export function noteInstanceFor(document: WordDocument, kind: NoteKind, noteId: number): Footnote {
    let found: Footnote | undefined;
    visitParagraphsInDocumentOrder(document, (paragraph: Paragraph) => {
        if (found !== undefined) {
            return;
        }
        for (const item of paragraph.items.snapshot()) {
            if (isReferenceItem(item) && item.value.noteKind === kind && item.value.noteId === noteId) {
                found = item.value.note;
                return;
            }
        }
    });
    if (found !== undefined) {
        return found;
    }
    const map: Map<string, Footnote> = viewMap(document);
    const key: string = kind + ':' + String(noteId);
    const existing: Footnote = map.get(key);
    if (existing !== undefined) {
        return existing;
    }
    const created: Footnote = new Footnote(newReference(kind, noteId, undefined), document);
    map.set(key, created);
    return created;
}
/**
 * Live {@link Footnote} for a reference leaf.
 *
 * @param {WordDocument} document - The document.
 * @param {NoteReference} reference - The reference.
 * @returns {Footnote} The note.
 * @private
 */
export function noteForReference(document: WordDocument, reference: NoteReference): Footnote {
    reference.documentHint = document;
    return reference.note;
}
function referencesInParagraph(paragraph: Paragraph, kind: NoteKind): NoteReference[] {
    const found: NoteReference[] = [];
    for (const item of paragraph.items.snapshot()) {
        if (isReferenceItem(item) && item.value.noteKind === kind) {
            found.push(item.value);
        }
    }
    return found;
}
/**
 * Notes of `kind` referenced from the main story, in first-reference order (each note once).
 * Entries that no reference points to, and the special stories, are not listed.
 *
 * @param {WordDocument} document - The document.
 * @param {NoteKind} kind - The kind.
 * @returns {ReadonlyArray<Footnote>} The notes.
 * @private
 */
export function notesInDocument(document: WordDocument, kind: NoteKind): ReadonlyArray<Footnote> {
    const found: Footnote[] = [];
    const seen: Set<number> = new Set<number>();
    const catalog: NotesCatalog = notesFor(document);
    visitParagraphsInDocumentOrder(document, (paragraph: Paragraph) => {
        for (const reference of referencesInParagraph(paragraph, kind)) {
            if (seen.has(reference.noteId)) {
                continue;
            }
            seen.add(reference.noteId);
            if (catalog.normalEntry(kind, reference.noteId) !== undefined) {
                found.push(noteForReference(document, reference));
            }
        }
    });
    return found;
}
function iterateNotes(items: ReadonlyArray<Footnote>): Iterator<Footnote> {
    let i: number = 0;
    return {
        next(): IteratorResult<Footnote> {
            if (i >= items.length) {
                return { done: true, value: undefined as unknown as Footnote };
            }
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length
            const value: Footnote = items[i];
            i += 1;
            return { done: false, value };
        }
    };
}
function requireIntegerId(noteId: number): void {
    if (typeof noteId !== 'number' || !isFinite(noteId) || Math.floor(noteId) !== noteId) {
        throw new RangeError('noteId must be an integer');
    }
}
/**
 * The footnotes of a document (`WordDocument.footnotes`).
 *
 * Read-only. Lists the footnotes referenced from the main story in first-reference order, and exposes the
 * footnote separator stories as {@link Body} instances. Every listed {@link Footnote} has
 * `footnoteType === FootnoteType.Footnote`.
 *
 * @public
 */
export class Footnotes implements Iterable<Footnote> {
    private readonly document: WordDocument;
    /**
     * @param {WordDocument} document - The document.
     * @private
     */
    constructor(document: WordDocument) {
        this.document = document;
    }
    /**
     * Number of footnotes. Separator and continuation entries are not counted.
     *
     * @public
     */
    get count(): number {
        return notesInDocument(this.document, 'footnote').length;
    }
    /**
     * Number of footnotes; same as {@link Footnotes.count}.
     *
     * @public
     */
    get length(): number {
        return this.count;
    }
    /**
     * Footnote separator story (`w:footnote w:type="separator"`). A stable {@link Body}; reading it does not
     * create or change the footnotes part. The first edit creates the part and the entry.
     *
     * @public
     */
    get separator(): Body {
        return notesFor(this.document).specialBody('footnote', 'separator');
    }
    /**
     * Footnote continuation separator story (`w:type="continuationSeparator"`).
     *
     * @public
     */
    get continuationSeparator(): Body {
        return notesFor(this.document).specialBody('footnote', 'continuationSeparator');
    }
    /**
     * Footnote continuation notice story (`w:type="continuationNotice"`). Created on the first edit.
     *
     * @public
     */
    get continuationNotice(): Body {
        return notesFor(this.document).specialBody('footnote', 'continuationNotice');
    }
    /**
     * Footnote at zero-based `index`, or `undefined` when out of range.
     *
     * @param {number} index - The index.
     * @returns {Footnote | undefined} The footnote.
     * @public
     */
    itemAt(index: number): Footnote | undefined {
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length
        return notesInDocument(this.document, 'footnote')[index];
    }
    /**
     * Footnote with the given id, or `undefined` when there is none.
     *
     * @param {number} noteId - The footnote id (`w:id`).
     * @returns {Footnote | undefined} The footnote.
     * @throws RangeError when `noteId` is not an integer.
     * @public
     */
    getById(noteId: number): Footnote | undefined {
        requireIntegerId(noteId);
        return notesInDocument(this.document, 'footnote').filter((note: Footnote) => note.noteId === noteId)[0];
    }
    [Symbol.iterator](): Iterator<Footnote> {
        return iterateNotes(notesInDocument(this.document, 'footnote').slice());
    }
}
/**
 * The endnotes of a document (`WordDocument.endnotes`).
 *
 * Read-only. Lists the endnotes referenced from the main story in first-reference order, and exposes the
 * endnote separator stories as {@link Body} instances. Every listed {@link Footnote} has
 * `footnoteType === FootnoteType.Endnote`.
 *
 * @public
 */
export class Endnotes implements Iterable<Footnote> {
    private readonly document: WordDocument;
    /**
     * @param {WordDocument} document - The document.
     * @private
     */
    constructor(document: WordDocument) {
        this.document = document;
    }
    /**
     * Number of endnotes. Separator and continuation entries are not counted.
     *
     * @public
     */
    get count(): number {
        return notesInDocument(this.document, 'endnote').length;
    }
    /**
     * Number of endnotes; same as {@link Endnotes.count}.
     *
     * @public
     */
    get length(): number {
        return this.count;
    }
    /**
     * Endnote separator story (`w:endnote w:type="separator"`). A stable {@link Body}; reading it does not
     * create or change the endnotes part. The first edit creates the part and the entry.
     *
     * @public
     */
    get separator(): Body {
        return notesFor(this.document).specialBody('endnote', 'separator');
    }
    /**
     * Endnote continuation separator story (`w:type="continuationSeparator"`).
     *
     * @public
     */
    get continuationSeparator(): Body {
        return notesFor(this.document).specialBody('endnote', 'continuationSeparator');
    }
    /**
     * Endnote continuation notice story (`w:type="continuationNotice"`). Created on the first edit.
     *
     * @public
     */
    get continuationNotice(): Body {
        return notesFor(this.document).specialBody('endnote', 'continuationNotice');
    }
    /**
     * Endnote at zero-based `index`, or `undefined` when out of range.
     *
     * @param {number} index - The index.
     * @returns {Footnote | undefined} The endnote, as a {@link Footnote} whose type is `Endnote`.
     * @public
     */
    itemAt(index: number): Footnote | undefined {
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length
        return notesInDocument(this.document, 'endnote')[index];
    }
    /**
     * Endnote with the given id, or `undefined` when there is none.
     *
     * @param {number} noteId - The endnote id (`w:id`).
     * @returns {Footnote | undefined} The endnote, as a {@link Footnote} whose type is `Endnote`.
     * @throws RangeError when `noteId` is not an integer.
     * @public
     */
    getById(noteId: number): Footnote | undefined {
        requireIntegerId(noteId);
        return notesInDocument(this.document, 'endnote').filter((note: Footnote) => note.noteId === noteId)[0];
    }
    [Symbol.iterator](): Iterator<Footnote> {
        return iterateNotes(notesInDocument(this.document, 'endnote').slice());
    }
}
const footnotesManagers: WeakMap<WordDocument, Footnotes> = new WeakMap<WordDocument, Footnotes>();
const endnotesManagers: WeakMap<WordDocument, Endnotes> = new WeakMap<WordDocument, Endnotes>();
/**
 * Stable {@link Footnotes} collection for `document`.
 *
 * @param {WordDocument} document - The document.
 * @returns {Footnotes} The collection.
 * @private
 */
export function footnotesFor(document: WordDocument): Footnotes {
    registerNotesFeature();
    let cached: Footnotes = footnotesManagers.get(document);
    if (cached === undefined) {
        cached = new Footnotes(document);
        footnotesManagers.set(document, cached);
    }
    return cached;
}
/**
 * Stable {@link Endnotes} collection for `document`.
 *
 * @param {WordDocument} document - The document.
 * @returns {Endnotes} The collection.
 * @private
 */
export function endnotesFor(document: WordDocument): Endnotes {
    registerNotesFeature();
    let cached: Endnotes = endnotesManagers.get(document);
    if (cached === undefined) {
        cached = new Endnotes(document);
        endnotesManagers.set(document, cached);
    }
    return cached;
}
/**
 * Adds a note: part when needed, entry, body, reference and markers.
 *
 * @param {WordDocument} document - The document.
 * @param {Paragraph} paragraph - The paragraph that receives the reference.
 * @param {FootnoteType} type - The note type.
 * @param {string} text - The note text, may be empty.
 * @param {NoteMarkOptions} options - The marker options.
 * @returns {Footnote} The new note.
 * @private
 */
export function insertNote(
    document: WordDocument, paragraph: Paragraph, type: FootnoteType, text: string, options: NoteMarkOptions | undefined
): Footnote {
    const kind: NoteKind = kindOfType(type);
    if (text !== undefined && typeof text !== 'string') {
        throw new RangeError('text must be a string');
    }
    const mark: ResolvedMark = resolveMark(options);
    const catalog: NotesCatalog = notesFor(document);
    catalog.ensurePart(kind, usedRelationshipIds(document), usedPartNameKeys(document));
    const noteId: number = catalog.addNormalEntry(kind, text === undefined ? '' : text, mark);
    const hasMark: boolean = mark.customMarker !== undefined || mark.symbol !== undefined;
    const reference: NoteReference = newReference(kind, noteId, hasMark ? true : undefined);
    const item: FeatureRunParagraphItem = paragraph.appendFeatureRunItem(NOTES, reference);
    // Reference marker: built-in reference style, raised like Word renders it (TASK-8037).
    item.wireGroup.characterFormat.characterStyle = referenceStyleOf(kind);
    item.wireGroup.characterFormat.subSuperScript = SubSuperScript.SuperScript;
    if (mark.symbol !== undefined) {
        paragraph.items.add(new SymbolParagraphItem(mark.symbol.font, mark.symbol.char, item.wireGroup));
    }
    else if (mark.customMarker !== undefined) {
        for (const markItem of createTextAndTabItems(mark.customMarker, item.wireGroup)) {
            paragraph.items.add(markItem);
        }
    }
    const note: Footnote = reference.note;
    note.bindWrapper(item);
    if (options !== undefined && options !== null && options.characterFormat !== undefined) {
        note.adoptCreationFormat(options.characterFormat);
    }
    return note;
}
function removeReferenceFromParagraph(document: WordDocument, paragraph: Paragraph, item: FeatureRunParagraphItem): void {
    const reference: NoteReference = item.value as NoteReference;
    const kind: NoteKind = reference.noteKind;
    const noteId: number = reference.noteId;
    reference.documentHint = document;
    for (const mark of referenceMarkItems(paragraph, item)) {
        paragraph.items.remove(mark);
    }
    paragraph.removeFeatureRunItem(reference);
    // The entry goes with the last reference only.
    let stillReferenced: boolean = false;
    visitParagraphsInDocumentOrder(document, (candidate: Paragraph) => {
        if (stillReferenced) {
            return;
        }
        for (const other of referencesInParagraph(candidate, kind)) {
            if (other.noteId === noteId) {
                stillReferenced = true;
                return;
            }
        }
    });
    if (stillReferenced) {
        return;
    }
    const note: Footnote = reference.note;
    const catalog: NotesCatalog = notesFor(document);
    if (catalog.normalEntry(kind, noteId) !== undefined) {
        catalog.removeNormalEntry(kind, noteId);
    }
    note.markRemoved();
}
/**
 * Removes a note through the paragraph that holds its reference.
 *
 * @param {WordDocument} document - The document.
 * @param {Paragraph} paragraph - The paragraph.
 * @param {Footnote} footnote - The note.
 * @returns {void} Nothing is returned.
 * @private
 */
export function removeNote(document: WordDocument, paragraph: Paragraph, footnote: Footnote): void {
    if (!(footnote instanceof Footnote)) {
        throw new RangeError('footnote must be a Footnote');
    }
    if (footnote.isRemoved()) {
        throw new DetachedObjectError('This note has been removed');
    }
    if (!footnote.ownedBy(document)) {
        throw new DocxError('content/unknown-note', 'The note belongs to another WordDocument');
    }
    const kind: NoteKind = kindOfType(footnote.footnoteType);
    const item: ParagraphItem = paragraph.items.snapshot().find(
        (candidate: ParagraphItem) =>
            isReferenceItem(candidate) && candidate.value.noteKind === kind && candidate.value.noteId === footnote.noteId
    );
    if (item === undefined) {
        throw new DocxError('content/unknown-note', 'The paragraph does not contain the reference of this note');
    }
    removeReferenceFromParagraph(document, paragraph, item as FeatureRunParagraphItem);
}
/**
 * Copies the notes referenced by cloned paragraphs from `source` into `destination` and points the cloned
 * references at the copies (a footnote stays a footnote, an endnote an endnote; ids are allocated in the
 * destination part).
 *
 * @param {WordDocument} source - The document the paragraphs were cloned from.
 * @param {WordDocument} destination - The receiving document.
 * @param {ReadonlyArray<Paragraph>} paragraphs - The cloned paragraphs now in `destination`.
 * @returns {void} Nothing is returned.
 * @private
 */
export function remapImportedNotes(
    source: WordDocument, destination: WordDocument, paragraphs: ReadonlyArray<Paragraph>
): void {
    if (!isFeatureRegistered(NOTES) || source === destination) {
        return;
    }
    const mapped: Map<string, number> = new Map<string, number>();
    for (const paragraph of paragraphs) {
        for (const item of paragraph.items.snapshot()) {
            if (!isReferenceItem(item)) {
                continue;
            }
            const reference: NoteReference = item.value;
            const kind: NoteKind = reference.noteKind;
            const key: string = kind + ':' + String(reference.noteId);
            let newId: number = mapped.get(key);
            if (newId === undefined) {
                const sourceCatalog: NotesCatalog = notesFor(source);
                if (sourceCatalog.normalEntry(kind, reference.noteId) === undefined) {
                    continue;
                }
                const copy: Body = sourceCatalog.bodyForNote(kind, reference.noteId).clone();
                const catalog: NotesCatalog = notesFor(destination);
                catalog.ensurePart(kind, usedRelationshipIds(destination), usedPartNameKeys(destination));
                newId = catalog.addClonedEntry(kind, copy.rawBlocks().slice());
                mapped.set(key, newId);
            }
            reference.noteId = newId;
        }
    }
}
Object.defineProperty(WordDocument.prototype, 'footnotes', {
    configurable: true,
    enumerable: false,
    get(this: WordDocument): Footnotes {
        return footnotesFor(this);
    }
});
Object.defineProperty(WordDocument.prototype, 'endnotes', {
    configurable: true,
    enumerable: false,
    get(this: WordDocument): Endnotes {
        return endnotesFor(this);
    }
});
Paragraph.prototype.appendFootnote = function (
    this: Paragraph, footnoteType: FootnoteType, text?: string, options?: NoteMarkOptions
): Footnote {
    return insertNote(this.owningDocument(), this, footnoteType, text, options);
};
Paragraph.prototype.removeFootnote = function (this: Paragraph, footnote: Footnote): void {
    removeNote(this.owningDocument(), this, footnote);
};
registerNotesFeature();
