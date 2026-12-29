import { registerAlwaysOnBodyFeatureBootstrap } from '../document/body-always-on';
import { parseBodyBlocks, serializeBodyBlocks } from '../document/body-blocks';
import { DetachedObjectError } from '../../core/errors/docx-error';
import { WordDocument, Body } from '../document/document';
import { FeatureBlock } from '../document/feature-block';
import { Paragraph, BlockContent } from '../document/paragraph';
import { BodyItem } from '../document/body-item';
import { projectBlockToBodyItem, bodyItemToBlock, registerBodyItemAdapter, FeatureBodyBlock } from '../document/body-item-adapters';
import { registerTypedCollectionHooks } from '../document/typed-body-collections';
import {
    CharacterFormat,
    CharacterFormatHost,
    parseCharacterFormat, CharacterFormatSnapshot
} from '../document/character-format';
import { Color, colorFromWire, colorToHexWire } from '../document/color';
import { EntityType } from '../document/entity-type';
import { LocaleIDs, localeIdFromBcp47, localeIdToBcp47 } from '../document/locale-ids';
import { ParagraphItemCollection, ParagraphItemCollectionHost } from '../document/paragraph-item-collection';
import { ParagraphItem, ParagraphItemOwner } from '../document/paragraph-item';
import { Revision } from '../revisions/collection';
import {
    FeatureRunParagraphItem,
    OpaqueParagraphItem,
    serializeParagraphItems,
    TextRange,
    parseTextRangeGroup,
    WireRunGroup
} from '../document/text-range';
import { FeatureRunLeaf } from '../document/feature-run-leaf';
import { cloneInlineItems, parseInlineContainer } from '../document/inline-content';
import { FeatureInline } from '../document/feature-inline';
import { FeatureInlineContent } from '../../core/registry/inline-handlers';
import { elementChildren, isWml, isWmlNamespace, wmlAttr, wmlElement } from '../document/wml';
import {
    featureId,
    registerFeature,
    registerFeatureBlockHandler,
    registerFeatureBlockParagraphWalker,
    registerFeatureInlineHandler,
    visitBlocksInDocumentOrder,
    FeatureId
} from '../../core/registry/index';
import { BodyBlockParseContext } from '../../core/registry/block-handlers';
import { serializeFeatureInline, tryParseFeatureInline } from '../../core/registry/inline-handlers';
import { NamespaceDeclaration, OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { enumValues } from '../../core/compat/object-compat';

const CONTENT_CONTROLS: FeatureId = featureId('content-controls');
/**
 * [MS-DOCX] WordprocessingML 2010 extension namespace
 * (`http://schemas.microsoft.com/office/word/2010/wordml`) — checkbox / `w14`.
 *
 * @private
 */
export const WORDML_2010_NAMESPACE: string = 'http://schemas.microsoft.com/office/word/2010/wordml';
/**
 * [MS-DOCX] WordprocessingML 2012 extension namespace
 * (`http://schemas.microsoft.com/office/word/2012/wordml`) — appearance / color.
 *
 * @private
 */
export const WORDML_2012_NAMESPACE: string = 'http://schemas.microsoft.com/office/word/2012/wordml';
const W14_PREFIX: string = 'w14';
const W15_PREFIX: string = 'w15';
const DEFAULT_CHECKBOX_FONT: string = 'Segoe UI Symbol';
const DEFAULT_CHECKED_SYMBOL: string = '2612';
const DEFAULT_UNCHECKED_SYMBOL: string = '2610';
const DEFAULT_CHECKED_SYMBOL_TEXT: string = '\u2612';
const DEFAULT_UNCHECKED_SYMBOL_TEXT: string = '\u2610';
/**
 * Internal SDT lock wire values (`ST_Lock`).
 *
 * @private
 */
type LockWireValue = 'sdtLocked' | 'contentLocked' | 'unlocked' | 'sdtContentLocked';
/**
 * Specifies the type of a content control.
 *
 * @public
 */
export enum ContentControlType {
    /** Specifies the rich text type. */
    RichText = 'richText',
    /** Specifies the text type. */
    Text = 'plainText',
    /** Specifies the picture type. */
    Picture = 'picture',
    /** Specifies the combo box type. */
    ComboBox = 'comboBox',
    /** Specifies the drop down list type. */
    DropDownList = 'dropDownList',
    /** Specifies the date type. */
    Date = 'date',
    /** Specifies the check box type. */
    CheckBox = 'checkbox',
    /** Specifies the repeating section type (`w15:repeatingSection`). It is read from a document; it cannot be authored. */
    RepeatingSection = 'repeatingSection'
}
/**
 * Specifies the role of a content control inside a repeating section (DocIO `ContentRepeatingType`).
 *
 * @private
 */
export enum ContentRepeatingType {
    /** The control is not part of a repeating section. */
    None = 'none',
    /** The control is a repeating section. */
    RepeatingSection = 'repeatingSection',
    /** The control is one item of a repeating section (`w15:repeatingSectionItem`). */
    RepeatingSectionItem = 'repeatingSectionItem'
}
/**
 * Specifies the appearance of a content control.
 *
 * @public
 */
export enum ContentControlAppearance {
    /** Specifies the bounding box appearance. */
    BoundingBox = 'boundingBox',
    /** Specifies the tags appearance. */
    Tags = 'tags',
    /** Specifies the hidden appearance. */
    Hidden = 'hidden'
}
/**
 * Calendar systems for date content controls.
 *
 * @public
 */
export enum CalendarType {
    /** Specifies the gregorian type. */
    Gregorian = 'gregorian',
    /** Specifies the hijri type. */
    Hijri = 'hijri',
    /** Specifies the hebrew type. */
    Hebrew = 'hebrew',
    /** Specifies the taiwan type. */
    Taiwan = 'taiwan',
    /** Specifies the japan type. */
    Japan = 'japan',
    /** Specifies the thai type. */
    Thai = 'thai',
    /** Specifies the korea type. */
    Korea = 'korea',
    /** Specifies the saka type. */
    Saka = 'saka',
    /** Specifies the gregorian arabic type. */
    GregorianArabic = 'gregorianArabic',
    /** Specifies the gregorian middle east french type. */
    GregorianMiddleEastFrench = 'gregorianMiddleEastFrench',
    /** Specifies the gregorian transliterated english type. */
    GregorianTransliteratedEnglish = 'gregorianTransliteratedEnglish',
    /** Specifies the gregorian transliterated french type. */
    GregorianTransliteratedFrench = 'gregorianTransliteratedFrench',
    /** Specifies the gregorian us locale type. */
    GregorianUsLocale = 'gregorianUsLocale'
}
/**
 * How mapped date data is stored.
 *
 * @public
 */
export enum ContentControlDateStorageFormat {
    /** Specifies the date storage date format. */
    DateStorageDate = 'date',
    /** Specifies the date storage date time format. */
    DateStorageDateTime = 'dateTime',
    /** Specifies the date storage text format. */
    DateStorageText = 'text'
}
/**
 * Checkbox symbol (`w14:checkedState` / `w14:uncheckedState`) — mutable stable identity.
 *
 * @public
 */
export class ContentControlCheckBoxState {
    private fontValue: string | undefined;
    private valueValue: string | undefined;
    private onChange: (() => void) | undefined;
    /**
     *  @private
     *
     * @param {Object} init - The init.
     */
    constructor(init?: { readonly font?: string; readonly value?: string }) {
        this.fontValue = init != null ? init.font : undefined;
        this.valueValue = init != null ? init.value : undefined;
        this.onChange = undefined;
    }
    /**
     *  @private
     *
     * @param {Function} onChange - The on change.
     * @returns {void} Nothing is returned.
     */
    bind(onChange: () => void): void {
        this.onChange = onChange;
    }
    private dirty(): void {
        if (this.onChange !== undefined) {
            this.onChange();
        }
    }
    /**
     * Gets or sets the font name for the checkbox glyph.
     *
     * @public
     */
    get font(): string | undefined {
        return this.fontValue;
    }
    set font(value: string | undefined) {
        this.fontValue = value;
        this.dirty();
    }
    /**
     * Gets or sets the glyph code point / short-hex value.
     *
     * @public
     */
    get value(): string | undefined {
        return this.valueValue;
    }
    set value(value: string | undefined) {
        this.valueValue = value;
        this.dirty();
    }
}
/**
 * Combo-box or drop-down list entry.
 *
 * @public
 */
export class ContentControlListItem {
    private displayTextValue: string | undefined;
    private valueValue: string | undefined;
    private onChange: (() => void) | undefined;
    /**
     * Initializes a new instance of the ContentControlListItem class.
     *
     * @public
     */
    constructor() {
        this.displayTextValue = undefined;
        this.valueValue = undefined;
        this.onChange = undefined;
    }
    /**
     *  @private
     *
     * @param {Function} onChange - The on change.
     * @returns {void} Nothing is returned.
     */
    bind(onChange: () => void): void {
        this.onChange = onChange;
    }
    private dirty(): void {
        if (this.onChange !== undefined) {
            this.onChange();
        }
    }
    /**
     * Gets or sets the display label.
     *
     * @public
     */
    get displayText(): string | undefined {
        return this.displayTextValue;
    }
    set displayText(value: string | undefined) {
        this.displayTextValue = value;
        this.dirty();
    }
    /**
     * Gets or sets the stored value.
     *
     * @public
     */
    get value(): string | undefined {
        return this.valueValue;
    }
    set value(value: string | undefined) {
        this.valueValue = value;
        this.dirty();
    }
}
/**
 * Mutable list of {@link ContentControlListItem} with stable identity.
 *
 * @public
 */
export class ContentControlListItemCollection {
    private readonly items: ContentControlListItem[];
    private onChange: (() => void) | undefined;
    /**
     *  @private
     *
     * @param {ReadonlyArray<ContentControlListItem>} items - The items.
     */
    constructor(items?: ReadonlyArray<ContentControlListItem>) {
        this.items = items != null ? items.slice() : [];
        this.onChange = undefined;
    }
    /**
     *  @private
     *
     * @param {Function} onChange - The on change.
     * @returns {void} Nothing is returned.
     */
    bind(onChange: () => void): void {
        this.onChange = onChange;
        for (const item of this.items) {
            item.bind(onChange);
        }
    }
    private dirty(): void {
        if (this.onChange !== undefined) {
            this.onChange();
        }
    }
    /**
     * Gets the number of list items.
     *
     * @public
     */
    get count(): number {
        return this.items.length;
    }
    /**
     *  Item at zero-based index. @public
     *
     * @returns {ContentControlListItem} - Returns the ContentControlListItem.
     * @param {number} index - Specifies the index.
     */
    getItem(index: number): ContentControlListItem {
        if (index < 0 || index >= this.items.length) {
            throw new RangeError('List item index out of range');
        }
        // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
        return this.items[index];
    }
    /**
     * Creates a copy of the list items in the collection as an array.
     *
     * @returns {ContentControlListItem[]} Returns a copy of the list items as an array.
     * @public
     */
    toArray(): ContentControlListItem[] {
        return this.items.slice();
    }
    /**
     * Adds a list item to the end of the collection.
     *
     * @param {ContentControlListItem} item - Specifies the list item to add.
     * @returns {void} Nothing is returned.
     * @public
     */
    add(item: ContentControlListItem): void {
        if (this.onChange !== undefined) {
            item.bind(this.onChange);
        }
        this.items.push(item);
        this.dirty();
    }
    /**
     * Removes all the list items from the collection.
     *
     * @returns {void} Nothing is returned.
     * @public
     */
    clear(): void {
        this.items.length = 0;
        this.dirty();
    }
    /**
     *  @private
     *
     * @returns {ReadonlyArray<ContentControlListItem>} The result.
     */
    asReadonly(): ReadonlyArray<ContentControlListItem> {
        return this.items;
    }
}
/**
 * Custom XML data binding metadata from `w:sdtPr/w:dataBinding`.
 *
 * @public
 */
export interface ContentControlDataBinding {
    readonly prefixMappings: string | undefined;
    readonly xpath: string;
    readonly storeItemID: string;
    /**
     * Returns a Boolean that represents whether the mapped content is WordML format or not.
     *
     * You can map WordML format or simple text, if data binding of content control supports WordML ("w:14:databinding" or "w:15:databinding" in file level).
     * If true, then mapped content is WordML and preserved as text body item.
     * If false, then mapped contents in not WordML and it is normal string or other.
     *
     * Runtime state (.NET `XmlMapping.IsWordML`): never written to the file (there is no standalone wire element); defaults to
     * `false` and is not resolved here because the library does not evaluate the data store. The flag only classifies the binding
     * for server conversion: a WordML mapping is skipped there instead of being sent as a normal Custom XML mapping, while the
     * content control, its content and the original `w:dataBinding` attributes (kept for DOCX round trip) stay intact. It is
     * preserved by `clone()`.
     *
     * @example
     * ```ts
     * const binding = control.contentControlProperties.dataBinding;
     * if (binding !== undefined) { binding.isWordML = true; }
     * ```
     *
     * @default false
     */
    isWordML: boolean;
}
/**
 * @private
 */
interface ContentControlPropertiesOwner {
    markSdtPrDirty(): void;
    synchronizeCheckboxContent(): void;
}
function locksFromWire(lock: LockWireValue | undefined): {
    lockContentControl: boolean;
    lockContents: boolean;
} {
    if (lock === 'sdtLocked') {
        return { lockContentControl: true, lockContents: false };
    }
    if (lock === 'contentLocked') {
        return { lockContentControl: false, lockContents: true };
    }
    if (lock === 'sdtContentLocked') {
        return { lockContentControl: true, lockContents: true };
    }
    return { lockContentControl: false, lockContents: false };
}
function locksToWire(
    lockContentControl: boolean,
    lockContents: boolean
): LockWireValue | undefined {
    if (lockContentControl && lockContents) {
        return 'sdtContentLocked';
    }
    if (lockContentControl) {
        return 'sdtLocked';
    }
    if (lockContents) {
        return 'contentLocked';
    }
    return undefined;
}
/**
 * Structured document tag properties.
 *
 * @public
 */
export class ContentControlProperties implements CharacterFormatHost {
    private tagValue: string | undefined;
    private titleValue: string | undefined;
    /**
     * @private
     */
    private idValue: number | undefined;
    private lockContentControlValue: boolean;
    private lockContentsValue: boolean;
    /**
     * @private
     */
    private placeholderDocPartValue: string | undefined;
    /**
     * @private
     */
    private dataBindingValue: ContentControlDataBinding | undefined;
    private typeValue: ContentControlType | undefined;
    private contentRepeatingTypeValue: ContentRepeatingType;
    private temporaryValue: boolean;
    private appearanceValue: ContentControlAppearance | undefined;
    private colorValue: Color | undefined;
    private themeColorValue: string | undefined;
    private themeTintValue: string | undefined;
    private themeShadeValue: string | undefined;
    private isCheckedValue: boolean;
    private readonly checkedStateValue: ContentControlCheckBoxState;
    private readonly uncheckedStateValue: ContentControlCheckBoxState;
    private fullDateValue: string | undefined;
    private dateDisplayFormatValue: string | undefined;
    private dateDisplayLocaleValue: LocaleIDs | undefined;
    private dateStorageFormatValue: ContentControlDateStorageFormat | undefined;
    private dateCalendarTypeValue: CalendarType | undefined;
    private readonly contentControlListItemsValue: ContentControlListItemCollection;
    private lastValueValue: string | undefined;
    private multilineValue: boolean | undefined;
    private hasPlaceHolderTextValue: boolean;
    private readonly characterFormatValue: CharacterFormat;
    /**
     * @private
     */
    private residualChildrenValue: ReadonlyArray<OpenXmlElement>;
    private leftoverAttributesValue: ReadonlyArray<OpenXmlAttribute>;
    private namespaceDeclarationsValue: ReadonlyArray<NamespaceDeclaration>;
    private owner: ContentControlPropertiesOwner | undefined;
    /**
     * @param {Object} init - The init.
     * @private
     */
    constructor(init?: {
        readonly tag?: string;
        readonly title?: string;
        readonly id?: number;
        readonly lock?: LockWireValue;
        readonly lockContentControl?: boolean;
        readonly lockContents?: boolean;
        readonly placeholderDocPart?: string;
        readonly dataBinding?: ContentControlDataBinding;
        readonly type?: ContentControlType;
        readonly contentRepeatingType?: ContentRepeatingType;
        readonly temporary?: boolean;
        readonly appearance?: ContentControlAppearance;
        readonly color?: Color;
        readonly themeColor?: string;
        readonly themeTint?: string;
        readonly themeShade?: string;
        readonly isChecked?: boolean;
        readonly checkedState?: ContentControlCheckBoxState;
        readonly uncheckedState?: ContentControlCheckBoxState;
        readonly fullDate?: string;
        readonly dateDisplayFormat?: string;
        readonly dateDisplayLocale?: LocaleIDs;
        readonly dateStorageFormat?: ContentControlDateStorageFormat;
        readonly dateCalendarType?: CalendarType;
        readonly listItems?: ReadonlyArray<ContentControlListItem>;
        readonly lastValue?: string;
        readonly multiline?: boolean;
        readonly hasPlaceHolderText?: boolean;
        readonly characterFormat?: CharacterFormatSnapshot;
        readonly residualChildren?: ReadonlyArray<OpenXmlElement>;
        readonly leftoverAttributes?: ReadonlyArray<OpenXmlAttribute>;
        readonly namespaceDeclarations?: ReadonlyArray<NamespaceDeclaration>;
    }) {
        const src: {
            readonly tag?: string;
            readonly title?: string;
            readonly id?: number;
            readonly lock?: LockWireValue;
            readonly lockContentControl?: boolean;
            readonly lockContents?: boolean;
            readonly placeholderDocPart?: string;
            readonly dataBinding?: ContentControlDataBinding;
            readonly type?: ContentControlType;
            readonly contentRepeatingType?: ContentRepeatingType;
            readonly temporary?: boolean;
            readonly appearance?: ContentControlAppearance;
            readonly color?: Color;
            readonly themeColor?: string;
            readonly themeTint?: string;
            readonly themeShade?: string;
            readonly isChecked?: boolean;
            readonly checkedState?: ContentControlCheckBoxState;
            readonly uncheckedState?: ContentControlCheckBoxState;
            readonly fullDate?: string;
            readonly dateDisplayFormat?: string;
            readonly dateDisplayLocale?: LocaleIDs;
            readonly dateStorageFormat?: ContentControlDateStorageFormat;
            readonly dateCalendarType?: CalendarType;
            readonly listItems?: ReadonlyArray<ContentControlListItem>;
            readonly lastValue?: string;
            readonly multiline?: boolean;
            readonly hasPlaceHolderText?: boolean;
            readonly characterFormat?: CharacterFormatSnapshot;
            readonly residualChildren?: ReadonlyArray<OpenXmlElement>;
            readonly leftoverAttributes?: ReadonlyArray<OpenXmlAttribute>;
            readonly namespaceDeclarations?: ReadonlyArray<NamespaceDeclaration>;
        } = init != null ? init : {};
        this.tagValue = src.tag;
        this.titleValue = src.title;
        this.idValue = src.id;
        const fromLock: { lockContentControl: boolean; lockContents: boolean; } =
            src.lock !== undefined
                ? locksFromWire(src.lock)
                : {
                    lockContentControl: src.lockContentControl === true,
                    lockContents: src.lockContents === true
                };
        this.lockContentControlValue = fromLock.lockContentControl;
        this.lockContentsValue = fromLock.lockContents;
        this.placeholderDocPartValue = src.placeholderDocPart;
        this.dataBindingValue = src.dataBinding;
        this.typeValue = src.type;
        this.temporaryValue = src.temporary === true;
        this.appearanceValue = src.appearance;
        this.colorValue = src.color;
        this.themeColorValue = src.themeColor;
        this.themeTintValue = src.themeTint;
        this.themeShadeValue = src.themeShade;
        this.isCheckedValue = src.isChecked === true;
        this.checkedStateValue =
            src.checkedState != null
                ? src.checkedState
                : new ContentControlCheckBoxState(
                    src.type === 'checkbox'
                        ? { font: DEFAULT_CHECKBOX_FONT, value: DEFAULT_CHECKED_SYMBOL }
                        : undefined
                );
        this.uncheckedStateValue =
            src.uncheckedState != null
                ? src.uncheckedState
                : new ContentControlCheckBoxState(
                    src.type === 'checkbox'
                        ? { font: DEFAULT_CHECKBOX_FONT, value: DEFAULT_UNCHECKED_SYMBOL }
                        : undefined
                );
        this.fullDateValue = src.fullDate;
        this.dateDisplayFormatValue = src.dateDisplayFormat;
        this.dateDisplayLocaleValue = src.dateDisplayLocale;
        this.dateStorageFormatValue = src.dateStorageFormat;
        this.dateCalendarTypeValue = src.dateCalendarType;
        this.contentControlListItemsValue = new ContentControlListItemCollection(src.listItems);
        this.lastValueValue = src.lastValue;
        this.multilineValue = src.multiline;
        this.hasPlaceHolderTextValue = src.hasPlaceHolderText === true;
        this.contentRepeatingTypeValue = src.contentRepeatingType !== undefined ? src.contentRepeatingType : ContentRepeatingType.None;
        this.characterFormatValue = new CharacterFormat(this);
        if (src.characterFormat !== undefined) {
            this.characterFormatValue.hydrate(src.characterFormat);
        }
        this.residualChildrenValue = src.residualChildren != null ? src.residualChildren : [];
        this.leftoverAttributesValue =
            src.leftoverAttributes != null ? src.leftoverAttributes : [];
        this.namespaceDeclarationsValue =
            src.namespaceDeclarations != null ? src.namespaceDeclarations : [];
        this.owner = undefined;
        const mark: () => void = (): void => {
            this.markDirty();
        };
        this.checkedStateValue.bind(mark);
        this.uncheckedStateValue.bind(mark);
        this.contentControlListItemsValue.bind(mark);
    }
    /**
     * Bind owning control so property sets rebuild `sdtPr` on save.
     *
     * @param {ContentControlPropertiesOwner} owner - The owner.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindOwner(owner: ContentControlPropertiesOwner): void {
        this.owner = owner;
    }
    private markDirty(): void {
        if (this.owner !== undefined) {
            this.owner.markSdtPrDirty();
        }
    }
    /**
     * Drop type-specific payloads that do not belong to `type`.
     *
     * @param {ContentControlType | undefined} type - Specifies the type.
     * @returns {void} Nothing.
     */
    private clearPayloadsForType(type: ContentControlType | undefined): void {
        if (type !== 'checkbox') {
            this.isCheckedValue = false;
            this.checkedStateValue.font = undefined;
            this.checkedStateValue.value = undefined;
            this.uncheckedStateValue.font = undefined;
            this.uncheckedStateValue.value = undefined;
        }
        if (type !== 'date') {
            this.fullDateValue = undefined;
            this.dateDisplayFormatValue = undefined;
            this.dateDisplayLocaleValue = undefined;
            this.dateStorageFormatValue = undefined;
            this.dateCalendarTypeValue = undefined;
        }
        if (type !== 'comboBox' && type !== 'dropDownList') {
            this.contentControlListItemsValue.clear();
            this.lastValueValue = undefined;
        }
        if (type !== 'plainText') {
            this.multilineValue = undefined;
        }
    }
    /**
     * Gets or sets the programmatic tag used to identify this content control in code.
     *
     * If undefined, no tag is explicitly specified.
     *
     * @public
     */
    get tag(): string | undefined {
        return this.tagValue;
    }
    set tag(value: string | undefined) {
        this.tagValue = value;
        this.markDirty();
    }
    /**
     * Gets or sets the friendly display name shown as the content-control title in Word.
     *
     * If undefined, no title is explicitly specified.
     *
     * @public
     */
    get title(): string | undefined {
        return this.titleValue;
    }
    set title(value: string | undefined) {
        this.titleValue = value;
        this.markDirty();
    }
    /**
     * Numeric id (`w:sdtPr/w:id/@w:val`). Preserve-only identity from load or
     * author options — not a general post-create editing knob.
     *
     * @private
     */
    get id(): number | undefined {
        return this.idValue;
    }
    /**
     * Gets or sets whether the content-control definition is locked.
     *
     * @public
     */
    get lockContentControl(): boolean {
        return this.lockContentControlValue;
    }
    set lockContentControl(value: boolean) {
        this.lockContentControlValue = value === true;
        if (this.lockContentControlValue) {
            this.temporaryValue = false;
        }
        this.markDirty();
    }
    /**
     * Gets or sets whether the content inside the control is locked.
     *
     * @public
     */
    get lockContents(): boolean {
        return this.lockContentsValue;
    }
    set lockContents(value: boolean) {
        this.lockContentsValue = value === true;
        this.markDirty();
    }
    /**
     * Combined ST_Lock wire value for serialize.
     *
     * @private
     */
    get lockWire(): LockWireValue | undefined {
        return locksToWire(this.lockContentControlValue, this.lockContentsValue);
    }
    /**
     * Placeholder document-part name
     * (`w:sdtPr/w:placeholder/w:docPart/@w:val`).
     *
     * @private
     */
    get placeholderDocPart(): string | undefined {
        return this.placeholderDocPartValue;
    }
    set placeholderDocPart(value: string | undefined) {
        this.placeholderDocPartValue = value;
        this.markDirty();
    }
    /**
     * Custom XML data binding metadata. Detect/preserve only — never resolved
     * against a store or network; no public setter.
     *
     * @private
     */
    get dataBinding(): ContentControlDataBinding | undefined {
        return this.dataBindingValue;
    }
    /**
     * Gets or sets the content-control kind.
     *
     * @public
     */
    get type(): ContentControlType | undefined {
        return this.typeValue;
    }
    set type(value: ContentControlType | undefined) {
        requireAuthorableType(value);
        this.typeValue = value;
        this.clearPayloadsForType(value);
        this.markDirty();
    }
    /**
     * Gets or sets the role of the control in a repeating section: `RepeatingSectionItem` for `w15:repeatingSectionItem`.
     * A repeating section itself is also reported through {@link ContentControlProperties.type}.
     *
     * @private
     */
    get contentRepeatingType(): ContentRepeatingType {
        if (this.contentRepeatingTypeValue !== ContentRepeatingType.None) {
            return this.contentRepeatingTypeValue;
        }
        return this.typeValue === ContentControlType.RepeatingSection ? ContentRepeatingType.RepeatingSection : ContentRepeatingType.None;
    }
    set contentRepeatingType(value: ContentRepeatingType) {
        this.contentRepeatingTypeValue = value;
        this.markDirty();
    }
    /**
     * Gets or sets whether the control is removed after contents are edited once.
     *
     * @public
     */
    get isTemporary(): boolean {
        return this.temporaryValue;
    }
    set isTemporary(value: boolean) {
        this.temporaryValue = value === true;
        if (this.temporaryValue) {
            this.lockContentControlValue = false;
        }
        this.markDirty();
    }
    /**
     *  Compatibility alias for load/serialize paths that used `temporary`.
     *
     * @private
     */
    get temporary(): boolean {
        return this.temporaryValue;
    }
    set temporary(value: boolean | undefined) {
        this.isTemporary = value === true;
    }
    /**
     * Gets or sets how the control chrome is shown.
     *
     * @public
     */
    get appearance(): ContentControlAppearance | undefined {
        return this.appearanceValue;
    }
    set appearance(value: ContentControlAppearance | undefined) {
        this.appearanceValue = value;
        this.markDirty();
    }
    /**
     * Gets or sets the border/chrome color (`Color` API).
     *
     * @public
     */
    get color(): Color | undefined {
        return this.colorValue;
    }
    set color(value: Color | undefined) {
        this.colorValue = value;
        this.markDirty();
    }
    /**
     * @private
     */
    get themeColor(): string | undefined {
        return this.themeColorValue;
    }
    /**
     * @private
     */
    get themeTint(): string | undefined {
        return this.themeTintValue;
    }
    /**
     * @private
     */
    get themeShade(): string | undefined {
        return this.themeShadeValue;
    }
    /**
     * Gets or sets whether a checkbox control is checked.
     *
     * @public
     */
    get isChecked(): boolean {
        return this.isCheckedValue;
    }
    set isChecked(value: boolean) {
        this.isCheckedValue = value === true;
        if (this.typeValue !== ContentControlType.CheckBox) {
            this.typeValue = ContentControlType.CheckBox;
            this.clearPayloadsForType(ContentControlType.CheckBox);
            this.isCheckedValue = value === true;
        }
        this.markDirty();
        if (this.owner !== undefined) {
            this.owner.synchronizeCheckboxContent();
        }
    }
    /**
     * Gets the checked-state symbol (stable identity).
     *
     * @public
     */
    get checkedState(): ContentControlCheckBoxState {
        return this.checkedStateValue;
    }
    /**
     * Gets the unchecked-state symbol (stable identity).
     *
     * @public
     */
    get uncheckedState(): ContentControlCheckBoxState {
        return this.uncheckedStateValue;
    }
    /**
     * Gets or sets the full date/time stored value.
     *
     * @public
     */
    get fullDate(): string | undefined {
        return this.fullDateValue;
    }
    set fullDate(value: string | undefined) {
        this.fullDateValue = value;
        if (value !== undefined && this.typeValue !== ContentControlType.Date) {
            this.typeValue = ContentControlType.Date;
            this.clearPayloadsForType(ContentControlType.Date);
            this.fullDateValue = value;
        }
        this.markDirty();
    }
    /**
     * Gets or sets the display format pattern for the date.
     *
     * @public
     */
    get dateDisplayFormat(): string | undefined {
        return this.dateDisplayFormatValue;
    }
    set dateDisplayFormat(value: string | undefined) {
        this.dateDisplayFormatValue = value;
        if (value !== undefined && this.typeValue !== ContentControlType.Date) {
            this.typeValue = ContentControlType.Date;
            this.clearPayloadsForType(ContentControlType.Date);
            this.dateDisplayFormatValue = value;
        }
        this.markDirty();
    }
    /**
     * Gets or sets the locale used for date display.
     *
     * @public
     */
    get dateDisplayLocale(): LocaleIDs | undefined {
        return this.dateDisplayLocaleValue;
    }
    set dateDisplayLocale(value: LocaleIDs | undefined) {
        this.dateDisplayLocaleValue = value;
        if (value !== undefined && this.typeValue !== ContentControlType.Date) {
            this.typeValue = ContentControlType.Date;
            this.clearPayloadsForType(ContentControlType.Date);
            this.dateDisplayLocaleValue = value;
        }
        this.markDirty();
    }
    /**
     * Gets or sets the date storage format.
     *
     * @public
     */
    get dateStorageFormat(): ContentControlDateStorageFormat | undefined {
        return this.dateStorageFormatValue;
    }
    set dateStorageFormat(value: ContentControlDateStorageFormat | undefined) {
        this.dateStorageFormatValue = value;
        if (value !== undefined && this.typeValue !== ContentControlType.Date) {
            this.typeValue = ContentControlType.Date;
            this.clearPayloadsForType(ContentControlType.Date);
            this.dateStorageFormatValue = value;
        }
        this.markDirty();
    }
    /**
     * Gets or sets the calendar system for the date control.
     *
     * @public
     */
    get dateCalendarType(): CalendarType | undefined {
        return this.dateCalendarTypeValue;
    }
    set dateCalendarType(value: CalendarType | undefined) {
        this.dateCalendarTypeValue = value;
        if (value !== undefined && this.typeValue !== ContentControlType.Date) {
            this.typeValue = ContentControlType.Date;
            this.clearPayloadsForType(ContentControlType.Date);
            this.dateCalendarTypeValue = value;
        }
        this.markDirty();
    }
    /**
     * Gets the combo-box / drop-down list items (stable identity).
     *
     * @public
     */
    get contentControlListItems(): ContentControlListItemCollection {
        return this.contentControlListItemsValue;
    }
    /**
     * Gets or sets the last selected list value.
     *
     * @public
     */
    get lastValue(): string | undefined {
        return this.lastValueValue;
    }
    set lastValue(value: string | undefined) {
        this.lastValueValue = value;
        if (value !== undefined) {
            if (this.typeValue !== ContentControlType.ComboBox && this.typeValue !== ContentControlType.DropDownList) {
                this.typeValue = ContentControlType.DropDownList;
                this.clearPayloadsForType(this.typeValue);
                this.lastValueValue = value;
            }
        }
        this.markDirty();
    }
    /**
     * Gets or sets a value indicating whether a plain-text control accepts multiple lines.
     *
     * @public
     */
    get multiline(): boolean | undefined {
        return this.multilineValue;
    }
    set multiline(value: boolean | undefined) {
        this.multilineValue = value;
        if (value !== undefined) {
            this.typeValue = ContentControlType.Text;
            this.clearPayloadsForType(ContentControlType.Text);
            this.multilineValue = value;
        }
        this.markDirty();
    }
    /**
     * Gets or sets a value indicating whether the placeholder text of the content control is displayed
     * (`w:sdtPr/w:showingPlcHdr`). Defaults to `false`. .NET: `ContentControlProperties.HasPlaceHolderText`.
     *
     * @public
     */
    get hasPlaceHolderText(): boolean {
        return this.hasPlaceHolderTextValue;
    }
    set hasPlaceHolderText(value: boolean) {
        this.hasPlaceHolderTextValue = value === true;
        this.markDirty();
    }
    /**
     * Gets the character format of the content control (`w:sdtPr/w:rPr`).
     * .NET: `ContentControlProperties.CharacterFormat`.
     *
     * @public
     */
    get characterFormat(): CharacterFormat {
        return this.characterFormatValue;
    }
    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    notifyCharacterFormatMutation(): void {
        this.markDirty();
    }
    /**
     * @private
     * Unmodeled `sdtPr` children (including extra kind markers). */
    get residualChildren(): ReadonlyArray<OpenXmlElement> {
        return this.residualChildrenValue;
    }
    /**
     * Leftover attributes on `sdtPr` itself.
     *
     * @private
     */
    get leftoverAttributes(): ReadonlyArray<OpenXmlAttribute> {
        return this.leftoverAttributesValue;
    }
    /**
     * Namespace declarations on `sdtPr`.
     *
     * @private
     */
    get namespaceDeclarations(): ReadonlyArray<NamespaceDeclaration> {
        return this.namespaceDeclarationsValue;
    }
}
// ── XML helpers ─────────────────────────────────────────────────────────────
function isWordMl2010(el: OpenXmlElement, localName: string): boolean {
    return el.namespaceUri === WORDML_2010_NAMESPACE && el.localName === localName;
}
function isWordMl2012(el: OpenXmlElement, localName: string): boolean {
    return el.namespaceUri === WORDML_2012_NAMESPACE && el.localName === localName;
}
function attributeByLocalName(el: OpenXmlElement, localName: string): string | undefined {
    let ts330: any;
    return ((ts330 = el.attributes.find((a: OpenXmlAttribute) => a.localName === localName)), ts330 == null ? undefined : ts330.value);
}
function wmlAttribute(el: OpenXmlElement, localName: string): string | undefined {
    let ts331: any;
    return ((ts331 = el.attributes.find((a: OpenXmlAttribute) => a.localName === localName &&
        (a.namespaceUri === '' || isWmlNamespace(a.namespaceUri) || a.prefix === 'w'))), ts331 == null ? undefined : ts331.value);
}
function wValAttribute(el: OpenXmlElement): string | undefined {
    return wmlAttribute(el, 'val');
}
function anyValAttribute(el: OpenXmlElement): string | undefined {
    return attributeByLocalName(el, 'val');
}
function parseStOnOff(raw: string | undefined): boolean | undefined {
    if (raw === undefined || raw.length === 0) {
        return true;
    }
    const normalized: string = raw.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'on') {
        return true;
    }
    if (normalized === 'false' || normalized === '0' || normalized === 'off') {
        return false;
    }
    return undefined;
}
function parseDecimalId(raw: string | undefined): number | undefined {
    if (raw === undefined || !/^-?\d+$/.test(raw)) {
        return undefined;
    }
    return Number.parseInt(raw, 10);
}
function parseLockWire(raw: string | undefined): LockWireValue | undefined {
    if (raw === 'sdtLocked' ||
        raw === 'contentLocked' ||
        raw === 'unlocked' ||
        raw === 'sdtContentLocked') {
        return raw;
    }
    return undefined;
}
function parseAppearance(raw: string | undefined): ContentControlAppearance | undefined {
    return enumValues<ContentControlAppearance>(ContentControlAppearance).find((v: ContentControlAppearance) => v === raw);
}
function parseDateStorageFormat(raw: string | undefined): ContentControlDateStorageFormat | undefined {
    return enumValues<ContentControlDateStorageFormat>(ContentControlDateStorageFormat)
        .find((v: ContentControlDateStorageFormat) => v === raw);
}
/** `ST_CalendarType` names that differ from the {@link CalendarType} value. */
const CALENDAR_WIRE: ReadonlyArray<{ readonly wire: string; readonly type: CalendarType }> = [
    { wire: 'gregorianMeFrench', type: CalendarType.GregorianMiddleEastFrench },
    { wire: 'gregorianUs', type: CalendarType.GregorianUsLocale },
    { wire: 'gregorianXlitEnglish', type: CalendarType.GregorianTransliteratedEnglish },
    { wire: 'gregorianXlitFrench', type: CalendarType.GregorianTransliteratedFrench }
];
function calendarTypeToWire(type: CalendarType): string {
    const entry: { readonly wire: string } = CALENDAR_WIRE.find((e: { readonly type: CalendarType }) => e.type === type);
    return entry === undefined ? type : entry.wire;
}
function parseCalendarType(raw: string | undefined): CalendarType | undefined {
    const entry: { readonly type: CalendarType } = CALENDAR_WIRE.find((e: { readonly wire: string }) => e.wire === raw);
    if (entry !== undefined) {
        return entry.type;
    }
    return enumValues<CalendarType>(CalendarType).find((v: CalendarType) => v === raw);
}
function unqualifiedAttribute(el: OpenXmlElement, localName: string): string | undefined {
    let ts332: any;
    return ((ts332 = el.attributes.find((a: OpenXmlAttribute) => a.localName === localName &&
        (a.namespaceUri === '' ||
            a.prefix === 'w' ||
            a.namespaceUri.includes('wordprocessingml') ||
            a.namespaceUri === WORDML_2010_NAMESPACE ||
            a.namespaceUri === WORDML_2012_NAMESPACE))), ts332 == null ? undefined : ts332.value);
}
function parseDataBinding(element: OpenXmlElement): ContentControlDataBinding | undefined {
    if (!isWml(element, 'dataBinding')) {
        return undefined;
    }
    const xpath: string = unqualifiedAttribute(element, 'xpath');
    const storeItemID: string = unqualifiedAttribute(element, 'storeItemID');
    if (xpath === undefined || xpath.length === 0 || storeItemID === undefined || storeItemID.length === 0) {
        return undefined;
    }
    const prefixMappings: string = unqualifiedAttribute(element, 'prefixMappings');
    return { prefixMappings, xpath, storeItemID, isWordML: false };
}
function nsAttr(namespaceUri: string, prefix: string, localName: string, value: string): OpenXmlAttribute {
    return { namespaceUri, localName, prefix, value };
}
function nsElement(namespaceUri: string, prefix: string, localName: string, options?: {
    readonly attributes?: ReadonlyArray<OpenXmlAttribute>;
    readonly children?: ReadonlyArray<OpenXmlChild>;
    readonly namespaceDeclarations?: ReadonlyArray<NamespaceDeclaration>;
}): OpenXmlElement {
    let ts333: any; let ts334: any; let ts335: any;
    return {
        kind: 'element',
        namespaceUri,
        localName,
        prefix,
        attributes: ((ts333 = options == null ? undefined : options.attributes), ts333 != null ? ts333 : []),
        namespaceDeclarations: ((ts334 = options == null ? undefined : options.namespaceDeclarations), ts334 != null ? ts334 : []),
        children: ((ts335 = options == null ? undefined : options.children), ts335 != null ? ts335 : [])
    };
}
function serializeOnOffWml(localName: string, value: boolean): OpenXmlElement {
    if (value) {
        return wmlElement(localName);
    }
    return wmlElement(localName, { attributes: [wmlAttr('val', 'false')] });
}
function serializeOnOffNs(namespaceUri: string, prefix: string, localName: string, value: boolean): OpenXmlElement {
    if (value) {
        return nsElement(namespaceUri, prefix, localName);
    }
    return nsElement(namespaceUri, prefix, localName, {
        attributes: [nsAttr(namespaceUri, prefix, 'val', '0')]
    });
}
// ── Kind local-name maps ────────────────────────────────────────────────────
/** Authorable kinds only — public ContentControlType. */
const WML_TYPE_LOCAL_TO_TYPE: ReadonlyMap<string, ContentControlType> = new Map<string, ContentControlType>([
    ['comboBox', ContentControlType.ComboBox],
    ['date', ContentControlType.Date],
    ['dropDownList', ContentControlType.DropDownList],
    ['picture', ContentControlType.Picture],
    ['richText', ContentControlType.RichText],
    ['text', ContentControlType.Text]
]);
const TYPE_TO_WML_LOCAL: ReadonlyMap<ContentControlType, string> = new Map<ContentControlType, string>([
    [ContentControlType.ComboBox, 'comboBox'],
    [ContentControlType.Date, 'date'],
    [ContentControlType.DropDownList, 'dropDownList'],
    [ContentControlType.Picture, 'picture'],
    [ContentControlType.RichText, 'richText'],
    [ContentControlType.Text, 'text'],
    [ContentControlType.CheckBox, 'checkbox']
]);
/** Non-authorable WML kind local names preserved as residual. */
const NON_AUTHORABLE_KIND_LOCALS: Set<string> = new Set<string>([
    'equation',
    'docPartObj',
    'docPartList',
    'citation',
    'group',
    'bibliography'
]);
const AUTHORABLE_TYPES: Set<ContentControlType> = new Set<ContentControlType>([
    ContentControlType.ComboBox,
    ContentControlType.Date,
    ContentControlType.DropDownList,
    ContentControlType.Picture,
    ContentControlType.RichText,
    ContentControlType.Text,
    ContentControlType.CheckBox
]);
function isWmlTypeLocalName(localName: string): boolean {
    return WML_TYPE_LOCAL_TO_TYPE.has(localName) || NON_AUTHORABLE_KIND_LOCALS.has(localName);
}
function requireAuthorableType(value: ContentControlType | undefined): void {
    if (value === undefined) {
        return;
    }
    if (!AUTHORABLE_TYPES.has(value)) {
        throw new Error(`Content control type '${value}' is not authorable.`);
    }
}
// ── Kind-specific parsers ───────────────────────────────────────────────────
function parseListItems(kindEl: OpenXmlElement): {
    readonly items: ContentControlListItem[];
    readonly lastValue: string | undefined;
} {
    const items: ContentControlListItem[] = [];
    for (const child of elementChildren(kindEl)) {
        if (!isWml(child, 'listItem')) {
            continue;
        }
        const item: ContentControlListItem = new ContentControlListItem();
        item.displayText = unqualifiedAttribute(child, 'displayText');
        item.value = unqualifiedAttribute(child, 'value');
        items.push(item);
    }
    return {
        items,
        lastValue: unqualifiedAttribute(kindEl, 'lastValue')
    };
}
function parseDateFields(kindEl: OpenXmlElement): {
    readonly fullDate: string | undefined;
    readonly dateDisplayFormat: string | undefined;
    readonly dateDisplayLocale: LocaleIDs | undefined;
    readonly dateStorageFormat: ContentControlDateStorageFormat | undefined;
    readonly dateCalendarType: CalendarType | undefined;
} {
    let dateDisplayFormat: string | undefined;
    let dateDisplayLocale: LocaleIDs | undefined;
    let dateStorageFormat: ContentControlDateStorageFormat | undefined;
    let dateCalendarType: CalendarType | undefined;
    for (const child of elementChildren(kindEl)) {
        if (isWml(child, 'dateFormat')) {
            dateDisplayFormat = wValAttribute(child);
            continue;
        }
        if (isWml(child, 'lid')) {
            const lid: string = wValAttribute(child);
            if (lid !== undefined) {
                dateDisplayLocale = localeIdFromBcp47(lid);
            }
            continue;
        }
        if (isWml(child, 'storeMappedDataAs')) {
            dateStorageFormat = parseDateStorageFormat(wValAttribute(child));
            continue;
        }
        if (isWml(child, 'calendar')) {
            dateCalendarType = parseCalendarType(wValAttribute(child));
        }
    }
    return {
        fullDate: unqualifiedAttribute(kindEl, 'fullDate'),
        dateDisplayFormat,
        dateDisplayLocale,
        dateStorageFormat,
        dateCalendarType
    };
}
function parseCheckboxState(el: OpenXmlElement): ContentControlCheckBoxState {
    return new ContentControlCheckBoxState({
        font: attributeByLocalName(el, 'font'),
        value: attributeByLocalName(el, 'val')
    });
}
function parseCheckboxFields(kindEl: OpenXmlElement): {
    readonly isChecked: boolean;
    readonly checkedState: ContentControlCheckBoxState;
    readonly uncheckedState: ContentControlCheckBoxState;
} {
    let isChecked: boolean = false;
    let checkedState: ContentControlCheckBoxState = new ContentControlCheckBoxState();
    let uncheckedState: ContentControlCheckBoxState = new ContentControlCheckBoxState();
    for (const child of elementChildren(kindEl)) {
        if (isWordMl2010(child, 'checked')) {
            const parsed: boolean = parseStOnOff(anyValAttribute(child));
            isChecked = parsed != null ? parsed : true;
            continue;
        }
        if (isWordMl2010(child, 'checkedState')) {
            checkedState = parseCheckboxState(child);
            continue;
        }
        if (isWordMl2010(child, 'uncheckedState')) {
            uncheckedState = parseCheckboxState(child);
        }
    }
    return { isChecked, checkedState, uncheckedState };
}
function parseColorFields(el: OpenXmlElement): {
    readonly color: Color | undefined;
    readonly themeColor: string | undefined;
    readonly themeTint: string | undefined;
    readonly themeShade: string | undefined;
} {
    const val: string = attributeByLocalName(el, 'val');
    return {
        // `auto` means no explicit color (DocIO maps it to an empty color); do not resolve it to black.
        color: val !== undefined && val.length > 0 && val.trim().toLowerCase() !== 'auto' ? colorFromWire(val) : undefined,
        themeColor: attributeByLocalName(el, 'themeColor'),
        themeTint: attributeByLocalName(el, 'themeTint'),
        themeShade: attributeByLocalName(el, 'themeShade')
    };
}
/**
 * Clone a ContentControlProperties object.
 *
 * All properties are copied independently; the result is detached.
 *
 * @param {ContentControlProperties} source - Properties to clone
 * @returns {ContentControlProperties} Cloned properties
 * @private
 */
