import { invalidArgument } from '../errors';

/** A record: any plain object, null-prototype object or class instance. */
export type MailMergeRecord = object;

function isRecord(value: unknown): value is MailMergeRecord {
    return value !== null && typeof value === 'object' && !Array.isArray(value) &&
        !(value instanceof Map) && !(value instanceof Set) && !(value instanceof Date) && !(value instanceof Uint8Array);
}

/**
 * Represents the data tables to perform mail merge operation.
 *
 * @public
 */
export class MailMergeDataTable {
    private readonly nameValue: string;
    private readonly rowList: MailMergeRecord[];
    private columnList: string[] | undefined;

    /**
     * @param {string} groupName - The group name (must match the group markers in the document).
     * @param {Iterable<object>} rows - The records. Every record must be a non-null object.
     */
    constructor(groupName: string, rows: Iterable<MailMergeRecord> | ArrayLike<MailMergeRecord>) {
        if (typeof groupName !== 'string' || groupName.length === 0) {
            throw invalidArgument('MailMergeDataTable groupName must be a non-empty string');
        }
        if (rows === null || rows === undefined || typeof rows === 'string' || typeof rows !== 'object') {
            throw invalidArgument('MailMergeDataTable rows must be an array or iterable of records');
        }
        const list: MailMergeRecord[] = [];
        const source: Iterable<MailMergeRecord> = rows as Iterable<MailMergeRecord>;
        if (typeof (source as { [Symbol.iterator]?: unknown })[Symbol.iterator] === 'function') {
            const it: Iterator<MailMergeRecord> = source[Symbol.iterator]();
            for (let step: IteratorResult<MailMergeRecord> = it.next(); !step.done; step = it.next()) {
                list.push(step.value);
            }
        } else if (typeof (rows as ArrayLike<MailMergeRecord>).length === 'number') {
            const arrayLike: ArrayLike<MailMergeRecord> = rows as ArrayLike<MailMergeRecord>;
            for (let i: number = 0; i < arrayLike.length; i++) {
                list.push(arrayLike[i as number]);
            }
        } else {
            throw invalidArgument('MailMergeDataTable rows must be an array or iterable of records');
        }
        for (let i: number = 0; i < list.length; i++) {
            if (!isRecord(list[i as number])) {
                throw invalidArgument('MailMergeDataTable row ' + String(i) + ' must be a non-null object');
            }
        }
        this.nameValue = groupName;
        this.rowList = list;
    }

    /**
     * Gets a group name. Read-only.
     *
     * ```typescript
     * let document = WordDocument.open(templateBytes);
     * let orders = [
     *     {
     *         OrderID: '10248',
     *         CustomerName: 'Maria Anders'
     *     },
     *     {
     *         OrderID: '10249',
     *         CustomerName: 'Ana Trujillo'
     *     }
     * ];
     * let table = new MailMergeDataTable('Orders', orders);
     * // Get the group name
     * console.log(table.groupName); // Orders
     * document.mailMerge.executeGroup(table);
     * document.save('Result.docx');
     * ```
     *
     * @type {string}
     */
    get groupName(): string {
        return this.nameValue;
    }

    /** Number of records. */
    get rowsCount(): number {
        return this.rowList.length;
    }

    /**
     * @returns {MailMergeRecord[]} The records.
     * @private
     */
    get rows(): ReadonlyArray<MailMergeRecord> {
        return this.rowList;
    }

    /**
     * Union of own enumerable string keys across all rows, in first-seen order.
     *
     * @returns {string[]} The columns.
     * @private
     */
    get columns(): string[] {
        if (this.columnList === undefined) {
            const seen: { [key: string]: boolean } = Object.create(null) as { [key: string]: boolean };
            const result: string[] = [];
            for (const row of this.rowList) {
                for (const key of Object.keys(row)) {
                    if (!seen[key as string]) {
                        seen[key as string] = true;
                        result.push(key);
                    }
                }
            }
            this.columnList = result;
        }
        return this.columnList;
    }
}

/**
 * Reads a cell of a record by exact name (own properties and class accessors only, never `Object.prototype`).
 *
 * @param {MailMergeRecord} row - The record.
 * @param {string} name - The column name.
 * @returns {unknown} The value, or `undefined`.
 * @private
 */
export function readCell(row: MailMergeRecord, name: string): unknown {
    if (Object.prototype.hasOwnProperty.call(row, name)) {
        return (row as { [key: string]: unknown })[name as string];
    }
    // Class accessors / inherited members declared by the record's own class (not Object.prototype).
    let proto: object | null = Object.getPrototypeOf(row) as object | null;
    while (proto !== null && proto !== Object.prototype) {
        if (Object.prototype.hasOwnProperty.call(proto, name)) {
            const descriptor: PropertyDescriptor | undefined = Object.getOwnPropertyDescriptor(proto, name);
            if (descriptor !== undefined && typeof descriptor.get === 'function') {
                return (descriptor.get as () => unknown).call(row);
            }
            return undefined;
        }
        proto = Object.getPrototypeOf(proto) as object | null;
    }
    return undefined;
}

/**
 * Finds the actual column key matching `name` case-insensitively (ASCII/Unicode `toUpperCase`, DD-6), accepting a name
 * wrapped in double quotes.
 *
 * @param {MailMergeDataTable} table - The table.
 * @param {string} name - The name.
 * @returns {string | undefined} The column key.
 * @private
 */
export function findColumn(table: MailMergeDataTable, name: string): string | undefined {
    let wanted: string = name;
    if (wanted.length >= 2 && wanted.charAt(0) === '"' && wanted.charAt(wanted.length - 1) === '"') {
        wanted = wanted.substring(1, wanted.length - 1);
    }
    const upper: string = wanted.toUpperCase();
    const columns: string[] = table.columns;
    for (let i: number = 0; i < columns.length; i++) {
        if (columns[i as number].toUpperCase() === upper) {
            return columns[i as number];
        }
    }
    // Accessor-only members of class records.
    for (const row of table.rows) {
        let proto: object | null = Object.getPrototypeOf(row) as object | null;
        while (proto !== null && proto !== Object.prototype) {
            for (const key of Object.getOwnPropertyNames(proto)) {
                if (key !== 'constructor' && key.toUpperCase() === upper) {
                    const d: PropertyDescriptor | undefined = Object.getOwnPropertyDescriptor(proto, key);
                    if (d !== undefined && typeof d.get === 'function') {
                        return key;
                    }
                }
            }
            proto = Object.getPrototypeOf(proto) as object | null;
        }
    }
    return undefined;
}
