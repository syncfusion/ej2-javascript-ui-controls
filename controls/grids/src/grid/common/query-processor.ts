import { RuleModel } from '@syncfusion/ej2-querybuilder';
import { Internationalization, DateFormatOptions } from '@syncfusion/ej2-base';

/** @hidden */
export type QueryTokenType =
    'field' | 'operator' | 'unknown' | 'logical' | 'string' | 'number' | 'boolean' | 'date' |
    'lparen' | 'rparen' | 'end';

/** @hidden */
export interface QueryToken {
    type: QueryTokenType;
    value: string;
    start: number;
    end: number;
    literal?: string | number | boolean;
}

/** @hidden */
export interface QueryOperatorInfo {
    query: string;
    operator: string;
    isRange: boolean;
    isUnary: boolean;
}

/** @hidden */
export const QUERY_OPERATORS: QueryOperatorInfo[] = [
    { query: '=', operator: 'equal', isRange: false, isUnary: false },
    { query: '!=', operator: 'notequal', isRange: false, isUnary: false },
    { query: '>', operator: 'greaterthan', isRange: false, isUnary: false },
    { query: '>=', operator: 'greaterthanorequal', isRange: false, isUnary: false },
    { query: '<', operator: 'lessthan', isRange: false, isUnary: false },
    { query: '<=', operator: 'lessthanorequal', isRange: false, isUnary: false },
    { query: 'contains', operator: 'contains', isRange: false, isUnary: false },
    { query: 'does not contain', operator: 'notcontains', isRange: false, isUnary: false },
    { query: 'equals', operator: 'equal', isRange: false, isUnary: false },
    { query: 'does not equal', operator: 'notequal', isRange: false, isUnary: false },
    { query: 'begins with', operator: 'startswith', isRange: false, isUnary: false },
    { query: 'does not begin with', operator: 'notstartswith', isRange: false, isUnary: false },
    { query: 'ends with', operator: 'endswith', isRange: false, isUnary: false },
    { query: 'does not end with', operator: 'notendswith', isRange: false, isUnary: false },
    { query: 'in', operator: 'in', isRange: false, isUnary: false },
    { query: 'not in', operator: 'notin', isRange: false, isUnary: false },
    { query: 'is between', operator: 'between', isRange: true, isUnary: false },
    { query: 'is not between', operator: 'notbetween', isRange: true, isUnary: false },
    { query: 'is blank', operator: 'isnull', isRange: false, isUnary: true },
    { query: 'is not blank', operator: 'isnotnull', isRange: false, isUnary: true },
    { query: 'is empty', operator: 'isempty', isRange: false, isUnary: true },
    { query: 'is not empty', operator: 'isnotempty', isRange: false, isUnary: true }
];

/** @hidden */
export const QUERY_MULTI_WORD_OPERATORS: string[] = QUERY_OPERATORS
    .map((info: QueryOperatorInfo) => info.query)
    .filter((query: string) => query.indexOf(' ') >= 0)
    .sort((left: string, right: string) => right.length - left.length);

/**
 * @param {string} query - Operator spelling.
 * @returns {QueryOperatorInfo} Operator info, or undefined.
 * @hidden
 */
export function getQueryOperator(query: string): QueryOperatorInfo | undefined {
    const normalized: string = (query || '').toLowerCase().replace(/\s+/g, ' ').trim();
    for (const info of QUERY_OPERATORS) {
        if (info.query === normalized) {
            return info;
        }
    }
    return undefined;
}

/**
 * @param {string} operator - Operator identifier.
 * @returns {string} Query spelling, or an empty string.
 * @hidden
 */
export function getQuerySpelling(operator: string): string {
    const normalized: string = (operator || '').toLowerCase();
    for (const info of QUERY_OPERATORS) {
        if (info.operator === normalized) {
            return info.query;
        }
    }
    return '';
}

/**
 * @param {string} [format] - Column format.
 * @returns {DateFormatOptions} Date format options.
 * @hidden
 */
export function getQueryDateFormatOptions(format?: string | DateFormatOptions): DateFormatOptions {
    if (typeof format === 'string') {
        if (format === 'short' || format === 'yMd') {
            return { type: 'date', skeleton: format } as DateFormatOptions;
        }
        return { type: 'dateTime', format: format } as DateFormatOptions;
    }
    if (format) {
        return { type: 'dateTime', skeleton: format.skeleton } as DateFormatOptions;
    }
    return { type: 'date', skeleton: 'yMd' } as DateFormatOptions;
}