function cloneContentControlProperties(source: ContentControlProperties): ContentControlProperties {
    const cloned: ContentControlProperties = new ContentControlProperties({
        tag: source.tag,
        title: source.title,
        id: source.id,
        lockContentControl: source.lockContentControl,
        lockContents: source.lockContents,
        placeholderDocPart: source.placeholderDocPart,
        dataBinding: source.dataBinding === undefined ? undefined : { ...source.dataBinding },
        type: source.type,
        contentRepeatingType: source.contentRepeatingType === ContentRepeatingType.RepeatingSection
            ? undefined : source.contentRepeatingType,
        temporary: source.temporary,
        appearance: source.appearance,
        color: source.color,
        themeColor: source.themeColor,
        themeTint: source.themeTint,
        themeShade: source.themeShade,
        isChecked: source.isChecked,
        checkedState: source.checkedState,
        uncheckedState: source.uncheckedState,
        fullDate: source.fullDate,
        dateDisplayFormat: source.dateDisplayFormat,
        dateDisplayLocale: source.dateDisplayLocale,
        dateStorageFormat: source.dateStorageFormat,
        dateCalendarType: source.dateCalendarType,
        listItems: source.contentControlListItems.asReadonly(),
        lastValue: source.lastValue,
        multiline: source.multiline,
        hasPlaceHolderText: source.hasPlaceHolderText,
        // clone() deep-copies the mutable records, so the snapshot is not shared with the source.
        characterFormat: source.characterFormat.clone().snapshot(),
        residualChildren: source.residualChildren,
        leftoverAttributes: source.leftoverAttributes,
        namespaceDeclarations: source.namespaceDeclarations
    });
    return cloned;
}

