import { Paragraph } from '../../document/paragraph';
import { ParagraphItem } from '../../document/paragraph-item';
import { TextRange, WireRunGroup } from '../../document/text-range';
import { Field, FieldMark, FieldMarkType, collectFieldResultTextRanges } from '../../fields/paragraph-field';
import { Picture } from '../../images/index';
import { MailMergeDataTable, MailMergeRecord, findColumn, readCell } from '../data/mail-merge-data-table';
import { toMergeText } from '../data/value-text';
import { BeforeClearFieldEventArgs, MailMergeValue, MergeFieldEventArgs, MergeImageFieldEventArgs } from '../events/event-args';
import { applyGeneralFormat, formatDatePicture, formatNumberPicture } from './format';
import { MergeRun, RecordFrame } from './run';
import { MergeFieldInfo, isBeginPrefix, isEndPrefix } from './scan';

/** Result of looking up a field's value. */
/**
 * Lookup.
 *
 * @private
 */
export interface Lookup {
    /** The column/name exists in the data source. */
    found: boolean;
    value: unknown;
    rowIndex: number;
}

/**
 * @param {MergeRun} run - The run.
 * @param {MergeFieldInfo} info - The field.
 * @returns {Lookup} The lookup for a name/value merge.
 * @private
 */
export function lookupNameValue(run: MergeRun, info: MergeFieldInfo): Lookup {
    const names: ReadonlyArray<string> = run.names as ReadonlyArray<string>;
    const values: ReadonlyArray<string> = run.values as ReadonlyArray<string>;
    const mapped: string | undefined = run.host.getMapped(info.rawName);
    const candidates: string[] = [];
    if (mapped !== undefined) {
        candidates.push(mapped);
    }
    candidates.push(info.rawName);
    if (info.name !== info.rawName) {
        candidates.push(info.name);
    }
    for (const candidate of candidates) {
        const upper: string = candidate.toUpperCase();
        for (let i: number = 0; i < names.length; i++) {
            if (typeof names[i as number] === 'string' && names[i as number].toUpperCase() === upper) {
                return { found: true, value: i < values.length ? values[i as number] : undefined, rowIndex: i };
            }
        }
    }
    return { found: false, value: undefined, rowIndex: -1 };
}

/**
 * @param {MergeRun} run - The run.
 * @param {MergeFieldInfo} info - The field.
 * @returns {Lookup} The lookup against the active record frames (current group, then ancestors).
 * @private
 */
export function lookupRecords(run: MergeRun, info: MergeFieldInfo): Lookup {
    const frames: RecordFrame[] = run.frames;
    let name: string = info.rawName;
    let explicit: RecordFrame | undefined;
    const body: string = info.prefix === 'Image' ? info.name : info.rawName;
    const colon: number = body.indexOf(':');
    if (colon !== -1) {
        const group: string = body.substring(0, colon);
        for (let i: number = frames.length - 1; i >= 0; i--) {
            if (frames[i as number].groupName === group) {
                explicit = frames[i as number];
                name = body.substring(colon + 1);
                break;
            }
        }
    } else {
        name = body;
    }
    const mappedName: string | undefined = run.host.getMapped(info.rawName);
    if (mappedName !== undefined) {
        name = mappedName;
    }
    const order: RecordFrame[] = explicit !== undefined ? [explicit] : frames.slice().reverse();
    for (const frame of order) {
        const column: string | undefined = findColumn(frame.table, name);
        if (column !== undefined) {
            const row: MailMergeRecord = frame.rows[frame.rowIndex];
            return { found: true, value: readCell(row, column), rowIndex: frame.rowIndex };
        }
    }
    return { found: false, value: undefined, rowIndex: frames.length > 0 ? frames[frames.length - 1].rowIndex : -1 };
}

/**
 * Reads a string such as `2020-12-07 00:00:00` as a date for a `\@` switch; anything that is not a real calendar date
 * (`22020-08-10 00:00:00`, `2020-11-31`) is not a date and stays as text.
 *
 * @param {string} text - The merge value.
 * @returns {Date | undefined} The local date, or `undefined`.
 */
