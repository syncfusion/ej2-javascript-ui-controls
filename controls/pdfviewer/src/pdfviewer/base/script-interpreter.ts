/**
 * @hidden
 */
export class ScriptError extends Error {
    /**
     * @private
     *
     * @param {string} message The message.
     */
    public constructor(message: string) {
        super(message);
        Object.setPrototypeOf(this, ScriptError.prototype);
        this.name = 'ScriptError';
    }
}

/**
 * Identifiers and member names that are never allowed.
 *
 * @hidden
 */
const BLOCKED: string[] = ['eval', 'Function', 'constructor', '__proto__', 'prototype', '__defineGetter__', '__defineSetter__',
    '__lookupGetter__', '__lookupSetter__', 'window', 'document', 'globalThis', 'self', 'top', 'parent', 'frames', 'fetch',
    'XMLHttpRequest', 'WebSocket', 'localStorage', 'sessionStorage', 'indexedDB', 'setTimeout', 'setInterval', 'import',
    'require', 'process', 'with', 'class', 'async', 'await', 'yield',
    'super', 'extends', 'debugger', 'delete', 'export', 'new.target', 'arguments', 'caller', 'callee'];
/**
 * @hidden
 */
const KEYWORDS: string[] = ['var', 'let', 'const', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'break', 'continue',
    'new', 'typeof', 'void', 'in', 'of', 'instanceof', 'try', 'catch', 'finally', 'throw', 'switch', 'case', 'default',
    'true', 'false', 'null', 'this'];

/**
 * @hidden
 */
export type TokenKind = 'num' | 'str' | 'id' | 'kw' | 'punct' | 'regex' | 'eof';

/**
 * @hidden
 */
export interface Token {
    kind: TokenKind;
    text: string;
    value?: number | string;
    pos: number;
}

/**
 * @hidden
 */
const PUNCT: string[] = ['>>>=', '===', '!==', '>>>', '<<=', '>>=', '**', '&&', '||', '??', '==', '!=', '<=', '>=', '++', '--',
    '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', '=>', '{', '}', '(', ')', '[', ']', ';', ',', '.', '?', ':',
    '+', '-', '*', '/', '%', '=', '<', '>', '!', '&', '|', '^', '~'];

/**
 * A `/` starts a regular expression when the previous token cannot end an operand.
 *
 * @param {Token[]} out The out.
 * @returns {boolean} The computed result.
 *
 * @hidden
 */
function regexAllowed(out: Token[]): boolean {
    const prev: Token | undefined = out[out.length - 1];
    if (!prev) { return true; }
    if (prev.kind === 'num' || prev.kind === 'str' || prev.kind === 'id' || prev.kind === 'regex') { return false; }
    if (prev.kind === 'kw') { return prev.text !== 'this' && prev.text !== 'true' && prev.text !== 'false' && prev.text !== 'null'; }
    return prev.text !== ')' && prev.text !== ']' && prev.text !== '}';
}

/**
 * @hidden
 *
 * @param {string} src The src.
 * @returns {Token[]} The result.
 */
export function tokenize(src: string): Token[] {
    const out: Token[] = [];
    let i: number = 0;
    const n: number = src.length;
    while (i < n) {
        const c: string = src[i as number];
        if (/\s/.test(c)) {
            i++;
            continue;
        }
        if (c === '/' && src[i + 1] === '/') {
            while (i < n && src[i as number] !== '\n') {
                i++;
            }
            continue;
        }
        if (c === '/' && src[i + 1] === '*') {
            const end: number = src.indexOf('*/', i + 2);
            if (end < 0) {
                throw new ScriptError('Unterminated comment');
            }
            i = end + 2;
            continue;
        }
        if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
            // eslint-disable-next-line security/detect-unsafe-regex
            const m: RegExpExecArray = /^(0[xX][0-9a-fA-F]+|(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)/.exec(src.slice(i)) as RegExpExecArray;
            out.push({ kind: 'num', text: m[0], value: Number(m[0]), pos: i });
            i += m[0].length;
            continue;
        }
        if (c === '"' || c === '\'') {
            let s: string = '';
            let j: number = i + 1;
            for (; ;) {
                if (j >= n || src[j as number] === '\n') {
                    throw new ScriptError('Unterminated string');
                }
                const d: string = src[j as number];
                if (d === c) {
                    break;
                }
                if (d === '\\') {
                    const e: string = src[j + 1];
                    const map: { [k: string]: string } = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0' };
                    if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(src.substr(j + 2, 4))) {
                        s += String.fromCharCode(parseInt(src.substr(j + 2, 4), 16));
                        j += 6;
                        continue;
                    }
                    if (e === 'x' && /^[0-9a-fA-F]{2}$/.test(src.substr(j + 2, 2))) {
                        s += String.fromCharCode(parseInt(src.substr(j + 2, 2), 16));
                        j += 4;
                        continue;
                    }
                    s += Object.prototype.hasOwnProperty.call(map, e) ? map[e as string] : e;
                    j += 2;
                    continue;
                }
                s += d;
                j++;
            }
            out.push({ kind: 'str', text: src.slice(i, j + 1), value: s, pos: i });
            i = j + 1;
            continue;
        }
        if (/[A-Za-z_$]/.test(c)) {
            let j: number = i + 1;
            while (j < n && /[A-Za-z0-9_$]/.test(src[j as number])) {
                j++;
            }
            const word: string = src.slice(i, j);
            if (BLOCKED.indexOf(word) >= 0) {
                throw new ScriptError('"' + word + '" is not supported');
            }
            out.push({ kind: KEYWORDS.indexOf(word) >= 0 ? 'kw' : 'id', text: word, pos: i });
            i = j;
            continue;
        }
        if (c === '/' && regexAllowed(out)) {
            let j: number = i + 1;
            let inClass: boolean = false;
            for (; ;) {
                if (j >= n || src[j as number] === '\n') {
                    throw new ScriptError('Unterminated regular expression');
                }
                const d: string = src[j as number];
                if (d === '\\') { j += 2; continue; }
                if (d === '[') { inClass = true; } else if (d === ']') { inClass = false; } else if (d === '/' && !inClass) { break; }
                j++;
            }
            const pattern: string = src.slice(i + 1, j);
            let k: number = j + 1;
            while (k < n && /[a-z]/.test(src[k as number])) { k++; }
            out.push({ kind: 'regex', text: pattern, value: src.slice(j + 1, k), pos: i });
            i = k;
            continue;
        }
        if (c === '`') {
            throw new ScriptError('Template literals are not supported');
        }
        let matched: string = '';
        for (const p of PUNCT) {
            if (src.startsWith(p, i)) {
                matched = p;
                break;
            }
        }
        if (!matched) {
            throw new ScriptError('Unexpected character "' + c + '"');
        }
        out.push({ kind: 'punct', text: matched, pos: i });
        i += matched.length;
    }
    out.push({ kind: 'eof', text: '', pos: n });
    return out;
}

/**
 * @hidden
 */
export type Expr =
    | { t: 're'; pattern: string; flags: string }
    | { t: 'num'; v: number } | { t: 'str'; v: string } | { t: 'bool'; v: boolean } | { t: 'null' } | { t: 'this' }
    | { t: 'id'; name: string }
    | { t: 'arr'; items: Expr[] }
    | { t: 'obj'; props: { key: string; value: Expr }[] }
    | { t: 'fn'; name: string; params: string[]; body: Stmt[] }
    | { t: 'mem'; obj: Expr; prop: Expr; computed: boolean }
    | { t: 'call'; callee: Expr; args: Expr[] }
    | { t: 'new'; callee: Expr; args: Expr[] }
    | { t: 'un'; op: string; arg: Expr }
    | { t: 'upd'; op: string; prefix: boolean; arg: Expr }
    | { t: 'bin'; op: string; l: Expr; r: Expr }
    | { t: 'log'; op: string; l: Expr; r: Expr }
    | { t: 'cond'; test: Expr; a: Expr; b: Expr }
    | { t: 'asg'; op: string; target: Expr; value: Expr }
    | { t: 'seq'; items: Expr[] };

