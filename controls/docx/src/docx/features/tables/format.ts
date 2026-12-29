/**
 * Table / row / cell format facades and positioning.
 *
 * @public
 */
import { Revision } from '../revisions/collection';
import { TableRow } from './index';
import { FormatBase } from '../document/format-base';
import { createTableBordersHost, createCellBordersHost, Borders } from './borders';
import { Paddings, PaddingsHost } from './paddings';
import {
    readTableAlignment,
    readTableBorders,
    readTableCellMargins,
    readTableBidi,
    readTableCellSpacing,
    readTableIndent,
    readTableLayout,
    readTablePreferredWidth,
    readTableShading,
    readTableStyle,
    writeTableAlignment,
    writeTableBorders,
    writeTableCellMargins,
    writeTableBidi,
    writeTableCellSpacing,
    writeTableIndent,
    emptyPropsToUndefined,
    writeTableLayout,
    writeTablePreferredWidth,
    writeTableShading,
    TableAlignment,
    TableBorders,
    TableCellMargins,
    TableLayout,
    TableShading,
    TableWidth,
    twipsToPoint,
    pointToTwips, TableCellBorders
} from './tbl-pr';
import {
    readRowAlignment,
    readRowCantSplit,
    readRowGridCount,
    readRowGridWidth,
    readRowHeight,
    readRowIsHeader,
    readRowShading,
    writeRowCantSplit,
    writeRowGridCount,
    writeRowGridWidth,
    writeRowShading
} from './tr-pr';
import {
    readCellBorders,
    readCellFitText,
    readCellMargins,
    readCellNoWrap,
    readCellShading,
    readCellTextDirection,
    readCellVerticalAlignment,
    readGridSpan,
    readHorizontalMerge,
    readIsSamePaddingsAsTable,
    readVerticalMerge,
    writeCellBorders,
    writeCellFitText,
    writeCellMargins,
    writeCellNoWrap,
    writeCellShading,
    writeCellTextDirection,
    writeCellVerticalAlignment,
    writeGridSpan,
    writeHorizontalMerge,
    writeIsSamePaddingsAsTable,
    writeVerticalMerge,
    TableCellTextDirection,
    TableCellVerticalAlignment,
    readCellHideMark,
    writeCellHideMark,
    readCellPreferredWidth,
    writeCellPreferredWidth
} from './tc-pr';
import {
    readTablePositioning,
    writeTablePositioning,
    TablePositioningBag
} from './tbl-pr-positioning';
import { OpenXmlElement } from '../../core/xml/index';
import { elementChildren, wmlElement } from '../document/wml';
import { HorizontalAlignment, VerticalAlignment } from '../images/layout-types';

const CELL_TEXT_DIRECTIONS: Set<string> = new Set<string>(
    ['lr', 'rl', 'tb', 'btLr', 'lrV', 'rlV', 'tbV', 'lrTb', 'tbRl', 'lrTbV', 'tbRlV', 'tbLrV']
);
import { Color, colorToHexWire, normalizeColorHex } from '../document/color';

/**
 * Specifies the shading texture of a table cell. Each member maps to the `w:shd/@w:val` pattern token;
 * members without a WordprocessingML pattern (for example 2.5 percent steps) cannot be serialized.
 *
 * @private
 */
export enum TextureStyle {
    /** Specifies no texture. */
    TextureNone = 'clear',
    /** Specifies solid shading. */
    TextureSolid = 'solid',
    /** Specifies 2.5 percent shading. */
    Texture2Pt5Percent = 'pct2_5',
    /** Specifies 5 percent shading. */
    Texture5Percent = 'pct5',
    /** Specifies 7.5 percent shading. */
    Texture7Pt5Percent = 'pct7_5',
    /** Specifies 10 percent shading. */
    Texture10Percent = 'pct10',
    /** Specifies 12.5 percent shading. */
    Texture12Pt5Percent = 'pct12',
    /** Specifies 15 percent shading. */
    Texture15Percent = 'pct15',
    /** Specifies 17.5 percent shading. */
    Texture17Pt5Percent = 'pct17_5',
    /** Specifies 20 percent shading. */
    Texture20Percent = 'pct20',
    /** Specifies 22.5 percent shading. */
    Texture22Pt5Percent = 'pct22_5',
    /** Specifies 25 percent shading. */
    Texture25Percent = 'pct25',
    /** Specifies 27.5 percent shading. */
    Texture27Pt5Percent = 'pct27_5',
    /** Specifies 30 percent shading. */
    Texture30Percent = 'pct30',
    /** Specifies 32.5 percent shading. */
    Texture32Pt5Percent = 'pct32_5',
    /** Specifies 35 percent shading. */
    Texture35Percent = 'pct35',
    /** Specifies 37.5 percent shading. */
    Texture37Pt5Percent = 'pct37',
    /** Specifies 40 percent shading. */
    Texture40Percent = 'pct40',
    /** Specifies 42.5 percent shading. */
    Texture42Pt5Percent = 'pct42_5',
    /** Specifies 45 percent shading. */
    Texture45Percent = 'pct45',
    /** Specifies 47.5 percent shading. */
    Texture47Pt5Percent = 'pct47_5',
    /** Specifies 50 percent shading. */
    Texture50Percent = 'pct50',
    /** Specifies 52.5 percent shading. */
    Texture52Pt5Percent = 'pct52_5',
    /** Specifies 55 percent shading. */
    Texture55Percent = 'pct55',
    /** Specifies 57.5 percent shading. */
    Texture57Pt5Percent = 'pct57_5',
    /** Specifies 60 percent shading. */
    Texture60Percent = 'pct60',
    /** Specifies 62.5 percent shading. */
    Texture62Pt5Percent = 'pct62',
    /** Specifies 65 percent shading. */
    Texture65Percent = 'pct65',
    /** Specifies 67.5 percent shading. */
    Texture67Pt5Percent = 'pct67_5',
    /** Specifies 70 percent shading. */
    Texture70Percent = 'pct70',
    /** Specifies 72.5 percent shading. */
    Texture72Pt5Percent = 'pct72_5',
    /** Specifies 75 percent shading. */
    Texture75Percent = 'pct75',
    /** Specifies 77.5 percent shading. */
    Texture77Pt5Percent = 'pct77_5',
    /** Specifies 80 percent shading. */
    Texture80Percent = 'pct80',
    /** Specifies 82.5 percent shading. */
    Texture82Pt5Percent = 'pct82_5',
    /** Specifies 85 percent shading. */
    Texture85Percent = 'pct85',
    /** Specifies 87.5 percent shading. */
    Texture87Pt5Percent = 'pct87',
    /** Specifies 90 percent shading. */
    Texture90Percent = 'pct90',
    /** Specifies 92.5 percent shading. */
    Texture92Pt5Percent = 'pct92_5',
    /** Specifies 95 percent shading. */
    Texture95Percent = 'pct95',
    /** Specifies 97.5 percent shading. */
    Texture97Pt5Percent = 'pct97_5',
    /** Specifies the horizontal texture. */
    TextureHorizontal = 'thinHorzStripe',
    /** Specifies the vertical texture. */
    TextureVertical = 'thinVertStripe',
    /** Specifies the diagonal down texture. */
    TextureDiagonalDown = 'thinReverseDiagStripe',
    /** Specifies the diagonal up texture. */
    TextureDiagonalUp = 'thinDiagStripe',
    /** Specifies the cross texture. */
    TextureCross = 'thinHorzCross',
    /** Specifies the diagonal cross texture. */
    TextureDiagonalCross = 'thinDiagCross',
    /** Specifies the dark horizontal texture. */
    TextureDarkHorizontal = 'horzStripe',
    /** Specifies the dark vertical texture. */
    TextureDarkVertical = 'vertStripe',
    /** Specifies the dark diagonal down texture. */
    TextureDarkDiagonalDown = 'reverseDiagStripe',
    /** Specifies the dark diagonal up texture. */
    TextureDarkDiagonalUp = 'diagStripe',
    /** Specifies the dark cross texture. */
    TextureDarkCross = 'horzCross',
    /** Specifies the dark diagonal cross texture. */
    TextureDarkDiagonalCross = 'diagCross',
    /** Specifies the nil texture. */
    TextureNil = 'nil'
}

