/**
 * Customer-facing table/cell border facades (`Border` / `Borders`).
 *
 * Backed by internal `TableBorder` bags; unknown `@w:val` tokens stay on the
 * wire bag and do not surface as public BorderStyle values.
 * `space` lives on Borders only (not on Border).
 */
import { objectValues } from '../../core/compat/object-compat';
import { BorderStyle } from '../document/page-setup';
import { Color, colorToHexWire, normalizeColorHex } from '../document/color';
import { TableBorder, TableBorders, TableCellBorders } from './tbl-pr';
import { borderStyleFromWire, borderStyleToWire, isKnownBorderWire } from './border-style-map';

/**
 * @private
 */
export type BorderBagHost = {
    readEdge(key: BorderEdgeKey): TableBorder | undefined;
    writeEdge(key: BorderEdgeKey, edge: TableBorder | undefined): void;
};

/**
 * Keys for outer, inside and diagonal edges (`diagonalDown` is `w:tl2br`, `diagonalUp` is `w:tr2bl`).
 *
 * @private
 */
export type BorderEdgeKey = 'top' | 'bottom' | 'left' | 'right' | 'insideH' | 'insideV' | 'diagonalDown' | 'diagonalUp';

/**
 * Mutable edge record used while rewriting a border bag.
 *
 * @private
 */
export interface MutableBorderEdges {
    top?: TableBorder;
    left?: TableBorder;
    bottom?: TableBorder;
    right?: TableBorder;
    insideH?: TableBorder;
    insideV?: TableBorder;
    tl2br?: TableBorder;
    tr2bl?: TableBorder;
}

/**
 * Reads one edge from a border bag by explicit property access.
 *
 * @param {TableBorders} bag - The border bag.
 * @param {BorderEdgeKey} key - The edge to read.
 * @returns {TableBorder | undefined} The edge, or `undefined` when absent.
 * @private
 */
export function readBorderEdge(bag: TableBorders, key: BorderEdgeKey): TableBorder | undefined {
    switch (key) {
    case 'top':
        return bag.top;
    case 'bottom':
        return bag.bottom;
    case 'left':
        return bag.left;
    case 'right':
        return bag.right;
    case 'insideH':
        return bag.insideH;
    case 'diagonalDown':
        return bag.tl2br;
    case 'diagonalUp':
        return bag.tr2bl;
    default:
        return bag.insideV;
    }
}

/**
 * Sets (or, when `edge` is `undefined`, removes) one edge on a mutable border record.
 *
 * @param {MutableBorderEdges} bag - The mutable edge record.
 * @param {BorderEdgeKey} key - The edge to write.
 * @param {TableBorder | undefined} edge - The new edge, or `undefined` to remove the property.
 * @returns {void} Nothing is returned.
 * @private
 */
export function writeBorderEdge(bag: MutableBorderEdges, key: BorderEdgeKey, edge: TableBorder | undefined): void {
    switch (key) {
    case 'top':
        if (edge === undefined) { delete bag.top; } else { bag.top = edge; }
        break;
    case 'bottom':
        if (edge === undefined) { delete bag.bottom; } else { bag.bottom = edge; }
        break;
    case 'left':
        if (edge === undefined) { delete bag.left; } else { bag.left = edge; }
        break;
    case 'right':
        if (edge === undefined) { delete bag.right; } else { bag.right = edge; }
        break;
    case 'insideH':
        if (edge === undefined) { delete bag.insideH; } else { bag.insideH = edge; }
        break;
    case 'diagonalDown':
        if (edge === undefined) { delete bag.tl2br; } else { bag.tl2br = edge; }
        break;
    case 'diagonalUp':
        if (edge === undefined) { delete bag.tr2bl; } else { bag.tr2bl = edge; }
        break;
    default:
        if (edge === undefined) { delete bag.insideV; } else { bag.insideV = edge; }
        break;
    }
}

const ALL_EDGE_KEYS: BorderEdgeKey[] = ['top', 'bottom', 'left', 'right', 'insideH', 'insideV'];
const OUTER_EDGE_KEYS: BorderEdgeKey[] = ['top', 'bottom', 'left', 'right'];

