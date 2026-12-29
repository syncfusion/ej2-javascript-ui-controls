/**
 * Live typed Styles DOM: Style, ParagraphStyle, CharacterStyle.
 *
 * Single mutable source of truth for paragraph and character style definitions.
 * Table and numbering styles use {@link OpaqueStyle} (not public API).
 *
 * Style_Architecture_change.txt §§4–9.
 *
 * @public
 */
import { DetachedObjectError, DocxError, InvalidArgumentError } from '../../core/errors/docx-error';
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import {
    CharacterFormat,
    CharacterFormatHost,
    CharacterFormatSnapshot
} from '../document/character-format';
import {
    ParagraphFormat,
    ParagraphFormatHost,
    ParagraphFormatSnapshot
} from '../document/paragraph-format';
import { parseOnOff, serializeOnOff } from '../document/on-off';
import { elementChildren, isWml, wmlAttr, wmlElement, wValAttribute, WML } from '../document/wml';
import { normalizeStyleName } from './builtin-catalog';
import {
    characterSnapshotFromRPr,
    paragraphSnapshotFromPPr
} from './style-format-bridge';
import { DocxStyle, DocxStyleType, parseDocxStyle } from './style';


// ---------------------------------------------------------------------------
// Owner surface (StylesPart / StyleCollection)
// ---------------------------------------------------------------------------

/**
 * Document styles infrastructure that owns live Style instances.
 *
 * @private
 */
export interface StyleOwner {
    /** Mark `styles.xml` dirty after a modeled mutation. */
    markStylesDirty(): void;
    /** Resolve a style id in the same collection (for base-style lookup). */
    lookupStyle(styleId: string): Style | undefined;
}

// ---------------------------------------------------------------------------
// Metadata helpers
// ---------------------------------------------------------------------------

/** CT_Style children emitted from typed fields (schema preamble). */
const MODELED_META_NAMES: ReadonlySet<string> = new Set([
    'name',
    'aliases',
    'basedOn',
    'next',
    'link',
    'autoRedefine',
    'hidden',
    'uiPriority',
    'semiHidden',
    'unhideWhenUsed',
    'qFormat',
    'locked'
]);

function firstWmlChild(children: ReadonlyArray<OpenXmlElement>, localName: string): OpenXmlElement | undefined {
    for (const element of children) {
        if (element !== undefined && isWml(element, localName)) {
            return element;
        }
    }
    return undefined;
}

function readStringVal(children: ReadonlyArray<OpenXmlElement>, localName: string): string | undefined {
    const el: OpenXmlElement = firstWmlChild(children, localName);
    if (el === undefined) {
        return undefined;
    }
    return wValAttribute(el);
}

function readOnOffChild(children: ReadonlyArray<OpenXmlElement>, localName: string): boolean | undefined {
    const el: OpenXmlElement = firstWmlChild(children, localName);
    if (el === undefined) {
        return undefined;
    }
    return parseOnOff(el);
}

function parseDecimalChild(el: OpenXmlElement | undefined): number | undefined {
    if (el === undefined) {
        return undefined;
    }
    const raw: string = wValAttribute(el);
    if (raw === undefined || !/^-?\d+$/.test(raw.trim())) {
        return undefined;
    }
    return parseInt(raw.trim(), 10);
}

function pushOnOff(out: OpenXmlChild[], localName: string, value: boolean | undefined): void {
    if (value === undefined) {
        return;
    }
    out.push(serializeOnOff(localName, value));
}

// ---------------------------------------------------------------------------
// Style
// ---------------------------------------------------------------------------

/**
 * Base live style definition.
 *
 * Paragraph and character styles are {@link ParagraphStyle} / {@link CharacterStyle}.
 * Table and numbering styles are internal opaque instances.
 *
 * @public
 */
export abstract class Style implements CharacterFormatHost {
    /** `w:pPr/w:numPr` of the style definition (list link), preserved verbatim. */
    protected styleNumPr: OpenXmlElement | undefined;
    private readonly styleIdValue: string;
    private readonly typeValue: DocxStyleType | undefined;
    private readonly defaultValue: boolean | undefined;
    private customStyleValue: boolean | undefined;
    private nameValue: string | undefined;
    private aliasesValue: string | undefined;
    /** Raw `w:basedOn/@w:val` — preserved even when unresolved. */
    private basedOnIdValue: string | undefined;
    private nextIdValue: string | undefined;
    private linkIdValue: string | undefined;
    private uiPriorityValue: number | undefined;
    private autoRedefineValue: boolean | undefined;
    private hiddenValue: boolean | undefined;
    private semiHiddenValue: boolean | undefined;
    private unhideWhenUsedValue: boolean | undefined;
    private qFormatValue: boolean | undefined;
    private lockedValue: boolean | undefined;
    private extraAttributesValue: OpenXmlAttribute[];
    /**
     * Non-modeled children except `w:pPr` / `w:rPr` (those live on format facades).
     * Order preserved for serialize.
     */
    private opaqueChildrenValue: OpenXmlElement[];
    private ownerValue: StyleOwner | undefined;
    private attachedValue: boolean;
    private readonly characterFormatValue: CharacterFormat;
    private suppressDirty: boolean;