/**
 * @param {Date} date - Date value.
 * @param {string | DateFormatOptions} [format] - Column format.
 * @param {string} [locale] - Grid locale.
 * @returns {string} Formatted date.
 * @hidden
 */
export function formatQueryDateValue(date: Date, format?: string | DateFormatOptions, locale?: string): string {
    return new Internationalization(locale).formatDate(date, getQueryDateFormatOptions(format));
}

/**
 * @param {string} value - Date value.
 * @param {string | DateFormatOptions} [format] - Column format.
 * @param {string} [locale] - Grid locale.
 * @returns {Date} Parsed date, or an invalid date.
 * @hidden
 */
export function parseQueryDateValue(value: string, format?: string | DateFormatOptions, locale?: string): Date {
    const intl: Internationalization = new Internationalization(locale);
    const parsed: Date = intl.parseDate(value, getQueryDateFormatOptions(format));
    if (parsed && !isNaN(parsed.getTime())) {
        return parsed;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value)) {
        return new Date(NaN);
    }
    const isoFormat: string = value.indexOf('T') >= 0 ? 'yyyy-MM-dd\'T\'HH:mm:ss' : 'yyyy-MM-dd';
    const isoDate: Date = intl.parseDate(value, { type: 'dateTime', format: isoFormat });
    return isoDate && !isNaN(isoDate.getTime()) ? isoDate : new Date(NaN);
}

/** @hidden */
export type QueryColumnType = 'string' | 'number' | 'date' | 'boolean';

/** @hidden */
export interface QueryColumnInfo {
    field: string;
    label: string;
    type: QueryColumnType;
    operators: string[];
    format?: string | DateFormatOptions;
    locale?: string;
}

/** @hidden */
export type QueryErrorType =
    'missingColumn' | 'invalidColumn' | 'missingOperator' | 'invalidOperator' | 'missingValue' |
    'datatypeMismatch' | 'unsupportedOperator' | 'invalidRange' | 'rangeOrder' | 'incompleteExpression';

/** @hidden */
export interface QueryParseError {
    type: QueryErrorType;
    message: string;
    field?: string;
    operator?: string;
}

/** @hidden */
export interface QueryParseResult {
    isValid: boolean;
    rules: RuleModel | null;
    error: QueryParseError | null;
}

const ERROR_TYPES: { [key: string]: QueryErrorType } = {
    'QueryFilterMissingColumn': 'missingColumn',
    'QueryFilterInvalidColumn': 'invalidColumn',
    'QueryFilterMissingOperator': 'missingOperator',
    'QueryFilterInvalidOperator': 'invalidOperator',
    'QueryFilterMissingValue': 'missingValue',
    'QueryFilterDatatypeMismatch': 'datatypeMismatch',
    'QueryFilterUnsupportedOperator': 'unsupportedOperator',
    'QueryFilterInvalidRange': 'invalidRange',
    'QueryFilterRangeOrder': 'rangeOrder',
    'QueryFilterIncompleteExpression': 'incompleteExpression'
};

/**
 * @param {string} messageKey - Localization key.
 * @param {string} [field] - Offending field.
 * @param {string} [operator] - Offending operator.
 * @returns {QueryParseError} Validation error.
 * @hidden
 */
export function createQueryError(messageKey: string, field?: string, operator?: string): QueryParseError {
    return {
        // eslint-disable-next-line security/detect-object-injection
        type: ERROR_TYPES[messageKey] || 'incompleteExpression', message: messageKey, field, operator
    };
}

/**
 * @param {string} text - Query text.
 * @returns {QueryToken[]} Query tokens.
 * @hidden
 */
