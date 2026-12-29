import { DocxError, SecurityError } from '../../core/errors/docx-error';
import { Math } from '../math/math';
import { FeatureId } from '../../core/registry/feature-registry';
import { serializeFeatureRunLeaf, tryParseFeatureRunLeaf, FeatureRunLeafContent } from '../../core/registry/run-leaf-handlers';
import { DEFAULT_RESOURCE_LIMITS } from '../../core/security/limits';
import { OpenXmlAttribute, OpenXmlElement } from '../../core/xml/index';
import { isAlternateContent, isMarkupCompatibilityElement } from '../../core/mc/alternate-content';
import {
    BiDirectionalOverride,
    CharacterFormat,
    CharacterFormatDelta,
    CharacterFormatHost,
    CharacterFormatSnapshot,
    parseCharacterFormat
} from './character-format';
import { FeatureInline } from './feature-inline';
import { FeatureRunLeaf } from './feature-run-leaf';
import { ItemContentRevision, ParagraphItem, ParagraphItemOwner } from './paragraph-item';

export { ParagraphItem, ParagraphItemOwner } from './paragraph-item';
import { EntityType } from './entity-type';
import { TabLeader } from './paragraph-format';
import { elementChildren, isWml, textContent, wmlAttr, wmlElement, xmlSpaceIsPreserve, xmlSpacePreserve } from './wml';


// ---------------------------------------------------------------------------
// Break leaf — ECMA-376-1 §17.3.3.1–2; CT_Br / ST_BrType / ST_BrClear
// ---------------------------------------------------------------------------
/**
 * Specifies the type of a break.
 *
 * @public
 */
export enum BreakType {
    /**
     * Page break. Maps to `w:br` with `@w:type="page"`.
     */
    PageBreak = 'page',
    /**
     * Column break. Maps to `w:br` with `@w:type="column"`.
     */
    ColumnBreak = 'column',
    /**
     * Line break (Shift+Enter / soft break). Maps to a bare `w:br` (type omitted).
     */
    LineBreak = 'line',
    /**
     * Text-wrapping break. Maps to `w:br` with `@w:type="textWrapping"`.
     */
    TextWrappingBreak = 'textWrapping'
}

/**
 * Text-wrapping clear for a line or text-wrapping break (`ST_BrClear`).
 * Internal / parse-serialize only — not part of the public Break API surface.
 *
 * Citation: ECMA-376-1 §17.3.3.2; transitional `wml.xsd` `ST_BrClear`.
 *
 * @private
 */
export enum BreakClearType {
    None = 'none',
    Left = 'left',
    Right = 'right',
    All = 'all'
}

// ---------------------------------------------------------------------------
// Wire group — private shared w:r character format + attributes
// ---------------------------------------------------------------------------
/**
 * Shared identity for paragraph items that serialize inside one physical `w:r`.
 * Owns `w:rPr` ({@link CharacterFormat}) and unmodeled `w:r` attributes.
 *
 * @private
 */
export class WireRunGroup implements CharacterFormatHost {
    private characterFormatField: CharacterFormat | undefined;
    private extraAttributesValue: ReadonlyArray<OpenXmlAttribute>;
    private memberItem: ParagraphItem | undefined;
    constructor(extraAttributes?: ReadonlyArray<OpenXmlAttribute>) {
        this.extraAttributesValue = extraAttributes != null ? extraAttributes : [];
    }
    get characterFormat(): CharacterFormat {
        if (this.characterFormatField === undefined) {
            this.characterFormatField = new CharacterFormat(this);
        }
        return this.characterFormatField;
    }
    get extraAttributes(): ReadonlyArray<OpenXmlAttribute> {
        return this.extraAttributesValue;
    }
    /**
     * Records an item of this group so the run format can reach the owning paragraph for style inheritance.
     *
     * @param {ParagraphItem} item - A member of the group.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindMember(item: ParagraphItem): void {
        this.memberItem = item;
    }
    /**
     * The paragraph that holds the member item, or `undefined` when detached.
     *
     * @returns {Paragraph | undefined} The paragraph.
     * @private
     */
    get ownerParagraph(): ParagraphItem['ownerParagraph'] {
        return this.memberItem !== undefined ? this.memberItem.ownerParagraph : undefined;
    }
    /**
     * Optional inheritance probe used by `hasValueWithParent`: character style, paragraph style chain, document defaults.
     * Overwritten by the styles feature; mirrors the .NET run format whose base format is the paragraph style character
     * format. The run getters stay authored-only, so this is not wired into them.
     *
     * @param {string} _key - The property name.
     * @returns {unknown} The inherited value, or undefined.
     * @private
     */
    resolveInheritedCharacterValue?(_key: string): unknown {
        return undefined;
    }
    setExtraAttributes(attrs: ReadonlyArray<OpenXmlAttribute>): void {
        this.extraAttributesValue = attrs;
    }
    private readonly renderMarkers: Array<{ before: ParagraphItem | undefined; xml: OpenXmlElement }> = [];
    /**
     * Keeps a layout hint of the run (`w:lastRenderedPageBreak`) in its original position without making it a paragraph item.
     *
     * @param {ParagraphItem | undefined} before - The member the marker precedes, or undefined for the end of the run.
     * @param {OpenXmlElement} xml - The marker element.
     * @returns {void} Nothing is returned.
     * @private
     */
    addRenderMarker(before: ParagraphItem | undefined, xml: OpenXmlElement): void {
        this.renderMarkers.push({ before, xml });
    }
    /**
     * Gets the markers that precede a member, or the markers at the end of the run when the member is undefined.
     *
     * @param {ParagraphItem | undefined} member - The member.
     * @returns {OpenXmlElement[]} The marker elements.
     * @private
     */
    renderMarkersBefore(member: ParagraphItem | undefined): OpenXmlElement[] {
        return this.renderMarkers
            .filter((m: { before: ParagraphItem | undefined }) => m.before === member)
            .map((m: { xml: OpenXmlElement }) => m.xml);
    }
    notifyCharacterFormatMutation(): void {
        // Host is paragraph-owned; mutation is gated by the item owner.
    }
    hydrateCharacterFormat(data: CharacterFormatSnapshot): void {
        this.characterFormat.hydrate(data);
    }
    snapshotCharacterFormat(): CharacterFormatSnapshot {
        return this.characterFormat.snapshot();
    }
}

/**
 * Marker on every run-level paragraph item that shares a {@link WireRunGroup}.
 *
 * @private
 */
export interface WireRunMember {
    /**
     * @private
     */
    readonly wireGroup: WireRunGroup;
}

/**
 *  Base for run-level items that share a WireRunGroup + CharacterFormatHost.
 *
 * @private
 */
abstract class WireRunParagraphItem extends ParagraphItem implements CharacterFormatHost, WireRunMember {
    private wireGroupValue: WireRunGroup;
    constructor(wireGroup?: WireRunGroup) {
        super();
        this.wireGroupValue = wireGroup != null ? wireGroup : new WireRunGroup();
        this.wireGroupValue.bindMember(this);
    }
    /**
     * @private
     */
    get wireGroup(): WireRunGroup {
        return this.wireGroupValue;
    }
    /**
     * Character formatting for this item (`w:rPr`), shared with siblings from the same `w:r`.
     *
     * @public
     */
    get characterFormat(): CharacterFormat {
        return this.wireGroupValue.characterFormat;
    }
    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    notifyCharacterFormatMutation(): void {
        this.mutate();
    }
    /**
     * Makes this item a member of an existing wire group (used when a clone keeps the run structure of its source).
     *
     * @param {WireRunGroup} group - The group to join.
     * @returns {void} Nothing is returned.
     * @private
     */
    adoptWireGroup(group: WireRunGroup): void {
        this.wireGroupValue = group;
        group.bindMember(this);
    }
    /**
     * Independent wire group carrying a copy of this item's `w:rPr` and run attributes.
     *
     * @returns {WireRunGroup} The copied group.
     * @private
     */
    protected cloneWireGroup(): WireRunGroup {
        const group: WireRunGroup = new WireRunGroup(this.wireGroupValue.extraAttributes);
        group.hydrateCharacterFormat(this.wireGroupValue.snapshotCharacterFormat());
        return group;
    }
}

// ---------------------------------------------------------------------------
// Concrete paragraph items
// ---------------------------------------------------------------------------

/**
 * Specifies the position a positional tab (`w:ptab`) is measured from.
 *
 * @private
 */
export enum AbsoluteTabRelation {
    /** Relative to the margin. */
    Margin = 0,
    /** Relative to the indent. */
    Indent = 1
}

/**
 * Specifies the alignment of a positional tab (`w:ptab`).
 *
 * @private
 */
export enum AbsoluteTabAlignment {
    /** Left alignment. */
    Left = 0,
    /** Center alignment. */
    Center = 1,
    /** Right alignment. */
    Right = 2
}

/**
 * Positional (absolute) tab in a paragraph (`w:r/w:ptab`).
 *
 * @public
 */
