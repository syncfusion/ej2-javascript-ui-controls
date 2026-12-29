/**
 * Worksheet sparklines (`x14:sparklineGroups` / `x14:sparklineGroup` / `x14:sparklines` / `x14:sparkline`).
 *
 * Sparklines are small charts that fit inside a single cell to show data trends.
 * They are stored in the worksheet extension list (`extLst`) under the Office 2010+
 * namespace (`x14`).
 *
 * Citations:
 * - ECMA-376-1 Part 1 (Office 2010+ extensions)
 * - Office Open XML specification for sparklineGroups
 * - docs/analysis/sparklines.md
 *
 * @private
 */

import { CellRange, formatA1, parseA1Range } from '../address/cell-address';
import { InvalidAddressError } from '../core/errors';



/**
 * Color representation in SpreadsheetML format (from styles/styles-xml.ts).
 */
export interface Color {
    readonly auto?: boolean;
    readonly indexed?: number;
    readonly rgb?: string;
    readonly theme?: number;
    readonly tint?: number;
    readonly rgbColor?: string;
}

/**
 * Defines the type of sparkline chart.
 */
export type SparklineType = 'line' | 'column' | 'stacked100';

/**
 * Defines how empty cells within sparkline data ranges are displayed.
 */
export type SparklineEmptyCells = 'gap' | 'zero' | 'span';

/**
 * Defines the vertical (Y-axis) scaling options for sparklines.
 */
export type SparklineVerticalAxisOptions = 'auto' | 'same' | 'custom';

/**
 * Configuration for a sparkline's vertical axis (Y-axis) scaling.
 * When `type` is `'custom'`, a custom value must be provided.
 */
export interface SparklineVerticalAxis {
    /**
     * The axis scaling type.
     * - `'auto'`: Automatic scaling per sparkline
     * - `'same'`: Same scale for all sparklines in group
     * - `'custom'`: Use the provided custom value
     */
    type: SparklineVerticalAxisOptions;

    /**
     * The custom value, required when `type` is `'custom'`.
     */
    customValue?: number;
}

/**
 * Represents a single sparkline within a sparkline group.
 * A sparkline is a small chart displayed in a cell that shows a data trend.
 */
export interface Sparkline {
    /**
     * The cell where this sparkline is displayed (e.g., 'E2').
     * Must be a single cell, not a range.
     */
    referenceCell: string;

    /**
     * The range of data values to plot in this sparkline (e.g., 'Sheet1!$A$2:$D$2').
     * Can be a single row or single column. Multiple ranges are not supported.
     */
    dataRange: string;
}

/**
 * Represents the collection of sparklines within a sparkline group.
 *
 * All sparklines in this collection share the same styling, colors, and configuration.
 * Sparklines are created only through {@link Sparklines.add}; the collection is read through
 * `count`, `get` and `toArray`.
 */
export interface Sparklines {
    /**
     * The number of sparklines in the collection.
     */
    readonly count: number;

    /**
     * Adds one sparkline per row (or per column when `isVertical` is true) of `dataRange`,
     * placing each in the matching cell of `referenceRange`.
     *
     * - `add('D6:G17', 'H6:H17')` creates 12 sparklines, one per row.
     * - `add('D6:G6', 'H6')` creates a single sparkline.
     * - `add('D6:G7', 'H6:I6')` maps the rows of the data range across the reference columns.
     *
     * The data range may be sheet-qualified (`Sheet1!$D$6:$G$17`); the prefix is kept on each sparkline.
     *
     * @param dataRange - the range holding the values to plot
     * @param referenceRange - the cell or range that receives the sparklines
     * @param isVertical - when true, each column of `dataRange` is plotted; defaults to false
     * @throws InvalidAddressError when an address is malformed or the reference range does not fit the data range
     */
    add(dataRange: string, referenceRange: string, isVertical?: boolean): void;

    /**
     * Gets the sparkline at the given zero-based index.
     *
     * @param index - zero-based position
     * @returns the sparkline, or undefined when the index is out of range
     */
    get(index: number): Sparkline | undefined;

    /**
     * Returns a copy of the sparklines as an array.
     *
     * @returns a new array holding the sparklines in order
     */
    toArray(): Sparkline[];

    /**
     * Removes a sparkline from the collection (XlsIO `Sparklines.Clear(sparkline)`).
     *
     * @param sparkline - a sparkline previously returned by `get` or `toArray`
     * @returns true when the sparkline was found and removed; false when it is not in this collection
     */
    remove(sparkline: Sparkline): boolean;
}

/**
 * Represents a sparkline group — a set of sparklines sharing common styling and display settings.
 * A group defines the type, colors, axis settings, and display flags for all contained sparklines.
 */
export interface SparklineGroup {
    /**
     * The type of sparklines in this group.
     * - `'line'`: Line sparkline
     * - `'column'`: Column/bar sparkline
     * - `'stacked100'`: Win/Loss sparkline (stacked 100%)
     */
    sparklineType: SparklineType;

    /**
     * The collection of sparklines in this group.
     */
    sparklines: Sparklines;

    // === Display Flags ===

    /**
     * Whether to show the horizontal axis (appears when data crosses zero).
     */
    displayAxis?: boolean;

    /**
     * Whether to show data in hidden rows and columns.
     */
    displayHiddenCells?: boolean;

    /**
     * Whether the plot data runs right to left instead of left to right.
     */
    plotRightToLeft?: boolean;

    /**
     * Whether to highlight the first data point with a marker/color.
     */
    showFirstPoint?: boolean;