export function tokenizeQuery(text: string): QueryToken[] {
    const tokens: QueryToken[] = [];
    const source: string = text || '';
    let index: number = 0;

    while (index < source.length) {
        const char: string = source.charAt(index);
        if (/\s/.test(char)) {
            index++;
            continue;
        }
        const start: number = index;
        if (char === '(') {
            tokens.push({ type: 'lparen', value: '(', start: start, end: index + 1 });
            index++;
            continue;
        }
        if (char === ')') {
            tokens.push({ type: 'rparen', value: ')', start: start, end: index + 1 });
            index++;
            continue;
        }
        if (char === '[') {
            index = readFieldToken(source, index, tokens);
            continue;
        }
        if (char === '"') {
            index = readStringToken(source, index, tokens);
            continue;
        }
        if (char === '=' || char === '!' || char === '>' || char === '<') {
            const operator: string = readOperatorRun(source, index);
            tokens.push({ type: 'operator', value: operator, start: start, end: index + operator.length });
            index += operator.length;
            continue;
        }
        if (char === '-' || char === '+' || (char >= '0' && char <= '9')) {
            const number: string = readNumberToken(source, index);
            if (number === '') {
                index++;
                continue;
            }
            tokens.push({
                type: 'number', value: number, start: start, end: index + number.length, literal: parseFloat(number)
            });
            index += number.length;
            continue;
        }
        const word: string = readWordToken(source, index);
        if (word === '') {
            index++;
            continue;
        }
        const upper: string = word.toUpperCase();
        if (upper === 'AND' || upper === 'OR') {
            tokens.push({ type: 'logical', value: upper, start: start, end: index + word.length });
        } else if (upper === 'TRUE' || upper === 'FALSE') {
            tokens.push({ type: 'boolean', value: upper, start: start, end: index + word.length, literal: upper === 'TRUE' });
        } else if (upper === 'DATE') {
            const dateToken: QueryToken = readDateToken(source, index + word.length);
            if (dateToken) {
                tokens.push(dateToken);
                index = dateToken.end;
                continue;
            } else {
                tokens.push({ type: 'operator', value: word, start: start, end: index + word.length });
            }
        } else {
            const operatorInfo: QueryOperatorInfo = getQueryOperator(word);
            if (operatorInfo) {
                tokens.push({
                    type: 'operator', value: operatorInfo.query,
                    start: start, end: index + word.length
                });
            } else {
                tokens.push({
                    type: 'unknown', value: word,
                    start: start, end: index + word.length
                });
            }
        }
        index += word.length;
    }
    tokens.push({ type: 'end', value: '', start: source.length, end: source.length });
    return tokens;
}

function readFieldToken(source: string, start: number, tokens: QueryToken[]): number {
    let index: number = start + 1;
    let value: string = '';
    while (index < source.length) {
        const char: string = source.charAt(index);
        if (char === ']') {
            if (source.charAt(index + 1) === ']') {
                value += ']';
                index += 2;
                continue;
            }
            index++;
            tokens.push({ type: 'field', value: value, start: start, end: index });
            return index;
        }
        value += char;
        index++;
    }
    tokens.push({ type: 'field', value: value, start: start, end: index });
    return index;
}

function readStringToken(source: string, start: number, tokens: QueryToken[]): number {
    let index: number = start + 1;
    let value: string = '';
    while (index < source.length) {
        const char: string = source.charAt(index);
        if (char === '\\' && index + 1 < source.length) {
            value += source.charAt(index + 1);
            index += 2;
            continue;
        }
        if (char === '"') {
            index++;
            tokens.push({ type: 'string', value: value, start: start, end: index, literal: value });
            return index;
        }
        value += char;
        index++;
    }
    tokens.push({ type: 'string', value: value, start: start, end: index, literal: value });
    return index;
}

function readDateToken(source: string, start: number): QueryToken | null {
    let index: number = start;
    while (index < source.length && /\s/.test(source.charAt(index))) {
        index++;
    }
    if (source.charAt(index) !== '"') {
        return null;
    }
    const tokens: QueryToken[] = [];
    readStringToken(source, index, tokens);
    const token: QueryToken = tokens[0];
    return { type: 'date', value: token.literal as string, start: start, end: token.end, literal: token.literal };
}

function readOperatorRun(source: string, start: number): string {
    let index: number = start;
    while (index < source.length) {
        const char: string = source.charAt(index);
        if (char !== '=' && char !== '!' && char !== '>' && char !== '<') {
            break;
        }
        index++;
    }
    return source.substring(start, index);
}

function readNumberToken(source: string, start: number): string {
    let index: number = start;
    if (source.charAt(index) === '-' || source.charAt(index) === '+') {
        index++;
    }
    const digitsStart: number = index;
    while (index < source.length && source.charAt(index) >= '0' && source.charAt(index) <= '9') {
        index++;
    }
    if (index === digitsStart) {
        return '';
    }
    if (source.charAt(index) === '.' && source.charAt(index + 1) >= '0' && source.charAt(index + 1) <= '9') {
        index++;
        while (index < source.length && source.charAt(index) >= '0' && source.charAt(index) <= '9') {
            index++;
        }
    }
    return source.substring(start, index);
}

