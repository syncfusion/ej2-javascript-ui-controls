import { ConditionRule } from '../models/workflow-shared-types';
import { ExpressionEvaluator } from './expression-evaluator';

/**
 * Evaluates condition and switch branch rules against runtime context.
 * Validates runtime operand types before applying each operator.
 *
 * @private
 */
export class BranchEvaluator {
    /**
     * Evaluate Conditions.
     *
     * @param {ConditionRule} conditions The conditions.
     * @param {'AND'} logic The logic.
     * @param {Object} context The context.
     * @returns {boolean} The result.
     * @private
     */
    public static evaluateConditions(conditions: ConditionRule[], logic: 'AND' | 'OR' | undefined, context: unknown): boolean {
        if (!conditions || !conditions.length) {
            return false;
        }
        const results: boolean[] = conditions.map((condition: ConditionRule) => BranchEvaluator.evaluateRule(condition, context));
        if (String(logic || '').toUpperCase() === 'OR') {
            return results.some((value: boolean) => value);
        }
        return results.every((value: boolean) => value);
    }

    /**
     * First Matching Branch.
     *
     * @param {Array} branches The branches.
     * @param {Object} context The context.
     * @returns {string} The result.
     * @private
     */
    public static firstMatchingBranch(
        branches: Array<{ branchName: string; condition: ConditionRule }>,
        context: unknown
    ): string | null {
        for (let i: number = 0; i < branches.length; i++) {
            if (BranchEvaluator.evaluateRule(branches[parseInt(i.toString(), 10)].condition, context)) {
                return branches[parseInt(i.toString(), 10)].branchName;
            }
        }
        return null;
    }

    /**
     * Evaluate Rule.
     *
     * @param {ConditionRule} rule The rule.
     * @param {Object} context The context.
     * @returns {boolean} The result.
     * @private
     */
    public static evaluateRule(rule: ConditionRule, context: unknown): boolean {
        const left: unknown = BranchEvaluator.resolveOperand(rule.field, context);
        const right: unknown = BranchEvaluator.resolveOperand(rule.value, context);
        switch (rule.operator) {
        case 'Equal':
            return BranchEvaluator.equal(left, right, rule, rule.operator);
        case 'NotEqual':
            return !BranchEvaluator.equal(left, right, rule, rule.operator);
        case 'Contains': {
            if (rule.valueType === 'Array' || Array.isArray(left)) {
                return BranchEvaluator.arrayContains(left, right, rule.operator);
            }
            const values: [string, string] = BranchEvaluator.stringPair(left, right, rule.operator);
            return values[0].indexOf(values[1]) !== -1;
        }
        case 'NotContains': {
            if (rule.valueType === 'Array' || Array.isArray(left)) {
                return !BranchEvaluator.arrayContains(left, right, rule.operator);
            }
            const values: [string, string] = BranchEvaluator.stringPair(left, right, rule.operator);
            return values[0].indexOf(values[1]) === -1;
        }
        case 'StartsWith': {
            const values: [string, string] = BranchEvaluator.stringPair(left, right, rule.operator);
            return values[0].indexOf(values[1]) === 0;
        }
        case 'NotStartsWith': {
            const values: [string, string] = BranchEvaluator.stringPair(left, right, rule.operator);
            return values[0].indexOf(values[1]) !== 0;
        }
        case 'EndsWith': {
            const values: [string, string] = BranchEvaluator.stringPair(left, right, rule.operator);
            return BranchEvaluator.endsWith(values[0], values[1]);
        }
        case 'NotEndsWith': {
            const values: [string, string] = BranchEvaluator.stringPair(left, right, rule.operator);
            return !BranchEvaluator.endsWith(values[0], values[1]);
        }
        case 'MatchesRegex': {
            const values: [string, string] = BranchEvaluator.stringPair(left, right, rule.operator);
            return BranchEvaluator.safeRegex(values[1], values[0]);
        }
        case 'NotMatchesRegex': {
            const values: [string, string] = BranchEvaluator.stringPair(left, right, rule.operator);
            return !BranchEvaluator.safeRegex(values[1], values[0]);
        }
        case 'IsEmpty':
            return left === undefined || left === null || left === '' || (Array.isArray(left) && left.length === 0);
        case 'IsNotEmpty':
            return !(left === undefined || left === null || left === '' || (Array.isArray(left) && left.length === 0));
        case 'IsTrue':
            return BranchEvaluator.booleanValue(left, rule.operator);
        case 'IsFalse':
            return !BranchEvaluator.booleanValue(left, rule.operator);
        case 'ArrayContains':
            return BranchEvaluator.arrayContains(left, right, rule.operator);
        case 'ArrayNotContains':
            return !BranchEvaluator.arrayContains(left, right, rule.operator);
        case 'LengthEqual':
            return BranchEvaluator.lengthOf(left, rule.operator) === BranchEvaluator.numberValue(right, rule.operator);
        case 'LengthNotEqual':
            return BranchEvaluator.lengthOf(left, rule.operator) !== BranchEvaluator.numberValue(right, rule.operator);
        case 'LengthGreaterThan':
            return BranchEvaluator.lengthOf(left, rule.operator) > BranchEvaluator.numberValue(right, rule.operator);
        case 'LengthLessThan':
            return BranchEvaluator.lengthOf(left, rule.operator) < BranchEvaluator.numberValue(right, rule.operator);
        case 'GreaterThan':
            return BranchEvaluator.numberValue(left, rule.operator) > BranchEvaluator.numberValue(right, rule.operator);
        case 'GreaterThanOrEqual':
            return BranchEvaluator.numberValue(left, rule.operator) >= BranchEvaluator.numberValue(right, rule.operator);
        case 'LessThan':
            return BranchEvaluator.numberValue(left, rule.operator) < BranchEvaluator.numberValue(right, rule.operator);
        case 'LessThanOrEqual':
            return BranchEvaluator.numberValue(left, rule.operator) <= BranchEvaluator.numberValue(right, rule.operator);
        case 'Before':
            return BranchEvaluator.dateValue(left, rule.operator) < BranchEvaluator.dateValue(right, rule.operator);
        case 'BeforeOrEqual':
            return BranchEvaluator.dateValue(left, rule.operator) <= BranchEvaluator.dateValue(right, rule.operator);
        case 'After':
            return BranchEvaluator.dateValue(left, rule.operator) > BranchEvaluator.dateValue(right, rule.operator);
        case 'AfterOrEqual':
            return BranchEvaluator.dateValue(left, rule.operator) >= BranchEvaluator.dateValue(right, rule.operator);
        default:
            return false;
        }
    }