    /**
     * @param {string} styleId - The style id.
     * @param {DocxStyleType | undefined} type - The type.
     * @param {boolean | undefined} defaultFlag - The default flag.
     * @param {boolean | undefined} customStyle - The custom style.
     * @private
     */
    protected constructor(
        styleId: string,
        /**
         * Gets or sets the type.
         */
        type: DocxStyleType | undefined,
        defaultFlag: boolean | undefined,
        /**
         * Gets or sets the custom style.
         */
        customStyle: boolean | undefined
    ) {
        if (styleId.length === 0) {
            throw new InvalidArgumentError('Style id must not be empty');
        }
        this.styleIdValue = styleId;
        this.typeValue = type;
        this.defaultValue = defaultFlag;
        this.customStyleValue = customStyle;
        this.nameValue = undefined;
        this.aliasesValue = undefined;
        this.basedOnIdValue = undefined;
        this.nextIdValue = undefined;
        this.linkIdValue = undefined;
        this.uiPriorityValue = undefined;
        this.autoRedefineValue = undefined;
        this.hiddenValue = undefined;
        this.semiHiddenValue = undefined;
        this.unhideWhenUsedValue = undefined;
        this.qFormatValue = undefined;
        this.lockedValue = undefined;
        this.extraAttributesValue = [];
        this.opaqueChildrenValue = [];
        this.ownerValue = undefined;
        this.attachedValue = false;
        this.suppressDirty = false;
        this.characterFormatValue = new CharacterFormat(this);
    }

    // ---- Identity ----

    /**
     * Stable OOXML style identity (`w:style/@w:styleId`).
     *
     *
     * @private
     */
    get styleId(): string {
        return this.styleIdValue;
    }

    /**
     * Gets the style type, when present.
     *
     * @public
     */
    get type(): DocxStyleType | undefined {
        return this.typeValue;
    }

    /**
     * Gets a value indicating whether this is the default style of its type.
     *
     * @public
     */
    get isDefault(): boolean | undefined {
        return this.defaultValue;
    }

    /**
     * Gets the customer-defined style flag.
     *
     * @public
     */
    get customStyle(): boolean | undefined {
        return this.customStyleValue;
    }

    /**
     * Sets whether the style is user-defined (`w:style/@w:customStyle`). A built-in style is marked `false`.
     *
     * @param {boolean} value - True for a user-defined style.
     * @returns {void}
     * @private
     */
    _setCustomStyle(value: boolean): void {
        this.customStyleValue = value ? true : undefined;
    }

    /**
     * Adds a child element of `w:style` that the style does not model (for example `w:personal` or `w:rsid`).
     *
     * @param {OpenXmlElement} element - The element.
     * @returns {void}
     * @private
     */
    _addOpaqueChild(element: OpenXmlElement): void {
        this.opaqueChildrenValue = [...this.opaqueChildrenValue, element];
    }

    /**
     * Gets or sets the display name.
     *
     * @public
     */
    get name(): string | undefined {
        return this.nameValue;
    }
    set name(value: string | undefined) {
        this.ensureAttached();
        this.nameValue = value;
        this.markDirty();
    }

    /**
     * Gets the character formatting of the style.
     *
     * @public
     */
    get characterFormat(): CharacterFormat {
        return this.characterFormatValue;
    }

    /**
     * Owning collection infrastructure, when attached.
     *
     * @private
     */
    get owner(): StyleOwner | undefined {
        return this.ownerValue;
    }

    /**
     * Whether this style is attached to a document styles collection.
     *
     * @private
     */
    get isAttached(): boolean {
        return this.attachedValue && this.ownerValue !== undefined;
    }

    // ---- Base style (Option A) ----

    /**
     * Raw `w:basedOn/@w:val` (may be unresolved).
     *
     * @private
     */
    get basedOnId(): string | undefined {
        return this.basedOnIdValue;
    }

    /**
     * Gets the resolved base style of the same public kind, when present and attached.
     *
     * @public
     */
    get baseStyle(): Style | undefined {
        if (this.basedOnIdValue === undefined || this.basedOnIdValue.length === 0) {
            return undefined;
        }
        if (this.ownerValue === undefined) {
            return undefined;
        }
        const resolved: Style = this.ownerValue.lookupStyle(this.basedOnIdValue);
        if (resolved === undefined) {
            return undefined;
        }
        if (this.typeValue !== undefined && resolved.type !== undefined && resolved.type !== this.typeValue) {
            return undefined;
        }
        return resolved;
    }

    /**
     * Set base style by instance or style id (same-type, same-document).
     *
     * Pass `undefined` to clear the relationship.
     *
     * @returns {void}
     * @param {Style | string | undefined} styleOrId - Specifies the style or id.
     * @public
     */
    applyBaseStyle(styleOrId: Style | string | undefined): void {
        this.ensureAttached();
        if (styleOrId === undefined) {
            this.basedOnIdValue = undefined;
            this.markDirty();
            return;
        }
        let target: Style | undefined;
        if (typeof styleOrId === 'string') {
            if (styleOrId.length === 0) {
                throw new InvalidArgumentError('Base style id must not be empty');
            }
            if (this.ownerValue === undefined) {
                throw new DetachedObjectError('Cannot resolve base style on a detached style');
            }
            target = this.ownerValue.lookupStyle(styleOrId);
            if (target === undefined) {
                // Preserve raw id (dangling basedOn is valid OOXML).
                this.basedOnIdValue = styleOrId;
                this.markDirty();
                return;
            }
        } else {
            target = styleOrId;
        }
        if (target === this) {
            throw new DocxError('styles/circular-based-on', `Style "${this.styleIdValue}" cannot be based on itself`);
        }
        if (!target.isAttached || target.owner !== this.ownerValue) {
            throw new DocxError('argument/invalid', 'Base style must belong to the same document styles collection');
        }
        if (this.typeValue !== undefined && target.type !== undefined && target.type !== this.typeValue) {
            throw new DocxError(
                'styles/invalid-based-on',
                `Style "${this.styleIdValue}" basedOn "${target.styleId}" is a ${String(target.type)} style; expected ${this.typeValue}`
            );
        }
        // Indirect cycle: walk target's chain.
        let cursor: Style | undefined = target;
        const seen: Set<string> = new Set<string>();
        seen.add(this.styleIdValue);
        while (cursor !== undefined) {
            if (seen.has(cursor.styleId)) {
                throw new DocxError(
                    'styles/circular-based-on',
                    `Circular basedOn relationship on style "${this.styleIdValue}"`
                );
            }
            seen.add(cursor.styleId);
            const nextId: string = cursor.basedOnId;
            if (nextId === undefined || this.ownerValue === undefined) {
                break;
            }
            cursor = this.ownerValue.lookupStyle(nextId);
        }
        this.basedOnIdValue = target.styleId;
        this.markDirty();
    }