function readWordToken(source: string, start: number): string {
    let index: number = start;
    while (index < source.length) {
        const char: string = source.charAt(index);
        if (/\s/.test(char) || char === '(' || char === ')' || char === '[' || char === '"') {
            break;
        }
        if ((char === '=' || char === '!' || char === '>' || char === '<') && index > start) {
            break;
        }
        if ((char === '-' || char === '+' || (char >= '0' && char <= '9')) && index > start) {
            break;
        }
        index++;
    }
    const word: string = source.substring(start, index);
    const multiWord: string = matchMultiWordOperator(source, start);
    return multiWord || word;
}

function matchMultiWordOperator(source: string, start: number): string {
    for (const operator of QUERY_MULTI_WORD_OPERATORS) {
        if (source.substring(start, start + operator.length).toLowerCase() === operator) {
            const next: string = source.charAt(start + operator.length);
            if (next === '' || /\s/.test(next)) {
                return operator;
            }
        }
    }
    return '';
}

/**
 * @param {string} text - Query text.
 * @param {QueryColumnInfo[]} columns - Queryable columns.
 * @returns {QueryParseResult} Parse result.
 * @hidden
 */
export function parseQuery(text: string, columns: QueryColumnInfo[]): QueryParseResult {
    const source: string = (text || '').trim();
    if (!source) {
        return { isValid: true, rules: null, error: null };
    }
    return new QueryParser(tokenizeQuery(source), columns, source).parse();
}

class QueryParser {
    private tokens: QueryToken[];
    private columns: QueryColumnInfo[];
    private source: string;
    private position: number = 0;
    private error: QueryParseError | null = null;

    constructor(tokens: QueryToken[], columns: QueryColumnInfo[], source: string) {
        this.tokens = tokens;
        this.columns = columns || [];
        this.source = source;
    }

    private get current(): QueryToken {
        return this.tokens[this.position];
    }

    private peekType(): string {
        return this.tokens[this.position].type;
    }

    private advance(): QueryToken {
        const token: QueryToken = this.tokens[this.position];
        this.position++;
        return token;
    }

    public parse(): QueryParseResult {
        const rules: RuleModel = this.parseExpression();
        if (!rules) {
            return { isValid: false, rules: null, error: this.error || createQueryError('QueryFilterIncompleteExpression') };
        }
        if (this.peekType() !== 'end') {
            return {
                isValid: false, rules: null,
                error: createQueryError('QueryFilterInvalidOperator', undefined, this.current.value)
            };
        }
        const root: RuleModel = rules.rules && rules.rules.length ?
            rules : { condition: 'and', rules: [rules] };
        return { isValid: true, rules: root, error: null };
    }

    private fail(error: QueryParseError): null {
        if (!this.error) {
            this.error = error;
        }
        return null;
    }

    private parseExpression(): RuleModel {
        const first: RuleModel = this.parseAndExpression();
        if (!first) {
            return null;
        }
        const children: RuleModel[] = [first];
        while (this.peekType() === 'logical' && this.current.value === 'OR') {
            this.advance();
            const next: RuleModel = this.parseAndExpression();
            if (!next) {
                return null;
            }
            children.push(next);
        }
        if (children.length === 1) {
            return children[0];
        }
        return { condition: 'or', rules: children };
    }

    private parseAndExpression(): RuleModel {
        const first: RuleModel = this.parsePrimary();
        if (!first) {
            return null;
        }
        const children: RuleModel[] = [first];
        while (this.peekType() === 'logical' && this.current.value === 'AND') {
            this.advance();
            const next: RuleModel = this.parsePrimary();
            if (!next) {
                return null;
            }
            children.push(next);
        }
        if (children.length === 1) {
            return children[0];
        }
        return { condition: 'and', rules: children };
    }

    private parsePrimary(): RuleModel {
        if (this.peekType() === 'lparen') {
            this.advance();
            const inner: RuleModel = this.parseExpression();
            if (!inner) {
                return null;
            }
            if (this.peekType() !== 'rparen') {
                return this.fail(createQueryError('QueryFilterIncompleteExpression'));
            }
            this.advance();
            return inner;
        }
        return this.parseComparison();
    }

