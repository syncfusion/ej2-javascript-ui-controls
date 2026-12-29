import { ShapeType } from '../presentation/shapetype';
import { ShapeElementKind } from './shape';

/**
 * Specifies the type of a slide item.
 *
 * @remarks
 * Mirrors the .NET `SlideItemType` enumeration, including the numeric values.
 */
export enum SlideItemType {
    /** The slide item type is unknown. */
    Unknown = 0,
    /** The slide item is a picture (`p:pic`). */
    Picture = 1,
    /** The slide item is a table (`p:graphicFrame` holding `a:tbl`). */
    Table = 2,
    /** The slide item is an auto shape (`p:sp`). */
    AutoShape = 3,
    /** The slide item is a group shape (`p:grpSp`). */
    GroupShape = 4,
    /** The slide item is a connection shape (`p:cxnSp`). */
    ConnectionShape = 5,
    /** The slide item is a chart (`p:graphicFrame` holding a chart). */
    Chart = 6,
    /** The slide item is a placeholder (a non-graphic-frame item with `p:ph`). */
    Placeholder = 7,
    /** The slide item is a SmartArt diagram (`p:graphicFrame` holding a diagram). */
    SmartArt = 8,
    /** The slide item is an OLE object (`p:graphicFrame` holding an OLE object). */
    OleObject = 9
}

/**
 * Resolves the public slide item type from the shape's parsed kind.
 *
 * @remarks
 * A `p:ph` marks a placeholder unless the item is a graphic frame, which keeps its own type (as in .NET).
 * @param {ShapeType} kind - Content kind from the shape walk.
 * @param {ShapeElementKind} elementKind - Shape-tree element kind.
 * @param {boolean} isPlaceholder - Whether the item carries a direct `p:ph`.
 * @returns {SlideItemType} The slide item type.
 */
export function resolveSlideItemType(kind: ShapeType, elementKind: ShapeElementKind, isPlaceholder: boolean): SlideItemType {
    if (isPlaceholder && elementKind !== 'graphicFrame') {
        return SlideItemType.Placeholder;
    }
    switch (kind) {
    case 'picture':
        return SlideItemType.Picture;
    case 'table':
        return SlideItemType.Table;
    case 'chart':
        return SlideItemType.Chart;
    case 'diagram':
        return SlideItemType.SmartArt;
    case 'ole':
        return SlideItemType.OleObject;
    case 'shape':
        return shapeElementItemType(elementKind);
    default:
        return SlideItemType.Unknown;
    }
}

/**
 * @param {ShapeElementKind} elementKind - Shape-tree element kind.
 * @returns {SlideItemType} The type for an element whose content kind is `shape`.
 */
function shapeElementItemType(elementKind: ShapeElementKind): SlideItemType {
    if (elementKind === 'grpSp') {
        return SlideItemType.GroupShape;
    }
    if (elementKind === 'cxnSp') {
        return SlideItemType.ConnectionShape;
    }
    return elementKind === 'sp' ? SlideItemType.AutoShape : SlideItemType.Unknown;
}
