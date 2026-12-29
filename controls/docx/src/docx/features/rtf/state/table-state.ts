/* eslint-disable security/detect-object-injection -- fixed edge names into small objects this module creates */
import { ShadingPattern } from '../../document/paragraph-format';

/**
 * A border of a table, a row or a cell. A field is undefined until a word sets it.
 *
 * @private
 */
export interface _RtfTableBorder {
    /** DOM border style, for example `single`; `nil` for no border. */
    style: string | undefined;
    /** Width in points. */
    width: number | undefined;
    /** `RRGGBB` or `auto`. */
    color: string | undefined;
    shadow: boolean | undefined;
}

/**
 * The borders that `\trbrdr*` words select.
 *
 * @private
 */
export type _RtfRowEdge = 'top' | 'left' | 'bottom' | 'right' | 'insideH' | 'insideV';
/**
 * The borders that `\clbrdr*` and `\cldgl*` words select.
 *
 * @private
 */
export type _RtfCellEdge = 'top' | 'left' | 'bottom' | 'right' | 'diagDown' | 'diagUp';

/**
 * Creates a border with nothing set.
 *
 * @returns {_RtfTableBorder} The border.
 * @private
 */
export function _newTableBorder(): _RtfTableBorder {
    return { style: undefined, width: undefined, color: undefined, shadow: undefined };
}

/**
 * The borders of a row or a cell, by edge name. An edge no word selected is absent.
 *
 * @private
 */
export class _RtfBorderSet {
    private readonly items: { [edge: string]: _RtfTableBorder } = {};

    /**
     * Gets a border for update, creating it when missing.
     *
     * @param {string} edge - The edge name.
     * @returns {_RtfTableBorder} The border.
     */
    border(edge: string): _RtfTableBorder {
        if (!Object.prototype.hasOwnProperty.call(this.items, edge)) {
            this.items[edge] = _newTableBorder();
        }
        return this.items[edge];
    }

    /**
     * Reads a border without creating it.
     *
     * @param {string} edge - The edge name.
     * @returns {_RtfTableBorder | undefined} The border, or undefined.
     */
    read(edge: string): _RtfTableBorder | undefined {
        return Object.prototype.hasOwnProperty.call(this.items, edge) ? this.items[edge] : undefined;
    }
}

/**
 * Shading of a row or a cell: a pattern of the fore color over the back color.
 *
 * @private
 */
export interface _RtfTableShading {
    /** `RRGGBB`. */
    back: string | undefined;
    /** `RRGGBB`. */
    fore: string | undefined;
    /** DOM shading pattern; undefined when no shading word was read. */
    pattern: ShadingPattern | undefined;
}

/**
 * Creates an empty shading.
 *
 * @returns {_RtfTableShading} The shading.
 * @private
 */
export function _newTableShading(): _RtfTableShading {
    return { back: undefined, fore: undefined, pattern: undefined };
}

/**
 * A merge flag of a cell.
 *
 * @private
 */
export enum _RtfMerge {
    None = 0,
    Start = 1,
    Continue = 2
}

/**
 * A padding that has a value and a unit flag. A flag of 0 means "ignore the value" (Word follows the specification).
 *
 * @private
 */
export interface _RtfPadding {
    /** Points. */
    value: number | undefined;
    /** The `\...fX` unit flag; undefined when the word was not seen. */
    flag: number | undefined;
}

/**
 * Creates a padding with nothing set.
 *
 * @returns {_RtfPadding} The padding.
 * @private
 */
export function _newPadding(): _RtfPadding {
    return { value: undefined, flag: undefined };
}

/**
 * The padding that applies: the value, unless its unit flag is 0.
 *
 * @param {_RtfPadding} padding - The padding.
 * @returns {number | undefined} The points, or undefined when there is none.
 * @private
 */
export function _paddingValue(padding: _RtfPadding): number | undefined {
    return padding.flag === 0 ? undefined : padding.value;
}

/**
 * The four sides of a padding.
 *
 * @private
 */
export interface _RtfPaddings {
    left: _RtfPadding;
    top: _RtfPadding;
    right: _RtfPadding;
    bottom: _RtfPadding;
}

/**
 * Creates four empty paddings.
 *
 * @returns {_RtfPaddings} The paddings.
 * @private
 */
export function _newPaddings(): _RtfPaddings {
    return { left: _newPadding(), top: _newPadding(), right: _newPadding(), bottom: _newPadding() };
}

/**
 * A cell definition: what the `\cl...` words before one `\cellx` say.
 *
 * @private
 */
export class _RtfCellDef {
    /** The right boundary in twips, from `\cellx`. */
    right: number = 0;
    horizontalMerge: _RtfMerge = _RtfMerge.None;
    verticalMerge: _RtfMerge = _RtfMerge.None;
    verticalAlignment: 'top' | 'center' | 'bottom' | undefined = undefined;
    /** DOM text direction: `lrTb`, `tbRl`, `btLr`, `lrTbV` or `tbRlV`. */
    textDirection: string | undefined = undefined;
    noWrap: boolean = false;
    fitText: boolean = false;
    paddings: _RtfPaddings = _newPaddings();
    /** `\clftsWidth`: 0 none, 1 auto, 2 percent (50ths), 3 twips. */
    widthType: number | undefined = undefined;
    /** `\clwWidth`, in the unit of the type. */
    widthValue: number | undefined = undefined;
    readonly borders: _RtfBorderSet = new _RtfBorderSet();
    readonly shading: _RtfTableShading = _newTableShading();
}