export class AbsoluteTab extends WireRunParagraphItem {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.AbsoluteTab;
    }
    /**
     * Gets the entity type of the item. Always {@link EntityType.AbsoluteTab}.
     *
     * @public
     */
    readonly type: EntityType.AbsoluteTab = EntityType.AbsoluteTab;
    private alignmentValue: AbsoluteTabAlignment;
    private relationValue: AbsoluteTabRelation;
    private tabLeaderValue: TabLeader;
    /**
     * Initializes a new instance of the positional tab. Defaults match .NET: margin, left, no leader.
     *
     * @param {WireRunGroup} wireGroup - The wire group.
     * @private
     */
    constructor(wireGroup?: WireRunGroup) {
        super(wireGroup);
        this.alignmentValue = AbsoluteTabAlignment.Left;
        this.relationValue = AbsoluteTabRelation.Margin;
        this.tabLeaderValue = TabLeader.NoLeader;
    }
    /**
     * Gets or sets the alignment of the positional tab. The default is {@link AbsoluteTabAlignment.Left}.
     *
     * @public
     */
    get alignment(): AbsoluteTabAlignment {
        return this.alignmentValue;
    }
    set alignment(value: AbsoluteTabAlignment) {
        this.mutate();
        this.alignmentValue = value;
    }
    /**
     * Gets or sets what the positional tab is measured from. The default is {@link AbsoluteTabRelation.Margin}.
     *
     * @public
     */
    get relation(): AbsoluteTabRelation {
        return this.relationValue;
    }
    set relation(value: AbsoluteTabRelation) {
        this.mutate();
        this.relationValue = value;
    }
    /**
     * Gets or sets the leader of the positional tab. The default is {@link TabLeader.NoLeader}.
     *
     * @public
     */
    get tabLeader(): TabLeader {
        return this.tabLeaderValue;
    }
    set tabLeader(value: TabLeader) {
        this.mutate();
        this.tabLeaderValue = value;
    }
    /**
     * Sets all three properties without the attachment check (parse and clone only).
     *
     * @param {AbsoluteTabRelation} relation - The relation.
     * @param {AbsoluteTabAlignment} alignment - The alignment.
     * @param {TabLeader} tabLeader - The leader.
     * @returns {void} Nothing is returned.
     * @private
     */
    initialize(relation: AbsoluteTabRelation, alignment: AbsoluteTabAlignment, tabLeader: TabLeader): void {
        this.relationValue = relation;
        this.alignmentValue = alignment;
        this.tabLeaderValue = tabLeader;
    }
    /**
     * Creates a detached copy of this positional tab.
     *
     * @returns {AbsoluteTab} The copy.
     * @public
     */
    clone(): AbsoluteTab {
        const copy: AbsoluteTab = new AbsoluteTab(this.cloneWireGroup());
        copy.initialize(this.relationValue, this.alignmentValue, this.tabLeaderValue);
        return copy;
    }
}

/**
 * Parses `w:ptab` the way .NET does: attribute values are matched case-insensitively and a missing
 * or unknown value keeps the default (margin, left, no leader).
 *
 * @param {OpenXmlElement} child - The ptab element.
 * @param {WireRunGroup} group - The wire group.
 * @returns {AbsoluteTab} The positional tab.
 */
function parseAbsoluteTab(child: OpenXmlElement, group: WireRunGroup): AbsoluteTab {
    let relation: AbsoluteTabRelation = AbsoluteTabRelation.Margin;
    let alignmentValue: AbsoluteTabAlignment = AbsoluteTabAlignment.Left;
    let tabLeader: TabLeader = TabLeader.NoLeader;
    const relativeTo: string | undefined = wmlAttrValLocal(child, 'relativeTo');
    const alignment: string | undefined = wmlAttrValLocal(child, 'alignment');
    const leader: string | undefined = wmlAttrValLocal(child, 'leader');
    switch (relativeTo === undefined ? '' : relativeTo.toLowerCase()) {
    case 'margin':
        relation = AbsoluteTabRelation.Margin;
        break;
    case 'indent':
        relation = AbsoluteTabRelation.Indent;
        break;
    }
    switch (alignment === undefined ? '' : alignment.toLowerCase()) {
    case 'left':
        alignmentValue = AbsoluteTabAlignment.Left;
        break;
    case 'right':
        alignmentValue = AbsoluteTabAlignment.Right;
        break;
    case 'center':
        alignmentValue = AbsoluteTabAlignment.Center;
        break;
    }
    // .NET compares the leader case-sensitively; anything unknown is no leader.
    switch (leader) {
    case 'dot':
        tabLeader = TabLeader.Dot;
        break;
    case 'hyphen':
        tabLeader = TabLeader.Hyphen;
        break;
    case 'underscore':
        tabLeader = TabLeader.Single;
        break;
    case 'heavy':
        tabLeader = TabLeader.Heavy;
        break;
    default:
        tabLeader = TabLeader.NoLeader;
        break;
    }
    const tab: AbsoluteTab = new AbsoluteTab(group);
    tab.initialize(relation, alignmentValue, tabLeader);
    return tab;
}

function serializeAbsoluteTab(item: AbsoluteTab): OpenXmlElement {
    // .NET always writes relativeTo, alignment and leader, in that order.
    let leader: string = 'none';
    switch (item.tabLeader) {
    case TabLeader.Dot:
        leader = 'dot';
        break;
    case TabLeader.Hyphen:
        leader = 'hyphen';
        break;
    case TabLeader.Single:
        leader = 'underscore';
        break;
    case TabLeader.Heavy:
        leader = 'heavy';
        break;
    }
    const alignment: string = item.alignment === AbsoluteTabAlignment.Right
        ? 'right'
        : item.alignment === AbsoluteTabAlignment.Center ? 'center' : 'left';
    return wmlElement('ptab', {
        attributes: [
            wmlAttr('relativeTo', item.relation === AbsoluteTabRelation.Indent ? 'indent' : 'margin'),
            wmlAttr('alignment', alignment),
            wmlAttr('leader', leader)
        ]
    });
}

/**
 * Carriage return in a paragraph (`w:r/w:cr`).
 *
 * @private
 */
export class CarriageReturn extends WireRunParagraphItem {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.Break;
    }
    /**
     * Discriminant for {@link Paragraph.items} / {@link paragraphElementTypeOf}.
     *
     * @public
     */
    readonly type: string = 'carriageReturn';
    /**
     *  @private
     *
     * @param {WireRunGroup} wireGroup - The wire group.
     */
    constructor(wireGroup?: WireRunGroup) {
        super(wireGroup);
    }
    /**
     * Creates a detached copy of this carriage return.
     *
     * @returns {CarriageReturn} The copy.
     * @private
     */
    clone(): CarriageReturn {
        const cloned: CarriageReturn = new CarriageReturn(this.cloneWireGroup());
        cloned.recordCloneSource(this);
        return cloned;
    }
}

/**
 * Symbol character in a paragraph (`w:r/w:sym`).
 *
 * @private
 */
export class Symbol extends WireRunParagraphItem {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.Symbol;
    }
    /**
     * Discriminant for {@link Paragraph.items} / {@link paragraphElementTypeOf}.
     *
     * @public
     */
    readonly type: EntityType.Symbol = EntityType.Symbol;
    private fontValue: string;
    private charValue: string;
    /**
     * @param {string} font - The font.
     * @param {string} char - The char.
     * @param {WireRunGroup} wireGroup - The wire group.
     * @private
     */
    constructor(font: string, char: string, wireGroup?: WireRunGroup) {
        super(wireGroup);
        this.fontValue = font;
        this.charValue = char;
    }
    /**
     * Symbol font name (`w:font`).
     *
     * @public
     */
    get font(): string {
        return this.fontValue;
    }
    set font(value: string) {
        this.mutate();
        this.fontValue = value;
    }
    /**
     * Character code as `ST_ShortHexNumber` hex digits (`w:char`).
     *
     * @public
     */
    get char(): string {
        return this.charValue;
    }
    set char(value: string) {
        this.mutate();
        this.charValue = value;
    }
    /**
     * Creates a detached copy of this symbol.
     *
     * @returns {Symbol} The copy.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let symbol: Symbol = paragraph.appendSymbol('Wingdings', String.fromCharCode(0xF021));
     * let clonedSymbol: Symbol = symbol.clone();
     * paragraph.items.add(clonedSymbol);
     * document.save('Result.docx');
     * ```
     * @public
     */
    // eslint-disable-next-line @typescript-eslint/ban-types
    clone(): Symbol {
        const cloned: Symbol = new Symbol(this.fontValue, this.charValue, this.cloneWireGroup());
        cloned.recordCloneSource(this);
        return cloned;
    }
}

/**
 * Represents a break in a paragraph, such as a line, page, or column break.
 *
 * @public
 */
