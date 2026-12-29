/* eslint-disable security/detect-object-injection -- the indexes are loop counters over the local shape type table */
/**
 * RTF shape layout writer: the anchor, alignment, position and auto shape type mappings of the shape and picture writers
 * (RtfShapeLayoutWriter.cs of the reference).
 *
 * Differences from the reference that come from the EJ2 model:
 * - the reference switches on the .NET enum names; the EJ2 enums carry the schema tokens, so the cases are the same members
 *   under their EJ2 names (`getAutoShapeType` takes the preset geometry token, for example `rect`, instead of the .NET name);
 * - `getLineStyle` takes the .NET name of the compound line style; the EJ2 line format models only the single style, so the
 *   shape writer never calls it with another one.
 *
 * Not supported by the EJ2 model: none in this file.
 *
 * @private
 */
import { HorizontalAlignment, HorizontalOrigin, VerticalAlignment, VerticalOrigin } from '../images/layout-types';
import { _RtfWriter } from './rtf-writer';

/**
 * Rounds half to even, as .NET `Math.Round(double)` does.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {number} value - The value.
 * @returns {number} The rounded value (an integer, never negative zero).
 * @private
 */
export function roundHalfEven(w: _RtfWriter, value: number): number {
    void w;
    if (!isFinite(value)) {
        return 0;
    }
    const floor: number = Math.floor(value);
    const diff: number = value - floor;
    let result: number;
    if (diff < 0.5) {
        result = floor;
    } else if (diff > 0.5) {
        result = floor + 1;
    } else {
        result = floor % 2 === 0 ? floor : floor + 1;
    }
    return result + 0;
}

/**
 * The text of a number as .NET `ToString()` writes it for the values of a shape: no floating point noise.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {number} value - The value.
 * @returns {string} The text.
 * @private
 */
export function formatFloat(w: _RtfWriter, value: number): string {
    void w;
    if (!isFinite(value)) {
        return '0';
    }
    return String(Math.round(value * 1000000) / 1000000 + 0);
}

/**
 * Sets Linestyle based on rtf because the value of rtf and our Linestyle enum values or different (GetLineStyle).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} lineStyle - The .NET name of the compound line style.
 * @returns {number} The rtf value.
 * @private
 */
export function getLineStyle(w: _RtfWriter, lineStyle: string): number {
    void w;
    switch (lineStyle) {
    case 'ThinThin':
        return 1;
    case 'ThickThin':
        return 2;
    case 'ThinThick':
        return 3;
    case 'ThickBetweenThin':
        return 4;
    default:
        return 0;
    }
}

/**
 * Builds the layout in cell token (BuildLayoutInCell).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {boolean} isLayoutInCell - Whether a picture in a table is displayed inside or outside the table.
 * @returns {string} The text.
 * @private
 */
export function buildLayoutInCell(w: _RtfWriter, isLayoutInCell: boolean): string {
    return '{\\sp{\\sn fLayoutInCell}{\\sv ' + (isLayoutInCell ? '1' : '0') + '}}\r\n';
}

/**
 * Builds the horizontal alignment (BuildHorAlignm).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {HorizontalAlignment | undefined} hAlignm - The horizontal alignment of the shape.
 * @returns {string} The text, empty when the shape is positioned by an offset.
 * @private
 */
export function buildHorAlignm(w: _RtfWriter, hAlignm: HorizontalAlignment | undefined): string {
    switch (hAlignm) {
    case HorizontalAlignment.Left:
        return w.m.shape.buildShapeProp(w, 'posh', '1');
    case HorizontalAlignment.Center:
        return w.m.shape.buildShapeProp(w, 'posh', '2');
    case HorizontalAlignment.Right:
        return w.m.shape.buildShapeProp(w, 'posh', '3');
    case HorizontalAlignment.Inside:
        return w.m.shape.buildShapeProp(w, 'posh', '4');
    case HorizontalAlignment.Outside:
        return w.m.shape.buildShapeProp(w, 'posh', '5');
    default:
        return '';
    }
}