function parseContentControlProperties(sdtPr: OpenXmlElement | undefined): ContentControlProperties | undefined {
    if (sdtPr === undefined || !isWml(sdtPr, 'sdtPr')) {
        return undefined;
    }
    let tag: string | undefined;
    let title: string | undefined;
    let id: number | undefined;
    let lock: LockWireValue | undefined;
    let placeholderDocPart: string | undefined;
    let dataBinding: ContentControlDataBinding | undefined;
    let type: ContentControlType | undefined;
    let temporary: boolean | undefined;
    let appearance: ContentControlAppearance | undefined;
    let color: Color | undefined;
    let themeColor: string | undefined;
    let themeTint: string | undefined;
    let themeShade: string | undefined;
    let isChecked: boolean | undefined;
    let checkedState: ContentControlCheckBoxState | undefined;
    let uncheckedState: ContentControlCheckBoxState | undefined;
    let fullDate: string | undefined;
    let dateDisplayFormat: string | undefined;
    let dateDisplayLocale: LocaleIDs | undefined;
    let dateStorageFormat: ContentControlDateStorageFormat | undefined;
    let dateCalendarType: CalendarType | undefined;
    let listItems: ReadonlyArray<ContentControlListItem> | undefined;
    let lastValue: string | undefined;
    let multiline: boolean | undefined;
    let hasPlaceHolderText: boolean | undefined;
    let characterFormat: CharacterFormatSnapshot | undefined;
    let contentRepeatingType: ContentRepeatingType = ContentRepeatingType.None;
    const residualChildren: OpenXmlElement[] = [];
    let sawAlias: boolean = false;
    let sawTag: boolean = false;
    let sawId: boolean = false;
    let sawLock: boolean = false;
    let sawPlaceholder: boolean = false;
    let sawTemporary: boolean = false;
    let sawDataBinding: boolean = false;
    let sawAppearance: boolean = false;
    let sawColor: boolean = false;
    let sawKind: boolean = false;
    let sawShowingPlcHdr: boolean = false;
    let sawRPr: boolean = false;
    for (const child of elementChildren(sdtPr)) {
        if (isWml(child, 'rPr') && !sawRPr) {
            sawRPr = true;
            characterFormat = parseCharacterFormat(child);
            continue;
        }
        if (isWml(child, 'showingPlcHdr') && !sawShowingPlcHdr) {
            sawShowingPlcHdr = true;
            const parsedShowing: boolean = parseStOnOff(wValAttribute(child));
            hasPlaceHolderText = parsedShowing != null ? parsedShowing : true;
            continue;
        }
        if (isWml(child, 'alias') && !sawAlias) {
            sawAlias = true;
            title = wValAttribute(child);
            continue;
        }
        if (isWml(child, 'tag') && !sawTag) {
            sawTag = true;
            tag = wValAttribute(child);
            continue;
        }
        if (isWml(child, 'id') && !sawId) {
            sawId = true;
            id = parseDecimalId(wValAttribute(child));
            continue;
        }
        if (isWml(child, 'lock') && !sawLock) {
            sawLock = true;
            lock = parseLockWire(wValAttribute(child));
            continue;
        }
        if (isWml(child, 'placeholder') && !sawPlaceholder) {
            sawPlaceholder = true;
            for (const placeholderChild of elementChildren(child)) {
                if (isWml(placeholderChild, 'docPart')) {
                    placeholderDocPart = wValAttribute(placeholderChild);
                }
            }
            continue;
        }
        if (isWml(child, 'temporary') && !sawTemporary) {
            sawTemporary = true;
            const parsed: boolean = parseStOnOff(wValAttribute(child));
            temporary = parsed != null ? parsed : true;
            continue;
        }
        if (isWml(child, 'dataBinding') && !sawDataBinding) {
            sawDataBinding = true;
            const binding: ContentControlDataBinding = parseDataBinding(child);
            if (binding !== undefined) {
                dataBinding = binding;
                continue;
            }
            residualChildren.push(child);
            continue;
        }
        if (isWordMl2012(child, 'appearance') && !sawAppearance) {
            sawAppearance = true;
            const parsed: ContentControlAppearance = parseAppearance(anyValAttribute(child));
            if (parsed !== undefined) {
                appearance = parsed;
                continue;
            }
            residualChildren.push(child);
            continue;
        }
        if (isWordMl2012(child, 'color') && !sawColor) {
            sawColor = true;
            const parsed: { readonly color: Color; readonly themeColor: string; readonly themeTint: string; readonly themeShade: string } =
                parseColorFields(child);
            if (parsed.color !== undefined ||
                parsed.themeColor !== undefined ||
                parsed.themeTint !== undefined ||
                parsed.themeShade !== undefined) {
                color = parsed.color;
                themeColor = parsed.themeColor;
                themeTint = parsed.themeTint;
                themeShade = parsed.themeShade;
                continue;
            }
            residualChildren.push(child);
            continue;
        }
        if (isWordMl2012(child, 'repeatingSectionItem') && contentRepeatingType === ContentRepeatingType.None) {
            contentRepeatingType = ContentRepeatingType.RepeatingSectionItem;
            continue;
        }
        if (isWordMl2012(child, 'repeatingSection')) {
            if (!sawKind) {
                sawKind = true;
                type = ContentControlType.RepeatingSection;
                continue;
            }
            residualChildren.push(child);
            continue;
        }
        if (isWordMl2010(child, 'checkbox')) {
            if (!sawKind) {
                sawKind = true;
                type = ContentControlType.CheckBox;
                const cb: {
                    readonly isChecked: boolean;
                    readonly checkedState: ContentControlCheckBoxState;
                    readonly uncheckedState: ContentControlCheckBoxState;
                } = parseCheckboxFields(child);
                isChecked = cb.isChecked;
                checkedState = cb.checkedState;
                uncheckedState = cb.uncheckedState;
                continue;
            }
            residualChildren.push(child);
            continue;
        }
        if (isWmlNamespace(child.namespaceUri) && isWmlTypeLocalName(child.localName)) {
            if (!sawKind) {
                sawKind = true;
                if (NON_AUTHORABLE_KIND_LOCALS.has(child.localName)) {
                    residualChildren.push(child);
                    continue;
                }
                const mapped: ContentControlType = WML_TYPE_LOCAL_TO_TYPE.get(child.localName);
                if (mapped === undefined) {
                    residualChildren.push(child);
                    continue;
                }
                type = mapped;
                if (mapped === 'plainText') {
                    multiline = parseStOnOff(wmlAttribute(child, 'multiLine'));
                }
                else if (mapped === 'date') {
                    const d: {
                        readonly fullDate: string;
                        readonly dateDisplayFormat: string;
                        readonly dateDisplayLocale: LocaleIDs;
                        readonly dateStorageFormat: ContentControlDateStorageFormat;
                        readonly dateCalendarType: CalendarType;
                    } = parseDateFields(child);
                    fullDate = d.fullDate;
                    dateDisplayFormat = d.dateDisplayFormat;
                    dateDisplayLocale = d.dateDisplayLocale;
                    dateStorageFormat = d.dateStorageFormat;
                    dateCalendarType = d.dateCalendarType;
                }
                else if (mapped === 'comboBox' || mapped === 'dropDownList') {
                    const list: { readonly items: ContentControlListItem[]; readonly lastValue: string; } = parseListItems(child);
                    listItems = list.items;
                    lastValue = list.lastValue;
                }
                continue;
            }
            residualChildren.push(child);
            continue;
        }
        residualChildren.push(child);
    }
    return new ContentControlProperties({
        tag,
        title,
        id,
        lock,
        placeholderDocPart,
        dataBinding,
        type,
        contentRepeatingType,
        temporary,
        appearance,
        color,
        themeColor,
        themeTint,
        themeShade,
        isChecked,
        checkedState,
        uncheckedState,
        fullDate,
        dateDisplayFormat,
        dateDisplayLocale,
        dateStorageFormat,
        dateCalendarType,
        listItems,
        lastValue,
        multiline,
        hasPlaceHolderText,
        characterFormat,
        residualChildren,
        leftoverAttributes: [...sdtPr.attributes],
        namespaceDeclarations: sdtPr.namespaceDeclarations
    });
}
// ── Serialize modeled sdtPr ─────────────────────────────────────────────────
function serializeListItem(item: ContentControlListItem): OpenXmlElement {
    const attributes: OpenXmlAttribute[] = [];
    if (item.displayText !== undefined) {
        attributes.push(wmlAttr('displayText', item.displayText));
    }
    if (item.value !== undefined) {
        attributes.push(wmlAttr('value', item.value));
    }
    return wmlElement('listItem', { attributes });
}
function serializeDateElement(properties: ContentControlProperties): OpenXmlElement {
    const children: OpenXmlElement[] = [];
    if (properties.dateDisplayFormat !== undefined) {
        children.push(wmlElement('dateFormat', { attributes: [wmlAttr('val', properties.dateDisplayFormat)] }));
    }
    if (properties.dateDisplayLocale !== undefined) {
        const bcp47: string = localeIdToBcp47(properties.dateDisplayLocale);
        if (bcp47 !== undefined) {
            children.push(wmlElement('lid', { attributes: [wmlAttr('val', bcp47)] }));
        }
    }
    if (properties.dateStorageFormat !== undefined) {
        children.push(wmlElement('storeMappedDataAs', {
            attributes: [wmlAttr('val', properties.dateStorageFormat)]
        }));
    }
    if (properties.dateCalendarType !== undefined) {
        children.push(wmlElement('calendar', { attributes: [wmlAttr('val', calendarTypeToWire(properties.dateCalendarType))] }));
    }
    const attributes: OpenXmlAttribute[] = [];
    if (properties.fullDate !== undefined) {
        attributes.push(wmlAttr('fullDate', properties.fullDate));
    }
    return wmlElement('date', { attributes, children });
}
function serializeCheckboxStateElement(localName: string, state: ContentControlCheckBoxState): OpenXmlElement {
    const attrs: OpenXmlAttribute[] = [];
    if (state.font !== undefined) {
        attrs.push(nsAttr(WORDML_2010_NAMESPACE, W14_PREFIX, 'font', state.font));
    }
    if (state.value !== undefined) {
        attrs.push(nsAttr(WORDML_2010_NAMESPACE, W14_PREFIX, 'val', state.value));
    }
    return nsElement(WORDML_2010_NAMESPACE, W14_PREFIX, localName, { attributes: attrs });
}
function serializeCheckboxElement(properties: ContentControlProperties): OpenXmlElement {
    const children: OpenXmlElement[] = [
        nsElement(WORDML_2010_NAMESPACE, W14_PREFIX, 'checked', {
            attributes: [
                nsAttr(WORDML_2010_NAMESPACE, W14_PREFIX, 'val', properties.isChecked ? '1' : '0')
            ]
        }),
        serializeCheckboxStateElement('checkedState', properties.checkedState),
        serializeCheckboxStateElement('uncheckedState', properties.uncheckedState)
    ];
    return nsElement(WORDML_2010_NAMESPACE, W14_PREFIX, 'checkbox', { children });
}
function serializeTypeElement(properties: ContentControlProperties): OpenXmlElement | undefined {
    const type: ContentControlType = properties.type;
    if (type === undefined) {
        return undefined;
    }
    if (type === 'checkbox') {
        return serializeCheckboxElement(properties);
    }
    if (type === 'repeatingSection') {
        return nsElement(WORDML_2012_NAMESPACE, W15_PREFIX, 'repeatingSection');
    }
    if (type === 'date') {
        return serializeDateElement(properties);
    }
    if (type === 'comboBox' || type === 'dropDownList') {
        const localName: string = type === 'comboBox' ? 'comboBox' : 'dropDownList';
        const children: OpenXmlElement[] = properties.contentControlListItems.asReadonly().map(serializeListItem);
        const attributes: OpenXmlAttribute[] = [];
        if (properties.lastValue !== undefined) {
            attributes.push(wmlAttr('lastValue', properties.lastValue));
        }
        return wmlElement(localName, { attributes, children });
    }
    if (type === 'plainText') {
        const attributes: OpenXmlAttribute[] = [];
        if (properties.multiline !== undefined) {
            attributes.push(wmlAttr('multiLine', properties.multiline ? '1' : '0'));
        }
        return wmlElement('text', { attributes });
    }
    const localName: string = TYPE_TO_WML_LOCAL.get(type);
    if (localName === undefined) {
        return undefined;
    }
    return wmlElement(localName);
}
function serializeDataBinding(binding: ContentControlDataBinding): OpenXmlElement {
    const attributes: OpenXmlAttribute[] = [];
    if (binding.prefixMappings !== undefined) {
        attributes.push(wmlAttr('prefixMappings', binding.prefixMappings));
    }
    attributes.push(wmlAttr('xpath', binding.xpath));
    attributes.push(wmlAttr('storeItemID', binding.storeItemID));
    return wmlElement('dataBinding', { attributes });
}
function serializeAppearance(appearance: ContentControlAppearance): OpenXmlElement {
    return nsElement(WORDML_2012_NAMESPACE, W15_PREFIX, 'appearance', {
        attributes: [nsAttr(WORDML_2012_NAMESPACE, W15_PREFIX, 'val', appearance)]
    });
}
function serializeColor(properties: ContentControlProperties): OpenXmlElement | undefined {
    const hex: string = properties.color !== undefined ? colorToHexWire(properties.color) : undefined;
    const themeColor: string = properties.themeColor;
    const themeTint: string = properties.themeTint;
    const themeShade: string = properties.themeShade;
    if (hex === undefined && themeColor === undefined && themeTint === undefined && themeShade === undefined) {
        return undefined;
    }
    const attributes: OpenXmlAttribute[] = [];
    if (hex !== undefined) {
        attributes.push(wmlAttr('val', hex));
    }
    if (themeColor !== undefined) {
        attributes.push(nsAttr(WORDML_2012_NAMESPACE, W15_PREFIX, 'themeColor', themeColor));
    }
    if (themeTint !== undefined) {
        attributes.push(nsAttr(WORDML_2012_NAMESPACE, W15_PREFIX, 'themeTint', themeTint));
    }
    if (themeShade !== undefined) {
        attributes.push(nsAttr(WORDML_2012_NAMESPACE, W15_PREFIX, 'themeShade', themeShade));
    }
    return nsElement(WORDML_2012_NAMESPACE, W15_PREFIX, 'color', { attributes });
}
/**
 * Build `w:sdtPr` from modeled properties + residual.
 *
 * Child order follows Transitional `CT_SdtPr` sequence for WML members, with
 * MS `appearance`/`color` after `temporary` and the kind choice last among
 * modeled members, then residual unknowns.
 *
 * @param {ContentControlProperties} properties - Specifies the properties.
 * @returns {OpenXmlElement} Returns the result.
 */
