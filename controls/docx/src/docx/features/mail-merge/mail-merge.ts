import { WordDocument } from '../document/document';
import { Body } from '../document/body';
import { Paragraph } from '../document/paragraph';
import { FieldType } from '../fields/paragraph-field';
import { MailMergeCatalog } from './index';
import { MailMergeDataTable } from './data/mail-merge-data-table';
import { BeforeClearFieldEventArgs, BeforeClearGroupFieldEventArgs, MergeFieldEventArgs, MergeImageFieldEventArgs } from './events/event-args';
import { MailMergeHost, MailMergeOptionValues, MergeRun } from './engine/run';
import { deleteEmptyParagraphs, bindField } from './engine/binder';
import { executeRegions } from './engine/groups';
import { ParagraphLocation, documentParagraphs, isBeginPrefix, isEndPrefix, scanParagraph } from './engine/scan';
import { invalidArgument } from './errors';

const IMPLICIT_GROUP: string = '__MailMergeDocument__';

/** Signature of the mail merge callbacks. `sender` is the document being merged. */
export type MailMergeCallback<TArgs> = (sender: WordDocument, args: TArgs) => void;

/**
 * Maps merge field names used in the document to column or value names of the data source.
 *
 * @public
 */
export class MappedFieldCollection {
    private readonly map: { [key: string]: string } = Object.create(null) as { [key: string]: string };
    private readonly keys: string[] = [];

    /** Number of mappings. */
    get count(): number {
        return this.keys.length;
    }

    /**
     * Maps a merge field of the document to a data source name. An existing key is replaced.
     *
     * @param {string} documentFieldName - Field name as written in the document.
     * @param {string} dataSourceFieldName - Name in the data source.
     * @returns {void}
     */
    add(documentFieldName: string, dataSourceFieldName: string): void {
        if (typeof documentFieldName !== 'string' || typeof dataSourceFieldName !== 'string') {
            throw invalidArgument('mappedFields.add requires two strings');
        }
        if (this.keys.indexOf(documentFieldName) === -1) {
            this.keys.push(documentFieldName);
        }
        this.map[documentFieldName as string] = dataSourceFieldName;
    }

    /**
     * @param {string} documentFieldName - The key.
     * @returns {void}
     */
    remove(documentFieldName: string): void {
        const at: number = this.keys.indexOf(documentFieldName);
        if (at !== -1) {
            this.keys.splice(at, 1);
            delete this.map[documentFieldName as string];
        }
    }

    /**
     * @returns {void}
     */
    clear(): void {
        this.keys.length = 0;
        for (const key of Object.keys(this.map)) {
            delete this.map[key as string];
        }
    }

    /**
     * @param {string} documentFieldName - The key.
     * @returns {boolean} Whether the key is mapped.
     */
    containsKey(documentFieldName: string): boolean {
        return this.keys.indexOf(documentFieldName) !== -1;
    }

    /**
     * @param {string} documentFieldName - The key.
     * @returns {string | undefined} The mapped name, or `undefined`.
     */
    get(documentFieldName: string): string | undefined {
        return this.keys.indexOf(documentFieldName) === -1 ? undefined : this.map[documentFieldName as string];
    }
}

/**
 * Represents the mail merge settings.
 *
 * @public
 */
export class MailMergeSettings {
    private readonly catalog: MailMergeCatalog;
    private overridden: boolean = false;
    private overrideValue: string = '';

    /**
     * @param {MailMergeCatalog} catalog - The loaded catalog.
     * @private
     */
    constructor(catalog: MailMergeCatalog) {
        this.catalog = catalog;
    }

    /**
     * Gets a value indicating whether the document has mail merge settings or not.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * // Check and remove the mail merge settings
     * if (document.mailMerge.settings.hasData) {
     *     document.mailMerge.settings.removeData();
     * }
     * // Save the document
     * document.save('Result.docx');
     * ```
     *
     * @returns {boolean} True, if the document has mail merge settings. Otherwise false.
     */
    get hasData(): boolean {
        if (this.catalog.isDataRemoved()) {
            return false;
        }
        if (this.overridden) {
            return this.overrideValue.length > 0;
        }
        return this.catalog.hasRecipientsPart() || this.catalog.dataSourceTargets().length > 0;
    }

    /**
     * Path of the linked data source; empty when there is none. The library never opens it.
     *
     * @private
     */
    get dataSource(): string {
        if (this.overridden) {
            return this.overrideValue;
        }
        const targets: ReadonlyArray<string> = this.catalog.dataSourceTargets();
        return targets.length > 0 ? targets[0] : '';
    }