function textureStyleValues(): TextureStyle[] {
    return Object.keys(TextureStyle).map((k: string) => TextureStyle[k as keyof typeof TextureStyle]);
}

/**
 * Horizontal merge / vertical merge token.
 *
 * @public
 */
export enum CellMerge {
    /** Specifies the none merge. */
    None = 'none',
    /** Specifies the start merge. */
    Start = 'start',
    /** Specifies the continue merge. */
    Continue = 'continue'
}

/**
 * Horizontal origin for floating table position.
 *
 * @public
 */
export enum TableHorizontalOrigin {
    /** Specifies the margin origin. */
    Margin = 'margin',
    /** Specifies the page origin. */
    Page = 'page',
    /** Specifies the column origin. */
    Column = 'column'
}

/**
 * Vertical origin for floating table position.
 *
 * @public
 */
export enum TableVerticalOrigin {
    /** Specifies the margin origin. */
    Margin = 'margin',
    /** Specifies the page origin. */
    Page = 'page',
    /** Specifies the paragraph origin. */
    Paragraph = 'paragraph'
}

/**
 * @private
 */
export interface TableFormatHost {
    readTblPr(): OpenXmlElement;
    writeTblPr(next: OpenXmlElement): void;
    /**
     * The library paints `tableFormat.backColor` onto each cell's `w:tcPr/w:shd`
     * so Word shows the fill even when table-level shading alone is insufficient.
     * Optional so style-only hosts need not implement cell walks.
     */
    applyTableBackColorToCells?(fill: string | undefined): void;
}

/**
 * @private
 */
export interface RowFormatHost {
    readTrPr(): OpenXmlElement | undefined;
    writeTrPr(next: OpenXmlElement | undefined): void;
    /** The row `w:tblPrEx` (table property exceptions), when the host supports it. */
    readTblPrEx?(): OpenXmlElement | undefined;
    writeTblPrEx?(next: OpenXmlElement | undefined): void;
    /** The owning table `w:tblPr` (inherited when the row has no exception). */
    readOwnerTblPr?(): OpenXmlElement | undefined;
    /** The row that owns the format (the .NET `RowFormat.OwnerRow`). */
    readOwnerRow?(): TableRow | undefined;
}

/**
 * @private
 */
export interface CellFormatHost {
    readTcPr(): OpenXmlElement | undefined;
    writeTcPr(next: OpenXmlElement | undefined): void;
    /** The row format of the owning row, which supplies inherited borders and paddings. */
    readOwnerRowFormat?(): RowFormat | undefined;
}

function shdFill(shd: TableShading | undefined): string | undefined {
    return shd == null ? undefined : shd.fill;
}

/**
 * Gets the texture of a shading.
 *
 * @param {TableShading | undefined} shd - The shading.
 * @returns {TextureStyle | undefined} The texture, or undefined when the shading has no known pattern.
 * @private
 */
export function shdTexture(shd: TableShading | undefined): TextureStyle | undefined {
    const pattern: string | undefined = shd === undefined ? undefined : shd.pattern;
    return textureStyleValues().find((texture: TextureStyle) => texture === pattern);
}

/**
 * Normalize table/row/cell shading fill input to OOXML wire (`RRGGBB` / `'auto'`).
 * {@link Color} becomes hex. {@link Color.Transparent} and empty tokens clear fill
 * (`undefined`) — never invent `fill="auto"` for “no color” authoring.
 * Explicit string `'auto'` is preserved for load-path / intentional wire parity.
 * Strings may include a leading `#`; unknown non-hex tokens pass through for load-path compatibility.
 *
 * @param {string | Color} value - The value.
 * @returns {string | undefined} The result.
 * @private
 */
function shadingFillToWire(value: string | Color): string | undefined {
    if (typeof value === 'number') {
        const hex: string = colorToHexWire(value);
        // Transparent (empty hex) clears fill; do not map to wire `auto`.
        return hex.length > 0 ? hex : undefined;
    }
    const raw: string = value.trim();
    if (raw.length === 0) {
        return undefined;
    }
    if (raw.toLowerCase() === 'auto') {
        return 'auto';
    }
    const hex: string = normalizeColorHex(raw);
    return hex !== undefined ? hex : value;
}

/**
 * Build a `w:shd` bag from a fill wire value.
 * When a fill is authored, default `pattern` to `clear` and `color` to `auto`
 * unless previous shading already set them.
 * Never invents `fill: 'auto'` unless the caller passed that wire value.
 * Clearing fill drops a default-only remainder (`clear`/`auto`) so bare
 * `w:shd` without a real fill is not left behind.
 *
 * @param {string | undefined} fill - The fill.
 * @param {TableShading | undefined} prev - The prev.
 * @returns {TableShading | undefined} The result.
 * @private
 */
function shdFromFill(fill: string | undefined, prev: TableShading | undefined): TableShading | undefined {
    if (fill === undefined) {
        if (prev === undefined) {
            return undefined;
        }
        const patternLeft: string = prev.pattern;
        const colorLeft: string = prev.color;
        // clear + auto (or absent) is only the Word default envelope for a real fill.
        const onlyDocIoDefaults: boolean =
            (patternLeft === undefined || patternLeft === 'clear') &&
            (colorLeft === undefined || colorLeft === 'auto');
        if (onlyDocIoDefaults) {
            return undefined;
        }
        if (colorLeft === undefined && patternLeft === undefined) {
            return undefined;
        }
        return {
            ...(colorLeft !== undefined ? { color: colorLeft } : {}),
            ...(patternLeft !== undefined ? { pattern: patternLeft } : {})
        };
    }
    // Word cell/table backColor: val="clear" color="auto" fill="<hex|auto>"
    const pattern: string =
        prev !== undefined && prev.pattern !== undefined && prev.pattern.length > 0
            ? prev.pattern
            : 'clear';
    const color: string =
        prev !== undefined && prev.color !== undefined && prev.color.length > 0
            ? prev.color
            : 'auto';
    return {
        fill: fill,
        color: color,
        pattern: pattern
    };
}

function checkGridWidth(value: TableWidth | undefined): TableWidth | undefined {
    if (value === undefined) {
        return undefined;
    }
    if (['auto', 'dxa', 'nil', 'pct'].indexOf(value.type) < 0 || typeof value.value !== 'number' || !isFinite(value.value) || value.value < 0) {
        throw new RangeError('Grid width must have a valid type and a non-negative finite value');
    }
    return value;
}

function wireMergeToCellMerge(v: 'restart' | 'continue' | undefined): CellMerge {
    if (v === 'restart') {
        return CellMerge.Start;
    }
    if (v === 'continue') {
        return CellMerge.Continue;
    }
    return CellMerge.None;
}

function cellMergeToWire(v: CellMerge): 'restart' | 'continue' | undefined {
    if (v === CellMerge.Start) {
        return 'restart';
    }
    if (v === CellMerge.Continue) {
        return 'continue';
    }
    return undefined;
}