/**
 * The floating-table positioning words of a row.
 *
 * @private
 */
export interface _RtfRowPositioning {
    /** True when any `\tdfrmtxt*`, `\tph*`, `\tpv*` or `\tpos*` word was read. */
    present: boolean;
    horizontalOrigin: 'column' | 'margin' | 'page' | undefined;
    verticalOrigin: 'margin' | 'paragraph' | 'page' | undefined;
    /** Points. */
    horizontal: number | undefined;
    vertical: number | undefined;
    top: number | undefined;
    bottom: number | undefined;
    left: number | undefined;
    right: number | undefined;
    /** `\tposxc` and the other aligned positions; the DOM cannot store them. */
    aligned: boolean;
}

/**
 * Creates an empty positioning.
 *
 * @returns {_RtfRowPositioning} The positioning.
 * @private
 */
export function _newRowPositioning(): _RtfRowPositioning {
    return {
        present: false, horizontalOrigin: undefined, verticalOrigin: undefined, horizontal: undefined, vertical: undefined,
        top: undefined, bottom: undefined, left: undefined, right: undefined, aligned: false
    };
}

/**
 * A row definition: what the row words before `\cellx` (and the repeated ones before `\row`) say.
 *
 * @private
 */
export class _RtfRowDef {
    alignment: 'left' | 'center' | 'right' | undefined = undefined;
    bidi: boolean = false;
    /** Twips: positive is "at least", negative is "exactly"; 0 or undefined is automatic. */
    height: number | undefined = undefined;
    header: boolean = false;
    cantSplit: boolean = false;
    autoFit: boolean = false;
    /** `\trgaph` in points (half the space between columns). */
    gap: number | undefined = undefined;
    paddings: _RtfPaddings = _newPaddings();
    /** `\trleft` in twips. */
    left: number = 0;
    leftDefined: boolean = false;
    /** `\tblind` in twips. */
    indent: number | undefined = undefined;
    widthType: number | undefined = undefined;
    widthValue: number | undefined = undefined;
    /** The `\trspdfX` side words set this; points. */
    cellSpacing: number | undefined = undefined;
    readonly spacing: { left: number; top: number; bottom: number; right: number } = { left: 0, top: 0, bottom: 0, right: 0 };
    readonly borders: _RtfBorderSet = new _RtfBorderSet();
    readonly shading: _RtfTableShading = _newTableShading();
    /** `\trshdng`, hundredths of a percent. */
    shadingPercent: number | undefined = undefined;
    readonly positioning: _RtfRowPositioning = _newRowPositioning();
}

/**
 * The definition being read for one nesting depth: the row, the cells stored so far and the cell being defined.
 *
 * @private
 */
export class _RtfFrame {
    row: _RtfRowDef = new _RtfRowDef();
    cells: _RtfCellDef[] = [];
    pending: _RtfCellDef = new _RtfCellDef();
}

/**
 * Which border the border-kind words (`\brdrs`, `\brdrw`, ...) change: a border of the row, of the pending cell, or
 * (`none`) a border of the paragraph.
 *
 * @private
 */
export type _RtfBorderTarget = 'none' | 'cell' | 'row';

/**
 * Table state: the definition frames and the flags that the structure of rows and cells depends on.
 * Behavior follows the reference; see `docs/rtf/decisions.md` (slice 8).
 *
 * @private
 */
export class _RtfTableState {
    /** One frame per nesting depth that has a row definition being read. */
    frames: _RtfFrame[] = [];
    /** The paragraph's table depth: 0 outside a table, `\itap` inside. */
    level: number = 0;
    /** The depth of the last paragraph written. */
    previousLevel: number = 0;
    /** True from `\trowd`, `\intbl` and `\cell` until the row ends. */
    inTable: boolean = false;
    /** True from `\trowd`, `\ltrrow` and `\intbl` until the row ends. */
    isRow: boolean = false;
    /** True after `\cell`: the next paragraph or cell opens a new cell. */
    cellFinished: boolean = false;
    /** The kind of border the border-kind words change. */
    target: _RtfBorderTarget = 'none';
    /** The edge the target selects. */
    edge: string = '';

    /**
     * The frame of the innermost depth, created when none exists.
     *
     * @returns {_RtfFrame} The frame.
     */
    get frame(): _RtfFrame {
        if (this.frames.length === 0) {
            this.frames.push(new _RtfFrame());
        }
        return this.frames[this.frames.length - 1];
    }

    /**
     * `\trowd`: starts a fresh row definition. At depth 1 or less every frame is dropped; deeper, the frames above the
     * enclosing depth are dropped, so the outer definition survives a nested table.
     *
     * @returns {void}
     */
    rowStart(): void {
        this.isRow = true;
        this.inTable = true;
        this.target = 'none';
        if (this.level <= 1) {
            this.frames = [];
        } else if (this.frames.length >= this.level) {
            this.frames.length = this.level - 1;
        }
        this.frames.push(new _RtfFrame());
    }
}