    // ---- Other metadata (public where useful) ----

    /**
     * `w:next/@w:val`.
     *
     * @private
     */
    get nextStyleId(): string | undefined {
        return this.nextIdValue;
    }
    set nextStyleId(value: string | undefined) {
        this.ensureAttached();
        this.nextIdValue = value;
        this.markDirty();
    }

    /**
     * `w:link/@w:val`.
     *
     * @private
     */
    get linkStyleId(): string | undefined {
        return this.linkIdValue;
    }
    set linkStyleId(value: string | undefined) {
        this.ensureAttached();
        this.linkIdValue = value;
        this.markDirty();
    }

    /**
     * Gets or sets the priority that determines the order in which the style is displayed in the style list.
     *
     * @public
     */
    get uiPriority(): number | undefined {
        return this.uiPriorityValue;
    }
    set uiPriority(value: number | undefined) {
        this.ensureAttached();
        this.uiPriorityValue = value;
        this.markDirty();
    }

    /**
     * Gets or sets a value indicating whether the style is shown in the quick style gallery.
     *
     * @public
     */
    get isQuickStyle(): boolean | undefined {
        return this.qFormatValue;
    }
    set isQuickStyle(value: boolean | undefined) {
        this.ensureAttached();
        this.qFormatValue = value;
        this.markDirty();
    }

    /**
     * Gets or sets a value indicating whether the style is hidden from the style list until it is used.
     *
     * @public
     */
    get isSemiHidden(): boolean | undefined {
        return this.semiHiddenValue;
    }
    set isSemiHidden(value: boolean | undefined) {
        this.ensureAttached();
        this.semiHiddenValue = value;
        this.markDirty();
    }

    // ---- Host ----

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    notifyCharacterFormatMutation(): void {
        this.ensureAttached();
        this.markDirty();
    }

    // ---- Lifecycle ----

    /**
     * Attach to a document styles owner. Idempotent when already attached to the same owner.
     *
     * @param {StyleOwner} owner - The owner.
     * @returns {void} Nothing is returned.
     * @private
     */
    attach(owner: StyleOwner): void {
        if (this.attachedValue && this.ownerValue === owner) {
            return;
        }
        if (this.attachedValue && this.ownerValue !== undefined && this.ownerValue !== owner) {
            throw new DocxError('argument/invalid', `Style "${this.styleIdValue}" is already owned by another document`);
        }
        this.ownerValue = owner;
        this.attachedValue = true;
    }

    /**
     * Detach from the owning collection. Further mutations throw {@link DetachedObjectError}.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    detach(): void {
        this.attachedValue = false;
        this.ownerValue = undefined;
    }

    /**
     * Removes the style from the document.
     *
     * After removal, the style is detached, and calling this method again throws a {@link DetachedObjectError}.
     *
     * @returns {void}
     * @public
     */
    remove(): void {
        this.ensureAttached();
        const owner: StyleOwner = this.ownerValue;
        if (owner === undefined) {
            throw new DetachedObjectError(`Style "${this.styleIdValue}" is detached from its document`);
        }
        // StyleOwner is the lookup/dirty surface; collection owns private remove.
        const collection: StyleOwner & { remove?(styleOrId: string | Style): boolean } = owner as StyleOwner & {
            remove?(styleOrId: Style | string): boolean;
        };
        if (typeof collection.remove !== 'function') {
            throw new InvalidArgumentError(`Style "${this.styleIdValue}" owner does not support removal`);
        }
        collection.remove(this);
    }

    /**
     * Clear basedOn / next / link edges that point at `removedStyleId`.
     * Used by StyleCollection.remove (no dirty — caller marks once).
     *
     * @param {string} removedStyleId - The removed style id.
     * @returns {void} Nothing is returned.
     * @private
     */
    clearReferencesToStyleId(removedStyleId: string): void {
        if (this.basedOnIdValue === removedStyleId) {
            this.basedOnIdValue = undefined;
        }
        if (this.nextIdValue === removedStyleId) {
            this.nextIdValue = undefined;
        }
        if (this.linkIdValue === removedStyleId) {
            this.linkIdValue = undefined;
        }
    }