// Numeric values of the .NET HorizontalPosition / VerticalPosition enums, which .NET keeps in
// TablePositioning.HorizPosition / VertPosition when the position is given by an alignment (tblpXSpec / tblpYSpec).
const HORIZONTAL_POSITION_CODE: { [alignment: string]: number } = {
    left: 0,
    center: -4,
    right: -8,
    inside: -12,
    outside: -16
};
const VERTICAL_POSITION_CODE: { [alignment: string]: number } = {
    none: 0,
    top: -4,
    center: -8,
    bottom: -12,
    inside: -16,
    outside: -20
};

/**
 * Floating table position (`w:tblpPr`).
 *
 * @public
 */
export class TablePositioning {
    private readonly host: TableFormatHost;

    /**
     * @param {TableFormatHost} host - The host.
     * @private
     */
    constructor(host: TableFormatHost) {
        this.host = host;
    }

    private readBag(): TablePositioningBag {
        const bag: TablePositioningBag = readTablePositioning(this.host.readTblPr());
        return bag !== undefined ? bag : {};
    }

    /**
     * Checks whether the document stores a position or an anchor of the table (.NET `HasValue` of the `TablePositioning` keys).
     * An alignment (`w:tblpXSpec`, `w:tblpYSpec`) counts as a stored position.
     *
     * @param {string} name - The name of the property.
     * @returns {boolean} true if the value is stored; otherwise, false.
     * @private
     */
    hasKey(name: 'horizontalPosition' | 'verticalPosition' | 'horizontalOrigin' | 'verticalOrigin'): boolean {
        const bag: TablePositioningBag = this.readBag();
        switch (name) {
        case 'horizontalPosition': return bag.horizontalPosition !== undefined || bag.horizontalAlignment !== undefined;
        case 'verticalPosition': return bag.verticalPosition !== undefined || bag.verticalAlignment !== undefined;
        case 'horizontalOrigin': return bag.horizontalOrigin !== undefined;
        default: return bag.verticalOrigin !== undefined;
        }
    }

    private update(change: { -readonly [K in keyof TablePositioningBag]?: TablePositioningBag[K] }): void {
        const next: TablePositioningBag = { ...this.readBag(), ...change };
        this.host.writeTblPr(writeTablePositioning(this.host.readTblPr(), next));
    }

    /**
     * Gets or sets a value indicating whether allow table to overlap.
     * The default value is true.
     */
    get allowOverlap(): boolean {
        const v: boolean = this.readBag().allowOverlap;
        return v !== undefined ? v : true;
    }
    set allowOverlap(value: boolean) {
        if (readTablePositioning(this.host.readTblPr()) === undefined) {
            // Like .NET, the value is only serialized for a table that wraps text around (w:tblpPr).
            return;
        }
        this.update({ allowOverlap: value === true });
    }

    /**
     * Gets or sets the horizontal offset of the table, in points. Setting an offset
     * replaces any absolute {@link horizPositionAbs}.
     */
    get horizontalPosition(): number {
        const bag: TablePositioningBag = this.readBag();
        if (bag.horizontalPosition !== undefined) {
            return bag.horizontalPosition;
        }
        // .NET stores the absolute alignment in the same field: Center -4, Right -8, Inside -12, Outside -16.
        const code: number = bag.horizontalAlignment !== undefined ? HORIZONTAL_POSITION_CODE[bag.horizontalAlignment] : undefined;
        return code !== undefined ? code : 0;
    }
    set horizontalPosition(value: number) {
        this.update({ horizontalPosition: value, horizontalAlignment: undefined });
    }

    /**
     * Gets or sets the vertical offset of the table, in points. Setting an offset
     * replaces any absolute {@link vertPositionAbs}.
     */
    get verticalPosition(): number {
        const bag: TablePositioningBag = this.readBag();
        if (bag.verticalPosition !== undefined) {
            return bag.verticalPosition;
        }
        // .NET stores the absolute alignment in the same field: Top -4, Center -8, Bottom -12, Inside -16, Outside -20.
        const code: number = bag.verticalAlignment !== undefined ? VERTICAL_POSITION_CODE[bag.verticalAlignment] : undefined;
        return code !== undefined ? code : 0;
    }
    set verticalPosition(value: number) {
        this.update({ verticalPosition: value, verticalAlignment: undefined });
    }

    /**
     * Gets or sets the horizontal origin the table position is relative to.
     * The default value is {@link TableHorizontalOrigin.Column}.
     */
    get horizontalOrigin(): TableHorizontalOrigin {
        const v: TableHorizontalOrigin = this.readBag().horizontalOrigin;
        return v !== undefined ? v : TableHorizontalOrigin.Column;
    }
    set horizontalOrigin(value: TableHorizontalOrigin) {
        if (value !== TableHorizontalOrigin.Margin && value !== TableHorizontalOrigin.Page && value !== TableHorizontalOrigin.Column) {
            throw new RangeError('Unsupported TableHorizontalOrigin value');
        }
        this.update({ horizontalOrigin: value });
    }

    /**
     * Gets or sets the vertical origin the table position is relative to.
     * The default value is {@link TableVerticalOrigin.Margin}.
     */
    get verticalOrigin(): TableVerticalOrigin {
        const v: TableVerticalOrigin = this.readBag().verticalOrigin;
        return v !== undefined ? v : TableVerticalOrigin.Margin;
    }
    set verticalOrigin(value: TableVerticalOrigin) {
        if (value !== TableVerticalOrigin.Margin && value !== TableVerticalOrigin.Page && value !== TableVerticalOrigin.Paragraph) {
            throw new RangeError('Unsupported TableVerticalOrigin value');
        }
        this.update({ verticalOrigin: value });
    }

    /**
     * Gets or sets the absolute horizontal position of the floating table (`w:tblpXSpec`).
     * The default value is {@link HorizontalAlignment.Left}; any other value replaces the
     * numeric {@link horizPosition}. Only Left, Center, Right, Inside and Outside are valid.
     */
    get horizPositionAbs(): HorizontalAlignment {
        const v: HorizontalAlignment = this.readBag().horizontalAlignment;
        return v !== undefined ? v : HorizontalAlignment.Left;
    }
    set horizPositionAbs(value: HorizontalAlignment) {
        if (
            value !== HorizontalAlignment.Left &&
            value !== HorizontalAlignment.Center &&
            value !== HorizontalAlignment.Right &&
            value !== HorizontalAlignment.Inside &&
            value !== HorizontalAlignment.Outside
        ) {
            throw new RangeError('Unsupported horizPositionAbs value');
        }
        this.update({ horizontalAlignment: value, horizontalPosition: undefined });
    }

    /**
     * Gets or sets the absolute vertical position of the floating table (`w:tblpYSpec`).
     * The default value is {@link VerticalAlignment.None}; any other value replaces the
     * numeric {@link vertPosition}. Only None, Top, Center, Bottom, Inside and Outside are valid.
     */
    get vertPositionAbs(): VerticalAlignment {
        const v: VerticalAlignment = this.readBag().verticalAlignment;
        return v !== undefined ? v : VerticalAlignment.None;
    }
    set vertPositionAbs(value: VerticalAlignment) {
        if (
            value !== VerticalAlignment.None &&
            value !== VerticalAlignment.Top &&
            value !== VerticalAlignment.Center &&
            value !== VerticalAlignment.Bottom &&
            value !== VerticalAlignment.Inside &&
            value !== VerticalAlignment.Outside
        ) {
            throw new RangeError('Unsupported vertPositionAbs value');
        }
        this.update({ verticalAlignment: value, verticalPosition: undefined });
    }