const DEFAULT_BORDER_TYPE: BorderStyle.None = BorderStyle.None;
const DEFAULT_COLOR: string = 'auto';
const DEFAULT_LINE_WIDTH: number = 0;
const DEFAULT_SPACE: number = 0;
const DEFAULT_SHADOW: boolean = false;

/**
 * Line number (index 0) and style priority (index 1) of each border style, as in .NET `Border.GetLineNumber` and
 * `Border.GetStylePriority`. The .NET `Dot`, `DashLargeGap`, `DashDotStroker`, `Emboss3D` and `Engrave3D` styles are
 * `Dotted`, `Dashed`, `DashDotStroked`, `ThreeDEmboss` and `ThreeDEngrave` here; the .NET `ThinThinSmallGap` and
 * `ThickThickThinMediumGap` are the `ThickThinSmallGap` and `ThinThickThinMediumGap` wire styles.
 * A style that is not listed has line number 0 and priority 0.
 */
const BORDER_STYLE_RANK: { [style: string]: [number, number] } = {
    dotted: [0, 1],
    dashed: [0, 2],
    single: [1, 3],
    thick: [2, 4],
    double: [3, 5],
    dotDash: [8, 6],
    dotDotDash: [9, 7],
    triple: [10, 8],
    thinThickSmallGap: [11, 9],
    thickThinSmallGap: [12, 10],
    thinThickThinSmallGap: [13, 11],
    thinThickMediumGap: [14, 12],
    thickThinMediumGap: [15, 13],
    thinThickThinMediumGap: [16, 14],
    thinThickLargeGap: [17, 15],
    thickThinLargeGap: [18, 16],
    thinThickThinLargeGap: [19, 17],
    wave: [20, 18],
    doubleWave: [21, 19],
    dashSmallGap: [22, 20],
    dashDotStroked: [23, 21],
    threeDEmboss: [24, 22],
    threeDEngrave: [25, 23],
    outset: [26, 24],
    inset: [27, 25]
};

function borderStyleRank(style: BorderStyle): [number, number] {
    const rank: [number, number] = Object.prototype.hasOwnProperty.call(BORDER_STYLE_RANK, style)
        ? BORDER_STYLE_RANK[style as string]
        : undefined;
    return rank !== undefined ? rank : [0, 0];
}

/**
 * Red, green and blue components of a border color; `auto` and unknown tokens are the empty color (0, 0, 0).
 *
 * @param {string | Color} value - The border color.
 * @returns {number[]} The red, green and blue components.
 */
function borderColorRgb(value: string | Color): [number, number, number] {
    const hex: string = typeof value === 'number' ? colorToHexWire(value) : normalizeColorHex(value);
    if (hex === undefined || hex.length !== 6) {
        return [0, 0, 0];
    }
    return [parseInt(hex.substring(0, 2), 16), parseInt(hex.substring(2, 4), 16), parseInt(hex.substring(4, 6), 16)];
}

function requireFiniteNonNegative(value: number, label: string): void {
    if (typeof value !== 'number' || !isFinite(value) || value < 0) {
        throw new RangeError(label + ' must be a finite non-negative number');
    }
}

function isBorderStyleValue(value: unknown): value is BorderStyle {
    if (typeof value !== 'string') {
        return false;
    }
    if (isKnownBorderWire(value)) {
        return true;
    }
    if (borderStyleFromWire(value) !== undefined) {
        return true;
    }
    return objectValues(BorderStyle as unknown as { [key: string]: string }).indexOf(value) !== -1;
}

/**
 * Normalize border color input to OOXML wire (`RRGGBB` / `'auto'`).
 * {@link Color} becomes hex; {@link Color.Transparent} maps to `'auto'`.
 * Strings may include a leading `#`.
 *
 * @param {string | Color} value - The value.
 * @returns {string} The result.
 * @private
 */
function borderColorToWire(value: string | Color): string {
    if (typeof value === 'number') {
        const hex: string = colorToHexWire(value);
        return hex.length > 0 ? hex : 'auto';
    }
    if (typeof value !== 'string') {
        throw new RangeError('Border color must be a string, Color, or hex color');
    }
    const raw: string = value.trim();
    if (raw.length === 0) {
        throw new RangeError('Border color must be a non-empty string');
    }
    if (raw.toLowerCase() === 'auto') {
        return 'auto';
    }
    const hex: string = normalizeColorHex(raw);
    if (hex !== undefined) {
        return hex;
    }
    // Preserve unknown loaded tokens for round-trip (e.g. theme-ish values).
    return value;
}

