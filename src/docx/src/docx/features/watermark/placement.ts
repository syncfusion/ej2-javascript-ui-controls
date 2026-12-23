/**
 * Shared watermark shape placement, unit, and VML token helpers.
 *
 * Ports the Syncfusion DocIO behavior for `TextWatermark` / `PictureWatermark`
 * placement (`ParseTextWatermarkProperties`, `SerializeTextStyleAttribute`,
 * `SerializeShapePictStyle`), `GetPointValue`, and picture crop values.
 *
 * Work pack: `docs/work/WM-PARITY-001.md`.
 *
 * @packageDocumentation
 */

/**
 * Horizontal origin of a watermark shape (`mso-position-horizontal-relative`).
 *
 * @private
 */
export type WatermarkHorizontalOrigin =
    'Margin' | 'Page' | 'Column' | 'Character' | 'LeftMargin' | 'RightMargin' | 'InsideMargin' | 'OutsideMargin';

/**
 * Vertical origin of a watermark shape (`mso-position-vertical-relative`).
 *
 * @private
 */
export type WatermarkVerticalOrigin =
    'Margin' | 'Page' | 'Paragraph' | 'Line' | 'TopMargin' | 'BottomMargin' | 'InsideMargin' | 'OutsideMargin';

/**
 * Horizontal alignment of a watermark shape (`mso-position-horizontal`).
 *
 * @private
 */
export type WatermarkHorizontalAlignment = 'None' | 'Left' | 'Center' | 'Right' | 'Inside' | 'Outside';

/**
 * Vertical alignment of a watermark shape (`mso-position-vertical`).
 *
 * @private
 */
export type WatermarkVerticalAlignment = 'None' | 'Top' | 'Center' | 'Bottom' | 'Inside' | 'Inline' | 'Outside';

/**
 * CSS-like position of a watermark shape (`position`).
 *
 * @private
 */
export type WatermarkPosition = 'Static' | 'Absolute' | 'Relative';

/**
 * Modeled placement state shared by text and picture watermarks.
 *
 * Mirrors the internal .NET members `Visible`, `Position`, `HorizontalPosition`,
 * `VerticalPosition`, `HorizontalOrigin`, `VerticalOrigin`, `HorizontalAlignment`,
 * `VerticalAlignment`, and `OrderIndex` (as `zIndex`).
 *
 * @private
 */
export interface WatermarkPlacement {
    /** False when the shape style carries `visibility:hidden`. */
    visible: boolean;
    /** Parsed `position` token. */
    position: WatermarkPosition;
    /** `margin-left` in points. */
    horizontalPosition: number;
    /** `margin-top` in points. */
    verticalPosition: number;
    /** Horizontal origin. */
    horizontalOrigin: WatermarkHorizontalOrigin;
    /** Vertical origin. */
    verticalOrigin: WatermarkVerticalOrigin;
    /** Horizontal alignment. */
    horizontalAlignment: WatermarkHorizontalAlignment;
    /** Vertical alignment. */
    verticalAlignment: WatermarkVerticalAlignment;
    /** Explicit `z-index`; `undefined` lets the serializer use its canonical value. */
    zIndex: number | undefined;
}

/**
 * Placement of a freshly authored watermark (.NET constructor defaults).
 *
 * @returns {WatermarkPlacement} The result.
 * @private
 */
export function authoredPlacement(): WatermarkPlacement {
    return {
        visible: true,
        position: 'Absolute',
        horizontalPosition: 0,
        verticalPosition: 0,
        horizontalOrigin: 'Margin',
        verticalOrigin: 'Margin',
        horizontalAlignment: 'Center',
        verticalAlignment: 'Center',
        zIndex: undefined
    };
}

/**
 * Baseline placement for a parsed watermark before style tokens are applied.
 *
 * .NET creates parsed text watermarks without `SetDefaultValues` (alignment `None`,
 * position `Static`) and parsed pictures from `WPicture` defaults (origin Column /
 * Paragraph).
 *
 * @param {boolean} isPicture - True for a picture watermark.
 * @returns {WatermarkPlacement} The result.
 * @private
 */
export function parsedPlacement(isPicture: boolean): WatermarkPlacement {
    return {
        visible: true,
        position: 'Static',
        horizontalPosition: 0,
        verticalPosition: 0,
        horizontalOrigin: isPicture ? 'Column' : 'Margin',
        verticalOrigin: isPicture ? 'Paragraph' : 'Margin',
        horizontalAlignment: 'None',
        verticalAlignment: 'None',
        zIndex: undefined
    };
}