/**
 * @hidden
 */
export type Stmt =
    | { t: 'expr'; e: Expr }
    | { t: 'var'; decls: { name: string; init: Expr | null }[] }
    | { t: 'if'; test: Expr; a: Stmt; b: Stmt | null }
    | { t: 'for'; init: Stmt | null; test: Expr | null; update: Expr | null; body: Stmt }
    | { t: 'forin'; name: string; of: boolean; obj: Expr; body: Stmt }
    | { t: 'while'; test: Expr; body: Stmt }
    | { t: 'do'; test: Expr; body: Stmt }
    | { t: 'block'; body: Stmt[] }
    | { t: 'ret'; e: Expr | null }
    | { t: 'brk' } | { t: 'cont' }
    | { t: 'fn'; name: string; params: string[]; body: Stmt[] }
    | { t: 'try'; block: Stmt[]; param: string; handler: Stmt[] | null; fin: Stmt[] | null }
    | { t: 'throw'; e: Expr }
    | { t: 'switch'; disc: Expr; cases: { test: Expr | null; body: Stmt[] }[] }
    | { t: 'empty' };

/**
 * @hidden
 */
const BIN_PREC: { [op: string]: number } = {
    '??': 1, '||': 2, '&&': 3, '|': 4, '^': 5, '&': 6, '==': 7, '!=': 7, '===': 7, '!==': 7,
    '<': 8, '>': 8, '<=': 8, '>=': 8, 'instanceof': 8, 'in': 8, '<<': 9, '>>': 9, '>>>': 9,
    '+': 10, '-': 10, '*': 11, '/': 11, '%': 11
};
/**
 * @hidden
 */
const ASSIGN: string[] = ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=', '>>>='];

/**
 * @hidden
 */
class Parser {
    private p: number = 0;
    private depth: number = 0;
    private toks: Token[];
    /**
     * @private
     *
     * @param {Token[]} toks The toks.
     */
    public constructor(toks: Token[]) {
        this.toks = toks;
    }

    private get cur(): Token { return this.toks[this.p as number]; }
    private is(text: string): boolean {
        const t: Token = this.cur;
        return (t.kind === 'punct' || t.kind === 'kw') && t.text === text;
    }
    private eat(text: string): boolean {
        if (this.is(text)) {
            this.p++;
            return true;
        }
        return false;
    }
    private expect(text: string): void {
        if (!this.eat(text)) {
            throw new ScriptError('Expected "' + text + '" at position ' + this.cur.pos);
        }
    }
    private ident(): string {
        const t: Token = this.cur;
        if (t.kind !== 'id') {
            throw new ScriptError('Expected a name at position ' + t.pos);
        }
        this.p++;
        return t.text;
    }
    private enter(): void {
        if (++this.depth > 200) {
            throw new ScriptError('Script is nested too deeply');
        }
    }

    /**
     * @private
     *
     * @returns {Stmt[]} The result.
     */
    public program(): Stmt[] {
        const body: Stmt[] = [];
        while (this.cur.kind !== 'eof') {
            body.push(this.statement());
        }
        return body;
    }

    private semi(): void {
        if (!this.eat(';') && !this.is('}') && this.cur.kind !== 'eof') {
            // permit statements separated only by a line break
            const prev: Token = this.toks[this.p - 1];
            if (!prev) {
                throw new ScriptError('Expected ";"');
            }
        }
    }

    private block(): Stmt[] {
        this.expect('{');
        const body: Stmt[] = [];
        while (!this.is('}')) {
            if (this.cur.kind === 'eof') {
                throw new ScriptError('Missing "}"');
            }
            body.push(this.statement());
        }
        this.expect('}');
        return body;
    }

    private varDecl(): Stmt {
        this.p++; // var | let | const
        const decls: { name: string; init: Expr | null }[] = [];
        do {
            const name: string = this.ident();
            decls.push({ name: name, init: this.eat('=') ? this.assignment() : null });
        } while (this.eat(','));
        return { t: 'var', decls: decls };
    }

    private statement(): Stmt {
        this.enter();
        try {
            return this.statementInner();
        } finally {
            this.depth--;
        }
    }

    private statementInner(): Stmt {
        const t: Token = this.cur;
        if (t.kind === 'punct') {
            if (t.text === '{') { return { t: 'block', body: this.block() }; }
            if (t.text === ';') { this.p++; return { t: 'empty' }; }
        }
        if (t.kind === 'kw') {
            switch (t.text) {
            case 'var': case 'let': case 'const': {
                const d: Stmt = this.varDecl();
                this.semi();
                return d;
            }
            case 'function': {
                this.p++;
                const name: string = this.ident();
                const f: Expr = this.functionRest(name);
                return { t: 'fn', name: name, params: (f as { params: string[] }).params, body: (f as { body: Stmt[] }).body };
            }
            case 'if': {
                this.p++;
                this.expect('(');
                const test: Expr = this.expression();
                this.expect(')');
                const a: Stmt = this.statement();
                return { t: 'if', test: test, a: a, b: this.eat('else') ? this.statement() : null };
            }
            case 'while': {
                this.p++;
                this.expect('(');
                const test: Expr = this.expression();
                this.expect(')');
                return { t: 'while', test: test, body: this.statement() };
            }
            case 'do': {
                this.p++;
                const body: Stmt = this.statement();
                this.expect('while');
                this.expect('(');
                const test: Expr = this.expression();
                this.expect(')');
                this.eat(';');
                return { t: 'do', test: test, body: body };
            }
            case 'for': return this.forStatement();
            case 'return': {
                this.p++;
                const e: Expr | null = (this.is(';') || this.is('}') || this.cur.kind === 'eof') ? null : this.expression();
                this.semi();
                return { t: 'ret', e: e };
            }
            case 'break': this.p++; this.semi(); return { t: 'brk' };
            case 'continue': this.p++; this.semi(); return { t: 'cont' };
            case 'throw': {
                this.p++;
                const e: Expr = this.expression();
                this.semi();
                return { t: 'throw', e: e };
            }
            case 'try': {
                this.p++;
                const block: Stmt[] = this.block();
                let param: string = '';
                let handler: Stmt[] | null = null;
                let fin: Stmt[] | null = null;
                if (this.eat('catch')) {
                    if (this.eat('(')) {
                        param = this.ident();
                        this.expect(')');
                    }
                    handler = this.block();
                }
                if (this.eat('finally')) {
                    fin = this.block();
                }
                if (!handler && !fin) {
                    throw new ScriptError('"try" needs "catch" or "finally"');
                }
                return { t: 'try', block: block, param: param, handler: handler, fin: fin };
            }
            case 'switch': {
                this.p++;
                this.expect('(');
                const disc: Expr = this.expression();
                this.expect(')');
                this.expect('{');
                const cases: { test: Expr | null; body: Stmt[] }[] = [];
                while (!this.eat('}')) {
                    let test: Expr | null = null;
                    if (this.eat('case')) {
                        test = this.expression();
                    } else {
                        this.expect('default');
                    }
                    this.expect(':');
                    const body: Stmt[] = [];
                    while (!this.is('case') && !this.is('default') && !this.is('}')) {
                        body.push(this.statement());
                    }
                    cases.push({ test: test, body: body });
                }
                return { t: 'switch', disc: disc, cases: cases };
            }
            default: break;
            }
        }
        const e: Expr = this.expression();
        this.semi();
        return { t: 'expr', e: e };
    }