/**
 * One border edge.
 *
 * @public
 */
export class Border {
    private readonly host: BorderBagHost;
    private readonly key: BorderEdgeKey;

    /**
     * @param {BorderBagHost} host - The host.
     * @param {BorderEdgeKey} key - The key.
     * @private
     */
    constructor(host: BorderBagHost, key: BorderEdgeKey) {
        this.host = host;
        this.key = key;
    }

    private current(): TableBorder {
        const edge: TableBorder = this.host.readEdge(this.key);
        return edge !== undefined ? edge : {};
    }

    private commit(next: TableBorder): void {
        const has: boolean =
            next.style !== undefined ||
            next.color !== undefined ||
            next.size !== undefined ||
            next.space !== undefined ||
            next.shadow !== undefined;
        this.host.writeEdge(this.key, has ? next : undefined);
    }

    /**
     * Wire `@w:val` for commits. When the edge has no style yet, default to
     * `'single'` so color/size/space/shadow survive `serializeBorderEdge`
     * (which requires `w:val`) and round-trip through tblPr XML — same as
     * paragraph border faces.
     *
     * @param {TableBorder} cur - The cur.
     * @returns {string} The result.
     * @private
     */
    private styleWireForCommit(cur: TableBorder): string {
        return cur.style !== undefined ? cur.style : 'single';
    }

    /**
     * Gets or sets the line style.
     */
    get borderType(): BorderStyle {
        const style: string = this.current().style;
        if (style === undefined) {
            return DEFAULT_BORDER_TYPE;
        }
        const mapped: BorderStyle = borderStyleFromWire(style);
        // An art border (for example `lightning2`) is not a public style; DocIO reads it as Single.
        return mapped !== undefined ? mapped : BorderStyle.Single;
    }
    set borderType(value: BorderStyle) {
        if (!isBorderStyleValue(value)) {
            throw new RangeError('Unsupported BorderStyle value');
        }
        const cur: TableBorder = this.current();
        this.commit({
            style: borderStyleToWire(value),
            color: cur.color,
            size: cur.size,
            space: cur.space,
            shadow: cur.shadow
        });
    }

    /**
     * Gets a value indicating whether border is defined.
     *
     * `false` when the edge has no line style at all. An edge that is explicitly {@link BorderStyle.None}
     * (`w:val="none"`) or {@link BorderStyle.Cleared} (`w:val="nil"`) is defined, so an undefined border
     * can be told apart from both (`borderType` reports {@link BorderStyle.None} for an undefined edge).
     *
     * @returns {boolean} `true` if border is defined; otherwise, `false`.
     * @private
     */
    get isBorderDefined(): boolean {
        return this.current().style !== undefined;
    }

    /**
     * Gets a value indicating whether none of the border properties is set explicitly. Mirrors .NET `FormatBase.IsDefault`.
     *
     * @returns {boolean} `true` if the border has no explicitly set property; otherwise, `false`.
     * @private
     */
    get isDefault(): boolean {
        return this.host.readEdge(this.key) === undefined;
    }

    /**
     * Determines which of the two borders is skipped when they meet (for example the adjacent edges of two cells).
     * Mirrors .NET `Border.IsSkipBorder`: the border with the higher weight is displayed, then the one with the
     * higher style priority, then the one with the larger brightness value (`R + B + 2G`, then `B + 2G`, then `G`);
     * `isFirstRead` decides when all of these are equal.
     *
     * @param {Border} value1 - The first border.
     * @param {Border} value2 - The second border.
     * @param {boolean} isFirstRead - The result when the two borders are equal.
     * @returns {boolean} `true` if `value1` is skipped; otherwise, `false`.
     * @private
     */
    static isSkipBorder(value1: Border, value2: Border, isFirstRead: boolean): boolean {
        const weight1: number = value1.lineWeight();
        const weight2: number = value2.lineWeight();
        if (weight1 !== weight2) {
            return weight1 < weight2;
        }
        const priority1: number = borderStyleRank(value1.borderType)[1];
        const priority2: number = borderStyleRank(value2.borderType)[1];
        if (priority1 !== priority2) {
            return priority1 < priority2;
        }
        const first: [number, number, number] = borderColorRgb(value1.color);
        const second: [number, number, number] = borderColorRgb(value2.color);
        const brightness1: number = first[0] + first[2] + 2 * first[1];
        const brightness2: number = second[0] + second[2] + 2 * second[1];
        if (brightness1 !== brightness2) {
            return brightness1 > brightness2;
        }
        const blueGreen1: number = first[2] + 2 * first[1];
        const blueGreen2: number = second[2] + 2 * second[1];
        if (blueGreen1 !== blueGreen2) {
            return blueGreen1 > blueGreen2;
        }
        if (first[1] === second[1]) {
            return isFirstRead;
        }
        return first[1] > second[1];
    }

