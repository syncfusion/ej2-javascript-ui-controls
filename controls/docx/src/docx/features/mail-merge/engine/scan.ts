import { WordDocument } from '../../document/document';
import { Body } from '../../document/body';
import { Paragraph } from '../../document/paragraph';
import { ParagraphItem } from '../../document/paragraph-item';
import { Field, FieldType } from '../../fields/paragraph-field';
import { Table, TableRow, TableCell } from '../../tables/index';

/**
 * Parsed `MERGEFIELD` instruction.
 *
 * @private
 */
export interface ParsedMergeCode {
    rawName: string;
    textBefore: string;
    textAfter: string;
    numberFormat: string;
    dateFormat: string;
    generalFormat: string;
}

/**
 * Indexed merge field.
 *
 * @private
 */
export interface MergeFieldInfo extends ParsedMergeCode {
    field: Field;
    paragraph: Paragraph;
    /** Text before the first colon, or ''. */
    prefix: string;
    /** Name without the prefix. */
    name: string;
}

/**
 * A paragraph and the place it lives.
 *
 * @private
 */
export interface ParagraphLocation {
    paragraph: Paragraph;
    /** The Body (or TableCell) whose items contain the paragraph directly. */
    body: Body;
    /** The innermost table cell, when the paragraph is inside a table. */
    table?: Table;
    row?: TableRow;
    cell?: TableCell;
}

const BEGIN_PREFIXES: string[] = ['TableStart', 'BeginGroup'];
const END_PREFIXES: string[] = ['TableEnd', 'EndGroup'];

/**
 * @param {string} prefix - The prefix.
 * @returns {boolean} Whether it marks a group begin.
 * @private
 */
export function isBeginPrefix(prefix: string): boolean {
    return BEGIN_PREFIXES.indexOf(prefix) !== -1;
}

/**
 * @param {string} prefix - The prefix.
 * @returns {boolean} Whether it marks a group end.
 * @private
 */
export function isEndPrefix(prefix: string): boolean {
    return END_PREFIXES.indexOf(prefix) !== -1;
}

function tokenize(code: string): string[] {
    const tokens: string[] = [];
    let i: number = 0;
    while (i < code.length) {
        while (i < code.length && /\s/.test(code.charAt(i))) {
            i++;
        }
        if (i >= code.length) {
            break;
        }
        if (code.charAt(i) === '"') {
            let j: number = i + 1;
            let value: string = '';
            while (j < code.length && code.charAt(j) !== '"') {
                if (code.charAt(j) === '\\' && j + 1 < code.length && code.charAt(j + 1) === '"') {
                    value += '"';
                    j += 2;
                } else {
                    value += code.charAt(j);
                    j++;
                }
            }
            tokens.push('"' + value + '"');
            i = j + 1;
        } else {
            let j: number = i;
            while (j < code.length && !/\s/.test(code.charAt(j))) {
                j++;
            }
            tokens.push(code.substring(i, j));
            i = j;
        }
    }
    return tokens;
}

function unquote(token: string): string {
    return token.length >= 2 && token.charAt(0) === '"' && token.charAt(token.length - 1) === '"'
        ? token.substring(1, token.length - 1) : token;
}

/**
 * Parses a `MERGEFIELD` instruction (ECMA-376-1 §17.16.5.45).
 *
 * @param {string} code - The field code.
 * @returns {ParsedMergeCode} The parsed parts.
 * @private
 */
export function parseMergeCode(code: string): ParsedMergeCode {
    const tokens: string[] = tokenize(code);
    const result: ParsedMergeCode = { rawName: '', textBefore: '', textAfter: '', numberFormat: '', dateFormat: '', generalFormat: '' };
    let nameSeen: boolean = false;
    for (let i: number = 1; i < tokens.length; i++) {
        const token: string = tokens[i as number];
        if (token.charAt(0) === '\\') {
            const sw: string = token.substring(1);
            const arg: string = i + 1 < tokens.length ? unquote(tokens[(i + 1) as number]) : '';
            if (sw === 'b') {
                result.textBefore = arg;
                i++;
            } else if (sw === 'f') {
                result.textAfter = arg;
                i++;
            } else if (sw === '#') {
                result.numberFormat = arg;
                i++;
            } else if (sw === '@') {
                result.dateFormat = arg;
                i++;
            } else if (sw === '*') {
                result.generalFormat = arg;
                i++;
            }
        } else if (!nameSeen) {
            result.rawName = unquote(token);
            nameSeen = true;
        }
    }
    return result;
}

/**
 * Indexes the merge fields of a paragraph in order.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {MergeFieldInfo[]} The fields.
 * @private
 */
export function scanParagraph(paragraph: Paragraph): MergeFieldInfo[] {
    const result: MergeFieldInfo[] = [];
    const items: ParagraphItem[] = paragraph.items.snapshot();
    for (const item of items) {
        if (item instanceof Field && item.fieldType === FieldType.MergeField) {
            result.push(infoOf(item, paragraph));
        }
    }
    return result;
}

