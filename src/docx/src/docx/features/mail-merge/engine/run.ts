import { WordDocument } from '../../document/document';
import { Paragraph } from '../../document/paragraph';
import { MailMergeDataTable, MailMergeRecord } from '../data/mail-merge-data-table';
import { MergeFieldEventArgs, MergeImageFieldEventArgs, BeforeClearFieldEventArgs, BeforeClearGroupFieldEventArgs } from '../events/event-args';

/**
 * Callbacks and mapped fields of the owning `MailMerge`; read at every dispatch.
 *
 * @private
 */
export interface MailMergeHost {
    mergeField?: ((sender: WordDocument, args: MergeFieldEventArgs) => void) | null;
    mergeImageField?: ((sender: WordDocument, args: MergeImageFieldEventArgs) => void) | null;
    beforeClearField?: ((sender: WordDocument, args: BeforeClearFieldEventArgs) => void) | null;
    beforeClearGroupField?: ((sender: WordDocument, args: BeforeClearGroupFieldEventArgs) => void) | null;
    getMapped(documentFieldName: string): string | undefined;
}

/** Option flags, snapshotted at the start of a merge call. */
export interface MailMergeOptionValues {
    clearFields: boolean;
    removeEmptyParagraphs: boolean;
    removeEmptyGroup: boolean;
    insertAsNewRow: boolean;
    startAtNewPage: boolean;
}

/**
 * Active record of a group.
 *
 * @private
 */
export interface RecordFrame {
    groupName: string;
    table: MailMergeDataTable;
    rows: ReadonlyArray<MailMergeRecord>;
    rowIndex: number;
}

/**
 * Per-call merge context (never shared between calls).
 *
 * @private
 */
export class MergeRun {
    readonly document: WordDocument;
    readonly host: MailMergeHost;
    readonly options: MailMergeOptionValues;
    /** Working copy of `clearFields`, restored after every field or group. */
    clearFields: boolean;
    readonly frames: RecordFrame[] = [];
    /** Paragraphs to delete when the merge finishes. */
    readonly emptyParagraphs: Paragraph[] = [];
    /** Begin marker fields of regions already handled or deliberately left alone. */
    readonly handled: object[] = [];
    /** Name/value arrays for `execute`; undefined for group merges. */
    names: ReadonlyArray<string> | undefined;
    values: ReadonlyArray<string> | undefined;

    constructor(document: WordDocument, host: MailMergeHost, options: MailMergeOptionValues) {
        this.document = document;
        this.host = host;
        this.options = options;
        this.clearFields = options.clearFields;
    }

    /**
     * @returns {string} Colon-joined group path.
     * @private
     */
    groupPath(): string {
        return this.frames.map((f: RecordFrame): string => f.groupName).join(':');
    }

    /**
     * @returns {string} Innermost group name.
     * @private
     */
    tableName(): string {
        return this.frames.length === 0 ? '' : this.frames[this.frames.length - 1].groupName;
    }
}