function parseDateText(text: string): Date | undefined {
    const trimmed: string = text.trim();
    const dateOnly: boolean = trimmed.length === 10;
    const match: RegExpExecArray | null = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}):(\d{2}))$/.exec(dateOnly ? trimmed + ' 00:00:00' : trimmed);
    if (match === null) {
        return undefined;
    }
    const parts: number[] = match.slice(1).map((p: string): number => Number(p));
    const date: Date = new Date(parts[0], parts[1] - 1, parts[2], parts[3], parts[4], parts[5]);
    return date.getFullYear() === parts[0] && date.getMonth() === parts[1] - 1 && date.getDate() === parts[2] ? date : undefined;
}

function convert(info: MergeFieldInfo, value: unknown): string {
    let text: string = toMergeText(value);
    try {
        const dateValue: Date | undefined = value instanceof Date ? value : (typeof value === 'string' && info.dateFormat.length > 0 ? parseDateText(value) : undefined);
        if (info.dateFormat.length > 0 && dateValue !== undefined && !isNaN(dateValue.getTime())) {
            text = formatDatePicture(dateValue, info.dateFormat);
        } else if (info.numberFormat.length > 0) {
            const numeric: number = typeof value === 'number' ? value : (typeof value === 'string' && value.trim().length > 0 ? Number(value) : NaN);
            if (!isNaN(numeric)) {
                text = formatNumberPicture(numeric, info.numberFormat);
            }
        }
        if (info.generalFormat.length > 0) {
            text = applyGeneralFormat(text, info.generalFormat);
        }
    } catch (e) {
        text = toMergeText(value);
    }
    return text;
}

/**
 * Items from a field's begin marker to its end marker, inclusive, within its paragraph.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @param {Field} field - The field.
 * @returns {ParagraphItem[] | undefined} The items, or undefined when the field is not removable.
 * @private
 */
export function fieldItems(paragraph: Paragraph, field: Field): ParagraphItem[] | undefined {
    const items: ParagraphItem[] = paragraph.items.snapshot();
    const start: number = items.indexOf(field);
    if (start === -1) {
        return undefined;
    }
    let depth: number = 0;
    for (let i: number = start + 1; i < items.length; i++) {
        const item: ParagraphItem = items[i as number];
        if (item instanceof Field) {
            depth++;
        } else if (item instanceof FieldMark && item.fieldMarkType === FieldMarkType.End) {
            if (depth === 0) {
                return items.slice(start, i + 1);
            }
            depth--;
        }
    }
    return undefined;
}

/**
 * Removes a field (begin to end marker). A field that is detached or has no end marker is left alone.
 *
 * @param {MergeRun} run - The run.
 * @param {MergeFieldInfo} info - The field.
 * @returns {boolean} Whether the field was removed.
 * @private
 */
export function removeField(run: MergeRun, info: MergeFieldInfo): boolean {
    const items: ParagraphItem[] | undefined = fieldItems(info.paragraph, info.field);
    if (items === undefined) {
        return false;
    }
    for (const item of items) {
        info.paragraph.items.remove(item);
    }
    noteParagraph(run, info.paragraph);
    return true;
}

function isOnlySpaces(paragraph: Paragraph): boolean {
    const items: ParagraphItem[] = paragraph.items.snapshot();
    for (const item of items) {
        if (!(item instanceof TextRange) || item instanceof Field) {
            return false;
        }
        if (item.text.replace(/[   　]/g, '').length > 0) {
            return false;
        }
    }
    return true;
}

/**
 * Registers a paragraph that may have become empty (`removeEmptyParagraphs`).
 *
 * @param {MergeRun} run - The run.
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {void}
 * @private
 */
export function noteParagraph(run: MergeRun, paragraph: Paragraph): void {
    if (!run.options.removeEmptyParagraphs || run.emptyParagraphs.indexOf(paragraph) !== -1) {
        return;
    }
    const empty: boolean = paragraph.items.count === 0 || (run.names !== undefined && isOnlySpaces(paragraph));
    if (empty) {
        run.emptyParagraphs.push(paragraph);
    }
}

/**
 * Deletes the paragraphs collected by {@link noteParagraph}; the last item of a body or cell is kept (emptied instead).
 *
 * @param {MergeRun} run - The run.
 * @returns {void}
 * @private
 */
