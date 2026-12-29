/**
 * RTF writer for text boxes, the shape fill / line helpers and the page background.
 *
 * Port of `RtfTextBoxWriter.cs` (DocIO `RtfWriter`, partial class) plus `RtfWriter.BuildBackground` as
 * {@link buildDocumentBackground}. Every builder returns the RTF text.
 *
 * Mapping of the model: `WTextBox` is `TextBox` (`drawing/drawing-shape.ts`); a text box is always its own shape
 * (`IsShape` is true and `Shape` is the text box itself), its layout is `TextBox.textBoxFormat`, its text is `TextBox.body`.
 * The fill of the text box (`TextBoxFormat.FillEfects`, a `Background`) is built from `TextBox.fillFormat`
 * (`shapeFillToBackground`); the background of the document from `Background` of the settings feature.
 * The inline wrapping of the reference is not written back to the model: the effective wrapping style (inline becomes top
 * and bottom) is computed locally (`effectiveWrappingStyle`). `TextWrappingStyle.None` (`wrapNone` in front of the text)
 * is written like in front of text.
 *
 * Not supported by the EJ2 model (the token is skipped, or written with the default of the reference):
 * - `TextBoxFormat.IsHeaderTextBox`: derived from the owner chain (the text box is in a header or footer).
 * - `Shape.FallbackPic` (the fallback picture of a shape): never present, so an inline text box is always written as top
 *   and bottom and no fallback picture is written.
 * - `Shape.EffectList` (shadow and 3D effects of the text box): the reference builds `BuildShapeShadowTokens` and
 *   `BuildShape3DTokens` into a buffer that it never writes, so nothing is lost.
 * - `TextBoxFormat.LineStyle` (compound lines such as double or thick-thin): the EJ2 line format models only the single
 *   line, so `\lineStyle0` is written.
 * - `TextBoxFormat.OrderIndex`: `DrawingShape.zOrderPosition` (`wp:anchor/@relativeHeight`) is written for `\shpz`.
 * - `TextVerticalAlignment.Justified` / `Distributed` have no `anchorText` value in the reference: no token is written.
 * - The `Background` of the document: only the colour of `w:background` is modelled (no gradient, picture or texture, and a
 *   theme colour without value cannot be resolved); a background without colour writes nothing. A picture, texture or gradient
 *   background can be written by {@link buildShapeFill} when the caller builds the {@link RtfBackground}.
 * - A gradient fill of a text box is mapped to the DocIO shading style / variant approximately: the first and last stop are
 *   the two colours and the angle of a linear gradient selects horizontal, vertical or diagonal shading; a path gradient
 *   is "from center". A pattern fill is written as the solid foreground colour.
 *
 * @private
 */
import { _RtfWriter } from './rtf-writer';
import { Color, colorToHexWire, normalizeColorHex } from '../document/color';
import { Body } from '../document/body';
import { HeaderFooter } from '../document/headers-footers';
import { TableCell } from '../tables/index';
import { TextBox } from '../drawing/drawing-shape';
import { TextDirection, TextVerticalAlignment } from '../drawing/body-pr';
import { FillType } from '../drawing/fill-format';
import { GradientFillInfo, LineCap, LineDashing } from '../drawing/sp-pr';
import { HeightOrigin, WidthOrigin } from '../drawing/text-frame';
import {
    HorizontalAlignment, HorizontalOrigin, TextWrappingStyle, VerticalAlignment, VerticalOrigin
} from '../images/layout-types';
import { Picture } from '../images/index';
import { backgroundFor } from '../settings/index';
import { Background } from '../settings/document-background';

/** `DLSConstants.EmusPerPoint`. */
const EMUS_PER_POINT: number = 12700;
/** `DLSConstants.ImageScalingFactor`. */
const IMAGE_SCALING_FACTOR: number = 10;
/** `DLSConstants.FixedPointsUnit`. */
const FIXED_POINTS_UNIT: number = 65536;

/**
 * The shading style of a gradient background (`GradientShadingStyle`).
 *
 * @private
 */
export type RtfGradientShadingStyle = 'Horizontal' | 'Vertical' | 'DiagonalUp' | 'DiagonalDown' | 'FromCorner' | 'FromCenter';

/**
 * The shading variant of a gradient background (`GradientShadingVariant`).
 *
 * @private
 */