export class Break extends WireRunParagraphItem {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.Break;
    }
    /**
     * Gets the entity type of the item. Always {@link EntityType.Break}.
     *
     * @public
     */
    readonly type: EntityType.Break = EntityType.Break;
    private breakTypeValue: BreakType;
    /**
     * Present when clear is not None (`left`|`right`|`all`).
     *
     * @private
     */
    private clearValue: Exclude<BreakClearType, typeof BreakClearType.None> | undefined;
    /**
     * Unmodeled or unknown attributes (round-trip).
     *
     * @private
     */
    private extrasValue: ReadonlyArray<OpenXmlAttribute>;
    private lineBreakText: TextRange | undefined;
    /**
     * @param {BreakType} breakType - The break type.
     * @param {BreakClearType} clear - The clear.
     * @param {ReadonlyArray<OpenXmlAttribute>} extras - The extras.
     * @param {WireRunGroup} wireGroup - The wire group.
     * @private
     */
    constructor(
        /**
         * Gets or sets the break type.
         */
        breakType: BreakType,
        clear?: BreakClearType,
        extras?: ReadonlyArray<OpenXmlAttribute>,
        wireGroup?: WireRunGroup
    ) {
        super(wireGroup);
        this.breakTypeValue = breakType;
        if (clear !== undefined && clear !== BreakClearType.None) {
            this.clearValue = clear;
        } else {
            this.clearValue = undefined;
        }
        this.extrasValue = extras != null ? extras : [];
    }
    /**
     * Gets or sets the break kind.
     *
     * @public
     */
    get breakType(): BreakType {
        return this.breakTypeValue;
    }
    set breakType(value: BreakType) {
        this.mutate();
        this.breakTypeValue = value;
    }
    /**
     * Gets or sets the text range of a line break (a vertical tab character for a line break read from a document).
     * Mirrors .NET Break.TextRange: the range is created on first access with empty text and shares the
     * character format of the break, so the break's characterFormat and textRange.characterFormat are the same format.
     * Setting a range makes the break use that range's character format.
     *
     * @private
     */
    get textRange(): TextRange {
        if (this.lineBreakText === undefined) {
            this.lineBreakText = new TextRange(undefined, this.wireGroup);
        }
        return this.lineBreakText;
    }
    set textRange(value: TextRange) {
        this.mutate();
        this.lineBreakText = value;
        if (value !== undefined) {
            this.adoptWireGroup(value.wireGroup);
        }
    }
    /**
     * @private
     */
    get clear(): Exclude<BreakClearType, typeof BreakClearType.None> | undefined {
        return this.clearValue;
    }
    /**
     * @private
     */
    get extras(): ReadonlyArray<OpenXmlAttribute> {
        return this.extrasValue;
    }
    /**
     * Creates a detached copy of this break.
     *
     * @returns {Break} The copy.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let pageBreak: Break = paragraph.appendBreak(BreakType.PageBreak);
     * let clonedBreak: Break = pageBreak.clone();
     * paragraph.items.add(clonedBreak);
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): Break {
        const cloned: Break = new Break(this.breakTypeValue, this.clearValue, this.extrasValue.slice(), this.cloneWireGroup());
        if (this.lineBreakText !== undefined) {
            cloned.textRange.setTextFromParse(this.lineBreakText.text, this.lineBreakText.xmlSpacePreserve);
        }
        cloned.recordCloneSource(this);
        return cloned;
    }
}

/**
 * Feature-owned run-level content promoted onto {@link Paragraph.items}
 * (for example images). Storage uses a private tag; public classifiers map
 * to domain types.
 *
 * @private
 */
export class FeatureRunParagraphItem extends WireRunParagraphItem {
    readonly type: 'featureRun';
    readonly featureId: FeatureId;
    readonly value: FeatureRunLeaf;
    /**
     *  @private
     *
     * @param {FeatureId} featureId - The feature id.
     * @param {FeatureRunLeaf} value - The value.
     * @param {WireRunGroup} wireGroup - The wire group.
     */
    constructor(featureId: FeatureId, value: FeatureRunLeaf, wireGroup?: WireRunGroup) {
        super(wireGroup);
        this.type = 'featureRun';
        this.featureId = featureId;
        this.value = value;
        if (typeof value.bindRunGroup === 'function') {
            value.bindRunGroup(this.wireGroup);
        }
    }
    /**
     * Creates a detached copy; the wrapped leaf is cloned when it supports cloning.
     *
     * @returns {FeatureRunParagraphItem} The copy.
     * @private
     */
    clone(): FeatureRunParagraphItem {
        const leaf: FeatureRunLeaf & { clone?: () => FeatureRunLeaf } = this.value;
        const copy: FeatureRunLeaf & { adoptContextFrom?: (source: FeatureRunParagraphItem) => void } =
            typeof leaf.clone === 'function' ? leaf.clone() : leaf;
        if (copy !== leaf && typeof copy.adoptContextFrom === 'function') {
            copy.adoptContextFrom(this);
        }
        return new FeatureRunParagraphItem(this.featureId, copy, this.cloneWireGroup());
    }
}

/**
 * Opaque unmodeled run child preserved for round-trip (`w:r/*`).
 *  Internal preservation item. Not part of the public API.
 *
 * @private
 */
export class OpaqueRunItem extends WireRunParagraphItem {
    readonly type: 'opaqueRun';
    readonly xml: OpenXmlElement;
    /**
     *  @private
     *
     * @param {OpenXmlElement} xml - The xml.
     * @param {WireRunGroup} wireGroup - The wire group.
     */
    constructor(xml: OpenXmlElement, wireGroup?: WireRunGroup) {
        super(wireGroup);
        this.type = 'opaqueRun';
        this.xml = xml;
    }
    /**
     * Creates a detached copy; the preserved XML is immutable and re-used.
     *
     * @returns {OpaqueRunItem} The copy.
     * @private
     */
    clone(): OpaqueRunItem {
        return new OpaqueRunItem(this.xml, this.cloneWireGroup());
    }
}

/**
 * Opaque unmodeled paragraph child preserved for round-trip.
 *
 * @private
 */
export class OpaqueParagraphItem extends ParagraphItem {
    /**
     * Gets the discriminant of the opaque paragraph item. Always `opaque`.
     *
     * @private
     */
    readonly type: 'opaque';
    /**
     * Gets the preserved XML element that is written back unchanged on save.
     *
     * @private
     */
    readonly xml: OpenXmlElement;
    /**
     *  @private
     *
     * @param {OpenXmlElement} xml - The xml.
     */
    constructor(xml: OpenXmlElement) {
        super();
        this.type = 'opaque';
        this.xml = xml;
    }
    /**
     * Creates a detached copy; the preserved XML is immutable and re-used.
     *
     * @returns {OpaqueParagraphItem} The copy.
     * @private
     */
    clone(): OpaqueParagraphItem {
        return new OpaqueParagraphItem(this.xml);
    }
}

export function needsXmlSpacePreserve(text: string): boolean {
    // Check for leading or trailing whitespace (including Unicode spaces like en-space)
    if (/^\s/.test(text) || /\s$/.test(text)) {
        return true;
    }
    // Check for multiple consecutive spaces or newlines
    if (text.includes('  ') || text.includes('\n')) {
        return true;
    }
    return false;
}

/**
 * Kind of a special character stored in a {@link TextRange} whose public text is {@link SPECIAL_CHARACTER_TEXT}.
 * The kind, not the text, selects the OOXML run child that is written.
 *
 * @private
 */
export enum SpecialCharacterType {
    /** `w:separator`. */
    Separator = 'separator',
    /** `w:continuationSeparator`. */
    ContinuationSeparator = 'continuationSeparator',
    /** `w:continuationNotice`. */
    ContinuationNotice = 'continuationNotice',
    /** `w:footnoteRef`. */
    FootnoteReference = 'footnoteRef',
    /** `w:endnoteRef`. */
    EndnoteReference = 'endnoteRef',
    /** `w:noBreakHyphen` (non-breaking hyphen). */
    NoBreakHyphen = 'noBreakHyphen',
    /** `w:softHyphen` (optional hyphen). */
    SoftHyphen = 'softHyphen'
}

/**
 * Text of a {@link TextRange} that stands for a special character.
 *
 * @private
 */
export const SPECIAL_CHARACTER_TEXT: string = '\u0003';

const SPECIAL_CHARACTER_TYPES: ReadonlyArray<SpecialCharacterType> = [
    SpecialCharacterType.Separator,
    SpecialCharacterType.ContinuationSeparator,
    SpecialCharacterType.ContinuationNotice,
    SpecialCharacterType.FootnoteReference,
    SpecialCharacterType.EndnoteReference,
    SpecialCharacterType.NoBreakHyphen,
    SpecialCharacterType.SoftHyphen
];

/**
 * Snapshot / hydrate bag for a text range: text content, wire-group linkage, and
 * character-format fields (merged from {@link CharacterFormat.snapshot}).
 *
 * @private
 */
interface TextRangeHydrateData extends CharacterFormatSnapshot {
    extraAttributes: ReadonlyArray<OpenXmlAttribute>;
    text: string;
    xmlSpacePreserve: boolean;
    specialCharacter?: SpecialCharacterType;
}

const SYMBOL_EXTENSION_NAMESPACE: string = 'http://schemas.microsoft.com/office/word/2015/wordml/symex';

/**
 * The `mc:AlternateContent` markup a {@link TextRange} was read from. It is written back as it was read while the text
 * and the fonts of the range are unchanged; otherwise the current values are written as ordinary `w:t` / `w:rFonts`.
 *
 * @private
 */
export interface AlternateContentSource {
    /** The run child `mc:AlternateContent`. */
    readonly content: OpenXmlElement;
    /** The text read from `mc:Fallback/w:t`. */
    readonly text: string;
    /** The fonts of the range as read, as a comparison key. */
    fontsKey: string;
    /** The `mc:AlternateContent` of `w:rPr` that supplied `w:rFonts`, when there is one. */
    runProperties?: OpenXmlElement;
    /** Whether `w:rPr` also had its own `w:rFonts`. */
    hasDirectFonts?: boolean;
}

/**
 * Represents a run of text with the same character formatting in a paragraph.
 *
 * Character formatting is available through {@link TextRange.characterFormat}.
 *
 * @public
 */