/**
 * Copy a placement value.
 *
 * @param {WatermarkPlacement} placement - The placement.
 * @returns {WatermarkPlacement} The result.
 * @private
 */
export function clonePlacement(placement: WatermarkPlacement): WatermarkPlacement {
    return {
        visible: placement.visible,
        position: placement.position,
        horizontalPosition: placement.horizontalPosition,
        verticalPosition: placement.verticalPosition,
        horizontalOrigin: placement.horizontalOrigin,
        verticalOrigin: placement.verticalOrigin,
        horizontalAlignment: placement.horizontalAlignment,
        verticalAlignment: placement.verticalAlignment,
        zIndex: placement.zIndex
    };
}

const EMUS_PER_POINT: number = 12700;

function round(value: number, digits: number): number {
    const factor: number = Math.pow(10, digits);
    return Math.round(value * factor) / factor;
}

/**
 * Port of DocIO `GetPointValue`: converts a VML length to points (2 dp).
 *
 * Units: `pt`, `mm`, `px` (x3/4), `in` (x72), `cm`, `emu`, and bare numbers (EMU).
 * Invalid input yields `undefined`.
 *
 * @param {string | undefined} raw - The raw token.
 * @returns {number | undefined} The result.
 * @private
 */
export function parseVmlPoints(raw: string | undefined): number | undefined {
    if (raw === undefined) {
        return undefined;
    }
    let value: string = raw.trim().toLowerCase();
    if (value.length === 0) {
        return undefined;
    }
    if (value.charAt(0) === '.') {
        value = '0' + value;
    }
    let unit: string = 'emu';
    const units: string[] = ['pt', 'mm', 'px', 'in', 'cm', 'emu'];
    for (const candidate of units) {
        if (value.length > candidate.length && value.slice(-candidate.length) === candidate) {
            unit = candidate;
            value = value.slice(0, -candidate.length);
            break;
        }
    }
    value = value.trim();
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value)) {
        return undefined;
    }
    const number: number = Number.parseFloat(value);
    if (!Number.isFinite(number)) {
        return undefined;
    }
    switch (unit) {
    case 'pt':
        return round(number, 2);
    case 'mm':
        return round((number / 25.4) * 72, 2);
    case 'px':
        return round((number / 4) * 3, 2);
    case 'in':
        return round(number * 72, 2);
    case 'cm':
        return round((number / 2.54) * 72, 2);
    default:
        return round(number / EMUS_PER_POINT, 2);
    }
}

function horizontalOriginFrom(token: string): WatermarkHorizontalOrigin {
    switch (token) {
    case 'page':
        return 'Page';
    case 'text':
    case 'column':
        return 'Column';
    case 'char':
    case 'character':
        return 'Character';
    case 'left-margin-area':
    case 'leftMargin':
        return 'LeftMargin';
    case 'right-margin-area':
    case 'rightMargin':
        return 'RightMargin';
    case 'inner-margin-area':
    case 'insideMargin':
        return 'InsideMargin';
    case 'outer-margin-area':
    case 'outsideMargin':
        return 'OutsideMargin';
    default:
        return 'Margin';
    }
}

function verticalOriginFrom(token: string): WatermarkVerticalOrigin {
    switch (token.toLowerCase()) {
    case 'page':
        return 'Page';
    case 'paragraph':
    case 'text':
        return 'Paragraph';
    case 'line':
        return 'Line';
    case 'topmargin':
    case 'top-margin-area':
        return 'TopMargin';
    case 'bottommargin':
    case 'bottom-margin-area':
        return 'BottomMargin';
    case 'innermargin':
    case 'insidemargin':
    case 'inner-margin-area':
        return 'InsideMargin';
    case 'outsidemargin':
    case 'outermargin':
    case 'outer-margin-area':
        return 'OutsideMargin';
    default:
        return 'Margin';
    }
}

function horizontalAlignmentFrom(token: string): WatermarkHorizontalAlignment {
    switch (token) {
    case 'center':
        return 'Center';
    case 'left':
        return 'Left';
    case 'right':
        return 'Right';
    case 'inside':
        return 'Inside';
    case 'outside':
        return 'Outside';
    default:
        return 'None';
    }
}