    /**
     * Hydrate modeled fields and format facades from a parsed {@link DocxStyle}
     * without marking dirty or running authoring exclusivity.
     *
     * @param {DocxStyle} source - The source.
     * @returns {void} Nothing is returned.
     * @private
     */
    hydrateFromDocxStyle(source: DocxStyle): void {
        this.suppressDirty = true;
        try {
            const shell: OpenXmlElement = source.serialize();
            const children: ReadonlyArray<OpenXmlElement> = elementChildren(shell);
            this.nameValue = readStringVal(children, 'name');
            this.aliasesValue = readStringVal(children, 'aliases');
            this.basedOnIdValue = readStringVal(children, 'basedOn');
            this.nextIdValue = readStringVal(children, 'next');
            this.linkIdValue = readStringVal(children, 'link');
            this.uiPriorityValue = parseDecimalChild(firstWmlChild(children, 'uiPriority'));
            this.autoRedefineValue = readOnOffChild(children, 'autoRedefine');
            this.hiddenValue = readOnOffChild(children, 'hidden');
            this.semiHiddenValue = readOnOffChild(children, 'semiHidden');
            this.unhideWhenUsedValue = readOnOffChild(children, 'unhideWhenUsed');
            this.qFormatValue = readOnOffChild(children, 'qFormat');
            this.lockedValue = readOnOffChild(children, 'locked');
            this.customStyleValue = source.customStyle;

            const rPr: OpenXmlElement = firstWmlChild(children, 'rPr');
            this.characterFormatValue.hydrate(characterSnapshotFromRPr(rPr));

            const pPr: OpenXmlElement = firstWmlChild(children, 'pPr');
            this.hydrateParagraphFormat(paragraphSnapshotFromPPr(pPr));
            // The paragraph format does not model `w:numPr`; keep the style's list link so it is written back.
            this.styleNumPr = pPr === undefined ? undefined : firstWmlChild(elementChildren(pPr), 'numPr');

            const opaque: OpenXmlElement[] = [];
            for (const child of children) {
                if (child === undefined) {
                    continue;
                }
                if (isWml(child, child.localName)) {
                    if (MODELED_META_NAMES.has(child.localName)) {
                        continue;
                    }
                    if (child.localName === 'pPr' || child.localName === 'rPr') {
                        continue;
                    }
                }
                opaque.push(child);
            }
            this.opaqueChildrenValue = opaque;

            // Extra attributes from the style element (unknown attrs).
            const knownAttr: Set<string> = new Set(['styleId', 'type', 'default', 'customStyle']);
            this.extraAttributesValue = shell.attributes.filter((a: OpenXmlAttribute) => {
                return !(knownAttr.has(a.localName) && (a.namespaceUri === WML || a.namespaceUri === ''));
            });
        } finally {
            this.suppressDirty = false;
        }
    }

    /**
     * Subclasses with paragraph format hydrate here; default no-op.
     *
     * @param {ParagraphFormatSnapshot} _snapshot - The  snapshot.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected hydrateParagraphFormat(_snapshot: ParagraphFormatSnapshot): void {
    // CharacterStyle / OpaqueStyle without PF: ignore pPr snapshot (Opaque may override).
    }

    /**
     * Subclasses contribute `w:pPr` during serialize.
     *
     * @param {OpenXmlChild[]} _out - The  out.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected serializeParagraphProperties(_out: OpenXmlChild[]): void {
    // default none
    }

    /**
     * Serialize this live style to a `w:style` element.
     *
     * @returns {OpenXmlElement} The result.
     * @private
     */
    serialize(): OpenXmlElement {
        const attributes: OpenXmlAttribute[] = [];
        if (this.typeValue !== undefined) {
            attributes.push(wmlAttr('type', this.typeValue));
        }
        attributes.push(wmlAttr('styleId', this.styleIdValue));
        if (this.defaultValue !== undefined) {
            attributes.push(wmlAttr('default', this.defaultValue ? '1' : '0'));
        }
        if (this.customStyleValue !== undefined) {
            attributes.push(wmlAttr('customStyle', this.customStyleValue ? '1' : '0'));
        }
        for (const attribute of this.extraAttributesValue) {
            attributes.push(attribute);
        }

        const out: OpenXmlChild[] = [];
        const nameVal: string = this.nameValue != null ? this.nameValue : this.styleIdValue;
        out.push(wmlElement('name', { attributes: [wmlAttr('val', nameVal)] }));
        if (this.aliasesValue !== undefined) {
            out.push(wmlElement('aliases', { attributes: [wmlAttr('val', this.aliasesValue)] }));
        }
        if (this.basedOnIdValue !== undefined) {
            out.push(wmlElement('basedOn', { attributes: [wmlAttr('val', this.basedOnIdValue)] }));
        }
        if (this.nextIdValue !== undefined) {
            out.push(wmlElement('next', { attributes: [wmlAttr('val', this.nextIdValue)] }));
        }
        if (this.linkIdValue !== undefined) {
            out.push(wmlElement('link', { attributes: [wmlAttr('val', this.linkIdValue)] }));
        }
        pushOnOff(out, 'autoRedefine', this.autoRedefineValue);
        pushOnOff(out, 'hidden', this.hiddenValue);
        if (this.uiPriorityValue !== undefined) {
            out.push(wmlElement('uiPriority', { attributes: [wmlAttr('val', String(this.uiPriorityValue))] }));
        }
        pushOnOff(out, 'semiHidden', this.semiHiddenValue);
        pushOnOff(out, 'unhideWhenUsed', this.unhideWhenUsedValue);
        pushOnOff(out, 'qFormat', this.qFormatValue);
        pushOnOff(out, 'locked', this.lockedValue);

        // Opaque children (tblPr, tblStylePr, personal*, rsid, …) before pPr/rPr
        // keeps table style structure intact; modeled pPr/rPr append after.
        for (const element of this.opaqueChildrenValue) {
            out.push(element);
        }

        this.serializeParagraphProperties(out);

        const rPrChildren: OpenXmlElement[] = this.characterFormatValue.buildRPrChildren();
        // Style-level rPr must not emit nested rStyle (styleIdValue on CF).
        const filteredRPr: OpenXmlElement[] = [];
        for (const child of rPrChildren) {
            if (isWml(child, 'rStyle')) {
                continue;
            }
            filteredRPr.push(child);
        }
        if (filteredRPr.length > 0) {
            out.push(wmlElement('rPr', { children: filteredRPr }));
        }

        return wmlElement('style', { attributes, children: out });
    }