export class TextRange extends WireRunParagraphItem {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.TextRange;
    }
    /**
     * Discriminant for {@link Paragraph.items} / {@link paragraphElementTypeOf}.
     * Widened so field subclasses (which expose their own `type`) can override it.
     *
     * @public
     */
    readonly type: EntityType | string = EntityType.TextRange;
    private textValue: string;
    private xmlSpacePreserveValue: boolean;
    /**
     * True when the file gave this text spaces at an end without asking to keep them; Word does not read such spaces.
     *
     * @private
     */
    hasUnkeptSpaces?: boolean;
    private specialCharacterValue: SpecialCharacterType | undefined;
    private alternateContentValue: AlternateContentSource | undefined;
    /**
     * @private
     */
    get alternateContent(): AlternateContentSource | undefined {
        return this.alternateContentValue;
    }
    /**
     * @param {AlternateContentSource} source - The markup the range was read from.
     * @returns {void} Nothing is returned.
     * @private
     */
    setAlternateContent(source: AlternateContentSource): void {
        this.alternateContentValue = source;
    }
    /**
     * @returns {boolean} Whether the range still holds the text and fonts read from its alternate content.
     * @private
     */
    hasUnchangedAlternateContent(): boolean {
        const source: AlternateContentSource | undefined = this.alternateContentValue;
        return source !== undefined && this.specialCharacterValue === undefined && this.textValue === source.text
            && fontsKeyOf(this.characterFormat) === source.fontsKey;
    }
    /**
     * Set on text read from `w:instrText`. A field code can run on into following paragraphs, where nothing else says
     * that the text belongs to it.
     *
     * @private
     */
    readAsInstruction: boolean = false;
    /**
     * Initializes a new instance of the TextRange class.
     *
     * @param {ParagraphItemOwner | object} ownerOrDocument - Specifies the document that owns the text range.
     * @param {WireRunGroup} wireGroup - Specifies the wire run group.
     * @public
     */
    constructor(ownerOrDocument?: ParagraphItemOwner | object, wireGroup?: WireRunGroup) {
        super(wireGroup);
        this.textValue = '';
        this.xmlSpacePreserveValue = false;
        if (ownerOrDocument === undefined) {
            return;
        }
        const candidate: ParagraphItemOwner & { assertAttachedItem?: unknown } = ownerOrDocument as ParagraphItemOwner & {
            assertAttachedItem?: unknown;
        };
        if (typeof candidate.assertAttachedItem === 'function') {
            this.attach(candidate);
            return;
        }
        this.setDocumentContext(ownerOrDocument);
    }
    /**
     * Gets or sets the plain text of this range. Setter replaces the text content.
     *
     * @public
     */
    get text(): string {
        return this.textValue;
    }
    set text(value: string) {
        this.mutate();
        if (value.length > DEFAULT_RESOURCE_LIMITS.textNodeLength) {
            throw new SecurityError('security/limit-exceeded', 'w:t exceeds the text node length limit');
        }
        this.textValue = value;
        this.xmlSpacePreserveValue = needsXmlSpacePreserve(value);
        if (value !== SPECIAL_CHARACTER_TEXT) {
            // Ordinary text replaces the special character.
            this.specialCharacterValue = undefined;
        }
    }
    /**
     * Special character this range stands for (`w:separator`, `w:footnoteRef`, ...), or `undefined` for ordinary text.
     *
     * @private
     */
    get specialCharacter(): SpecialCharacterType | undefined {
        return this.specialCharacterValue;
    }
    /**
     * Turns this range into the special character `type`: the text becomes {@link SPECIAL_CHARACTER_TEXT}.
     *
     * @param {SpecialCharacterType} type - The kind.
     * @returns {void} Nothing is returned.
     * @private
     */
    setSpecialCharacter(type: SpecialCharacterType): void {
        this.textValue = SPECIAL_CHARACTER_TEXT;
        this.xmlSpacePreserveValue = false;
        this.specialCharacterValue = type;
    }
    /**
     * Apply character formatting onto this range.
     *
     * - {@link CharacterFormatDelta}: merges listed properties (`assign`).
     * - {@link CharacterFormat}: copies the full snapshot into this range's `rPr`.
     *
     * @returns {void}
     * @param {CharacterFormatDelta | CharacterFormat} source - Specifies the source.
     * @public
     */
    applyCharacterFormat(source: CharacterFormatDelta | CharacterFormat): void {
        if (source instanceof CharacterFormat) {
            this.characterFormat.hydrate(source.snapshot());
            return;
        }
        this.characterFormat.assign(source);
    }
    /**
     * @private
     */
    get xmlSpacePreserve(): boolean {
        return this.xmlSpacePreserveValue;
    }
    /**
     * @param {string} text - The text.
     * @param {boolean} preserveSpace - The preserve space.
     * @returns {void} Nothing is returned.
     *  Set text during parse without owner mutation checks or CF wipe.
     *
     * @private
     */
    setTextFromParse(text: string, preserveSpace: boolean): void {
        this.textValue = text;
        this.xmlSpacePreserveValue = preserveSpace;
    }
    /**
     * Advanced hatch: `w:r` tree for a lone text range. Unstable; prefer semantic properties.
     *
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        return serializeTextRange(this);
    }
    /**
     * @param {OpenXmlElement} el - The el.
     * @param {ParagraphItemOwner} owner - The owner.
     * @returns {TextRange} The result.
     * @private
     */
    static fromXml(el: OpenXmlElement, owner: ParagraphItemOwner): TextRange {
        const items: ParagraphItem[] = parseTextRangeGroup(el, owner);
        for (const item of items) {
            if (item instanceof TextRange) {
                return item as TextRange;
            }
        }
        const group: WireRunGroup = new WireRunGroup(el.attributes);
        let characterFormatData: CharacterFormatSnapshot | undefined;
        for (const child of elementChildren(el)) {
            if (isWml(child, 'rPr')) {
                characterFormatData = parseCharacterFormat(child);
            }
        }
        const tr: TextRange = new TextRange(owner, group);
        if (characterFormatData !== undefined) {
            group.hydrateCharacterFormat(characterFormatData);
        }
        return tr;
    }
    /**
     * @param {TextRangeHydrateData} data - The data.
     * @returns {void} Nothing is returned.
     * @private
     */
    hydrate(data: TextRangeHydrateData): void {
        this.wireGroup.setExtraAttributes(data.extraAttributes);
        this.textValue = data.text;
        this.xmlSpacePreserveValue = data.xmlSpacePreserve;
        this.specialCharacterValue = data.specialCharacter;
        const {
            extraAttributes: _extraAttributes,
            text: _text,
            xmlSpacePreserve: _xmlSpacePreserve,
            specialCharacter: _specialCharacter,
            ...characterFormatData
        } = data;
        void _specialCharacter;
        void _extraAttributes;
        void _text;
        void _xmlSpacePreserve;
        this.wireGroup.hydrateCharacterFormat(characterFormatData);
    }
    /**
     * @returns {TextRangeHydrateData} The result.
     * @private
     */
    snapshot(): TextRangeHydrateData {
        const cf: CharacterFormatSnapshot = this.characterFormat.snapshot();
        return {
            extraAttributes: this.wireGroup.extraAttributes,
            text: this.textValue,
            xmlSpacePreserve: this.xmlSpacePreserveValue,
            specialCharacter: this.specialCharacterValue,
            rPrExtra: cf.rPrExtra,
            biDirectionalOverrideValue: cf.biDirectionalOverrideValue,
            styleIdValue: cf.styleIdValue,
            boldValue: cf.boldValue,
            italicValue: cf.italicValue,
            strikeValue: cf.strikeValue,
            doubleStrikeValue: cf.doubleStrikeValue,
            vanishValue: cf.vanishValue,
            legacyHiddenValue: cf.legacyHiddenValue,
            noProofValue: cf.noProofValue,
            fontSizeValue: cf.fontSizeValue,
            fontSizeBidiValue: cf.fontSizeBidiValue,
            textColorValue: cf.textColorValue,
            textColorTheme: cf.textColorTheme,
            textColorThemeTint: cf.textColorThemeTint,
            highlightValue: cf.highlightValue,
            shadingValue: cf.shadingValue,
            underlineStyleValue: cf.underlineStyleValue,
            underlineColorValue: cf.underlineColorValue,
            vertAlignValue: cf.vertAlignValue,
            smallCapsValue: cf.smallCapsValue,
            allCapsValue: cf.allCapsValue,
            fontsValue: cf.fontsValue,
            characterScaleValue: cf.characterScaleValue,
            kerningValue: cf.kerningValue,
            characterSpacingValue: cf.characterSpacingValue,
            positionValue: cf.positionValue,
            borderValue: cf.borderValue,
            languageValue: cf.languageValue,
            embossValue: cf.embossValue,
            imprintValue: cf.imprintValue,
            outlineValue: cf.outlineValue,
            shadowValue: cf.shadowValue,
            webHiddenValue: cf.webHiddenValue,
            bidiValue: cf.bidiValue,
            complexScriptValue: cf.complexScriptValue,
            boldBidiValue: cf.boldBidiValue,
            italicBidiValue: cf.italicBidiValue,
            emphasisValue: cf.emphasisValue,
            textEffectValue: cf.textEffectValue,
            specVanishValue: cf.specVanishValue,
            snapToGridValue: cf.snapToGridValue,

            ligaturesValue: cf.ligaturesValue,

            numberFormValue: cf.numberFormValue,

            numberSpacingValue: cf.numberSpacingValue,

            stylisticSetValue: cf.stylisticSetValue,

            contextualAlternatesValue: cf.contextualAlternatesValue
        };
    }

    /**
     * Creates the duplicate copy of this text range.
     *
     * @returns {TextRange} Cloned text range.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let range: TextRange = paragraph.appendText('Hello');
     * let clonedTextRange: TextRange = range.clone();
     * paragraph.items.add(clonedTextRange);
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): TextRange {
        const cloned: TextRange = new TextRange();
        cloned.hydrate(this.snapshot());
        if (this.alternateContentValue !== undefined) {
            cloned.setAlternateContent(this.alternateContentValue);
        }
        cloned.readAsInstruction = this.readAsInstruction;
        cloned.recordCloneSource(this);
        return cloned;
    }
}

// Re-export base types for consumers that import from text-range.


// ---------------------------------------------------------------------------
// Break helpers
// ---------------------------------------------------------------------------
function isWrappingBreakType(type: BreakType): boolean {
    return type === BreakType.LineBreak || type === BreakType.TextWrappingBreak;
}
function createBreakItem(
    group: WireRunGroup,
    type: BreakType,
    clear: BreakClearType = BreakClearType.None,
    extras?: ReadonlyArray<OpenXmlAttribute>
): Break {
    if (clear !== BreakClearType.None && !isWrappingBreakType(type)) {
        throw new DocxError('content/invalid-break', 'w:br @w:clear is only valid with a line / text-wrapping break');
    }
    return new Break(type, clear, extras, group);
}
/**
 * @param {BreakType} type - The type.
 * @param {BreakClearType} clear - The clear.
 * @returns {Break} The result.
 *  Author a break item under a new wire group (single-item run).
 *
 * @private
 */
