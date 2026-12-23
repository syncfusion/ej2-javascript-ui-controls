/**
 * Safe evaluator for the Acrobat calculate scripts supported by the form fields
 * (`AFSimple_Calculate` and `event.value = ...` expressions). It never uses `eval`.
 *
 * @private
 */
export class _PdfCalculateEvaluator {
    _lookup: (name: string) => string;
    _tokens: string[];
    _position: number;
    _variables: Map<string, number>;
    /**
     * Creates an evaluator bound to a field-value lookup.
     *
     * @private
     * @param {Function} lookup Callback that returns the current text of every form field with the given name.
     * The calculate field itself is expected to be excluded by the callback, so a self reference reads as empty.
     */
    constructor(lookup: (name: string) => string) {
        this._lookup = lookup;
    }
    /**
     * Evaluates a calculate script.
     *
     * @private
     * @param {string} script The JavaScript source.
     * @returns {string} The result, or `undefined` when unsupported or not a finite number.
     */
    _evaluate(script: string): string {
        if (typeof script !== 'string') {
            return undefined;
        }
        try {
            const source: string = script.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\r\n]*/g, '');
            const result: number = this._run(source);
            return (typeof result === 'number' && isFinite(result)) ? String(result) : undefined;
        } catch (e) {
            return undefined;
        }
    }
    /**
     * Converts a field value to a number for the calculation.
     * Thousands separators are removed; empty or non-numeric values count as `0`,
     * so a field that has no value does not break the calculation order.
     *
     * @private
     * @param {string} value Raw field text returned by the lookup.
     * @returns {number} The numeric value, or `0` when it cannot be parsed.
     */
    _number(value: string): number {
        const cleaned: string = typeof value === 'string' ? value.replace(/,/g, '').trim() : '';
        if (cleaned === '') {
            return 0;
        }
        const parsed: number = Number(cleaned);
        return isNaN(parsed) ? 0 : parsed;
    }
    /**
     * Runs a comment-free script and produces the calculated number.
     * Handles two forms: an `AFSimple_Calculate` call (`SUM`, `AVG`, `PRD`, `MIN`, `MAX` over named fields),
     * and a sequence of `;` separated assignments in which `event.value` is the result and any other
     * target is a variable that later statements (the calculation chain inside one script) can read.
     *
     * @private
     * @param {string} source Script text with comments already removed.
     * @returns {number} The calculated value, or `undefined` when the script has no result or is not supported.
     */
    _run(source: string): number {
        const simple: RegExpMatchArray = source.match(/AFSimple_Calculate\s*\(\s*(['"])(SUM|AVG|PRD|MIN|MAX)\1\s*,\s*(?:new\s+Array\s*\(([^)]*)\)|\[([^\]]*)\])\s*\)/);
        if (simple) {
            const names: string[] = [];
            const regex: RegExp = /(['"])(.*?)\1/g;
            let m: RegExpExecArray = regex.exec(simple[3] || simple[4] || '');
            while (m) {
                names.push(m[2]);
                m = regex.exec(simple[3] || simple[4] || '');
            }
            const values: number[] = names.map((name: string) => this._number(this._lookup(name)));
            if (values.length === 0) {
                return undefined;
            }
            switch (simple[2]) {
            case 'SUM': return values.reduce((a: number, b: number) => a + b, 0);
            case 'AVG': return values.reduce((a: number, b: number) => a + b, 0) / values.length;
            case 'PRD': return values.reduce((a: number, b: number) => a * b, 1);
            case 'MIN': return Math.min.apply(null, values);
            default: return Math.max.apply(null, values);
            }
        }
        this._variables = new Map<string, number>();
        let result: number;
        const statements: string[] = source.split(';');
        for (let i: number = 0; i < statements.length; i++) {
            const statement: string = statements[<number>i].trim();
            if (statement === '') {
                continue;
            }
            const assign: RegExpMatchArray = statement.match(/^(?:var\s|let\s|const\s)?\s*([A-Za-z_$][\w$.]*)\s*=([\s\S]+)$/);
            if (!assign) {
                return undefined;
            }
            const value: number = this._parse(assign[2]);
            if (assign[1] === 'event.value') {
                result = value;
            } else {
                this._variables.set(assign[1], value);
            }
        }
        return result;
    }
    /**
     * Tokenizes and evaluates the right side of one assignment.
     * Rejects any text the tokenizer cannot fully account for, so unsupported syntax never gets evaluated.
     *
     * @private
     * @param {string} expression Right side of an assignment.
     * @returns {number} The evaluated value.
     */
    _parse(expression: string): number {
        this._tokens = expression.match(/\s*(?:\d+\.?\d*|\.\d+|"[^"]*"|'[^']*'|[A-Za-z_$][\w$]*|[-+*/%(),.])/g)
            .map((t: string) => t.trim());
        if (this._tokens.join('').length !== expression.replace(/\s+/g, '').length) {
            throw new Error('unsupported');
        }
        this._position = 0;
        const value: number = this._addition();
        if (this._position !== this._tokens.length) {
            throw new Error('unsupported');
        }
        return value;
    }
    /**
     * Parses a sum or difference chain (lowest precedence, evaluated left to right).
     *
     * @private
     * @returns {number} The evaluated value.
     */
    _addition(): number {
        let value: number = this._multiplication();
        while (this._tokens[this._position] === '+' || this._tokens[this._position] === '-') {
            const operator: string = this._tokens[this._position++];
            const right: number = this._multiplication();
            value = operator === '+' ? value + right : value - right;
        }
        return value;
    }
    /**
     * Parses a product, quotient or remainder chain (`*`, `/`, `%`), evaluated left to right.
     * Division by zero yields a non-finite number, which `_evaluate` reports as `undefined`.
     *
     * @private
     * @returns {number} The evaluated value.
     */
    _multiplication(): number {
        let value: number = this._unary();
        while (['*', '/', '%'].indexOf(this._tokens[this._position]) !== -1) {
            const operator: string = this._tokens[this._position++];
            const right: number = this._unary();
            value = operator === '*' ? value * right : operator === '/' ? value / right : value % right;
        }
        return value;
    }
    /**
     * Parses an optional leading sign before a primary value.
     *
     * @private
     * @returns {number} The evaluated value.
     */
    _unary(): number {
        const part: string = this._tokens[this._position];
        if (part === '-' || part === '+') {
            this._position++;
            const value: number = this._unary();
            return part === '-' ? -value : value;
        }
        return this._primary();
    }
    /**
     * Consumes the next token and requires it to match.
     * A mismatch aborts the evaluation, which `_evaluate` turns into `undefined`.
     *
     * @private
     * @param {string} part The token that must come next.
     * @returns {void} Nothing.
     */
    _expect(part: string): void {
        if (this._tokens[this._position++] !== part) {
            throw new Error('unsupported');
        }
    }
    /**
     * Parses a number, a parenthesised expression, an `AFMakeNumber(...)` call, a script variable
     * (a value computed by an earlier statement) or a field reference.
     *
     * @private
     * @returns {number} The evaluated value.
     */
    _primary(): number {
        const part: string = this._tokens[this._position++];
        if (part === '(') {
            const value: number = this._addition();
            this._expect(')');
            return value;
        }
        if (/^[\d.]/.test(part)) {
            return Number(part);
        }
        if (part === 'AFMakeNumber') {
            this._expect('(');
            const value: number = this._fieldOrNumber();
            this._expect(')');
            return value;
        }
        if (this._variables.has(part)) {
            return this._variables.get(part);
        }
        this._position--;
        return this._fieldOrNumber();
    }
    /**
     * Parses a field reference of the form `[this.]getField("Name").value` and reads its current value
     * through the lookup. Any other input is evaluated as a nested expression.
     *
     * @private
     * @returns {number} The field value as a number, or the nested expression value.
     */
    _fieldOrNumber(): number {
        let part: string = this._tokens[this._position];
        if (part === 'this') {
            this._position++;
            this._expect('.');
            part = this._tokens[this._position];
        }
        if (part === 'getField') {
            this._position++;
            this._expect('(');
            const name: string = this._tokens[this._position++];
            if (!name || !/^["']/.test(name)) {
                throw new Error('unsupported');
            }
            this._expect(')');
            this._expect('.');
            this._expect('value');
            return this._number(this._lookup(name.substring(1, name.length - 1)));
        }
        return this._addition();
    }
}