    private forStatement(): Stmt {
        this.p++;
        this.expect('(');
        let init: Stmt | null = null;
        if (this.is('var') || this.is('let') || this.is('const')) {
            const save: number = this.p;
            this.p++;
            const name: string = this.cur.kind === 'id' ? this.cur.text : '';
            if (name) {
                this.p++;
                if (this.is('in') || this.is('of')) {
                    const of: boolean = this.cur.text === 'of';
                    this.p++;
                    const obj: Expr = this.expression();
                    this.expect(')');
                    return { t: 'forin', name: name, of: of, obj: obj, body: this.statement() };
                }
            }
            this.p = save;
            init = this.varDecl();
        } else if (!this.is(';')) {
            init = { t: 'expr', e: this.expression() };
        }
        this.expect(';');
        const test: Expr | null = this.is(';') ? null : this.expression();
        this.expect(';');
        const update: Expr | null = this.is(')') ? null : this.expression();
        this.expect(')');
        return { t: 'for', init: init, test: test, update: update, body: this.statement() };
    }

    private functionRest(name: string): Expr {
        this.expect('(');
        const params: string[] = [];
        if (!this.is(')')) {
            do {
                params.push(this.ident());
            } while (this.eat(','));
        }
        this.expect(')');
        return { t: 'fn', name: name, params: params, body: this.block() };
    }

    /**
     * @private
     *
     * @returns {Expr} The result.
     */
    public expression(): Expr {
        const first: Expr = this.assignment();
        if (this.is(',')) {
            const items: Expr[] = [first];
            while (this.eat(',')) {
                items.push(this.assignment());
            }
            return { t: 'seq', items: items };
        }
        return first;
    }

    private assignment(): Expr {
        this.enter();
        try {
            const l: Expr = this.conditional();
            const t: Token = this.cur;
            if (t.kind === 'punct' && ASSIGN.indexOf(t.text) >= 0) {
                if (l.t !== 'id' && l.t !== 'mem') {
                    throw new ScriptError('Invalid assignment target');
                }
                this.p++;
                return { t: 'asg', op: t.text, target: l, value: this.assignment() };
            }
            return l;
        } finally {
            this.depth--;
        }
    }

    private conditional(): Expr {
        const test: Expr = this.binary(1);
        if (this.eat('?')) {
            const a: Expr = this.assignment();
            this.expect(':');
            return { t: 'cond', test: test, a: a, b: this.assignment() };
        }
        return test;
    }

    private binary(minPrec: number): Expr {
        let l: Expr = this.unary();
        for (; ;) {
            const t: Token = this.cur;
            const op: string = t.text;
            const isOp: boolean = (t.kind === 'punct' || (t.kind === 'kw' && (op === 'instanceof' || op === 'in'))) &&
                Object.prototype.hasOwnProperty.call(BIN_PREC, op);
            if (!isOp || BIN_PREC[op as string] < minPrec) {
                return l;
            }
            this.p++;
            const r: Expr = this.binary(BIN_PREC[op as string] + 1);
            l = (op === '&&' || op === '||' || op === '??') ? { t: 'log', op: op, l: l, r: r } : { t: 'bin', op: op, l: l, r: r };
        }
    }

    private unary(): Expr {
        const t: Token = this.cur;
        if ((t.kind === 'punct' && (t.text === '!' || t.text === '-' || t.text === '+' || t.text === '~')) ||
            (t.kind === 'kw' && (t.text === 'typeof' || t.text === 'void'))) {
            this.p++;
            return { t: 'un', op: t.text, arg: this.unary() };
        }
        if (t.kind === 'punct' && (t.text === '++' || t.text === '--')) {
            this.p++;
            const arg: Expr = this.unary();
            if (arg.t !== 'id' && arg.t !== 'mem') {
                throw new ScriptError('Invalid increment target');
            }
            return { t: 'upd', op: t.text, prefix: true, arg: arg };
        }
        const e: Expr = this.postfix();
        const n: Token = this.cur;
        if (n.kind === 'punct' && (n.text === '++' || n.text === '--') && (e.t === 'id' || e.t === 'mem')) {
            this.p++;
            return { t: 'upd', op: n.text, prefix: false, arg: e };
        }
        return e;
    }

    private args(): Expr[] {
        const a: Expr[] = [];
        if (!this.is(')')) {
            do {
                a.push(this.assignment());
            } while (this.eat(','));
        }
        this.expect(')');
        return a;
    }

    private postfix(): Expr {
        let e: Expr;
        if (this.eat('new')) {
            const callee: Expr = this.memberOnly();
            e = { t: 'new', callee: callee, args: this.eat('(') ? this.args() : [] };
        } else {
            e = this.primary();
        }
        for (; ;) {
            if (this.eat('.')) {
                const t: Token = this.cur;
                if (t.kind !== 'id' && t.kind !== 'kw') {
                    throw new ScriptError('Expected a property name');
                }
                this.p++;
                e = { t: 'mem', obj: e, prop: { t: 'str', v: t.text }, computed: false };
            } else if (this.eat('[')) {
                const prop: Expr = this.expression();
                this.expect(']');
                e = { t: 'mem', obj: e, prop: prop, computed: true };
            } else if (this.eat('(')) {
                e = { t: 'call', callee: e, args: this.args() };
            } else {
                return e;
            }
        }
    }

    private memberOnly(): Expr {
        let e: Expr = this.primary();
        while (this.is('.')) {
            this.p++;
            e = { t: 'mem', obj: e, prop: { t: 'str', v: this.ident() }, computed: false };
        }
        return e;
    }

    private primary(): Expr {
        const t: Token = this.cur;
        this.p++;
        switch (t.kind) {
        case 'num': return { t: 'num', v: t.value as number };
        case 'str': return { t: 'str', v: t.value as string };
        case 'regex': return { t: 're', pattern: t.text, flags: t.value as string };
        case 'id': return { t: 'id', name: t.text };
        case 'kw':
            if (t.text === 'true') { return { t: 'bool', v: true }; }
            if (t.text === 'false') { return { t: 'bool', v: false }; }
            if (t.text === 'null') { return { t: 'null' }; }
            if (t.text === 'this') { return { t: 'this' }; }
            if (t.text === 'function') {
                const name: string = this.cur.kind === 'id' ? this.ident() : '';
                return this.functionRest(name);
            }
            break;
        case 'punct':
            if (t.text === '(') {
                const e: Expr = this.expression();
                this.expect(')');
                return e;
            }
            if (t.text === '[') {
                const items: Expr[] = [];
                while (!this.is(']')) {
                    items.push(this.assignment());
                    if (!this.eat(',')) {
                        break;
                    }
                }
                this.expect(']');
                return { t: 'arr', items: items };
            }
            if (t.text === '{') {
                const props: { key: string; value: Expr }[] = [];
                while (!this.is('}')) {
                    const k: Token = this.cur;
                    if (k.kind !== 'id' && k.kind !== 'str' && k.kind !== 'num' && k.kind !== 'kw') {
                        throw new ScriptError('Invalid object key');
                    }
                    this.p++;
                    this.expect(':');
                    props.push({ key: k.kind === 'str' ? k.value as string : k.text, value: this.assignment() });
                    if (!this.eat(',')) {
                        break;
                    }
                }
                this.expect('}');
                return { t: 'obj', props: props };
            }
            break;
        default: break;
        }
        throw new ScriptError('Unexpected "' + (t.text || 'end of script') + '" at position ' + t.pos);
    }
}

/**
 * @hidden
 *
 * @param {string} src The src.
 * @returns {Stmt[]} The result.
 */
export function parseProgram(src: string): Stmt[] {
    return new Parser(tokenize(src)).program();
}