    /**
     * Character-format snapshot for the effective-format resolver.
     *
     * @returns {CharacterFormatSnapshot} The result.
     * @private
     */
    characterFormatSnapshot(): CharacterFormatSnapshot {
        return this.characterFormatValue.snapshot();
    }

    /**
     * Project this live style to a temporary DocxStyle shell (resolver / TableStyle).
     *
     * @returns {DocxStyle} The result.
     * @private
     */
    toDocxStyle(): DocxStyle {
        const parsed: DocxStyle = parseDocxStyle(this.serialize());
        if (parsed !== undefined) {
            return parsed;
        }
        return new DocxStyle(
            this.styleIdValue,
            this.typeValue,
            this.defaultValue,
            this.customStyleValue,
            elementChildren(this.serialize()).slice()
        );
    }

    /**
     * Creates a detached, independent copy of this style (same style id, name, base/next/link
     * references, formatting and preserved markup). The copy is not attached to any document.
     *
     * @returns {Style} The copy.
     * @public
     */
    abstract clone(): Style;

    /**
     * Replace live fields from a DocxStyle shell (TableStyle mutation path).
     * Does not require attach; used while the style remains document-owned.
     *
     * @param {DocxStyle} shell - The shell.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceShell(shell: DocxStyle): void {
        if (shell.styleId !== this.styleIdValue) {
            throw new DocxError(
                'argument/invalid',
                `Cannot replace style shell: styleId "${shell.styleId}" does not match "${this.styleIdValue}"`
            );
        }
        this.hydrateFromDocxStyle(shell);
        this.markDirty();
    }

    /**
     * Normalized display name for catalog lookup.
     *
     * @returns {string} The result.
     * @private
     */
    normalizedName(): string {
        const n: string = this.nameValue;
        if (n !== undefined && n.length > 0) {
            return normalizeStyleName(n);
        }
        return normalizeStyleName(this.styleIdValue);
    }

    /**
     * Opaque children retained for package fidelity (table props, conditionals, …).
     *
     * @returns {OpenXmlElement[]} The result.
     * @private
     */
    protected getOpaqueChildren(): OpenXmlElement[] {
        return this.opaqueChildrenValue;
    }

    /**
     * Replace opaque children (TableStyle base props / tblStylePr).
     *
     * @param {OpenXmlElement[]} children - The children.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected setOpaqueChildren(children: OpenXmlElement[]): void {
        this.opaqueChildrenValue = children.slice();
        this.markDirty();
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    protected ensureAttached(): void {
        if (!this.attachedValue || this.ownerValue === undefined) {
            throw new DetachedObjectError(`Style "${this.styleIdValue}" is detached from its document`);
        }
    }

    /**
     * Records that the formatting of the style was replaced as a whole, so that the styles are written again.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    formattingReplaced(): void {
        this.markDirty();
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    protected markDirty(): void {
        if (this.suppressDirty) {
            return;
        }
        if (this.ownerValue !== undefined) {
            this.ownerValue.markStylesDirty();
        }
    }

    /**
     * Set metadata used when creating a minimal / seed style (no dirty).
     *
     * @param {string | undefined} name - The name.
     * @param {string | undefined} basedOnId - The based on id.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected seedIdentity(name: string | undefined, basedOnId: string | undefined): void {
        this.suppressDirty = true;
        try {
            this.nameValue = name;
            this.basedOnIdValue = basedOnId;
        } finally {
            this.suppressDirty = false;
        }
    }

    /**
     * Hydrate CF from snapshot without dirty (catalog / seed).
     *
     * @param {CharacterFormatSnapshot} snapshot - The snapshot.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected hydrateCharacterSnapshot(snapshot: CharacterFormatSnapshot): void {
        this.suppressDirty = true;
        try {
            this.characterFormatValue.hydrate(snapshot);
        } finally {
            this.suppressDirty = false;
        }
    }

    /**
     * Internal write of basedOn id during hydrate/seed (no dirty, no attach check).
     *
     * @param {string | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @private
     */
    setBasedOnIdInternal(value: string | undefined): void {
        this.basedOnIdValue = value;
    }

    /**
     * Internal next/link/ui flags during hydrate/seed.
     *
     * @param {Object} meta - The meta.
     * @returns {void} Nothing is returned.
     * @private
     */
    setMetaInternal(meta: {
        nextId?: string;
        linkId?: string;
        uiPriority?: number;
        semiHidden?: boolean;
        unhideWhenUsed?: boolean;
        qFormat?: boolean;
        aliases?: string;
        autoRedefine?: boolean;
        hidden?: boolean;
        locked?: boolean;
    }): void {
        if (meta.nextId !== undefined) {
            this.nextIdValue = meta.nextId;
        }
        if (meta.linkId !== undefined) {
            this.linkIdValue = meta.linkId;
        }
        if (meta.uiPriority !== undefined) {
            this.uiPriorityValue = meta.uiPriority;
        }
        if (meta.semiHidden !== undefined) {
            this.semiHiddenValue = meta.semiHidden;
        }
        if (meta.unhideWhenUsed !== undefined) {
            this.unhideWhenUsedValue = meta.unhideWhenUsed;
        }
        if (meta.qFormat !== undefined) {
            this.qFormatValue = meta.qFormat;
        }
        if (meta.aliases !== undefined) {
            this.aliasesValue = meta.aliases;
        }
        if (meta.autoRedefine !== undefined) {
            this.autoRedefineValue = meta.autoRedefine;
        }
        if (meta.hidden !== undefined) {
            this.hiddenValue = meta.hidden;
        }
        if (meta.locked !== undefined) {
            this.lockedValue = meta.locked;
        }
    }

