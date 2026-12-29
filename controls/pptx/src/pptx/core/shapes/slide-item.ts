import { SlideItemType } from './slide-item-type';

/**
 * The members every slide item shares: a shape, a picture, a table or a chart.
 *
 * @remarks
 * Typed as an interface because it is a compile-time contract. Runtime narrowing uses the
 * classes: `instanceof Table`, `instanceof Chart` or `instanceof Picture`, which all extend {@link Shape}.
 */
export interface SlideItem {
    /** The kind of slide item: picture, table, auto shape, group, connector, chart, placeholder, SmartArt or OLE object. */
    readonly slideItemType: SlideItemType;
    /** Drawing element id (`cNvPr/@id`), decimal string. */
    readonly id: string;
    /** Shape name (`cNvPr/@name`). */
    readonly name: string;
    /** Alternative title (`cNvPr/@title`), when authored. */
    readonly title: string | undefined;
    /** Alternative text description (`cNvPr/@descr`), when authored. */
    readonly description: string | undefined;
    /** Whether the item is hidden (`cNvPr/@hidden`). */
    readonly hidden: boolean;
    /** Left edge in points; `undefined` when the item has no direct transform. */
    readonly x: number | undefined;
    /** Top edge in points; `undefined` when the item has no direct transform. */
    readonly y: number | undefined;
    /** Width in points; `undefined` when the item has no direct transform. */
    readonly width: number | undefined;
    /** Height in points; `undefined` when the item has no direct transform. */
    readonly height: number | undefined;
}