export function createStandaloneBreakItem(type: BreakType, clear?: BreakClearType): Break {
    return createBreakItem(new WireRunGroup(), type, clear != null ? clear : BreakClearType.None);
}
/**
 * @param {string} font - The font.
 * @param {string} char - The char.
 * @returns {Symbol} The result.
 *  Author a symbol item under a new wire group.
 *
 * @private
 */
// eslint-disable-next-line @typescript-eslint/ban-types -- project Symbol class, not the global primitive wrapper
export function createStandaloneSymbolItem(font: string, char: string): Symbol {
    return new Symbol(font, char, new WireRunGroup());
}
/**
 * Author the items for plain text. As in DocIO, where a tab is a text range holding \t, the whole text (embedded
 * U+0009 included) is one {@link TextRange} on the given {@link WireRunGroup}; the serializer writes each U+0009 as a
 * `w:tab` leaf of the same run.
 *
 * @param {string} text - The text.
 * @param {WireRunGroup} wireGroup - The wire group.
 * @returns {ParagraphItem[]} A single text range.
 * @private
 */
export function createTextAndTabItems(text: string, wireGroup?: WireRunGroup): ParagraphItem[] {
    const group: WireRunGroup = wireGroup != null ? wireGroup : new WireRunGroup();
    return [createDetachedTextRange(text, group)];
}

/**
 * Author a detached {@link TextRange} with text set without owner mutation
 * (items are not yet on a paragraph). Enforces the same text-node length limit
 * as the public {@link TextRange.text} setter.
 *
 * @param {string} text - The text.
 * @param {WireRunGroup} group - The group.
 * @returns {TextRange} The result.
 * @private
 */
function createDetachedTextRange(text: string, group: WireRunGroup): TextRange {
    if (text.length > DEFAULT_RESOURCE_LIMITS.textNodeLength) {
        throw new SecurityError('security/limit-exceeded', 'w:t exceeds the text node length limit');
    }
    const tr: TextRange = new TextRange(undefined, group);
    tr.setTextFromParse(text, needsXmlSpacePreserve(text));
    return tr;
}

/**
 * Emit run-level children for plain text that may contain U+0009.
 * Tab characters become dedicated `w:tab` elements; text segments become `w:t`
 * (or `w:instrText` when `isFieldInstruction` is true — tabs stay in the string
 * there so field codes are not rewritten as run leaves).
 *
 * @param {string} text - The text.
 * @param {boolean} isFieldInstruction - The is field instruction.
 * @param {OpenXmlElement[]} into - The into.
 * @returns {void} Nothing is returned.
 * @private
 */
function appendSerializedTextLeaves(
    text: string,
    isFieldInstruction: boolean,
    into: OpenXmlElement[]
): void {
    if (isFieldInstruction || text.indexOf('\t') < 0) {
        const attributes: OpenXmlAttribute[] = isFieldInstruction || needsXmlSpacePreserve(text) ? [xmlSpacePreserve()] : [];
        const name: string = isFieldInstruction ? 'instrText' : 't';
        into.push(wmlElement(name, {
            attributes: attributes,
            children: [{ kind: 'text', value: text }]
        }));
        return;
    }
    const parts: string[] = text.split('\t');
    for (let i: number = 0; i < parts.length; i += 1) {
        // eslint-disable-next-line security/detect-object-injection -- key/index is internal (bounded loop index or fixed lookup table), not user-controlled property path
        const part: string = parts[i];
        if (part !== undefined && part.length > 0) {
            const attributes: OpenXmlAttribute[] = needsXmlSpacePreserve(part) ? [xmlSpacePreserve()] : [];
            into.push(wmlElement('t', {
                attributes: attributes,
                children: [{ kind: 'text', value: part }]
            }));
        }
        if (i < parts.length - 1) {
            into.push(wmlElement('tab'));
        }
    }
}

// ---------------------------------------------------------------------------
// Parse w:r → flat paragraph items sharing one WireRunGroup
// ---------------------------------------------------------------------------
/**
 * Parse a physical `w:r` into one or more flattened {@link ParagraphItem}s that
 * share character formatting via {@link WireRunGroup}.
 *
 * @param {OpenXmlElement} el - The el.
 * @param {ParagraphItemOwner | undefined} owner - The owner.
 * @param {boolean} keepEmptyGroup - When `false`, a group without any child is kept as an opaque run instead of a shape.
 * @returns {ParagraphItem[]} The result.
 * @private
 */
export function parseTextRangeGroup(
    el: OpenXmlElement, owner: ParagraphItemOwner | undefined, keepEmptyGroup: boolean = true
): ParagraphItem[] {
    const group: WireRunGroup = new WireRunGroup(el.attributes);
    const items: ParagraphItem[] = [];
    let characterFormatData: CharacterFormatSnapshot | undefined;
    const pendingMarkers: OpenXmlElement[] = [];
    for (const child of elementChildren(el)) {
        if (isWml(child, 'rPr')) {
            characterFormatData = parseCharacterFormat(child);
            continue;
        }
        if (isWml(child, 'lastRenderedPageBreak') && child.attributes.length === 0 && child.children.length === 0) {
            pendingMarkers.push(child);
            continue;
        }
        let parsed: ParagraphItem = parseRunChildToItem(child, group, owner);

        // A group without any child (what Word leaves after its content was deleted) is not a shape of the DOM: the
        // run is kept as it is and written back unchanged.
        if (!keepEmptyGroup && parsed instanceof FeatureRunParagraphItem) {
            const leaf: { isEmptyLoadedGroup?: () => boolean } = parsed.value as { isEmptyLoadedGroup?: () => boolean };
            if (leaf.isEmptyLoadedGroup !== undefined && leaf.isEmptyLoadedGroup()) {
                parsed = new OpaqueRunItem(child, group);
            }
        }
        items.push(parsed);
        for (const marker of pendingMarkers) {
            group.addRenderMarker(parsed, marker);
        }
        pendingMarkers.length = 0;
        if (parsed instanceof FeatureRunParagraphItem) {
            // A leaf that owns companion items (the field structure of an OLE object) adds them after itself.
            const companions: { createCompanionItems?: () => ParagraphItem[] } =
                parsed.value as { createCompanionItems?: () => ParagraphItem[] };
            if (typeof companions.createCompanionItems === 'function') {
                items.push(...companions.createCompanionItems());
            }
        }
    }
    for (const marker of pendingMarkers) {
        group.addRenderMarker(undefined, marker);
    }
    const alternates: TextRange[] = items.filter((item: ParagraphItem): item is TextRange =>
        item instanceof TextRange && item.alternateContent !== undefined);
    const fontsSource: { element: OpenXmlElement; direct: boolean } | undefined =
        alternates.length > 0 && characterFormatData !== undefined ? liftAlternateContentFonts(characterFormatData) : undefined;
    if (characterFormatData !== undefined) {
        group.hydrateCharacterFormat(characterFormatData);
    }
    for (const range of alternates) {
        const source: AlternateContentSource = range.alternateContent as AlternateContentSource;
        source.fontsKey = fontsKeyOf(range.characterFormat);
        if (fontsSource !== undefined) {
            source.runProperties = fontsSource.element;
            source.hasDirectFonts = fontsSource.direct;
        }
    }
    if (items.length === 0) {
        const empty: TextRange = new TextRange(owner, group);
        items.push(empty);
    }
    return items;
}
export function parseRunChildToItem(
    child: OpenXmlElement,
    group: WireRunGroup,
    owner: ParagraphItemOwner | undefined
): ParagraphItem {
    const alternate: TextRange | undefined = parseAlternateContentText(child, group, owner);
    if (alternate !== undefined) {
        return alternate;
    }
    if (isWml(child, 't')) {
        const text: string = textContent(child);
        const tr: TextRange = new TextRange(owner, group);
        tr.setTextFromParse(text, xmlSpaceIsPreserve(child) || needsXmlSpacePreserve(text));
        if (!xmlSpaceIsPreserve(child) && /^ | $/.test(text)) {
            tr.hasUnkeptSpaces = true;
        }
        return tr;
    }
    if (isWml(child, 'tab')) {
        // Like DocIO, an ordinary tab is a text range holding U+0009 (serialized back as w:tab)
        const range: TextRange = new TextRange(owner, group);
        range.setTextFromParse('\t', false);
        return range;
    }
    if (isWml(child, 'ptab')) {
        return parseAbsoluteTab(child, group);
    }
    if (isWml(child, 'br')) {
        return parseBreakItem(child, group);
    }
    if (isWml(child, 'cr')) {
        return new CarriageReturn(group);
    }
    if (isWml(child, 'sym')) {
        return parseSymItem(child, group);
    }
    const special: SpecialCharacterType | undefined = specialCharacterOf(child);
    if (special !== undefined) {
        const mark: TextRange = new TextRange(owner, group);
        mark.setSpecialCharacter(special);
        return mark;
    }
    const feature: FeatureRunLeafContent = tryParseFeatureRunLeaf(child);
    if (feature !== undefined) {
        return new FeatureRunParagraphItem(feature.featureId, feature.value, group);
    }
    return new OpaqueRunItem(child, group);
}
/**
 * Reads the Word emoji form: an `mc:AlternateContent` whose every `mc:Choice` holds only `w16se:symEx` and whose
 * `mc:Fallback` holds one `w:t`. Any other shape is left to the opaque preservation path.
 *
 * @param {OpenXmlElement} child - A run child.
 * @param {WireRunGroup} group - The run group.
 * @param {ParagraphItemOwner | undefined} owner - The owner.
 * @returns {TextRange | undefined} The text range of the fallback text.
 */
