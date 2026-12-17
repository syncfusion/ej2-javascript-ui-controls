import { partByName, relationshipsForPart, OpcPackage, PackagePart } from '../../core/opc/package';
import { replaceOrAddPackagePart } from '../../core/registry/multi-part-handlers';
import { partName, partNameKey, resolveInternalTarget, PartName } from '../../core/opc/part-name';
import { allocateRelationshipId, OpcRelationship, TargetMode } from '../../core/opc/relationships';
import { parseXml, serializeXml, OpenXmlElement } from '../../core/xml/index';
import { OpenXmlChild, OpenXmlAttribute } from '../../core/xml/model';
/**
 * `[MS-DOCX]` §2.1.2 commentsExtended relationship.
 *
 * @private
 */
export const COMMENTS_EXTENDED_RELATIONSHIP_TYPE: string = 'http://schemas.microsoft.com/office/2011/relationships/commentsExtended';
/**
 * `[MS-DOCX]` §2.1.3 people relationship.
 *
 * @private
 */
export const PEOPLE_RELATIONSHIP_TYPE: string = 'http://schemas.microsoft.com/office/2011/relationships/people';
/**
 * `[MS-DOCX]` §2.1.4 commentsIds relationship.
 *
 * @private
 */
export const COMMENTS_IDS_RELATIONSHIP_TYPE: string = 'http://schemas.microsoft.com/office/2016/09/relationships/commentsIds';
/**
 * `[MS-DOCX]` §2.1.5 commentsExtensible relationship.
 *
 * @private
 */
export const COMMENTS_EXTENSIBLE_RELATIONSHIP_TYPE: string = 'http://schemas.microsoft.com/office/2018/08/relationships/commentsExtensible';
/**
 * `[MS-DOCX]` §2.5.1.5 commentsExtended root namespace.
 *
 * @private
 */
export const COMMENTS_EXTENDED_NAMESPACE: string = 'http://schemas.microsoft.com/office/word/2012/wordml';
/**
 * `[MS-DOCX]` §2.8 commentsIds root namespace.
 *
 * @private
 */
export const COMMENTS_IDS_NAMESPACE: string = 'http://schemas.microsoft.com/office/word/2016/wordml/cid';
/**
 * `[MS-DOCX]` §2.10 commentsExtensible root namespace.
 *
 * @private
 */
export const COMMENTS_EXTENSIBLE_NAMESPACE: string = 'http://schemas.microsoft.com/office/word/2018/wordml/cex';
/**
 * @private
 */
export const COMMENTS_EXTENDED_CONTENT_TYPE: string = 'application/vnd.openxmlformats-officedocument.wordprocessingml.commentsExtended+xml';
/**
 * @private
 */
export const PEOPLE_CONTENT_TYPE: string = 'application/vnd.openxmlformats-officedocument.wordprocessingml.people+xml';
/**
 * @private
 */
export const COMMENTS_IDS_CONTENT_TYPE: string = 'application/vnd.openxmlformats-officedocument.wordprocessingml.commentsIds+xml';
/**
 * @private
 */
export const COMMENTS_EXTENSIBLE_CONTENT_TYPE: string = 'application/vnd.openxmlformats-officedocument.wordprocessingml.commentsExtensible+xml';
const utf8Decoder: TextDecoder = new TextDecoder('utf-8');
/**
 * Represents the comment extended in Word Document
 *
 * ```typescript
 * let document: WordDocument = WordDocument.open(inputBytes);
 *
 * let comment: Comment = document.comments[0];
 * comment.done = true;
 *
 * document.save('Result.docx');
 * ```
 *
 * @private
 */