    /**
     * Mirrors .NET `Border.GetLineWeight`.
     *
     * @returns {number} The line weight.
     */
    private lineWeight(): number {
        const style: BorderStyle = this.borderType;
        const lineNumber: number = borderStyleRank(style)[0];
        return lineNumber === 0 ? 1 : this.lineWidth * lineNumber;
    }

    /**
     * Gets or sets the border color as a hexadecimal RGB string, 'auto', or a {@link Color} value.
     *
     * Setting the color on a border that has no border type applies a single line style.
     */
    get color(): string | Color {
        const c: string = this.current().color;
        return c !== undefined ? c : DEFAULT_COLOR;
    }
    set color(value: string | Color) {
        const wire: string = borderColorToWire(value);
        const cur: TableBorder = this.current();
        this.commit({
            style: this.styleWireForCommit(cur),
            color: wire,
            size: cur.size,
            space: cur.space,
            shadow: cur.shadow
        });
    }

    /**
     * Gets or sets the border line width in points.
     *
     * Setting the width on a border that has no border type applies a single line style.
     */
    get lineWidth(): number {
        const size: number = this.current().size;
        return size !== undefined ? size / 8 : DEFAULT_LINE_WIDTH;
    }
    set lineWidth(value: number) {
        requireFiniteNonNegative(value, 'Border lineWidth');
        const cur: TableBorder = this.current();
        this.commit({
            style: this.styleWireForCommit(cur),
            color: cur.color,
            size: Math.round(value * 8),
            space: cur.space,
            shadow: cur.shadow
        });
    }

    /**
     * Gets or sets the shadow flag.
     */
    get shadow(): boolean {
        const s: boolean = this.current().shadow;
        return s !== undefined ? s : DEFAULT_SHADOW;
    }
    set shadow(value: boolean) {
        if (typeof value !== 'boolean') {
            throw new RangeError('Border shadow must be a boolean');
        }
        const cur: TableBorder = this.current();
        this.commit({
            style: this.styleWireForCommit(cur),
            color: cur.color,
            size: cur.size,
            space: cur.space,
            shadow: value
        });
    }

    /**
     * Internal edge space (points) used by Borders.space.
     *
     * @returns {number} The result.
     * @private
     */
    readSpacePoints(): number {
        const s: number = this.current().space;
        return s !== undefined ? s : DEFAULT_SPACE;
    }

    /**
     * @param {number} value - The value.
     * @returns {void} Nothing is returned.
     * @private
     */
    writeSpacePoints(value: number): void {
        requireFiniteNonNegative(value, 'Borders space');
        const cur: TableBorder = this.current();
        this.commit({
            style: this.styleWireForCommit(cur),
            color: cur.color,
            size: cur.size,
            space: value,
            shadow: cur.shadow
        });
    }
}

/**
 * Aggregate borders for a table or cell.
 *
 * @public
 */
export class Borders {
    private readonly host: BorderBagHost;
    private readonly topBorder: Border;
    private readonly bottomBorder: Border;
    private readonly leftBorder: Border;
    private readonly rightBorder: Border;
    private readonly horizontalBorder: Border;
    private readonly verticalBorder: Border;
    private readonly diagonalDownBorder: Border;
    private readonly diagonalUpBorder: Border;
    private readonly includeInside: boolean;