    /**
     * Whether to highlight the last data point with a marker/color.
     */
    showLastPoint?: boolean;

    /**
     * Whether to highlight the highest data point with a marker/color.
     */
    showHighPoint?: boolean;

    /**
     * Whether to highlight the lowest data point with a marker/color.
     */
    showLowPoint?: boolean;

    /**
     * Whether to highlight negative values with a different color/marker.
     */
    showNegativePoint?: boolean;

    /**
     * Whether to show markers on each point in line sparklines.
     * Only applies when `sparklineType` is `'line'`.
     */
    showMarkers?: boolean;

    // === Colors ===

    /**
     * Color of the sparkline series.
     */
    sparklineColor?: Color;

    /**
     * Color of the horizontal axis (when `displayAxis` is true).
     */
    axisColor?: Color;

    /**
     * Color of the first data point (when `showFirstPoint` is true).
     */
    firstPointColor?: Color;

    /**
     * Color of the last data point (when `showLastPoint` is true).
     */
    lastPointColor?: Color;

    /**
     * Color of the highest data point (when `showHighPoint` is true).
     */
    highPointColor?: Color;

    /**
     * Color of the lowest data point (when `showLowPoint` is true).
     */
    lowPointColor?: Color;

    /**
     * Color of negative values (when `showNegativePoint` is true).
     */
    negativePointColor?: Color;

    /**
     * Color of point markers in line sparklines (when `showMarkers` is true).
     */
    markersColor?: Color;

    // === Axis Settings ===

    /**
     * Vertical (Y-axis) minimum scaling configuration.
     */
    verticalAxisMinimum?: SparklineVerticalAxis;

    /**
     * Vertical (Y-axis) maximum scaling configuration.
     */
    verticalAxisMaximum?: SparklineVerticalAxis;

    /**
     * How to display empty cells in the data range.
     * - `'gap'`: Leave a gap (default)
     * - `'zero'`: Treat as zero
     * - `'span'`: Continue the line across empty cells
     */
    displayEmptyCellsAs?: SparklineEmptyCells;

    // === Date Axis ===

    /**
     * Whether the horizontal axis represents dates instead of regular categories.
     */
    horizontalDateAxis?: boolean;

    /**
     * When `horizontalDateAxis` is true, the range containing date values for the X-axis.
     */
    horizontalDateAxisRange?: string;

    // === Line-specific Properties ===

    /**
     * The line weight for line sparklines (0 to 1584 EMUs).
     * Default is 0.75 points (converted to EMUs).
     */
    lineWeight?: number;
}

/**
 * Splits an optional sheet prefix (`Sheet1!`) from an A1 range and parses the range.
 *
 * @param address - range such as `D6:G17`, `$D$6` or `'My Sheet'!$D$6:$G$17`
 * @returns the sheet prefix (including `!`, or empty) and the parsed range
 * @throws InvalidAddressError when the range is malformed
 */
function splitSparklineRange(address: string): { prefix: string; range: CellRange } {
    const bang: number = address.lastIndexOf('!');
    const prefix: string = bang >= 0 ? address.slice(0, bang + 1) : '';
    try {
        return { prefix, range: parseA1Range(address.slice(bang + 1)) };
    } catch (err) {
        throw new InvalidAddressError(`Invalid sparkline range "${address}"`, { cause: err });
    }
}

/**
 * Formats a rectangular slice of a range as an A1 reference.
 *
 * @param prefix - sheet prefix to keep, or empty
 * @param startRow - first row (1-based)
 * @param startCol - first column (1-based)
 * @param endRow - last row (1-based)
 * @param endCol - last column (1-based)
 * @returns the A1 reference, a single cell when start and end coincide
 */
function formatSparklineRange(prefix: string, startRow: number, startCol: number, endRow: number, endCol: number): string {
    const first: string = formatA1(startRow, startCol);
    return prefix + (startRow === endRow && startCol === endCol ? first : `${first}:${formatA1(endRow, endCol)}`);
}

/**
 * Collection of sparklines in a group (mirrors XlsIO `ISparklines`). It does not extend `Array`,
 * so sparklines can only be created through `add`.
 *
 * @private
 */
export class SparklinesImpl implements Sparklines {
    private items: Sparkline[] = [];

    /**
     * The number of sparklines in the collection.
     *
     * @returns the count
     */
    public get count(): number {
        return this.items.length;
    }

    /**
     * Gets the sparkline at the given zero-based index.
     *
     * @param index - zero-based position
     * @returns the sparkline, or undefined when out of range
     */
    public get(index: number): Sparkline | undefined {
        return this.items[index];
    }

    /**
     * Returns a copy of the sparklines as an array.
     *
     * @returns a new array of the sparklines
     */
    public toArray(): Sparkline[] {
        return this.items.slice();
    }

    /**
     * Removes a sparkline from the collection.
     *
     * @param sparkline - the sparkline to remove
     * @returns true when removed; false when it is not in this collection
     */
    public remove(sparkline: Sparkline): boolean {
        const index: number = this.items.indexOf(sparkline);
        if (index < 0) {
            return false;
        }
        this.items.splice(index, 1);
        return true;
    }

    /**
     * Appends a sparkline read from a file, keeping its references exactly as stored.
     *
     * @param sparkline - the parsed sparkline
     * @private
     */
    public append(sparkline: Sparkline): void {
        this.items.push(sparkline);
    }