    /**
     * Gets or sets the horizontal offset in points (.NET name of {@link horizontalPosition}).
     */
    get horizPosition(): number {
        return this.horizontalPosition;
    }
    set horizPosition(value: number) {
        this.horizontalPosition = value;
    }

    /**
     * Gets or sets the vertical offset in points (.NET name of {@link verticalPosition}).
     */
    get vertPosition(): number {
        return this.verticalPosition;
    }
    set vertPosition(value: number) {
        this.verticalPosition = value;
    }

    /**
     * Gets or sets the horizontal origin (.NET name of {@link horizontalOrigin}).
     */
    get horizRelationTo(): TableHorizontalOrigin {
        return this.horizontalOrigin;
    }
    set horizRelationTo(value: TableHorizontalOrigin) {
        this.horizontalOrigin = value;
    }

    /**
     * Gets or sets the vertical origin (.NET name of {@link verticalOrigin}).
     */
    get vertRelationTo(): TableVerticalOrigin {
        return this.verticalOrigin;
    }
    set vertRelationTo(value: TableVerticalOrigin) {
        this.verticalOrigin = value;
    }

    get distanceFromTop(): number {
        const v: number = this.readBag().distanceFromTop;
        return v !== undefined ? v : 0;
    }
    set distanceFromTop(value: number) {
        this.update({ distanceFromTop: value });
    }

    get distanceFromBottom(): number {
        const v: number = this.readBag().distanceFromBottom;
        return v !== undefined ? v : 0;
    }
    set distanceFromBottom(value: number) {
        this.update({ distanceFromBottom: value });
    }

    get distanceFromLeft(): number {
        const v: number = this.readBag().distanceFromLeft;
        return v !== undefined ? v : 0;
    }
    set distanceFromLeft(value: number) {
        this.update({ distanceFromLeft: value });
    }

    get distanceFromRight(): number {
        const v: number = this.readBag().distanceFromRight;
        return v !== undefined ? v : 0;
    }
    set distanceFromRight(value: number) {
        this.update({ distanceFromRight: value });
    }
}

/**
 * Property keys of {@link TableFormat} and {@link RowFormat}, with the values of the .NET `RowFormat.*Key` constants.
 *
 * @private
 */
export enum RowFormatKey {
    Borders = 1,
    RowHeight = 2,
    Paddings = 3,
    PreferredWidthType = 11,
    PreferredWidth = 12,
    GridBeforeWidthType = 13,
    GridBeforeWidth = 14,
    GridAfterWidthType = 15,
    GridAfterWidth = 16,
    CellSpacing = 52,
    LeftIndent = 53,
    SpacingBetweenCells = 102,
    IsAutoResizedCells = 103,
    BidiTable = 104,
    RowAlignment = 105,
    IsBreakAcrossPages = 106,
    IsHeaderRow = 107,
    ShadingColor = 108,
    TextureStyle = 110,
    ForeColor = 111,
    Positioning = 120,
    TableStyleName = 125
}

/**
 * Property keys of {@link CellFormat}, with the values of the .NET `CellFormat.*Key` constants.
 *
 * @private
 */
export enum CellFormatKey {
    Borders = 1,
    VerticalAlignment = 2,
    Paddings = 3,
    ShadingColor = 4,
    ForeColor = 5,
    VerticalMerge = 6,
    TextureStyle = 7,
    HorizontalMerge = 8,
    TextWrap = 9,
    FitText = 10,
    TextDirection = 11,
    CellWidth = 12,
    PreferredWidthType = 13,
    PreferredWidth = 14,
    CellGridSpan = 17
}

/**
 * Whether the table `w:tblPr` authors the property of the .NET `RowFormat` key (the table-level part of the key set).
 *
 * @param {OpenXmlElement | undefined} tblPr - The table properties.
 * @param {number} key - The {@link RowFormatKey} value.
 * @returns {boolean} True when the property is authored.
 */
function tablePropertyAuthored(tblPr: OpenXmlElement | undefined, key: number): boolean {
    if (tblPr === undefined) {
        return false;
    }
    const shd: TableShading = readTableShading(tblPr);
    switch (key) {
    case RowFormatKey.Borders: return readTableBorders(tblPr) !== undefined;
    case RowFormatKey.Paddings: return readTableCellMargins(tblPr) !== undefined;
    case RowFormatKey.PreferredWidth:
    case RowFormatKey.PreferredWidthType: return readTablePreferredWidth(tblPr) !== undefined;
    case RowFormatKey.CellSpacing:
    case RowFormatKey.SpacingBetweenCells: return readTableCellSpacing(tblPr) !== undefined;
    case RowFormatKey.LeftIndent: return readTableIndent(tblPr) !== undefined;
    case RowFormatKey.IsAutoResizedCells: return readTableLayout(tblPr) !== undefined;
    case RowFormatKey.BidiTable: return readTableBidi(tblPr);
    case RowFormatKey.RowAlignment: return readTableAlignment(tblPr) !== undefined;
    case RowFormatKey.ShadingColor: return shd !== undefined && shd.fill !== undefined;
    case RowFormatKey.ForeColor: return shd !== undefined && shd.color !== undefined;
    case RowFormatKey.TextureStyle: return shd !== undefined && shd.pattern !== undefined;
    case RowFormatKey.Positioning: return readTablePositioning(tblPr) !== undefined;
    case RowFormatKey.TableStyleName: return readTableStyle(tblPr) !== undefined;
    default: return false;
    }
}

/**
 * Table-level formatting surface.
 *
 * @public
 */
export class TableFormat extends FormatBase {
    private readonly host: TableFormatHost;

    private readonly bordersInstance: Borders;
    private readonly paddingsInstance: Paddings;
    private readonly positioningInstance: TablePositioning;

    /**
     * @param {TableFormatHost} host - The host.
     * @private
     */
    constructor(host: TableFormatHost) {
        super();
        this.host = host;
        this.bordersInstance = new Borders(
            createTableBordersHost(
                () => readTableBorders(this.host.readTblPr()),
                (value: TableBorders | undefined) => {
                    this.host.writeTblPr(writeTableBorders(this.host.readTblPr(), value));
                }
            ),
            true
        );
        const padHost: PaddingsHost = {
            read: () => readTableCellMargins(this.host.readTblPr()),
            write: (value: TableCellMargins | undefined) => {
                this.host.writeTblPr(writeTableCellMargins(this.host.readTblPr(), value));
            }
        };
        this.paddingsInstance = new Paddings(padHost);
        this.positioningInstance = new TablePositioning(host);
    }

    /**
     * Gets the borders of the table.
     */
    get borders(): Borders {
        return this.bordersInstance;
    }

    /**
     * Gets the default cell paddings of the table.
     */
    get paddings(): Paddings {
        return this.paddingsInstance;
    }

    /**
     * Gets the positioning of the floating table.
     */
    get positioning(): TablePositioning {
        return this.positioningInstance;
    }

    /**
     * Gets or sets the horizontal alignment of the table on the page.
     */
    get horizontalAlignment(): TableAlignment {
        const value: TableAlignment = readTableAlignment(this.host.readTblPr());
        return value !== undefined ? value : TableAlignment.Left;
    }
    set horizontalAlignment(value: TableAlignment) {
        if (value !== 'left' && value !== 'center' && value !== 'right') {
            throw new RangeError('Unsupported TableAlignment value');
        }
        this.host.writeTblPr(writeTableAlignment(this.host.readTblPr(), value));
    }

