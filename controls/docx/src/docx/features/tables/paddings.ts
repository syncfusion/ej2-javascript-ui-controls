/**
 * Table / cell padding facade over `TableCellMargins` (points).
 *
 * Wire units remain DXA twips via tbl-pr / tc-pr serializers.
 *
 * @public
 */
import { TableCellMargins } from './tbl-pr';

/**
 * Host that reads/writes a full cell-margins bag.
 *
 * @private
 */
export interface PaddingsHost {
    read(): TableCellMargins | undefined;
    write(value: TableCellMargins | undefined): void;
}

/**
 * Four-sided padding values in points.
 *
 * @public
 */
export class Paddings {
    /** Specifies the constant value for left key. */
    static readonly LeftKey: number = 1;
    /** Specifies the constant value for top key. */
    static readonly TopKey: number = 2;
    /** Specifies the constant value for bottom key. */
    static readonly BottomKey: number = 3;
    /** Specifies the constant value for right key. */
    static readonly RightKey: number = 4;

    private readonly host: PaddingsHost;

    /**
     * @param {PaddingsHost} host - The host.
     * @private
     */
    constructor(host: PaddingsHost) {
        this.host = host;
    }

    /**
     * Returns the value indicating whether the key exists in the properties collection, that is whether the
     * side was set explicitly (an unset side reads as 0, so this tells an unset side from 0).
     *
     * @param {number} key - The key: {@link Paddings.LeftKey}, {@link Paddings.TopKey}, {@link Paddings.BottomKey}
     * or {@link Paddings.RightKey}.
     * @returns {boolean} `true` if the specified key is present, otherwise `false`.
     * @public
     */
    hasKey(key: number): boolean {
        const m: TableCellMargins = this.host.read();
        if (m === undefined) {
            return false;
        }
        switch (key) {
        case Paddings.LeftKey:
            return m.left !== undefined;
        case Paddings.TopKey:
            return m.top !== undefined;
        case Paddings.BottomKey:
            return m.bottom !== undefined;
        case Paddings.RightKey:
            return m.right !== undefined;
        default:
            return false;
        }
    }

    /**
     * Gets a value indicating whether all the paddings are 0 (or unset).
     *
     * @returns {boolean} The result.
     * @private
     */
    get isEmpty(): boolean {
        return this.left === 0 && this.right === 0 && this.top === 0 && this.bottom === 0;
    }

    /**
     * Gets a value indicating whether no side was set explicitly.
     *
     * @returns {boolean} The result.
     * @private
     */
    get isDefault(): boolean {
        return !this.hasKey(Paddings.LeftKey) && !this.hasKey(Paddings.TopKey)
            && !this.hasKey(Paddings.BottomKey) && !this.hasKey(Paddings.RightKey);
    }

    /**
     * Imports the paddings: copies only the sides that are set explicitly in `basePaddings`.
     *
     * @param {Paddings} basePaddings - The base paddings.
     * @returns {void} Nothing is returned.
     * @private
     */
    importPaddings(basePaddings: Paddings): void {
        if (basePaddings.hasKey(Paddings.LeftKey)) {
            this.left = basePaddings.left;
        }
        if (basePaddings.hasKey(Paddings.RightKey)) {
            this.right = basePaddings.right;
        }
        if (basePaddings.hasKey(Paddings.TopKey)) {
            this.top = basePaddings.top;
        }
        if (basePaddings.hasKey(Paddings.BottomKey)) {
            this.bottom = basePaddings.bottom;
        }
    }

    /**
     * Updates the paddings from `padding` (all four sides) unless it is default.
     *
     * @param {Paddings} padding - The padding.
     * @returns {void} Nothing is returned.
     * @private
     */
    updatePaddings(padding: Paddings): void {
        if (!padding.isDefault) {
            this.left = padding.left;
            this.right = padding.right;
            this.top = padding.top;
            this.bottom = padding.bottom;
        }
    }

    /**
     * Gets or sets the left padding, in points.
     */
    get left(): number {
        const m: TableCellMargins = this.host.read();
        return m !== undefined && m.left !== undefined ? m.left : 0;
    }
    set left(value: number) {
        this.writeSide('left', value);
    }

    /**
     * Gets or sets the right padding, in points.
     */
    get right(): number {
        const m: TableCellMargins = this.host.read();
        return m !== undefined && m.right !== undefined ? m.right : 0;
    }
    set right(value: number) {
        this.writeSide('right', value);
    }

    /**
     * Gets or sets the top padding, in points.
     */
    get top(): number {
        const m: TableCellMargins = this.host.read();
        return m !== undefined && m.top !== undefined ? m.top : 0;
    }
    set top(value: number) {
        this.writeSide('top', value);
    }

    /**
     * Gets or sets the bottom padding, in points.
     */
    get bottom(): number {
        const m: TableCellMargins = this.host.read();
        return m !== undefined && m.bottom !== undefined ? m.bottom : 0;
    }
    set bottom(value: number) {
        this.writeSide('bottom', value);
    }

    /**
     * Gets or sets the common value when all sides match; otherwise the top side.
     */
    get all(): number {
        const top: number = this.top;
        if (this.bottom === top && this.left === top && this.right === top) {
            return top;
        }
        return top;
    }

    /**
     * Sets all four sides to the same point value.
     *
     * @param {number} value - Specifies the value.
     * @returns {void} Nothing.
     */
    set all(value: number) {
        this.host.write({
            top: value,
            bottom: value,
            left: value,
            right: value
        });
    }

    private writeSide(side: 'top' | 'bottom' | 'left' | 'right', value: number): void {
        const prev: TableCellMargins = this.host.read();
        const top: number = side === 'top' ? value : (prev !== undefined ? prev.top : undefined);
        const bottom: number = side === 'bottom' ? value : (prev !== undefined ? prev.bottom : undefined);
        const left: number = side === 'left' ? value : (prev !== undefined ? prev.left : undefined);
        const right: number = side === 'right' ? value : (prev !== undefined ? prev.right : undefined);
        this.host.write({
            top: top,
            bottom: bottom,
            left: left,
            right: right
        });
    }
}