export type RtfGradientShadingVariant = 'ShadingUp' | 'ShadingDown' | 'ShadingMiddle' | 'ShadingOut';

/**
 * The compound line style of a text box (`TextBoxLineStyle`).
 *
 * @private
 */
export type RtfTextBoxLineStyle = 'Simple' | 'Double' | 'ThickThin' | 'ThinThick' | 'Triple';

/**
 * The gradient of a background (`Background.Gradient`).
 *
 * @private
 */
export interface RtfGradient {
    readonly shadingStyle: RtfGradientShadingStyle;
    readonly shadingVariant: RtfGradientShadingVariant;
    /** The first colour: an `RRGGBB` string or a {@link Color}. */
    readonly color1: string | Color;
    /** The second colour. */
    readonly color2: string | Color;
}

/**
 * The fill of a shape or of a page (`Background`): what {@link buildShapeFill} writes.
 *
 * @private
 */
export interface RtfBackground {
    /** `BackgroundType`: `none` is `NoBackground`. */
    readonly type: 'none' | 'color' | 'picture' | 'texture' | 'gradient';
    /** The colour of a `color` background: an `RRGGBB` string or a {@link Color}. */
    readonly color?: string | Color;
    /** The image of a `picture` or `texture` background. */
    readonly picture?: Picture;
    /** The gradient of a `gradient` background. */
    readonly gradient?: RtfGradient;
}

/**
 * Rounds half to even (.NET `Math.Round(double)`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {number} value - The value.
 * @returns {number} The rounded integer.
 */
function roundEven(w: _RtfWriter, value: number): number {
    return w.m.shapeLayout.roundHalfEven(w, value);
}

/**
 * Rounds half to even to two decimals and writes the number like .NET (`Math.Round(value, 2).ToString()`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {number} value - The value.
 * @returns {string} The text.
 */
function roundTwoDecimals(w: _RtfWriter, value: number): string {
    return String(roundEven(w, value * 100) / 100 + 0);
}

/**
 * The text of a floating point value without floating point noise (`float.ToString()`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {number} value - The value.
 * @returns {string} The text.
 */
function floatText(w: _RtfWriter, value: number): string {
    return w.m.shapeLayout.formatFloat(w, value);
}

/**
 * Whether the colour is the empty colour (`Color.IsEmpty`).
 *
 * @param {string | Color | undefined} color - The colour.
 * @returns {boolean} True when empty.
 */
function isEmptyColor(color: string | Color | undefined): boolean {
    if (color === undefined) {
        return true;
    }
    if (typeof color === 'string') {
        const text: string = color.trim().toLowerCase();
        return text.length === 0 || text === 'auto';
    }
    return color === Color.Transparent;
}

/**
 * Whether the colour is white (`Color.Name == Color.White.Name`).
 *
 * @param {string | Color} color - The colour.
 * @returns {boolean} True for white.
 */