    /**
     * Gets or sets the spacing, in points, between the cells of the table.
     */
    get cellSpacing(): number {
        const value: number = readTableCellSpacing(this.host.readTblPr());
        return value !== undefined ? value : 0;
    }
    set cellSpacing(value: number) {
        if (typeof value !== 'number' || !isFinite(value) || value < 0) {
            throw new RangeError('cellSpacing must be a finite non-negative number');
        }
        this.host.writeTblPr(writeTableCellSpacing(this.host.readTblPr(), value));
    }

    /**
     * Gets or sets the background color of the table as a hexadecimal RGB string, 'auto', or a {@link Color} value.
     *
     * Set to undefined to clear the background.
     */
    get backColor(): string | Color | undefined {
        return shdFill(readTableShading(this.host.readTblPr()));
    }
    set backColor(value: string | Color | undefined) {
        const prev: TableShading = readTableShading(this.host.readTblPr());
        const wire: string = value === undefined ? undefined : shadingFillToWire(value);
        this.host.writeTblPr(writeTableShading(this.host.readTblPr(), shdFromFill(wire, prev)));
        // Word writes the same fill onto each cell so tcPr/shd carries the color.
        const apply: (fill: string) => void = this.host.applyTableBackColorToCells;
        if (apply !== undefined) {
            apply.call(this.host, wire);
        }
    }

    /**
     * Gets the foreground (pattern) color of the table shading as a hexadecimal RGB string or 'auto'; undefined when it is not set.
     *
     * @returns {string | undefined} The fore color.
     * @private
     */
    get foreColor(): string | undefined {
        const shd: TableShading = readTableShading(this.host.readTblPr());
        return shd === undefined ? undefined : shd.color;
    }

    /**
     * Gets the shading texture of the table. The default value is {@link TextureStyle.TextureNone}.
     *
     * @returns {TextureStyle} The texture.
     * @private
     */
    get textureStyle(): TextureStyle {
        const texture: TextureStyle | undefined = shdTexture(readTableShading(this.host.readTblPr()));
        return texture === undefined ? TextureStyle.TextureNone : texture;
    }

    /**
     * Gets or sets a value indicating whether the table is laid out right-to-left (`w:bidiVisual`).
     * The default value is false.
     */
    get bidi(): boolean {
        return readTableBidi(this.host.readTblPr());
    }
    set bidi(value: boolean) {
        this.host.writeTblPr(writeTableBidi(this.host.readTblPr(), value === true));
    }

    /**
     * Gets or sets a value indicating whether the wrap around option is enabled.
     */
    get wrapAround(): boolean {
        return readTablePositioning(this.host.readTblPr()) !== undefined;
    }
    set wrapAround(value: boolean) {
        if (value) {
            const existing: TablePositioningBag = readTablePositioning(this.host.readTblPr());
            if (existing === undefined) {
                this.host.writeTblPr(writeTablePositioning(this.host.readTblPr(), {}));
            }
            return;
        }
        this.host.writeTblPr(writeTablePositioning(this.host.readTblPr(), undefined));
    }

    /**
     * Gets or sets a value indicating whether the auto resized option is enabled.
     */
    get isAutoResized(): boolean {
        return readTableLayout(this.host.readTblPr()) !== 'fixed';
    }
    set isAutoResized(value: boolean) {
        const layout: TableLayout = value ? 'autoFit' : 'fixed';
        this.host.writeTblPr(writeTableLayout(this.host.readTblPr(), layout));
    }

    /**
     * Determines whether the property is explicitly authored on the table (`w:tblPr`). Mirrors the .NET
     * `FormatBase.HasKey` for the `RowFormat.*Key` constants, see {@link RowFormatKey}.
     *
     * @param {RowFormatKey | number | string} key - The property key.
     * @returns {boolean} True when the table authors the property.
     * @private
     */
    hasKey(key: RowFormatKey | number | string): boolean {
        return typeof key === 'number' ? tablePropertyAuthored(this.host.readTblPr(), key) : super.hasKey(key);
    }

    /**
     * Determines whether the property has a value on the table. The table has no parent other than its table style,
     * so this equals {@link TableFormat.hasKey}. Mirrors `RowFormat.HasValue`.
     *
     * @param {RowFormatKey | number | string} key - The property key.
     * @returns {boolean} True when the table authors the property.
     * @private
     */
    hasValue(key: RowFormatKey | number | string): boolean {
        return this.hasKey(key);
    }

    /**
     * Preferred width bag used by AutoFit / width helpers.
     *
     * @private
     */
    get preferredWidth(): TableWidth | undefined {
        return readTablePreferredWidth(this.host.readTblPr());
    }
    set preferredWidth(value: TableWidth | undefined) {
        this.host.writeTblPr(writeTablePreferredWidth(this.host.readTblPr(), value));
    }

    /**
     * @private
     */
    get layout(): TableLayout {
        return readTableLayout(this.host.readTblPr());
    }
    set layout(value: TableLayout) {
        this.host.writeTblPr(writeTableLayout(this.host.readTblPr(), value));
    }
}

/**
 * Row-level formatting surface.
 *
 * @public
 */
export class RowFormat extends FormatBase {
    /**
     * Specifies the constant value for the texture style key (the .NET `RowFormat.TextureStyleKey`).
     *
     * @private
     */
    static readonly TextureStyleKey: number = RowFormatKey.TextureStyle;

    /**
     * Specifies the constant value for the positioning key (the .NET `RowFormat.PositioningKey`).
     *
     * @private
     */
    static readonly PositioningKey: number = RowFormatKey.Positioning;

    private readonly host: RowFormatHost;


    /**
     * @param {RowFormatHost} host - The host.
     * @private
     */
    constructor(host: RowFormatHost) {
        super();
        this.host = host;
        const exRead: () => OpenXmlElement = () => {
            const ex: OpenXmlElement = this.readEx();
            return ex !== undefined ? ex : wmlElement('tblPrEx');
        };
        const inherited: () => OpenXmlElement = () => {
            const owner: OpenXmlElement = this.host.readOwnerTblPr !== undefined ? this.host.readOwnerTblPr() : undefined;
            return owner !== undefined ? owner : wmlElement('tblPr');
        };
        this.bordersInstance = new Borders(
            createTableBordersHost(
                () => {
                    const own: TableBorders = readTableBorders(exRead());
                    const base: TableBorders = readTableBorders(inherited());
                    return own === undefined && base === undefined ? undefined : { ...base, ...own };
                },
                (value: TableBorders | undefined) => {
                    this.writeEx(writeTableBorders(exRead(), value));
                }
            ),
            true
        );
        const padHost: PaddingsHost = {
            read: () => {
                const own: TableCellMargins = readTableCellMargins(exRead());
                const base: TableCellMargins = readTableCellMargins(inherited());
                return own === undefined && base === undefined ? undefined : { ...base, ...own };
            },
            write: (value: TableCellMargins | undefined) => {
                this.writeEx(writeTableCellMargins(exRead(), value));
            }
        };
        this.paddingsInstance = new Paddings(padHost);
    }

    private readonly bordersInstance: Borders;
    private readonly paddingsInstance: Paddings;

    private readEx(): OpenXmlElement | undefined {
        return this.host.readTblPrEx !== undefined ? this.host.readTblPrEx() : undefined;
    }

    private writeEx(next: OpenXmlElement): void {
        if (this.host.writeTblPrEx === undefined) {
            throw new Error('This row does not support table property exceptions');
        }
        const renamed: OpenXmlElement = wmlElement('tblPrEx', {
            attributes: next.attributes,
            namespaceDeclarations: next.namespaceDeclarations,
            children: elementChildren(next)
        });
        this.host.writeTblPrEx(emptyPropsToUndefined(renamed));
    }

