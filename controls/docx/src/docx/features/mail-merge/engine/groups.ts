import { Body } from '../../document/body';
import { Paragraph } from '../../document/paragraph';
import { ParagraphItem } from '../../document/paragraph-item';
import { Table, TableRow } from '../../tables/index';
import { MailMergeDataTable, findColumn, readCell } from '../data/mail-merge-data-table';
import { BeforeClearGroupFieldEventArgs } from '../events/event-args';
import { MailMergeException } from '../errors';
import { bindField, fieldItems, isMarker, noteParagraph, removeField } from './binder';
import { MergeRun } from './run';
import { MergeFieldInfo, ParagraphLocation, infoOf, isBeginPrefix, isEndPrefix, scanParagraph, walkItem, walkRow } from './scan';

/** A group delimited by a begin and an end marker. */
/**
 * Region.
 *
 * @private
 */
export interface Region {
    name: string;
    kind: 'body' | 'rows' | 'inline';
    begin: MergeFieldInfo;
    end: MergeFieldInfo;
    beginLocation: ParagraphLocation;
    endLocation: ParagraphLocation;
    /** Fields strictly between the markers, in document order (nested markers included). */
    inner: MergeFieldInfo[];
    /** Index span of the markers in the scanned field list. */
    beginIndex: number;
    endIndex: number;
    table?: Table;
    firstRow?: TableRow;
    lastRow?: TableRow;
}

/** An indexed field together with its location. */
export interface IndexedField {
    info: MergeFieldInfo;
    location: ParagraphLocation;
}

/**
 * @param {ParagraphLocation[]} locations - Paragraphs in document order.
 * @returns {IndexedField[]} Every merge field in document order.
 * @private
 */
export function indexFields(locations: ParagraphLocation[]): IndexedField[] {
    const result: IndexedField[] = [];
    for (const location of locations) {
        for (const info of scanParagraph(location.paragraph)) {
            result.push({ info, location });
        }
    }
    return result;
}

/**
 * Pairs group markers into regions.
 *
 * @param {IndexedField[]} fields - Indexed fields.
 * @param {boolean} insertAsNewRow - The `insertAsNewRow` option.
 * @param {string | undefined} onlyName - When set, only regions with this exact name are returned.
 * @param {boolean} strict - Throw for unpaired or unresolvable markers (nested merge).
 * @returns {Region[]} The regions in order of their begin marker.
 * @private
 */
export function findRegions(fields: IndexedField[], insertAsNewRow: boolean, onlyName: string | undefined, strict: boolean): Region[] {
    const regions: Region[] = [];
    const consumed: boolean[] = [];
    for (let b: number = 0; b < fields.length; b++) {
        const begin: MergeFieldInfo = fields[b as number].info;
        if (!isBeginPrefix(begin.prefix) || (onlyName !== undefined && begin.name !== onlyName) || consumed[b as number]) {
            continue;
        }
        let e: number = -1;
        for (let k: number = b + 1; k < fields.length; k++) {
            const candidate: MergeFieldInfo = fields[k as number].info;
            if (isEndPrefix(candidate.prefix) && candidate.name === begin.name && !consumed[k as number]) {
                e = k;
                break;
            }
        }
        if (e === -1) {
            if (strict) {
                throw new MailMergeException('mail-merge/group-not-closed', 'Group "' + begin.name + '" is missing in the source document.');
            }
            continue;
        }
        consumed[b as number] = true;
        consumed[e as number] = true;
        const beginLocation: ParagraphLocation = fields[b as number].location;
        const endLocation: ParagraphLocation = fields[e as number].location;
        const region: Region = {
            name: begin.name, kind: 'body', begin, end: fields[e as number].info, beginLocation, endLocation,
            inner: fields.slice(b + 1, e).map((f: IndexedField): MergeFieldInfo => f.info), beginIndex: b, endIndex: e
        };
        if (beginLocation.table !== undefined && endLocation.table === beginLocation.table &&
            beginLocation.row !== undefined && endLocation.row !== undefined) {
            const rows: TableRow[] = beginLocation.table.listRows();
            const r1: number = rows.indexOf(beginLocation.row);
            const r2: number = rows.indexOf(endLocation.row);
            const sameCell: boolean = beginLocation.cell === endLocation.cell;
            if (r1 !== -1 && r2 >= r1 && (!sameCell || (insertAsNewRow && beginLocation.row.listCells().length === 1))) {
                region.kind = 'rows';
                region.table = beginLocation.table;
                region.firstRow = beginLocation.row;
                region.lastRow = endLocation.row;
                regions.push(region);
                continue;
            }
            if (!sameCell) {
                if (strict) {
                    throw new MailMergeException('mail-merge/group-mismatch', 'GroupStart field "' + begin.name + '" doesn\'t have GroupEnd field equivalent.');
                }
                continue;
            }
        }
        if (beginLocation.body === endLocation.body) {
            region.kind = beginLocation.paragraph === endLocation.paragraph ? 'inline' : 'body';
            regions.push(region);
            continue;
        }
        if (strict) {
            throw new MailMergeException('mail-merge/group-mismatch', 'GroupStart field "' + begin.name + '" doesn\'t have GroupEnd field equivalent.');
        }
    }
    return regions;
}