    /**
     * @param {string} value - The data source path.
     * @private
     */
    set dataSource(value: string) {
        if (typeof value !== 'string') {
            throw invalidArgument('dataSource must be a string');
        }
        this.overridden = true;
        this.overrideValue = value;
    }

    /**
     * Removes the mail merge settings.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * // Check and remove the mail merge settings
     * if (document.mailMerge.settings.hasData) {
     *     document.mailMerge.settings.removeData();
     * }
     * // Save the document
     * document.save('Result.docx');
     * ```
     *
     * @returns {void}
     */
    removeData(): void {
        this.overridden = true;
        this.overrideValue = '';
        this.catalog.markDataRemoved();
    }
}

/**
 * Represents the mail merge functionality in the Word document.
 *
 * @public
 */
export class MailMerge implements MailMergeHost {
    /** Remove merge fields that have no value. @default true */
    clearFields: boolean = true;
    /**
     * Gets or sets a value indicating whether to remove paragraphs that contain empty merge fields.
     *
     * ```typescript
     * let document = WordDocument.create();
     * // Remove paragraphs that become empty after merging
     * document.mailMerge.removeEmptyParagraphs = true;
     * document.mailMerge.execute(['Name'], ['Nancy']);
     * // Save the document
     * document.save('output.docx');
     * ```
     *
     * @default false
     * @type {boolean}
     */
    removeEmptyParagraphs: boolean = false;
    /**
     * Gets or sets a value indicating whether to remove groups that contain empty merge fields.
     *
     * ```typescript
     * let document = WordDocument.open(fileStream);
     * // Get employee data
     * let employees: EmployeeDetails[] = getEmployees();
     * // Create root MailMergeDataTable
     * let dataTable = new MailMergeDataTable('Employees', employees);
     * // Remove empty groups
     * document.mailMerge.removeEmptyGroup = true;
     * // Execute nested mail merge
     * document.mailMerge.executeNestedGroup(dataTable);
     * // Save result
     * document.save('Result.docx');
     * ```
     *
     * @default false
     * @type {boolean}
     */
    removeEmptyGroup: boolean = false;
    /** Repeat a group whose markers are in one single-cell row as new rows. @default false */
    insertAsNewRow: boolean = false;
    /** Start each repeated top-level group on a new page. @default false */
    startAtNewPage: boolean = false;
    /** Name mappings. */
    readonly mappedFields: MappedFieldCollection = new MappedFieldCollection();
    /**
     * Gets the mail merge settings.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * // Check and remove the mail merge settings
     * if (document.mailMerge.settings.hasData) {
     *     document.mailMerge.settings.removeData();
     * }
     * // Save the document
     * document.save('Result.docx');
     * ```
     *
     * @type {MailMergeSettings}
     */
    readonly settings: MailMergeSettings;

    /**
     * Occurs during mail merge when a text merge field is encountered in the document.
     *
     * ```typescript
     * // Load an existing document
     * let document = WordDocument.open(data);
     * // Change the text of every merged field
     * document.mailMerge.mergeField = (sender: object, args: MergeFieldEventArgs): void => {
     *     args.text = args.text.toUpperCase();
     * };
     * document.mailMerge.execute(['Name'], ['Nancy']);
     * document.save('Result.docx');
     * ```
     *
     * @event mergeField
     */
    mergeField?: MailMergeCallback<MergeFieldEventArgs> | null;
    /**
     * Occurs during mail merge when an image merge field is encountered in the document.
     *
     * ```typescript
     * // Load an existing document
     * let document = WordDocument.open(data);
     * // Supply the image for every `Image:` merge field
     * document.mailMerge.mergeImageField = (sender: object, args: MergeImageFieldEventArgs): void => {
     *     // Inspect or replace the image through the event arguments
     * };
     * document.mailMerge.execute([{ Photo: 'photo.png' }]);
     * document.save('Result.docx');
     * ```
     *
     * @event mergeImageField
     */
    mergeImageField?: MailMergeCallback<MergeImageFieldEventArgs> | null;
    /**
     * Occurs during mail merge when an unmerged field is encountered in the document.
     *
     * ```typescript
     * // Load an existing document
     * let document = WordDocument.open(data);
     * // Supply a value for a field that has no data
     * document.mailMerge.beforeClearField = (sender: object, args: BeforeClearFieldEventArgs): void => {
     *     // Inspect the unmerged field through the event arguments
     * };
     * document.mailMerge.execute(['Name'], ['Nancy']);
     * document.save('Result.docx');
     * ```
     *
     * @event beforeClearField
     */
    beforeClearField?: MailMergeCallback<BeforeClearFieldEventArgs> | null;
    /**
     * Occurs during mail merge when an unmerged group is encountered in the document.
     *
     * ```typescript
     * // Load an existing document
     * let document = WordDocument.open(data);
     * // Handle a group that has no records
     * document.mailMerge.beforeClearGroupField = (sender: object, args: BeforeClearGroupFieldEventArgs): void => {
     *     // Inspect the unmerged group through the event arguments
     * };
     * document.mailMerge.executeGroup(new MailMergeDataTable('Orders', []));
     * document.save('Result.docx');
     * ```
     *
     * @event beforeClearGroupField
     */
    beforeClearGroupField?: MailMergeCallback<BeforeClearGroupFieldEventArgs> | null;