    /**
     * Gets the row that owns this format (the .NET `RowFormat.OwnerRow`), or undefined for a detached format.
     *
     * @private
     */
    get ownerRow(): TableRow | undefined {
        return this.host.readOwnerRow !== undefined ? this.host.readOwnerRow() : undefined;
    }

    /**
     * Determines whether the property is explicitly authored on the row (`w:trPr` / `w:tblPrEx`). Mirrors the .NET
     * `FormatBase.HasKey` for the `RowFormat.*Key` constants, see {@link RowFormatKey}.
     *
     * @param {RowFormatKey | number | string} key - The property key.
     * @returns {boolean} True when the row authors the property.
     * @private
     */
    hasKey(key: RowFormatKey | number | string): boolean {
        if (typeof key !== 'number') {
            return super.hasKey(key);
        }
        const trPr: OpenXmlElement = this.host.readTrPr();
        const ex: OpenXmlElement = this.readEx();
        const shd: TableShading = readRowShading(trPr);
        switch (key) {
        case RowFormatKey.Borders: return ex !== undefined && readTableBorders(ex) !== undefined;
        case RowFormatKey.Paddings: return ex !== undefined && readTableCellMargins(ex) !== undefined;
        case RowFormatKey.LeftIndent: return ex !== undefined && readTableIndent(ex) !== undefined;
        case RowFormatKey.RowHeight: return readRowHeight(trPr) !== undefined;
        case RowFormatKey.IsBreakAcrossPages: return readRowCantSplit(trPr) !== undefined;
        case RowFormatKey.IsHeaderRow: return readRowIsHeader(trPr) !== undefined;
        case RowFormatKey.RowAlignment: return readRowAlignment(trPr) !== undefined;
        case RowFormatKey.ShadingColor: return shd !== undefined && shd.fill !== undefined;
        case RowFormatKey.ForeColor: return shd !== undefined && shd.color !== undefined;
        case RowFormatKey.TextureStyle: return shd !== undefined && shd.pattern !== undefined;
        case RowFormatKey.GridBeforeWidth:
        case RowFormatKey.GridBeforeWidthType: return readRowGridWidth(trPr, 'wBefore') !== undefined;
        case RowFormatKey.GridAfterWidth:
        case RowFormatKey.GridAfterWidthType: return readRowGridWidth(trPr, 'wAfter') !== undefined;
        default: return false;
        }
    }

    /**
     * Determines whether the property has a value on the row or is inherited from the owning table (borders,
     * paddings, indent, positioning and so on). Mirrors `RowFormat.HasValue`, which reads the table properties the
     * row shares.
     *
     * @param {RowFormatKey | number | string} key - The property key.
     * @returns {boolean} True when the row or its table authors the property.
     * @private
     */
    hasValue(key: RowFormatKey | number | string): boolean {
        if (this.hasKey(key)) {
            return true;
        }
        const owner: OpenXmlElement = this.host.readOwnerTblPr !== undefined ? this.host.readOwnerTblPr() : undefined;
        return typeof key === 'number' && tablePropertyAuthored(owner, key);
    }

    /**
     * Determines whether the property is set on the row or inherited from its table. Equals
     * {@link RowFormat.hasValue}, as the table is the only parent of a row.
     *
     * @param {RowFormatKey | number | string} key - The property key.
     * @returns {boolean} True when the property is set or inherited.
     * @private
     */
    hasValueWithParent(key: RowFormatKey | number | string): boolean {
        return this.hasValue(key);
    }

    /**
     * Gets the borders of the row (`w:tblPrEx/w:tblBorders`). Edges the row does not override are
     * inherited from the owning table.
     */
    get borders(): Borders {
        return this.bordersInstance;
    }

    /**
     * Gets the cell paddings of the row (`w:tblPrEx/w:tblCellMar`). Edges the row does not
     * override are inherited from the owning table.
     */
    get paddings(): Paddings {
        return this.paddingsInstance;
    }

    /**
     * Gets or sets the left indent of the row, in points (`w:tblPrEx/w:tblInd`). Falls back to
     * the indent of the owning table, then 0. The value must be between -1080 and 1080.
     */
    get leftIndent(): number {
        const ex: OpenXmlElement = this.readEx();
        const own: number = ex !== undefined ? readTableIndent(ex) : undefined;
        if (own !== undefined) {
            return own;
        }
        const owner: OpenXmlElement = this.host.readOwnerTblPr !== undefined ? this.host.readOwnerTblPr() : undefined;
        const base: number = owner !== undefined ? readTableIndent(owner) : undefined;
        return base !== undefined ? base : 0;
    }
    set leftIndent(value: number) {
        if (typeof value !== 'number' || isNaN(value) || value < -1080 || value > 1080) {
            throw new RangeError('Table left indent must be between -1080 pt and 1080 pt');
        }
        const ex: OpenXmlElement = this.readEx();
        this.writeEx(writeTableIndent(ex !== undefined ? ex : wmlElement('tblPrEx'), value));
    }

    /**
     * Gets or sets the number of grid columns skipped before the first cell (`w:gridBefore`).
     * The default value is 0 (.NET reports -1 for none and only serializes values above 0).
     * Setting 0 also removes `w:wBefore`, as .NET only writes the width with a positive count.
     */
    get gridBefore(): number {
        const n: number = readRowGridCount(this.host.readTrPr(), 'gridBefore');
        return n !== undefined ? n : 0;
    }
    set gridBefore(value: number) {
        this.host.writeTrPr(this.writeGrid('gridBefore', 'wBefore', value));
    }

    /**
     * Gets or sets the number of grid columns skipped after the last cell (`w:gridAfter`).
     * The default value is 0. Setting 0 also removes `w:wAfter`.
     */
    get gridAfter(): number {
        const n: number = readRowGridCount(this.host.readTrPr(), 'gridAfter');
        return n !== undefined ? n : 0;
    }
    set gridAfter(value: number) {
        this.host.writeTrPr(this.writeGrid('gridAfter', 'wAfter', value));
    }

    private writeGrid(count: 'gridBefore' | 'gridAfter', width: 'wBefore' | 'wAfter', value: number): OpenXmlElement | undefined {
        if (typeof value !== 'number' || !isFinite(value) || value < 0 || Math.floor(value) !== value) {
            throw new RangeError(count + ' must be a non-negative integer');
        }
        if (value === 0) {
            const cleared: OpenXmlElement = writeRowGridCount(this.host.readTrPr(), count, undefined);
            return writeRowGridWidth(cleared, width, undefined);
        }
        return writeRowGridCount(this.host.readTrPr(), count, value);
    }

    /**
     * Gets or sets the preferred width of the empty area before the first cell (`w:wBefore`).
     * Returns undefined when absent.
     */
    get gridBeforeWidth(): TableWidth | undefined {
        return readRowGridWidth(this.host.readTrPr(), 'wBefore');
    }
    set gridBeforeWidth(value: TableWidth | undefined) {
        this.host.writeTrPr(writeRowGridWidth(this.host.readTrPr(), 'wBefore', checkGridWidth(value)));
    }

    /**
     * Gets or sets the preferred width of the empty area after the last cell (`w:wAfter`).
     * Returns undefined when absent.
     */
    get gridAfterWidth(): TableWidth | undefined {
        return readRowGridWidth(this.host.readTrPr(), 'wAfter');
    }
    set gridAfterWidth(value: TableWidth | undefined) {
        this.host.writeTrPr(writeRowGridWidth(this.host.readTrPr(), 'wAfter', checkGridWidth(value)));
    }

