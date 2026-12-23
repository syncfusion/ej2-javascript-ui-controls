/**
 * table-row-numbers.ts — Pure layout rules for the row-number labels.
 *
 * No DOM access: the controller feeds measured rectangles in and applies
 * the returned boxes, so the rules can be tested with stub measurements.
 *
 * @hidden
 */

/** Rows shorter than this (px) count as collapsed under a vertical merge. */
const COLLAPSED_HEIGHT: number = 0.5;

/** @hidden */
export interface RowExtent {
    top: number;
    bottom: number;
}

/** @hidden */
export interface LabelBox {
    top: number;
    height: number;
}

/** @hidden */
export interface VisibleBounds {
    top: number;
    bottom: number;
    left: number;
    right: number;
}

/**
 * One label box per row. Rows that collapse to zero height (every cell spans
 * downward) are grouped with the following row that carries the whole height;
 * the group's total height is divided equally among its rows.
 *
 * @param {RowExtent[]} rows - Measured row rectangles in document order.
 * @returns {LabelBox[] | null} Boxes, or null when the table cannot be measured yet.
 * @hidden
 */
export function computeLabelBoxes(rows: readonly RowExtent[]): LabelBox[] | null {
    const boxes: LabelBox[] = [];
    let groupStart: number = -1;
    for (let i: number = 0; i < rows.length; i++) {
        const height: number = rows[i as number].bottom - rows[i as number].top;
        if (height < COLLAPSED_HEIGHT) {
            if (groupStart < 0) {
                groupStart = i;
            }
            continue;
        }
        if (groupStart < 0) {
            boxes.push({ top: rows[i as number].top, height });
            continue;
        }
        const top: number = rows[groupStart as number].top;
        const count: number = i - groupStart + 1;
        const share: number = (rows[i as number].bottom - top) / count;
        for (let k: number = 0; k < count; k++) {
            boxes.push({ top: top + k * share, height: share });
        }
        groupStart = -1;
    }
    if (groupStart >= 0 || boxes.length === 0) {
        return null;
    }
    return boxes;
}

/**
 * Whether the label column is fully inside the visible bounds. When it is
 * not, the table shows no labels at all.
 *
 * @param {number} columnLeft - Left edge of the label column.
 * @param {VisibleBounds} bounds - Visible bounds.
 * @returns {boolean} True when the column can be shown.
 * @hidden
 */
export function isLabelColumnVisible(columnLeft: number, bounds: VisibleBounds): boolean {
    return columnLeft >= bounds.left;
}

/**
 * Vertical part of a box inside the visible bounds.
 *
 * @param {LabelBox} box - Label box.
 * @param {VisibleBounds} bounds - Visible bounds.
 * @returns {Object | null} Clipped amounts cut from the top and bottom, or null when fully outside.
 * @hidden
 */
export function clipLabel(box: LabelBox, bounds: VisibleBounds): { top: number; bottom: number } | null {
    const bottom: number = box.top + box.height;
    if (bottom <= bounds.top || box.top >= bounds.bottom) {
        return null;
    }
    return {
        top: Math.max(0, bounds.top - box.top),
        bottom: Math.max(0, bottom - bounds.bottom)
    };
}

