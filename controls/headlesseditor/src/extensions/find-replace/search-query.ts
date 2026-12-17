/**
 * Turns Find options into a compiled regular expression.
 *
 * This runs before the ProseMirror boundary so whole-word wrapping, case
 * folding, and invalid-regex handling stay unit-testable without an editor.
 */

import { FindOptions } from './types';

/**
 * A query the search plugin can execute, or a validation failure.
 */
export interface CompiledSearchQuery {
    readonly valid: boolean;
    readonly pattern: RegExp | null;
    readonly error?: string;
    readonly literal: string;
    readonly options: FindOptions;
}

/**
 * Compiles a user search term.
 *
 * An empty term is valid and means "clear" — callers should not search.
 * An invalid regular expression is invalid and must not reach the engine.
 *
 * @param {string} text - Raw term from the Find box.
 * @param {FindOptions} [options] - Match case, whole word, regex, selection scope.
 * @returns {CompiledSearchQuery} A compiled query. `pattern` is null when the term is empty or invalid.
 */
export function compileSearchQuery(text: string, options?: FindOptions): CompiledSearchQuery {
    const resolved: FindOptions = {
        matchCase: options?.matchCase === true,
        regex: options?.regex === true,
        wholeWord: options?.wholeWord === true,
        searchInSelection: options?.searchInSelection === true
    };
    const literal: string = text ?? '';
    if (literal.length === 0) {
        return { valid: true, pattern: null, literal: '', options: resolved };
    }
    try {
        const source: string = buildSource(literal, resolved);
        const flags: string = resolved.matchCase ? 'g' : 'gi';
        return {
            valid: true,
            pattern: new RegExp(source, flags), // eslint-disable-line security/detect-non-literal-regexp
            literal,
            options: resolved
        };
    } catch (error) {
        const message: string = error instanceof Error ? error.message : 'Invalid regular expression';
        return {
            valid: false,
            pattern: null,
            error: message,
            literal,
            options: resolved
        };
    }
}

/**
 * Builds the source passed to `RegExp`.
 *
 * Plain text is escaped so `.` and `*` match themselves. Whole word is not
 * folded into the source — the search engine applies that flag itself, and
 * wrapping a user expression in lookaround would change capture groups used
 * by replace.
 *
 * @param {string} text - Raw term from the Find box.
 * @param {FindOptions} options - Resolved find options.
 * @returns {string} Source string for the search expression.
 */
function buildSource(text: string, options: FindOptions): string {
    if (options.regex) {
        // Validate the user's expression. `new RegExp` throws on unbalanced
        // brackets and bad escapes before the term reaches the engine.
        new RegExp(text); // eslint-disable-line security/detect-non-literal-regexp
        return text;
    }
    return escapeLiteral(text);
}

/**
 * Escapes a literal so `.` and `*` match themselves.
 *
 * @param {string} text - User text that must match literally.
 * @returns {string} Text with regular-expression metacharacters escaped.
 *
 * @hidden
 */
export function escapeLiteral(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