/**
 * Builds the vertical alignment (BuildVertAlignm).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {VerticalAlignment | undefined} vAlignm - The vertical alignment of the shape.
 * @returns {string} The text, empty when the shape is positioned by an offset.
 * @private
 */
export function buildVertAlignm(w: _RtfWriter, vAlignm: VerticalAlignment | undefined): string {
    switch (vAlignm) {
    case VerticalAlignment.Top:
        return w.m.shape.buildShapeProp(w, 'posv', '1');
    case VerticalAlignment.Center:
        return w.m.shape.buildShapeProp(w, 'posv', '2');
    case VerticalAlignment.Bottom:
        return w.m.shape.buildShapeProp(w, 'posv', '3');
    case VerticalAlignment.Inside:
        return w.m.shape.buildShapeProp(w, 'posv', '4');
    case VerticalAlignment.Outside:
        return w.m.shape.buildShapeProp(w, 'posv', '5');
    default:
        return '';
    }
}

/**
 * Builds the visibility of a text box (BuildHiddenTextBox): `fHidden` is 0 for a visible one.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {boolean} value - Whether the text box is visible.
 * @returns {string} The text.
 * @private
 */
export function buildHiddenTextBox(w: _RtfWriter, value: boolean): string {
    return '{\\sp{\\sn fHidden}{\\sv ' + (value ? '0' : '1') + '}}\r\n';
}

/**
 * The number of a horizontal origin in the .NET enumeration (the cast `(int)HorizontalOrigin` of the reference).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {HorizontalOrigin | undefined} origin - The origin.
 * @returns {number} The number; 0 (margin) when the origin is not set.
 * @private
 */
export function getHorizontalOriginValue(w: _RtfWriter, origin: HorizontalOrigin | undefined): number {
    void w;
    switch (origin) {
    case HorizontalOrigin.Page:
        return 1;
    case HorizontalOrigin.Column:
        return 2;
    case HorizontalOrigin.Character:
        return 3;
    case HorizontalOrigin.LeftMargin:
        return 4;
    case HorizontalOrigin.RightMargin:
        return 5;
    case HorizontalOrigin.InsideMargin:
        return 6;
    case HorizontalOrigin.OutsideMargin:
        return 7;
    default:
        return 0;
    }
}

/**
 * The number of a vertical origin in the .NET enumeration (the cast `(int)VerticalOrigin` of the reference).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {VerticalOrigin | undefined} origin - The origin.
 * @returns {number} The number; 0 (margin) when the origin is not set.
 * @private
 */
export function getVerticalOriginValue(w: _RtfWriter, origin: VerticalOrigin | undefined): number {
    void w;
    switch (origin) {
    case VerticalOrigin.Page:
        return 1;
    case VerticalOrigin.Paragraph:
        return 2;
    case VerticalOrigin.Line:
        return 3;
    case VerticalOrigin.TopMargin:
        return 4;
    case VerticalOrigin.BottomMargin:
        return 5;
    case VerticalOrigin.InsideMargin:
        return 6;
    case VerticalOrigin.OutsideMargin:
        return 7;
    default:
        return 0;
    }
}

/**
 * Builds the horizontal position (BuildHorPos): only the first four origins have a token.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {HorizontalOrigin | undefined} hPos - The horizontal origin.
 * @returns {string} The text.
 * @private
 */
export function buildHorPos(w: _RtfWriter, hPos: HorizontalOrigin | undefined): string {
    switch (hPos) {
    case HorizontalOrigin.Margin:
        return w.m.shape.buildShapeProp(w, 'posrelh', '0');
    case HorizontalOrigin.Page:
        return w.m.shape.buildShapeProp(w, 'posrelh', '1');
    case HorizontalOrigin.Column:
        return w.m.shape.buildShapeProp(w, 'posrelh', '2');
    case HorizontalOrigin.Character:
        return w.m.shape.buildShapeProp(w, 'posrelh', '3');
    default:
        return '';
    }
}