    private static resolveOperand(value: unknown, context: unknown): unknown {
        if (typeof value !== 'string') {
            return value;
        }
        const trimmed: string = value.trim();
        if (trimmed.indexOf('{{') !== -1 || trimmed.indexOf('$.') === 0) {
            return ExpressionEvaluator.resolve(value, context);
        }
        return value;
    }

    private static equal(left: unknown, right: unknown, rule: ConditionRule, operator: string): boolean {
        const valueType: string = String(rule.valueType || '');
        if (valueType === 'Boolean' ||
            (!valueType && (typeof left === 'boolean' || typeof right === 'boolean'))) {
            return BranchEvaluator.booleanValue(left, operator) === BranchEvaluator.booleanValue(right, operator);
        }
        if (valueType === 'Date' || (!valueType && (left instanceof Date || right instanceof Date))) {
            return BranchEvaluator.dateValue(left, operator) === BranchEvaluator.dateValue(right, operator);
        }
        const expected: string = valueType === 'String' || valueType === 'Number' || valueType === 'Array'
            ? valueType
            : BranchEvaluator.valueTypeOf(left);
        BranchEvaluator.assertValueType(left, expected, operator);
        BranchEvaluator.assertValueType(right, expected, operator);
        if (expected === 'Array') {
            return BranchEvaluator.structurallyEqual(left, right);
        }
        return left === right;
    }

    private static stringPair(left: unknown, right: unknown, operator: string): [string, string] {
        BranchEvaluator.assertValueType(left, 'String', operator);
        BranchEvaluator.assertValueType(right, 'String', operator);
        return [left as string, right as string];
    }

    private static numberValue(value: unknown, operator: string): number {
        BranchEvaluator.assertValueType(value, 'Number', operator);
        if (!isFinite(value as number)) {
            BranchEvaluator.invalidValue(operator, 'Number', value);
        }
        return value as number;
    }

    private static dateValue(value: unknown, operator: string): number {
        if (value instanceof Date) {
            if (isNaN(value.getTime())) {
                return BranchEvaluator.invalidValue(operator, 'Date', value);
            }
            return value.getTime();
        }
        if (typeof value === 'string') {
            const timestamp: number = Date.parse(value);
            if (!isNaN(timestamp)) {
                return timestamp;
            }
        }
        return BranchEvaluator.invalidValue(operator, 'Date', value);
    }