    /**
     * @private
     */
    get nextIdInternal(): string | undefined {
        return this.nextIdValue;
    }

    /**
     * @private
     */
    get linkIdInternal(): string | undefined {
        return this.linkIdValue;
    }
}

// ---------------------------------------------------------------------------
// ParagraphStyle
// ---------------------------------------------------------------------------

/**
 * Paragraph style with paragraph and character format facades.
 *
 * @public
 */
export class ParagraphStyle extends Style implements ParagraphFormatHost {
    private readonly paragraphFormatValue: ParagraphFormat;
    private listFormatValue: StyleListFormat | undefined;

    /**
     * @param {string} styleId - The style id.
     * @param {boolean | undefined} defaultFlag - The default flag.
     * @param {boolean | undefined} customStyle - The custom style.
     * @private
     */
    constructor(
        styleId: string,
        defaultFlag?: boolean | undefined,
        /**
         * Gets or sets the custom style.
         */
        customStyle?: boolean | undefined
    ) {
        super(styleId, 'paragraph', defaultFlag, customStyle);
        this.paragraphFormatValue = new ParagraphFormat(this);
    }

    /**
     * Gets the paragraph formatting of the style.
     *
     * @public
     */
    get paragraphFormat(): ParagraphFormat {
        return this.paragraphFormatValue;
    }

    /**
     * Gets the list formatting (`w:pPr/w:numPr`) of the style. Matches .NET `WParagraphStyle.ListFormat`.
     * Values missing on this style are inherited from the base style chain; assignments are stored on this style.
     *
     * @public
     */
    get listFormat(): StyleListFormat {
        if (this.listFormatValue === undefined) {
            this.listFormatValue = new StyleListFormat(this);
        }
        return this.listFormatValue;
    }

    /**
     * @returns {OpenXmlElement | undefined} The style's own `w:numPr`.
     * @private
     */
    readStyleNumPr(): OpenXmlElement | undefined {
        return this.styleNumPr;
    }

    /**
     * @param {OpenXmlElement | undefined} value - The new `w:numPr` (undefined removes it).
     * @returns {void} Nothing is returned.
     * @private
     */
    writeStyleNumPr(value: OpenXmlElement | undefined): void {
        this.ensureAttached();
        this.styleNumPr = value;
        this.markDirty();
    }

    /**
     * Links the style to a list (`w:pPr/w:numPr`).
     *
     * @param {number} numId - The numbering instance id.
     * @param {number} level - The zero-based list level.
     * @returns {void} Nothing is returned.
     * @private
     */
    _setListLink(numId: number, level: number): void {
        this.styleNumPr = wmlElement('numPr', {
            children: [
                wmlElement('ilvl', { attributes: [wmlAttr('val', String(level))] }),
                wmlElement('numId', { attributes: [wmlAttr('val', String(numId))] })
            ]
        });
        this.markDirty();
    }

    /**
     * Gets the resolved paragraph base style, when present.
     *
     * @public
     */
    get baseParagraphStyle(): ParagraphStyle | undefined {
        const base: Style = this.baseStyle;
        if (base instanceof ParagraphStyle) {
            return base;
        }
        return undefined;
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    notifyParagraphFormatMutation(): void {
        this.ensureAttached();
        this.markDirty();
    }

    /**
     * @param {ParagraphFormatSnapshot} snapshot - The snapshot.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected hydrateParagraphFormat(snapshot: ParagraphFormatSnapshot): void {
    // Called only from Style.hydrateFromDocxStyle (suppressDirty already true).
    // hydrate() does not notify the host.
        this.paragraphFormatValue.hydrate(snapshot);
    }

    /**
     * @param {OpenXmlChild[]} out - The out.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected serializeParagraphProperties(out: OpenXmlChild[]): void {
        const children: OpenXmlElement[] = this.paragraphFormatValue.buildPPrChildren({ numPr: this.styleNumPr });
        if (children.length > 0) {
            out.push(wmlElement('pPr', { children }));
        }
    }

    /**
     * @returns {ParagraphFormatSnapshot} The result.
     * @private
     */
    paragraphFormatSnapshot(): ParagraphFormatSnapshot {
        return this.paragraphFormatValue.snapshot();
    }

    /**
     * Create a minimal paragraph style (ensure / authoring).
     *
     * @param {string} styleId - The style id.
     * @returns {ParagraphStyle} The result.
     * @private
     */
    static createMinimal(styleId: string): ParagraphStyle {
        const style: ParagraphStyle = new ParagraphStyle(styleId, undefined, true);
        style.seedIdentity(styleId, undefined);
        return style;
    }

    /**
     * Creates a detached, independent copy of this style.
     *
     * @returns {ParagraphStyle} The copy.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let style: ParagraphStyle = document.styles.addParagraphStyle('MyStyle');
     * let clonedStyle: ParagraphStyle = style.clone();
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): ParagraphStyle {
        const copy: ParagraphStyle = new ParagraphStyle(this.styleId, this.isDefault, this.customStyle);
        copy.hydrateFromDocxStyle(this.toDocxStyle());
        return copy;
    }

    /**
     * Hydrate a paragraph style from a parsed DocxStyle shell.
     *
     * @param {DocxStyle} source - The source.
     * @returns {ParagraphStyle} The result.
     * @private
     */
    static fromDocxStyle(source: DocxStyle): ParagraphStyle {
        const style: ParagraphStyle = new ParagraphStyle(source.styleId, source.default, source.customStyle);
        style.hydrateFromDocxStyle(source);
        return style;
    }
}

/**
 * List formatting of a {@link ParagraphStyle} (`w:numPr` in the style's `w:pPr`).
 *
 * Reads walk the base style chain (a value missing on the style is inherited); writes always target the style.
 *
 * @public
 */
export class StyleListFormat {
    private readonly owner: ParagraphStyle;

