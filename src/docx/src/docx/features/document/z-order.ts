/**
 * Z-order sorting of the floating items of a document. Port of the `Z-Order Implementation` region of the .NET
 * `WordDocument` (`IsFloatingItemsContainSameZIndexValue`, `SortByZIndex`, `SetZOrderPosition`).
 *
 * @private
 */

/**
 * A floating item that has a drawing order.
 *
 * @private
 */
export interface ZOrderItem {
    getZOrder(): number;
    setZOrder(value: number): void;
}

/** Step between two renumbered z-order values. */
const Z_ORDER_STEP: number = 1024;

/**
 * Checks whether two items have exactly equal signed z-order values.
 *
 * @param {ZOrderItem[]} items - The floating items.
 * @returns {boolean} True when a signed z-order value occurs twice.
 * @private
 */
function containsSameZIndexValue<T extends ZOrderItem>(items: ReadonlyArray<T>): boolean {
    const seen: Set<number> = new Set<number>();
    for (const item of items) {
        const value: number = item.getZOrder();
        if (seen.has(value)) {
            return true;
        }
        seen.add(value);
    }
    return false;
}

/**
 * Sorts the floating items by ascending absolute z-order, then renumbers them 1024, 2048, ... keeping the sign of
 * each original value. The sort is a faithful port of the reference adjacent-swap loops: equal absolute values swap
 * only when the later item asks to be sorted by its position, so it is not a stable or transitive numeric sort.
 *
 * @param {ZOrderItem[]} items - The floating items; reordered in place.
 * @param {boolean} isFromHTMLExport - True to sort and renumber even when no signed values are equal.
 * @param {Function} isNeedToSortByItsPosition - Whether the later item must move before the previous one.
 * @returns {void} Nothing is returned.
 * @private
 */
export function sortByZIndex<T extends ZOrderItem>(
    items: T[],
    isFromHTMLExport: boolean,
    isNeedToSortByItsPosition: (item: T, previous: T) => boolean
): void {
    if (!isFromHTMLExport && !containsSameZIndexValue(items)) {
        return;
    }
    for (let i: number = 0; i < items.length - 1; i++) {
        for (let j: number = 0; j < items.length - 1 - i; j++) {
            const [previous, next]: T[] = items.slice(j, j + 2);
            const previousOrder: number = Math.abs(previous.getZOrder());
            const nextOrder: number = Math.abs(next.getZOrder());
            if (previousOrder > nextOrder || (previousOrder === nextOrder && isNeedToSortByItsPosition(next, previous))) {
                items.splice(j, 2, next, previous);
            }
        }
    }
    setZOrderPosition(items);
}

/**
 * Renumbers the z-order of the sorted items, keeping the sign of each original value (zero counts as positive).
 *
 * @param {ZOrderItem[]} items - The sorted floating items.
 * @returns {void} Nothing is returned.
 * @private
 */
function setZOrderPosition<T extends ZOrderItem>(items: ReadonlyArray<T>): void {
    items.forEach((item: T, index: number) => {
        const magnitude: number = (index + 1) * Z_ORDER_STEP;
        item.setZOrder(item.getZOrder() >= 0 ? magnitude : -magnitude);
    });
}