export function deleteEmptyParagraphs(run: MergeRun): void {
    for (const paragraph of run.emptyParagraphs) {
        const owner: { items: { count: number; remove(item: Paragraph): void } } | undefined =
            paragraph.ownerTextBody as unknown as { items: { count: number; remove(item: Paragraph): void } } | undefined;
        if (owner === undefined) {
            continue;
        }
        if (paragraph.items.count > 0) {
            paragraph.items.clear();
        }
        if (owner.items.count > 1) {
            owner.items.remove(paragraph);
        }
    }
    run.emptyParagraphs.length = 0;
}

function newRange(source: TextRange | undefined): TextRange {
    return source !== undefined ? source.clone() : new TextRange(undefined, new WireRunGroup());
}

function insertAt(paragraph: Paragraph, index: number, item: ParagraphItem): void {
    paragraph.items.insert(Math.min(index, paragraph.items.count), item);
}

function replaceWith(info: MergeFieldInfo, items: ParagraphItem[]): boolean {
    const old: ParagraphItem[] | undefined = fieldItems(info.paragraph, info.field);
    if (old === undefined) {
        return false;
    }
    const all: ParagraphItem[] = info.paragraph.items.snapshot();
    const at: number = all.indexOf(old[0]);
    for (const item of old) {
        info.paragraph.items.remove(item);
    }
    let position: number = at;
    for (const item of items) {
        insertAt(info.paragraph, position, item);
        position++;
    }
    return true;
}

/**
 * Inserts a fresh run just before the field (a run can only be edited while attached).
 *
 * @param {MergeFieldInfo} info The merge field.
 * @returns {TextRange} The attached range.
 */
function attachedRange(info: MergeFieldInfo): TextRange {
    const range: TextRange = newRange(firstResultRange(info));
    const at: number = info.paragraph.items.snapshot().indexOf(info.field);
    insertAt(info.paragraph, at === -1 ? info.paragraph.items.count : at, range);
    return range;
}

function dropRange(info: MergeFieldInfo, range: TextRange): void {
    if (info.paragraph.items.snapshot().indexOf(range) !== -1) {
        info.paragraph.items.remove(range);
    }
}

function firstResultRange(info: MergeFieldInfo): TextRange | undefined {
    const ranges: ReadonlyArray<TextRange> = collectFieldResultTextRanges(info.paragraph, info.field);
    return ranges.length > 0 ? ranges[0] : undefined;
}

function callBeforeClear(run: MergeRun, info: MergeFieldInfo, lookup: Lookup): { value: unknown; handled: boolean } {
    const host: { beforeClearField?: ((s: never, a: BeforeClearFieldEventArgs) => void) | null } = run.host;
    if (!host.beforeClearField) {
        return { value: lookup.value, handled: false };
    }
    const clearValue: MailMergeValue = lookup.value as MailMergeValue;
    const clearIndex: number = run.names !== undefined ? -1 : lookup.rowIndex;
    const clearFound: boolean = lookup.found && run.names === undefined;
    const args: BeforeClearFieldEventArgs = new BeforeClearFieldEventArgs(
        info.field, info.rawName, clearValue, run.groupPath(), clearFound, clearIndex, run.clearFields);
    (host.beforeClearField as unknown as (s: unknown, a: BeforeClearFieldEventArgs) => void).call(run.host, run.document, args);
    run.clearFields = args.clearField;
    if (!args.clearField && typeof args.fieldValue === 'string' && args.fieldValue.length > 0) {
        return { value: args.fieldValue, handled: true };
    }
    return { value: lookup.value, handled: true };
}

function isEmptyValue(value: unknown): boolean {
    return value === null || value === undefined || toMergeText(value).length === 0;
}