    private parseComparison(): RuleModel {
        if (this.peekType() === 'end') {
            return this.fail(createQueryError('QueryFilterIncompleteExpression'));
        }
        if (this.peekType() !== 'field') {
            return this.fail(createQueryError('QueryFilterMissingColumn'));
        }
        const fieldToken: QueryToken = this.advance();
        const column: QueryColumnInfo = this.resolveColumn(fieldToken.value);
        if (!column) {
            return this.fail(createQueryError('QueryFilterInvalidColumn', fieldToken.value));
        }
        if (this.peekType() === 'end') {
            return this.fail(createQueryError('QueryFilterMissingOperator', fieldToken.value));
        }
        if (this.peekType() !== 'operator') {
            if (this.peekType() === 'logical' || this.isValueToken(this.current)) {
                return this.fail(createQueryError('QueryFilterMissingOperator', fieldToken.value));
            }
            return this.fail(createQueryError('QueryFilterInvalidOperator', fieldToken.value, this.current.value));
        }
        const operatorToken: QueryToken = this.advance();
        const operatorInfo: QueryOperatorInfo = getQueryOperator(operatorToken.value);
        if (!operatorInfo) {
            return this.fail(createQueryError('QueryFilterInvalidOperator', fieldToken.value, operatorToken.value));
        }
        const resolvedOperator: string = this.resolveOperator(column, operatorInfo);
        if (!resolvedOperator) {
            return this.fail(createQueryError('QueryFilterUnsupportedOperator', fieldToken.value, operatorToken.value));
        }
        if (operatorInfo.isUnary) {
            return {
                field: column.field,
                label: column.label,
                type: column.type,
                operator: resolvedOperator
            };
        }
        if (operatorInfo.isRange) {
            return this.parseRange(column, resolvedOperator);
        }
        const valueToken: QueryToken = this.current;
        if (column.type === 'date' && this.isDateLiteralBoundary(valueToken)) {
            return this.fail(createQueryError('QueryFilterMissingValue', fieldToken.value));
        }
        if (column.type !== 'date' && !this.isValueToken(valueToken)) {
            return this.fail(createQueryError('QueryFilterMissingValue', fieldToken.value));
        }
        const value: string | number | boolean | null = this.readColumnValue(valueToken, column);
        if (value === null || value === undefined) {
            return this.fail(createQueryError('QueryFilterDatatypeMismatch', fieldToken.value));
        }
        let ruleValue: any = value;
        if (resolvedOperator === 'in' || resolvedOperator === 'notin') {
            const values: any[] = [value];
            while (this.current.type === 'unknown' && this.current.value === ',') {
                this.advance();
                const next: QueryToken = this.current;
                if (column.type !== 'date' && !this.isValueToken(next)) {
                    return this.fail(createQueryError('QueryFilterMissingValue', fieldToken.value));
                }
                const item: string | number | boolean | null = this.readColumnValue(next, column);
                if (item === null || item === undefined) {
                    return this.fail(createQueryError('QueryFilterDatatypeMismatch', fieldToken.value));
                }
                values.push(item);
            }
            ruleValue = values;
        }
        return {
            field: column.field,
            label: column.label,
            type: column.type,
            operator: resolvedOperator,
            value: ruleValue
        };
    }