/**
 * Parses a single expression (used by notation checks).
 *
 * @param {string} src The src.
 * @returns {Expr} The computed result.
 *
 * @hidden
 */
export function parseExpression(src: string): Expr {
    const p: Parser = new Parser(tokenize(src));
    return p.expression();
}

/**
 * Limits that bound every script.
 *
 * @private
 */
export interface ScriptLimits {
    maxScriptBytes: number;
    maxSteps: number;
    maxCallDepth: number;
    maxStringLength: number;
    maxArrayLength: number;
    maxMillisecondsPerScript: number;
}

/**
 * Default limits for one calculation script.
 *
 * @private
 */
export const DEFAULT_LIMITS: ScriptLimits = {
    maxScriptBytes: 256 * 1024,
    maxSteps: 1000000,
    maxCallDepth: 64,
    maxStringLength: 1024 * 1024,
    maxArrayLength: 100000,
    maxMillisecondsPerScript: 250
};


/**
 * @hidden
 */
export type Value = number | string | boolean | null | undefined | ValueArray | PlainObject | Callable | HostObject;
/**
 * @hidden
 */
// eslint-disable-next-line @typescript-eslint/no-empty-interface
export interface ValueArray extends Array<Value> { }
/**
 * @hidden
 */
export interface PlainObject { [key: string]: Value }

/**
 * Objects that the host exposes to scripts (`this`, `event`, fields, `app`, ...).
 *
 * @hidden
 */
export interface HostObject {
    readonly hostName: string;
    getProperty(name: string): Value;
    setProperty(name: string, value: Value): void;
}

/**
 * @hidden
 */
export class Callable {
    /**
     * @private
     */
    public readonly name: string;
    /**
     * @private
     */
    public readonly native: ((args: Value[]) => Value) | null;
    /**
     * @private
     */
    public readonly params: string[];
    /**
     * @private
     */
    public readonly body: Stmt[];
    /**
     * @private
     */
    public readonly closure: Scope | null;
    /**
     * @private
     *
     * @param {string} name The name.
     * @param {Function} native The native.
     * @param {string[]} params The params.
     * @param {Stmt[]} body The body.
     * @param {Scope | null} closure The closure.
     */
    public constructor(
        name: string,
        native: ((args: Value[]) => Value) | null,
        params: string[] = [],
        body: Stmt[] = [],
        closure: Scope | null = null
    ) {
        this.name = name;
        this.native = native;
        this.params = params;
        this.body = body;
        this.closure = closure;
    }
}

/**
 * @hidden
 */
export class Scope {
    private vars: { [name: string]: Value } = Object.create(null) as { [name: string]: Value };
    /**
     * @private
     */
    public readonly parent: Scope | null;
    /**
     * @private
     *
     * @param {Scope | null} parent The parent.
     */
    public constructor(parent: Scope | null) {
        this.parent = parent;
    }
    /**
     * @private
     *
     * @param {string} name The name.
     * @returns {boolean} The result.
     */
    public has(name: string): boolean {
        return Object.prototype.hasOwnProperty.call(this.vars, name);
    }
    /**
     * @private
     *
     * @param {string} name The name.
     * @returns {Scope | null} The result.
     */
    public lookup(name: string): Scope | null {
        if (this.has(name)) { return this; }
        return this.parent ? this.parent.lookup(name) : null;
    }
    /**
     * @private
     *
     * @param {string} name The name.
     * @returns {Value} The value.
     */
    public get(name: string): Value {
        return this.vars[name as string];
    }
    /**
     * @private
     *
     * @param {string} name The name.
     * @param {Value} v The v.
     * @returns {void}
     */
    public declare(name: string, v: Value): void {
        this.vars[name as string] = v;
    }
    /**
     * @private
     *
     * @param {string} name The name.
     * @param {Value} v The v.
     * @returns {void}
     */
    public set(name: string, v: Value): void {
        this.vars[name as string] = v;
    }
}

/**
 * @hidden
 */
const BLOCKED_KEYS: string[] = ['constructor', '__proto__', 'prototype', '__defineGetter__', '__defineSetter__',
    '__lookupGetter__', '__lookupSetter__'];

/**
 * @hidden
 */
const NORMAL: number = 0;
/**
 * @hidden
 */
const BREAK: number = 1;
/**
 * @hidden
 */
const CONTINUE: number = 2;
/**
 * @hidden
 */
const RETURN: number = 3;

/**
 * @hidden
 *
 * @param {Value} v The v.
 * @returns {boolean} The result.
 */
function isHost(v: Value): v is HostObject {
    return typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Callable) &&
        typeof (v as HostObject).getProperty === 'function';
}

/**
 * @hidden
 *
 * @param {Value} v The v.
 * @returns {boolean} The result.
 */
function isPlain(v: Value): v is PlainObject {
    return typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Callable) && !isHost(v);
}

/**
 * @hidden
 */
export class Interpreter {
    private steps: number = 0;
    private depth: number = 0;
    private started: number = 0;
    private retVal: Value = undefined;
    private thisValue: Value = undefined;
    /**
     * @private
     */
    public readonly globals: Scope = new Scope(null);

    private limits: ScriptLimits;

    /**
     * @private
     *
     * @param {ScriptLimits} limits The limits.
     * @param {Value} thisValue The thisValue.
     */
    public constructor(limits: ScriptLimits, thisValue: Value) {
        this.limits = limits;
        this.thisValue = thisValue;
        this.installBuiltins();
    }

    /**
     * @private
     *
     * @param {string} name The name.
     * @param {Value} value The value.
     * @returns {void} The result.
     */
    public defineGlobal(name: string, value: Value): void {
        this.globals.declare(name, value);
    }

    /**
     * @private
     *
     * @param {string} name The name.
     * @param {Function} fn The fn.
     * @returns {Callable} The result.
     */
    public native(name: string, fn: (args: Value[]) => Value): Callable {
        return new Callable(name, fn);
    }

    /**
     * Parses and runs a script. Throws ScriptError for any failure.
     *
     * @param {string} source The source.
     * @returns {Value} The computed result.
     *
     * @private
     */
    public run(source: string): Value {
        if (source.length > this.limits.maxScriptBytes) {
            throw new ScriptError('Script is too large');
        }
        const program: Stmt[] = parseProgram(source);
        this.steps = 0;
        this.depth = 0;
        this.started = Date.now();
        try {
            this.hoist(program, this.globals);
            this.execList(program, this.globals);
        } catch (e) {
            if (e instanceof ScriptError) { throw e; }
            if (e instanceof RangeError) { throw new ScriptError('Script is nested too deeply'); }
            if (e instanceof ThrownValue) { throw new ScriptError('Uncaught exception: ' + this.str(e.value)); }
            throw new ScriptError('Script failed: ' + (e instanceof Error ? e.message : 'unknown error'));
        }
        return undefined;
    }

    private tick(): void {
        if (++this.steps > this.limits.maxSteps) {
            throw new ScriptError('Script exceeded the step limit');
        }
        if ((this.steps & 1023) === 0 && Date.now() - this.started > this.limits.maxMillisecondsPerScript) {
            throw new ScriptError('Script exceeded the time limit');
        }
    }

    private hoist(list: Stmt[], scope: Scope): void {
        for (const s of list) {
            if (s.t === 'fn') {
                scope.declare(s.name, new Callable(s.name, null, s.params, s.body, scope));
            }
        }
    }

    private execList(list: Stmt[], scope: Scope): number {
        for (const s of list) {
            const c: number = this.exec(s, scope);
            if (c !== NORMAL) { return c; }
        }
        return NORMAL;
    }