    /**
     * Adds sparklines mapping `dataRange` lines onto `referenceRange` cells.
     *
     * @param dataRange - range holding the values to plot
     * @param referenceRange - cell or range receiving the sparklines
     * @param isVertical - plot each column of `dataRange` instead of each row
     * @throws InvalidAddressError when an address is malformed or the reference range does not fit the data range
     */
    public add(dataRange: string, referenceRange: string, isVertical: boolean = false): void {
        const data: { prefix: string; range: CellRange } = splitSparklineRange(dataRange);
        const ref: CellRange = splitSparklineRange(referenceRange).range;
        const dRows: number = data.range.endRow - data.range.startRow + 1;
        const dCols: number = data.range.endCol - data.range.startCol + 1;
        const rRows: number = ref.endRow - ref.startRow + 1;
        const rCols: number = ref.endCol - ref.startCol + 1;

        const fits: boolean = isVertical ? rRows === dCols : rRows <= dRows && rCols <= dCols;
        if (!fits) {
            throw new InvalidAddressError(
                `The reference "${referenceRange}" for the location or data range "${dataRange}" is not valid.`);
        }

        const lines: number = isVertical ? dCols : dRows;
        const acrossColumns: boolean = rCols > 1 && rRows === 1;
        const slots: number = acrossColumns ? rCols : rRows;
        // Like XlsIO: when line and slot counts differ, every sparkline plots the whole data range.
        const wholeRange: boolean = lines !== slots;

        for (let i: number = 0; i < lines && i < slots; i++) {
            const dataRef: string = wholeRange ? formatSparklineRange(data.prefix, data.range.startRow, data.range.startCol,
                                                                       data.range.endRow, data.range.endCol)
                : isVertical
                    ? formatSparklineRange(data.prefix, data.range.startRow, data.range.startCol + i, data.range.endRow, data.range.startCol + i)
                    : formatSparklineRange(data.prefix, data.range.startRow + i, data.range.startCol, data.range.startRow + i, data.range.endCol);
            const refCell: string = acrossColumns ? formatA1(ref.startRow, ref.startCol + i) : formatA1(ref.startRow + i, ref.startCol);
            this.items.push({ dataRange: dataRef, referenceCell: refCell });
        }
    }
}

/**
 * Default SparklineGroup configuration.
 */
export const EMPTY_SPARKLINE_GROUP: SparklineGroup = {
    sparklineType: 'line',
    sparklines: new SparklinesImpl(),
    displayAxis: false,
    displayHiddenCells: false,
    plotRightToLeft: false,
    showFirstPoint: false,
    showLastPoint: false,
    showHighPoint: false,
    showLowPoint: false,
    showNegativePoint: false,
    showMarkers: false,
    displayEmptyCellsAs: 'gap',
    horizontalDateAxis: false,
    lineWeight: 0.75
};

/**
 * Default SparklineVerticalAxis configuration.
 */
export const EMPTY_SPARKLINE_VERTICAL_AXIS: SparklineVerticalAxis = {
    type: 'auto'
};

/**
 * Namespace URI for Office 2009+ sparklines extension.
 * Must match .NET XlsIO implementation and OOXML spec (ECMA-376).
 */
export const SPARKLINE_GROUPS_URI: string = 'http://schemas.microsoft.com/office/spreadsheetml/2009/9/main';

/**
 * Extension GUID for sparkline extension registration in worksheet ext element.
 * Used in ext/@uri attribute per MS-XLSX specification.
 * Format: {GUID} with mixed case (uppercase first 3 sections per MS-XLSX spec)
 */
export const SPARKLINE_EXTENSION_GUID: string = '{05C60535-1F16-4fd2-B633-F4F36F0B64E0}';

/**
 * XML namespace prefixes used in sparkline serialization.
 * x14: Office Open XML 2009+ extensions (sparklines)
 * xm: Excel function and table metadata
 */
export const SPARKLINE_NAMESPACES: { readonly x14: string; readonly xm: string } = {
    x14: 'http://schemas.microsoft.com/office/spreadsheetml/2009/9/main',
    xm: 'http://schemas.microsoft.com/office/excel/2006/main'
};

/**
 * Qualifies a formula reference with the worksheet name if not already qualified.
 *
 * Sparkline formulas must be qualified to be recognized by Excel. If a formula
 * is already qualified (contains '!'), it is preserved as-is. Otherwise, the
 * worksheet name is prepended.
 *
 * Examples:
 * - `'A2:D2'` → `'Sheet1!$A$2:$D$2'` (unqualified → qualified)
 * - `'Data!$A$2:$D$2'` → `'Data!$A$2:$D$2'` (already qualified → preserved)
 * - `'$A$2:$D$2'` → `'Sheet1!$A$2:$D$2'` (absolute, unqualified → qualified)
 *
 * @param formula - the formula reference to qualify
 * @param worksheetName - the name of the worksheet owning the sparkline
 * @returns the qualified formula reference
 */