    private readonly document: WordDocument;
    private readonly catalog: MailMergeCatalog;
    private running: boolean = false;
    private implicitGroup: boolean = false;

    /**
     * @param {WordDocument} document - The document.
     * @param {MailMergeCatalog} catalog - The loaded catalog.
     * @private
     */
    constructor(document: WordDocument, catalog: MailMergeCatalog) {
        this.document = document;
        this.catalog = catalog;
        this.settings = new MailMergeSettings(catalog);
    }

    /**
     * @param {string} documentFieldName - The key.
     * @returns {string | undefined} The mapped name.
     * @private
     */
    getMapped(documentFieldName: string): string | undefined {
        return this.mappedFields.get(documentFieldName);
    }

    /**
     * Performs the mail merge operation using an array of field names with its values as data source.
     *
     * ```typescript
     * let document = WordDocument.create();
     * // Add a merge field
     * let paragraph = document.sections[0].body.appendParagraph();
     * paragraph.appendField('Name', FieldType.MergeField);
     * // Replace the merge field with a value
     * document.mailMerge.execute(['Name'], ['Nancy']);
     * // Save the document
     * document.save('output.docx');
     * ```
     *
     * @param {ReadonlyArray<string>} fieldNames The array of merge field names.
     * @param {ReadonlyArray<string>} fieldValues The array of merge field values.
     * @returns {void}
     */
    execute(fieldNames: ReadonlyArray<string>, fieldValues: ReadonlyArray<string>): void;
    /**
     * Performs the mail merge operation using an Iterable as data source.
     *
     * ```typescript
     * let document = WordDocument.create();
     * // Add merge fields
     * let paragraph = document.sections[0].body.appendParagraph();
     * paragraph.appendField('Name', FieldType.MergeField);
     * paragraph.appendText(' - ');
     * paragraph.appendField('City', FieldType.MergeField);
     * // Merge one copy of the content per record
     * document.mailMerge.execute([{ Name: 'Nancy', City: 'Seattle' }, { Name: 'Andrew', City: 'Tacoma' }]);
     * // Save the document
     * document.save('output.docx');
     * ```
     *
     * @param {Iterable<object>} dataSource Iterable data source that contains the mail merge field names with corresponding values.
     * @returns {void}
     */
    execute(dataSource: Iterable<object>): void;
    execute(first: ReadonlyArray<string> | Iterable<object>, fieldValues?: ReadonlyArray<string>): void {
        if (first === null || first === undefined) {
            throw invalidArgument('dataSource cannot be null or undefined.');
        }
        if (fieldValues === undefined) {
            this.executeIterable(first as Iterable<object>);
            return;
        }
        const fieldNames: ReadonlyArray<string> = first as ReadonlyArray<string>;
        if (!Array.isArray(fieldNames) || !Array.isArray(fieldValues)) {
            throw invalidArgument('execute requires fieldNames and fieldValues arrays');
        }
        if (fieldNames.length === 0) {
            return;
        }
        this.run((run: MergeRun): void => {
            run.names = fieldNames;
            run.values = fieldValues;
            for (const location of documentParagraphs(this.document)) {
                for (const info of scanParagraph(location.paragraph)) {
                    bindField(run, info);
                }
            }
        });
    }