    private exec(s: Stmt, scope: Scope): number {
        this.tick();
        switch (s.t) {
        case 'expr': this.eval(s.e, scope); return NORMAL;
        case 'var':
            for (const d of s.decls) {
                scope.declare(d.name, d.init ? this.eval(d.init, scope) : undefined);
            }
            return NORMAL;
        case 'fn': return NORMAL;
        case 'empty': return NORMAL;
        case 'block': return this.execList(s.body, scope);
        case 'if':
            if (this.truthy(this.eval(s.test, scope))) { return this.exec(s.a, scope); }
            return s.b ? this.exec(s.b, scope) : NORMAL;
        case 'for': {
            if (s.init) { this.exec(s.init, scope); }
            while (!s.test || this.truthy(this.eval(s.test, scope))) {
                this.tick();
                const c: number = this.exec(s.body, scope);
                if (c === BREAK) { break; }
                if (c === RETURN) { return c; }
                if (s.update) { this.eval(s.update, scope); }
            }
            return NORMAL;
        }
        case 'forin': {
            const o: Value = this.eval(s.obj, scope);
            let items: Value[] = [];
            if (Array.isArray(o)) {
                items = s.of ? o.slice() : o.map((_v: Value, i: number) => String(i));
            } else if (isPlain(o) && !s.of) {
                items = Object.keys(o);
            } else if (typeof o === 'string' && s.of) {
                items = o.split('');
            }
            for (const it of items) {
                this.tick();
                scope.declare(s.name, it);
                const c: number = this.exec(s.body, scope);
                if (c === BREAK) { break; }
                if (c === RETURN) { return c; }
            }
            return NORMAL;
        }
        case 'while':
            while (this.truthy(this.eval(s.test, scope))) {
                this.tick();
                const c: number = this.exec(s.body, scope);
                if (c === BREAK) { break; }
                if (c === RETURN) { return c; }
            }
            return NORMAL;
        case 'do':
            do {
                this.tick();
                const c: number = this.exec(s.body, scope);
                if (c === BREAK) { break; }
                if (c === RETURN) { return c; }
            } while (this.truthy(this.eval(s.test, scope)));
            return NORMAL;
        case 'ret': this.retVal = s.e ? this.eval(s.e, scope) : undefined; return RETURN;
        case 'brk': return BREAK;
        case 'cont': return CONTINUE;
        case 'throw': throw new ThrownValue(this.eval(s.e, scope));
        case 'try': return this.execTry(s, scope);
        case 'switch': {
            const d: Value = this.eval(s.disc, scope);
            let hit: number = -1;
            for (let i: number = 0; i < s.cases.length; i++) {
                const t: Expr | null = s.cases[i as number].test;
                if (t && this.eval(t, scope) === d) { hit = i; break; }
            }
            if (hit < 0) {
                hit = s.cases.findIndex((c: { test: Expr | null }) => c.test === null);
            }
            if (hit < 0) { return NORMAL; }
            for (let i: number = hit; i < s.cases.length; i++) {
                const c: number = this.execList(s.cases[i as number].body, scope);
                if (c === BREAK) { break; }
                if (c !== NORMAL) { return c; }
            }
            return NORMAL;
        }
        default: return NORMAL;
        }
    }

    private execTry(s: { block: Stmt[]; param: string; handler: Stmt[] | null; fin: Stmt[] | null }, scope: Scope): number {
        let result: number = NORMAL;
        try {
            result = this.execList(s.block, new Scope(scope));
        } catch (e) {
            if (!s.handler || (e instanceof ScriptError && /limit|too deeply|too large/.test(e.message))) {
                if (s.fin) { this.execList(s.fin, new Scope(scope)); }
                throw e;
            }
            const inner: Scope = new Scope(scope);
            if (s.param) {
                inner.declare(s.param, e instanceof ThrownValue ? e.value : (e instanceof Error ? e.message : 'error'));
            }
            try {
                result = this.execList(s.handler, inner);
            } finally {
                if (s.fin) { this.execList(s.fin, new Scope(scope)); }
            }
            return result;
        }
        if (s.fin) {
            const saved: Value = this.retVal;
            this.execList(s.fin, new Scope(scope));
            this.retVal = saved;
        }
        return result;
    }

    private truthy(v: Value): boolean {
        return !!v;
    }

    /**
     * @private
     *
     * @param {Value} v The v.
     * @returns {string} The result.
     */
    public str(v: Value): string {
        if (typeof v === 'string') { return v; }
        if (Array.isArray(v)) { return v.map((x: Value) => (x === null || x === undefined) ? '' : this.str(x)).join(','); }
        if (v instanceof Callable) { return 'function ' + v.name + '() {}'; }
        if (isHost(v)) { return '[object ' + v.hostName + ']'; }
        if (v !== null && typeof v === 'object') { return '[object Object]'; }
        return String(v);
    }

    private num(v: Value): number {
        if (typeof v === 'number') { return v; }
        if (typeof v === 'object' && v !== null) { return Number(this.str(v)); }
        return Number(v);
    }

    private checkStr(s: string): string {
        if (s.length > this.limits.maxStringLength) {
            throw new ScriptError('String is too long');
        }
        return s;
    }

    private eval(e: Expr, scope: Scope): Value {
        this.tick();
        switch (e.t) {
        case 'num': case 'str': case 'bool': return e.v;
        case 're': return new RegExpHost(e.pattern, e.flags);
        case 'null': return null;
        case 'this': return this.thisValue;
        case 'id': {
            const s: Scope | null = scope.lookup(e.name);
            if (s) { return s.get(e.name); }
            if (e.name === 'undefined') { return undefined; }
            if (e.name === 'NaN') { return NaN; }
            if (e.name === 'Infinity') { return Infinity; }
            throw new ScriptError('"' + e.name + '" is not defined');
        }
        case 'arr': {
            if (e.items.length > this.limits.maxArrayLength) { throw new ScriptError('Array is too long'); }
            return e.items.map((i: Expr) => this.eval(i, scope));
        }
        case 'obj': {
            const o: PlainObject = Object.create(null) as PlainObject;
            for (const p of e.props) {
                if (BLOCKED_KEYS.indexOf(p.key) >= 0) { throw new ScriptError('"' + p.key + '" is not supported'); }
                o[p.key] = this.eval(p.value, scope);
            }
            return o;
        }
        case 'fn': return new Callable(e.name, null, e.params, e.body, scope);
        case 'mem': return this.getMember(this.eval(e.obj, scope), this.key(e, scope));
        case 'call': return this.evalCall(e, scope);
        case 'new': return this.evalNew(e, scope);
        case 'un': return this.evalUnary(e, scope);
        case 'upd': {
            const old: number = this.num(this.eval(e.arg, scope));
            const nv: number = e.op === '++' ? old + 1 : old - 1;
            this.assign(e.arg, nv, scope);
            return e.prefix ? nv : old;
        }
        case 'bin': return this.binary(e.op, this.eval(e.l, scope), this.eval(e.r, scope));
        case 'log': {
            const l: Value = this.eval(e.l, scope);
            if (e.op === '&&') { return this.truthy(l) ? this.eval(e.r, scope) : l; }
            if (e.op === '||') { return this.truthy(l) ? l : this.eval(e.r, scope); }
            return (l === null || l === undefined) ? this.eval(e.r, scope) : l;
        }
        case 'cond': return this.truthy(this.eval(e.test, scope)) ? this.eval(e.a, scope) : this.eval(e.b, scope);
        case 'asg': {
            let v: Value;
            if (e.op === '=') {
                v = this.eval(e.value, scope);
            } else {
                v = this.binary(e.op.slice(0, -1), this.eval(e.target, scope), this.eval(e.value, scope));
            }
            this.assign(e.target, v, scope);
            return v;
        }
        case 'seq': {
            let v: Value;
            for (const i of e.items) { v = this.eval(i, scope); }
            return v;
        }
        default: throw new ScriptError('Unsupported expression');
        }
    }