function lastSegment(path: string): string {
    const parts: string[] = path.split(':');
    return parts[parts.length - 1];
}

/**
 * Child table of the current record for a nested group (property of the parent row, matched exactly).
 *
 * @param {MergeRun} run - The run.
 * @param {string} name - The child group name.
 * @returns {MailMergeDataTable} The child table.
 * @private
 */
export function childTableFor(run: MergeRun, name: string): MailMergeDataTable {
    const frame: MergeRun['frames'][number] = run.frames[run.frames.length - 1];
    const key: string | undefined = findColumn(frame.table, name);
    const value: unknown = readCell(frame.rows[frame.rowIndex], key === undefined ? name : key);
    let rows: object[];
    if (value === null || value === undefined) {
        rows = [];
    } else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint' ||
        value instanceof Date || value instanceof Uint8Array) {
        rows = [{}];
    } else if (Array.isArray(value) || (typeof (value as { [Symbol.iterator]?: unknown })[Symbol.iterator] === 'function' && !(value instanceof Map))) {
        rows = Array.from(value as Iterable<object>);
    } else {
        rows = [value as object];
    }
    return new MailMergeDataTable(name, rows);
}

/**
 * Renders a region once per record of `table`, or applies the empty-group rules when there are no records.
 *
 * @param {MergeRun} run - The run.
 * @param {Region} region - The region.
 * @param {MailMergeDataTable} table - The records.
 * @param {boolean} nested - Whether child groups are resolved from the rows.
 * @returns {void}
 * @private
 */
export function renderRegion(run: MergeRun, region: Region, table: MailMergeDataTable, nested: boolean): void {
    if (table.rowsCount === 0) {
        renderEmptyGroup(run, region, table, nested);
        return;
    }
    if (region.kind === 'rows') {
        renderRows(run, region, table, nested);
    } else if (region.kind === 'body') {
        renderBody(run, region, table, nested);
    } else {
        renderInline(run, region, table);
    }
}

function pushFrame(run: MergeRun, table: MailMergeDataTable): MergeRun['frames'][number] {
    const frame: MergeRun['frames'][number] = { groupName: table.groupName, table, rows: table.rows, rowIndex: -1 };
    run.frames.push(frame);
    return frame;
}

function markPageBreak(run: MergeRun, item: object): void {
    if (item instanceof Paragraph) {
        item.paragraphFormat.pageBreakBefore = true;
    } else if (item instanceof Table) {
        // a table starts a page through the first paragraph of its first cell that removeEmptyParagraphs will keep
        const rows: TableRow[] = item.listRows();
        if (rows.length > 0 && rows[0].listCells().length > 0) {
            const kept: object[] = (rows[0].listCells()[0] as unknown as { items: { toArray(): object[] } }).items.toArray()
                .filter((i: object): boolean => run.emptyParagraphs.indexOf(i as Paragraph) === -1);
            if (kept.length > 0) {
                markPageBreak(run, kept[0]);
            }
        }
    }
}

/**
 * Processes one instance: binds its fields and renders child groups in document order.
 *
 * @param {MergeRun} run The merge run.
 * @param {ParagraphLocation[]} locations The instance paragraphs.
 * @param {string} groupName The group name.
 * @param {boolean} nested Whether the group is nested.
 * @returns {void} Nothing is returned.
 */