function verticalAlignmentFrom(token: string): WatermarkVerticalAlignment {
    switch (token) {
    case 'top':
        return 'Top';
    case 'bottom':
        return 'Bottom';
    case 'center':
        return 'Center';
    case 'inside':
        return 'Inside';
    case 'inline':
        return 'Inline';
    case 'outside':
        return 'Outside';
    default:
        return 'None';
    }
}

/**
 * Apply recognized placement tokens from a parsed style map onto a placement.
 *
 * Tokens that are absent leave the baseline untouched.
 *
 * @param {WatermarkPlacement} placement - The placement mutated in place.
 * @param {ReadonlyMap<string, string>} style - Lower-cased style keys.
 * @returns {void} Nothing is returned.
 * @private
 */
export function applyPlacementStyle(placement: WatermarkPlacement, style: ReadonlyMap<string, string>): void {
    const left: number | undefined = parseVmlPoints(style.get('margin-left'));
    if (left !== undefined) {
        placement.horizontalPosition = left;
    }
    const top: number | undefined = parseVmlPoints(style.get('margin-top'));
    if (top !== undefined) {
        placement.verticalPosition = top;
    }
    const position: string | undefined = style.get('position');
    if (position === 'absolute') {
        placement.position = 'Absolute';
    }
    else if (position === 'relative') {
        placement.position = 'Relative';
    }
    const horizontal: string | undefined = style.get('mso-position-horizontal');
    if (horizontal !== undefined) {
        placement.horizontalAlignment = horizontalAlignmentFrom(horizontal);
    }
    const vertical: string | undefined = style.get('mso-position-vertical');
    if (vertical !== undefined) {
        placement.verticalAlignment = verticalAlignmentFrom(vertical);
    }
    const horizontalRelative: string | undefined = style.get('mso-position-horizontal-relative');
    if (horizontalRelative !== undefined) {
        placement.horizontalOrigin = horizontalOriginFrom(horizontalRelative);
    }
    const verticalRelative: string | undefined = style.get('mso-position-vertical-relative');
    if (verticalRelative !== undefined) {
        placement.verticalOrigin = verticalOriginFrom(verticalRelative);
    }
    const visibility: string | undefined = style.get('visibility');
    if (visibility !== undefined && visibility.toLowerCase() === 'hidden') {
        placement.visible = false;
    }
    const zRaw: string | undefined = style.get('z-index');
    if (zRaw !== undefined) {
        const z: number = Number.parseInt(zRaw, 10);
        if (Number.isFinite(z)) {
            placement.zIndex = z;
        }
    }
}

/**
 * VML token for a horizontal origin (`GetHorizOriginAsString`).
 *
 * @param {WatermarkHorizontalOrigin} origin - The origin.
 * @returns {string} The result.
 * @private
 */
export function horizontalOriginToken(origin: WatermarkHorizontalOrigin): string {
    switch (origin) {
    case 'LeftMargin':
        return 'left-margin-area';
    case 'RightMargin':
        return 'right-margin-area';
    case 'InsideMargin':
        return 'inner-margin-area';
    case 'OutsideMargin':
        return 'outer-margin-area';
    case 'Character':
        return 'char';
    default:
        return origin.toLowerCase();
    }
}

/**
 * VML token for a vertical origin in a shape style (`GetVerticalOrginAsString`).
 *
 * @param {WatermarkVerticalOrigin} origin - The origin.
 * @returns {string} The result.
 * @private
 */
export function verticalOriginToken(origin: WatermarkVerticalOrigin): string {
    switch (origin) {
    case 'TopMargin':
        return 'top-margin-area';
    case 'BottomMargin':
        return 'bottom-margin-area';
    case 'InsideMargin':
        return 'inner-margin-area';
    case 'OutsideMargin':
        return 'outer-margin-area';
    default:
        return origin.toLowerCase();
    }
}

/**
 * Parse a picture crop token to a percentage of the source image (3 dp), as DocIO `GetCroppingValues`.
 *
 * `NNNf` is `NNN * 1.5259 / 1000`; `N%` is the percent itself; a token starting with `.`
 * or `0.` is read as its digits with the dots removed (DocIO quirk: `.5` is 5, not 50).
 * Anything else yields 0.
 *
 * @param {string | undefined} raw - The raw token.
 * @returns {number} The result.
 * @private
 */