    private static booleanValue(value: unknown, operator: string): boolean {
        const normalized: boolean | null = BranchEvaluator.normalizeBoolean(value);
        if (normalized === null) {
            BranchEvaluator.typeMismatch(operator, 'Boolean', value);
        }
        return normalized;
    }

    private static normalizeBoolean(value: unknown): boolean | null {
        if (typeof value === 'boolean') {
            return value;
        }
        if (value === 1 || value === '1' || (typeof value === 'string' && value.trim().toLowerCase() === 'true')) {
            return true;
        }
        if (value === 0 || value === '0' || (typeof value === 'string' && value.trim().toLowerCase() === 'false')) {
            return false;
        }
        return null;
    }

    private static arrayContains(left: unknown, right: unknown, operator: string): boolean {
        const arrayValue: unknown[] = Array.isArray(left)
            ? left
            : BranchEvaluator.typeMismatch(operator, 'Array', left);
        const rightType: string = BranchEvaluator.valueTypeOf(right);
        if (rightType === 'Undefined' || rightType === 'Function' || rightType === 'Symbol' || rightType === 'BigInt') {
            BranchEvaluator.unsupportedType(operator, right);
        }
        if (rightType === 'Number' && !isFinite(right as number)) {
            BranchEvaluator.invalidValue(operator, 'Number', right);
        }
        if (arrayValue.length === 0) {
            return false;
        }

        const memberTypes: string[] = [];
        arrayValue.forEach((item: unknown) => {
            const memberType: string = BranchEvaluator.valueTypeOf(item);
            if (memberTypes.indexOf(memberType) === -1) {
                memberTypes.push(memberType);
            }
        });
        const hasMatchingType: boolean = memberTypes.indexOf(rightType) !== -1 ||
            (memberTypes.indexOf('Boolean') !== -1 && BranchEvaluator.normalizeBoolean(right) !== null) ||
            (memberTypes.indexOf('Date') !== -1 && BranchEvaluator.isDateValue(right));
        if (!hasMatchingType) {
            BranchEvaluator.typeMismatch(operator, memberTypes.join(' or '), right);
        }
        return arrayValue.some((item: unknown) => BranchEvaluator.arrayMemberEqual(item, right));
    }

    private static arrayMemberEqual(left: unknown, right: unknown): boolean {
        if (typeof left === 'boolean' || typeof right === 'boolean') {
            const leftBoolean: boolean | null = BranchEvaluator.normalizeBoolean(left);
            const rightBoolean: boolean | null = BranchEvaluator.normalizeBoolean(right);
            return leftBoolean !== null && rightBoolean !== null && leftBoolean === rightBoolean;
        }
        if (left instanceof Date || right instanceof Date) {
            if (!BranchEvaluator.isDateValue(left) || !BranchEvaluator.isDateValue(right)) {
                return false;
            }
            return BranchEvaluator.dateValue(left, 'ArrayContains') === BranchEvaluator.dateValue(right, 'ArrayContains');
        }
        if (left && typeof left === 'object' && right && typeof right === 'object') {
            return BranchEvaluator.structurallyEqual(left, right);
        }
        return typeof left === typeof right && left === right;
    }