    /**
     * @param {ParagraphStyle} owner - The owning style.
     * @private
     */
    constructor(owner: ParagraphStyle) {
        this.owner = owner;
    }

    private static readValue(style: ParagraphStyle, localName: string): number | undefined {
        const numPr: OpenXmlElement = style.readStyleNumPr();
        if (numPr === undefined) {
            return undefined;
        }
        const child: OpenXmlElement = firstWmlChild(elementChildren(numPr), localName);
        if (child === undefined) {
            return undefined;
        }
        const raw: string = wValAttribute(child);
        const parsed: number = raw === undefined ? NaN : parseInt(raw, 10);
        return Number.isFinite(parsed) ? parsed : undefined;
    }

    private inherited(localName: string): number | undefined {
        const seen: Set<ParagraphStyle> = new Set<ParagraphStyle>();
        let style: ParagraphStyle | undefined = this.owner;
        while (style !== undefined && !seen.has(style)) {
            seen.add(style);
            const value: number = StyleListFormat.readValue(style, localName);
            if (value !== undefined) {
                return value;
            }
            style = style.baseParagraphStyle;
        }
        return undefined;
    }

    private write(numId: number | undefined, ilvl: number | undefined): void {
        if (numId === undefined && ilvl === undefined) {
            this.owner.writeStyleNumPr(undefined);
            return;
        }
        const children: OpenXmlElement[] = [];
        if (ilvl !== undefined) {
            children.push(wmlElement('ilvl', { attributes: [wmlAttr('val', String(ilvl))] }));
        }
        if (numId !== undefined) {
            children.push(wmlElement('numId', { attributes: [wmlAttr('val', String(numId))] }));
        }
        this.owner.writeStyleNumPr(wmlElement('numPr', { children }));
    }

    /**
     * Gets or sets the numbering instance id (`w:numId`) of the style; `undefined` means no list. Inherited from
     * the base style chain when this style does not set it. `0` (Word's "no list") reads as no list.
     *
     * @throws RangeError when the value is not a non-negative integer.
     */
    get listId(): number | undefined {
        const value: number = this.inherited('numId');
        return value === undefined || value === 0 ? undefined : value;
    }
    set listId(value: number | undefined) {
        if (value !== undefined && (!Number.isInteger(value) || value < 0)) {
            throw new RangeError('listId must be a non-negative integer or undefined');
        }
        this.write(value, StyleListFormat.readValue(this.owner, 'ilvl'));
    }

    /**
     * Gets or sets the zero-based list level (`w:ilvl`) of the style. Inherited from the base style chain; the
     * default level is 0 when the style is in a list.
     *
     * @throws RangeError when the value is not an integer from 0 through 8.
     */
    get listLevelNumber(): number {
        const value: number = this.inherited('ilvl');
        return value === undefined ? 0 : value;
    }
    set listLevelNumber(value: number) {
        if (!Number.isInteger(value) || value < 0 || value > 8) {
            throw new RangeError('listLevelNumber must be an integer from 0 through 8');
        }
        this.write(StyleListFormat.readValue(this.owner, 'numId'), value);
    }

    /**
     * Gets a value indicating whether the style (or the nearest base style that sets `w:numId`) explicitly removes the
     * list with `w:numId` 0. `listId` reads as `undefined` in that case, the same as a style without numbering.
     */
    get isNoList(): boolean {
        return this.inherited('numId') === 0;
    }

    /**
     * Gets a value indicating whether the style (or a base style) is part of a list.
     */
    get isList(): boolean {
        return this.listId !== undefined;
    }

    /**
     * Removes the list link of this style (`w:numPr`).
     *
     * @returns {void} Nothing is returned.
     */
    removeList(): void {
        this.write(undefined, undefined);
    }
}

// ---------------------------------------------------------------------------
// CharacterStyle
// ---------------------------------------------------------------------------

/**
 * Represents a character style that defines the character formatting applied to text.
 *
 * @public
 */
export class CharacterStyle extends Style {
    /**
     * @param {string} styleId - The style id.
     * @param {boolean | undefined} defaultFlag - The default flag.
     * @param {boolean | undefined} customStyle - The custom style.
     * @private
     */
    constructor(
        styleId: string,
        defaultFlag?: boolean | undefined,
        /**
         * Gets or sets the custom style.
         */
        customStyle?: boolean | undefined
    ) {
        super(styleId, 'character', defaultFlag, customStyle);
    }

    /**
     * Gets the resolved character base style, when present.
     *
     * @public
     */
    get baseCharacterStyle(): CharacterStyle | undefined {
        const base: Style = this.baseStyle;
        if (base instanceof CharacterStyle) {
            return base;
        }
        return undefined;
    }

    /**
     * Create a minimal character style (ensure / authoring).
     *
     * @param {string} styleId - The style id.
     * @returns {CharacterStyle} The result.
     * @private
     */
    static createMinimal(styleId: string): CharacterStyle {
        const style: CharacterStyle = new CharacterStyle(styleId, undefined, true);
        style.seedIdentity(styleId, undefined);
        return style;
    }