/**
 * Builds the vertical position (BuildVertPos): only the first four origins have a token.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {VerticalOrigin | undefined} vPos - The vertical origin.
 * @returns {string} The text.
 * @private
 */
export function buildVertPos(w: _RtfWriter, vPos: VerticalOrigin | undefined): string {
    switch (vPos) {
    case VerticalOrigin.Margin:
        return w.m.shape.buildShapeProp(w, 'posrelv', '0');
    case VerticalOrigin.Page:
        return w.m.shape.buildShapeProp(w, 'posrelv', '1');
    case VerticalOrigin.Paragraph:
        return w.m.shape.buildShapeProp(w, 'posrelv', '2');
    case VerticalOrigin.Line:
        return w.m.shape.buildShapeProp(w, 'posrelv', '3');
    default:
        return '';
    }
}

/**
 * Builds the shape position (BuildShapePosition).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {number} horPos - The horizontal position in points.
 * @param {number} vertPos - The vertical position in points.
 * @param {number} shapeW - The shape width in twips.
 * @param {number} shapeH - The shape height in twips.
 * @returns {string} The text.
 * @private
 */
export function buildShapePosition(w: _RtfWriter, horPos: number, vertPos: number, shapeW: number, shapeH: number): string {
    const twips: number = w.m.helper.TWENTIETH_OF_POINT;
    const round: (value: number) => string = (value: number): string => String(roundHalfEven(w, value));
    if (horPos === 0 && vertPos === 0) {
        return '\\shpright' + shapeW + '\\shpbottom' + shapeH;
    }
    return '\\shpleft' + round(horPos * twips) + '\\shptop' + round(vertPos * twips)
        + '\\shpright' + round(horPos * twips + shapeW) + '\\shpbottom' + round(vertPos * twips + shapeH);
}

/**
 * The rtf shape type of each preset geometry token (the table of GetAutoShapeType; the comment of each entry is the .NET name).
 */
