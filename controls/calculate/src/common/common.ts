import { Calculate } from '../base';
import { ExcelFileFormats } from './enum';

/**
 * Shared Calculate helper module used by spreadsheet integrations.
 *
 * @hidden
 */
export class CalculateCommon {
    private parent: Calculate;
    /**
     * @param {Object} parent - Owning Calculate engine.
     */
    constructor(parent: Calculate) {
        this.parent = parent;
    }

    /**
     * For internal use only - Get the module name.
     *
     * @private
     * @returns {string} - Get the module name.
     */
    protected getModuleName(): string {
        return 'calc-common';
    }

}
/**
 * To check whether the object is undefined.
 *
 * @hidden
 * @param {Object} value - To check the object is undefined
 * @returns {boolean} - Returns boolean value.
 * @private
 */
export function isUndefined(value: Object): boolean {
    return ('undefined' === typeof value);
}
/**
 * @hidden
 * @param {string} value - specify the value
 * @returns {string} - get Skeleton Value.
 */
export function getSkeletonVal(value: string): string {
    switch (value) {
    case 'dd-MMM-yyyy':
    case 'dd MMM yyyy':
        value = 'medium';
        break;
    case 'MMM yyyy':
        value = 'yMMM';
        break;
    case 'MM/dd/yyyy':
    case 'dd/MM/yyyy':
    case 'dd/MM/yy':
        value = 'short';
        break;
    case 'dddd MMMM dd yyyy': //long
    case 'dd MMMM yyyy':
        value = 'long';
        break;
    case 'd MMMM yyyy':
        value = 'yMMMd';
        break;
    case 'yyyy':
        value = 'y';
        break;
    case 'h:mm':
        value = 'Hm';
        break;
    case 'h:mm tt':
        value = 'hm';
        break;
    case 'h':
        value = 'H';
        break;
    case 'h tt':
        value = 'h';
        break;
    case 'h:mm:ss tt':
        value = 'hms';
        break;
    case 'h:mm:ss':
        value = 'Hms';
        break;
    case 'd':
        value = 'd';
        break;
    case 'd dddd':
        value = 'Ed';
        break;
    case 'M':
        value = 'M';
        break;
    case 'Md':
        value = 'Md';
        break;
    case 'MMM':
        value = 'MMM';
        break;
    case 'ddd MMM d':
        value = 'MMMEd';
        break;
    case 'MMM d':
        value = 'MMMd';
        break;
    case 'M/yyyy':
        value = 'yM';
        break;
    case 'ddd':
        value = 'E';
        break;
    default:
        value = '';
        break;
    }
    return value;
}
/**
 * To check whether the formula contains external file link.
 *
 * @hidden
 * @param {string} formula - To check the string contains external file link.
 * @returns {boolean} - Returns boolean value.
 * @private
 */
export function isExternalFileLink(formula: string): boolean {
    let isExternalFile: boolean = false;
    for (const format in ExcelFileFormats) {
        if (formula.indexOf('.' + format + ']') > -1) { isExternalFile = true; break; }
    }
    return isExternalFile;
}

/**
 * Checks the address represents an entire row or column reference.
 *
 * @param {string} address - The address to check.
 * @returns {boolean} - True if the address represents an entire row or column reference, false otherwise.
 */
export function isEntireRowOrColumnReference(address: string): boolean {
    if (!address || address.trim().indexOf(':') === -1) {
        return false;
    }
    const parts: string[] = address.trim().split(':');
    if (parts.length !== 2) {
        return false;
    }
    let firstPart: string = parts[0];
    const secondPart: string = parts[1];
    if (firstPart.charAt(0) === '!') {
        const tokenEndIndex: number = firstPart.indexOf('!', 1);
        if (tokenEndIndex > 1) {
            firstPart = firstPart.substring(tokenEndIndex + 1);
        }
    } else {
        const sheetNameEndIndex: number = firstPart.lastIndexOf('!');
        if (sheetNameEndIndex > -1) {
            firstPart = firstPart.substring(sheetNameEndIndex + 1);
        }
    }
    if (firstPart === secondPart && (isColumnReference(firstPart) || isRowReference(firstPart))) {
        return true;
    }
    else if ((isColumnReference(firstPart) && isColumnReference(secondPart))
        || (isRowReference(firstPart) && isRowReference(secondPart))) {
        return true;
    }
    return false;
}

/**
 * Checks if a string represents a column reference (contains only letters).
 *
 * @param {string} part - The string to check.
 * @returns {boolean} - True if the string contains only letters, false otherwise.
 */
export function isColumnReference(part: string): boolean {
    if (!part || part.length === 0) {
        return false;
    }
    for (let i: number = 0; i < part.length; i++) {
        if (part.charCodeAt(i) < 65 || part.charCodeAt(i) > 90) {
            return false;
        }
    }
    return true;
}

/**
 * Checks if a string represents a row reference (contains only digits).
 *
 * @param {string} part - The string to check.
 * @returns {boolean} - True if the string contains only digits, false otherwise.
 */
export function isRowReference(part: string): boolean {
    if (!part || part.length === 0) {
        return false;
    }
    for (let i: number = 0; i < part.length; i++) {
        if (part.charCodeAt(i) < 48 || part.charCodeAt(i) > 57) {
            return false;
        }
    }
    return true;
}