function isWhite(color: string | Color): boolean {
    if (typeof color === 'string') {
        const text: string = color.trim().replace(/^#/, '').toLowerCase();
        // A colour read from a file is an ARGB colour whose name is its hexadecimal value, not "White": it is written.
        return text === 'white';
    }
    return color === Color.White;
}

/**
 * Whether the colour is black (`Color.Name == Color.Black.Name`).
 *
 * @param {string | Color} color - The colour.
 * @returns {boolean} True for black.
 */
function isBlack(color: string | Color): boolean {
    if (typeof color === 'string') {
        const text: string = color.trim().replace(/^#/, '').toLowerCase();
        return text === '000000' || text === 'black';
    }
    return color === Color.Black;
}

/**
 * The colour as six hex digits (`RRGGBB`), or an empty string for an empty or unknown colour.
 *
 * @param {string | Color | undefined} color - The colour.
 * @returns {string} The hex digits.
 */
function colorHexOf(color: string | Color | undefined): string {
    if (isEmptyColor(color)) {
        return '';
    }
    const hex: string | undefined = typeof color === 'string' ? normalizeColorHex(color) : colorToHexWire(color);
    return hex === undefined ? '' : hex;
}

/**
 * The wrapping style the reference works with: an inline text box is written as top and bottom, and the model is not changed.
 *
 * @param {TextBox} textBox - The text box.
 * @returns {TextWrappingStyle} The effective wrapping style.
 */
function effectiveWrappingStyle(textBox: TextBox): TextWrappingStyle {
    const style: TextWrappingStyle = textBox.textBoxFormat.textWrappingStyle;
    if (style === TextWrappingStyle.Inline) {
        return TextWrappingStyle.TopAndBottom;
    }
    return style === TextWrappingStyle.None ? TextWrappingStyle.InFrontOfText : style;
}

/**
 * Whether the text box is in a header or a footer (`TextBoxFormat.IsHeaderTextBox`).
 *
 * @param {TextBox} textBox - The text box.
 * @returns {boolean} True in a header or footer.
 */
function isHeaderTextBox(textBox: TextBox): boolean {
    let body: Body | undefined = textBox.ownerParagraph === undefined ? undefined : textBox.ownerParagraph.ownerTextBody;
    for (let depth: number = 0; body !== undefined && depth < 64; depth++) {
        if (body instanceof HeaderFooter) {
            return true;
        }
        if (body instanceof TableCell) {
            const owner: Body | undefined = body.ownerRow === undefined || body.ownerRow.owner === undefined
                ? undefined : body.ownerRow.owner.ownerTextBody;
            body = owner;
        } else {
            body = undefined;
        }
    }
    return false;
}

/**
 * Whether the horizontal origin is one of the margin origins (`HorizontalOrigin.ToString().Contains("Margin")`).
 *
 * @param {HorizontalOrigin} origin - The origin.
 * @returns {boolean} True for a margin origin.
 */
function isMarginOrigin(origin: HorizontalOrigin): boolean {
    return origin === HorizontalOrigin.Margin || origin === HorizontalOrigin.LeftMargin || origin === HorizontalOrigin.RightMargin
        || origin === HorizontalOrigin.InsideMargin || origin === HorizontalOrigin.OutsideMargin;
}

/**
 * The number of a horizontal alignment in the .NET enumeration `ShapeHorizontalAlignment`.
 *
 * @param {HorizontalAlignment} alignment - The alignment.
 * @returns {number} The number (None is 0).
 */
function horizontalAlignmentValue(alignment: HorizontalAlignment): number {
    switch (alignment) {
    case HorizontalAlignment.Left:
        return 1;
    case HorizontalAlignment.Center:
        return 2;
    case HorizontalAlignment.Right:
        return 3;
    case HorizontalAlignment.Inside:
        return 4;
    case HorizontalAlignment.Outside:
        return 5;
    default:
        return 0;
    }
}

/**
 * The number of a vertical alignment in the .NET enumeration `ShapeVerticalAlignment`.
 *
 * @param {VerticalAlignment} alignment - The alignment.
 * @returns {number} The number (None is 0).
 */
function verticalAlignmentValue(alignment: VerticalAlignment): number {
    switch (alignment) {
    case VerticalAlignment.Top:
        return 1;
    case VerticalAlignment.Center:
        return 2;
    case VerticalAlignment.Bottom:
        return 3;
    case VerticalAlignment.Inside:
        return 4;
    case VerticalAlignment.Outside:
        return 5;
    default:
        return 0;
    }
}

/**
 * The number of a width origin in the .NET enumeration `WidthOrigin`.
 *
 * @param {WidthOrigin} origin - The origin.
 * @returns {number} The number.
 */
function widthOriginValue(origin: WidthOrigin): number {
    const order: WidthOrigin[] = [WidthOrigin.Margin, WidthOrigin.Page, WidthOrigin.LeftMargin, WidthOrigin.RightMargin,
        WidthOrigin.InsideMargin, WidthOrigin.OutsideMargin];
    return Math.max(order.indexOf(origin), 0);
}

/**
 * The number of a height origin in the .NET enumeration `HeightOrigin`.
 *
 * @param {HeightOrigin} origin - The origin.
 * @returns {number} The number.
 */
function heightOriginValue(origin: HeightOrigin): number {
    const order: HeightOrigin[] = [HeightOrigin.Margin, HeightOrigin.Page, HeightOrigin.TopMargin, HeightOrigin.BottomMargin,
        HeightOrigin.InsideMargin, HeightOrigin.OutsideMargin];
    return Math.max(order.indexOf(origin), 0);
}

/**
 * The number of a line dashing in the .NET enumeration `LineDashing` (the mapping of the DOCX parser of the reference).
 *
 * @param {LineDashing} dashing - The dashing.
 * @returns {number} The number (solid is 0).
 */
function lineDashingValue(dashing: LineDashing): number {
    switch (dashing) {
    case LineDashing.SystemDash:
        return 1;
    case LineDashing.SystemDot:
        return 2;
    case LineDashing.SystemDashDot:
        return 3;
    case LineDashing.SystemDashDotDot:
        return 4;
    case LineDashing.Dot:
        return 5;
    case LineDashing.Dash:
        return 6;
    case LineDashing.LargeDash:
        return 7;
    case LineDashing.DashDot:
        return 8;
    case LineDashing.LargeDashDot:
        return 9;
    case LineDashing.LargeDashDotDot:
        return 10;
    default:
        return 0;
    }
}

/**
 * The fill of the text box as a {@link RtfBackground} (the `TextBoxFormat.FillEfects` of the reference).
 *
 * @param {TextBox} textBox - The text box.
 * @returns {RtfBackground} The fill.
 */
function shapeFillToBackground(textBox: TextBox): RtfBackground {
    const fill: TextBox['fillFormat'] = textBox.fillFormat;
    switch (fill.effectiveFillType) {
    case FillType.FillSolid: {
        const hex: string | undefined = fill.colorHex;
        return hex === undefined ? { type: 'none' } : { type: 'color', color: hex };
    }
    case FillType.FillPatterned: {
        const fore: string | undefined = fill.patternForeColorHex;
        return fore === undefined ? { type: 'none' } : { type: 'color', color: fore };
    }
    case FillType.FillGradient:
        return gradientToBackground(fill.gradientFill);
    default:
        return { type: 'none' };
    }
}

/**
 * Maps a DrawingML gradient to the DocIO gradient background (approximately, see the header of the module).
 *
 * @param {GradientFillInfo | undefined} info - The gradient.
 * @returns {RtfBackground} The background.
 */
function gradientToBackground(info: GradientFillInfo | undefined): RtfBackground {
    if (info === undefined || info.stops.length === 0) {
        return { type: 'none' };
    }
    const first: string | undefined = info.stops[0].srgb;
    const last: string | undefined = info.stops[info.stops.length - 1].srgb;
    if (first === undefined || last === undefined) {
        return { type: 'none' };
    }
    if (info.shade !== undefined && info.shade !== 'linear') {
        return { type: 'gradient', gradient: { shadingStyle: 'FromCenter', shadingVariant: 'ShadingDown', color1: first, color2: last } };
    }
    const angle: number = ((info.angle % 360) + 360) % 360;
    const reversed: boolean = angle >= 180;
    const folded: number = angle % 180;
    let style: RtfGradientShadingStyle;
    if (folded < 22.5 || folded >= 157.5) {
        style = 'Vertical';
    } else if (folded < 67.5) {
        style = 'DiagonalDown';
    } else if (folded < 112.5) {
        style = 'Horizontal';
    } else {
        style = 'DiagonalUp';
    }
    return {
        type: 'gradient',
        gradient: { shadingStyle: style, shadingVariant: 'ShadingDown', color1: reversed ? last : first, color2: reversed ? first : last }
    };
}

/**
 * Builds the text box: the shape group with its properties, the text (`\shptxt`) and the closing groups.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TextBox} textBox - The text box.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTextBox(w: _RtfWriter, textBox: TextBox): string {
    const format: TextBox['textBoxFormat'] = textBox.textBoxFormat;
    const wrapStyle: TextWrappingStyle = effectiveWrappingStyle(textBox);
    let out: string = '{';
    out += w.m.section.buildCharacterFormat(w, textBox.characterFormat);
    out += '{\\shp';
    out += '{\\*\\shpinst';
    const width: number = roundEven(w, format.width * w.m.helper.TWENTIETH_OF_POINT);
    const height: number = roundEven(w, format.height * w.m.helper.TWENTIETH_OF_POINT);
    out += w.m.shapeLayout.buildShapePosition(w, format.horizontalPosition, format.verticalPosition, width, height);

    out += isHeaderTextBox(textBox) ? '\\shpfhdr1' : '\\shpfhdr0';

    const horizontalOrigin: HorizontalOrigin = format.horizontalOrigin;
    if (horizontalOrigin === HorizontalOrigin.Page) {
        out += '\\shpbxpage';
    } else if (isMarginOrigin(horizontalOrigin)) {
        out += '\\shpbxmargin';
    } else if (horizontalOrigin === HorizontalOrigin.Column) {
        out += '\\shpbxcolumn';
    }
    if (horizontalOrigin === HorizontalOrigin.Character || isMarginOrigin(horizontalOrigin)) {
        out += '\\shpbxignore';
    }

    const verticalOrigin: VerticalOrigin = format.verticalOrigin;
    if (verticalOrigin === VerticalOrigin.Page) {
        out += '\\shpbypage';
    } else if (verticalOrigin === VerticalOrigin.Margin) {
        out += '\\shpbymargin';
    } else if (verticalOrigin === VerticalOrigin.Paragraph) {
        out += '\\shpbypara';
    }
    out += '\\shpbyignore';
    out += '\\shpz' + String(textBox.zOrderPosition);
    if (textBox.lockAnchor) {
        out += '\\shplockanchor';
    }

    out += w.m.shape.buildWrappingStyle(w, wrapStyle, textBox.wrapFormat.textWrappingType);
    out += w.m.shape.buildShapeProp(w, 'shapeType', '202');
    if (!textBox.fillFormat.fill) {
        out += w.m.shape.buildShapeProp(w, 'fFilled', '0');
    }

    out += buildTextBoxPositionTokens(w, textBox);
    out += buildTextBoxLineTokens(w, textBox);
    out += buildShapeFill(w, shapeFillToBackground(textBox), false);
    out += w.m.shapeLayout.buildHiddenTextBox(w, textBox.visible);

    // The internal margins.
    if (format.internalMargin.left !== 0) {
        out += w.m.shape.buildShapeProp(w, 'dxTextLeft', String(roundEven(w, format.internalMargin.left * EMUS_PER_POINT)));
    }
    if (format.internalMargin.top !== 0) {
        out += w.m.shape.buildShapeProp(w, 'dyTextTop', String(roundEven(w, format.internalMargin.top * EMUS_PER_POINT)));
    }
    if (format.internalMargin.right !== 0) {
        out += w.m.shape.buildShapeProp(w, 'dxTextRight', String(roundEven(w, format.internalMargin.right * EMUS_PER_POINT)));
    }
    if (format.internalMargin.bottom !== 0) {
        out += w.m.shape.buildShapeProp(w, 'dyTextBottom', String(roundEven(w, format.internalMargin.bottom * EMUS_PER_POINT)));
    }

    if (wrapStyle !== TextWrappingStyle.InFrontOfText) {
        out += buildWrapText(w, wrapStyle);
    }
    if (format.textDirection !== TextDirection.Horizontal) {
        out += buildTextFlow(w, format.textDirection);
    }
    if (textBox.characterFormat.scaling !== 0) {
        out += w.m.shape.buildShapeProp(w, 'scaleText', String(textBox.characterFormat.scaling));
    }
    const anchor: TextVerticalAlignment = textBox.textFrame.textVerticalAlignment;
    if (anchor === TextVerticalAlignment.Center) {
        out += w.m.shape.buildShapeProp(w, 'anchorText', '1');
    } else if (anchor === TextVerticalAlignment.Bottom) {
        out += w.m.shape.buildShapeProp(w, 'anchorText', '2');
    }
    if (format.autoFit) {
        out += w.m.shape.buildShapeProp(w, 'fFitShapeToText', '1');
    }
    if (textBox.textFrame.noWrap) {
        out += w.m.shape.buildShapeProp(w, 'WrapText', '2');
    }
    out += buildTextBoxFillTokens(w, textBox);
    // The shadow and 3D tokens of the reference are built into a buffer that is never written.
    out += w.m.shapeLayout.buildLayoutInCell(w, textBox.layoutInCell);

    // The text of the text box is not part of a table: the nesting level of the table is 0 in it.
    const tempNestedLevel: number = w.tableNestedLevel;
    w.tableNestedLevel = 0;
    // If the text box has no items the shptxt group need not be written.
    if (textBox.body.items.count > 0) {
        out += '{\\shptxt';
        out += w.buildBodyItems(textBox.body);
        out += '}';
    }
    w.tableNestedLevel = tempNestedLevel;

    out += '}}}';
    out += '\r\n';
    return out;
}

/**
 * Builds the text box position related tokens (alignment, origins, relative position and size, wrap distances).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TextBox} textBox - The text box.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTextBoxPositionTokens(w: _RtfWriter, textBox: TextBox): string {
    const format: TextBox['textBoxFormat'] = textBox.textBoxFormat;
    const wrapStyle: TextWrappingStyle = effectiveWrappingStyle(textBox);
    const prop: (name: string, value: string) => string = (name: string, value: string): string =>
        w.m.shape.buildShapeProp(w, name, value);
    let out: string = '';
    out += prop('posh', String(horizontalAlignmentValue(format.horizontalAlignment)));
    out += prop('posv', String(verticalAlignmentValue(format.verticalAlignment)));
    out += prop('posrelh', String(w.m.shapeLayout.getHorizontalOriginValue(w, format.horizontalOrigin)));
    out += prop('posrelv', String(w.m.shapeLayout.getVerticalOriginValue(w, format.verticalOrigin)));

    if (textBox.isRelativeHorizontalPosition) {
        out += prop('pctHorizPos', String(roundEven(w, textBox.relativeHorizontalPosition * IMAGE_SCALING_FACTOR)));
    }
    if (textBox.isRelativeVerticalPosition) {
        out += prop('pctVertPos', String(roundEven(w, textBox.relativeVerticalPosition * IMAGE_SCALING_FACTOR)));
    }
    if (wrapStyle === TextWrappingStyle.BehindText) {
        out += prop('fBehindDocument', '1');
    }
    const wrapsSides: boolean = wrapStyle === TextWrappingStyle.Square || wrapStyle === TextWrappingStyle.Through
        || wrapStyle === TextWrappingStyle.Tight;
    if (wrapsSides) {
        out += prop('dxWrapDistLeft', roundTwoDecimals(w, format.wrapDistanceLeft * EMUS_PER_POINT));
        out += prop('dxWrapDistRight', roundTwoDecimals(w, format.wrapDistanceRight * EMUS_PER_POINT));
    }
    if (wrapStyle === TextWrappingStyle.Square || wrapStyle === TextWrappingStyle.TopAndBottom) {
        out += prop('dyWrapDistTop', roundTwoDecimals(w, format.wrapDistanceTop * EMUS_PER_POINT));
        out += prop('dyWrapDistBottom', roundTwoDecimals(w, format.wrapDistanceBottom * EMUS_PER_POINT));
    }
    // The reference names the height percent "pctHoriz" and the width percent "pctVert".
    if (format.heightRelativePercent !== 0) {
        out += prop('pctHoriz', floatText(w, format.heightRelativePercent * IMAGE_SCALING_FACTOR));
    }
    if (format.widthRelativePercent !== 0) {
        out += prop('pctVert', floatText(w, format.widthRelativePercent * IMAGE_SCALING_FACTOR));
    }
    if (format.heightRelativePercent !== 0) {
        out += prop('sizerelh', String(widthOriginValue(format.widthOrigin)));
    }
    if (format.widthRelativePercent !== 0) {
        out += prop('sizerelv', String(heightOriginValue(format.heightOrigin)));
    }
    if (!format.allowOverlap) {
        out += prop('fAllowOverlap', '0');
    }
    if (wrapStyle === TextWrappingStyle.Inline) {
        out += prop('fPseudoInline', '1');
    }
    return out;
}

/**
 * Builds the text box fill related tokens (`fillColor` / `fillOpacity`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TextBox} textBox - The text box.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTextBoxFillTokens(w: _RtfWriter, textBox: TextBox): string {
    let out: string = '';
    const hex: string | undefined = textBox.fillFormat.colorHex;
    if (hex !== undefined && hex.length > 0) {
        out += w.m.shape.buildShapeProp(w, 'fillColor', w.m.picture.getRtfAutoShapeColorFromHex(w, hex));
    } else {
        out += w.m.shape.buildShapeProp(w, 'fillOpacity', '0');
    }
    out += w.m.shape.buildShapeProp(w, 'fillOpacity',
                                    String(roundEven(w, FIXED_POINTS_UNIT * (1 - (textBox.fillFormat.transparency / 100)))));
    return out;
}

/**
 * Builds the text box line related tokens (colour, width, style, cap, dashing, no line).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TextBox} textBox - The text box.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTextBoxLineTokens(w: _RtfWriter, textBox: TextBox): string {
    const format: TextBox['textBoxFormat'] = textBox.textBoxFormat;
    let out: string = '';
    const weight: number | undefined = textBox.lineFormat.weight;
    // DrawingML draws a line without width as 0.75 point.
    out += buildShapeLines(w, format.lineColor, weight === undefined ? 0.75 : weight);
    out += buildTextBoxLineStyle(w, 'Simple');
    if (textBox.lineFormat.capStyle !== LineCap.Flat) {
        out += w.m.shape.buildShapeProp(w, 'lineEndCapStyle', textBox.lineFormat.capStyle === LineCap.Round ? '0' : '1');
    }
    // The dotted GEL dashing is written as dot.
    let dashing: number = lineDashingValue(textBox.lineFormat.dashStyle);
    if (dashing === 5) {
        dashing = 2;
    }
    if (dashing !== 0) {
        out += w.m.shape.buildShapeProp(w, 'lineDashing', String(dashing));
    }
    if (format.noLine) {
        out += w.m.shape.buildShapeProp(w, 'fLine', '0');
    }
    return out;
}

/**
 * Builds the text flow of the text box.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TextDirection} textDirection - The text direction.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTextFlow(w: _RtfWriter, textDirection: TextDirection): string {
    switch (textDirection) {
    case TextDirection.EastAsianVertical:
        return w.m.shape.buildShapeProp(w, 'txflTextFlow', '1');
    case TextDirection.Vertical270:
        return w.m.shape.buildShapeProp(w, 'txflTextFlow', '2');
    case TextDirection.Vertical:
        return w.m.shape.buildShapeProp(w, 'txflTextFlow', '3');
    case TextDirection.WordArtVertical:
        return w.m.shape.buildShapeProp(w, 'txflTextFlow', '5');
    default:
        return w.m.shape.buildShapeProp(w, 'txflTextFlow', '0');
    }
}

/**
 * Builds the wrapping of the text of the text box (`WrapText`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TextWrappingStyle} textWrappingStyle - The text wrapping style.
 * @returns {string} The RTF text.
 * @private
 */
export function buildWrapText(w: _RtfWriter, textWrappingStyle: TextWrappingStyle): string {
    switch (textWrappingStyle) {
    case TextWrappingStyle.Square:
        return w.m.shape.buildShapeProp(w, 'WrapText', '0');
    case TextWrappingStyle.Tight:
        return w.m.shape.buildShapeProp(w, 'WrapText', '1');
    case TextWrappingStyle.TopAndBottom:
        return w.m.shape.buildShapeProp(w, 'WrapText', '3');
    case TextWrappingStyle.Through:
        return w.m.shape.buildShapeProp(w, 'WrapText', '4');
    default:
        return '';
    }
}

/**
 * Builds the text box line style.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {RtfTextBoxLineStyle} style - The line style.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTextBoxLineStyle(w: _RtfWriter, style: RtfTextBoxLineStyle): string {
    switch (style) {
    case 'Double':
        return w.m.shape.buildShapeProp(w, 'lineStyle', '1');
    case 'ThickThin':
        return w.m.shape.buildShapeProp(w, 'lineStyle', '2');
    case 'ThinThick':
        return w.m.shape.buildShapeProp(w, 'lineStyle', '3');
    case 'Triple':
        return w.m.shape.buildShapeProp(w, 'lineStyle', '4');
    default:
        return w.m.shape.buildShapeProp(w, 'lineStyle', '0');
    }
}

/**
 * Builds the shape lines: the colour (unless empty or black) and the width.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string | Color | undefined} col - The line colour (an `RRGGBB` string, a {@link Color} or empty).
 * @param {number} lineWidth - The width of the line in points.
 * @returns {string} The RTF text.
 * @private
 */
export function buildShapeLines(w: _RtfWriter, col: string | Color | undefined, lineWidth: number): string {
    let out: string = '';
    if (!isEmptyColor(col) && !isBlack(col)) {
        out += w.m.shape.buildShapeProp(w, 'lineColor', w.m.picture.getRtfAutoShapeColorFromHex(w, colorHexOf(col)));
    }
    out += w.m.shape.buildShapeProp(w, 'lineWidth', floatText(w, lineWidth * EMUS_PER_POINT));
    return out;
}

/**
 * Builds the fill of a shape or of the page.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {RtfBackground} backgr - The fill.
 * @param {boolean} isPageBackground - True for the background of the page.
 * @returns {string} The RTF text (empty for no fill or a white colour).
 * @private
 */
export function buildShapeFill(w: _RtfWriter, backgr: RtfBackground, isPageBackground: boolean): string {
    const prop: (name: string, value: string) => string = (name: string, value: string): string =>
        w.m.shape.buildShapeProp(w, name, value);
    let out: string = '';
    switch (backgr.type) {
    case 'color':
        if (isEmptyColor(backgr.color) || isWhite(backgr.color)) {
            return '';
        }
        if (isPageBackground) {
            out += prop('fillColor', w.m.helper.getRtfPageBackgroundColor(backgr.color));
        } else {
            out += prop('fillColor', w.m.helper.getRtfShapeColor(backgr.color));
        }
        break;
    case 'picture':
    case 'texture':
        if (backgr.picture === undefined) {
            return '';
        }
        out += prop('fillType', backgr.type === 'picture' ? '3' : '2');
        out += prop('fillBlip', w.m.picture.buildPicture(w, backgr.picture, false));
        break;
    case 'gradient': {
        if (backgr.gradient === undefined) {
            return '';
        }
        const gradient: RtfGradient = backgr.gradient;
        switch (gradient.shadingStyle) {
        case 'FromCorner':
            out += prop('fillType', '5');
            out += prop('fillFocus', '100');
            if (gradient.shadingVariant === 'ShadingDown') {
                out += prop('fillToLeft', '65536');
                out += prop('fillToRight', '65536');
            } else if (gradient.shadingVariant === 'ShadingMiddle') {
                out += prop('fillToLeft', '65536');
                out += prop('fillToTop', '65536');
                out += prop('fillToRight', '65536');
                out += prop('fillToBottom', '65536');
            } else if (gradient.shadingVariant === 'ShadingOut') {
                out += prop('fillToTop', '65536');
                out += prop('fillToBottom', '65536');
            }
            break;
        case 'FromCenter':
            out += prop('fillType', '6');
            if (gradient.shadingVariant === 'ShadingUp') {
                out += prop('fillFocus', '100');
            }
            out += prop('fillToLeft', '32768');
            out += prop('fillToRight', '32768');
            out += prop('fillToTop', '32768');
            out += prop('fillToBottom', '32768');
            break;
        case 'Horizontal':
            out += prop('fillType', '7');
            out += buildGradientVariant(w, gradient.shadingVariant);
            break;
        case 'Vertical':
            out += prop('fillType', '7');
            out += prop('fillAngle', '-5898240');
            out += buildGradientVariant(w, gradient.shadingVariant);
            break;
        case 'DiagonalDown':
            out += prop('fillType', '7');
            out += prop('fillAngle', '-2949120');
            out += buildGradientVariant(w, gradient.shadingVariant);
            break;
        case 'DiagonalUp':
            out += prop('fillType', '7');
            out += prop('fillAngle', '-8847360');
            out += buildGradientVariant(w, gradient.shadingVariant);
            break;
        default:
            break;
        }
        out += prop('fillColor', w.m.helper.getRtfShapeColor(gradient.color1));
        out += prop('fillBackColor', w.m.helper.getRtfShapeColor(gradient.color2));
        break;
    }
    default:
        return '';
    }
    return out;
}

/**
 * Builds the gradient variant.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {RtfGradientShadingVariant} variant - The gradient variant.
 * @returns {string} The RTF text.
 * @private
 */
export function buildGradientVariant(w: _RtfWriter, variant: RtfGradientShadingVariant): string {
    switch (variant) {
    case 'ShadingUp':
        return w.m.shape.buildShapeProp(w, 'fillFocus', '100');
    case 'ShadingMiddle':
        return w.m.shape.buildShapeProp(w, 'fillFocus', '50');
    case 'ShadingOut':
        return w.m.shape.buildShapeProp(w, 'fillFocus', '-50');
    default:
        return '';
    }
}

/**
 * Builds the background of the document (`RtfWriter.BuildBackground`): the page background shape.
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {string} The RTF text, empty when the document has no background.
 * @private
 */
export function buildDocumentBackground(w: _RtfWriter): string {
    const background: Background = backgroundFor(w.doc);
    const color: string | undefined = background.color();
    if (!background.present() || color === undefined || isEmptyColor(color)) {
        return '';
    }
    let out: string = '';
    // If the display of backgrounds is enabled the background shapes show in the page layout view.
    if (background.displayBackgroundShape() === true) {
        out += '\\viewbksp1';
    }
    out += '{\\*\\background';
    out += '{\\shp';
    out += '{\\*\\shpinst';
    out += buildShapeFill(w, { type: 'color', color: color }, true);
    out += '}}}';
    out += '\r\n';
    return out;
}
