import { Interpreter, Value, HostObject, PlainObject, Callable, ScriptError, ScriptLimits, DEFAULT_LIMITS, DateHost } from './script-interpreter';


/**
 * Field kinds the engine understands (Acrobat `Field.type` values).
 *
 * @hidden
 */
export type CalcFieldType = 'text' | 'combobox' | 'listbox' | 'checkbox' | 'radiobutton' | 'button' | 'signature';

/**
 * One option of a dropdown or list box. `value` is the export value.
 *
 * @hidden
 */
export interface CalcOption {
    label: string;
    value: string;
}

/**
 * Logical (name based) view of a form field, built by an adapter.
 *
 * @hidden
 */
export interface CalcField {
    name: string;
    type: CalcFieldType;
    /** Text for text fields, export value for choice fields, `Off` when a check or radio is not selected. */
    value: string;
    options: CalcOption[];
    /** Export values of check box and radio widgets. */
    exportValues: string[];
    readOnly: boolean;
    required: boolean;
    hidden: boolean;
    multiline: boolean;
    /** True when the field has a number or percent format: scripts then read its value as a number. */
    numeric: boolean;
    password: boolean;
    editable: boolean;
    maxLength: number;
    page: number;
    rect: number[];
    defaultValue: string;
    userName: string;
    /** Acrobat colour arrays (`["RGB", r, g, b]`); a missing value reads as transparent `["T"]`. */
    textColor?: (string | number)[];
    fillColor?: (string | number)[];
    strokeColor?: (string | number)[];
    /** `left`, `center` or `right`; a missing value reads as `left`. */
    alignment?: string;
    rotation?: number;
    /** Calculate script, empty when the field is not calculated. */
    script: string;
    /** Position in the PDF `/CO` array, or -1 when not listed. */
    orderIndex: number;
}

/**
 * A value the engine wants written to a field.
 *
 * @hidden
 */
export interface CalcChange {
    name: string;
    value: string;
}

/**
 * Result of one calculation pass.
 *
 * @hidden
 */
export interface CalcPassResult {
    /** Final values of targets that changed, in calculation order. */
    changes: CalcChange[];
    /** Targets whose script failed or was rejected; their values are unchanged. */
    failed: string[];
    warnings: string[];
}

/**
 * Public names of the calculation modes the Calculate tab can show.
 *
 * @hidden
 */
export type CalcMode = 'none' | 'predefined' | 'notation' | 'custom';

/**
 * @hidden
 */
export type CalcOperation = 'SUM' | 'PRD' | 'AVG' | 'MIN' | 'MAX';

/**
 * What a stored script looks like to the Calculate tab.
 *
 * @hidden
 */
export interface CalcScriptInfo {
    mode: CalcMode;
    operation?: CalcOperation;
    /** Picked field names (predefined) . */
    fields?: string[];
    /** Notation text with `\ ` escapes (notation). */
    expression?: string;
}


/**
 * @hidden
 */
const OPS: CalcOperation[] = ['SUM', 'PRD', 'AVG', 'MIN', 'MAX'];
/**
 * @hidden
 */
const NOTATION_MARK: RegExp = /^\s*\/\*\*\s*BVCALC\s+([\s\S]*?)\s+EVCALC\s*\*\*\/([\s\S]*)$/;
/**
 * @hidden
 */