    /**
     * @param {BorderBagHost} host - The host.
     * @param {boolean} includeInside - The include inside.
     * @private
     */
    constructor(host: BorderBagHost, includeInside: boolean = true) {
        this.host = host;
        this.includeInside = includeInside;
        this.topBorder = new Border(host, 'top');
        this.bottomBorder = new Border(host, 'bottom');
        this.leftBorder = new Border(host, 'left');
        this.rightBorder = new Border(host, 'right');
        this.horizontalBorder = new Border(host, 'insideH');
        this.verticalBorder = new Border(host, 'insideV');
        this.diagonalDownBorder = new Border(host, 'diagonalDown');
        this.diagonalUpBorder = new Border(host, 'diagonalUp');
    }

    /**
     * Gets the top border.
     */
    get top(): Border {
        return this.topBorder;
    }
    /**
     * Gets the bottom border.
     */
    get bottom(): Border {
        return this.bottomBorder;
    }
    /**
     * Gets the left border.
     */
    get left(): Border {
        return this.leftBorder;
    }
    /**
     * Gets the right border.
     */
    get right(): Border {
        return this.rightBorder;
    }
    /**
     * Gets the inside horizontal border drawn between rows.
     */
    get horizontal(): Border {
        return this.horizontalBorder;
    }
    /**
     * Gets the inside vertical border drawn between columns.
     */
    get vertical(): Border {
        return this.verticalBorder;
    }
    /**
     * Gets the diagonal border from the top-left to the bottom-right corner (`w:tl2br`). It is not part of the
     * aggregate {@link Borders.borderType}, {@link Borders.color} and similar members.
     */
    get diagonalDown(): Border {
        return this.diagonalDownBorder;
    }
    /**
     * Gets the diagonal border from the top-right to the bottom-left corner (`w:tr2bl`). It is not part of the
     * aggregate {@link Borders.borderType}, {@link Borders.color} and similar members.
     */
    get diagonalUp(): Border {
        return this.diagonalUpBorder;
    }

    private aggregateKeys(): BorderEdgeKey[] {
        return this.includeInside ? ALL_EDGE_KEYS : OUTER_EDGE_KEYS;
    }

    private edgeAt(key: BorderEdgeKey): Border {
        return new Border(this.host, key);
    }

    /**
     * Gets or sets the common border type across applicable edges. Mixed or absent edges return the public default (BorderStyle.None).
     */
    get borderType(): BorderStyle {
        const keys: BorderEdgeKey[] = this.aggregateKeys();
        let common: BorderStyle | undefined;
        let saw: boolean = false;
        for (const key of keys) {
            const t: BorderStyle = this.edgeAt(key).borderType;
            if (!saw) {
                common = t;
                saw = true;
            } else if (t !== common) {
                return DEFAULT_BORDER_TYPE;
            }
        }
        return common !== undefined ? common : DEFAULT_BORDER_TYPE;
    }
    set borderType(value: BorderStyle) {
        if (!isBorderStyleValue(value)) {
            throw new RangeError('Unsupported BorderStyle value');
        }
        const keys: BorderEdgeKey[] = this.aggregateKeys();
        for (const key of keys) {
            this.edgeAt(key).borderType = value;
        }
    }

    /**
     * Gets or sets the common border color across applicable edges.
     */
    get color(): string | Color {
        const keys: BorderEdgeKey[] = this.aggregateKeys();
        let common: string | undefined;
        let saw: boolean = false;
        for (const key of keys) {
            const c: string | Color = this.edgeAt(key).color;
            if (!saw) {
                common = c as string;
                saw = true;
            } else if (c !== common) {
                return DEFAULT_COLOR;
            }
        }
        return common !== undefined ? common : DEFAULT_COLOR;
    }
    set color(value: string | Color) {
        const keys: BorderEdgeKey[] = this.aggregateKeys();
        for (const key of keys) {
            this.edgeAt(key).color = value;
        }
    }

    /**
     * Gets or sets the line width, in points, applied to all the border edges.
     */
    get lineWidth(): number {
        const keys: BorderEdgeKey[] = this.aggregateKeys();
        let common: number | undefined;
        let saw: boolean = false;
        for (const key of keys) {
            const w: number = this.edgeAt(key).lineWidth;
            if (!saw) {
                common = w;
                saw = true;
            } else if (w !== common) {
                return DEFAULT_LINE_WIDTH;
            }
        }
        return common !== undefined ? common : DEFAULT_LINE_WIDTH;
    }
    set lineWidth(value: number) {
        requireFiniteNonNegative(value, 'Borders lineWidth');
        const keys: BorderEdgeKey[] = this.aggregateKeys();
        for (const key of keys) {
            this.edgeAt(key).lineWidth = value;
        }
    }