export class CommentExtended {
    /** Gets or sets the last paragraph id of the associated comment. */
    paraId: string;
    /** Gets or sets the last paragraph id of the comment to which the associated comment is reply. */
    parentParaId: string | undefined;
    private doneValue: boolean = false;
    private doneTouched: boolean = false;
    /**
     * @param {string} paraId - The paragraph id.
     * @param {string | undefined} parentParaId - The parent paragraph id.
     * @param {boolean | undefined} done - The parsed done flag (absent is `false`).
     * @private
     */
    constructor(paraId: string, parentParaId?: string, done?: boolean) {
        this.paraId = paraId;
        this.parentParaId = parentParaId;
        this.doneValue = done === true;
    }
    /**
     * Gets or sets the value indicating that whether comment is resolved or not.
     *
     * @private
     */
    get isResolved(): boolean {
        return this.doneValue;
    }
    set isResolved(value: boolean) {
        this.doneValue = value;
        this.doneTouched = true;
    }
    /**
     * Whether `done` changed since load or the last save.
     *
     * @returns {boolean} The result.
     * @private
     */
    isDoneModified(): boolean {
        return this.doneTouched;
    }
    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    acceptChanges(): void {
        this.doneTouched = false;
    }
}
/**
 * Ordered owner of the `commentsExtended` rows. Mirrors DocIO `CommentsExCollection`.
 *
 * ```typescript
 * let document: WordDocument = WordDocument.open(inputBytes);
 *
 * let reply: Comment = document.comments.itemAt(1)!;
 * let parent: Comment | undefined = reply.ancestor;
 *
 * document.save('Result.docx');
 * ```
 *
 * @private
 */
export class CommentsExCollection {
    private readonly items: CommentExtended[];
    private readonly byParaId: Map<string, CommentExtended> = new Map<string, CommentExtended>();
    /**
     * @param {ReadonlyArray<CommentExtended>} items - Rows in document order.
     * @private
     */
    constructor(items: ReadonlyArray<CommentExtended> = []) {
        this.items = items.slice();
        for (const item of this.items) {
            this.byParaId.set(item.paraId, item);
        }
    }
    /**
     * @returns {number} The row count.
     * @private
     */
    get count(): number {
        return this.items.length;
    }
    /**
     * @returns {ReadonlyArray<CommentExtended>} Rows in document order.
     * @private
     */
    list(): ReadonlyArray<CommentExtended> {
        return this.items;
    }
    /**
     * @param {string} paraId - The paragraph id.
     * @returns {CommentExtended | undefined} The row or undefined.
     * @private
     */
    findByParaId(paraId: string): CommentExtended | undefined {
        return this.byParaId.get(paraId);
    }
    /**
     * Appends a new row.
     *
     * @param {string} paraId - The paragraph id.
     * @returns {CommentExtended} The new row.
     * @private
     */
    add(paraId: string): CommentExtended {
        const item: CommentExtended = new CommentExtended(paraId);
        item.isResolved = false;
        this.items.push(item);
        this.byParaId.set(paraId, item);
        return item;
    }
    /**
     * Changes the paragraph id of a row and keeps the lookup index in step.
     *
     * @param {CommentExtended} item - The row.
     * @param {string} paraId - The new paragraph id.
     * @returns {void} Nothing is returned.
     * @private
     */
    updateParaId(item: CommentExtended, paraId: string): void {
        this.byParaId.delete(item.paraId);
        item.paraId = paraId;
        this.byParaId.set(paraId, item);
    }
    /**
     * @returns {boolean} Whether any row needs writing.
     * @private
     */
    isDirty(): boolean {
        return this.items.some((item: CommentExtended) => item.isDoneModified());
    }
    /**
     * Writes modified rows into the package (existing rows keep other attributes and children).
     *
     * @param {OpcPackage} pkg - The package.
     * @param {PartName} mainPartName - The main document part.
     * @returns {OpcPackage} The updated package.
     * @private
     */
    applyToPackage(pkg: OpcPackage, mainPartName: PartName): OpcPackage {
        const updates: Map<string, boolean> = new Map<string, boolean>();
        const parents: Map<string, string> = new Map<string, string>();
        for (const item of this.items) {
            if (item.isDoneModified()) {
                updates.set(item.paraId, item.isResolved);
                if (item.parentParaId !== undefined) {
                    parents.set(item.paraId, item.parentParaId);
                }
                item.acceptChanges();
            }
        }
        return applyCommentDoneToPackage(pkg, mainPartName, updates, parents);
    }
}
interface ExtensionPartState {
    readonly extendedEntryCount: number;
    readonly extendedEntries: ReadonlyArray<CommentExtended>;
    readonly peopleCount: number;
    readonly peopleAuthors: ReadonlyArray<string>;
    readonly idsEntryCount: number;
    readonly extensibleEntryCount: number;
}
const EMPTY_PART_COUNTS: {
    extendedEntryCount: number;
    extendedEntries: ReadonlyArray<CommentExtended>;
    peopleCount: number;
    peopleAuthors: ReadonlyArray<string>;
    idsEntryCount: number;
    extensibleEntryCount: number;
} = {
    extendedEntryCount: 0,
    extendedEntries: [] as ReadonlyArray<CommentExtended>,
    peopleCount: 0,
    peopleAuthors: [] as ReadonlyArray<string>,
    idsEntryCount: 0,
    extensibleEntryCount: 0
};
/**
 * @private
 */