/**
 * @param {Field} field - The field.
 * @param {Paragraph} paragraph - The owning paragraph.
 * @returns {MergeFieldInfo} The info.
 * @private
 */
export function infoOf(field: Field, paragraph: Paragraph): MergeFieldInfo {
    const parsed: ParsedMergeCode = parseMergeCode(field.fieldCode);
    const colon: number = parsed.rawName.indexOf(':');
    return {
        field, paragraph, rawName: parsed.rawName, textBefore: parsed.textBefore, textAfter: parsed.textAfter,
        numberFormat: parsed.numberFormat, dateFormat: parsed.dateFormat, generalFormat: parsed.generalFormat,
        prefix: colon === -1 ? '' : parsed.rawName.substring(0, colon),
        name: colon === -1 ? parsed.rawName : parsed.rawName.substring(colon + 1)
    };
}

/**
 * Walks the items of a body (and nested tables) in document order.
 *
 * @param {Body} body - The body.
 * @param {Function} visit - Called for every paragraph.
 * @param {ParagraphLocation | undefined} inherited - The cell context of the body.
 * @returns {void}
 * @private
 */
export function walkBody(body: Body, visit: (location: ParagraphLocation) => void, inherited?: ParagraphLocation): void {
    const items: object[] = body.items.toArray() as object[];
    for (const item of items) {
        walkItem(item, body, visit, inherited);
    }
}

/**
 * @param {object} item - A body item (paragraph or table).
 * @param {Body} body - The body that holds the item.
 * @param {Function} visit - The visitor.
 * @param {ParagraphLocation | undefined} inherited - The cell context.
 * @returns {void}
 * @private
 */
export function walkItem(item: object, body: Body, visit: (location: ParagraphLocation) => void, inherited?: ParagraphLocation): void {
    if (item instanceof Paragraph) {
        const location: ParagraphLocation = { paragraph: item, body };
        if (inherited !== undefined) {
            location.table = inherited.table;
            location.row = inherited.row;
            location.cell = inherited.cell;
        }
        visit(location);
    } else if (item instanceof Table) {
        walkTable(item, visit);
    }
}

/**
 * @param {Table} table - The table.
 * @param {Function} visit - The visitor.
 * @returns {void}
 * @private
 */
export function walkTable(table: Table, visit: (location: ParagraphLocation) => void): void {
    for (const row of table.listRows()) {
        walkRow(table, row, visit);
    }
}

/**
 * @param {Table} table - The table.
 * @param {TableRow} row - The row.
 * @param {Function} visit - The visitor.
 * @returns {void}
 * @private
 */
export function walkRow(table: Table, row: TableRow, visit: (location: ParagraphLocation) => void): void {
    for (const cell of row.listCells()) {
        const context: ParagraphLocation = { paragraph: undefined as unknown as Paragraph, body: cell, table, row, cell };
        walkBody(cell, visit, context);
    }
}

/**
 * Every top-level body of the document in merge order: each section body, then its header/footer parts.
 *
 * @param {WordDocument} document - The document.
 * @returns {Body[]} The bodies.
 * @private
 */
export function documentBodies(document: WordDocument): Body[] {
    const bodies: Body[] = [];
    const slots: ['default' | 'first' | 'even', string, string][] = [
        ['default', 'oddHeader', 'header'], ['first', 'firstPageHeader', 'header'], ['even', 'evenHeader', 'header'],
        ['default', 'oddFooter', 'footer'], ['first', 'firstPageFooter', 'footer'], ['even', 'evenFooter', 'footer']
    ];
    for (let i: number = 0; i < document.sections.count; i++) {
        type HeadersFooters = {
            [key: string]: unknown; cachedHeader(ref: string): Body | undefined; cachedFooter(ref: string): Body | undefined;
        };
        const section: { body: Body; pageSetup: { headerFooterReferenceId?(kind: string, ref: string): string | undefined };
            headersFooters: HeadersFooters } = document.sections[i as number] as never;
        bodies.push(section.body);
        const hf: typeof section.headersFooters = section.headersFooters;
        for (const slot of slots) {
            const cached: Body | undefined = slot[2] === 'header' ? hf.cachedHeader(slot[0]) : hf.cachedFooter(slot[0]);
            if (cached !== undefined) {
                bodies.push(cached);
            } else if (typeof section.pageSetup.headerFooterReferenceId === 'function' &&
                section.pageSetup.headerFooterReferenceId(slot[2], slot[0]) !== undefined) {
                // the part exists in the package: reading the slot loads it instead of creating an empty one
                bodies.push(hf[slot[1] as string] as Body);
            }
        }
    }
    return bodies;
}

/**
 * @param {WordDocument} document - The document.
 * @returns {ParagraphLocation[]} All paragraphs of the document in merge order.
 * @private
 */
export function documentParagraphs(document: WordDocument): ParagraphLocation[] {
    const result: ParagraphLocation[] = [];
    for (const body of documentBodies(document)) {
        walkBody(body, (l: ParagraphLocation): void => { result.push(l); });
    }
    return result;
}
