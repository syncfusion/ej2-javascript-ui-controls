import { Revision } from '../revisions/collection';

/**
 * Property bag exchanged between a format and the {@link FormatBase} machinery.
 * The keys are the property keys of the concrete format (the TypeScript equivalent of the .NET integer keys of
 * `FormatBase.PropertiesHash`).
 *
 * @private
 */
export interface FormatPropertyBag {
    [key: string]: unknown;
}

function isUnset(value: unknown): boolean {
    return value === undefined || (Array.isArray(value) && value.length === 0);
}

function cloneValue(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.slice();
    }
    if (value !== null && typeof value === 'object') {
        const copy: FormatPropertyBag = {};
        for (const key of Object.keys(value as FormatPropertyBag)) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the cloned value
            copy[key] = (value as FormatPropertyBag)[key];
        }
        return copy;
    }
    return value;
}

function sameValue(first: unknown, second: unknown): boolean {
    if (first === second) {
        return true;
    }
    if (isUnset(first) && isUnset(second)) {
        return true;
    }
    if (first === null || second === null || typeof first !== 'object' || typeof second !== 'object') {
        return false;
    }
    if (Array.isArray(first) || Array.isArray(second)) {
        return Array.isArray(first) && Array.isArray(second) && first.length === second.length &&
            first.every((item: unknown, at: number) => sameValue(item, second[at as number]));
    }
    const left: FormatPropertyBag = first as FormatPropertyBag;
    const right: FormatPropertyBag = second as FormatPropertyBag;
    const keys: string[] = Object.keys(left);
    for (const key of Object.keys(right)) {
        if (keys.indexOf(key) < 0) {
            keys.push(key);
        }
    }
    // eslint-disable-next-line security/detect-object-injection -- keys come from Object.keys of the compared values
    return keys.every((key: string) => sameValue(left[key], right[key]));
}

/**
 * Base class of every format object. Port of the .NET abstract `FormatBase` class (`Formats\FormatBase.cs`), which is the
 * parent of `WCharacterFormat`, `WParagraphFormat`, `WTableFormat`, `RowFormat`, `CellFormat`, `WListFormat`,
 * `WTextBoxFormat`, `WCommentFormat` and the other formats.
 *
 * .NET keeps the explicitly set values in the integer keyed `PropertiesHash` and resolves everything else through
 * `GetDefValue` and the base format chain. The TypeScript formats keep their authored values in typed fields, so the
 * concrete format supplies the equivalent view through the {@link FormatBase.propertyValues} getter and setter;
 * every behaviour that .NET inherits from `FormatBase` (default detection, key
 * queries, copy, compare, clear, formatting-change tracking, base-format resolution and the revision list) is then
 * implemented here once instead of per format.
 *
 * @private
 */
export abstract class FormatBase {
    /**
     * Represents the revision collection. Mirrors `FormatBase.m_revisions`.
     *
     * @private
     */
    private contentRevisions: Revision[] = [];
    /**
     * Represents the revision collection when the format is cloned and not yet added to a document.
     * Mirrors `FormatBase.m_clonedRevisions`.
     *
     * @private
     */
    private clonedRevisionsInternal: Revision[] | undefined = undefined;
    private oldPropertiesValues: FormatPropertyBag | undefined = undefined;
    private baseFormatValue: FormatBase | undefined = undefined;
    private parentFormatValue: FormatBase | undefined = undefined;
    private formattingChange: boolean = false;

    /**
     * Gets the values explicitly set on the format (the equivalent of `FormatBase.PropertiesHash`). The setter replaces
     * them without raising side effects.
     *
     * @returns {FormatPropertyBag} A fresh bag; unset properties are `undefined`.
     * @private
     */
    protected get propertyValues(): FormatPropertyBag {
        return {};
    }

    /**
     * Replaces the explicitly set values of the format without raising side effects (the inverse of the getter).
     *
     * @param {FormatPropertyBag} values - The complete bag; keys that are `undefined` must be unset.
     * @private
     */
    protected set propertyValues(values: FormatPropertyBag) {
        if (values === undefined) {
            return;
        }
    }

    /**
     * Gets the default value of the property. Mirrors `FormatBase.GetDefValue`.
     *
     * @param {string} key - The property key.
     * @returns {unknown} The default value, or undefined when the format has no default for the key.
     * @private
     */
    protected defaultValue(key: string): unknown {
        return key === undefined ? undefined : undefined;
    }

    /**
     * Gets the list of revisions of this format. Mirrors `FormatBase.Revisions` (live list).
     *
     * @returns {Revision[]} The live revision list.
     * @private
     */
    get revisions(): Revision[] {
        return this.contentRevisions;
    }

    /**
     * Gets or sets the revisions copied while the format is cloned as part of a whole-document clone.
     * Mirrors `FormatBase.m_clonedRevisions`.
     *
     * @returns {Revision[] | undefined} The cloned revisions, or undefined when none are pending.
     * @private
     */
    get clonedRevisions(): Revision[] | undefined {
        return this.clonedRevisionsInternal;
    }
    set clonedRevisions(value: Revision[] | undefined) {
        this.clonedRevisionsInternal = value;
    }