export function qualifySparklineFormula(formula: string, worksheetName: string): string {
    if (!formula) {
        return formula;
    }

    // If already qualified (contains '!'), return as-is
    if (formula.indexOf('!') !== -1) {
        return formula;
    }

    // If starts with '=' (unlikely for sparkline formulas but handle it), return as-is
    if (formula.charAt(0) === '=') {
        return formula;
    }

    // Unqualified: prepend worksheet name
    // Worksheet name must be quoted if it contains spaces or special characters
    let qualifiedName: string = worksheetName;
    if (worksheetName.indexOf(' ') !== -1 || worksheetName.indexOf("'") !== -1) {
        // Quote and escape single quotes
        qualifiedName = "'" + worksheetName.replace(/'/g, "''") + "'";
    }

    // Make the reference absolute if it's not already
    // Only add $ prefix if not already present
    let absoluteFormula: string = formula;
    if (formula.charAt(0) !== '$') {
        // Add $ prefix to make absolute: A2:D2 → $A$2:$D$2
        // Pattern: (1+ uppercase letters)(1+ digits) → (prefix $)(letters)(prefix $)(digits)
        // Use negative lookbehind simulation: check if preceded by $
        // Split on ':' and process each part separately to avoid double-$
        const parts: string[] = formula.split(':');
        const absoluteParts: string[] = [];
        for (const part of parts) {
            if (part.charAt(0) === '$') {
                // Already absolute
                absoluteParts.push(part);
            } else {
                // Make absolute: A2 → $A$2
                const matched = part.match(/^([A-Z]+)(\d+)$/);
                if (matched) {
                    absoluteParts.push('$' + matched[1] + '$' + matched[2]);
                } else {
                    // Not a standard cell reference; leave as-is
                    absoluteParts.push(part);
                }
            }
        }
        absoluteFormula = absoluteParts.join(':');
    }

    return qualifiedName + '!' + absoluteFormula;
}

/**
 * Normalizes a color value to OOXML-compliant 8-digit ARGB format.
 *
 * Sparklines require OOXML-compliant ARGB hex values (e.g., 'FF0000FF' = opaque red).
 * - First 2 digits: Alpha (FF = fully opaque)
 * - Next 6 digits: RGB color
 *
 * @param color - the color to normalize
 * @returns the normalized 8-digit ARGB color string, or undefined
 */
export function normalizeSparklineColor(color: Color | undefined): string | undefined {
    if (!color) {
        return undefined;
    }

    // Extract hex value
    let hexValue: string | undefined;
    if (color.rgbColor) {
        hexValue = color.rgbColor.toUpperCase().replace(/^#/, '');
    } else if (color.rgb) {
        hexValue = color.rgb.toUpperCase().replace(/^#/, '');
    }

    if (!hexValue) {
        // Theme colors not supported in sparkline color attributes
        return undefined;
    }

    // Normalize to 8-digit ARGB: add alpha (FF) if only 6 digits (RGB)
    if (hexValue.length === 6) {
        // RGB format → ARGB with full opacity
        hexValue = 'FF' + hexValue;
    } else if (hexValue.length === 8) {
        // Already ARGB format
        // Validate it's valid hex
        if (!/^[0-9A-F]{8}$/.test(hexValue)) {
            return undefined;
        }
    } else {
        // Invalid format
        return undefined;
    }

    return hexValue;
}

/**
 * Serializes a SparklineGroup to OOXML attribute map.
 *
 * Returns attributes for the `x14:sparklineGroup` element.
 *
 * @param group - the sparkline group to serialize
 * @returns record of OOXML attributes
 */
export function serializeSparklineGroupAttributes(group: SparklineGroup): Record<string, string> {
    const attrs: Record<string, string> = {};

    // Type attribute
    // Note: stacked100 API type maps to OOXML "stacked" (not "columnStacked100")
    if (group.sparklineType === 'stacked100') {
        attrs['type'] = 'stacked';
    } else {
        attrs['type'] = group.sparklineType || 'line';
    }

    // Boolean flags
    if (group.displayAxis) {attrs['displayXAxis'] = '1'; }
    if (group.displayHiddenCells) {attrs['displayHidden'] = '1'; }
    if (group.plotRightToLeft) {attrs['rightToLeft'] = '1'; }
    if (group.showFirstPoint) {attrs['first'] = '1'; }
    if (group.showLastPoint) {attrs['last'] = '1'; }
    if (group.showHighPoint) {attrs['high'] = '1'; }
    if (group.showLowPoint) {attrs['low'] = '1'; }
    if (group.showNegativePoint) {attrs['negative'] = '1'; }
    if (group.showMarkers) {attrs['markers'] = '1'; }

    // Empty cells display
    // The OOXML default is 'zero', so 'gap' must be written explicitly (XlsIO does the same).
    if (group.displayEmptyCellsAs) {
        const mapping = { gap: 'gap', zero: 'zero', span: 'span' };
        attrs['displayEmptyCellsAs'] = mapping[group.displayEmptyCellsAs];
    }

    // Date axis
    if (group.horizontalDateAxis) {
        attrs['dateAxis'] = '1';
    }

    // Line weight (measured in points, not EMUs; MS-XLSX §2.6.7)
    if (group.lineWeight !== undefined && group.lineWeight !== 0.75) {
        attrs['lineWeight'] = group.lineWeight.toString();
    }

    // Vertical axis settings
    if (group.verticalAxisMinimum !== undefined && group.verticalAxisMinimum.type === 'custom' && group.verticalAxisMinimum.customValue !== undefined) {
        attrs['minAxisType'] = 'custom';
        attrs['manualMin'] = group.verticalAxisMinimum.customValue.toString();
    } else if (group.verticalAxisMinimum !== undefined && group.verticalAxisMinimum.type === 'same') {
        attrs['minAxisType'] = 'same';
    }

    if (group.verticalAxisMaximum !== undefined && group.verticalAxisMaximum.type === 'custom' && group.verticalAxisMaximum.customValue !== undefined) {
        attrs['maxAxisType'] = 'custom';
        attrs['manualMax'] = group.verticalAxisMaximum.customValue.toString();
    } else if (group.verticalAxisMaximum !== undefined && group.verticalAxisMaximum.type === 'same') {
        attrs['maxAxisType'] = 'same';
    }

    return attrs;
}

/**
 * Parses sparklineGroup attributes from OOXML.
 *
 * @param attrs - record of OOXML attributes
 * @returns partial sparkline group with parsed attributes
 */
export function parseSparklineGroupAttributes(attrs: Record<string, string>): Partial<SparklineGroup> {
    const group: Partial<SparklineGroup> = {};

    // Type
    // Accept both "stacked" (current) and "columnStacked100" (legacy) for stacked100 type
    const typeAttr = attrs['type'] || 'line';
    if (typeAttr === 'stacked' || typeAttr === 'columnStacked100') {
        group.sparklineType = 'stacked100';
    } else {
        group.sparklineType = (typeAttr as SparklineType) || 'line';
    }

    // Boolean flags
    group.displayAxis = attrs['displayXAxis'] === '1';
    group.displayHiddenCells = attrs['displayHidden'] === '1';
    group.plotRightToLeft = attrs['rightToLeft'] === '1';
    group.showFirstPoint = attrs['first'] === '1';
    group.showLastPoint = attrs['last'] === '1';
    group.showHighPoint = attrs['high'] === '1';
    group.showLowPoint = attrs['low'] === '1';
    group.showNegativePoint = attrs['negative'] === '1';
    group.showMarkers = attrs['markers'] === '1';

    // Empty cells
    const emptyCellsAttr = attrs['displayEmptyCellsAs'];
    if (emptyCellsAttr && ['gap', 'zero', 'span'].indexOf(emptyCellsAttr) !== -1) {
        group.displayEmptyCellsAs = emptyCellsAttr as SparklineEmptyCells;
    }

    // Date axis
    group.horizontalDateAxis = attrs['dateAxis'] === '1';

    // Line weight (parse as points directly; MS-XLSX §2.6.7)
    if (attrs['lineWeight']) {
        group.lineWeight = parseFloat(attrs['lineWeight']);
    }

    // Vertical axis settings
    if (attrs['minAxisType'] === 'custom' && attrs['manualMin']) {
        group.verticalAxisMinimum = {
            type: 'custom',
            customValue: parseFloat(attrs['manualMin'])
        };
    } else if (attrs['minAxisType'] === 'same') {
        group.verticalAxisMinimum = { type: 'same' };
    }

    if (attrs['maxAxisType'] === 'custom' && attrs['manualMax']) {
        group.verticalAxisMaximum = {
            type: 'custom',
            customValue: parseFloat(attrs['manualMax'])
        };
    } else if (attrs['maxAxisType'] === 'same') {
        group.verticalAxisMaximum = { type: 'same' };
    }

    return group;
}

/**
 * Finds first child element by local name (namespace-aware).
 * Replaces invalid CSS selector [local-name()="..."] with DOM traversal.
 *
 * @param parent - parent element to search
 * @param localName - local name (without namespace prefix) to match
 * @returns first matching child element, or null
 */
function findChildByLocalName(parent: Element | null | undefined, localName: string): Element | null {
    if (!parent) {
        return null;
    }
    for (let i = 0; i < parent.childNodes.length; i++) {
        const child = parent.childNodes[i];
        if (child.nodeType === 1) { // Element node
            const element = child as Element;
            // Check if local name matches (strip namespace prefix if present)
            const childLocalName = element.nodeName.indexOf(':') !== -1 ?
                element.nodeName.substring(element.nodeName.indexOf(':') + 1) :
                element.nodeName;
            if (childLocalName === localName) {
                return element;
            }
        }
    }
    return null;
}

/**
 * Finds all child elements by local name (namespace-aware).
 * Replaces invalid CSS selector [local-name()="..."] with DOM traversal.
 *
 * @param parent - parent element to search
 * @param localName - local name (without namespace prefix) to match
 * @returns array of matching child elements
 */
function findChildrenByLocalName(parent: Element | null | undefined, localName: string): Element[] {
    const results: Element[] = [];
    if (!parent) {
        return results;
    }
    for (let i = 0; i < parent.childNodes.length; i++) {
        const child = parent.childNodes[i];
        if (child.nodeType === 1) { // Element node
            const element = child as Element;
            // Check if local name matches (strip namespace prefix if present)
            const childLocalName = element.nodeName.indexOf(':') !== -1 ?
                element.nodeName.substring(element.nodeName.indexOf(':') + 1) :
                element.nodeName;
            if (childLocalName === localName) {
                results.push(element);
            }
        }
    }
    return results;
}

/**
 * Parses color element and returns a Color object.
 *
 * Handles `srgbClr` (RGB) and `schemeClr` (theme) attributes.
 *
 * @param element - the color element to parse
 * @returns the parsed Color object, or undefined if no valid color found
 */
function parseColorFromElement(element: Element): Color | undefined {
    const rgb = element.getAttribute('rgb');
    if (rgb) {
        return { rgb: rgb.toUpperCase() };
    }

    const indexed = element.getAttribute('indexed');
    if (indexed) {
        return { indexed: parseInt(indexed, 10) };
    }

    if (element.getAttribute('auto') !== null) {
        return { auto: true };
    }

    // Theme color support (schemeClr child element)
    const schemeClr = findChildByLocalName(element, 'schemeClr');
    if (schemeClr) {
        const themeAttr = schemeClr.getAttribute('val');
        if (themeAttr) {
            const theme = parseInt(themeAttr, 10);
            // Check for tint element (lumMod)
            const tintEl = findChildByLocalName(schemeClr, 'lumMod');
            if (tintEl) {
                const lumMod = parseInt(tintEl.getAttribute('val') || '100000', 10);
                const tint = Math.round((lumMod - 100000) / 1000);
                return { theme, tint };
            }
            return { theme };
        }
    }

    return undefined;
}

/**
 * Parses `x14:sparklineGroups` XML element and returns sparkline groups.
 * Returns an empty array if the element is not found or is malformed.
 *
 * @param extElement - The `ext` element containing sparklineGroups
 * @returns Array of parsed SparklineGroup objects
 */
export function parseSparklineGroupsXml(extElement: Element | null | undefined): SparklineGroup[] {
    if (!extElement) {return []; }

    const groups: SparklineGroup[] = [];

    // The extElement parameter is the <extLst> wrapper element.
    // Sparkline data is nested in a child <ext> element with the sparkline extension URI.
    // Find the <ext> element by matching the URI (case-insensitive).
    let extChildElement: Element | null = null;
    const sparklineUriLower = SPARKLINE_EXTENSION_GUID.toLowerCase();

    // Iterate through <ext> children to find the one with our extension URI
    for (let i = 0; i < extElement.childNodes.length; i++) {
        const child = extElement.childNodes[i];
        if (child.nodeType === 1) { // Element node
            const element = child as Element;
            // Check if this is an <ext> element
            const childLocalName = element.nodeName.indexOf(':') !== -1 ?
                element.nodeName.substring(element.nodeName.indexOf(':') + 1) :
                element.nodeName;

            if (childLocalName === 'ext') {
                // Check if this <ext> has our sparkline extension URI (case-insensitive)
                const uri = element.getAttribute('uri');
                if (uri && uri.toLowerCase() === sparklineUriLower) {
                    extChildElement = element;
                    break;
                }
            }
        }
    }

    if (!extChildElement) {return []; }

    // Now find the x14:sparklineGroups element inside the <ext> element
    const sparklineGroupsEl = findChildByLocalName(extChildElement, 'sparklineGroups');

    if (!sparklineGroupsEl) {return []; }

    // Iterate over x14:sparklineGroup elements using namespace-aware traversal
    const groupElements = findChildrenByLocalName(sparklineGroupsEl, 'sparklineGroup');

    for (const groupEl of groupElements) {
        const attrs = parseAttrMap(groupEl);
        const group: SparklineGroup = {
            ...EMPTY_SPARKLINE_GROUP,
            ...parseSparklineGroupAttributes(attrs),
            sparklines: parseSparklines(groupEl)
        };

        // Parse colors
        const colorSeries = findChildByLocalName(groupEl, 'colorSeries');
        if (colorSeries) {
            const color = parseColorFromElement(colorSeries);
            if (color) {group.sparklineColor = color; }
        }

        const colorNegative = findChildByLocalName(groupEl, 'colorNegative');
        if (colorNegative) {
            const color = parseColorFromElement(colorNegative);
            if (color) {group.negativePointColor = color; }
        }

        const colorAxis = findChildByLocalName(groupEl, 'colorAxis');
        if (colorAxis) {
            const color = parseColorFromElement(colorAxis);
            if (color) {group.axisColor = color; }
        }

        const colorMarkers = findChildByLocalName(groupEl, 'colorMarkers');
        if (colorMarkers) {
            const color = parseColorFromElement(colorMarkers);
            if (color) {group.markersColor = color; }
        }

        const colorFirst = findChildByLocalName(groupEl, 'colorFirst');
        if (colorFirst) {
            const color = parseColorFromElement(colorFirst);
            if (color) {group.firstPointColor = color; }
        }

        const colorLast = findChildByLocalName(groupEl, 'colorLast');
        if (colorLast) {
            const color = parseColorFromElement(colorLast);
            if (color) {group.lastPointColor = color; }
        }

        const colorHigh = findChildByLocalName(groupEl, 'colorHigh');
        if (colorHigh) {
            const color = parseColorFromElement(colorHigh);
            if (color) {group.highPointColor = color; }
        }

        const colorLow = findChildByLocalName(groupEl, 'colorLow');
        if (colorLow) {
            const color = parseColorFromElement(colorLow);
            if (color) {group.lowPointColor = color; }
        }

        // Parse date axis data if present
        const dateAxisData = findChildByLocalName(groupEl, 'dateAxisData');
        if (dateAxisData) {
            const formulaEl = findChildByLocalName(dateAxisData, 'f');
            if (formulaEl && formulaEl.textContent) {
                group.horizontalDateAxisRange = formulaEl.textContent;
            }
        }

        groups.push(group);
    }

    return groups;
}

/**
 * Parses sparklines collection from a sparklineGroup element.
 *
 * @param groupEl - the x14:sparklineGroup element
 * @returns the parsed sparklines
 */
function parseSparklines(groupEl: Element): SparklinesImpl {
    const entries: SparklinesImpl = new SparklinesImpl();

    const sparklinesEl: Element | null = findChildByLocalName(groupEl, 'sparklines');
    if (!sparklinesEl) {
        return entries;
    }

    const sparklineElements: Element[] = findChildrenByLocalName(sparklinesEl, 'sparkline');

    for (const sparklineEl of sparklineElements) {
        const dataRangeEl: Element | null = findChildByLocalName(sparklineEl, 'f');
        const refCellEl: Element | null = findChildByLocalName(sparklineEl, 'sqref');

        if (dataRangeEl !== null && dataRangeEl.textContent && refCellEl !== null && refCellEl.textContent) {
            entries.append({
                dataRange: dataRangeEl.textContent.trim(),
                referenceCell: refCellEl.textContent.trim()
            });
        }
    }

    return entries;
}

/**
 * Serializes a single color to an element with RGB attribute.
 *
 * @param ns - XML namespace URI
 * @param tagName - element tag name
 * @param color - color to serialize, or undefined
 * @returns the created element, or null if color is undefined
 */
function serializeColorToElement(ns: string, tagName: string, color: Color | undefined): Element | null {
    if (!color) {
        return null;
    }

    const el: Element = document.createElementNS(ns, tagName);

    // Try RGB first (normalized to 8-digit ARGB)
    if (color.rgb || color.rgbColor) {
        const normalizedRgb: string | undefined = normalizeSparklineColor(color);
        if (normalizedRgb) {
            el.setAttribute('rgb', normalizedRgb);
            return el;
        }
    }

    if (color.indexed !== undefined) {
        el.setAttribute('indexed', color.indexed.toString());
        return el;
    }

    if (color.auto) {
    // auto is a flag attribute (no value needed in some schemas)
        el.setAttribute('auto', '1');
        return el;
    }

    if (color.theme !== undefined) {
    // Create schemeClr child element for theme colors
        const schemeClr: Element = document.createElementNS(SPARKLINE_NAMESPACES.x14, 'schemeClr');
        schemeClr.setAttribute('val', color.theme.toString());

        if (color.tint !== undefined && color.tint !== 0) {
            const lumMod: Element = document.createElementNS(SPARKLINE_NAMESPACES.x14, 'lumMod');
            lumMod.setAttribute('val', (color.tint * 1000 + 100000).toString());
            schemeClr.appendChild(lumMod);
        }

        el.appendChild(schemeClr);
        return el;
    }

    return null;
}

/**
 * Serializes sparkline groups to `x14:sparklineGroups` XML element.
 *
 * Returns null if there are no groups or all groups are empty.
 *
 * @param groups - array of sparkline groups to serialize
 * @returns the x14:sparklineGroups element, or null if empty
 */
export function serializeSparklineGroupsXml(groups: SparklineGroup[], worksheetName?: string): Element | null {
    if (!groups || groups.length === 0) {
        return null;
    }

    // Filter out empty groups
    const nonEmptyGroups: SparklineGroup[] = groups.filter((g: SparklineGroup) => g.sparklines && g.sparklines.count > 0);
    if (nonEmptyGroups.length === 0) {
        return null;
    }

    const ns: string = SPARKLINE_NAMESPACES.x14;
    const xmNs: string = SPARKLINE_NAMESPACES.xm;

    const sparklineGroupsEl: Element = document.createElementNS(ns, 'x14:sparklineGroups');

    for (const group of nonEmptyGroups) {
        const groupEl: Element = document.createElementNS(ns, 'x14:sparklineGroup');

        // Add attributes
        const attrs: Record<string, string> = serializeSparklineGroupAttributes(group);
        for (const key of Object.keys(attrs)) {
            groupEl.setAttribute(key, attrs[key]);
        }

        // Add colors in order (OOXML canonical order)
        if (group.sparklineColor) {
            const colorEl: Element | null = serializeColorToElement(ns, 'x14:colorSeries', group.sparklineColor);
            if (colorEl) {
                groupEl.appendChild(colorEl);
            }
        }

        if (group.negativePointColor) {
            const colorEl: Element | null = serializeColorToElement(ns, 'x14:colorNegative', group.negativePointColor);
            if (colorEl) {
                groupEl.appendChild(colorEl);
            }
        }

        if (group.axisColor) {
            const colorEl: Element | null = serializeColorToElement(ns, 'x14:colorAxis', group.axisColor);
            if (colorEl) {
                groupEl.appendChild(colorEl);
            }
        }

        if (group.markersColor) {
            const colorEl: Element | null = serializeColorToElement(ns, 'x14:colorMarkers', group.markersColor);
            if (colorEl) {
                groupEl.appendChild(colorEl);
            }
        }

        if (group.firstPointColor) {
            const colorEl: Element | null = serializeColorToElement(ns, 'x14:colorFirst', group.firstPointColor);
            if (colorEl) {
                groupEl.appendChild(colorEl);
            }
        }

        if (group.lastPointColor) {
            const colorEl: Element | null = serializeColorToElement(ns, 'x14:colorLast', group.lastPointColor);
            if (colorEl) {
                groupEl.appendChild(colorEl);
            }
        }

        if (group.highPointColor) {
            const colorEl: Element | null = serializeColorToElement(ns, 'x14:colorHigh', group.highPointColor);
            if (colorEl) {
                groupEl.appendChild(colorEl);
            }
        }

        if (group.lowPointColor) {
            const colorEl: Element | null = serializeColorToElement(ns, 'x14:colorLow', group.lowPointColor);
            if (colorEl) {
                groupEl.appendChild(colorEl);
            }
        }

        // Add date axis data if present
        if (group.horizontalDateAxis && group.horizontalDateAxisRange) {
            const dateAxisDataEl: Element = document.createElementNS(ns, 'x14:dateAxisData');
            const fEl: Element = document.createElementNS(xmNs, 'xm:f');
            // Qualify date axis formula if worksheetName provided
            fEl.textContent = worksheetName ? qualifySparklineFormula(group.horizontalDateAxisRange, worksheetName) : group.horizontalDateAxisRange;
            dateAxisDataEl.appendChild(fEl);
            groupEl.appendChild(dateAxisDataEl);
        }

        // Add sparklines collection
        const sparklinesEl: Element = document.createElementNS(ns, 'x14:sparklines');
        for (const sparkline of group.sparklines.toArray()) {
            const sparklineEl: Element = document.createElementNS(ns, 'x14:sparkline');

            const fEl: Element = document.createElementNS(xmNs, 'xm:f');
            // Qualify dataRange formula if worksheetName provided
            fEl.textContent = worksheetName ? qualifySparklineFormula(sparkline.dataRange, worksheetName) : sparkline.dataRange;
            sparklineEl.appendChild(fEl);

            const sqrefEl: Element = document.createElementNS(xmNs, 'xm:sqref');
            sqrefEl.textContent = sparkline.referenceCell;
            sparklineEl.appendChild(sqrefEl);

            sparklinesEl.appendChild(sparklineEl);
        }
        groupEl.appendChild(sparklinesEl);

        sparklineGroupsEl.appendChild(groupEl);
    }

    return sparklineGroupsEl.children.length > 0 ? sparklineGroupsEl : null;
}

/**
 * Helper to parse XML attributes into a record.
 *
 * Re-export from core XML utilities if available, otherwise define locally.
 *
 * @param element - the element to extract attributes from
 * @returns record of attribute name-value pairs
 */
function parseAttrMap(element: Element): Record<string, string> {
    const attrs: Record<string, string> = {};
    for (let i = 0; i < element.attributes.length; i++) {
        const attr = element.attributes[i];
        // SECURITY: Element attributes are safe; no injection possible
        // tslint:disable:no-object-literal-type-assertion
        attrs[attr.name] = attr.value;
    }
    return attrs;
}

/**
 * Host interface for the sparkline groups collection.
 *
 * The worksheet provides a hook to mark itself as dirty when sparklines change.
 *
 * @private
 */
export interface SparklineGroupsHost {
    /**
     * Mark the worksheet as modified.
     */
    markDirty(): void;
}

/**
 * Implementation of the sparkline groups collection.
 *
 * Provides array-like access with add/remove semantics.
 *
 * @private
 */
export class SparklineGroupsImpl extends Array<SparklineGroup> {
    private host: SparklineGroupsHost | undefined;

    /**
     * Constructor for SparklineGroupsImpl.
     *
     * When extending Array with ES5 transpilation, the prototype chain must be
     * explicitly restored to ensure instance methods are accessible. Without this,
     * the compiled collection lacks SparklineGroupsImpl methods, causing runtime
     * errors like "bindHost is not a function" when the workbook initializes.
     */
    public constructor() {
        super();
        // Restore prototype chain for ES5 compatibility
        Object.setPrototypeOf(this, SparklineGroupsImpl.prototype);
    }

    /**
     * Bind the host so we can notify it of changes.
     *
     * @param host - the host to bind
     */
    public bindHost(host: SparklineGroupsHost): void {
        this.host = host;
    }

    /**
     * Add a new sparkline group.
     *
     * @returns the new sparkline group
     */
    public add(): SparklineGroup {
        // New groups default every colour to black (matches XlsIO); the parser keeps absent colours absent.
        const group: SparklineGroup = {
            ...EMPTY_SPARKLINE_GROUP,
            sparklineColor: { rgb: 'FF000000' },
            negativePointColor: { rgb: 'FF000000' },
            axisColor: { rgb: 'FF000000' },
            markersColor: { rgb: 'FF000000' },
            firstPointColor: { rgb: 'FF000000' },
            lastPointColor: { rgb: 'FF000000' },
            highPointColor: { rgb: 'FF000000' },
            lowPointColor: { rgb: 'FF000000' },
            sparklines: new SparklinesImpl()
        };
        this.push(group);
        this.markDirty();
        return group;
    }

    /**
     * Remove a sparkline group by index.
     *
     * @param index - zero-based index of group to remove
     */
    public removeAt(index: number): void {
        if (index >= 0 && index < this.length) {
            this.splice(index, 1);
            this.markDirty();
        }
    }

    /**
     * Remove a sparkline group by reference.
     *
     * @param group - the group to remove
     */
    public remove(group: SparklineGroup): void {
        const index = this.indexOf(group);
        if (index >= 0) {
            this.removeAt(index);
        }
    }

    /**
     * Mark the worksheet as dirty to force serialization.
     */
    private markDirty(): void {
        if (this.host) {
            this.host.markDirty();
        }
    }

    /**
     * Convert to serialization model for worksheet XML output.
     *
     * @returns the model ready for serialization
     */
    public toModel(): SparklineGroupsModel {
        return {
            entries: Array.from(this),
            extraAttrsXml: ''
        };
    }
}

/**
 * Public API interface for sparkline groups collection.
 *
 * Provides read/write access to sparklines on a worksheet.
 */
export interface SparklineGroups extends ReadonlyArray<SparklineGroup> {
    /**
     * Add a new sparkline group.
     *
     * @returns the new group, ready for configuration
     */
    add(): SparklineGroup;

    /**
     * Remove a sparkline group by index.
     *
     * @param index - zero-based index of group to remove
     */
    removeAt(index: number): void;

    /**
     * Remove a sparkline group by reference.
     *
     * @param group - the group to remove
     */
    remove(group: SparklineGroup): void;
}

/**
 * Model for sparkline groups parsed from/serialized to OOXML.
 *
 * @private
 */
export interface SparklineGroupsModel {
    /**
     * Parsed sparkline groups from worksheet extLst.
     *
     * Empty when absent or all groups soft-skipped.
     */
    readonly entries: ReadonlyArray<SparklineGroup>;

    /**
     * Extra XML attributes (for forward compatibility).
     */
    readonly extraAttrsXml: string;
}

/**
 * Empty sparkline groups model (no sparklines parsed).
 *
 * @private
 */
export const EMPTY_SPARKLINE_GROUPS_MODEL: SparklineGroupsModel = {
    entries: [],
    extraAttrsXml: ''
};