    private key(e: { prop: Expr; computed: boolean }, scope: Scope): string {
        if (!e.computed && e.prop.t === 'str') { return e.prop.v; }
        const k: Value = this.eval(e.prop, scope);
        return typeof k === 'number' ? String(k) : this.str(k);
    }

    private assign(target: Expr, v: Value, scope: Scope): void {
        if (target.t === 'id') {
            const s: Scope | null = scope.lookup(target.name);
            (s || this.globals).set(target.name, v);
            return;
        }
        if (target.t === 'mem') {
            const obj: Value = this.eval(target.obj, scope);
            const k: string = this.key(target, scope);
            if (BLOCKED_KEYS.indexOf(k) >= 0) { throw new ScriptError('"' + k + '" is not supported'); }
            if (Array.isArray(obj)) {
                const idx: number = Number(k);
                if (Number.isInteger(idx) && idx >= 0 && idx < this.limits.maxArrayLength) { obj[idx as number] = v; return; }
                if (k === 'length') { obj.length = Math.min(this.num(v), this.limits.maxArrayLength); return; }
                throw new ScriptError('Cannot set array property "' + k + '"');
            }
            if (isHost(obj)) { obj.setProperty(k, v); return; }
            if (isPlain(obj)) { obj[k as string] = v; return; }
            throw new ScriptError('Cannot set property "' + k + '"');
        }
        throw new ScriptError('Invalid assignment');
    }

    private evalUnary(e: { op: string; arg: Expr }, scope: Scope): Value {
        if (e.op === 'typeof') {
            if (e.arg.t === 'id' && !scope.lookup(e.arg.name)) { return 'undefined'; }
            const v: Value = this.eval(e.arg, scope);
            if (v instanceof Callable) { return 'function'; }
            return v === null ? 'object' : typeof v === 'object' ? 'object' : typeof v;
        }
        const v: Value = this.eval(e.arg, scope);
        switch (e.op) {
        case '!': return !this.truthy(v);
        case '-': return -this.num(v);
        case '+': return this.num(v);
        case '~': return ~this.num(v);
        default: return undefined;
        }
    }

    private binary(op: string, a: Value, b: Value): Value {
        switch (op) {
        case '+': {
            const pa: Value = (typeof a === 'object' && a !== null) ? this.str(a) : a;
            const pb: Value = (typeof b === 'object' && b !== null) ? this.str(b) : b;
            if (typeof pa === 'string' || typeof pb === 'string') {
                return this.checkStr(this.str(pa) + this.str(pb));
            }
            return (pa as number) + (pb as number);
        }
        case '-': return this.num(a) - this.num(b);
        case '*': return this.num(a) * this.num(b);
        case '/': return this.num(a) / this.num(b);
        case '%': return this.num(a) % this.num(b);
        case '&': return this.num(a) & this.num(b);
        case '|': return this.num(a) | this.num(b);
        case '^': return this.num(a) ^ this.num(b);
        case '<<': return this.num(a) << this.num(b);
        case '>>': return this.num(a) >> this.num(b);
        case '>>>': return this.num(a) >>> this.num(b);
        case '===': return a === b;
        case '!==': return a !== b;
        case '==': return this.looseEq(a, b);
        case '!=': return !this.looseEq(a, b);
        case '<': case '>': case '<=': case '>=': {
            const both: boolean = typeof a === 'string' && typeof b === 'string';
            const x: string | number = both ? a as string : this.num(a);
            const y: string | number = both ? b as string : this.num(b);
            if (op === '<') { return x < y; }
            if (op === '>') { return x > y; }
            if (op === '<=') { return x <= y; }
            return x >= y;
        }
        case 'in': {
            if (isPlain(b)) { return Object.prototype.hasOwnProperty.call(b, this.str(a)); }
            if (Array.isArray(b)) { return Number(a) >= 0 && Number(a) < b.length; }
            throw new ScriptError('Invalid use of "in"');
        }
        default: throw new ScriptError('Operator "' + op + '" is not supported');
        }
    }

    private looseEq(a: Value, b: Value): boolean {
        if ((a === null || a === undefined) && (b === null || b === undefined)) { return true; }
        if (a === null || a === undefined || b === null || b === undefined) { return false; }
        if (typeof a === typeof b) { return a === b; }
        if (typeof a === 'object' || typeof b === 'object') { return this.str(a) === this.str(b); }
        return this.num(a) === this.num(b);
    }

    private evalNew(e: { callee: Expr; args: Expr[] }, scope: Scope): Value {
        const c: Value = this.eval(e.callee, scope);
        const args: Value[] = e.args.map((a: Expr) => this.eval(a, scope));
        if (c instanceof Callable && c.native && (c.name === 'Array' || c.name === 'Date' || c.name === 'RegExp')) {
            if (c.name === 'Date') { return new DateHost(args.map((a: Value) => this.num(a))); }
            if (c.name === 'RegExp') { return new RegExpHost(this.str(args[0]), args.length > 1 ? this.str(args[1]) : ''); }
            return c.native(args);
        }
        throw new ScriptError('"new" is only supported for Array, Date and RegExp');
    }

    private evalCall(e: { callee: Expr; args: Expr[] }, scope: Scope): Value {
        let fn: Value;
        let self: Value;
        if (e.callee.t === 'mem') {
            self = this.eval(e.callee.obj, scope);
            fn = this.getMember(self, this.key(e.callee, scope));
        } else {
            fn = this.eval(e.callee, scope);
        }
        const args: Value[] = e.args.map((a: Expr) => this.eval(a, scope));
        return this.invoke(fn, args);
    }

    private invoke(fn: Value, args: Value[]): Value {
        if (!(fn instanceof Callable)) {
            throw new ScriptError('Value is not a function');
        }
        if (fn.native) { return fn.native(args); }
        if (++this.depth > this.limits.maxCallDepth) {
            throw new ScriptError('Script exceeded the call depth limit');
        }
        try {
            const local: Scope = new Scope(fn.closure);
            fn.params.forEach((p: string, i: number) => local.declare(p, args[i as number]));
            this.hoist(fn.body, local);
            this.retVal = undefined;
            const c: number = this.execList(fn.body, local);
            const r: Value = c === RETURN ? this.retVal : undefined;
            this.retVal = undefined;
            return r;
        } finally {
            this.depth--;
        }
    }

    private bound(name: string, fn: (args: Value[]) => Value): Callable {
        return new Callable(name, fn);
    }

    private getMember(obj: Value, key: string): Value {
        if (BLOCKED_KEYS.indexOf(key) >= 0) { throw new ScriptError('"' + key + '" is not supported'); }
        if (obj === null || obj === undefined) {
            throw new ScriptError('Cannot read property "' + key + '" of ' + String(obj));
        }
        if (isHost(obj)) { return obj.getProperty(key); }
        if (typeof obj === 'string') { return this.stringMember(obj, key); }
        if (typeof obj === 'number') { return this.numberMember(obj, key); }
        if (Array.isArray(obj)) { return this.arrayMember(obj, key); }
        if (isPlain(obj)) {
            return Object.prototype.hasOwnProperty.call(obj, key) ? obj[key as string] : undefined;
        }
        if (obj instanceof Callable && obj.name === 'Date' && key === 'UTC') {
            return this.bound(key, (a: Value[]) => Date.UTC(
                this.num(a[0]), this.num(a[1]) || 0, a.length > 2 ? this.num(a[2]) : 1,
                this.num(a[3]) || 0, this.num(a[4]) || 0, this.num(a[5]) || 0, this.num(a[6]) || 0));
        }
        return undefined;
    }