    private parseRange(column: QueryColumnInfo, resolvedOperator: string): RuleModel {
        const bracketed: boolean = this.peekType() === 'lparen';
        if (bracketed) {
            this.advance();
        }
        const firstToken: QueryToken = this.current;
        if (column.type === 'date' && this.isDateLiteralBoundary(firstToken)) {
            return this.fail(createQueryError('QueryFilterMissingValue', column.field));
        }
        if (column.type !== 'date' && !this.isValueToken(firstToken)) {
            return this.fail(createQueryError('QueryFilterMissingValue', column.field));
        }
        const first: string | number | boolean | null = this.readColumnValue(firstToken, column);
        if (first === null || first === undefined) {
            return this.fail(createQueryError('QueryFilterDatatypeMismatch', column.field));
        }
        const isComma: boolean = bracketed && this.current.type === 'unknown' && this.current.value === ',';
        if (!isComma && (this.peekType() !== 'logical' || this.current.value !== 'AND')) {
            return this.fail(createQueryError('QueryFilterInvalidRange', column.field));
        }
        this.advance();
        const secondToken: QueryToken = this.current;
        if (column.type === 'date' && this.isDateLiteralBoundary(secondToken)) {
            return this.fail(createQueryError('QueryFilterInvalidRange', column.field));
        }
        if (column.type !== 'date' && !this.isValueToken(secondToken)) {
            return this.fail(createQueryError('QueryFilterInvalidRange', column.field));
        }
        const second: string | number | boolean | null = this.readColumnValue(secondToken, column);
        if (second === null || second === undefined) {
            return this.fail(createQueryError('QueryFilterDatatypeMismatch', column.field));
        }
        if (bracketed) {
            if (this.peekType() !== 'rparen') {
                return this.fail(createQueryError('QueryFilterInvalidRange', column.field));
            }
            this.advance();
        }
        const isDate: boolean = column.type === 'date';
        const low: number = isDate ? parseQueryDateValue(first as string, column.format, column.locale).getTime() : first as number;
        const high: number = isDate ? parseQueryDateValue(second as string, column.format, column.locale).getTime() : second as number;
        if (typeof low === 'number' && typeof high === 'number' && low >= high) {
            return this.fail(createQueryError('QueryFilterRangeOrder', column.field));
        }
        return {
            field: column.field,
            label: column.label,
            type: column.type,
            operator: resolvedOperator,
            value: [first, second] as any
        };
    }

    private isValueToken(token: QueryToken): boolean {
        return token.type === 'string' || token.type === 'number' || token.type === 'boolean' || token.type === 'date';
    }

    private isDateLiteralBoundary(token: QueryToken): boolean {
        return token.type === 'logical' || token.type === 'rparen' || token.type === 'end';
    }

    private readNonDateLiteral(token: QueryToken, column: QueryColumnInfo): string | number | boolean | null {
        this.advance();
        return this.readLiteral(token, column);
    }

    private readColumnValue(token: QueryToken, column: QueryColumnInfo): string | number | boolean | null {
        return column.type === 'date' ? this.readDateLiteral(column) : this.readNonDateLiteral(token, column);
    }

    private readDateLiteral(column: QueryColumnInfo): string | null {
        const token: QueryToken = this.current;
        let value: string;
        if (token.type === 'date' || token.type === 'string') {
            this.advance();
            value = token.literal as string;
        } else {
            const endToken: QueryToken = this.tokens.slice(this.position).find((item: QueryToken) => {
                return item.type === 'logical' || item.type === 'rparen' || item.type === 'end' || item.value === ',';
            });
            const endPosition: number = this.tokens.indexOf(endToken);
            value = this.source.substring(token.start, endToken.start).trim();
            this.position = endPosition;
        }
        return this.formatParsedDate(value, column);
    }

    private formatParsedDate(value: string, column: QueryColumnInfo): string | null {
        const date: Date = parseQueryDateValue(value, column.format, column.locale);
        if (isNaN(date.getTime())) {
            return null;
        }
        return formatQueryDateValue(date, column.format, column.locale);
    }

    private readLiteral(token: QueryToken, column: QueryColumnInfo): string | number | boolean | null {
        if (token.type === 'number') {
            return column.type === 'number' ? token.literal as number : null;
        }
        if (token.type === 'boolean') {
            return column.type === 'boolean' ? token.literal as boolean : null;
        }
        if (token.type === 'date') {
            return column.type === 'date' ? this.formatParsedDate(token.literal as string, column) : null;
        }
        if (token.type === 'string') {
            return column.type === 'string' ? token.literal as string : null;
        }
        return null;
    }

    private resolveColumn(field: string): QueryColumnInfo | null {
        const matches: QueryColumnInfo[] = this.columns.filter((column: QueryColumnInfo) => column.field === field);
        return matches.length === 1 ? matches[0] : null;
    }

    private resolveOperator(column: QueryColumnInfo, operatorInfo: QueryOperatorInfo): string {
        const exposed: string[] = column.operators || [];
        if (exposed.indexOf(operatorInfo.operator) >= 0) {
            return operatorInfo.operator;
        }
        return '';
    }
}

/**
 * @param {string} value - String value.
 * @returns {string} Escaped query string.
 * @hidden
 */