function parseAlternateContentText(
    child: OpenXmlElement, group: WireRunGroup, owner: ParagraphItemOwner | undefined
): TextRange | undefined {
    if (!isAlternateContent(child)) {
        return undefined;
    }
    let fallbackText: OpenXmlElement | undefined;
    let choices: number = 0;
    for (const branch of elementChildren(child)) {
        const content: ReadonlyArray<OpenXmlElement> = elementChildren(branch);
        if (isMarkupCompatibilityElement(branch, 'Choice')) {
            if (content.length === 0 || !content.every((el: OpenXmlElement) =>
                el.namespaceUri === SYMBOL_EXTENSION_NAMESPACE && el.localName === 'symEx')) {
                return undefined;
            }
            choices += 1;
        } else if (isMarkupCompatibilityElement(branch, 'Fallback') && content.length === 1 && isWml(content[0], 't')) {
            fallbackText = content[0];
        } else {
            return undefined;
        }
    }
    if (choices === 0 || fallbackText === undefined) {
        return undefined;
    }
    const text: string = textContent(fallbackText);
    if (text.length === 0) {
        return undefined;
    }
    const range: TextRange = new TextRange(owner, group);
    range.setTextFromParse(text, xmlSpaceIsPreserve(fallbackText) || needsXmlSpacePreserve(text));
    range.setAlternateContent({ content: child, text: text, fontsKey: '' });
    return range;
}

/**
 * Moves the fonts of a `w:rPr/mc:AlternateContent/mc:Fallback/w:rFonts` into the character format. A direct
 * `w:rFonts` of the same `w:rPr` takes precedence.
 *
 * @param {CharacterFormatSnapshot} data - The parsed run properties, updated in place.
 * @returns {Object | undefined} The alternate content that was taken out of the preserved properties.
 */
function liftAlternateContentFonts(
    data: CharacterFormatSnapshot
): { element: OpenXmlElement; direct: boolean } | undefined {
    for (let index: number = 0; index < data.rPrExtra.length; index += 1) {
        // eslint-disable-next-line security/detect-object-injection -- bounded loop index
        const element: OpenXmlElement = data.rPrExtra[index];
        if (!isAlternateContent(element)) {
            continue;
        }
        let fonts: OpenXmlElement | undefined;
        let supported: boolean = true;
        for (const branch of elementChildren(element)) {
            const content: ReadonlyArray<OpenXmlElement> = elementChildren(branch);
            if (isMarkupCompatibilityElement(branch, 'Fallback') && content.length === 1 && isWml(content[0], 'rFonts')) {
                fonts = content[0];
            } else if (!isMarkupCompatibilityElement(branch, 'Choice') || content.length > 0) {
                supported = false;
            }
        }
        if (!supported || fonts === undefined) {
            continue;
        }
        const direct: boolean = data.fontsValue !== undefined;
        if (!direct) {
            data.fontsValue = parseCharacterFormat(wmlElement('rPr', { children: [fonts] })).fontsValue;
        }
        data.rPrExtra = data.rPrExtra.filter((other: OpenXmlElement) => other !== element);
        return { element: element, direct: direct };
    }
    return undefined;
}

function fontsKeyOf(format: CharacterFormat): string {
    return JSON.stringify(format.fontsRecord() || {});
}

/**
 * Puts the `mc:AlternateContent` of `w:rPr` back while the range it belongs to is unchanged.
 *
 * @param {OpenXmlElement[]} properties - The serialized run properties.
 * @param {ParagraphItem[]} members - The items of the run.
 * @returns {OpenXmlElement[]} The run properties to write.
 */
function restoreAlternateContentFonts(properties: OpenXmlElement[], members: ParagraphItem[]): OpenXmlElement[] {
    for (const member of members) {
        if (!(member instanceof TextRange) || !member.hasUnchangedAlternateContent()) {
            continue;
        }
        const source: AlternateContentSource = member.alternateContent as AlternateContentSource;
        if (source.runProperties === undefined) {
            continue;
        }
        const restored: OpenXmlElement[] = source.hasDirectFonts === true ? properties.slice()
            : properties.filter((el: OpenXmlElement) => !isWml(el, 'rFonts'));
        const afterStyle: number = restored.length > 0 && isWml(restored[0], 'rStyle') ? 1 : 0;
        restored.splice(afterStyle, 0, source.runProperties);
        return restored;
    }
    return properties;
}

/**
 * @param {OpenXmlElement} child - A run child.
 * @returns {SpecialCharacterType | undefined} The kind when the child is a childless special-character element.
 */
function specialCharacterOf(child: OpenXmlElement): SpecialCharacterType | undefined {
    if (child.attributes.length > 0 || child.children.length > 0) {
        return undefined;
    }
    return SPECIAL_CHARACTER_TYPES.find((type: SpecialCharacterType) => isWml(child, type));
}
/**
 * Parse `w:br` (`CT_Br`: optional `w:type`, `w:clear`).
 *
 * @param {OpenXmlElement} child - Specifies the child.
 * @param {WireRunGroup} group - Specifies the group.
 * @returns {Break} Returns the result.
 */
function parseBreakItem(child: OpenXmlElement, group: WireRunGroup): Break {
    let breakType: BreakType = BreakType.LineBreak;
    let clear: Exclude<BreakClearType, typeof BreakClearType.None> | undefined;
    let knownType: boolean = false;
    let knownClear: boolean = false;
    const typeRaw: string = wmlAttrValLocal(child, 'type');
    if (typeRaw === 'page') {
        breakType = BreakType.PageBreak;
        knownType = true;
    }
    else if (typeRaw === 'column') {
        breakType = BreakType.ColumnBreak;
        knownType = true;
    }
    else if (typeRaw === 'textWrapping') {
        breakType = BreakType.TextWrappingBreak;
        knownType = true;
    }
    else if (typeRaw === undefined) {
        knownType = true;
    }
    else if (typeRaw === 'line') {
        breakType = BreakType.LineBreak;
        knownType = true;
    }
    const clearRaw: string = wmlAttrValLocal(child, 'clear');
    if (breakType === BreakType.LineBreak || breakType === BreakType.TextWrappingBreak) {
        if (clearRaw === 'left') {
            clear = BreakClearType.Left;
            knownClear = true;
        }
        else if (clearRaw === 'right') {
            clear = BreakClearType.Right;
            knownClear = true;
        }
        else if (clearRaw === 'all') {
            clear = BreakClearType.All;
            knownClear = true;
        }
        else if (clearRaw === 'none') {
            knownClear = false;
        }
    }
    const extras: OpenXmlAttribute[] = [];
    for (const attr of child.attributes) {
        const isWmlAttr: boolean = attr.prefix === 'w' || attr.prefix === '';
        if (isWmlAttr && attr.localName === 'type') {
            if (knownType) {
                continue;
            }
            extras.push(attr);
            continue;
        }
        if (isWmlAttr && attr.localName === 'clear') {
            if (knownClear) {
                continue;
            }
            extras.push(attr);
            continue;
        }
        extras.push(attr);
    }
    const parsed: Break = new Break(breakType, clear, extras, group);
    if (breakType === BreakType.LineBreak || breakType === BreakType.TextWrappingBreak) {
        // .NET DocxElementParser sets the text range of a line break to the line break character.
        parsed.textRange.setTextFromParse('\u000B', false);
    }
    return parsed;
}
function serializeBreakItem(leaf: Break): OpenXmlElement {
    const attributes: OpenXmlAttribute[] = [];
    if (leaf.breakType === BreakType.PageBreak) {
        attributes.push(wmlAttr('type', 'page'));
    }
    else if (leaf.breakType === BreakType.ColumnBreak) {
        attributes.push(wmlAttr('type', 'column'));
    }
    else if (leaf.breakType === BreakType.TextWrappingBreak) {
        attributes.push(wmlAttr('type', 'textWrapping'));
        if (leaf.clear !== undefined) {
            attributes.push(wmlAttr('clear', leaf.clear));
        }
    }
    else if (leaf.clear !== undefined) {
        attributes.push(wmlAttr('type', 'textWrapping'));
        attributes.push(wmlAttr('clear', leaf.clear));
    }
    for (const extra of leaf.extras) {
        attributes.push(extra);
    }
    return wmlElement('br', { attributes });
}
function parseSymItem(child: OpenXmlElement, group: WireRunGroup): ParagraphItem {
    for (const attr of child.attributes) {
        if (attr.localName === 'font' || attr.localName === 'char') {
            if (attr.prefix !== 'w' && attr.prefix !== '') {
                return new OpaqueRunItem(child, group);
            }
            continue;
        }
        return new OpaqueRunItem(child, group);
    }
    if (child.children.length > 0) {
        return new OpaqueRunItem(child, group);
    }
    const font: string = wmlAttrValLocal(child, 'font');
    const char: string = wmlAttrValLocal(child, 'char');
    if (font === undefined || char === undefined) {
        return new OpaqueRunItem(child, group);
    }
    if (!/^[0-9A-Fa-f]{4}$/.test(char)) {
        return new OpaqueRunItem(child, group);
    }
    return new Symbol(font, char, group);
}
/**
 * Serializes one paragraph item to the run children (leaves) it stands for. Ordinary text holding U+0009 expands to
 * alternating `w:t` / `w:tab` leaves (DocIO `SerializeText`); every other item yields at most one leaf.
 *
 * @param {ParagraphItem} item - The item.
 * @param {boolean} isFieldInstruction - Whether the item is field instruction text, which is never expanded.
 * @returns {OpenXmlElement[]} The leaves, in order.
 * @private
 */