    /**
     * Regular expressions only run on bounded input so a pattern cannot stall the page.
     *
     * @param {Value} v The v.
     * @param {string} input The input.
     * @returns {RegExp} The computed result.
     */
    private safeRegExp(v: Value, input: string): RegExp {
        if (!(v instanceof RegExpHost)) { throw new ScriptError('A regular expression is expected'); }
        if (input.length > 20000) { throw new ScriptError('Text is too long for a regular expression'); }
        return v.re;
    }

    private numberMember(n: number, key: string): Value {
        if (key === 'toFixed') {
            return this.bound(key, (a: Value[]) => n.toFixed(Math.max(0, Math.min(20, this.num(a[0]) || 0))));
        }
        if (key === 'toString') { return this.bound(key, (a: Value[]) => n.toString(a.length ? Math.max(2, Math.min(36, this.num(a[0]))) : 10)); }
        if (key === 'toPrecision') { return this.bound(key, (a: Value[]) => n.toPrecision(Math.max(1, Math.min(21, this.num(a[0]) || 1)))); }
        return undefined;
    }

    private stringMember(s: string, key: string): Value {
        const idx: number = /^\d+$/.test(key) ? Number(key) : -1;
        if (idx >= 0) { return idx < s.length ? s.charAt(idx) : undefined; }
        switch (key) {
        case 'length': return s.length;
        case 'charAt': return this.bound(key, (a: Value[]) => s.charAt(this.num(a[0]) || 0));
        case 'charCodeAt': return this.bound(key, (a: Value[]) => s.charCodeAt(this.num(a[0]) || 0));
        case 'indexOf': return this.bound(key, (a: Value[]) => s.indexOf(this.str(a[0]), this.num(a[1]) || 0));
        case 'lastIndexOf': return this.bound(key, (a: Value[]) => s.lastIndexOf(this.str(a[0])));
        case 'substring': return this.bound(key, (a: Value[]) => s.substring(this.num(a[0]) || 0, a.length > 1 ? this.num(a[1]) : undefined));
        case 'substr': return this.bound(key, (a: Value[]) => s.substr(this.num(a[0]) || 0, a.length > 1 ? this.num(a[1]) : undefined));
        case 'slice': return this.bound(key, (a: Value[]) => s.slice(this.num(a[0]) || 0, a.length > 1 ? this.num(a[1]) : undefined));
        case 'toUpperCase': return this.bound(key, () => s.toUpperCase());
        case 'toLowerCase': return this.bound(key, () => s.toLowerCase());
        case 'trim': return this.bound(key, () => s.trim());
        case 'concat': return this.bound(key, (a: Value[]) => this.checkStr(s + a.map((x: Value) => this.str(x)).join('')));
        case 'split': return this.bound(key, (a: Value[]) => (a[0] instanceof RegExpHost ? s.split(this.safeRegExp(a[0], s)) : s.split(this.str(a[0]))).slice(0, this.limits.maxArrayLength));
        case 'replace': return this.bound(key, (a: Value[]) => {
            const repl: Value = a[1];
            const fn: (...m: string[]) => string = (...m: string[]): string =>
                repl instanceof Callable ? this.str(this.invoke(repl, m.filter((x: string | number) => typeof x === 'string'))) : this.str(repl);
            if (a[0] instanceof RegExpHost) {
                return this.checkStr(repl instanceof Callable ? s.replace(this.safeRegExp(a[0], s), fn) :
                    s.replace(this.safeRegExp(a[0], s), this.str(repl)));
            }
            return s.replace(this.str(a[0]), fn);
        });
        case 'match': return this.bound(key, (a: Value[]) => {
            const m: RegExpMatchArray | null = s.match(this.safeRegExp(a[0], s));
            return m ? Array.prototype.slice.call(m) as Value[] : null;
        });
        case 'search': return this.bound(key, (a: Value[]) => s.search(this.safeRegExp(a[0], s)));
        case 'includes': return this.bound(key, (a: Value[]) => s.indexOf(this.str(a[0])) >= 0);
        case 'startsWith': return this.bound(key, (a: Value[]) => s.indexOf(this.str(a[0])) === 0);
        case 'endsWith': return this.bound(key, (a: Value[]) => { const t: string = this.str(a[0]); return s.length >= t.length && s.lastIndexOf(t) === s.length - t.length; });
        case 'repeat': return this.bound(key, (a: Value[]) => {
            const times: number = this.num(a[0]) || 0;
            if (times < 0 || s.length * times > this.limits.maxStringLength) { throw new ScriptError('String is too long'); }
            return s.repeat(times);
        });
        case 'toLocaleUpperCase': return this.bound(key, () => s.toUpperCase());
        case 'toLocaleLowerCase': return this.bound(key, () => s.toLowerCase());
        case 'toString': return this.bound(key, () => s);
        default: return undefined;
        }
    }

    private arrayMember(arr: Value[], key: string): Value {
        const idx: number = /^\d+$/.test(key) ? Number(key) : -1;
        if (idx >= 0) { return arr[idx as number]; }
        switch (key) {
        case 'length': return arr.length;
        case 'push': return this.bound(key, (a: Value[]) => {
            if (arr.length + a.length > this.limits.maxArrayLength) { throw new ScriptError('Array is too long'); }
            return arr.push(...a);
        });
        case 'pop': return this.bound(key, () => arr.pop());
        case 'shift': return this.bound(key, () => arr.shift());
        case 'unshift': return this.bound(key, (a: Value[]) => arr.unshift(...a));
        case 'join': return this.bound(key, (a: Value[]) => this.checkStr(arr.map((x: Value) => this.str(x)).join(a.length ? this.str(a[0]) : ',')));
        case 'slice': return this.bound(key, (a: Value[]) => arr.slice(this.num(a[0]) || 0, a.length > 1 ? this.num(a[1]) : undefined));
        case 'indexOf': return this.bound(key, (a: Value[]) => arr.indexOf(a[0]));
        case 'concat': return this.bound(key, (a: Value[]) => {
            let out: Value[] = arr.slice();
            for (const x of a) { out = out.concat(Array.isArray(x) ? x : [x]); }
            if (out.length > this.limits.maxArrayLength) { throw new ScriptError('Array is too long'); }
            return out;
        });
        case 'reverse': return this.bound(key, () => arr.reverse());
        case 'lastIndexOf': return this.bound(key, (a: Value[]) => arr.lastIndexOf(a[0]));
        case 'forEach': return this.bound(key, (a: Value[]) => { arr.slice().forEach((x: Value, n: number) => { this.invoke(a[0], [x, n, arr]); }); return undefined; });
        case 'map': return this.bound(key, (a: Value[]) => arr.slice().map((x: Value, n: number) => this.invoke(a[0], [x, n, arr])));
        case 'filter': return this.bound(key, (a: Value[]) => arr.slice().filter((x: Value, n: number) => this.truthy(this.invoke(a[0], [x, n, arr]))));
        case 'some': return this.bound(key, (a: Value[]) => arr.slice().some((x: Value, n: number) => this.truthy(this.invoke(a[0], [x, n, arr]))));
        case 'every': return this.bound(key, (a: Value[]) => arr.slice().every((x: Value, n: number) => this.truthy(this.invoke(a[0], [x, n, arr]))));
        case 'reduce': return this.bound(key, (a: Value[]) => {
            const items: Value[] = arr.slice();
            let acc: Value = a.length > 1 ? a[1] : items.shift();
            items.forEach((x: Value, n: number) => { acc = this.invoke(a[0], [acc, x, n, arr]); });
            return acc;
        });
        case 'sort': return this.bound(key, (a: Value[]) => {
            const cmp: Value = a[0];
            return arr.sort(cmp instanceof Callable ? (x: Value, y: Value): number => this.num(this.invoke(cmp, [x, y])) :
                (x: Value, y: Value): number => {
                    const sx: string = this.str(x);
                    const sy: string = this.str(y);
                    return sx < sy ? -1 : sx > sy ? 1 : 0;
                });
        });
        case 'toString': return this.bound(key, () => this.str(arr));
        default: return undefined;
        }
    }