export interface ExtensionMetadata {
    readonly extended: ExtensionPartState | undefined;
    readonly people: ExtensionPartState | undefined;
    readonly ids: ExtensionPartState | undefined;
    readonly extensible: ExtensionPartState | undefined;
}
export const EMPTY_EXTENSION_METADATA: ExtensionMetadata = {
    extended: undefined,
    people: undefined,
    ids: undefined,
    extensible: undefined
};
function isNamespace(element: OpenXmlElement, namespaceUri: string, localName: string): boolean {
    return element.namespaceUri === namespaceUri && element.localName === localName;
}
function childElements(element: OpenXmlElement): ReadonlyArray<OpenXmlElement> {
    return element.children.filter((child: OpenXmlChild): child is OpenXmlElement => child.kind === 'element');
}
function namespacedAttribute(element: OpenXmlElement, namespaceUri: string, localName: string): string | undefined {
    const found: OpenXmlAttribute = element.attributes.find((attribute: OpenXmlAttribute) => attribute.localName === localName &&
        (attribute.namespaceUri === namespaceUri || attribute.namespaceUri === ''));
    return found == null ? undefined : found.value;
}
/**
 * `done` parse: attribute absent → `undefined`; `"0"` → `false`; any other value → `true`.
 *
 * @param {string | undefined} raw - The raw.
 * @returns {boolean | undefined} The result.
 */