    /**
     * Gets or sets a value indicating whether the row can break across pages. The default value is true.
     */
    get isBreakAcrossPages(): boolean {
        const cant: boolean = readRowCantSplit(this.host.readTrPr());
        return cant !== true;
    }
    set isBreakAcrossPages(value: boolean) {
        // isBreakAcrossPages true → remove cantSplit; false → write cantSplit on.
        this.host.writeTrPr(writeRowCantSplit(this.host.readTrPr(), value ? undefined : true));
    }

    /**
     * Gets or sets the background color of the row as a hexadecimal RGB string, 'auto', or a {@link Color} value.
     *
     * Set to undefined to clear the background.
     */
    get backColor(): string | Color | undefined {
        return shdFill(readRowShading(this.host.readTrPr()));
    }
    set backColor(value: string | Color | undefined) {
        const prev: TableShading = readRowShading(this.host.readTrPr());
        const wire: string = value === undefined ? undefined : shadingFillToWire(value);
        this.host.writeTrPr(writeRowShading(this.host.readTrPr(), shdFromFill(wire, prev)));
    }

    /**
     * Gets the foreground (pattern) color of the row shading as a hexadecimal RGB string or 'auto'; undefined when it is not set.
     *
     * @returns {string | undefined} The fore color.
     * @private
     */
    get foreColor(): string | undefined {
        const shd: TableShading = readRowShading(this.host.readTrPr());
        return shd === undefined ? undefined : shd.color;
    }

    /**
     * Gets the shading texture of the row. The default value is {@link TextureStyle.TextureNone}.
     *
     * @returns {TextureStyle} The texture.
     * @private
     */
    get textureStyle(): TextureStyle {
        const texture: TextureStyle | undefined = shdTexture(readRowShading(this.host.readTrPr()));
        return texture === undefined ? TextureStyle.TextureNone : texture;
    }
}

/**
 * Cell-level formatting surface.
 *
 * @public
 */
export class CellFormat extends FormatBase {
    /**
     * Specifies the constant value for the texture style key (the .NET `CellFormat.TextureStyleKey`).
     *
     * @private
     */
    static readonly TextureStyleKey: number = CellFormatKey.TextureStyle;

    /**
     * Specifies the constant value for the shading color key (the .NET `CellFormat.ShadingColorKey`, wire `w:shd` `w:fill`).
     *
     * @private
     */
    static readonly ShadingColorKey: number = CellFormatKey.ShadingColor;

    /**
     * Specifies the constant value for the foreground color key (the .NET `CellFormat.ForeColorKey`).
     *
     * @private
     */
    static readonly ForeColorKey: number = CellFormatKey.ForeColor;

    /**
     * Specifies the constant value for the borders key (the .NET `CellFormat.BordersKey`).
     *
     * @private
     */
    static readonly BordersKey: number = CellFormatKey.Borders;

    /**
     * Specifies the constant value for the paddings key (the .NET `CellFormat.PaddingsKey`).
     *
     * @private
     */
    static readonly PaddingsKey: number = CellFormatKey.Paddings;

    private readonly host: CellFormatHost;

    private readonly bordersInstance: Borders;
    private readonly paddingsInstance: Paddings;

    /**
     * @param {CellFormatHost} host - The host.
     * @private
     */
    constructor(host: CellFormatHost) {
        super();
        this.host = host;
        this.bordersInstance = new Borders(
            createCellBordersHost(
                () => readCellBorders(this.host.readTcPr()),
                (value: TableCellBorders) => {
                    this.host.writeTcPr(writeCellBorders(this.host.readTcPr(), value));
                }
            ),
            false
        );
        const padHost: PaddingsHost = {
            read: () => readCellMargins(this.host.readTcPr()),
            write: (value: TableCellMargins | undefined) => {
                this.host.writeTcPr(writeCellMargins(this.host.readTcPr(), value));
            }
        };
        this.paddingsInstance = new Paddings(padHost);
    }

    /**
     * Gets or sets the background color of the cell as a hexadecimal RGB string, 'auto', or a {@link Color} value.
     *
     * Set to undefined to clear the background.
     */
    get backColor(): string | Color | undefined {
        return shdFill(readCellShading(this.host.readTcPr()));
    }
    set backColor(value: string | Color | undefined) {
        const prev: TableShading = readCellShading(this.host.readTcPr());
        const wire: string = value === undefined ? undefined : shadingFillToWire(value);
        this.host.writeTcPr(writeCellShading(this.host.readTcPr(), shdFromFill(wire, prev)));
    }

    /**
     * Gets the borders of the table cell.
     */
    get borders(): Borders {
        return this.bordersInstance;
    }

    /**
     * Gets the paddings (cell margins) of the table cell.
     */
    get paddings(): Paddings {
        return this.paddingsInstance;
    }

    /**
     * Gets or sets the vertical alignment of the cell content.
     */
    get verticalAlignment(): TableCellVerticalAlignment {
        const value: TableCellVerticalAlignment = readCellVerticalAlignment(this.host.readTcPr());
        return value !== undefined ? value : TableCellVerticalAlignment.Top;
    }
    set verticalAlignment(value: TableCellVerticalAlignment) {
        if (value !== 'top' && value !== 'center' && value !== 'bottom') {
            throw new RangeError('Unsupported verticalAlignment value');
        }
        this.host.writeTcPr(writeCellVerticalAlignment(this.host.readTcPr(), value));
    }

    /**
     * Gets a value indicating whether the cell stores a text direction. The `textDirection` getter answers `'lr'` for a
     * cell without one, so only this property tells an absent direction from an explicit one.
     */
    get hasExplicitTextDirection(): boolean {
        return readCellTextDirection(this.host.readTcPr()) !== undefined;
    }

    /**
     * Gets or sets the text direction of the cell content.
     */
    get textDirection(): TableCellTextDirection {
        const value: TableCellTextDirection = readCellTextDirection(this.host.readTcPr());
        return value !== undefined ? value : 'lr';
    }
    set textDirection(value: TableCellTextDirection) {
        if (!CELL_TEXT_DIRECTIONS.has(value)) {
            throw new RangeError('Unsupported textDirection value');
        }
        this.host.writeTcPr(writeCellTextDirection(this.host.readTcPr(), value));
    }

    /**
     * Gets or sets a value indicating whether the text in the cell wraps. The default value is true.
     */
    get wrapText(): boolean {
        const noWrap: boolean = readCellNoWrap(this.host.readTcPr());
        return noWrap !== true;
    }
    set wrapText(value: boolean) {
        this.host.writeTcPr(writeCellNoWrap(this.host.readTcPr(), value ? undefined : true));
    }

    /**
     * Gets or sets a value indicating whether the cell content is fitted to the cell width.
     */
    get fitText(): boolean {
        const v: boolean = readCellFitText(this.host.readTcPr());
        return v === true;
    }
    set fitText(value: boolean) {
        this.host.writeTcPr(writeCellFitText(this.host.readTcPr(), value ? true : undefined));
    }

    /**
     * Gets or sets the number of grid columns spanned by the cell. The default value is 1.
     */
    get columnSpan(): number {
        const span: number = readGridSpan(this.host.readTcPr());
        return span !== undefined && span > 0 ? span : 1;
    }
    set columnSpan(value: number) {
        this.host.writeTcPr(writeGridSpan(this.host.readTcPr(), value));
    }

    /**
     * Gets or sets the horizontal merge state of the cell.
     */
    get horizontalMerge(): CellMerge {
        return wireMergeToCellMerge(readHorizontalMerge(this.host.readTcPr()));
    }
    set horizontalMerge(value: CellMerge) {
        this.host.writeTcPr(writeHorizontalMerge(this.host.readTcPr(), cellMergeToWire(value)));
    }