function processScope(run: MergeRun, locations: ParagraphLocation[], groupName: string, nested: boolean): void {
    const fields: IndexedField[] = indexFields(locations);
    // A row region keeps its own begin/end markers inside every cloned row; those belong to this instance, not to a child group.
    const candidates: Region[] = nested
        ? findRegions(fields, run.options.insertAsNewRow, undefined, true).filter((r: Region): boolean => r.name !== groupName)
        : [];
    // A group the current record has no property for is not a child group: its fields are merged from the current
    // record (simple merge) and only its marker fields are cleared (`clearFields`) or kept.
    const unresolved: MergeFieldInfo['field'][] = [];
    const regions: Region[] = candidates.filter((r: Region): boolean => {
        const frame: MergeRun['frames'][number] = run.frames[run.frames.length - 1];
        if (findColumn(frame.table, r.name) !== undefined) {
            return true;
        }
        unresolved.push(r.begin.field, r.end.field);
        return false;
    });
    // outermost regions only
    const outer: Region[] = [];
    let covered: number = -1;
    for (const region of regions) {
        if (region.beginIndex > covered) {
            outer.push(region);
            covered = region.endIndex;
        }
    }
    let regionIndex: number = 0;
    for (let i: number = 0; i < fields.length; i++) {
        if (regionIndex < outer.length && i === outer[regionIndex as number].beginIndex) {
            const region: Region = outer[regionIndex as number];
            i = region.endIndex;
            regionIndex++;
            renderRegion(run, region, childTableFor(run, region.name), true);
            continue;
        }
        const info: MergeFieldInfo = fields[i as number].info;
        if (isMarker(info)) {
            if (info.name === groupName || (run.clearFields && unresolved.indexOf(info.field) !== -1)) {
                removeField(run, info);
            }
            continue;
        }
        bindField(run, info);
    }
}

function renderRows(run: MergeRun, region: Region, table: MailMergeDataTable, nested: boolean): void {
    const host: Table = region.table as Table;
    const rows: TableRow[] = host.listRows();
    const first: number = rows.indexOf(region.firstRow as TableRow);
    const last: number = rows.indexOf(region.lastRow as TableRow);
    const originals: TableRow[] = rows.slice(first, last + 1);
    const frame: MergeRun['frames'][number] = pushFrame(run, table);
    try {
        for (let k: number = 0; k < table.rowsCount; k++) {
            frame.rowIndex = k;
            const clones: TableRow[] = originals.map((r: TableRow): TableRow => r.clone());
            const list: TableRow[] = host.listRows().slice();
            list.splice(list.indexOf(originals[0]), 0, ...clones);
            host.replaceRows(list);
            for (const clone of clones) {
                host.bindRow(clone);
            }
            const locations: ParagraphLocation[] = [];
            for (const clone of clones) {
                walkRow(host, clone, (l: ParagraphLocation): void => { locations.push(l); });
            }
            if (run.options.startAtNewPage && k > 0 && run.frames.length === 1 && clones.length > 0) {
                const firstCell: { items: { toArray(): object[] } } = clones[0].listCells()[0] as never;
                const firstItems: object[] = firstCell.items.toArray();
                if (firstItems.length > 0) {
                    markPageBreak(run, firstItems[0]);
                }
            }
            processScope(run, locations, table.groupName, nested);
        }
    } finally {
        run.frames.pop();
    }
    const remaining: TableRow[] = host.listRows().filter((r: TableRow): boolean => originals.indexOf(r) === -1);
    host.replaceRows(remaining);
}

function stripItems(paragraph: Paragraph, from: number, to: number): void {
    const items: ParagraphItem[] = paragraph.items.snapshot();
    for (let i: number = to; i >= from; i--) {
        paragraph.items.remove(items[i as number]);
    }
}