function buildSdtPrFromProperties(properties: ContentControlProperties): OpenXmlElement {
    const children: OpenXmlElement[] = [];
    const rPrChildren: OpenXmlElement[] = properties.characterFormat.buildRPrChildren();
    if (rPrChildren.length > 0) {
        children.push(wmlElement('rPr', { children: rPrChildren }));
    }
    if (properties.title !== undefined) {
        children.push(wmlElement('alias', { attributes: [wmlAttr('val', properties.title)] }));
    }
    if (properties.tag !== undefined) {
        children.push(wmlElement('tag', { attributes: [wmlAttr('val', properties.tag)] }));
    }
    if (properties.id !== undefined) {
        children.push(wmlElement('id', { attributes: [wmlAttr('val', String(properties.id))] }));
    }
    const lockWire: LockWireValue = properties.lockWire;
    if (lockWire !== undefined) {
        children.push(wmlElement('lock', { attributes: [wmlAttr('val', lockWire)] }));
    }
    if (properties.placeholderDocPart !== undefined) {
        children.push(wmlElement('placeholder', {
            children: [
                wmlElement('docPart', {
                    attributes: [wmlAttr('val', properties.placeholderDocPart)]
                })
            ]
        }));
    }
    if (properties.isTemporary) {
        children.push(serializeOnOffWml('temporary', true));
    }
    if (properties.hasPlaceHolderText) {
        children.push(wmlElement('showingPlcHdr'));
    }
    if (properties.appearance !== undefined) {
        children.push(serializeAppearance(properties.appearance));
    }
    const colorEl: OpenXmlElement = serializeColor(properties);
    if (colorEl !== undefined) {
        children.push(colorEl);
    }
    if (properties.dataBinding !== undefined) {
        children.push(serializeDataBinding(properties.dataBinding));
    }
    const kindEl: OpenXmlElement = serializeTypeElement(properties);
    if (kindEl !== undefined) {
        children.push(kindEl);
    }
    if (properties.contentRepeatingType === ContentRepeatingType.RepeatingSectionItem) {
        children.push(nsElement(WORDML_2012_NAMESPACE, W15_PREFIX, 'repeatingSectionItem'));
    }
    for (const residual of properties.residualChildren) {
        children.push(residual);
    }
    const namespaceDeclarations: NamespaceDeclaration[] = [...properties.namespaceDeclarations];
    const needW14: boolean = properties.type === 'checkbox' ||
        namespaceDeclarations.some((d: NamespaceDeclaration) => d.namespaceUri === WORDML_2010_NAMESPACE);
    const needW15: boolean = properties.appearance !== undefined ||
        properties.type === ContentControlType.RepeatingSection ||
        properties.contentRepeatingType === ContentRepeatingType.RepeatingSectionItem ||
        properties.color !== undefined ||
        properties.themeColor !== undefined ||
        namespaceDeclarations.some((d: NamespaceDeclaration) => d.namespaceUri === WORDML_2012_NAMESPACE);
    if (needW14 && !namespaceDeclarations.some((d: NamespaceDeclaration) => d.namespaceUri === WORDML_2010_NAMESPACE)) {
        namespaceDeclarations.push({ prefix: W14_PREFIX, namespaceUri: WORDML_2010_NAMESPACE });
    }
    if (needW15 && !namespaceDeclarations.some((d: NamespaceDeclaration) => d.namespaceUri === WORDML_2012_NAMESPACE)) {
        namespaceDeclarations.push({ prefix: W15_PREFIX, namespaceUri: WORDML_2012_NAMESPACE });
    }
    return wmlElement('sdtPr', {
        attributes: properties.leftoverAttributes,
        namespaceDeclarations,
        children
    });
}
// ── Inline content helpers ──────────────────────────────────────────────────
type ContentControlInlineItem =
    | { readonly type: 'item'; readonly item: ParagraphItem }
    | { readonly type: 'opaque'; readonly xml: OpenXmlElement }
    | FeatureInlineContent;