    /**
     * @returns {Revision[]} A copy of the revisions stored on this format object.
     * @private
     */
    listRevisionsInternal(): Revision[] {
        return this.contentRevisions.slice();
    }

    /**
     * @param {Revision[]} revisions - The revisions that replace the stored ones; duplicates are dropped.
     * @returns {void} Nothing is returned.
     * @private
     */
    replaceRevisionsInternal(revisions: Revision[]): void {
        this.contentRevisions = revisions.filter((revision: Revision, at: number) => revisions.indexOf(revision) === at);
    }

    /**
     * Gets a value indicating whether none of the properties of this format is explicitly set.
     * Mirrors `FormatBase.IsDefault`.
     *
     * @returns {boolean} True when the format has no explicitly set value.
     * @private
     */
    get isDefault(): boolean {
        const values: FormatPropertyBag = this.propertyValues;
        return Object.keys(values).every((key: string) => isUnset(values[key as string]));
    }

    /**
     * Gets or sets a value indicating whether this format is a tracked formatting change. Mirrors
     * `FormatBase.IsFormattingChange`; turning it on records the current values as the old properties.
     *
     * @returns {boolean} True when a formatting change is being tracked.
     * @private
     */
    get isFormattingChange(): boolean {
        return this.formattingChange;
    }
    set isFormattingChange(value: boolean) {
        if (value && !this.formattingChange) {
            this.oldPropertiesValues = this.cloneBag(this.propertyValues);
        } else if (!value) {
            this.oldPropertiesValues = undefined;
        }
        this.formattingChange = value;
    }