function renderBody(run: MergeRun, region: Region, table: MailMergeDataTable, nested: boolean): void {
    const body: Body = region.beginLocation.body;
    const pa: Paragraph = region.beginLocation.paragraph;
    const pb: Paragraph = region.endLocation.paragraph;
    const paItems: ParagraphItem[] = pa.items.snapshot();
    const pbItems: ParagraphItem[] = pb.items.snapshot();
    const beginAt: number = paItems.indexOf(region.begin.field);
    const endAt: number = pbItems.indexOf(region.end.field);
    const endClose: number = (fieldItems(pb, region.end.field) as ParagraphItem[]).length - 1 + endAt;
    const beginClose: number = beginAt + (fieldItems(pa, region.begin.field) as ParagraphItem[]).length - 1;
    const all: object[] = body.items.toArray() as object[];
    const ia: number = all.indexOf(pa);
    const ib: number = all.indexOf(pb);
    const middle: object[] = all.slice(ia + 1, ib);
    const frame: MergeRun['frames'][number] = pushFrame(run, table);
    try {
        for (let k: number = 0; k < table.rowsCount; k++) {
            frame.rowIndex = k;
            let position: number = (body.items.toArray() as object[]).indexOf(pb);
            const copyA: Paragraph = pa.clone();
            const copyB: Paragraph = pb.clone();
            const nodes: object[] = [copyA, ...middle.map((m: object): object => (m as { clone(): object }).clone()), copyB];
            for (const node of nodes) {
                body.items.insert(position, node as never);
                position++;
            }
            // keep only what lies between the markers (the clones are attached now, so they can be edited)
            stripItems(copyA, 0, beginClose);
            stripItems(copyB, endAt, copyB.items.count - 1);
            noteParagraph(run, copyA);
            noteParagraph(run, copyB);
            const locations: ParagraphLocation[] = [];
            for (const node of nodes) {
                walkItem(node, body, (l: ParagraphLocation): void => { locations.push(l); }, cellContext(region.beginLocation));
            }
            processScope(run, locations, table.groupName, nested);
            if (run.options.startAtNewPage && k > 0 && run.frames.length === 1) {
                // the page break goes on the first paragraph that will survive removeEmptyParagraphs
                for (const node of nodes) {
                    if (run.emptyParagraphs.indexOf(node as Paragraph) === -1) {
                        markPageBreak(run, node);
                        break;
                    }
                }
            }
        }
    } finally {
        run.frames.pop();
    }
    // remove the original region
    const headEmpty: boolean = beginAt === 0;
    const tailEmpty: boolean = endClose === pbItems.length - 1;
    stripItems(pb, 0, endClose);
    for (const m of middle) {
        body.items.remove(m as never);
    }
    stripItems(pa, beginAt, paItems.length - 1);
    if (headEmpty) {
        body.items.remove(pa);
    }
    if (tailEmpty && pb !== pa) {
        body.items.remove(pb);
    }
}

function cellContext(location: ParagraphLocation): ParagraphLocation | undefined {
    if (location.cell === undefined) {
        return undefined;
    }
    return { paragraph: location.paragraph, body: location.body, table: location.table, row: location.row, cell: location.cell };
}

function renderInline(run: MergeRun, region: Region, table: MailMergeDataTable): void {
    const paragraph: Paragraph = region.beginLocation.paragraph;
    const items: ParagraphItem[] = paragraph.items.snapshot();
    const beginAt: number = items.indexOf(region.begin.field);
    const beginClose: number = beginAt + (fieldItems(paragraph, region.begin.field) as ParagraphItem[]).length - 1;
    const endAt: number = items.indexOf(region.end.field);
    const endClose: number = endAt + (fieldItems(paragraph, region.end.field) as ParagraphItem[]).length - 1;
    const content: ParagraphItem[] = items.slice(beginClose + 1, endAt);
    const frame: MergeRun['frames'][number] = pushFrame(run, table);
    try {
        let position: number = endAt;
        for (let k: number = 0; k < table.rowsCount; k++) {
            frame.rowIndex = k;
            const copies: ParagraphItem[] = content.map(
                (c: ParagraphItem): ParagraphItem => (c as unknown as { clone(): ParagraphItem }).clone());
            for (const copy of copies) {
                paragraph.items.insert(position, copy);
                position++;
            }
            for (const copy of copies) {
                if (copy instanceof Object && (copy as { fieldCode?: string }).fieldCode !== undefined && copy.constructor.name === 'MergeField') {
                    const info: MergeFieldInfo = infoOf(copy as never, paragraph);
                    if (isMarker(info)) {
                        continue;
                    }
                    bindField(run, info);
                }
            }
        }
    } finally {
        run.frames.pop();
    }
    const current: ParagraphItem[] = paragraph.items.snapshot();
    const from: number = current.indexOf(items[beginAt as number]);
    const to: number = current.indexOf(items[endClose as number]);
    for (let i: number = to; i >= from; i--) {
        paragraph.items.remove(current[i as number]);
    }
}

function fieldNamesOf(region: Region): string[] {
    const names: string[] = [];
    for (const info of region.inner) {
        if (!isMarker(info)) {
            names.push(info.rawName);
        }
    }
    return names;
}

function removeRegionFields(run: MergeRun, region: Region): void {
    for (const info of region.inner) {
        removeField(run, info);
    }
    removeField(run, region.begin);
    removeField(run, region.end);
}