    /**
     * Gets or sets the vertical merge state of the cell.
     */
    get verticalMerge(): CellMerge {
        return wireMergeToCellMerge(readVerticalMerge(this.host.readTcPr()));
    }
    set verticalMerge(value: CellMerge) {
        this.host.writeTcPr(writeVerticalMerge(this.host.readTcPr(), cellMergeToWire(value)));
    }

    /**
     * Gets a value indicating whether the cell uses the same paddings as the table.
     */
    get samePaddingsAsTable(): boolean {
        return readIsSamePaddingsAsTable(this.host.readTcPr());
    }
    set samePaddingsAsTable(value: boolean) {
        this.host.writeTcPr(writeIsSamePaddingsAsTable(this.host.readTcPr(), value));
    }

    /**
     * Gets or sets the foreground (pattern) color of the cell shading as a hexadecimal RGB string, 'auto',
     * or a {@link Color} value.
     *
     * @private
     */
    get foreColor(): string | Color | undefined {
        const shd: TableShading = readCellShading(this.host.readTcPr());
        return shd === undefined ? undefined : shd.color;
    }
    set foreColor(value: string | Color | undefined) {
        const prev: TableShading = readCellShading(this.host.readTcPr());
        const wire: string = value === undefined ? 'auto' : shadingFillToWire(value);
        this.writeShading(prev === undefined ? undefined : prev.fill, wire === undefined ? 'auto' : wire,
                          prev === undefined || prev.pattern === undefined ? 'clear' : prev.pattern);
    }

    /**
     * Gets or sets the shading texture of the cell. The default value is {@link TextureStyle.TextureNone}.
     *
     * @private
     */
    get textureStyle(): TextureStyle {
        const texture: TextureStyle | undefined = shdTexture(readCellShading(this.host.readTcPr()));
        return texture === undefined ? TextureStyle.TextureNone : texture;
    }
    set textureStyle(value: TextureStyle) {
        if (textureStyleValues().indexOf(value) < 0) {
            throw new RangeError('Unsupported textureStyle value');
        }
        if (value.indexOf('_') >= 0) {
            throw new RangeError('textureStyle has no WordprocessingML pattern');
        }
        const prev: TableShading = readCellShading(this.host.readTcPr());
        this.writeShading(prev === undefined ? undefined : prev.fill,
                          prev === undefined || prev.color === undefined ? 'auto' : prev.color, value);
    }

    /**
     * Gets or sets the width of the cell in points (`w:tcW` of type `dxa`). Returns 0 when no point width is authored.
     *
     * @private
     */
    get cellWidth(): number {
        const w: TableWidth = readCellPreferredWidth(this.host.readTcPr());
        return w !== undefined && w.type === 'dxa' ? w.value : 0;
    }
    set cellWidth(value: number) {
        if (typeof value !== 'number' || !isFinite(value) || value < 0) {
            throw new RangeError('cellWidth must be a non-negative finite number');
        }
        this.host.writeTcPr(writeCellPreferredWidth(this.host.readTcPr(), { type: 'dxa', value: value }));
    }

    /**
     * Gets or sets the preferred width of the cell (`w:tcW`).
     *
     * @private
     */
    get preferredWidth(): TableWidth | undefined {
        return readCellPreferredWidth(this.host.readTcPr());
    }
    set preferredWidth(value: TableWidth | undefined) {
        this.host.writeTcPr(writeCellPreferredWidth(this.host.readTcPr(), value === undefined ? undefined : checkGridWidth(value)));
    }

    /**
     * Gets or sets a value indicating whether the end-of-cell mark is hidden (`w:hideMark`).
     *
     * @private
     */
    get hideMark(): boolean {
        return readCellHideMark(this.host.readTcPr()) === true;
    }
    set hideMark(value: boolean) {
        this.host.writeTcPr(writeCellHideMark(this.host.readTcPr(), value ? true : undefined));
    }

    /**
     * Determines whether the property is explicitly authored on the cell (`w:tcPr`). Mirrors .NET
     * `FormatBase.HasKey` for the `CellFormat.*Key` constants, see {@link CellFormatKey}.
     *
     * @param {CellFormatKey | number | string} key - The property key.
     * @returns {boolean} True when the cell authors the property.
     * @private
     */
    hasKey(key: CellFormatKey | number | string): boolean {
        if (typeof key !== 'number') {
            return super.hasKey(key);
        }
        const tcPr: OpenXmlElement = this.host.readTcPr();
        const shd: TableShading = readCellShading(tcPr);
        switch (key) {
        case CellFormatKey.Borders: return readCellBorders(tcPr) !== undefined;
        case CellFormatKey.Paddings: return readCellMargins(tcPr) !== undefined;
        case CellFormatKey.VerticalAlignment: return readCellVerticalAlignment(tcPr) !== undefined;
        case CellFormatKey.ShadingColor: return shd !== undefined && shd.fill !== undefined;
        case CellFormatKey.ForeColor: return shd !== undefined && shd.color !== undefined;
        case CellFormatKey.TextureStyle: return shd !== undefined && shd.pattern !== undefined;
        case CellFormatKey.VerticalMerge: return readVerticalMerge(tcPr) !== undefined;
        case CellFormatKey.HorizontalMerge: return readHorizontalMerge(tcPr) !== undefined;
        case CellFormatKey.TextWrap: return readCellNoWrap(tcPr) !== undefined;
        case CellFormatKey.FitText: return readCellFitText(tcPr) !== undefined;
        case CellFormatKey.TextDirection: return readCellTextDirection(tcPr) !== undefined;
        case CellFormatKey.CellWidth:
        case CellFormatKey.PreferredWidthType:
        case CellFormatKey.PreferredWidth: return readCellPreferredWidth(tcPr) !== undefined;
        case CellFormatKey.CellGridSpan: return readGridSpan(tcPr) !== undefined;
        default: return false;
        }
    }

    /**
     * Determines whether the property has a value on the cell. Mirrors .NET `CellFormat.HasValue`, which only
     * reports properties set on the cell itself.
     *
     * @param {CellFormatKey | number | string} key - The property key.
     * @returns {boolean} True when the cell authors the property.
     * @private
     */
    hasValue(key: CellFormatKey | number | string): boolean {
        return this.hasKey(key);
    }

    /**
     * Determines whether the property is set on the cell or inherited from the owning row and table. Only the
     * borders and paddings are inherited, as in .NET (`CellFormat.OwnerRowFormat`).
     *
     * @param {CellFormatKey | number | string} key - The property key.
     * @returns {boolean} True when the property is set or inherited.
     * @private
     */
    hasValueWithParent(key: CellFormatKey | number | string): boolean {
        if (this.hasKey(key)) {
            return true;
        }
        const rowFormat: RowFormat = this.host.readOwnerRowFormat !== undefined ? this.host.readOwnerRowFormat() : undefined;
        if (rowFormat === undefined) {
            return false;
        }
        if (key === CellFormatKey.Borders) {
            return rowFormat.hasValue(RowFormatKey.Borders);
        }
        return key === CellFormatKey.Paddings ? rowFormat.hasValue(RowFormatKey.Paddings) : false;
    }

    private writeShading(fill: string | undefined, color: string, pattern: string): void {
        const isDefault: boolean = fill === undefined && color === 'auto' && pattern === 'clear';
        this.host.writeTcPr(writeCellShading(this.host.readTcPr(), isDefault ? undefined : { fill: fill, color: color, pattern: pattern }));
    }
}

// Silence unused import when point helpers are only re-exported indirectly.
void twipsToPoint;
void pointToTwips;