    /**
     * Gets the explicitly set values of this format. Mirrors `FormatBase.PropertiesHash`.
     *
     * @returns {FormatPropertyBag} The set values only.
     * @private
     */
    get propertiesHash(): FormatPropertyBag {
        const values: FormatPropertyBag = this.propertyValues;
        const result: FormatPropertyBag = {};
        for (const key of Object.keys(values)) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the bag
            if (!isUnset(values[key])) {
                // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the bag
                result[key] = values[key];
            }
        }
        return result;
    }

    /**
     * Gets the values stored before the formatting change started. Mirrors `FormatBase.OldPropertiesHash`.
     *
     * @returns {FormatPropertyBag | undefined} The old values, or undefined when no change is tracked.
     * @private
     */
    get oldPropertiesHash(): FormatPropertyBag | undefined {
        return this.oldPropertiesValues;
    }

    /**
     * Gets the base format the unset values are resolved from. Mirrors `FormatBase.BaseFormat`.
     *
     * @returns {FormatBase | undefined} The base format.
     * @private
     */
    get baseFormat(): FormatBase | undefined {
        return this.baseFormatValue;
    }

    /**
     * Gets or sets the parent (owner) format of a composite format. Mirrors `FormatBase.ParentFormat`.
     *
     * @returns {FormatBase | undefined} The parent format.
     * @private
     */
    get parentFormat(): FormatBase | undefined {
        return this.parentFormatValue;
    }
    set parentFormat(value: FormatBase | undefined) {
        this.parentFormatValue = value;
    }

    /**
     * Applies the base format. Mirrors `FormatBase.ApplyBase`.
     *
     * @param {FormatBase | undefined} baseFormat - The base format.
     * @returns {void} Nothing is returned.
     * @private
     */
    applyBase(baseFormat: FormatBase | undefined): void {
        this.baseFormatValue = baseFormat;
    }

    /**
     * Determines whether the property is explicitly set. Mirrors `FormatBase.HasKey`.
     *
     * @param {string} key - The property key.
     * @returns {boolean} True when the format owns a value for the key.
     * @private
     */
    hasKey(key: string): boolean {
        return !isUnset(this.propertyValues[key as string]);
    }

    /**
     * Determines whether the boolean property is explicitly set to true. Mirrors `FormatBase.HasBoolKey`.
     *
     * @param {string} key - The property key.
     * @returns {boolean} True when the key holds `true`.
     * @private
     */
    hasBoolKey(key: string): boolean {
        return this.propertyValues[key as string] === true;
    }

    /**
     * Determines whether the property has a value, own or inherited from the base format. Mirrors
     * `FormatBase.HasValue`.
     *
     * @param {string} key - The property key.
     * @returns {boolean} True when the own or the base chain holds a value.
     * @private
     */
    hasValue(key: string): boolean {
        return this.hasKey(key) || (this.baseFormatValue !== undefined && this.baseFormatValue.hasValue(key));
    }

    /**
     * Resolves the value of the property: own value, then the base format chain, then the default.
     * Mirrors `FormatBase.GetPropertyValue`.
     *
     * @param {string} key - The property key.
     * @returns {unknown} The resolved value.
     * @private
     */
    getPropertyValue(key: string): unknown {
        const own: unknown = this.propertyValues[key as string];
        if (!isUnset(own)) {
            return own;
        }
        if (this.baseFormatValue !== undefined && this.baseFormatValue.hasValue(key)) {
            return this.baseFormatValue.getPropertyValue(key);
        }
        return this.defaultValue(key);
    }

    /**
     * Sets the own value of the property. Mirrors `FormatBase.SetPropertyValue`.
     *
     * @param {string} key - The property key.
     * @param {unknown} value - The value; undefined removes the own value.
     * @returns {void} Nothing is returned.
     * @private
     */
    setPropertyValue(key: string, value: unknown): void {
        const values: FormatPropertyBag = this.propertyValues;
        values[key as string] = value;
        this.propertyValues = values;
    }

    /**
     * Removes every explicitly set value. Mirrors `FormatBase.ClearFormatting`.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    clearFormatting(): void {
        this.propertyValues = this.clearedBag(this.propertyValues);
    }

    /**
     * Imports the members of the source format into this format. Mirrors `FormatBase.ImportContainer`.
     *
     * @param {FormatBase} format - The source format.
     * @returns {void} Nothing is returned.
     * @private
     */
    importContainer(format: FormatBase): void {
        this.copyProperties(format);
        this.importMembers(format);
    }

    /**
     * Imports the members that are not part of the property bag (composite children). Mirrors
     * `FormatBase.ImportMembers`; a format overrides it to import its composites.
     *
     * @param {FormatBase} format - The source format.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected importMembers(format: FormatBase): void {
        if (format === undefined) {
            return;
        }
    }

    /**
     * Copies the explicitly set values of the source format; values the source does not own are left untouched.
     * Mirrors `FormatBase.CopyProperties`.
     *
     * @param {FormatBase} format - The source format.
     * @returns {void} Nothing is returned.
     * @private
     */
    copyProperties(format: FormatBase): void {
        const source: FormatPropertyBag = format.propertiesHash;
        const values: FormatPropertyBag = this.propertyValues;
        for (const key of Object.keys(source)) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the bag
            values[key] = cloneValue(source[key]);
        }
        this.propertyValues = values;
    }

    /**
     * Replaces the values of this format by those of the source format (values the source does not own are removed).
     * Mirrors `FormatBase.CopyFormat`.
     *
     * @param {FormatBase} format - The source format.
     * @returns {void} Nothing is returned.
     * @private
     */
    copyFormat(format: FormatBase): void {
        const values: FormatPropertyBag = this.clearedBag(this.propertyValues);
        const source: FormatPropertyBag = format.propertiesHash;
        for (const key of Object.keys(source)) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the bag
            values[key] = cloneValue(source[key]);
        }
        this.propertyValues = values;
    }

    /**
     * Updates the values of this format with the values owned by the source format. Mirrors
     * `FormatBase.UpdateProperties`.
     *
     * @param {FormatBase} format - The source format.
     * @returns {void} Nothing is returned.
     * @private
     */
    updateProperties(format: FormatBase): void {
        this.copyProperties(format);
    }

    /**
     * Compares the explicitly set values of the two formats. Mirrors `FormatBase.Compare(FormatBase)`.
     *
     * @param {FormatBase} format - The format to compare with.
     * @returns {boolean} True when both formats own the same values.
     * @private
     */
    compare(format: FormatBase): boolean {
        return format !== undefined && sameValue(this.propertiesHash, format.propertiesHash);
    }

    /**
     * Compares one property of the two formats. Mirrors `FormatBase.Compare(int, FormatBase)`.
     *
     * @param {string} key - The property key.
     * @param {FormatBase} format - The format to compare with.
     * @returns {boolean} True when the property is equal.
     * @private
     */
    compareProperty(key: string, format: FormatBase): boolean {
        return format !== undefined && sameValue(this.propertyValues[key as string], format.propertyValues[key as string]);
    }

    /**
     * Rejects the tracked formatting change: restores the old values. Mirrors `FormatBase.RemoveChanges`.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    removeChanges(): void {
        if (this.oldPropertiesValues !== undefined) {
            this.propertyValues = this.cloneBag(this.oldPropertiesValues);
        }
        this.oldPropertiesValues = undefined;
        this.formattingChange = false;
    }

    /**
     * Accepts the tracked formatting change: keeps the current values. Mirrors `FormatBase.AcceptChanges`.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    acceptChanges(): void {
        this.oldPropertiesValues = undefined;
        this.formattingChange = false;
    }

    /**
     * Closes this instance. Mirrors `FormatBase.Close`.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    close(): void {
        this.contentRevisions = [];
        this.clonedRevisionsInternal = undefined;
        this.oldPropertiesValues = undefined;
        this.baseFormatValue = undefined;
        this.parentFormatValue = undefined;
    }

    private clearedBag(values: FormatPropertyBag): FormatPropertyBag {
        const cleared: FormatPropertyBag = {};
        for (const key of Object.keys(values)) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the bag
            cleared[key] = Array.isArray(values[key]) ? [] : undefined;
        }
        return cleared;
    }

    private cloneBag(values: FormatPropertyBag): FormatPropertyBag {
        const copy: FormatPropertyBag = {};
        for (const key of Object.keys(values)) {
            // eslint-disable-next-line security/detect-object-injection -- key comes from Object.keys of the bag
            copy[key] = cloneValue(values[key]);
        }
        return copy;
    }
}