function bindImage(run: MergeRun, info: MergeFieldInfo, lookup: Lookup): void {
    const host: MergeRun['host'] = run.host;
    const callback: unknown = host.mergeImageField;
    const value: unknown = lookup.value;
    if (typeof callback !== 'function' && !(value instanceof Uint8Array)) {
        // name/value merge without an image callback: treated as a text field
        bindText(run, info, lookup);
        return;
    }
    if (isEmptyValue(value) && !(value instanceof Uint8Array)) {
        const outcome: { value: unknown; handled: boolean } = callBeforeClear(run, info, lookup);
        if (isEmptyValue(outcome.value)) {
            if (run.clearFields) {
                removeField(run, info);
            }
            return;
        }
        lookup = { found: lookup.found, value: outcome.value, rowIndex: lookup.rowIndex };
    }
    const range: TextRange = attachedRange(info);
    const picture: Picture = new Picture(run.document);
    const rowIndex: number = run.names !== undefined ? Number.MAX_SAFE_INTEGER : lookup.rowIndex;
    const imageValue: MailMergeValue = lookup.value as MailMergeValue;
    const args: MergeImageFieldEventArgs = new MergeImageFieldEventArgs(
        run.document, info.field, info.name, imageValue, run.tableName(), run.groupPath(), rowIndex, range, picture);
    if (lookup.value instanceof Uint8Array) {
        try {
            args.image = lookup.value;
        } catch (e) {
            // undecodable bytes: no picture
        }
    }
    try {
        if (typeof callback === 'function') {
            (callback as (s: unknown, a: MergeImageFieldEventArgs) => void).call(host, run.document, args);
        }
    } finally {
        dropRange(info, range);
    }
    if (args.skip || !args.hasImageData) {
        if (run.clearFields) {
            removeField(run, info);
        }
        return;
    }
    const items: ParagraphItem[] = [];
    if (info.textBefore.length > 0) {
        const before: TextRange = newRange(firstResultRange(info));
        before.text = info.textBefore;
        items.push(before);
    }
    items.push(picture as unknown as ParagraphItem);
    if (info.textAfter.length > 0) {
        const after: TextRange = newRange(firstResultRange(info));
        after.text = info.textAfter;
        items.push(after);
    }
    if (replaceWith(info, items)) {
        noteParagraph(run, info.paragraph);
    }
}

function bindText(run: MergeRun, info: MergeFieldInfo, lookup: Lookup): void {
    let value: unknown = lookup.value;
    if (isEmptyValue(value)) {
        const outcome: { value: unknown; handled: boolean } = callBeforeClear(run, info, lookup);
        value = outcome.value;
    }
    if (value === null || value === undefined) {
        if (run.clearFields) {
            removeField(run, info);
        }
        return;
    }
    const text: string = convert(info, value);
    const range: TextRange = attachedRange(info);
    const fieldValue: MailMergeValue = value as MailMergeValue;
    const args: MergeFieldEventArgs = new MergeFieldEventArgs(
        run.document, info.field, info.name, fieldValue, text, run.tableName(), run.groupPath(), lookup.rowIndex, range);
    const callback: unknown = run.host.mergeField;
    try {
        if (typeof callback === 'function') {
            (callback as (s: unknown, a: MergeFieldEventArgs) => void).call(run.host, run.document, args);
        }
    } catch (e) {
        dropRange(info, range);
        throw e;
    }
    const final: string = range.text;
    if (final.length === 0) {
        dropRange(info, range);
        if (run.clearFields) {
            removeField(run, info);
        }
        return;
    }
    range.text = info.textBefore + final + info.textAfter;
    const old: ParagraphItem[] | undefined = fieldItems(info.paragraph, info.field);
    if (old !== undefined) {
        for (const item of old) {
            info.paragraph.items.remove(item);
        }
        noteParagraph(run, info.paragraph);
    } else {
        dropRange(info, range);
    }
}

/**
 * Binds one merge field to the active data (name/value arrays or the record frames).
 *
 * @param {MergeRun} run - The run.
 * @param {MergeFieldInfo} info - The field.
 * @returns {void}
 * @private
 */
export function bindField(run: MergeRun, info: MergeFieldInfo): void {
    const saved: boolean = run.clearFields;
    try {
        const lookup: Lookup = run.names !== undefined ? lookupNameValue(run, info) : lookupRecords(run, info);
        if (info.prefix === 'Image') {
            bindImage(run, info, lookup);
        } else {
            bindText(run, info, lookup);
        }
    } finally {
        run.clearFields = saved;
    }
}

/**
 * @param {MergeFieldInfo} info - The field.
 * @returns {boolean} Whether the field is a group begin or end marker.
 * @private
 */
export function isMarker(info: MergeFieldInfo): boolean {
    return isBeginPrefix(info.prefix) || isEndPrefix(info.prefix);
}

/**
 * @param {unknown} record - A record.
 * @returns {boolean} Whether the value can be used as a record.
 * @private
 */
export function isTable(record: unknown): record is MailMergeDataTable {
    return record instanceof MailMergeDataTable;
}