    private installBuiltins(): void {
        const g: Scope = this.globals;
        const n: (name: string, fn: (a: Value[]) => Value) => void = (name: string, fn: (a: Value[]) => Value): void => {
            g.declare(name, new Callable(name, fn));
        };
        n('parseInt', (a: Value[]) => {
            const radix: number = a.length > 1 ? this.num(a[1]) : 10;
            const r: number = parseInt(this.str(a[0]), radix || 10);
            return r;
        });
        n('parseFloat', (a: Value[]) => parseFloat(this.str(a[0])));
        n('String', (a: Value[]) => a.length ? this.str(a[0]) : '');
        n('Number', (a: Value[]) => a.length ? this.num(a[0]) : 0);
        n('Boolean', (a: Value[]) => this.truthy(a[0]));
        n('isNaN', (a: Value[]) => isNaN(this.num(a[0])));
        n('isFinite', (a: Value[]) => isFinite(this.num(a[0])));
        n('Array', (a: Value[]) => {
            if (a.length === 1 && typeof a[0] === 'number') {
                if (a[0] < 0 || a[0] > this.limits.maxArrayLength) { throw new ScriptError('Invalid array length'); }
                return new Array(a[0]).fill(undefined);
            }
            return a.slice();
        });
        n('Date', () => new Date().toString());
        n('RegExp', () => undefined);
        const objectGlobal: PlainObject = Object.create(null) as PlainObject;
        objectGlobal.keys = new Callable('keys', (a: Value[]) => {
            const o: Value = a[0];
            return isPlain(o) ? Object.keys(o) : Array.isArray(o) ? o.map((_x: Value, i: number) => String(i)) : [];
        });
        objectGlobal.values = new Callable('values', (a: Value[]) => isPlain(a[0]) ? Object.keys(a[0]).map((k: string) => (a[0] as PlainObject)[k as string]) : []);
        g.declare('Object', objectGlobal);
        const math: PlainObject = Object.create(null) as PlainObject;
        const one: string[] = ['abs', 'ceil', 'floor', 'round', 'sqrt', 'sin', 'cos', 'tan', 'atan', 'exp', 'log', 'sign', 'trunc'];
        for (const f of one) {
            const impl: (x: number) => number = (Math as unknown as { [k: string]: (x: number) => number })[f as string];
            math[f as string] = new Callable(f, (a: Value[]) => impl(this.num(a[0])));
        }
        math.pow = new Callable('pow', (a: Value[]) => Math.pow(this.num(a[0]), this.num(a[1])));
        math.atan2 = new Callable('atan2', (a: Value[]) => Math.atan2(this.num(a[0]), this.num(a[1])));
        math.min = new Callable('min', (a: Value[]) => Math.min(...a.map((x: Value) => this.num(x))));
        math.max = new Callable('max', (a: Value[]) => Math.max(...a.map((x: Value) => this.num(x))));
        math.PI = Math.PI;
        math.E = Math.E;
        g.declare('Math', math);
    }
}

/**
 * Wraps a value thrown by script code with `throw`.
 *
 * @hidden
 */
export class ThrownValue extends Error {
    /**
     * @private
     */
    public readonly value: Value;
    /**
     * @private
     *
     * @param {Value} value The value.
     */
    public constructor(value: Value) {
        super('thrown');
        this.value = value;
        // Keeps `instanceof` working when the build targets ES5, where a subclass of Error loses its prototype.
        Object.setPrototypeOf(this, ThrownValue.prototype);
        this.name = 'ThrownValue';
    }
}

/**
 * Regular expression literal or `new RegExp(...)`.
 *
 * @hidden
 */
export class RegExpHost implements HostObject {
    /**
     * @private
     */
    public readonly hostName: string = 'RegExp';
    /**
     * @private
     */
    public readonly re: RegExp;
    /**
     * @private
     *
     * @param {string} pattern The pattern.
     * @param {string} flags The flags.
     */
    public constructor(pattern: string, flags: string) {
        if (pattern.length > 500 || !/^[gimy]*$/.test(flags)) { throw new ScriptError('Unsupported regular expression'); }
        try {
            // eslint-disable-next-line security/detect-non-literal-regexp
            this.re = new RegExp(pattern, flags);
        } catch (e) {
            throw new ScriptError('Invalid regular expression');
        }
    }
    /**
     * @private
     *
     * @param {string} name The name.
     * @returns {Value} The result.
     */
    public getProperty(name: string): Value {
        const re: RegExp = this.re;
        switch (name) {
        case 'test': return new Callable(name, (a: Value[]) => { const t: string = String(a[0]); if (t.length > 20000) { throw new ScriptError('Text is too long for a regular expression'); } return re.test(t); });
        case 'exec': return new Callable(name, (a: Value[]) => { const t: string = String(a[0]); if (t.length > 20000) { throw new ScriptError('Text is too long for a regular expression'); } const m: RegExpExecArray | null = re.exec(t); return m ? Array.prototype.slice.call(m) as Value[] : null; });
        case 'source': return re.source;
        case 'global': return re.global;
        case 'lastIndex': return re.lastIndex;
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
        if (name === 'lastIndex') { this.re.lastIndex = Number(v) || 0; }
    }
}

/**
 * `new Date()` with the read accessors that calculation scripts use.
 *
 * @hidden
 */
export class DateHost implements HostObject {
    /**
     * @private
     */
    public readonly hostName: string = 'Date';
    private d: Date;
    /**
     * @private
     *
     * @param {number[]} args The args.
     */
    public constructor(args: number[]) {
        if (!args.length) { this.d = new Date(); } else if (args.length === 1) { this.d = new Date(args[0]); } else {
            this.d = new Date(args[0], args[1], args.length > 2 ? args[2] : 1, args[3] || 0, args[4] || 0, args[5] || 0, args[6] || 0);
        }
    }
    /**
     * @private
     *
     * @param {string} name The name.
     * @returns {Value} The result.
     */
    public getProperty(name: string): Value {
        const d: Date = this.d;
        const read: { [k: string]: () => number } = {
            getTime: () => d.getTime(), valueOf: () => d.getTime(), getFullYear: () => d.getFullYear(), getMonth: () => d.getMonth(),
            getDate: () => d.getDate(), getDay: () => d.getDay(), getHours: () => d.getHours(), getMinutes: () => d.getMinutes(),
            getSeconds: () => d.getSeconds(), getMilliseconds: () => d.getMilliseconds()
        };
        if (Object.prototype.hasOwnProperty.call(read, name)) {
            const f: () => number = read[name as string];
            return new Callable(name, () => f());
        }
        if (name === 'toString') { return new Callable(name, () => d.toString()); }
        const write: { [k: string]: (v: number) => number } = {
            setDate: (v: number) => d.setDate(v), setMonth: (v: number) => d.setMonth(v), setFullYear: (v: number) => d.setFullYear(v),
            setHours: (v: number) => d.setHours(v), setMinutes: (v: number) => d.setMinutes(v), setSeconds: (v: number) => d.setSeconds(v),
            setTime: (v: number) => d.setTime(v)
        };
        if (Object.prototype.hasOwnProperty.call(write, name)) {
            const w: (v: number) => number = write[name as string];
            return new Callable(name, (a: Value[]) => w(Number(a[0])));
        }
        return undefined;
    }
    /**
     * @private
     *
     * @returns {void} The result.
     */
    public setProperty(): void { /* members are methods only */ }
}