const detachedRunOwner: ParagraphItemOwner = {
    assertAttachedItem(): void {
        return;
    }
};
function parseInlineContent(children: ReadonlyArray<OpenXmlChild>, owner: ParagraphItemOwner): ContentControlInlineItem[] {
    const inlines: ContentControlInlineItem[] = [];
    for (const child of children) {
        if (child.kind !== 'element') {
            continue;
        }
        const element: OpenXmlElement = child;
        if (isWml(element, 'r')) {
            // Parse the w:r element using parseTextRangeGroup to extract all paragraph items,
            // including feature run leaves like Pictures, breaks, symbols, etc.
            // The owner is undefined here; it will be set when items are attached to the
            // inline content control's collection.
            const groupItems: ParagraphItem[] = parseTextRangeGroup(element, undefined);
            for (const item of groupItems) {
                inlines.push({ type: 'item', item });
            }
            continue;
        }
        const nested: ParagraphItem[] | undefined = parseInlineContainer(element);
        if (nested !== undefined) {
            for (const item of nested) {
                inlines.push({ type: 'item', item });
            }
            continue;
        }
        const feature: FeatureInlineContent = tryParseFeatureInline(element);
        if (feature !== undefined) {
            inlines.push(feature);
            continue;
        }
        inlines.push({ type: 'opaque', xml: element });
    }
    return inlines;
}
function serializeInlineContent(inlines: ReadonlyArray<ContentControlInlineItem>): OpenXmlElement[] {
    const out: OpenXmlElement[] = [];
    for (const inline of inlines) {
        if (inline.type === 'item') {
            // Serialize the concrete paragraph item
            const serialized: OpenXmlElement[] = serializeParagraphItems([inline.item]);
            out.push(...serialized);
        }
        else if (inline.type === 'feature') {
            out.push(serializeFeatureInline(inline));
        }
        else {
            out.push(inline.xml);
        }
    }
    return out;
}
function releaseBlockContent(blocks: ReadonlyArray<BlockContent>): void {
    for (const content of blocks) {
        if (content.type === 'feature' && content.value instanceof BlockContentControl) {
            content.value.releaseContent();
        }
    }
}
function releaseInlineContent(inlines: ReadonlyArray<ContentControlInlineItem>): void {
    for (const inline of inlines) {
        if (inline.type === 'feature' && inline.value instanceof InlineContentControl) {
            inline.value.releaseContent();
        }
    }
}
// ── Stateless SDT helpers ────────────────────────────────────────────
/**
 * Hydrates the SDT end-mark character format from `w:sdtEndPr/w:rPr`.
 *
 * @param {CharacterFormat} format - Target character format.
 * @param {OpenXmlElement} sdtEndPr - Raw `w:sdtEndPr` element.
 * @returns {void} Nothing is returned.
 * @private
 */
function hydrateBreakCharacterFormat(format: CharacterFormat, sdtEndPr: OpenXmlElement): void {
    for (const child of elementChildren(sdtEndPr)) {
        if (isWml(child, 'rPr')) {
            const snap: CharacterFormatSnapshot = parseCharacterFormat(child);
            format.hydrate(snap);
            return;
        }
    }
}

/**
 * Builds a complete `w:sdt` element from a control's preserved state.
 *
 * @param {OpenXmlElement | undefined} preservedXml - Verbatim `w:sdt` kept for lossless round trip.
 * @param {OpenXmlElement | undefined} sdtPr - Raw load-path `w:sdtPr`.
 * @param {ContentControlProperties} properties - Modeled properties.
 * @param {boolean} rebuildSdtPr - Whether `w:sdtPr` is rebuilt from `properties`.
 * @param {CharacterFormat} breakFormat - SDT end-mark character format.
 * @param {OpenXmlElement | undefined} sdtEndPr - Raw load-path `w:sdtEndPr`.
 * @param {boolean} breakFormatDirty - Whether `w:sdtEndPr` is rebuilt from `breakFormat`.
 * @param {OpenXmlElement[]} contentChildren - Serialized `w:sdtContent` children.
 * @returns {OpenXmlElement} The `w:sdt` element.
 * @private
 */
function buildSdtElement(
    preservedXml: OpenXmlElement | undefined,
    sdtPr: OpenXmlElement | undefined,
    properties: ContentControlProperties,
    rebuildSdtPr: boolean,
    breakFormat: CharacterFormat,
    sdtEndPr: OpenXmlElement | undefined,
    breakFormatDirty: boolean,
    contentChildren: OpenXmlElement[]
): OpenXmlElement {
    if (preservedXml !== undefined) {
        return preservedXml;
    }
    const children: OpenXmlElement[] = [];
    if (rebuildSdtPr) {
        children.push(buildSdtPrFromProperties(properties));
    }
    else if (sdtPr !== undefined) {
        children.push(sdtPr);
    }
    let endPr: OpenXmlElement | undefined = sdtEndPr;
    if (breakFormatDirty) {
        const rPrChildren: OpenXmlElement[] = breakFormat.buildRPrChildren();
        endPr = rPrChildren.length === 0 && sdtEndPr === undefined
            ? undefined
            : wmlElement('sdtEndPr', { children: [wmlElement('rPr', { children: rPrChildren })] });
    }
    if (endPr !== undefined) {
        children.push(endPr);
    }
    children.push(wmlElement('sdtContent', { children: contentChildren }));
    return wmlElement('sdt', { children });
}

/**
 * Any structured document tag (`w:sdt`): a {@link BlockContentControl} or an
 * {@link InlineContentControl}. Type-only union; there is no shared runtime class.
 * Typed `w:sdtPr` values live on `contentControlProperties`.
 *
 * @public
 */
export type ContentControl = BlockContentControl | InlineContentControl;

/**
 * Block-level structured document tag (`w:sdt` / `CT_SdtBlock`).
 *
 * A {@link BodyItem} that owns a nested {@link Body} whose {@link Body.items} are the
 * live DOM for `w:sdtContent` children. Settings are exposed through
 * {@link BlockContentControl.contentControlProperties}.
 *
 * @public
 */