function parseCommentExDone(raw: string | undefined): boolean | undefined {
    if (raw === undefined) {
        return undefined;
    }
    return raw !== '0';
}
function parseCommentExEntries(root: OpenXmlElement): {
    readonly count: number;
    readonly entries: ReadonlyArray<CommentExtended>;
} {
    let count: number = 0;
    const entries: CommentExtended[] = [];
    for (const child of childElements(root)) {
        if (!isNamespace(child, COMMENTS_EXTENDED_NAMESPACE, 'commentEx')) {
            continue;
        }
        count += 1;
        const paraId: string = namespacedAttribute(child, COMMENTS_EXTENDED_NAMESPACE, 'paraId');
        if (paraId === undefined || paraId.length === 0) {
            continue;
        }
        const paraIdParent: string = namespacedAttribute(child, COMMENTS_EXTENDED_NAMESPACE, 'paraIdParent');
        entries.push(new CommentExtended(
            paraId,
            paraIdParent !== undefined && paraIdParent.length > 0 ? paraIdParent : undefined,
            parseCommentExDone(namespacedAttribute(child, COMMENTS_EXTENDED_NAMESPACE, 'done'))
        ));
    }
    return { count, entries };
}
function parseExtensionPartMetadata(bytes: Uint8Array): ExtensionPartState | undefined {
    if (bytes.byteLength === 0) {
        return undefined;
    }
    try {
        const root: OpenXmlElement = parseXml(utf8Decoder.decode(bytes));
        if (isNamespace(root, COMMENTS_EXTENDED_NAMESPACE, 'commentsEx')) {
            const parsed: { readonly count: number; readonly entries: ReadonlyArray<CommentExtended>; } = parseCommentExEntries(root);
            return {
                ...EMPTY_PART_COUNTS,
                extendedEntryCount: parsed.count,
                extendedEntries: parsed.entries
            };
        }
        if (isNamespace(root, COMMENTS_EXTENDED_NAMESPACE, 'people')) {
            const authors: string[] = [];
            let count: number = 0;
            for (const child of childElements(root)) {
                if (!isNamespace(child, COMMENTS_EXTENDED_NAMESPACE, 'person')) {
                    continue;
                }
                count += 1;
                const author: string = namespacedAttribute(child, COMMENTS_EXTENDED_NAMESPACE, 'author');
                if (author !== undefined && author.length > 0) {
                    authors.push(author);
                }
            }
            return {
                ...EMPTY_PART_COUNTS,
                peopleCount: count,
                peopleAuthors: authors
            };
        }
        if (isNamespace(root, COMMENTS_IDS_NAMESPACE, 'commentsIds')) {
            let count: number = 0;
            for (const child of childElements(root)) {
                if (isNamespace(child, COMMENTS_IDS_NAMESPACE, 'commentId')) {
                    count += 1;
                }
            }
            return {
                ...EMPTY_PART_COUNTS,
                idsEntryCount: count
            };
        }
        if (isNamespace(root, COMMENTS_EXTENSIBLE_NAMESPACE, 'commentsExtensible')) {
            let count: number = 0;
            for (const child of childElements(root)) {
                if (isNamespace(child, COMMENTS_EXTENSIBLE_NAMESPACE, 'commentExtensible')) {
                    count += 1;
                }
            }
            return {
                ...EMPTY_PART_COUNTS,
                extensibleEntryCount: count
            };
        }
    }
    catch {
        return { ...EMPTY_PART_COUNTS };
    }
    return undefined;
}
function firstRelatedPartBytes(pkg: OpcPackage, source: PartName, relationshipType: string): Uint8Array | undefined {
    for (const rel of relationshipsForPart(pkg, source).items) {
        if (rel.type !== relationshipType || rel.targetMode === TargetMode.External) {
            continue;
        }
        const target: PartName = resolveInternalTarget(rel.target, source);
        const part: PackagePart = partByName(pkg, target);
        if (part !== undefined) {
            return part.data;
        }
    }
    return undefined;
}
/**
 * @param {OpcPackage} pkg - The pkg.
 * @param {PartName} mainPartName - The main part name.
 * @returns {ExtensionMetadata} The result.
 * @private
 */
export function loadCommentExtensionMetadata(pkg: OpcPackage, mainPartName: PartName): ExtensionMetadata {
    const extendedBytes: Uint8Array = firstRelatedPartBytes(pkg, mainPartName, COMMENTS_EXTENDED_RELATIONSHIP_TYPE);
    const peopleBytes: Uint8Array = firstRelatedPartBytes(pkg, mainPartName, PEOPLE_RELATIONSHIP_TYPE);
    const idsBytes: Uint8Array = firstRelatedPartBytes(pkg, mainPartName, COMMENTS_IDS_RELATIONSHIP_TYPE);
    const extensibleBytes: Uint8Array = firstRelatedPartBytes(pkg, mainPartName, COMMENTS_EXTENSIBLE_RELATIONSHIP_TYPE);
    return {
        extended: extendedBytes === undefined ? undefined : parseExtensionPartMetadata(extendedBytes),
        people: peopleBytes === undefined ? undefined : parseExtensionPartMetadata(peopleBytes),
        ids: idsBytes === undefined ? undefined : parseExtensionPartMetadata(idsBytes),
        extensible: extensibleBytes === undefined ? undefined : parseExtensionPartMetadata(extensibleBytes)
    };
}
/**
 * MS-DOCX comment extension parts linked from the Main Document.
 *
 * @private
 */