const AUTO_SHAPE_TYPES: Array<[string, number]> = [
    ['rect', 1], ['roundRect', 2], ['ellipse', 3], ['diamond', 4], ['triangle', 5], ['rtTriangle', 6], ['parallelogram', 7],
    ['trapezoid', 8], ['hexagon', 9], ['octagon', 10], ['plus', 11] /* Cross */, ['star5', 12], ['rightArrow', 13],
    ['homePlate', 15] /* Pentagon */, ['cube', 16], ['wedgeRoundRectCallout', 17] /* RoundedRectangularCallout */, ['star16', 18],
    ['arc', 19], ['line', 20], ['plaque', 21], ['can', 22], ['donut', 23], ['straightConnector1', 32] /* StraightConnector */,
    ['bentConnector2', 33], ['bentConnector3', 34] /* ElbowConnector */, ['bentConnector4', 35], ['bentConnector5', 36],
    ['curvedConnector2', 37], ['curvedConnector3', 38] /* CurvedConnector */, ['curvedConnector4', 39], ['curvedConnector5', 40],
    ['borderCallout1', 41] /* LineCallout1NoBorder */, ['borderCallout2', 42], ['borderCallout3', 43],
    ['accentCallout1', 44] /* LineCallout1AccentBar */, ['accentCallout2', 45], ['accentCallout3', 46],
    ['callout1', 47] /* LineCallout1 */, ['callout2', 48], ['callout3', 49],
    ['accentBorderCallout1', 50] /* LineCallout1BorderAndAccentBar */, ['accentBorderCallout2', 51], ['accentBorderCallout3', 52],
    ['ribbon2', 53] /* DownRibbon */, ['ribbon', 54] /* UpRibbon */, ['chevron', 55], ['pentagon', 56] /* RegularPentagon */,
    ['noSmoking', 57] /* NoSymbol */, ['star8', 58], ['star32', 60], ['wedgeRectCallout', 61] /* RectangularCallout */,
    ['wedgeEllipseCallout', 63] /* OvalCallout */, ['wave', 64], ['foldedCorner', 65], ['leftArrow', 66], ['downArrow', 67],
    ['upArrow', 68], ['leftRightArrow', 69], ['upDownArrow', 70], ['irregularSeal1', 71] /* Explosion1 */,
    ['irregularSeal2', 72] /* Explosion2 */, ['lightningBolt', 73], ['heart', 74], ['quadArrow', 76], ['leftArrowCallout', 77],
    ['rightArrowCallout', 78], ['upArrowCallout', 79], ['downArrowCallout', 80], ['leftRightArrowCallout', 81],
    ['upDownArrowCallout', 82], ['quadArrowCallout', 83], ['bevel', 84], ['leftBracket', 85], ['rightBracket', 86],
    ['leftBrace', 87], ['rightBrace', 88], ['leftUpArrow', 89], ['bentUpArrow', 90], ['bentArrow', 91], ['star24', 92],
    ['stripedRightArrow', 93], ['notchedRightArrow', 94], ['blockArc', 95], ['smileyFace', 96], ['verticalScroll', 97],
    ['horizontalScroll', 98], ['circularArrow', 99], ['uturnArrow', 101] /* UTurnArrow */, ['curvedRightArrow', 102],
    ['curvedLeftArrow', 103], ['curvedUpArrow', 104], ['curvedDownArrow', 105], ['cloudCallout', 106],
    ['ellipseRibbon2', 107] /* CurvedDownRibbon */, ['ellipseRibbon', 108] /* CurvedUpRibbon */, ['flowChartProcess', 109],
    ['flowChartDecision', 110], ['flowChartInputOutput', 111] /* FlowChartData */, ['flowChartPredefinedProcess', 112],
    ['flowChartInternalStorage', 113], ['flowChartDocument', 114], ['flowChartMultidocument', 115] /* FlowChartMultiDocument */,
    ['flowChartTerminator', 116], ['flowChartPreparation', 117], ['flowChartManualInput', 118], ['flowChartManualOperation', 119],
    ['flowChartConnector', 120], ['flowChartPunchedCard', 121] /* FlowChartCard */, ['flowChartPunchedTape', 122],
    ['flowChartSummingJunction', 123], ['flowChartOr', 124], ['flowChartCollate', 125], ['flowChartSort', 126],
    ['flowChartExtract', 127], ['flowChartMerge', 128], ['flowChartOfflineStorage', 130] /* FlowChartStoredData */,
    ['flowChartMagneticTape', 131] /* FlowChartSequentialAccessStorage */, ['flowChartMagneticDisk', 132],
    ['flowChartMagneticDrum', 133] /* FlowChartDirectAccessStorage */, ['flowChartDisplay', 134], ['flowChartDelay', 135],
    ['flowChartAlternateProcess', 176], ['flowChartOffpageConnector', 177] /* FlowChartOffPageConnector */,
    ['leftRightUpArrow', 182], ['sun', 183], ['moon', 184], ['bracketPair', 185] /* DoubleBracket */,
    ['bracePair', 186] /* DoubleBrace */, ['star4', 187], ['doubleWave', 188]
];

/**
 * Sets AutoShapeType based on rtf because the value of rtf and our AutoShapeType enum values or different (GetAutoShapeType).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} shapeValue - The preset geometry token of the shape (`AutoShapeType` value, for example `rect`).
 * @returns {number} The rtf shape type; 0 when the shape type has no rtf counterpart.
 * @private
 */
export function getAutoShapeType(w: _RtfWriter, shapeValue: string): number {
    void w;
    for (let i: number = 0; i < AUTO_SHAPE_TYPES.length; i++) {
        if (AUTO_SHAPE_TYPES[i][0] === shapeValue) {
            return AUTO_SHAPE_TYPES[i][1];
        }
    }
    return 0;
}