    /**
     * Performs the mail merge operation for a specified region.
     *
     * ```typescript
     * let document = WordDocument.create();
     * let body = document.sections[0].body;
     * // Add the region markers and a merge field inside the region
     * body.appendParagraph().appendField('BeginGroup:Orders', FieldType.MergeField);
     * body.appendParagraph().appendField('Item', FieldType.MergeField);
     * body.appendParagraph().appendField('EndGroup:Orders', FieldType.MergeField);
     * // Repeat the region once per record
     * let table: MailMergeDataTable = new MailMergeDataTable('Orders', [{ Item: 'Pen' }, { Item: 'Book' }]);
     * document.mailMerge.executeGroup(table);
     * // Save the document
     * document.save('output.docx');
     * ```
     *
     * @param {MailMergeDataTable} dataTable The MailMergeDataTable that contains the data source for performing mail merge operation.
     * @returns {void}
     */
    executeGroup(dataTable: MailMergeDataTable): void {
        this.mergeGroup(dataTable, false);
    }

    /**
     * Performs the nested mail merge operation for a specified region using the MailMergeDataTable as data source.
     *
     * ```typescript
     * // Create a new document
     * let document = WordDocument.create();
     * let body = document.sections[0].body;
     * // Add an outer region that contains an inner region
     * body.appendParagraph().appendField('BeginGroup:Customers', FieldType.MergeField);
     * body.appendParagraph().appendField('Name', FieldType.MergeField);
     * body.appendParagraph().appendField('BeginGroup:Orders', FieldType.MergeField);
     * body.appendParagraph().appendField('Orders:Item', FieldType.MergeField);
     * body.appendParagraph().appendField('EndGroup:Orders', FieldType.MergeField);
     * body.appendParagraph().appendField('EndGroup:Customers', FieldType.MergeField);
     * // Each customer row carries its child records in the `Orders` property
     * let table: MailMergeDataTable = new MailMergeDataTable('Customers', [
     *     { Name: 'Nancy', Orders: [{ Item: 'Pen' }, { Item: 'Book' }] }
     * ]);
     * document.mailMerge.executeNestedGroup(table);
     * // Save the document
     * document.save('output.docx');
     * ```
     *
     * @param {MailMergeDataTable} dataTable The MailMergeDataTable that contains the data source for performing mail merge operation.
     * @returns {void}
     */
    executeNestedGroup(dataTable: MailMergeDataTable): void {
        this.mergeGroup(dataTable, true);
    }

    /**
     * Returns a collection of merge field names found in the document, or in the specified group.
     *
     * ```typescript
     * let document = WordDocument.open(data);
     * // Get all merge field names in the document
     * let allNames = document.mailMerge.getMergeFieldNames();
     * // Get the merge field names inside the `Orders` group
     * let groupNames: string[] = document.mailMerge.getMergeFieldNames('Orders');
     * // Save the document
     * document.save('output.docx');
     * ```
     *
     * @param {string} groupName Name of the group.
     * @returns {string[]} String array containing all merge field names found in the document, or in the specified group.
     */
    getMergeFieldNames(groupName?: string | null): string[] {
        const names: string[] = [];
        const filtered: boolean = groupName !== undefined && groupName !== null;
        let depth: number = 0;
        for (const location of documentParagraphs(this.document)) {
            for (const info of scanParagraph(location.paragraph)) {
                if (!filtered) {
                    names.push(isBeginPrefix(info.prefix) || isEndPrefix(info.prefix) ? info.name : info.rawName);
                } else if (isBeginPrefix(info.prefix) && info.name === groupName) {
                    depth++;
                } else if (isEndPrefix(info.prefix) && info.name === groupName) {
                    depth = depth > 0 ? depth - 1 : 0;
                } else if (depth > 0) {
                    names.push(info.rawName);
                }
            }
        }
        return names;
    }

    /**
     * Gets a collection of merge field group names in the document.
     *
     * ```typescript
     * // Load an existing document
     * let document = WordDocument.open(data);
     * // Get the merge field group names
     * let groupNames = document.mailMerge.getMergeGroupNames();
     * // Save the document
     * document.save('output.docx');
     * ```
     *
     * @returns {string[]} String array containing all merge field group names in the document.
     */
    getMergeGroupNames(): string[] {
        const sequence: { begin: boolean; name: string }[] = [];
        for (const location of documentParagraphs(this.document)) {
            for (const info of scanParagraph(location.paragraph)) {
                if (isBeginPrefix(info.prefix)) {
                    sequence.push({ begin: true, name: info.name });
                } else if (isEndPrefix(info.prefix)) {
                    sequence.push({ begin: false, name: info.name });
                }
            }
        }
        const result: string[] = [];
        const usedEnds: number[] = [];
        for (let i: number = 0; i < sequence.length; i++) {
            if (!sequence[i as number].begin) {
                continue;
            }
            for (let j: number = i + 1; j < sequence.length; j++) {
                if (!sequence[j as number].begin && sequence[j as number].name === sequence[i as number].name &&
                    usedEnds.indexOf(j) === -1) {
                    usedEnds.push(j);
                    result.push(sequence[i as number].name);
                    break;
                }
            }
        }
        return result;
    }