export class CommentExtensionParts {
    private readonly metadata: ExtensionMetadata;
    /**
     * Owner of the modeled `commentsExtended` rows.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(inputBytes);
     *
     * let comment: Comment = document.comments.itemAt(0)!;
     * comment.done = true;
     *
     * document.save('Result.docx');
     * ```
     */
    readonly commentsEx: CommentsExCollection;
    /**
     * @param {ExtensionMetadata} metadata - The metadata.
     * @private
     */
    constructor(metadata: ExtensionMetadata) {
        this.metadata = metadata;
        this.commentsEx = new CommentsExCollection(metadata.extended == null ? [] : metadata.extended.extendedEntries);
    }
    /**
     * Whether a `commentsExtended` part (`commentsEx` root) was found.
     *
     * @returns {boolean} The result.
     * @private
     */
    extendedPresent(): boolean {
        return this.metadata.extended !== undefined;
    }
    /**
     * Count of `commentEx` entries under `commentsEx`.
     *
     * @returns {number} The result.
     * @private
     */
    extendedEntryCount(): number {
        let ts330: any;
        return (
            (ts330 = this.metadata.extended == null ? undefined : this.metadata.extended.extendedEntryCount),
            ts330 != null ? ts330 : 0
        );
    }
    /**
     * Whether a `people` part was found.
     *
     * @returns {boolean} The result.
     * @private
     */
    peoplePresent(): boolean {
        return this.metadata.people !== undefined;
    }
    /**
     * Count of `person` entries under `people`.
     *
     * @returns {number} The result.
     * @private
     */
    peopleCount(): number {
        let ts332: any;
        return ((ts332 = this.metadata.people == null ? undefined : this.metadata.people.peopleCount), ts332 != null ? ts332 : 0);
    }
    /**
     * `person/@author` values in document order.
     *
     * @returns {ReadonlyArray<string>} The result.
     * @private
     */
    peopleAuthors(): ReadonlyArray<string> {
        let ts333: any;
        return ((ts333 = this.metadata.people == null ? undefined : this.metadata.people.peopleAuthors), ts333 != null ? ts333 : []);
    }
    /**
     * Whether a `commentsIds` part was found.
     *
     * @returns {boolean} The result.
     * @private
     */
    idsPresent(): boolean {
        return this.metadata.ids !== undefined;
    }
    /**
     * Count of `commentId` entries under `commentsIds`.
     *
     * @returns {number} The result.
     * @private
     */
    idsEntryCount(): number {
        let ts334: any;
        return ((ts334 = this.metadata.ids == null ? undefined : this.metadata.ids.idsEntryCount), ts334 != null ? ts334 : 0);
    }
    /**
     * Whether a `commentsExtensible` part was found.
     *
     * @returns {boolean} The result.
     * @private
     */
    extensiblePresent(): boolean {
        return this.metadata.extensible !== undefined;
    }
    /**
     * Count of `commentExtensible` entries under `commentsExtensible`.
     *
     * @returns {number} The result.
     * @private
     */
    extensibleEntryCount(): number {
        let ts335: any;
        return (
            (ts335 = this.metadata.extensible == null ? undefined : this.metadata.extensible.extensibleEntryCount),
            ts335 != null ? ts335 : 0
        );
    }
}
function doneAttribute(prefix: string, value: boolean): OpenXmlAttribute {
    return { namespaceUri: COMMENTS_EXTENDED_NAMESPACE, localName: 'done', prefix, value: value ? '1' : '0' };
}
/**
 * Writes `w15:done` rows into the `commentsExtended` part ([MS-DOCX] §2.5.3.1 `CT_CommentEx`).
 *
 * Existing rows keep every other attribute and child; rows are matched by `paraId`.
 * Missing rows are appended; a missing part (and its relationship and content-type
 * override) is created. `done` is emitted as `"1"` / `"0"`.
 *
 * @param {OpcPackage} pkg - The package.
 * @param {PartName} mainPartName - The main document part.
 * @param {ReadonlyMap<string, boolean>} updates - Last-body-paragraph `paraId` to done flag.
 * @param {ReadonlyMap<string, string>} parents - `paraId` to `paraIdParent` for rows that are appended.
 * @returns {OpcPackage} The updated package.
 * @private
 */
