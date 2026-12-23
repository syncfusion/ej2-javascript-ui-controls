import { BarcodeSizeMode } from '../enum/enum';

/**
 * Reports whether the user explicitly requested X-Dimension based sizing.\
 * Both a valid `sizeMode` (Fit or XDimension) and a user supplied `xDimension` are required.
 * When either is omitted the original width/height based (legacy) rendering is used.
 * The validity of the supplied xDimension value is checked separately by `isValidXDimensionValue`.
 *
 * @returns {boolean} true when the new sizing path must run.
 * @param {BarcodeSizeMode} sizeMode - The configured size mode.
 * @param {number} xDimension - The configured xDimension (undefined when omitted).
 * @private
 */
export function isExplicitSizing(sizeMode: BarcodeSizeMode, xDimension: number): boolean {
    return (sizeMode === 'Fit' || sizeMode === 'XDimension') && xDimension !== undefined && xDimension !== null;
}

/**
 * Reports whether an xDimension value is usable (finite number greater than 0).
 *
 * @returns {boolean} true when valid.
 * @param {number} xDimension - The value to check.
 * @private
 */
export function isValidXDimensionValue(xDimension: number): boolean {
    return typeof xDimension === 'number' && isFinite(xDimension) && xDimension > 0;
}