    private static structurallyEqual(left: unknown, right: unknown): boolean {
        if (left === right) {
            return true;
        }
        if (Array.isArray(left) || Array.isArray(right)) {
            if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
                return false;
            }
            return left.every((item: unknown, index: number) =>
                BranchEvaluator.arrayMemberEqual(item, right[parseInt(index.toString(), 10)]));
        }
        if (!left || !right || typeof left !== 'object' || typeof right !== 'object') {
            return false;
        }
        const leftRecord: Record<string, unknown> = left as Record<string, unknown>;
        const rightRecord: Record<string, unknown> = right as Record<string, unknown>;
        const leftKeys: string[] = Object.keys(leftRecord);
        const rightKeys: string[] = Object.keys(rightRecord);
        if (leftKeys.length !== rightKeys.length) {
            return false;
        }
        return leftKeys.every((key: string) =>
            Object.prototype.hasOwnProperty.call(rightRecord, key) &&
            BranchEvaluator.arrayMemberEqual(leftRecord[`${key}`], rightRecord[`${key}`]));
    }

    private static isDateValue(value: unknown): boolean {
        return value instanceof Date
            ? !isNaN(value.getTime())
            : typeof value === 'string' && !isNaN(Date.parse(value));
    }

    private static assertValueType(value: unknown, expected: string, operator: string): void {
        if (expected === 'Date') {
            if (!BranchEvaluator.isDateValue(value)) {
                BranchEvaluator.invalidValue(operator, 'Date', value);
            }
            return;
        }
        if (expected === 'Boolean') {
            if (BranchEvaluator.normalizeBoolean(value) === null) {
                BranchEvaluator.typeMismatch(operator, 'Boolean', value);
            }
            return;
        }
        if (BranchEvaluator.valueTypeOf(value) !== expected) {
            BranchEvaluator.typeMismatch(operator, expected, value);
        }
        if (expected === 'Number' && !isFinite(value as number)) {
            BranchEvaluator.invalidValue(operator, 'Number', value);
        }
        if (expected === 'Object' || expected === 'Undefined' || expected === 'Null') {
            BranchEvaluator.unsupportedType(operator, value);
        }
    }

    private static valueTypeOf(value: unknown): string {
        if (value === null) {
            return 'Null';
        }
        if (value instanceof Date) {
            return 'Date';
        }
        if (Array.isArray(value)) {
            return 'Array';
        }
        if (typeof value === 'object') {
            return 'Object';
        }
        if (typeof value === 'undefined') {
            return 'Undefined';
        }
        if (typeof value === 'function') {
            return 'Function';
        }
        if (typeof value === 'symbol') {
            return 'Symbol';
        }
        if (typeof value === 'bigint') {
            return 'BigInt';
        }
        if (typeof value === 'number') {
            return 'Number';
        }
        if (typeof value === 'string') {
            return 'String';
        }
        if (typeof value === 'boolean') {
            return 'Boolean';
        }
        return 'Unknown';
    }

    private static typeMismatch(operator: string, expected: string, actual: unknown): never {
        const actualType: string = BranchEvaluator.valueTypeOf(actual);
        const error: Error & {
            type: string;
            code: string;
            details: { operator: string; expected: string; actual: string };
            __conditionValidation: boolean;
        } = Object.assign(new Error(`Condition type mismatch for ${operator}: expected ${expected}, received ${actualType}.`), {
            type: 'Validation',
            code: 'CONDITION_TYPE_MISMATCH',
            details: { operator: operator, expected: expected, actual: actualType },
            __conditionValidation: true
        });
        throw error;
    }

    private static invalidValue(operator: string, expected: string, actual: unknown): never {
        const actualType: string = BranchEvaluator.valueTypeOf(actual);
        const error: Error & {
            type: string;
            code: string;
            details: { operator: string; expected: string; actual: string };
            __conditionValidation: boolean;
        } = Object.assign(new Error(`Condition validation failed for ${operator}: invalid ${expected} value (received ${actualType}).`), {
            type: 'Validation',
            code: 'CONDITION_INVALID_VALUE',
            details: { operator: operator, expected: expected, actual: actualType },
            __conditionValidation: true
        });
        throw error;
    }

    private static unsupportedType(operator: string, value: unknown): never {
        const actualType: string = BranchEvaluator.valueTypeOf(value);
        const error: Error & {
            type: string;
            code: string;
            details: { operator: string; expected: string; actual: string };
            __conditionValidation: boolean;
        } = Object.assign(new Error(`Condition validation failed for ${operator}: unsupported value type ${actualType}.`), {
            type: 'Validation',
            code: 'CONDITION_UNSUPPORTED_TYPE',
            details: { operator: operator, expected: 'supported condition value', actual: actualType },
            __conditionValidation: true
        });
        throw error;
    }

    /**
     * Whether `text` ends with `suffix` (String.prototype.endsWith is not in the ES5 target).
     *
     * @param {string} text - The text.
     * @param {string} suffix - The suffix.
     * @returns {boolean} `true` when the text ends with the suffix.
     */
    private static endsWith(text: string, suffix: string): boolean {
        return suffix.length <= text.length && text.substring(text.length - suffix.length) === suffix;
    }

    private static lengthOf(value: unknown, operator: string): number {
        if (typeof value === 'string') {
            return value.length;
        }
        if (Array.isArray(value)) {
            return value.length;
        }
        return BranchEvaluator.typeMismatch(operator, 'String or Array', value);
    }

    private static safeRegex(pattern: string, input: string): boolean {
        if (pattern.length > 200 || input.length > 10000) {
            return false;
        }
        try {
            // eslint-disable-next-line security/detect-non-literal-regexp
            return new RegExp(pattern).test(input);
        } catch (error) {
            return false;
        }
    }
}