export function escapeQueryString(value: string): string {
    return (value || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function formatQueryValueInternal(
    value: string | number | boolean | Date | Array<any>,
    column: QueryColumnInfo | undefined,
    formatDatesForDisplay: boolean
): string {
    if (value === null || value === undefined) {
        return '';
    }
    if (value instanceof Date) {
        return formatQueryDateLiteral(value);
    }
    if (Array.isArray(value)) {
        return value.map((item: any) => formatQueryValueInternal(item, column, formatDatesForDisplay)).join(', ');
    }
    if (typeof value === 'boolean') {
        return value ? 'TRUE' : 'FALSE';
    }
    if (typeof value === 'number') {
        return String(value);
    }
    if (column && column.type === 'date') {
        const date: Date = parseQueryDateValue(String(value), column.format, column.locale);
        if (!isNaN(date.getTime())) {
            if (formatDatesForDisplay) {
                return formatQueryDateValue(date, column.format, column.locale);
            }
            return formatQueryDateLiteral(date);
        }
    }
    return '"' + escapeQueryString(String(value)) + '"';
}

function formatQueryDateLiteral(date: Date): string {
    const year: string = date.getFullYear().toString();
    const month: string = ('0' + (date.getMonth() + 1)).slice(-2);
    const day: string = ('0' + date.getDate()).slice(-2);
    const hours: string = ('0' + date.getHours()).slice(-2);
    const minutes: string = ('0' + date.getMinutes()).slice(-2);
    const seconds: string = ('0' + date.getSeconds()).slice(-2);
    const hasTime: boolean = hours !== '00' || minutes !== '00' || seconds !== '00';
    const timePart: string = hasTime ? 'T' + hours + ':' + minutes + ':' + seconds : '';
    return 'DATE "' + year + '-' + month + '-' + day + timePart + '"';
}

/**
 * @param {RuleModel} rules - Rules model.
 * @param {QueryColumnInfo[]} [columns] - Optional columns.
 * @returns {string} Canonical query text.
 * @hidden
 */
export function serializeQueryRules(rules: RuleModel | null, columns?: QueryColumnInfo[]): string {
    return serializeQueryRulesInternal(rules, columns, false);
}

/**
 * @param {RuleModel} rules - Rules model.
 * @param {QueryColumnInfo[]} [columns] - Optional columns.
 * @returns {string} Display-formatted query text.
 * @hidden
 */
export function serializeQueryRulesForDisplay(rules: RuleModel | null, columns?: QueryColumnInfo[]): string {
    return serializeQueryRulesInternal(rules, columns, true);
}

function serializeQueryRulesInternal(
    rules: RuleModel | null,
    columns: QueryColumnInfo[] | undefined,
    formatDatesForDisplay: boolean
): string {
    return rules ? serializeRule(rules, columns, formatDatesForDisplay, true) : '';
}

function serializeRule(rule: RuleModel, columns: QueryColumnInfo[] | undefined,
                       formatDatesForDisplay: boolean, isRoot: boolean = false): string {
    if (rule.rules && rule.rules.length) {
        const parts: string[] = rule.rules.map(
            (child: RuleModel) => serializeRule(child, columns, formatDatesForDisplay)
        );
        const condition: string = (rule.condition || 'and').toLowerCase() === 'or' ? ' OR ' : ' AND ';
        const text: string = parts.join(condition);
        return !isRoot && rule.rules.length > 1 ? '(' + text + ')' : text;
    }
    if (!rule.field || !rule.operator) {
        return '';
    }
    const operator: string = getQuerySpelling(rule.operator);
    if (!operator) {
        return '';
    }
    const column: QueryColumnInfo | undefined = (columns || []).filter(
        (item: QueryColumnInfo) => item.field === rule.field
    )[0];
    const fieldText: string = '[' + (rule.field || '').replace(/]/g, ']]') + ']';
    const operatorInfo: QueryOperatorInfo | undefined = getQueryOperator(operator);
    if (operatorInfo && operatorInfo.isUnary) {
        return fieldText + ' ' + operator;
    }
    if (operatorInfo && operatorInfo.isRange) {
        const value: any = rule.value;
        const first: string = Array.isArray(value) ?
            formatQueryValueInternal(value[0], column, formatDatesForDisplay) : '';
        const second: string = Array.isArray(value) ?
            formatQueryValueInternal(value[1], column, formatDatesForDisplay) : '';
        return fieldText + ' ' + operator + ' ' + first + ' AND ' + second;
    }
    return fieldText + ' ' + operator + ' ' + formatQueryValueInternal(rule.value, column, formatDatesForDisplay);
}