export class BlockContentControl extends BodyItem implements FeatureBlock, ContentControlPropertiesOwner, CharacterFormatHost {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.BlockContentControl;
    }
    /**
     * Gets the body that contains the block content control; `undefined` when it is detached.
     *
     * @returns {Body | undefined} The containing body.
     * @public
     */
    get owner(): Body | undefined {
        return this.ownerTextBody;
    }
    private readonly contentControlPropertiesInstance: ContentControlProperties;
    /** Raw load-path `sdtPr` when present — preferred for lossless rewrite. */
    private readonly sdtPr: OpenXmlElement | undefined;
    private readonly sdtEndPrRaw: OpenXmlElement | undefined;
    private readonly preservedXml: OpenXmlElement | undefined;
    private documentOwner: WordDocument | undefined;
    /** When true, `sdtPr` is rebuilt from {@link contentControlProperties}. */
    private rebuildSdtPr: boolean;
    /** When true, `sdtEndPr` is rebuilt from {@link breakCharacterFormat}. */
    private breakFormatDirty: boolean;
    private readonly breakCharacterFormatInstance: CharacterFormat;
    private readonly bodyInstance: Body;

    /**
     * @param {ContentControlProperties | undefined} properties - The properties.
     * @param {OpenXmlElement | undefined} sdtPr - The sdt pr.
     * @param {OpenXmlElement | undefined} sdtEndPr - The sdt end pr.
     * @param {BlockContent[] | undefined} blocks - The blocks.
     * @param {OpenXmlElement | undefined} preservedXml - The preserved xml.
     * @param {boolean} rebuildSdtPr - The rebuild sdt pr.
     * @param {WordDocument} document - The document.
     * @private
     */
    constructor(
        /**
         * Gets or sets the properties.
         */
        properties: ContentControlProperties | undefined,
        sdtPr: OpenXmlElement | undefined,
        sdtEndPr: OpenXmlElement | undefined,
        blocks: BlockContent[] | undefined,
        preservedXml: OpenXmlElement | undefined,
        rebuildSdtPr: boolean = false,
        document?: WordDocument
    ) {
        super();
        this.contentControlPropertiesInstance = properties !== undefined ? properties : new ContentControlProperties({});
        this.contentControlPropertiesInstance.bindOwner(this);
        this.sdtPr = sdtPr;
        this.sdtEndPrRaw = sdtEndPr;
        this.preservedXml = preservedXml;
        this.documentOwner = undefined;
        this.rebuildSdtPr = rebuildSdtPr || (properties !== undefined && sdtPr === undefined);
        this.breakFormatDirty = false;
        this.breakCharacterFormatInstance = new CharacterFormat(this);
        if (sdtEndPr !== undefined) {
            hydrateBreakCharacterFormat(this.breakCharacterFormatInstance, sdtEndPr);
            this.breakFormatDirty = false;
        }
        this.bodyInstance = new Body(document, blocks != null ? blocks : []);
        this.bodyInstance.setHostItem(this);
        // Nested body paragraphs attach via Body constructor; re-bind CC as owner for assertAttached.
        for (const block of this.bodyInstance.rawBlocks()) {
            if (block.type === 'paragraph') {
                block.paragraph.attach(this);
            }
        }
    }

    /**
     * Always-defined, stable typed `w:sdtPr` model. Every content-control setting
     * (`title`, `tag`, `type`, `isChecked`, …) is read and written through it.
     *
     * @public
     */
    get contentControlProperties(): ContentControlProperties {
        return this.contentControlPropertiesInstance;
    }

    /**
     * Gets the character formatting for the SDT end mark.
     *
     * @public
     */
    get breakCharacterFormat(): CharacterFormat {
        return this.breakCharacterFormatInstance;
    }

    /**
     * Mirrors `ContentControl.CheckInsertRev` (`isInsertRevision` is inherited from the body item).
     *
     * @returns {boolean} True when the end mark is an inserted revision.
     * @private
     */
    protected checkInsertRev(): boolean {
        return this.breakCharacterFormatInstance.listRevisionsInternal()
            .some((revision: Revision) => revision.RevisionType === 'insertion');
    }

    /**
     * Mirrors `ContentControl.CheckDeleteRev` (`isDeleteRevision` is inherited from the body item).
     *
     * @returns {boolean} True when the end mark is a deleted revision.
     * @private
     */
    protected checkDeleteRev(): boolean {
        return this.breakCharacterFormatInstance.listRevisionsInternal()
            .some((revision: Revision) => revision.RevisionType === 'deletion');
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    notifyCharacterFormatMutation(): void {
        this.breakFormatDirty = true;
    }

    /**
     * Prefer modeled rebuild after any user-facing property write.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    markSdtPrDirty(): void {
        this.rebuildSdtPr = true;
    }

    /**
     * @returns {WordDocument} The bound document.
     * @private
     */
    owningDocument(): WordDocument {
        if (this.documentOwner === undefined) {
            throw new DetachedObjectError('This content control is not bound to a document');
        }
        return this.documentOwner;
    }

    /**
     * Block controls hold nested block content, so there is no checkbox content to refresh.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    synchronizeCheckboxContent(): void {
        return;
    }

    /**
     * Gets the nested body for block content-control children.
     *
     * @public
     */
    get body(): Body {
        return this.bodyInstance;
    }

    /**
     * Gets the projected public children (compat with prior APIs).
     *
     * @private
     */
    get blockContentControl(): ReadonlyArray<BodyItem> {
        const out: BodyItem[] = [];
        for (const block of this.bodyInstance.rawBlocks()) {
            const item: BodyItem = projectBlockToBodyItem(block);
            if (item !== undefined) {
                out.push(item);
            }
        }
        return out;
    }


    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    releaseContent(): void {
        releaseBlockContent(this.bodyInstance.rawBlocks());
        // A removed control is unbound like a removed paragraph, so that it can be added to a body again.
        this.documentOwner = undefined;
    }

    /**
     * The last paragraph of the control when it carries `w:pPr/w:sectPr` (a section break inside the control).
     *
     * @returns {Paragraph | undefined} The section-closing paragraph, or undefined.
     * @private
     */
    sectionClosingParagraph(): Paragraph | undefined {
        const blocks: ReadonlyArray<BlockContent> = this.bodyInstance.rawBlocks();
        const last: BlockContent = blocks[blocks.length - 1];
        if (last === undefined) {
            return undefined;
        }
        if (last.type === 'paragraph') {
            const paragraph: Paragraph = last.paragraph;
            return paragraph.sectionBreakPropertiesModel() !== undefined || paragraph.sectionBreakSectPr() !== undefined
                ? paragraph
                : undefined;
        }
        if (last.type === 'feature' && last.value.sectionClosingParagraph !== undefined) {
            return last.value.sectionClosingParagraph();
        }
        return undefined;
    }

    /**
     * @param {WordDocument} document - The document.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindDocument(document: WordDocument): void {
        this.documentOwner = document;
        this.bodyInstance.setOwningDocument(document);
        for (const block of this.bodyInstance.rawBlocks()) {
            if (block.type === 'paragraph') {
                block.paragraph.attach(this);
            }
            if (block.type === 'feature') {
                // Nested controls and tables resolve their document through this control.
                type Bindable = { bindDocument?: (owner: WordDocument) => void };
                const nested: Bindable = block.value as Bindable;
                if (typeof nested.bindDocument === 'function') {
                    nested.bindDocument(document);
                }
            }
        }
    }

    /**
     * @param {Paragraph} target - The target.
     * @returns {void} Nothing is returned.
     * @private
     */
    assertAttachedParagraph(target: Paragraph): void {
        let found: boolean = false;
        for (const block of this.bodyInstance.rawBlocks()) {
            if (block.type === 'paragraph' && block.paragraph === target) {
                found = true;
                break;
            }
        }
        if (!found) {
            throw new DetachedObjectError('Paragraph is not in this content control');
        }
    }

    /**
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        return buildSdtElement(
            this.preservedXml, this.sdtPr, this.contentControlPropertiesInstance, this.rebuildSdtPr,
            this.breakCharacterFormatInstance, this.sdtEndPrRaw, this.breakFormatDirty,
            serializeBodyBlocks(this.bodyInstance.rawBlocks())
        );
    }

    /**
     * Creates the duplicate copy of this block content control.
     *
     * @returns {BlockContentControl} Cloned block content control.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let body: Body = document.sections[0].body;
     * for (let i = body.items.count - 1; i >= 0; i--) {
     *  let item = body.items[i];
     *     if (item instanceof BlockContentControl) {
     *         body.items.add(item.clone());
     *     }
     * }
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): BlockContentControl {
        // Clone properties if present
        const clonedProperties: ContentControlProperties | undefined = cloneContentControlProperties(this.contentControlPropertiesInstance);

        // Clone all body blocks recursively; the constructor takes ownership of them.
        const clonedBlocks: BlockContent[] = [];
        for (const block of this.bodyInstance.rawBlocks()) {
            const item: BodyItem | undefined = projectBlockToBodyItem(block);
            if (item !== undefined) {
                clonedBlocks.push(bodyItemToBlock(item.clone()));
            } else {
                // Opaque (unmodeled) blocks are preserved as-is.
                clonedBlocks.push(block);
            }
        }

        return new BlockContentControl(
            clonedProperties,
            this.sdtPr,
            this.sdtEndPrRaw,
            clonedBlocks,
            this.preservedXml,
            false
        );
    }
}

/**
 * Represents an inline content control.
 *
 * A {@link ParagraphItem} stored directly in {@link Paragraph.items}. It owns a
 * {@link ParagraphItemCollection} for `w:sdtContent` children. Settings are exposed
 * through {@link InlineContentControl.contentControlProperties}.
 *
 * @public
 */
export class InlineContentControl extends ParagraphItem
    implements FeatureInline, ParagraphItemCollectionHost, ContentControlPropertiesOwner, CharacterFormatHost {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.InlineContentControl;
    }
    private readonly contentControlPropertiesInstance: ContentControlProperties;
    /** Raw load-path `sdtPr` when present — preferred for lossless rewrite. */
    private readonly sdtPr: OpenXmlElement | undefined;
    private readonly sdtEndPrRaw: OpenXmlElement | undefined;
    private readonly preservedXml: OpenXmlElement | undefined;
    private documentOwner: WordDocument | undefined;
    /** When true, `sdtPr` is rebuilt from {@link contentControlProperties}. */
    private rebuildSdtPr: boolean;
    /** When true, `sdtEndPr` is rebuilt from {@link breakCharacterFormat}. */
    private breakFormatDirty: boolean;
    private readonly breakCharacterFormatInstance: CharacterFormat;
    private readonly paragraphItemsInstance: ParagraphItemCollection;

    /**
     * @param {ContentControlProperties | undefined} properties - The properties.
     * @param {OpenXmlElement | undefined} sdtPr - The sdt pr.
     * @param {OpenXmlElement | undefined} sdtEndPr - The sdt end pr.
     * @param {ReadonlyArray<ParagraphItem> | undefined} initialItems - The initial items.
     * @param {OpenXmlElement | undefined} preservedXml - The preserved xml.
     * @param {boolean} rebuildSdtPr - The rebuild sdt pr.
     * @private
     */
    constructor(
        /**
         * Gets or sets the properties.
         */
        properties: ContentControlProperties | undefined,
        sdtPr: OpenXmlElement | undefined,
        sdtEndPr: OpenXmlElement | undefined,
        initialItems: ReadonlyArray<ParagraphItem> | undefined,
        preservedXml: OpenXmlElement | undefined,
        rebuildSdtPr: boolean = false
    ) {
        super();
        this.contentControlPropertiesInstance = properties !== undefined ? properties : new ContentControlProperties({});
        this.contentControlPropertiesInstance.bindOwner(this);
        this.sdtPr = sdtPr;
        this.sdtEndPrRaw = sdtEndPr;
        this.preservedXml = preservedXml;
        this.documentOwner = undefined;
        this.rebuildSdtPr = rebuildSdtPr || (properties !== undefined && sdtPr === undefined);
        this.breakFormatDirty = false;
        this.breakCharacterFormatInstance = new CharacterFormat(this);
        if (sdtEndPr !== undefined) {
            hydrateBreakCharacterFormat(this.breakCharacterFormatInstance, sdtEndPr);
            this.breakFormatDirty = false;
        }
        this.paragraphItemsInstance = new ParagraphItemCollection(this);
        if (initialItems !== undefined && initialItems.length > 0) {
            this.paragraphItemsInstance.hydrate(initialItems);
        }
    }

    /**
     * Always-defined, stable typed `w:sdtPr` model. Every content-control setting
     * (`title`, `tag`, `type`, `isChecked`, …) is read and written through it.
     *
     * @public
     */
    get contentControlProperties(): ContentControlProperties {
        return this.contentControlPropertiesInstance;
    }

    /**
     * Character formatting for the SDT end mark (`w:sdtEndPr/w:rPr`).
     *
     * @public
     */
    get breakCharacterFormat(): CharacterFormat {
        return this.breakCharacterFormatInstance;
    }

    /**
     * Gets a value indicating whether the end mark of this control is an inserted revision.
     *
     * @public
     */
    get isInsertRevision(): boolean {
        return this.listRevisionsInternal().some((item: { kind: string }) => item.kind === 'ins') || this.breakCharacterFormatInstance.listRevisionsInternal()
            .some((revision: Revision) => revision.RevisionType === 'insertion');
    }

    /**
     * Gets a value indicating whether the end mark of this control is a deleted revision.
     *
     * @public
     */
    get isDeleteRevision(): boolean {
        return this.listRevisionsInternal().some((item: { kind: string }) => item.kind === 'del') || this.breakCharacterFormatInstance.listRevisionsInternal()
            .some((revision: Revision) => revision.RevisionType === 'deletion');
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    notifyCharacterFormatMutation(): void {
        this.breakFormatDirty = true;
    }

    /**
     * Prefer modeled rebuild after any user-facing property write.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    markSdtPrDirty(): void {
        this.rebuildSdtPr = true;
    }

    /**
     * @returns {WordDocument} The bound document.
     * @private
     */
    owningDocument(): WordDocument {
        if (this.documentOwner === undefined) {
            throw new DetachedObjectError('This content control is not bound to a document');
        }
        return this.documentOwner;
    }

    /**
     * Live paragraph items inside this inline content control.
     *
     * @public
     */
    get paragraphItems(): ParagraphItemCollection {
        return this.paragraphItemsInstance;
    }

    /**
     * Adds a feature-owned run-level item (for example an image/picture) to this inline content control.
     *
     * Feature items like {@link Picture}, {@link FootnoteReference}, {@link EndnoteReference},
     * and {@link OleObject} are wrapped as {@link FeatureRunParagraphItem} for storage in the
     * paragraph items collection.
     *
     * @param {FeatureId} featureId - The feature identifier for this item.
     * @param {FeatureRunLeaf} value - The feature run leaf value (e.g., Picture, FootnoteReference, etc.).
     * @returns {FeatureRunParagraphItem} The feature run paragraph item that was added.
     *
     * @example
     * ```ts
     * const richTextControl = paragraph.appendInlineContentControl(ContentControlType.Picture);
     * const picture = new Picture(document);
     * picture.loadImage(imageBytes);
     * richTextControl.appendFeatureRunItem('images', picture);
     * ```
     *
     * @private
     */
    appendFeatureRunItem(featureId: FeatureId, value: FeatureRunLeaf): FeatureRunParagraphItem {
        const item: FeatureRunParagraphItem = new FeatureRunParagraphItem(featureId, value, new WireRunGroup());
        this.paragraphItemsInstance.add(item);
        return item;
    }

    /**
     * Compatibility bags for legacy tests. Now wraps all items generically.
     *  Internal legacy compatibility; prefer `paragraphItems` instead.
     *
     * @private
     */
    get inlineContentControl(): ReadonlyArray<ContentControlInlineItem> {
        const out: ContentControlInlineItem[] = [];
        for (const item of this.paragraphItemsInstance) {
            if (item instanceof TextRange) {
                out.push({ type: 'item', item });
            }
            else if (item instanceof InlineContentControl) {
                out.push({ type: 'feature', featureId: CONTENT_CONTROLS, value: item });
            }
            else if (item instanceof OpaqueParagraphItem) {
                out.push({ type: 'opaque', xml: item.xml });
            }
            else if (typeof (item as { toOpenXml?: () => OpenXmlElement }).toOpenXml === 'function') {
                out.push({ type: 'opaque', xml: (item as unknown as { toOpenXml: () => OpenXmlElement }).toOpenXml() });
            }
        }
        return out;
    }

    /**
     * @param {ParagraphItemOwner} owner - The owner.
     * @returns {void} Nothing is returned.
     * @private
     */
    attach(owner: ParagraphItemOwner): void {
        super.attach(owner);
        this.paragraphItemsInstance.reattachAll();
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    detach(): void {
        this.paragraphItemsInstance.detachAll();
        super.detach();
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    assertMutable(): void {
        return;
    }

    /**
     * @param {ParagraphItem} target - The target.
     * @returns {void} Nothing is returned.
     * @private
     */
    assertAttachedItem(target: ParagraphItem): void {
        if (!this.paragraphItemsInstance.containsIdentity(target as ParagraphItem)) {
            throw new DetachedObjectError('Paragraph item is not in this content control');
        }
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    releaseContent(): void {
        for (const item of this.paragraphItemsInstance) {
            if (item instanceof InlineContentControl) {
                item.releaseContent();
            }
        }
    }


    /**
     *  @private
     *
     * @returns {void} Nothing is returned.
     */
    synchronizeCheckboxContent(): void {
        const properties: ContentControlProperties = this.contentControlPropertiesInstance;
        if (properties.type !== 'checkbox') {
            return;
        }
        const state: ContentControlCheckBoxState = properties.isChecked ? properties.checkedState : properties.uncheckedState;
        const fallback: string = properties.isChecked
            ? DEFAULT_CHECKED_SYMBOL_TEXT
            : DEFAULT_UNCHECKED_SYMBOL_TEXT;
        let symbol: string = fallback;
        if (state.value !== undefined && /^[0-9A-Fa-f]{1,6}$/.test(state.value)) {
            const codePoint: number = Number.parseInt(state.value, 16);
            if (codePoint <= 0x10FFFF) {
                symbol = String.fromCodePoint(codePoint);
            }
        }
        const items: ParagraphItem[] = [...this.paragraphItemsInstance];
        const first: ParagraphItem = items.length === 1 ? items[0] : undefined;
        if (first instanceof TextRange) {
            first.text = symbol;
            return;
        }
        if (items.length !== 0) {
            return;
        }
        try {
            const run: TextRange = new TextRange(this.owningDocument());
            run.text = symbol;
            this.paragraphItemsInstance.add(run);
        }
        catch {
            // Initialize later when the detached control is bound to a document.
        }
    }

    /**
     * @param {WordDocument} document - The document.
     * @returns {void} Nothing is returned.
     * @private
     */
    bindDocument(document: WordDocument): void {
        this.documentOwner = document;
        for (const item of this.paragraphItemsInstance) {
            if (item instanceof InlineContentControl) {
                item.bindDocument(document);
            }
        }
        this.synchronizeCheckboxContent();
    }

    /**
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        return buildSdtElement(
            this.preservedXml, this.sdtPr, this.contentControlPropertiesInstance, this.rebuildSdtPr,
            this.breakCharacterFormatInstance, this.sdtEndPrRaw, this.breakFormatDirty,
            serializeParagraphItems(this.paragraphItemsInstance.snapshot())
        );
    }

    /**
     * Creates the duplicate copy of this inline content control.
     *
     * @returns {InlineContentControl} Cloned inline content control.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let control: InlineContentControl = paragraph.appendInlineContentControl(ContentControlType.Text);
     * let clonedInlineContentControl: InlineContentControl = control.clone();
     * paragraph.items.add(clonedInlineContentControl);
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): InlineContentControl {
        // Clone properties if present
        const clonedProperties: ContentControlProperties | undefined = cloneContentControlProperties(this.contentControlPropertiesInstance);

        // Clone all paragraph items recursively, with the tracked changes they carry
        const clonedItems: ParagraphItem[] = cloneInlineItems(this.paragraphItemsInstance.snapshot());

        // Create new control with cloned properties and items
        const cloned: InlineContentControl = new InlineContentControl(
            clonedProperties,
            this.sdtPr,
            this.sdtEndPrRaw,
            clonedItems,
            this.preservedXml,
            false
        );

        return cloned;
    }
}

function bagsToParagraphItems(inlines: ReadonlyArray<ContentControlInlineItem>): ParagraphItem[] {
    const items: ParagraphItem[] = [];
    for (const inline of inlines) {
        if (inline.type === 'item') {
            items.push(inline.item);
            continue;
        }
        if (inline.type === 'feature') {
            items.push(inline.value);
            continue;
        }
        items.push(new OpaqueParagraphItem(inline.xml));
    }
    return items;
}
function splitSdtChildren(element: OpenXmlElement): {
    readonly sdtPr: OpenXmlElement | undefined;
    readonly sdtEndPr: OpenXmlElement | undefined;
    readonly sdtContent: OpenXmlElement | undefined;
} {
    let sdtPr: OpenXmlElement | undefined;
    let sdtEndPr: OpenXmlElement | undefined;
    let sdtContent: OpenXmlElement | undefined;
    for (const child of elementChildren(element)) {
        if (isWml(child, 'sdtPr')) {
            sdtPr = child;
        }
        else if (isWml(child, 'sdtEndPr')) {
            sdtEndPr = child;
        }
        else if (isWml(child, 'sdtContent')) {
            sdtContent = child;
        }
    }
    return { sdtPr, sdtEndPr, sdtContent };
}
function parseBlockContentControl(element: OpenXmlElement, ctx: BodyBlockParseContext): BlockContentControl | undefined {
    if (!isWml(element, 'sdt')) {
        return undefined;
    }
    const { sdtPr, sdtEndPr, sdtContent } = splitSdtChildren(element);
    // Word accepts block children placed directly under `w:sdt` without a `w:sdtContent` wrapper; treat them as the content.
    const bareChildren: OpenXmlElement[] = sdtContent === undefined
        ? elementChildren(element).filter((child: OpenXmlElement) => !isWml(child, 'sdtPr') && !isWml(child, 'sdtEndPr'))
        : [];
    if (sdtContent === undefined && sdtPr === undefined && sdtEndPr === undefined && bareChildren.length === 0) {
        return new BlockContentControl(undefined, undefined, undefined, [], element);
    }
    const blocks: BlockContent[] = sdtContent !== undefined
        ? parseBodyBlocks(sdtContent.children, ctx)
        : parseBodyBlocks(bareChildren, ctx);
    return new BlockContentControl(parseContentControlProperties(sdtPr), sdtPr, sdtEndPr, blocks, undefined);
}
function parseInlineContentControl(element: OpenXmlElement): InlineContentControl | undefined {
    if (!isWml(element, 'sdt')) {
        return undefined;
    }
    const { sdtPr, sdtEndPr, sdtContent } = splitSdtChildren(element);
    // Recovery: runs placed directly under `w:sdt` (no `w:sdtContent`) are parsed as its content.
    const directContent: OpenXmlElement[] = sdtContent === undefined
        ? elementChildren(element).filter((child: OpenXmlElement): boolean =>
            !isWml(child, 'sdtPr') && !isWml(child, 'sdtEndPr'))
        : [];
    if (sdtContent === undefined && sdtPr === undefined && sdtEndPr === undefined && directContent.length === 0) {
        return new InlineContentControl(undefined, undefined, undefined, [], element);
    }
    const inlines: ContentControlInlineItem[] = sdtContent !== undefined
        ? parseInlineContent(sdtContent.children, detachedRunOwner)
        : parseInlineContent(directContent, detachedRunOwner);
    return new InlineContentControl(parseContentControlProperties(sdtPr), sdtPr, sdtEndPr, bagsToParagraphItems(inlines), undefined);
}
function contentControlsFromBlocks(blocks: ReadonlyArray<BlockContent | BodyItem>): BlockContentControl[] {
    const found: BlockContentControl[] = [];
    for (const block of blocks) {
        if (block instanceof BlockContentControl) {
            found.push(block);
            continue;
        }
        if (typeof block === 'object' && block !== null && 'type' in block) {
            const candidate: { type?: unknown; value?: unknown; } = block as { type?: unknown; value?: unknown };
            if (candidate.type === 'feature' && candidate.value instanceof BlockContentControl) {
                found.push(candidate.value);
            }
        }
    }
    return found;
}
function contentControlsFromInlines(inlines: ReadonlyArray<ParagraphItem>): InlineContentControl[] {
    const found: InlineContentControl[] = [];
    for (const inline of inlines) {
        if (inline instanceof InlineContentControl) {
            found.push(inline);
        }
    }
    return found;
}
// ── Authoring ───────────────────────────────────────────────────────────────
/**
 * Create a detached block-level content control (`w:sdt`) ready for append.
 *
 * @param {ContentControlType} type - The type.
 * @returns {BlockContentControl} The result.
 * @private
 */
export function createBlockContentControl(type?: ContentControlType): BlockContentControl {
    requireAuthorableType(type);
    const properties: ContentControlProperties =
        type !== undefined ? new ContentControlProperties({ type }) : undefined;
    const sdtPr: OpenXmlElement = properties !== undefined ? buildSdtPrFromProperties(properties) : undefined;
    const paragraph: Paragraph = new Paragraph(undefined);
    const sdt: BlockContentControl = new BlockContentControl(
        properties,
        sdtPr,
        undefined,
        [{ type: 'paragraph', paragraph }],
        undefined,
        true
    );
    paragraph.attach(sdt);
    return sdt;
}
/**
 * Create a detached run-level content control (`w:sdt`) ready for append.
 *
 * @param {ContentControlType} type - The type.
 * @returns {InlineContentControl} The result.
 * @private
 */
export function createInlineContentControl(type?: ContentControlType): InlineContentControl {
    requireAuthorableType(type);
    const properties: ContentControlProperties =
        type !== undefined ? new ContentControlProperties({ type }) : undefined;
    const sdtPr: OpenXmlElement = properties !== undefined ? buildSdtPrFromProperties(properties) : undefined;
    return new InlineContentControl(properties, sdtPr, undefined, [], undefined, true);
}
Object.defineProperty(Body.prototype, 'addBlockContentControl', {
    value(this: Body, type: ContentControlType): BlockContentControl {
        const sdt: BlockContentControl = createBlockContentControl(type);
        this.appendRawBlock({ type: 'feature', featureId: CONTENT_CONTROLS, value: sdt });
        sdt.bindDocument(this.owningDocument());
        return sdt;
    },
    writable: true,
    configurable: true
});
Object.defineProperty(WordDocument.prototype, 'addBlockContentControl', {
    value(this: WordDocument, type: ContentControlType): BlockContentControl {
        const body: Body & { addBlockContentControl(type: ContentControlType): BlockContentControl; } = this.firstSectionBody() as Body & {
            addBlockContentControl(type: ContentControlType): BlockContentControl;
        };
        return body.addBlockContentControl(type);
    },
    writable: true,
    configurable: true
});
Object.defineProperty(Paragraph.prototype, 'appendInlineContentControl', {
    value(this: Paragraph, type: ContentControlType): InlineContentControl {
        const sdt: InlineContentControl = createInlineContentControl(type);
        this.appendFeatureInline(CONTENT_CONTROLS, sdt);
        try {
            sdt.bindDocument(this.owningDocument());
        }
        catch {
            // Detached paragraph — bind later when the paragraph attaches.
        }
        return sdt;
    },
    writable: true,
    configurable: true
});
let registered: boolean = false;
/**
 * Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetContentControlsFeatureForTests(): void {
    registered = false;
}
/**
 * Register structured document tag handlers. Idempotent.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerContentControlsFeature(): void {
    if (registered) {
        return;
    }
    registered = true;
    registerFeature({ id: CONTENT_CONTROLS });
    registerFeatureInlineHandler({
        featureId: CONTENT_CONTROLS,
        wmlLocalName: 'sdt',
        tryParse(element: OpenXmlElement): InlineContentControl | undefined {
            return parseInlineContentControl(element);
        }
    });
    registerFeatureBlockHandler({
        featureId: CONTENT_CONTROLS,
        wmlLocalName: 'sdt',
        tryParse(element: OpenXmlElement, ctx: BodyBlockParseContext): BlockContentControl | undefined {
            return parseBlockContentControl(element, ctx);
        }
    });
    registerFeatureBlockParagraphWalker({
        featureId: CONTENT_CONTROLS,
        visitParagraphs(block: FeatureBlock, visit: (paragraph: Paragraph) => void): void {
            if (block instanceof BlockContentControl) {
                visitBlocksInDocumentOrder(block.body.rawBlocks(), visit);
            }
        }
    });
    registerBodyItemAdapter({
        project(block: FeatureBodyBlock): BodyItem {
            if (block.featureId === CONTENT_CONTROLS && block.value instanceof BlockContentControl) {
                return block.value;
            }
            return undefined;
        },
        toBlock(item: BodyItem): { type: 'feature'; featureId: FeatureId; value: BlockContentControl; } {
            if (item instanceof BlockContentControl) {
                return { type: 'feature', featureId: CONTENT_CONTROLS, value: item };
            }
            return undefined;
        },
        isInstance(item: unknown): item is BodyItem {
            return item instanceof BlockContentControl;
        }
    });
    registerTypedCollectionHooks({
        isBlockContentControl(item: BodyItem): boolean {
            return item instanceof BlockContentControl;
        },
        createBlockContentControl(): BodyItem {
            return createBlockContentControl();
        }
    });
}

/**
 * Block-level SDTs in a block list, in document order.
 *
 * @param {ReadonlyArray<BlockContent | BodyItem>} blocks - The blocks.
 * @returns {ReadonlyArray<BlockContentControl>} The result.
 * @private
 */
export function structuredDocumentTagsInBlocks(blocks: ReadonlyArray<BlockContent | BodyItem>): ReadonlyArray<BlockContentControl> {
    return contentControlsFromBlocks(blocks);
}
/**
 * Run-level SDTs in a paragraph, in document order.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {ReadonlyArray<InlineContentControl>} The result.
 * @private
 */
export function structuredDocumentTagsInParagraph(paragraph: Paragraph): ReadonlyArray<InlineContentControl> {
    return contentControlsFromInlines(paragraph.items.toArray());
}
/**
 * Whether inline content is a modeled SDT from this module.
 *
 * @param {ParagraphItem} inline - The inline.
 * @returns {Object} The result.
 * @private
 */
export function isStructuredDocumentTagInline(inline: ParagraphItem): inline is InlineContentControl {
    return inline instanceof InlineContentControl;
}
/**
 * Feature id constant for the content-controls module (used by host features
 * that embed SDT blocks, e.g. text box bodies in the drawing module).
 *
 * @private
 */
export const CONTENT_CONTROLS_FEATURE_ID: FeatureId = CONTENT_CONTROLS;
/**
 * Whether a body block is a modeled block-level SDT (`w:sdt`) from this module.
 *
 * Prefer with {@link elementTypeOf} when branching on body children:
 * `elementTypeOf(item) === 'blockContentControl'` then narrow with this guard.
 *
 * @param {BodyItem | BlockContent | unknown} block - Body child to test.
 * @returns {Object} `true` when `block` is a modeled block {@link ContentControl}.
 *
 * @private
 */
export function isBlockContentControl(block: BodyItem | BlockContent | unknown): block is {
    readonly type: 'feature';
    readonly featureId: typeof CONTENT_CONTROLS;
    readonly value: BlockContentControl;
} {
    if (block instanceof BlockContentControl) {
        return true;
    }
    if (block instanceof BlockContentControl) {
        return true;
    }
    if (typeof block !== 'object' || block === null) {
        return false;
    }
    const candidate: { type?: unknown; featureId?: unknown; value?: unknown } = block as {
        type?: unknown;
        featureId?: unknown;
        value?: unknown;
    };
    return (candidate.type === 'feature' &&
        candidate.featureId === CONTENT_CONTROLS &&
        candidate.value instanceof BlockContentControl);
}

// ── Table row / cell content controls ────────────────────────────────

/**
 * Shared state of a content control that wraps a table row (`w:tbl/w:sdt/w:sdtContent/w:tr`)
 * or a table cell (`w:tr/w:sdt/w:sdtContent/w:tc`).
 *
 * @private
 */
class TableStructuredDocumentTag implements ContentControlPropertiesOwner, CharacterFormatHost {
    private readonly propertiesInstance: ContentControlProperties;
    private readonly sdtPr: OpenXmlElement | undefined;
    private readonly sdtEndPrRaw: OpenXmlElement | undefined;
    private readonly rangeStart: OpenXmlElement | undefined;
    private readonly rangeEnd: OpenXmlElement | undefined;
    private rebuildSdtPr: boolean;
    private breakFormatDirty: boolean;
    private readonly breakFormat: CharacterFormat;

    /**
     * @param {Object} init - The init.
     * @private
     */
    constructor(init: {
        readonly properties?: ContentControlProperties;
        readonly sdtPr?: OpenXmlElement;
        readonly sdtEndPr?: OpenXmlElement;
        readonly rangeStart?: OpenXmlElement;
        readonly rangeEnd?: OpenXmlElement;
    }) {
        this.propertiesInstance = init.properties !== undefined ? init.properties : new ContentControlProperties({});
        this.propertiesInstance.bindOwner(this);
        this.sdtPr = init.sdtPr;
        this.sdtEndPrRaw = init.sdtEndPr;
        this.rangeStart = init.rangeStart;
        this.rangeEnd = init.rangeEnd;
        this.rebuildSdtPr = init.properties !== undefined && init.sdtPr === undefined;
        this.breakFormatDirty = false;
        this.breakFormat = new CharacterFormat(this);
        if (init.sdtEndPr !== undefined) {
            hydrateBreakCharacterFormat(this.breakFormat, init.sdtEndPr);
        }
    }

    /**
     * @returns {ContentControlProperties} The typed `w:sdtPr` model.
     * @private
     */
    get properties(): ContentControlProperties {
        return this.propertiesInstance;
    }

    /**
     * @returns {CharacterFormat} The `w:sdtEndPr/w:rPr` format.
     * @private
     */
    get breakCharacterFormat(): CharacterFormat {
        return this.breakFormat;
    }

    /**
     * @returns {boolean} True when the control is an inserted revision.
     * @private
     */
    get isInsertRevision(): boolean {
        return (this.rangeStart !== undefined && this.rangeStart.localName === 'customXmlInsRangeStart') ||
            this.breakFormat.listRevisionsInternal().some((revision: Revision) => revision.RevisionType === 'insertion');
    }

    /**
     * @returns {boolean} True when the control is a deleted revision.
     * @private
     */
    get isDeleteRevision(): boolean {
        return (this.rangeStart !== undefined && this.rangeStart.localName === 'customXmlDelRangeStart') ||
            this.breakFormat.listRevisionsInternal().some((revision: Revision) => revision.RevisionType === 'deletion');
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    notifyCharacterFormatMutation(): void {
        this.breakFormatDirty = true;
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    markSdtPrDirty(): void {
        this.rebuildSdtPr = true;
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    synchronizeCheckboxContent(): void {
        return;
    }

    /**
     * @param {OpenXmlElement} content - The wrapped `w:tr` / `w:tc`.
     * @returns {OpenXmlElement[]} The `w:sdt` element, framed by the revision range markers when present.
     * @private
     */
    wrap(content: OpenXmlElement): OpenXmlElement[] {
        return this.wrapMany([content]);
    }

    /**
     * @param {OpenXmlElement[]} contents - The wrapped `w:tr` / `w:tc` / `w:sdt` elements, in order.
     * @returns {OpenXmlElement[]} The `w:sdt` element, framed by the revision range markers when present.
     * @private
     */
    wrapMany(contents: ReadonlyArray<OpenXmlElement>): OpenXmlElement[] {
        const sdt: OpenXmlElement = buildSdtElement(
            undefined, this.sdtPr, this.propertiesInstance, this.rebuildSdtPr,
            this.breakFormat, this.sdtEndPrRaw, this.breakFormatDirty, [...contents]
        );
        const out: OpenXmlElement[] = [];
        if (this.rangeStart !== undefined) {
            out.push(this.rangeStart);
        }
        out.push(sdt);
        if (this.rangeEnd !== undefined) {
            out.push(this.rangeEnd);
        }
        return out;
    }

    /**
     * @returns {TableStructuredDocumentTag} A deep copy; the typed properties and format are not shared.
     * @private
     */
    copy(): TableStructuredDocumentTag {
        const copy: TableStructuredDocumentTag = new TableStructuredDocumentTag({
            properties: cloneContentControlProperties(this.propertiesInstance),
            ...(this.sdtPr !== undefined ? { sdtPr: this.sdtPr } : {}),
            ...(this.sdtEndPrRaw !== undefined ? { sdtEndPr: this.sdtEndPrRaw } : {}),
            ...(this.rangeStart !== undefined ? { rangeStart: this.rangeStart } : {}),
            ...(this.rangeEnd !== undefined ? { rangeEnd: this.rangeEnd } : {})
        });
        copy.breakFormat.hydrate(this.breakFormat.clone().snapshot());
        copy.breakFormatDirty = this.breakFormatDirty;
        copy.rebuildSdtPr = this.rebuildSdtPr;
        return copy;
    }
}

/**
 * Represents a row content control in the Word document (`w:sdt` wrapping a `w:tr`).
 *
 * @public
 */
export class RowContentControl {
    private readonly state: TableStructuredDocumentTag;
    private parentControlValue: RowContentControl | undefined;

    /**
     * Initializes a new instance of {@link RowContentControl}.
     *
     * @param {WordDocument} document - The Word document.
     * @param {Object} state - Internal parsed state.
     * @private
     */
    constructor(document?: WordDocument, state?: object) {
        this.state = state instanceof TableStructuredDocumentTag ? state : new TableStructuredDocumentTag({});
    }

    /**
     * Gets the content control properties. Read-only.
     *
     * @public
     */
    get contentControlProperties(): ContentControlProperties {
        return this.state.properties;
    }

    /**
     * Gets the character format of the content control. Read-only.
     *
     * @public
     */
    get breakCharacterFormat(): CharacterFormat {
        return this.state.breakCharacterFormat;
    }

    /**
     * Gets a value indicating whether the content control is an inserted revision.
     *
     * @public
     */
    get isInsertRevision(): boolean {
        return this.state.isInsertRevision;
    }

    /**
     * Gets a value indicating whether the content control is a deleted revision.
     *
     * @public
     */
    get isDeleteRevision(): boolean {
        return this.state.isDeleteRevision;
    }

    /**
     * @param {OpenXmlElement} row - The serialized `w:tr`.
     * @returns {OpenXmlElement[]} The wrapping `w:sdt` (with revision range markers).
     * @private
     */
    wrap(row: OpenXmlElement): OpenXmlElement[] {
        return this.state.wrap(row);
    }

    /**
     * @param {OpenXmlElement[]} rows - The serialized `w:tr` / `w:sdt` children, in order.
     * @returns {OpenXmlElement[]} The wrapping `w:sdt` (with revision range markers).
     * @private
     */
    wrapMany(rows: ReadonlyArray<OpenXmlElement>): OpenXmlElement[] {
        return this.state.wrapMany(rows);
    }

    /**
     * The row content control that encloses this one, such as the repeating section around a repeating section item.
     * One parent is shared by every row it encloses, so the rows are written back inside a single parent.
     *
     * @private
     */
    get parentControl(): RowContentControl | undefined {
        return this.parentControlValue;
    }
    set parentControl(value: RowContentControl | undefined) {
        this.parentControlValue = value;
    }

    /**
     * @returns {RowContentControl} A deep copy of this control.
     * @private
     */
    clone(): RowContentControl {
        return new RowContentControl(undefined, this.state.copy());
    }
}

/**
 * Represents a cell content control in the Word document (`w:sdt` wrapping a `w:tc`).
 *
 * @public
 */
export class CellContentControl {
    private readonly state: TableStructuredDocumentTag;
    private parentControlValue: CellContentControl | undefined;

    /**
     * Initializes a new instance of {@link CellContentControl}.
     *
     * @param {WordDocument} document - The Word document.
     * @param {Object} state - Internal parsed state.
     * @private
     */
    constructor(document?: WordDocument, state?: object) {
        this.state = state instanceof TableStructuredDocumentTag ? state : new TableStructuredDocumentTag({});
    }

    /**
     * Gets the content control properties. Read-only.
     *
     * @public
     */
    get contentControlProperties(): ContentControlProperties {
        return this.state.properties;
    }

    /**
     * Gets the character format of the content control. Read-only.
     *
     * @public
     */
    get breakCharacterFormat(): CharacterFormat {
        return this.state.breakCharacterFormat;
    }

    /**
     * Gets a value indicating whether the content control is an inserted revision.
     *
     * @public
     */
    get isInsertRevision(): boolean {
        return this.state.isInsertRevision;
    }

    /**
     * Gets a value indicating whether the content control is a deleted revision.
     *
     * @public
     */
    get isDeleteRevision(): boolean {
        return this.state.isDeleteRevision;
    }

    /**
     * @param {OpenXmlElement} cell - The serialized `w:tc`.
     * @returns {OpenXmlElement[]} The wrapping `w:sdt` (with revision range markers).
     * @private
     */
    wrap(cell: OpenXmlElement): OpenXmlElement[] {
        return this.state.wrap(cell);
    }

    /**
     * @param {OpenXmlElement[]} cells - The serialized `w:tc` / `w:sdt` children, in order.
     * @returns {OpenXmlElement[]} The wrapping `w:sdt` (with revision range markers).
     * @private
     */
    wrapMany(cells: ReadonlyArray<OpenXmlElement>): OpenXmlElement[] {
        return this.state.wrapMany(cells);
    }

    /**
     * The cell content control that encloses this one, such as the repeating section around a repeating section item.
     * One parent is shared by every cell it encloses, so the cells are written back inside a single parent.
     *
     * @private
     */
    get parentControl(): CellContentControl | undefined {
        return this.parentControlValue;
    }
    set parentControl(value: CellContentControl | undefined) {
        this.parentControlValue = value;
    }

    /**
     * @returns {CellContentControl} A deep copy of this control.
     * @private
     */
    clone(): CellContentControl {
        return new CellContentControl(undefined, this.state.copy());
    }
}

/**
 * A serialized table row or cell together with the content controls that enclose it.
 *
 * @private
 */
export interface TableControlEntry {
    /** The row or cell control, outermost last; empty when the row or cell has no control. */
    readonly chain: ReadonlyArray<RowContentControl | CellContentControl>;
    /** The serialized nodes, already wrapped by `chain[0]`. */
    nodes: OpenXmlElement[];
}

/**
 * Wraps consecutive entries that share the same enclosing control (level 1 and up) in a single `w:sdt`,
 * so a repeating section that holds several items is written back as one section.
 *
 * @param {TableControlEntry[]} entries - The entries, in document order.
 * @returns {OpenXmlElement[]} The nodes to write.
 * @private
 */
export function wrapEntriesWithParents(entries: ReadonlyArray<TableControlEntry>): OpenXmlElement[] {
    let current: Array<{ chain: ReadonlyArray<RowContentControl | CellContentControl>; nodes: OpenXmlElement[]; }> =
        entries.map((e: TableControlEntry) => ({ chain: e.chain, nodes: e.nodes.slice() }));
    for (let level: number = 1; current.some((e: { chain: ReadonlyArray<unknown>; }) => e.chain.length > level); level++) {
        const next: Array<{ chain: ReadonlyArray<RowContentControl | CellContentControl>; nodes: OpenXmlElement[]; }> = [];
        let open: {
            control: RowContentControl | CellContentControl;
            entry: { chain: ReadonlyArray<RowContentControl | CellContentControl>; nodes: OpenXmlElement[]; };
        } | undefined;
        const flush: () => void = (): void => {
            if (open !== undefined) {
                open.entry.nodes = (open.control as RowContentControl).wrapMany(open.entry.nodes);
                next.push(open.entry);
                open = undefined;
            }
        };
        for (const entry of current) {
            // eslint-disable-next-line security/detect-object-injection -- integer level bounded by the chain length
            const control: RowContentControl | CellContentControl | undefined = entry.chain[level];
            if (control === undefined) {
                flush();
                next.push(entry);
            } else if (open !== undefined && open.control === control) {
                open.entry.nodes.push(...entry.nodes);
            } else {
                flush();
                open = { control, entry };
            }
        }
        flush();
        current = next;
    }
    const out: OpenXmlElement[] = [];
    for (const entry of current) {
        out.push(...entry.nodes);
    }
    return out;
}

/**
 * Parses a `w:sdt` that wraps table rows or cells.
 *
 * @param {OpenXmlElement} sdt - The `w:sdt` element.
 * @param {OpenXmlElement | undefined} rangeStart - The preceding `customXmlInsRangeStart`/`customXmlDelRangeStart`.
 * @param {OpenXmlElement | undefined} rangeEnd - The following `customXmlInsRangeEnd`/`customXmlDelRangeEnd`.
 * @param {boolean} forRow - True for a row control, false for a cell control.
 * @returns {Object} The control and the `w:sdtContent` children.
 * @private
 */
export function parseTableContentControl(
    sdt: OpenXmlElement,
    rangeStart: OpenXmlElement | undefined,
    rangeEnd: OpenXmlElement | undefined,
    forRow: boolean
): { control: RowContentControl | CellContentControl; content: ReadonlyArray<OpenXmlElement>; } {
    const { sdtPr, sdtEndPr, sdtContent } = splitSdtChildren(sdt);
    const state: TableStructuredDocumentTag = new TableStructuredDocumentTag({
        properties: parseContentControlProperties(sdtPr),
        ...(sdtPr !== undefined ? { sdtPr } : {}),
        ...(sdtEndPr !== undefined ? { sdtEndPr } : {}),
        ...(rangeStart !== undefined ? { rangeStart } : {}),
        ...(rangeEnd !== undefined ? { rangeEnd } : {})
    });
    return {
        control: forRow ? new RowContentControl(undefined, state) : new CellContentControl(undefined, state),
        content: sdtContent !== undefined ? elementChildren(sdtContent) : []
    };
}

/**
 *  True when `value` is a public block ContentControl body item.
 *
 * @param {unknown} value - The value.
 * @returns {*} The result.
 * @private
 */
export function isBlockContentControlBodyItem(value: unknown): value is BlockContentControl {
    return value instanceof BlockContentControl;
}
registerAlwaysOnBodyFeatureBootstrap(() => {
    registerContentControlsFeature();
});
registerContentControlsFeature();