    /**
     * Gets or sets the distance between the border and the content, in points.
     *
     * If the edges have different values, the getter returns 0.
     */
    get space(): number {
        const keys: BorderEdgeKey[] = this.aggregateKeys();
        let common: number | undefined;
        let saw: boolean = false;
        for (const key of keys) {
            const s: number = this.edgeAt(key).readSpacePoints();
            if (!saw) {
                common = s;
                saw = true;
            } else if (s !== common) {
                return DEFAULT_SPACE;
            }
        }
        return common !== undefined ? common : DEFAULT_SPACE;
    }
    set space(value: number) {
        requireFiniteNonNegative(value, 'Borders space');
        const keys: BorderEdgeKey[] = this.aggregateKeys();
        for (const key of keys) {
            this.edgeAt(key).writeSpacePoints(value);
        }
    }

    /**
     * Gets or sets a value indicating whether the border edges are drawn with a shadow.
     */
    get shadow(): boolean {
        const keys: BorderEdgeKey[] = this.aggregateKeys();
        let common: boolean | undefined;
        let saw: boolean = false;
        for (const keyItem9 of keys) {
            const s: boolean = this.edgeAt(keyItem9!).shadow;
            if (!saw) {
                common = s;
                saw = true;
            } else if (s !== common) {
                return DEFAULT_SHADOW;
            }
        }
        return common !== undefined ? common : DEFAULT_SHADOW;
    }
    set shadow(value: boolean) {
        if (typeof value !== 'boolean') {
            throw new RangeError('Borders shadow must be a boolean');
        }
        const keys: BorderEdgeKey[] = this.aggregateKeys();
        for (const keyItem9 of keys) {
            this.edgeAt(keyItem9!).shadow = value;
        }
    }
}

/**
 * Host that reads/writes a full TableBorders bag via callbacks.
 *
 * @param {Function} read - The read.
 * @param {Function} write - The write.
 * @returns {BorderBagHost} The result.
 * @private
 */
export function createTableBordersHost(
    read: () => TableBorders | undefined,
    write: (value: TableBorders | undefined) => void
): BorderBagHost {
    return {
        readEdge(key: BorderEdgeKey): TableBorder | undefined {
            const bag: TableBorders = read();
            if (bag === undefined) {
                return undefined;
            }
            return readBorderEdge(bag, key);
        },
        writeEdge(key: BorderEdgeKey, edge: TableBorder | undefined): void {
            const prev: TableBorders = read();
            const next: TableBorders = prev !== undefined ? { ...prev } : {};
            writeBorderEdge(next as MutableBorderEdges, key, edge);
            const has: boolean =
                next.top !== undefined ||
                next.bottom !== undefined ||
                next.left !== undefined ||
                next.right !== undefined ||
                next.insideH !== undefined ||
                next.insideV !== undefined ||
                next.tl2br !== undefined ||
                next.tr2bl !== undefined;
            write(has ? next : undefined);
        }
    };
}

/**
 * Host for cell borders; preserves diagonal edges when rewriting.
 *
 * @param {Function} read - The read.
 * @param {Function} write - The write.
 * @returns {BorderBagHost} The result.
 * @private
 */
export function createCellBordersHost(
    read: () => TableCellBorders | undefined,
    write: (value: TableCellBorders | undefined) => void
): BorderBagHost {
    return {
        readEdge(key: BorderEdgeKey): TableBorder | undefined {
            const bag: TableCellBorders = read();
            if (bag === undefined) {
                return undefined;
            }
            return readBorderEdge(bag, key);
        },
        writeEdge(key: BorderEdgeKey, edge: TableBorder | undefined): void {
            const prev: TableCellBorders = read();
            const next: TableCellBorders = prev !== undefined ? { ...prev } : {};
            writeBorderEdge(next as MutableBorderEdges, key, edge);
            const has: boolean =
                next.top !== undefined ||
                next.bottom !== undefined ||
                next.left !== undefined ||
                next.right !== undefined ||
                next.insideH !== undefined ||
                next.insideV !== undefined ||
                next.tl2br !== undefined ||
                next.tr2bl !== undefined;
            write(has ? next : undefined);
        }
    };
}