    /**
     * Creates a detached, independent copy of this style.
     *
     * @returns {CharacterStyle} The copy.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let style: CharacterStyle = document.styles.addCharacterStyle('MyCharStyle');
     * let clonedStyle: CharacterStyle = style.clone();
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): CharacterStyle {
        const copy: CharacterStyle = new CharacterStyle(this.styleId, this.isDefault, this.customStyle);
        copy.hydrateFromDocxStyle(this.toDocxStyle());
        return copy;
    }

    /**
     * Hydrate a character style from a parsed DocxStyle shell.
     *
     * @param {DocxStyle} source - The source.
     * @returns {CharacterStyle} The result.
     * @private
     */
    static fromDocxStyle(source: DocxStyle): CharacterStyle {
        const style: CharacterStyle = new CharacterStyle(source.styleId, source.default, source.customStyle);
        style.hydrateFromDocxStyle(source);
        return style;
    }
}

// ---------------------------------------------------------------------------
// OpaqueStyle (table / numbering / unknown) — not a public API type
// ---------------------------------------------------------------------------

/**
 * Non-paragraph, non-character style retained for package fidelity.
 * Not part of the public Styles DOM surface.
 *
 * @private
 */
export class OpaqueStyle extends Style {
    private paragraphFormatValue: ParagraphFormat | undefined;

    /**
     * @param {string} styleId - The style id.
     * @param {DocxStyleType | undefined} type - The type.
     * @param {boolean | undefined} defaultFlag - The default flag.
     * @param {boolean | undefined} customStyle - The custom style.
     * @private
     */
    constructor(
        styleId: string,
        type: DocxStyleType | undefined,
        defaultFlag: boolean | undefined,
        customStyle: boolean | undefined
    ) {
        super(styleId, type, defaultFlag, customStyle);
    }

    /**
     * Links a numbering style to its list (`w:pPr/w:numPr/w:numId`).
     *
     * @param {number} numId - The numbering instance id.
     * @returns {void} Nothing is returned.
     * @private
     */
    _setNumberingLink(numId: number): void {
        this.styleNumPr = wmlElement('numPr', {
            children: [wmlElement('numId', { attributes: [wmlAttr('val', String(numId))] })]
        });
        this.markDirty();
    }

    /**
     * @param {ParagraphFormatSnapshot} snapshot - The snapshot.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected hydrateParagraphFormat(snapshot: ParagraphFormatSnapshot): void {
        if (this.paragraphFormatValue === undefined) {
            // Lazy PF only when pPr present — OpaqueStyle implements host inline.
            this.paragraphFormatValue = new ParagraphFormat({
                notifyParagraphFormatMutation: (): void => {
                    this.ensureAttached();
                    this.markDirty();
                }
            });
        }
        this.paragraphFormatValue.hydrate(snapshot);
    }

    /**
     * @param {OpenXmlChild[]} out - The out.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected serializeParagraphProperties(out: OpenXmlChild[]): void {
        if (this.paragraphFormatValue === undefined) {
            if (this.styleNumPr !== undefined) {
                out.push(wmlElement('pPr', { children: [this.styleNumPr] }));
            }
            return;
        }
        const children: OpenXmlElement[] = this.paragraphFormatValue.buildPPrChildren({ numPr: this.styleNumPr });
        if (children.length > 0) {
            out.push(wmlElement('pPr', { children }));
        }
    }

    /**
     * Creates a detached, independent copy of this style.
     *
     * @returns {OpaqueStyle} The copy.
     * @public
     */
    clone(): OpaqueStyle {
        const copy: OpaqueStyle = new OpaqueStyle(this.styleId, this.type, this.isDefault, this.customStyle);
        copy.hydrateFromDocxStyle(this.toDocxStyle());
        return copy;
    }

    /**
     * @param {DocxStyle} source - The source.
     * @returns {OpaqueStyle} The result.
     * @private
     */
    static fromDocxStyle(source: DocxStyle): OpaqueStyle {
        const style: OpaqueStyle = new OpaqueStyle(source.styleId, source.type, source.default, source.customStyle);
        style.hydrateFromDocxStyle(source);
        return style;
    }
}

// ---------------------------------------------------------------------------
// Factories
// ---------------------------------------------------------------------------

/**
 * Build a live Style from a temporary {@link DocxStyle} parse/catalog shell.
 * Does not attach; caller attaches via the collection.
 * Table styles are created as {@link OpaqueStyle} here — the collection upgrades
 * `type === 'table'` shells to {@link TableStyle}.
 *
 * @param {DocxStyle} source - The source.
 * @returns {Style} The result.
 * @private
 */
export function createStyleFromDocxStyle(source: DocxStyle): Style {
    if (source.type === 'paragraph') {
        return ParagraphStyle.fromDocxStyle(source);
    }
    if (source.type === 'character') {
        return CharacterStyle.fromDocxStyle(source);
    }
    return OpaqueStyle.fromDocxStyle(source);
}

/**
 * Alias for {@link createStyleFromDocxStyle} (legacy shell projection name).
 *
 * @param {DocxStyle} shell - The shell.
 * @returns {Style} The result.
 * @private
 */
export function styleFromDocxShell(shell: DocxStyle): Style {
    return createStyleFromDocxStyle(shell);
}

/**
 * Minimal paragraph or character style for ensure / pending materialize.
 *
 * @param {string} styleId - The style id.
 * @param {string | string} type - The type.
 * @returns {Style} The result.
 * @private
 */
export function createMinimalStyle(styleId: string, type: 'paragraph' | 'character'): Style {
    if (type === 'paragraph') {
        return ParagraphStyle.createMinimal(styleId);
    }
    return CharacterStyle.createMinimal(styleId);
}