export function parseCropPercent(raw: string | undefined): number {
    if (raw === undefined) {
        return 0;
    }
    const value: string = raw.trim().toLowerCase();
    let parsed: number;
    if (value.slice(-1) === 'f') {
        parsed = Number.parseFloat(value.slice(0, -1)) * 1.5259 / 1000;
    }
    else if (value.slice(-1) === '%') {
        parsed = Number.parseFloat(value.slice(0, -1));
    }
    else if (value.charAt(0) === '.') {
        parsed = Number.parseFloat(value.split('.').join(''));
    }
    else if (value.slice(0, 2) === '0.') {
        parsed = Number.parseFloat(value.split('0.').join(''));
    }
    else {
        return 0;
    }
    return Number.isFinite(parsed) ? round(parsed, 3) : 0;
}

/**
 * Serialize a crop percentage as a VML `NNNf` token (`SetCroppingValue`), or `undefined` when 0.
 *
 * @param {number} percent - Percent of the source image.
 * @returns {string | undefined} The result.
 * @private
 */
export function cropPercentToVml(percent: number): string | undefined {
    if (!Number.isFinite(percent) || percent === 0) {
        return undefined;
    }
    return String(Math.round(percent * 1000 / 1.5259)) + 'f';
}

/**
 * Parse a picture `rotation` style value to degrees (DocIO `ParsePictureShapeProperties`).
 *
 * `NNNfd` is 1/65536 degree units (rounded; negative values map to `360 - |value|`);
 * anything else is a plain number. Invalid input yields 0.
 *
 * @param {string | undefined} raw - The raw token.
 * @returns {number} The result.
 * @private
 */
export function parsePictureRotation(raw: string | undefined): number {
    if (raw === undefined || raw.trim().length === 0) {
        return 0;
    }
    const value: string = raw.trim().toLowerCase();
    if (value.slice(-2) === 'fd') {
        const units: number = Number.parseFloat(value.slice(0, -2));
        if (!Number.isFinite(units)) {
            return 0;
        }
        const degrees: number = Math.round(units / 32768 / 2);
        return degrees < 0 ? 360 - Math.abs(degrees) : Math.abs(degrees);
    }
    const plain: number = Number.parseFloat(value);
    return Number.isFinite(plain) ? plain : 0;
}

/**
 * DocIO `GetRotationAngle`: normalizes a rotation into 0..359 degrees.
 *
 * @param {number} rotation - Degrees.
 * @returns {number} The normalized degrees.
 * @private
 */
export function normalizeRotation(rotation: number): number {
    let value: number = rotation;
    if (value >= 360 || value <= -360) {
        value = value % 360;
    }
    if (value < 0) {
        value = 360 + value;
    }
    return value;
}

/**
 * Parse a VML boolean (`t`, `true`, `1`, `yes`, `on`) as true, anything else as false.
 *
 * @param {string | undefined} raw - The raw token.
 * @returns {boolean} The result.
 * @private
 */
export function parseVmlBoolean(raw: string | undefined): boolean {
    if (raw === undefined) {
        return false;
    }
    const value: string = raw.trim().toLowerCase();
    return value === 't' || value === 'true' || value === '1' || value === 'yes' || value === 'on';
}

/**
 * Parse a text watermark `font-size` token to points.
 *
 * `2in` is the Word automatic size and maps to 144 pt (DocIO quirk); other `in`
 * values are multiplied by 72; `pt` and bare numbers are points.
 *
 * @param {string | undefined} raw - The raw token.
 * @returns {number | undefined} The result.
 * @private
 */
export function parseFontSizePoints(raw: string | undefined): number | undefined {
    if (raw === undefined) {
        return undefined;
    }
    const value: string = raw.trim().toLowerCase();
    if (value === '2in') {
        return 144;
    }
    if (value.slice(-2) === 'in') {
        const inches: number = Number.parseFloat(value.slice(0, -2));
        return Number.isFinite(inches) ? inches * 72 : undefined;
    }
    const points: number = Number.parseFloat(value.slice(-2) === 'pt' ? value.slice(0, -2) : value);
    return Number.isFinite(points) ? points : undefined;
}

/**
 * Serialize a text watermark font size (DocIO writes `2in` for 36 and 144 pt).
 *
 * @param {number} size - Size in points.
 * @param {Function} formatPt - Point formatter.
 * @returns {string} The `font-size` value.
 * @private
 */
export function fontSizeToken(size: number, formatPt: (value: number) => string): string {
    if (size === 36 || size === 144) {
        return '2in';
    }
    return formatPt(size) + 'pt';
}
