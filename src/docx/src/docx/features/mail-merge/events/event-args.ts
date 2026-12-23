import { WordDocument } from '../../document/document';
import { TextRange } from '../../document/text-range';
import { CharacterFormat } from '../../document/character-format';
import { Field as MergeField } from '../../fields/paragraph-field';
import { Picture } from '../../images/index';
import { MailMergeRecord } from '../data/mail-merge-data-table';

/**
 * A value that can be merged.
 *
 * @private
 */
export type MailMergeValue = string | number | boolean | bigint | Date | Uint8Array | null | undefined | object;

/**
 * Event data of the `mergeField` callback.
 *
 * @public
 */
export class MergeFieldEventArgs {
    /** The document being merged (same object as the callback `sender`). */
    readonly document: WordDocument;
    /** Field name without prefix. */
    readonly fieldName: string;
    /** Value taken from the data source. */
    readonly fieldValue: MailMergeValue;
    /** Name of the innermost group; empty for a name/value merge. */
    readonly tableName: string;
    /** Colon-joined group path. */
    readonly groupName: string;
    /** Zero-based record index (value index for a name/value merge). */
    readonly rowIndex: number;
    /** The merge field being replaced. */
    readonly currentMergeField: MergeField;
    /** The run that replaces the field; edit its text or character format. */
    readonly textRange: TextRange;
    private textValue: string;

    /**
     * @param {WordDocument} document - The document.
     * @param {MergeField} field - The field.
     * @param {string} fieldName - The field name.
     * @param {MailMergeValue} fieldValue - The value.
     * @param {string} text - The converted text.
     * @param {string} tableName - The table name.
     * @param {string} groupName - The group path.
     * @param {number} rowIndex - The row index.
     * @param {TextRange} textRange - The run.
     * @private
     */
    constructor(document: WordDocument, field: MergeField, fieldName: string, fieldValue: MailMergeValue, text: string,
                tableName: string, groupName: string, rowIndex: number, textRange: TextRange) {
        this.document = document;
        this.currentMergeField = field;
        this.fieldName = fieldName;
        this.fieldValue = fieldValue;
        this.textValue = text;
        this.tableName = tableName;
        this.groupName = groupName;
        this.rowIndex = rowIndex;
        this.textRange = textRange;
        this.textRange.text = text;
    }

    /** Text that replaces the field. */
    get text(): string {
        return this.textValue;
    }

    set text(value: string) {
        this.textValue = value;
        this.textRange.text = value;
    }

    /** Shortcut for `textRange.characterFormat`. */
    get characterFormat(): CharacterFormat {
        return this.textRange.characterFormat;
    }
}

/**
 * Event data of the `mergeImageField` callback.
 *
 * @public
 */
export class MergeImageFieldEventArgs extends MergeFieldEventArgs {
    /** The picture that is inserted; its size and format are editable. */
    readonly picture: Picture;
    /** `true` leaves the field alone (kept or removed according to `clearFields`). */
    skip: boolean = false;
    private imageBytes: Uint8Array | undefined;
    private hasImage: boolean = false;

    /**
     * @param {WordDocument} document - The document.
     * @param {MergeField} field - The field.
     * @param {string} fieldName - The field name.
     * @param {MailMergeValue} fieldValue - The value.
     * @param {string} tableName - The table name.
     * @param {string} groupName - The group path.
     * @param {number} rowIndex - The row index.
     * @param {TextRange} textRange - The run.
     * @param {Picture} picture - The picture.
     * @private
     */
    constructor(document: WordDocument, field: MergeField, fieldName: string, fieldValue: MailMergeValue,
                tableName: string, groupName: string, rowIndex: number, textRange: TextRange, picture: Picture) {
        super(document, field, fieldName, fieldValue, '', tableName, groupName, rowIndex, textRange);
        this.picture = picture;
    }

    /** Encoded image bytes (PNG, JPEG, ...). Assigning decodes immediately. */
    get image(): Uint8Array | undefined {
        return this.imageBytes;
    }

    set image(value: Uint8Array | undefined) {
        if (value === undefined || value === null) {
            this.imageBytes = undefined;
            this.hasImage = false;
            return;
        }
        this.picture.loadImage(value);
        this.imageBytes = value;
        this.hasImage = true;
    }

    /** Alias of `image`; also accepts an `ArrayBuffer`. */
    get imageStream(): Uint8Array | ArrayBuffer | undefined {
        return this.imageBytes;
    }

    set imageStream(value: Uint8Array | ArrayBuffer | undefined) {
        this.image = value instanceof ArrayBuffer ? new Uint8Array(value) : value;
    }

    /**
     * @returns {boolean} Whether an image was supplied.
     * @private
     */
    get hasImageData(): boolean {
        return this.hasImage;
    }
}

/**
 * Event data of the `beforeClearField` callback.
 *
 * @public
 */
export class BeforeClearFieldEventArgs {
    /** Field name including its prefix, for example `Image:Logo`. */
    readonly fieldName: string;
    /** Current (empty) value; assign a non-empty string to supply a replacement. */
    fieldValue: MailMergeValue;
    /** Colon-joined group path; empty for a name/value merge. */
    readonly groupName: string;
    /** `true` when a column of that name exists in the data source. */
    readonly hasMappedFieldInDataSource: boolean;
    /** Zero-based record index; `-1` for a name/value merge. */
    readonly rowIndex: number;
    /** Initial value is `mailMerge.clearFields`; applies to this field only. */
    clearField: boolean;
    /** The merge field. */
    readonly currentMergeField: MergeField;

    /**
     * @param {MergeField} field - The field.
     * @param {string} fieldName - The name.
     * @param {MailMergeValue} fieldValue - The value.
     * @param {string} groupName - The group path.
     * @param {boolean} hasMapped - Whether the column exists.
     * @param {number} rowIndex - The row index.
     * @param {boolean} clearField - The initial clear flag.
     * @private
     */
    constructor(field: MergeField, fieldName: string, fieldValue: MailMergeValue, groupName: string, hasMapped: boolean,
                rowIndex: number, clearField: boolean) {
        this.currentMergeField = field;
        this.fieldName = fieldName;
        this.fieldValue = fieldValue;
        this.groupName = groupName;
        this.hasMappedFieldInDataSource = hasMapped;
        this.rowIndex = rowIndex;
        this.clearField = clearField;
    }
}

/**
 * Event data of the `beforeClearGroupField` callback.
 *
 * @public
 */
export class BeforeClearGroupFieldEventArgs {
    /** Colon-joined group path. */
    readonly groupName: string;
    /** Reserved; always `false`. */
    readonly hasMappedGroupInDataSource: boolean = false;
    /** Initial value is `mailMerge.clearFields`. */
    clearGroup: boolean;
    /** Names of the merge fields inside the group (markers excluded). */
    readonly fieldNames: ReadonlyArray<string>;
    /** Records rendered instead of the empty group after the callback returns. */
    alternateValues: Iterable<MailMergeRecord> | undefined;

    /**
     * @param {string} groupName - The group path.
     * @param {boolean} clearGroup - The initial flag.
     * @param {ReadonlyArray<string>} fieldNames - The field names.
     * @private
     */
    constructor(groupName: string, clearGroup: boolean, fieldNames: ReadonlyArray<string>) {
        this.groupName = groupName;
        this.clearGroup = clearGroup;
        this.fieldNames = fieldNames;
    }
}