export function applyCommentDoneToPackage(
    pkg: OpcPackage, mainPartName: PartName, updates: ReadonlyMap<string, boolean>,
    parents: ReadonlyMap<string, string> = new Map<string, string>()
): OpcPackage {
    if (updates.size === 0) {
        return pkg;
    }
    const pending: Map<string, boolean> = new Map<string, boolean>(updates);
    const rels: ReadonlyArray<OpcRelationship> = relationshipsForPart(pkg, mainPartName).items;
    let target: PartName | undefined;
    for (const rel of rels) {
        if (rel.type === COMMENTS_EXTENDED_RELATIONSHIP_TYPE && rel.targetMode !== TargetMode.External) {
            const candidate: PartName = resolveInternalTarget(rel.target, mainPartName);
            if (partByName(pkg, candidate) !== undefined) {
                target = candidate;
                break;
            }
        }
    }
    let root: OpenXmlElement;
    let prefix: string = 'w15';
    let relationship: OpcRelationship | undefined;
    if (target !== undefined) {
        root = parseXml(utf8Decoder.decode(partByName(pkg, target).data));
        if (!isNamespace(root, COMMENTS_EXTENDED_NAMESPACE, 'commentsEx')) {
            return pkg;
        }
        prefix = root.prefix;
        root = {
            ...root,
            children: root.children.map((child: OpenXmlChild): OpenXmlChild => {
                if (child.kind !== 'element' || !isNamespace(child, COMMENTS_EXTENDED_NAMESPACE, 'commentEx')) {
                    return child;
                }
                const paraId: string = namespacedAttribute(child, COMMENTS_EXTENDED_NAMESPACE, 'paraId');
                if (paraId === undefined || !pending.has(paraId)) {
                    return child;
                }
                const flag: boolean = pending.get(paraId);
                pending.delete(paraId);
                return {
                    ...child,
                    attributes: [
                        ...child.attributes.filter((a: OpenXmlAttribute) => a.localName !== 'done' && a.localName !== 'paraIdParent'),
                        ...(parents.has(paraId)
                            ? [{ namespaceUri: COMMENTS_EXTENDED_NAMESPACE, localName: 'paraIdParent', prefix: child.prefix, value: parents.get(paraId) }]
                            : []),
                        doneAttribute(child.prefix, flag)
                    ]
                };
            })
        };
    }
    else {
        const used: Set<string> = new Set<string>(pkg.parts.map((part: PackagePart) => partNameKey(part.name)));
        let name: PartName = partName('/word/commentsExtended.xml');
        let index: number = 2;
        while (used.has(partNameKey(name))) {
            name = partName(`/word/commentsExtended${String(index)}.xml`);
            index += 1;
        }
        target = name;
        const usedIds: Set<string> = new Set<string>(rels.map((rel: OpcRelationship) => rel.id));
        relationship = {
            id: allocateRelationshipId(usedIds),
            type: COMMENTS_EXTENDED_RELATIONSHIP_TYPE,
            target: name.slice('/word/'.length),
            extraAttributes: [],
            children: []
        };
        root = {
            kind: 'element',
            namespaceUri: COMMENTS_EXTENDED_NAMESPACE,
            localName: 'commentsEx',
            prefix,
            attributes: [],
            namespaceDeclarations: [{ prefix, namespaceUri: COMMENTS_EXTENDED_NAMESPACE }],
            children: []
        };
    }
    const appended: OpenXmlElement[] = [];
    pending.forEach((flag: boolean, paraId: string) => {
        appended.push({
            kind: 'element',
            namespaceUri: COMMENTS_EXTENDED_NAMESPACE,
            localName: 'commentEx',
            prefix,
            attributes: [
                { namespaceUri: COMMENTS_EXTENDED_NAMESPACE, localName: 'paraId', prefix, value: paraId },
                ...(parents.has(paraId)
                    ? [{ namespaceUri: COMMENTS_EXTENDED_NAMESPACE, localName: 'paraIdParent', prefix, value: parents.get(paraId) }]
                    : []),
                doneAttribute(prefix, flag)
            ],
            namespaceDeclarations: [],
            children: []
        });
    });
    root = { ...root, children: [...root.children, ...appended] };
    return replaceOrAddPackagePart(
        pkg, mainPartName, target, COMMENTS_EXTENDED_CONTENT_TYPE, new TextEncoder().encode(serializeXml(root)), relationship
    );
}