export function serializeRunLevelItems(item: ParagraphItem, isFieldInstruction: boolean = false): OpenXmlElement[] {
    const leaves: OpenXmlElement[] = [];
    // A field start is a TextRange whose text is its result; it is written as w:fldChar, never as text.
    if (item instanceof TextRange && !('fieldType' in item) && !isFieldInstruction && item.text.indexOf('\t') >= 0 &&
        item.specialCharacter === undefined) {
        appendSerializedTextLeaves(item.text, false, leaves);
        return leaves;
    }
    const single: OpenXmlElement | undefined = serializeSingleRunLeaf(item, isFieldInstruction);
    if (single !== undefined) {
        leaves.push(single);
    }
    return leaves;
}
function serializeSingleRunLeaf(item: ParagraphItem, isFieldInstruction: boolean): OpenXmlElement | undefined {
    // Field begin / FieldMark separator|end: emit w:fldChar as run child.
    // Check BEFORE TextRange since Field extends TextRange.
    if (typeof item === 'object' && item !== null && 'toOpenXml' in item &&
        ('fieldType' in item || 'fieldMarkType' in item)) {
        return (item as { toOpenXml(): OpenXmlElement }).toOpenXml();
    }
    if (item instanceof TextRange) {
        if (!isFieldInstruction && item.alternateContent !== undefined && item.hasUnchangedAlternateContent()) {
            return item.alternateContent.content;
        }
        if (item.specialCharacter !== undefined && !isFieldInstruction && item.text === SPECIAL_CHARACTER_TEXT) {
            return wmlElement(item.specialCharacter);
        }
        // Tab expansion happens in serializeRunLevelItems; this is the single-leaf path (one w:t / w:instrText).
        const attributes: OpenXmlAttribute[] = item.xmlSpacePreserve || isFieldInstruction ? [xmlSpacePreserve()] : [];
        // If this TextRange is field instruction text, emit w:instrText instead of w:t
        if (isFieldInstruction) {
            return wmlElement('instrText', {
                attributes,
                children: [{ kind: 'text', value: item.text }]
            });
        }
        return wmlElement('t', {
            attributes,
            children: [{ kind: 'text', value: item.text }]
        });
    }
    if (item instanceof AbsoluteTab) {
        return serializeAbsoluteTab(item);
    }
    if (item instanceof Break) {
        return serializeBreakItem(item);
    }
    if (item instanceof CarriageReturn) {
        return wmlElement('cr');
    }
    if (item instanceof Symbol) {
        return wmlElement('sym', {
            attributes: [wmlAttr('font', item.font), wmlAttr('char', item.char)]
        });
    }
    if (item instanceof FeatureRunParagraphItem) {
        return serializeFeatureRunLeaf({
            type: 'feature',
            featureId: item.featureId,
            value: item.value
        });
    }
    if (item instanceof OpaqueRunItem) {
        return item.xml;
    }
    return undefined;
}
function wmlAttrValLocal(el: OpenXmlElement, localName: string): string | undefined {
    let ts330: any;
    return ((ts330 = el.attributes.find(function (a: OpenXmlAttribute): boolean {
        return a.localName === localName && (a.prefix === 'w' || a.prefix === '');
    })),
    ts330 == null ? undefined : ts330.value);
}
/**
 * Items (for example charts) that serialize themselves as a complete `w:r`.
 *
 * @param {ParagraphItem} item - The item.
 * @returns {Object} The result.
 * @private
 */
function hasRunOpenXml(item: ParagraphItem): item is ParagraphItem & { toRunOpenXml(): OpenXmlElement } {
    return typeof item === 'object' && item !== null && 'toRunOpenXml' in item;
}
export function isWireRunMember(item: ParagraphItem): item is ParagraphItem & WireRunMember {
    if (item instanceof WireRunParagraphItem) {
        return true;
    }
    // Field / FieldMark implement WireRunMember without extending WireRunParagraphItem.
    return typeof item === 'object' && item !== null && 'wireGroup' in item;
}
/**
 * Serialize a lone {@link TextRange} as a complete `w:r` (rPr + single w:t).
 * Prefer {@link serializeParagraphItems} when emitting a full paragraph.
 *
 * @param {TextRange} textRange - The text range.
 * @returns {OpenXmlElement} The result.
 * @private
 */
export function serializeTextRange(textRange: TextRange): OpenXmlElement {
    return serializeWireGroupItems(textRange.wireGroup, [textRange]);
}
function serializeWireGroupItems(
    group: WireRunGroup,
    members: ParagraphItem[],
    instructionMap?: Map<ParagraphItem, boolean>
): OpenXmlElement {
    const rPrChildren: OpenXmlElement[] = restoreAlternateContentFonts(group.characterFormat.buildRPrChildren(), members);
    const children: OpenXmlElement[] = [];
    if (rPrChildren.length > 0) {
        children.push(wmlElement('rPr', { children: rPrChildren }));
    }
    for (const member of members) {
        children.push(...group.renderMarkersBefore(member));
        const isInstruction: boolean = instructionMap !== undefined && instructionMap.get(member) === true;
        children.push(...serializeRunLevelItems(member, isInstruction));
    }
    children.push(...group.renderMarkersBefore(undefined));
    return wmlElement('r', { attributes: group.extraAttributes, children });
}
/**
 * Build a map of TextRange items that are field instruction text.
 * Uses depth-aware field stack to classify items by their structural position.
 * FormFields are excluded since they don't have instruction text regions.
 *
 * @param {ReadonlyArray<ParagraphItem>} items - The items.
 * @returns {Map<ParagraphItem, boolean>} The result.
 * @private
 */
function buildFieldInstructionMap(items: ReadonlyArray<ParagraphItem>): Map<ParagraphItem, boolean> {
    const instructionMap: Map<ParagraphItem, boolean> = new Map<ParagraphItem, boolean>();
    const fieldStack: Array<{ phase: 'instruction' | 'result' }> = [];

    for (const item of items) {
        if (item === undefined) {
            continue;
        }

        // Check if this is a Field (has fieldType property)
        // A form field is a complex field too: its instruction run (for example FORMCHECKBOX) is w:instrText.
        // A w:hyperlink item also has a fieldType, but it holds its content itself and opens no field in the paragraph.
        if (typeof item === 'object' && item !== null && 'fieldType' in item && isWireRunMember(item)) {
            fieldStack.push({ phase: 'instruction' });
            continue;
        }

        // Check if this is a FieldMark (has fieldMarkType property)
        if (typeof item === 'object' && 'fieldMarkType' in item) {
            const fieldMarkType: string = (item as { fieldMarkType: string }).fieldMarkType;
            if (fieldMarkType === 'separate') {
                // Update the active field state to result phase
                if (fieldStack.length > 0) {
                    fieldStack[fieldStack.length - 1].phase = 'result';
                }
            } else if (fieldMarkType === 'end') {
                // Pop the active field
                if (fieldStack.length > 0) {
                    fieldStack.pop();
                }
            }
            continue;
        }

        // For TextRange items, record whether they're instruction text
        if (item instanceof TextRange) {
            // No field opens in this paragraph: the text keeps what it was read as.
            const isInstruction: boolean = fieldStack.length > 0 ? fieldStack[fieldStack.length - 1].phase === 'instruction'
                : item.readAsInstruction;
            instructionMap.set(item, isInstruction);
        }
    }

    return instructionMap;
}

/**
 * Narrows a paragraph item to math without a runtime dependency on `../math/math`,
 * which would put `TextRange` in an import cycle with its own subclasses.
 *
 * @param {ParagraphItem} item - The item.
 * @returns {boolean} True when the item is math.
 * @private
 */
function isMathItem(item: ParagraphItem): item is Math {
    return item.entityType === EntityType.Math;
}

/**
 * Whether an item is a modeled inline (bookmark, hyperlink, simple field, marker, ...) that serializes itself.
 *
 * @param {ParagraphItem} item - The item.
 * @returns {boolean} True when the item writes its own element.
 * @private
 */
function isSelfSerializingInline(item: ParagraphItem): item is ParagraphItem & FeatureInline {
    return !isMathItem(item) && !(item instanceof WireRunParagraphItem)
        && !hasRunOpenXml(item) && !isWireRunMember(item)
        && typeof (item as { toOpenXml?: unknown }).toOpenXml === 'function';
}