const PREDEFINED: RegExp = /^\s*AFSimple_Calculate\s*\(\s*(["'])(SUM|PRD|AVG|MIN|MAX)\1\s*,\s*new\s+Array\s*\(([\s\S]*)\)\s*\)\s*;?\s*$/;

/**
 * @hidden
 *
 * @param {CalcOperation} op The op.
 * @param {string[]} fields The fields.
 * @returns {string} The result.
 */
export function buildPredefinedScript(op: CalcOperation, fields: string[]): string {
    if (OPS.indexOf(op) < 0) {
        throw new ScriptError('Unsupported operation');
    }
    return 'AFSimple_Calculate(' + JSON.stringify(op) + ', new Array(' + fields.map((f: string) => JSON.stringify(f)).join(', ') + '));';
}

/**
 * @hidden
 */
type NotationToken = { k: 'num' | 'op' | 'name'; v: string };

/**
 * @hidden
 *
 * @param {string} src The src.
 * @returns {NotationToken[]} The result.
 */
function lexNotation(src: string): NotationToken[] {
    const out: NotationToken[] = [];
    let i: number = 0;
    while (i < src.length) {
        const c: string = src[i as number];
        if (/\s/.test(c)) { i++; continue; }
        if ('+-*/()'.indexOf(c) >= 0) { out.push({ k: 'op', v: c }); i++; continue; }
        if (/[0-9.]/.test(c)) {
            const m: RegExpExecArray | null = /^(\d+\.?\d*|\.\d+)(?![A-Za-z_\\])/.exec(src.slice(i));
            if (m) { out.push({ k: 'num', v: m[0] }); i += m[0].length; continue; }
        }
        let name: string = '';
        while (i < src.length) {
            const d: string = src[i as number];
            if (d === '\\' && i + 1 < src.length) { name += src[i + 1]; i += 2; continue; }
            if (/\s/.test(d) || '+-*/()'.indexOf(d) >= 0) { break; }
            name += d;
            i++;
        }
        if (!name) { throw new ScriptError('Unexpected character in formula'); }
        out.push({ k: 'name', v: name });
    }
    return out;
}

/**
 * Translates simplified field notation into JavaScript; throws ScriptError when it is malformed.
 *
 * @param {string} expression The expression.
 * @returns {string} The computed result.
 *
 * @hidden
 */
export function notationToJavaScript(expression: string): string {
    const toks: NotationToken[] = lexNotation(expression);
    if (!toks.length) { throw new ScriptError('Formula is empty'); }
    let depth: number = 0;
    let expectOperand: boolean = true;
    let js: string = '';
    for (const t of toks) {
        if (expectOperand) {
            if (t.k === 'op' && (t.v === '-' || t.v === '+')) { js += t.v; continue; }
            if (t.k === 'op' && t.v === '(') { depth++; js += '('; continue; }
            if (t.k === 'num') { js += t.v; expectOperand = false; continue; }
            if (t.k === 'name') { js += 'AFMakeNumber(this.getField(' + JSON.stringify(t.v) + ').value)'; expectOperand = false; continue; }
            throw new ScriptError('Formula is malformed');
        }
        if (t.k === 'op' && t.v === ')') {
            if (--depth < 0) { throw new ScriptError('Formula has an unmatched ")"'); }
            js += ')';
            continue;
        }
        if (t.k === 'op' && '+-*/'.indexOf(t.v) >= 0) { js += ' ' + t.v + ' '; expectOperand = true; continue; }
        throw new ScriptError('Formula is malformed');
    }
    if (expectOperand || depth !== 0) { throw new ScriptError('Formula is malformed'); }
    return js;
}

/**
 * Lists the field names used in a simplified field notation expression.
 *
 * @param {string} expression The expression.
 * @returns {string[]} The field names.
 *
 * @hidden
 */
export function notationFieldNames(expression: string): string[] {
    return lexNotation(expression).filter((t: NotationToken) => t.k === 'name').map((t: NotationToken) => t.v);
}

/**
 * @hidden
 *
 * @param {string} expression The expression.
 * @returns {string} The result.
 */
export function buildNotationScript(expression: string): string {
    const js: string = notationToJavaScript(expression);
    return '/** BVCALC ' + expression.replace(/\*\//g, '* /') + ' EVCALC **/\nevent.value = AFSimpleNotationResult(' + js + ');';
}

/**
 * Describes a stored script for the Calculate tab. Anything else is shown as a custom script.
 *
 * @param {string} script The script.
 * @returns {CalcScriptInfo} The computed result.
 *
 * @hidden
 */
export function parseScriptInfo(script: string): CalcScriptInfo {
    if (!script || !script.trim()) { return { mode: 'none' }; }
    const pre: RegExpExecArray | null = PREDEFINED.exec(script);
    if (pre) {
        const fields: string[] = [];
        const argRe: RegExp = /\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')\s*(,|$)/y;
        const body: string = pre[3].trim();
        let pos: number = 0;
        let ok: boolean = true;
        while (pos < body.length) {
            argRe.lastIndex = pos;
            const m: RegExpExecArray | null = argRe.exec(body);
            if (!m) { ok = false; break; }
            fields.push((m[1] !== undefined ? m[1] : m[2]).replace(/\\(["'\\])/g, '$1'));
            pos = argRe.lastIndex;
        }
        if (ok) { return { mode: 'predefined', operation: pre[2] as CalcOperation, fields: fields }; }
    }
    const nm: RegExpExecArray | null = NOTATION_MARK.exec(script);
    if (nm) { return { mode: 'notation', expression: nm[1] }; }
    return { mode: 'custom' };
}


/**
 * @hidden
 */
const SIMPLE_OPS: string[] = ['SUM', 'PRD', 'AVG', 'MIN', 'MAX'];

/**
 * Acrobat `AFMakeNumber`: accepts a comma decimal separator; anything else non numeric becomes 0.
 *
 * @param {Value} v The v.
 * @returns {number} The computed result.
 *
 * @hidden
 */
export function makeNumber(v: Value): number {
    if (typeof v === 'number') { return isFinite(v) ? v : 0; }
    if (typeof v === 'boolean') { return v ? 1 : 0; }
    if (typeof v !== 'string') { return 0; }
    const s: string = v.trim().replace(',', '.');
    // eslint-disable-next-line security/detect-unsafe-regex
    if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) { return 0; }
    const n: number = Number(s);
    return isFinite(n) ? n : 0;
}

/**
 * True when the value is a finite number or a numeric string, so calculations can skip everything else.
 *
 * @param {Value} v The v.
 * @returns {boolean} The computed result.
 *
 * @hidden
 */
function isValidNumber(v: Value): boolean {
    if (typeof v === 'number') { return isFinite(v); }
    // eslint-disable-next-line security/detect-unsafe-regex
    return typeof v === 'string' && /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(v.trim().replace(',', '.'));
}

/**
 * @hidden
 *
 * @param {number} n The n.
 * @returns {string} The result.
 */
export function numberToValueString(n: number): string {
    if (!isFinite(n)) { return '0'; }
    return String(Number(n.toPrecision(15)));
}

/**
 * @hidden
 */
class ValueStore {
    /**
     * @private
     */
    public values: { [name: string]: string } = Object.create(null) as { [name: string]: string };
    /**
     * @private
     */
    public readonly fields: CalcField[];
    /**
     * @private
     *
     * @param {CalcField[]} fields The fields.
     */
    public constructor(fields: CalcField[]) {
        this.fields = fields;
        for (const f of fields) { this.values[f.name] = f.value; }
    }
    /**
     * @private
     *
     * @returns {ValueStore} The result.
     */
    public clone(): ValueStore {
        const c: ValueStore = new ValueStore(this.fields);
        // eslint-disable-next-line security/detect-object-injection
        for (const k of Object.keys(this.values)) { c.values[k] = this.values[k]; }
        return c;
    }
}

/**
 * @hidden
 */
class FieldHost implements HostObject {
    /**
     * @private
     */
    public readonly hostName: string = 'Field';
    private field: CalcField;
    private store: ValueStore;
    private warn: (m: string) => void;
    private doc: HostObject;
    /**
     * @private
     *
     * @param {CalcField} field The field.
     * @param {ValueStore} store The store.
     * @param {Function} warn The warn.
     * @param {HostObject} doc The doc.
     */
    public constructor(field: CalcField, store: ValueStore, warn: (m: string) => void, doc: HostObject) {
        this.field = field;
        this.store = store;
        this.warn = warn;
        this.doc = doc;
    }

    /**
     * @private
     *
     * @param {string} name The name.
     * @returns {Value} The result.
     */
    public getProperty(name: string): Value {
        const f: CalcField = this.field;
        switch (name) {
        case 'value': {
            const raw: string = this.store.values[f.name] === undefined ? '' : this.store.values[f.name];
            return f.numeric && raw !== '' && isFinite(Number(raw)) ? Number(raw) : raw;
        }
        case 'name': return f.name;
        case 'type': return f.type;
        case 'readonly': return f.readOnly;
        case 'required': return f.required;
        case 'hidden': return f.hidden;
        case 'display': return f.hidden ? 1 : 0;
        case 'multiline': return f.multiline;
        case 'password': return f.password;
        case 'editable': return f.editable;
        case 'charLimit': return f.maxLength;
        case 'page': return f.page;
        case 'rect': return f.rect.slice();
        case 'defaultValue': return f.defaultValue;
        case 'userName': return f.userName;
        case 'numItems': return f.options.length;
        case 'valueAsString': return this.store.values[f.name];
        case 'textColor': return (f.textColor || ['T']).slice();
        case 'fillColor': return (f.fillColor || ['T']).slice();
        case 'strokeColor': return (f.strokeColor || ['T']).slice();
        case 'exportValues': return f.exportValues.slice();
        case 'currentValueIndices': return f.options.map((o: CalcOption) => o.value).indexOf(this.store.values[f.name]);
        case 'multipleSelection': return false;
        case 'commitOnSelChange': return false;
        case 'rotation': return f.rotation || 0;
        case 'alignment': return f.alignment || 'left';
        case 'calcOrderIndex': return f.orderIndex;
        case 'doc': return this.doc;
        case 'getArray': return new Callable(name, () => this.store.fields
            .filter((c: CalcField) => c.name.indexOf(f.name + '.') === 0)
            .map((c: CalcField) => new FieldHost(c, this.store, this.warn, this.doc)));
        case 'isBoxChecked': return new Callable(name, (a: Value[]) => {
            const i: number = Number(a[0]) || 0;
            const ex: string = f.exportValues[i as number];
            return ex !== undefined && this.store.values[f.name] === ex;
        });
        case 'getItemAt': return new Callable(name, (a: Value[]) => {
            const idx: number = Number(a[0]) || 0;
            const o: CalcOption | undefined = f.options[idx < 0 ? f.options.length - 1 : idx];
            if (!o) { return undefined; }
            return a[1] === false ? o.label : o.value;
        });
        case 'checkThisBox': case 'setItems': case 'clearItems': case 'insertItemAt': case 'deleteItemAt':
        case 'setAction': case 'setFocus': case 'buttonImportIcon':
            return new Callable(name, () => { throw new ScriptError('"Field.' + name + '" is not supported in a calculation'); });
        default: return undefined;
        }
    }

    /**
     * @private
     *
     * @param {string} name The name.
     * @param {Value} value The value.
     * @returns {void} The result.
     */
    public setProperty(name: string, value: Value): void {
        if (name === 'value') {
            const v: string = value === null || value === undefined ? '' :
                typeof value === 'number' ? numberToValueString(value) : String(value);
            this.store.values[this.field.name] = v;
            return;
        }
        this.warn('Setting "' + name + '" on field "' + this.field.name + '" is not supported in a calculation and was ignored.');
    }
}

/**
 * @hidden
 */
class DocHost implements HostObject {
    /**
     * @private
     */
    public readonly hostName: string = 'Doc';
    private byName: { [n: string]: CalcField };
    private store: ValueStore;
    private warn: (m: string) => void;
    /**
     * @private
     *
     * @param {Object} byName The byName.
     * @param {ValueStore} store The store.
     * @param {Function} warn The warn.
     */
    public constructor(byName: { [n: string]: CalcField }, store: ValueStore, warn: (m: string) => void) {
        this.byName = byName;
        this.store = store;
        this.warn = warn;
    }
    /**
     * @private
     *
     * @param {string} name The name.
     * @returns {Value} The result.
     */
    public getProperty(name: string): Value {
        switch (name) {
        case 'getField': return new Callable(name, (a: Value[]) => {
            const n: string = a.length && a[0] !== null && a[0] !== undefined ? String(a[0]) : '';
            let f: CalcField | undefined = Object.prototype.hasOwnProperty.call(this.byName, n) ? this.byName[n as string] : undefined;
            if (!f && n && this.store.fields.some((c: CalcField) => c.name.indexOf(n + '.') === 0)) {
                // A parent of dotted names (`Item` for `Item.1`) exists in Acrobat as a field of its own.
                f = { name: n, type: 'text', value: '', options: [], exportValues: [], readOnly: false, required: false, hidden: false,
                    multiline: false, numeric: false, password: false, editable: false, maxLength: 0, page: 0, rect: [0, 0, 0, 0],
                    defaultValue: '', userName: '', script: '', orderIndex: -1 };
            }
            return f ? new FieldHost(f, this.store, this.warn, this) : null;
        });
        case 'numFields': return this.store.fields.length;
        case 'pageNum': return 0;
        case 'info': return Object.create(null) as PlainObject;
        case 'getNthFieldName': return new Callable(name, (a: Value[]) => {
            const f: CalcField | undefined = this.store.fields[Number(a[0])];
            return f ? f.name : '';
        });
        case 'removeField': case 'resetForm':
            return new Callable(name, () => { throw new ScriptError('"' + name + '" is not supported in a calculation'); });
        case 'mailDoc': case 'print': case 'gotoNamedDest':
            return new Callable(name, () => { this.warn('"' + name + '" is not supported in a calculation and was ignored.'); return undefined; });
        case 'calculate': return true;
        case 'dirty': return false;
        default: return undefined;
        }
    }
    /**
     * @private
     *
     * @param {string} name The name.
     * @returns {void} The result.
     */
    public setProperty(name: string): void {
        this.warn('Setting "' + name + '" on the document is not supported and was ignored.');
    }
}

/**
 * @hidden
 */
class EventHost implements HostObject {
    /**
     * @private
     */
    public readonly hostName: string = 'event';
    /**
     * @private
     */
    public value: Value = '';
    /**
     * @private
     */
    public rc: boolean = true;
    private target: Value;
    /**
     * @private
     *
     * @param {Value} target The target.
     * @param {string} initial The initial.
     */
    public constructor(target: Value, initial: string) {
        this.target = target;
        this.value = initial;
    }
    /**
     * @private
     *
     * @param {string} name The name.
     * @returns {Value} The result.
     */
    public getProperty(name: string): Value {
        switch (name) {
        case 'value': return this.value;
        case 'rc': return this.rc;
        case 'target': return this.target;
        case 'source': return null;
        case 'willCommit': return false;
        case 'change': return '';
        case 'selStart': case 'selEnd': return 0;
        case 'name': return 'Calculate';
        case 'type': return 'Field';
        default: return undefined;
        }
    }
    /**
     * @private
     *
     * @param {string} name The name.
     * @param {Value} v The v.
     * @returns {void} The result.
     */
    public setProperty(name: string, v: Value): void {
        if (name === 'value') { this.value = v; } else if (name === 'rc') { this.rc = !!v; }
    }
}

/**
 * @hidden
 */
class SimpleHost implements HostObject {
    /**
     * @private
     */
    public readonly hostName: string;
    private members: { [k: string]: Value };
    /**
     * @private
     *
     * @param {string} hostName The hostName.
     * @param {Object} members The members.
     */
    public constructor(hostName: string, members: { [k: string]: Value }) {
        this.hostName = hostName;
        this.members = members;
    }
    /**
     * @private
     *
     * @param {string} name The name.
     * @returns {Value} The result.
     */
    public getProperty(name: string): Value {
        return Object.prototype.hasOwnProperty.call(this.members, name) ? this.members[name as string] : undefined;
    }
    /**
     * @private
     *
     * @returns {void} The result.
     */
    public setProperty(): void { /* read only */ }
}

/**
 * @hidden
 *
 * @param {string} fmt The fmt.
 * @param {Value[]} args The args.
 * @returns {string} The result.
 */
function printf(fmt: string, args: Value[]): string {
    let i: number = 0;
    const replacer: (m: string, comma: string, zero: string, width: string, prec: string, conv: string) => string =
        (_m: string, comma: string, zero: string, width: string, prec: string, conv: string): string => {
            if (conv === '%') { return '%'; }
            const a: Value = args[i++];
            let s: string;
            if (conv === 's') { s = a === null || a === undefined ? '' : String(a); }
            else if (conv === 'x') { s = Math.trunc(makeNumber(a)).toString(16); }
            else {
                const n: number = makeNumber(a);
                s = conv === 'd' ? String(Math.trunc(n)) : n.toFixed(prec ? Number(prec) : 6);
                // eslint-disable-next-line security/detect-unsafe-regex
                if (comma) { const p: string[] = s.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); s = p.join('.'); }
            }
            const w: number = width ? Number(width) : 0;
            return s.length < w ? (zero ? '0' : ' ').repeat(w - s.length) + s : s;
        };
    // eslint-disable-next-line security/detect-unsafe-regex
    return fmt.replace(/%(,?)(0?)(\d*)(?:\.(\d+))?([dfsx%])/g, replacer);
}

/**
 * @hidden
 */
const MONTHS: string[] = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/**
 * @hidden
 */
const DAYS: string[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/**
 * @hidden
 */
const DATE_FORMATS: string[] = ['m/d', 'm/d/yy', 'mm/dd/yy', 'mm/yy', 'd-mmm', 'd-mmm-yy', 'dd-mmm-yy', 'yy-mm-dd', 'mmm-yy', 'mmmm-yy',
    'mmm d, yyyy', 'mmmm d, yyyy', 'm/d/yy h:MM tt', 'm/d/yy HH:MM'];
/**
 * @hidden
 */
const TIME_FORMATS: string[] = ['HH:MM', 'h:MM tt', 'HH:MM:ss', 'h:MM:ss tt'];
/**
 * @hidden
 */
const SPECIAL_MASKS: string[] = ['99999', '99999-9999', '(999) 999-9999', '999-99-9999'];

/**
 * @hidden
 *
 * @param {Value} v The v.
 * @returns {Date} The result.
 */
function dateOf(v: Value): Date {
    const t: number = v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Callable) ?
        Number((((v as HostObject).getProperty('getTime') as Callable).native as (x: Value[]) => Value)([])) : NaN;
    return new Date(t);
}

/**
 * Acrobat `util.printd` picture: `yyyy yy mmmm mmm mm m dddd ddd dd d HH H hh h MM ss tt`.
 *
 * @param {string} fmt The fmt.
 * @param {Date} t The t.
 * @returns {string} The computed result.
 *
 * @hidden
 */
function formatDate(fmt: string, t: Date): string {
    const two: (n: number) => string = (n: number): string => (n < 10 ? '0' : '') + n;
    const h12: number = t.getHours() % 12 === 0 ? 12 : t.getHours() % 12;
    return fmt.replace(/yyyy|yy|mmmm|mmm|mm|m|dddd|ddd|dd|d|HH|H|hh|h|MM|ss|tt/g, (m: string): string => {
        switch (m) {
        case 'yyyy': return String(t.getFullYear());
        case 'yy': return two(t.getFullYear() % 100);
        case 'mmmm': return MONTHS[t.getMonth()];
        case 'mmm': return MONTHS[t.getMonth()].slice(0, 3);
        case 'mm': return two(t.getMonth() + 1);
        case 'm': return String(t.getMonth() + 1);
        case 'dddd': return DAYS[t.getDay()];
        case 'ddd': return DAYS[t.getDay()].slice(0, 3);
        case 'dd': return two(t.getDate());
        case 'd': return String(t.getDate());
        case 'HH': return two(t.getHours());
        case 'H': return String(t.getHours());
        case 'hh': return two(h12);
        case 'h': return String(h12);
        case 'MM': return two(t.getMinutes());
        case 'ss': return two(t.getSeconds());
        default: return t.getHours() < 12 ? 'am' : 'pm';
        }
    });
}

/**
 * Acrobat `util.scand`: returns the parsed date components, or null when the text does not match.
 *
 * @param {string} fmt The fmt.
 * @param {string} text The text.
 * @returns {number[] | null} The computed result.
 *
 * @hidden
 */
function parseDate(fmt: string, text: string): number[] | null {
    const order: string[] = [];
    let re: string = '^\\s*';
    const tokenRe: RegExp = /yyyy|yy|mmmm|mmm|mm|m|dd|d|HH|H|hh|h|MM|ss|tt|[\s\S]/g;
    let m: RegExpExecArray | null = tokenRe.exec(fmt);
    while (m) {
        const tk: string = m[0];
        if (tk === 'yyyy') { re += '(\\d{4})'; order.push('Y'); }
        else if (tk === 'yy') { re += '(\\d{2})'; order.push('y'); }
        else if (tk === 'mmmm' || tk === 'mmm') { re += '([A-Za-z]+)'; order.push('N'); }
        else if (tk === 'mm' || tk === 'm') { re += '(\\d{1,2})'; order.push('M'); }
        else if (tk === 'dd' || tk === 'd') { re += '(\\d{1,2})'; order.push('D'); }
        else if (tk === 'HH' || tk === 'H' || tk === 'hh' || tk === 'h') { re += '(\\d{1,2})'; order.push('H'); }
        else if (tk === 'MM') { re += '(\\d{1,2})'; order.push('I'); }
        else if (tk === 'ss') { re += '(\\d{1,2})'; order.push('S'); }
        else if (tk === 'tt') { re += '([AaPp][Mm])'; order.push('T'); }
        else { re += tk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
        m = tokenRe.exec(fmt);
    }
    // eslint-disable-next-line security/detect-non-literal-regexp
    const hit: RegExpExecArray | null = new RegExp(re + '\\s*$').exec(text);
    if (!hit) { return null; }
    let y: number = 1970; let mo: number = 0; let d: number = 1; let h: number = 0; let mi: number = 0; let s: number = 0;
    let pm: boolean | null = null;
    for (let i: number = 0; i < order.length; i++) {
        const g: string = hit[i + 1];
        switch (order[i as number]) {
        case 'Y': y = Number(g); break;
        case 'y': y = Number(g) < 50 ? 2000 + Number(g) : 1900 + Number(g); break;
        case 'N': mo = MONTHS.map((x: string) => x.slice(0, 3).toLowerCase()).indexOf(g.slice(0, 3).toLowerCase()); break;
        case 'M': mo = Number(g) - 1; break;
        case 'D': d = Number(g); break;
        case 'H': h = Number(g); break;
        case 'I': mi = Number(g); break;
        case 'S': s = Number(g); break;
        default: pm = g.toLowerCase() === 'pm';
        }
    }
    if (pm !== null) { h = (h % 12) + (pm ? 12 : 0); }
    const t: Date = new Date(y, mo, d, h, mi, s);
    if (mo < 0 || mo > 11 || t.getMonth() !== mo || t.getDate() !== d || h > 23 || mi > 59 || s > 59) { return null; }
    return [y, mo, d, h, mi, s];
}

/**
 * Date held by a field value: ISO `yyyy-mm-dd`, `m/d/yy(yy)` or a time `h:MM(:ss) (am|pm)`.
 *
 * @param {string} text The text.
 * @returns {Date | null} The computed result.
 *
 * @hidden
 */
function dateFromText(text: string): Date | null {
    const formats: string[] = ['yyyy-mm-dd', 'm/d/yyyy', 'm/d/yy', 'yyyy-mm-dd HH:MM:ss', 'HH:MM:ss', 'HH:MM', 'h:MM tt', 'h:MM:ss tt'];
    for (const f of formats) {
        const p: number[] | null = parseDate(f, text);
        if (p) { return new Date(p[0], p[1], p[2], p[3], p[4], p[5]); }
    }
    return null;
}

/**
 * Acrobat `util.printx` picture: `9` digit, `A` letter, `X` letter or digit, `?` any, `*` rest, `\` escape, `>` `<` case.
 *
 * @param {string} fmt The fmt.
 * @param {string} src The src.
 * @returns {string} The computed result.
 *
 * @hidden
 */
function printx(fmt: string, src: string): string {
    let out: string = '';
    let pos: number = 0;
    let caseMode: string = '=';
    const take: (test: RegExp) => string = (test: RegExp): string => {
        while (pos < src.length) {
            const ch: string = src[pos++];
            if (test.test(ch)) { return caseMode === '>' ? ch.toUpperCase() : caseMode === '<' ? ch.toLowerCase() : ch; }
        }
        return '';
    };
    for (let i: number = 0; i < fmt.length; i++) {
        const c: string = fmt[i as number];
        if (c === '9') { out += take(/\d/); }
        else if (c === 'A') { out += take(/[A-Za-z]/); }
        else if (c === 'X') { out += take(/[A-Za-z0-9]/); }
        else if (c === '?') { out += take(/[\s\S]/); }
        else if (c === '*') { out += src.slice(pos); pos = src.length; }
        else if (c === '>' || c === '<' || c === '=') { caseMode = c; }
        else if (c === '\\' && i + 1 < fmt.length) { out += fmt[++i]; }
        else { out += c; }
    }
    return out;
}

/**
 * @hidden
 */
type ColorArray = (string | number)[];
/**
 * @hidden
 */
const COLOR_SPACES: { [k: string]: number } = { T: 0, G: 1, RGB: 3, CMYK: 4 };

/**
 * @hidden
 *
 * @param {Value} c The c.
 * @returns {ColorArray} The result.
 */
function checkColor(c: Value): ColorArray {
    if (!Array.isArray(c) || typeof c[0] !== 'string' || !Object.prototype.hasOwnProperty.call(COLOR_SPACES, c[0])) {
        throw new ScriptError('Invalid colour array');
    }
    const comps: Value[] = c.slice(1);
    const space: string = c[0] as string;
    if (comps.length !== COLOR_SPACES[space as string] || comps.some((x: Value) => typeof x !== 'number' || !(x >= 0 && x <= 1))) {
        throw new ScriptError('Invalid colour components');
    }
    return c as ColorArray;
}

/**
 * @hidden
 *
 * @param {Value} c The c.
 * @param {Value} space The space.
 * @returns {ColorArray} The result.
 */
function convertColor(c: Value, space: Value): ColorArray {
    const src: ColorArray = checkColor(c);
    if (typeof space !== 'string' || !Object.prototype.hasOwnProperty.call(COLOR_SPACES, space)) { throw new ScriptError('Unknown colour space'); }
    if (src[0] === space) { return src.slice(); }
    if (src[0] === 'T' || space === 'T') { return ['T']; }
    const v: number[] = src.slice(1) as number[];
    let rgb: number[];
    if (src[0] === 'G') { rgb = [v[0], v[0], v[0]]; }
    else if (src[0] === 'CMYK') { rgb = [0, 1, 2].map((i: number) => 1 - Math.min(1, v[i as number] + v[3])); }
    else { rgb = v; }
    const round: (n: number) => number = (n: number): number => Math.round(n * 1e6) / 1e6;
    if (space === 'RGB') { return (['RGB'] as ColorArray).concat(rgb.map(round)); }
    if (space === 'G') { return ['G', round(0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2])]; }
    const k: number = 1 - Math.max(rgb[0], rgb[1], rgb[2]);
    const cmyk: number[] = k >= 1 ? [0, 0, 0, 1] : [(1 - rgb[0] - k) / (1 - k), (1 - rgb[1] - k) / (1 - k), (1 - rgb[2] - k) / (1 - k), k];
    return (['CMYK'] as ColorArray).concat(cmyk.map(round));
}

/**
 * Acrobat number picture used by `AFNumber_Format` and `AFPercent_Format`.
 *
 * @param {number} raw The raw.
 * @param {number} dec The dec.
 * @param {number} sep The sep.
 * @param {number} neg The neg.
 * @param {string} cur The cur.
 * @param {boolean} prepend The prepend.
 * @param {boolean} percent The percent.
 * @returns {string} The computed result.
 *
 * @hidden
 */
function formatNumberValue(raw: number, dec: number, sep: number, neg: number, cur: string, prepend: boolean, percent: boolean): string {
    const groupChar: string = sep === 0 ? ',' : sep === 2 ? '.' : sep === 4 ? '\'' : '';
    const decChar: string = sep === 2 || sep === 3 ? ',' : '.';
    const parts: string[] = Math.abs(percent ? raw * 100 : raw).toFixed(dec).split('.');
    // eslint-disable-next-line security/detect-unsafe-regex
    if (groupChar) { parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, groupChar); }
    const body: string = parts.join(decChar);
    const negative: boolean = raw < 0;
    if (percent) { return (negative ? '-' : '') + body + '%'; }
    const signed: string = negative ? (neg >= 2 ? '(' + body + ')' : '-' + body) : body;
    return prepend ? cur + signed : signed + cur;
}

/**
 * @hidden
 */
export class CalculationEngine {
    private limits: ScriptLimits;
    /**
     * @private
     *
     * @param {ScriptLimits} limits The limits.
     */
    public constructor(limits: ScriptLimits = DEFAULT_LIMITS) {
        this.limits = limits;
    }

    /**
     * Runs every calculated field once, in calculation order, and reports the values that changed.
     * Scripts see a snapshot; a script that fails leaves every value it touched unchanged.
     *
     * @param {CalcField[]} fields The fields.
     * @param {string[]} order The order.
     * @returns {CalcPassResult} The computed result.
     *
     * @private
     */
    public run(fields: CalcField[], order: string[]): CalcPassResult {
        const result: CalcPassResult = { changes: [], failed: [], warnings: [] };
        const store: ValueStore = new ValueStore(fields);
        const byName: { [n: string]: CalcField } = Object.create(null) as { [n: string]: CalcField };
        for (const f of fields) { byName[f.name] = f; }
        const targets: CalcField[] = this.orderTargets(fields, order);
        const original: { [n: string]: string } = Object.create(null) as { [n: string]: string };
        for (const f of fields) { original[f.name] = f.value; }
        for (const t of targets) {
            const trial: ValueStore = store.clone();
            const warn: (m: string) => void = (m: string): void => { if (result.warnings.indexOf(m) < 0) { result.warnings.push(m); } };
            try {
                const out: string | null = this.runOne(t, trial, byName, warn);
                if (out === null) { continue; }
                store.values = trial.values;
                store.values[t.name] = out;
            } catch (e) {
                result.failed.push(t.name);
                warn('Calculation of "' + t.name + '" was skipped: ' + (e instanceof ScriptError ? e.message : 'script error'));
            }
        }
        const seen: { [n: string]: boolean } = Object.create(null) as { [n: string]: boolean };
        const names: string[] = targets.map((t: CalcField) => t.name).concat(fields.map((f: CalcField) => f.name));
        for (const n of names) {
            // eslint-disable-next-line security/detect-object-injection
            if (seen[n]) { continue; }
            // eslint-disable-next-line security/detect-object-injection
            seen[n] = true;
            // eslint-disable-next-line security/detect-object-injection
            if (store.values[n] !== original[n]) { result.changes.push({ name: n, value: store.values[n] } as CalcChange); }
        }
        return result;
    }

    private orderTargets(fields: CalcField[], order: string[]): CalcField[] {
        const withScript: CalcField[] = fields.filter((f: CalcField) => !!f.script && !!f.script.trim() && f.type !== 'button' && f.type !== 'signature');
        const rank: { [n: string]: number } = Object.create(null) as { [n: string]: number };
        // eslint-disable-next-line security/detect-object-injection
        order.forEach((n: string, i: number) => { if (rank[n] === undefined) { rank[n] = i; } });
        const listed: CalcField[] = withScript.filter((f: CalcField) => rank[f.name] !== undefined)
            .sort((a: CalcField, b: CalcField) => rank[a.name] - rank[b.name]);
        const rest: CalcField[] = withScript.filter((f: CalcField) => rank[f.name] === undefined);
        return listed.concat(rest);
    }

    /**
     * Returns the new value, or null when the script cancelled the calculation.
     *
     * @param {CalcField} target - The target.
     * @param {ValueStore} store - The store.
     * @param {Object.<string, CalcField>} byName - The fields indexed by name.
     * @param {function(string): void} warn - The warning callback.
     * @returns {string | null} The computed result.
     */
    private runOne(target: CalcField, store: ValueStore, byName: { [n: string]: CalcField }, warn: (m: string) => void): string | null {
        const doc: DocHost = new DocHost(byName, store, warn);
        const interp: Interpreter = new Interpreter(this.limits, doc);
        const ev: EventHost = new EventHost(new FieldHost(target, store, warn, doc), store.values[target.name]);
        interp.defineGlobal('event', ev);
        this.installHelpers(interp, doc, store, byName, warn);
        interp.run(target.script);
        if (!ev.rc) { return null; }
        const v: Value = ev.value;
        if (v === null || v === undefined) { return ''; }
        if (typeof v === 'number') { return numberToValueString(v); }
        if (typeof v === 'object') { throw new ScriptError('event.value must be a string or a number'); }
        return String(v);
    }

    private installHelpers(
        i: Interpreter, doc: DocHost, store: ValueStore, byName: { [n: string]: CalcField }, warn: (m: string) => void
    ): void {
        const fn: (n: string, f: (a: Value[]) => Value) => void =
            (n: string, f: (a: Value[]) => Value): void => i.defineGlobal(n, i.native(n, f));
        const ev: Value = i.globals.get('event');
        fn('AFMakeNumber', (a: Value[]) => makeNumber(a[0]));
        fn('AFSimpleNotationResult', (a: Value[]) => {
            const first: Value = a[0];
            const n: number = typeof first === 'number' ? first : makeNumber(first);
            return isFinite(n) ? n : 0;
        });
        fn('AFNumber_Format', (a: Value[]) => {
            const dec: number = Math.max(0, Math.min(20, Number(a[0]) || 0));
            const sep: number = Number(a[1]) || 0;
            const raw: number = makeNumber((ev as HostObject).getProperty('value'));
            const cur: string = a[4] === undefined || a[4] === null ? '' : String(a[4]);
            (ev as HostObject).setProperty('value', formatNumberValue(raw, dec, sep, Number(a[2]) || 0, cur, a[5] !== false, false));
            return undefined;
        });
        fn('AFPercent_Format', (a: Value[]) => {
            const raw: number = makeNumber((ev as HostObject).getProperty('value'));
            (ev as HostObject).setProperty('value', formatNumberValue(raw, Math.max(0, Math.min(20, Number(a[0]) || 0)), Number(a[1]) || 0, 0, '', true, true));
            return undefined;
        });
        const formatDateValue: (picture: string) => void = (picture: string): void => {
            const text: Value = (ev as HostObject).getProperty('value');
            const t: Date | null = typeof text === 'string' ? dateFromText(text.trim()) : null;
            if (t) { (ev as HostObject).setProperty('value', formatDate(picture, t)); }
        };
        fn('AFDate_Format', (a: Value[]) => { formatDateValue(DATE_FORMATS[Number(a[0])] || DATE_FORMATS[0]); return undefined; });
        fn('AFDate_FormatEx', (a: Value[]) => { formatDateValue(String(a[0])); return undefined; });
        fn('AFTime_Format', (a: Value[]) => { formatDateValue(TIME_FORMATS[Number(a[0])] || TIME_FORMATS[0]); return undefined; });
        fn('AFTime_FormatEx', (a: Value[]) => { formatDateValue(String(a[0])); return undefined; });
        const specialFormat: (mask: string) => void = (mask: string): void => {
            const text: Value = (ev as HostObject).getProperty('value');
            (ev as HostObject).setProperty('value', printx(mask, text === null || text === undefined ? '' : String(text)));
        };
        fn('AFSpecial_Format', (a: Value[]) => { specialFormat(SPECIAL_MASKS[Number(a[0])] || SPECIAL_MASKS[0]); return undefined; });
        // Keystroke filters act on typed input; a calculation has none, so they accept the value as is.
        for (const k of ['AFNumber_Keystroke', 'AFPercent_Keystroke', 'AFDate_Keystroke', 'AFDate_KeystrokeEx', 'AFTime_Keystroke',
            'AFSpecial_Keystroke', 'AFSpecial_KeystrokeEx']) {
            fn(k, () => undefined);
        }
        fn('AFSimple', (a: Value[]) => {
            const op: string = String(a[0]);
            if (SIMPLE_OPS.indexOf(op) < 0) { throw new ScriptError('Unsupported calculation "' + op + '"'); }
            const x: number = makeNumber(a[1]);
            const y: number = makeNumber(a[2]);
            const r: number = op === 'SUM' ? x + y : op === 'PRD' ? x * y : op === 'AVG' ? (x + y) / 2 : op === 'MIN' ? Math.min(x, y) : Math.max(x, y);
            return isFinite(r) ? r : 0;
        });
        fn('AFRange_Validate', () => { throw new ScriptError('"AFRange_Validate" is not supported in a calculation'); });
        fn('getField', (a: Value[]) => ((doc.getProperty('getField') as Callable).native as (x: Value[]) => Value)(a));
        fn('getNthFieldName', (a: Value[]) => ((doc.getProperty('getNthFieldName') as Callable).native as (x: Value[]) => Value)(a));
        fn('AFSimple_Calculate', (a: Value[]) => {
            const op: string = String(a[0]);
            if (SIMPLE_OPS.indexOf(op) < 0) { throw new ScriptError('Unsupported calculation "' + op + '"'); }
            let names: Value[] = [];
            const list: Value = a[1];
            if (Array.isArray(list)) { names = list; } else if (typeof list === 'string') { names = list.split(','); }
            const nums: number[] = [];
            for (const raw of names) {
                const nm: string = String(raw).trim();
                if (Object.prototype.hasOwnProperty.call(byName, nm)) {
                    // eslint-disable-next-line security/detect-object-injection
                    if (isValidNumber(store.values[nm])) { nums.push(makeNumber(store.values[nm])); }
                    // A blank or non-numeric input counts as 0 in a product, minimum and average.
                    else if (op === 'PRD' || op === 'MIN' || op === 'AVG') { nums.push(0); }
                } else {
                    for (const f of store.fields) {
                        if (f.name.indexOf(nm + '.') === 0 && isValidNumber(store.values[f.name])) { nums.push(makeNumber(store.values[f.name])); }
                    }
                }
            }
            let r: number = 0;
            if (nums.length) {
                if (op === 'SUM') { r = nums.reduce((s: number, x: number) => s + x, 0); }
                else if (op === 'PRD') { r = nums.reduce((s: number, x: number) => s * x, 1); }
                else if (op === 'AVG') { r = nums.reduce((s: number, x: number) => s + x, 0) / nums.length; }
                else if (op === 'MIN') { r = Math.min(...nums); }
                else { r = Math.max(...nums); }
            }
            r = isFinite(r) ? Math.round(r * 1e6) / 1e6 : 0;
            (ev as HostObject).setProperty('value', numberToValueString(r));
            return undefined;
        });
        const noop: (m: string) => (a: Value[]) => Value = (m: string) => (): Value => { warn('"' + m + '" is not supported in a calculation and was ignored.'); return undefined; };
        const app: { [k: string]: Value } = {
            alert: i.native('alert', (a: Value[]) => { noop('app.alert')(a); return 1; }), viewerVersion: 11, beep: i.native('beep', noop('app.beep')),
            response: i.native('response', noop('app.response')), launchURL: i.native('launchURL', noop('app.launchURL')),
            setTimeOut: i.native('setTimeOut', noop('app.setTimeOut')), viewerType: 'Reader', language: 'ENU', platform: 'WIN'
        };
        i.defineGlobal('app', new SimpleHost('app', app));
        i.defineGlobal('console', new SimpleHost('console', {
            println: i.native('println', () => undefined), show: i.native('show', () => undefined), clear: i.native('clear', () => undefined)
        }));
        i.defineGlobal('util', new SimpleHost('util', {
            printf: i.native('printf', (a: Value[]) => printf(String(a[0]), a.slice(1))),
            scand: i.native('scand', (a: Value[]) => {
                const p: number[] | null = parseDate(String(a[0]), String(a[1] === null || a[1] === undefined ? '' : a[1]));
                return p ? new DateHost(p) : null;
            }),
            printd: i.native('printd', (a: Value[]) => {
                const t: Date = dateOf(a[1]);
                if (isNaN(t.getTime())) { throw new ScriptError('util.printd needs a valid date'); }
                const named: string[] = ['D:yyyymmddHHMMss', 'yy/mm/dd HH:MM:ss', 'mmm d, yyyy h:MM:ss tt'];
                return typeof a[0] === 'number' ? formatDate(named[Number(a[0])] || named[0], t) : formatDate(String(a[0]), t);
            }),
            printx: i.native('printx', (a: Value[]) => {
                const mask: Value = a[0];
                const text: Value = a[1];
                if (typeof mask !== 'string' || typeof text !== 'string' || text.length > this.limits.maxStringLength) { throw new ScriptError('util.printx needs text'); }
                return printx(mask, text);
            })
        }));
        // `this`, `event`, `app`, `util`, `color` and the field functions are the only objects a script reaches.
        const color: PlainObject = Object.create(null) as PlainObject;
        const named: { [k: string]: ColorArray } = {
            transparent: ['T'], black: ['G', 0], white: ['G', 1], red: ['RGB', 1, 0, 0], green: ['RGB', 0, 1, 0], blue: ['RGB', 0, 0, 1],
            cyan: ['CMYK', 1, 0, 0, 0], magenta: ['CMYK', 0, 1, 0, 0], yellow: ['CMYK', 0, 0, 1, 0],
            dkGray: ['G', 0.25], gray: ['G', 0.5], ltGray: ['G', 0.75]
        };
        // eslint-disable-next-line security/detect-object-injection
        for (const c of Object.keys(named)) { color[c] = named[c]; }
        color.convert = i.native('convert', (a: Value[]) => convertColor(a[0], a[1]));
        i.defineGlobal('color', color);
    }
}

/**
 * Reads the `calculate` script from an actions bag (viewer payload or settings object).
 *
 * @private
 * @param {object} actions - actions payload
 * @returns {string} script or ''
 */
export function readCalculateScript(actions: { calculate?: { script?: string } | string } | null | undefined): string {
    if (!actions || actions.calculate === null || actions.calculate === undefined) { return ''; }
    const c: { script?: string } | string = actions.calculate;
    if (typeof c === 'string') { return c; }
    return typeof c.script === 'string' ? c.script : '';
}