function removeRegionCompletely(run: MergeRun, region: Region): void {
    if (region.kind === 'rows') {
        const host: Table = region.table as Table;
        const rows: TableRow[] = host.listRows();
        const first: number = rows.indexOf(region.firstRow as TableRow);
        const last: number = rows.indexOf(region.lastRow as TableRow);
        const remaining: TableRow[] = rows.filter((_r: TableRow, i: number): boolean => i < first || i > last);
        if (remaining.length === 0) {
            type ItemHost = { items: { remove(item: object): void } };
            const owner: ItemHost | undefined = host.ownerTextBody as unknown as ItemHost | undefined;
            if (owner !== undefined) {
                owner.items.remove(host);
            }
        } else {
            host.replaceRows(remaining);
        }
        return;
    }
    if (region.kind === 'inline') {
        const paragraph: Paragraph = region.beginLocation.paragraph;
        const items: ParagraphItem[] = paragraph.items.snapshot();
        const from: number = items.indexOf(region.begin.field);
        const endItems: ParagraphItem[] = fieldItems(paragraph, region.end.field) as ParagraphItem[];
        const to: number = items.indexOf(endItems[endItems.length - 1]);
        stripItems(paragraph, from, to);
        noteParagraph(run, paragraph);
        return;
    }
    const body: Body = region.beginLocation.body;
    const pa: Paragraph = region.beginLocation.paragraph;
    const pb: Paragraph = region.endLocation.paragraph;
    const paItems: ParagraphItem[] = pa.items.snapshot();
    const pbItems: ParagraphItem[] = pb.items.snapshot();
    const beginAt: number = paItems.indexOf(region.begin.field);
    const endAt: number = pbItems.indexOf(region.end.field);
    const endItems: ParagraphItem[] = fieldItems(pb, region.end.field) as ParagraphItem[];
    const endClose: number = endAt + endItems.length - 1;
    const all: object[] = body.items.toArray() as object[];
    const middle: object[] = all.slice(all.indexOf(pa) + 1, all.indexOf(pb));
    stripItems(pb, 0, endClose);
    for (const m of middle) {
        body.items.remove(m as never);
    }
    stripItems(pa, beginAt, paItems.length - 1);
    if (beginAt === 0 && body.items.count > 1) {
        body.items.remove(pa);
    }
    if (endClose === pbItems.length - 1 && body.items.count > 1) {
        body.items.remove(pb);
    }
}

function renderEmptyGroup(run: MergeRun, region: Region, table: MailMergeDataTable, nested: boolean): void {
    if (run.options.removeEmptyGroup) {
        removeRegionCompletely(run, region);
        return;
    }
    let clear: boolean = run.clearFields;
    const callback: unknown = run.host.beforeClearGroupField;
    if (typeof callback === 'function') {
        const path: string = run.frames.map((f: MergeRun['frames'][number]): string => f.groupName).concat([region.name]).join(':');
        const args: BeforeClearGroupFieldEventArgs = new BeforeClearGroupFieldEventArgs(path, clear, fieldNamesOf(region));
        (callback as (s: unknown, a: BeforeClearGroupFieldEventArgs) => void).call(run.host, run.document, args);
        clear = args.clearGroup;
        if (args.alternateValues !== undefined && args.alternateValues !== null) {
            const alternate: MailMergeDataTable = new MailMergeDataTable(lastSegment(path), args.alternateValues);
            if (alternate.rowsCount > 0) {
                if (region.kind === 'rows') {
                    renderRows(run, region, alternate, nested);
                } else if (region.kind === 'body') {
                    renderBody(run, region, alternate, nested);
                } else {
                    renderInline(run, region, alternate);
                }
                return;
            }
        }
    }
    if (clear) {
        removeRegionFields(run, region);
    }
    void table;
}

/**
 * Renders every region named `table.groupName` found in the document (re-scanning after each render).
 *
 * @param {MergeRun} run - The run.
 * @param {ParagraphLocation[]} scanner - Produces the document's paragraphs.
 * @param {MailMergeDataTable} table - The data.
 * @param {boolean} nested - Whether child groups are resolved from the rows.
 * @returns {void}
 * @private
 */
export function executeRegions(run: MergeRun, scanner: () => ParagraphLocation[], table: MailMergeDataTable, nested: boolean): void {
    for (;;) {
        const fields: IndexedField[] = indexFields(scanner());
        const regions: Region[] = findRegions(fields, run.options.insertAsNewRow, table.groupName, nested)
            .filter((r: Region): boolean => run.handled.indexOf(r.begin.field) === -1);
        if (regions.length === 0) {
            return;
        }
        const region: Region = regions[0];
        run.handled.push(region.begin.field);
        renderRegion(run, region, table, nested);
    }
}