    // ---- compatibility with the previous read-only settings catalog (kept for existing callers) ----

    /** @returns {boolean} Whether `w:mailMerge` is present. @private */
    present(): boolean {
        return this.catalog.present();
    }

    /** @returns {string | undefined} `w:mainDocumentType`. @private */
    mainDocumentType(): ReturnType<MailMergeCatalog['mainDocumentType']> {
        return this.catalog.mainDocumentType();
    }

    /** @returns {string | undefined} `w:dataType`. @private */
    dataType(): string | undefined {
        return this.catalog.dataType();
    }

    /** @returns {string | undefined} `w:destination`. @private */
    destination(): ReturnType<MailMergeCatalog['destination']> {
        return this.catalog.destination();
    }

    /** @returns {boolean} Whether a recipients part exists. @private */
    hasRecipientsPart(): boolean {
        return this.catalog.hasRecipientsPart();
    }

    /** @returns {number} Number of recipients. @private */
    recipientRecordCount(): number {
        return this.catalog.recipientRecordCount();
    }

    /** @returns {ReadonlyArray<string>} External data source targets. @private */
    dataSourceTargets(): ReadonlyArray<string> {
        return this.catalog.dataSourceTargets();
    }

    private executeIterable(dataSource: Iterable<object>): void {
        const table: MailMergeDataTable = new MailMergeDataTable(IMPLICIT_GROUP, dataSource);
        const markers: Paragraph[] = [];
        for (let i: number = 0; i < this.document.sections.count; i++) {
            const body: Body = (this.document.sections[i as number] as unknown as { body: Body }).body;
            // `insertParagraph(0)` is relative to the paragraphs, so it lands after a leading table; the marker must open the body.
            let begin: Paragraph = body.insertParagraph(0);
            if ((body.items.toArray() as object[]).indexOf(begin) !== 0) {
                const moved: Paragraph = begin.clone();
                body.items.remove(begin);
                body.items.insert(0, moved);
                begin = moved;
            }
            begin.appendField('BeginGroup:' + IMPLICIT_GROUP, FieldType.MergeField);
            const end: Paragraph = body.appendParagraph();
            end.appendField('EndGroup:' + IMPLICIT_GROUP, FieldType.MergeField);
            markers.push(begin, end);
        }
        this.implicitGroup = true;
        try {
            this.executeGroup(table);
        } finally {
            this.implicitGroup = false;
            // markers are consumed by a successful merge; remove any left after a failure
            for (let i: number = 0; i < this.document.sections.count; i++) {
                const body: Body = (this.document.sections[i as number] as unknown as { body: Body }).body;
                const present: object[] = body.items.toArray() as object[];
                for (const marker of markers) {
                    if (present.indexOf(marker) !== -1) {
                        body.items.remove(marker);
                    }
                }
            }
        }
    }

    private mergeGroup(dataTable: MailMergeDataTable, nested: boolean): void {
        if (!(dataTable instanceof MailMergeDataTable)) {
            throw invalidArgument('A MailMergeDataTable is required');
        }
        this.run((run: MergeRun): void => {
            // The implicit group of `execute(dataSource)` resolves group markers inside each record: a group named after a
            // property of the record is expanded from it, any other group is merged from the record itself.
            executeRegions(run, (): ParagraphLocation[] => documentParagraphs(this.document), dataTable, nested || this.implicitGroup);
        });
    }

    private run(work: (run: MergeRun) => void): void {
        if (this.running) {
            throw invalidArgument('A mail merge is already running; merge methods cannot be called from a callback');
        }
        this.running = true;
        const options: MailMergeOptionValues = {
            clearFields: this.clearFields, removeEmptyParagraphs: this.removeEmptyParagraphs, removeEmptyGroup: this.removeEmptyGroup,
            insertAsNewRow: this.insertAsNewRow, startAtNewPage: this.startAtNewPage
        };
        const run: MergeRun = new MergeRun(this.document, this, options);
        try {
            work(run);
            deleteEmptyParagraphs(run);
        } finally {
            this.running = false;
        }
    }
}