/**
 * Whether an item is written by the item that owns it (see {@link ParagraphItem.skipDocxItem}), so the paragraph
 * serializer leaves it out. A stored feature wrapper is skipped when the leaf it wraps is.
 *
 * @param {ParagraphItem} item - The stored item.
 * @returns {boolean} True when the item is not serialized on its own.
 * @private
 */
export function isSkippedParagraphItem(item: ParagraphItem): boolean {
    if (item.skipDocxItem) {
        return true;
    }
    if (item instanceof FeatureRunParagraphItem) {
        const leaf: { skipDocxItem?: unknown } = item.value as { skipDocxItem?: unknown };
        return leaf.skipDocxItem === true;
    }
    return false;
}

/**
 * Serialize flattened paragraph items, regrouping consecutive wire-run members
 * that share the same {@link WireRunGroup} into physical `w:r` elements.
 * Field and FieldMark items serialize directly.
 * TextRange items in field instruction regions serialize as w:instrText.
 *
 * @param {ReadonlyArray<ParagraphItem>} allItems - The items.
 * @returns {OpenXmlElement[]} The result.
 * @private
 */
export function serializeParagraphItems(allItems: ReadonlyArray<ParagraphItem>): OpenXmlElement[] {
    const items: ReadonlyArray<ParagraphItem> = allItems.some(isSkippedParagraphItem)
        ? allItems.filter((item: ParagraphItem): boolean => !isSkippedParagraphItem(item))
        : allItems;
    const instructionMap: Map<ParagraphItem, boolean> = buildFieldInstructionMap(items);
    // Port of DocxParagraphSerializer.SerializeParagraphItems: a w:bdo opens at the first item whose
    // character format has a directional override and stays open (with that first item's direction)
    // until an item without an override is reached.
    const out: OpenXmlElement[] = [];
    let at: number = 0;
    while (at < items.length) {
        const direction: BiDirectionalOverride = itemDirectionalOverride(items[at as number]);
        let end: number = at + 1;
        if (direction === BiDirectionalOverride.None) {
            while (end < items.length && itemDirectionalOverride(items[end as number]) === BiDirectionalOverride.None) {
                end += 1;
            }
            out.push(...serializeRevisionSegments(items.slice(at, end), instructionMap));
        }
        else {
            while (end < items.length && itemDirectionalOverride(items[end as number]) !== BiDirectionalOverride.None) {
                end += 1;
            }
            out.push(wmlElement('bdo', {
                attributes: [wmlAttr('val', direction)],
                children: serializeRevisionSegments(items.slice(at, end), instructionMap)
            }));
        }
        at = end;
    }
    return out;
}
// Directional override carried by the character format of a run-level item (None for other items).
function itemDirectionalOverride(item: ParagraphItem | undefined): BiDirectionalOverride {
    if (item !== undefined && isWireRunMember(item)) {
        return item.wireGroup.characterFormat.biDirectionalOverride;
    }
    return BiDirectionalOverride.None;
}
function serializeRevisionSegments(
    items: ReadonlyArray<ParagraphItem>, instructionMap: Map<ParagraphItem, boolean>, depth: number = 0
): OpenXmlElement[] {
    const out: OpenXmlElement[] = [];
    let at: number = 0;
    while (at < items.length) {
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
        const first: ParagraphItem | undefined = items[at];
        const revisions: ReadonlyArray<ItemContentRevision> = first === undefined ? [] : first.listRevisionsInternal();
        // eslint-disable-next-line security/detect-object-injection -- depth is the nesting level of the recursion, not user input
        const revision: ItemContentRevision | undefined = revisions[depth];
        let end: number = at + 1;
        // Consecutive items that carry the same revision (or none) are serialized together.
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length; not a user-controlled property name
        let next: ParagraphItem | undefined = items[end];
        // eslint-disable-next-line security/detect-object-injection -- depth is the nesting level of the recursion, not user input
        while (next !== undefined && next.listRevisionsInternal()[depth] === revision) {
            end += 1;
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length; not a user-controlled property name
            next = items[end];
        }
        const segment: ReadonlyArray<ParagraphItem> = items.slice(at, end);
        // Items that carry a nested change are wrapped by the outer change first, then by the nested one.
        const serialized: OpenXmlElement[] = revision !== undefined && revision.nests !== undefined
            && segment.some((item: ParagraphItem) => {
                const inner: ItemContentRevision | undefined = item.listRevisionsInternal()[depth + 1];
                return inner !== undefined && revision.nests!(inner);
            })
            ? serializeRevisionSegments(segment, instructionMap, depth + 1)
            : serializeItemSegment(segment, instructionMap);
        if (revision === undefined) {
            out.push(...serialized);
        }
        else {
            const range: { before: OpenXmlElement[]; after: OpenXmlElement[]; } | undefined =
                revision.moveRangeElements === undefined ? undefined : revision.moveRangeElements();
            if (range !== undefined) {
                out.push(...range.before);
            }
            out.push(...wrapAroundHyperlinks(revision, serialized));
            if (range !== undefined) {
                out.push(...range.after);
            }
        }
        at = end;
    }
    return out;
}
/**
 * Wraps serialized content in its tracked change. A `w:hyperlink` cannot be inside `w:ins` or `w:del`, so the change
 * goes inside the hyperlink, around its runs.
 *
 * @param {ItemContentRevision} revision - The tracked change.
 * @param {OpenXmlElement[]} serialized - The serialized content of the change.
 * @returns {OpenXmlElement[]} The elements to write.
 * @private
 */
function wrapAroundHyperlinks(revision: ItemContentRevision, serialized: OpenXmlElement[]): OpenXmlElement[] {
    if (!serialized.some((element: OpenXmlElement): boolean => isWml(element, 'hyperlink'))) {
        return [revision.wrap(serialized)];
    }
    const out: OpenXmlElement[] = [];
    let runs: OpenXmlElement[] = [];
    const flush: () => void = (): void => {
        if (runs.length > 0) {
            out.push(revision.wrap(runs));
            runs = [];
        }
    };
    for (const element of serialized) {
        if (isWml(element, 'hyperlink')) {
            flush();
            out.push({ ...element, children: [revision.wrap(element.children as OpenXmlElement[])] });
        }
        else {
            runs.push(element);
        }
    }
    flush();
    return out;
}
function serializeItemSegment(items: ReadonlyArray<ParagraphItem>, instructionMap: Map<ParagraphItem, boolean>): OpenXmlElement[] {
    const out: OpenXmlElement[] = [];
    let i: number = 0;
    while (i < items.length) {
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
        const item: ParagraphItem = items[i];
        if (item === undefined) {
            i += 1;
            continue;
        }

        // Modeled inline items (bookmarks, hyperlinks, simple fields, markers, ...) serialize themselves.
        if (isSelfSerializingInline(item)) {
            out.push(item.toOpenXml());
            i += 1;
            continue;
        }

        if (isMathItem(item)) {
            out.push(item.toOpenXml());
            i += 1;
            continue;
        }
        if (item instanceof OpaqueParagraphItem) {
            out.push(item.xml);
            i += 1;
            continue;
        }
        if (hasRunOpenXml(item)) {
            out.push(item.toRunOpenXml());
            i += 1;
            continue;
        }
        // Field / FieldMark / TextRange / breaks share WireRunGroup → under w:r
        if (!isWireRunMember(item)) {
            i += 1;
            continue;
        }
        const group: WireRunGroup = item.wireGroup;
        const members: ParagraphItem[] = [item];
        let j: number = i + 1;
        while (j < items.length) {
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
            const next: ParagraphItem = items[j];
            if (next === undefined || !isWireRunMember(next) || next.wireGroup !== group) {
                break;
            }
            members.push(next);
            j += 1;
        }
        out.push(serializeWireGroupItems(group, members, instructionMap));
        i = j;
    }
    return out;
}

// ---------------------------------------------------------------------------
// Compatibility aliases (migration) — prefer concrete class / ParagraphItem names
// ---------------------------------------------------------------------------
/**
 * @deprecated Prefer {@link Break}. Public break view shape used by older APIs.
 * @private
 */
export interface BreakLeaf {
    readonly type: 'break';
    readonly breakType: BreakType;
    readonly clear: BreakClearType;
}
/**
 * @deprecated Prefer {@link Break}.
 * @private
 */
export type BreakItem = Break;
/**
 * @deprecated Prefer {@link CarriageReturn}.
 * @private
 */
export type CarriageReturnItem = CarriageReturn;
/**
 * @deprecated Prefer {@link Symbol}.
 * @private
 */
// eslint-disable-next-line @typescript-eslint/ban-types -- project Symbol class, not the global primitive wrapper
export type SymbolItem = Symbol;
/**
 * @deprecated Prefer {@link ParagraphItemOwner}.
 * @private
 */
export type Owner = ParagraphItemOwner;
/**
 * Concrete paragraph-item instances stored on {@link Paragraph.items}.
 * Discriminated by each subclass’s `type` field for switch/narrowing.
 *
 *  Internal item union. Not part of the public API.
 *
 * @private
 */


/**
 * Public break view (no extras / wireGroup).
 *
 * @param {Break} leaf - The leaf.
 * @returns {BreakLeaf} The result.
 * @private
 */
export function toBreakLeafView(leaf: Break): BreakLeaf {
    return {
        type: 'break',
        breakType: leaf.breakType,
        clear: leaf.clear !== undefined ? leaf.clear : BreakClearType.None
    };
}
