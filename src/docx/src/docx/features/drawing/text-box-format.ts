/**
 * Text box layout and rendering settings ({@link TextBoxFormat}).
 *
 * A thin, stateless view over the owning {@link DrawingShape}: every getter reads and every
 * setter writes the shape's modeled state, so the DrawingML / VML wire form (including the
 * unmodeled residual XML) stays the single source of truth and round-trips unchanged.
 *
 * @packageDocumentation
 */
import { HorizontalAlignment, HorizontalOrigin, TextWrappingStyle, VerticalAlignment, VerticalOrigin } from '../images/layout-types';
import { TextDirection, TextVerticalAlignment } from './body-pr';
import { DrawingShape } from './drawing-shape';
import { defaultAuthoredShapeFill } from './fill-format';
import { defaultAuthoredShapeLine } from './line-format';
import { HeightOrigin, InternalMargin, WidthOrigin, heightOriginOf, widthOriginOf } from './text-frame';
import { ShapeFill, ShapeLine, ShapeLineKind } from './sp-pr';

const HEX_COLOR: RegExp = /^#?([0-9a-fA-F]{6})$/;

/**
 * Normalizes a color string to six upper-case hex digits without `#`.
 *
 * @param {string} value - The color string.
 * @param {string} name - The property name used in the error message.
 * @returns {string} The `RRGGBB` token.
 * @private
 */
function toHex(value: string, name: string): string {
    const match: RegExpExecArray | null = typeof value === 'string' ? HEX_COLOR.exec(value) : null;
    if (match === null) {
        throw new RangeError(`TextBoxFormat.${name} must be an RGB hex string such as "FF0000" or "#FF0000"`);
    }
    return match[1].toUpperCase();
}

/**
 * Represents the layout and rendering settings of a {@link TextBox}.
 *
 * Lengths are in points, rotation in degrees and transparency in percent (0 = opaque).
 *
 * @public
 */
export class TextBoxFormat {
    private readonly shape: DrawingShape;

    /**
     * @param {DrawingShape} shape - The shape that stores the text box state.
     * @private
     */
    constructor(shape: DrawingShape) {
        this.shape = shape;
    }

    /**
     * Gets or sets the text box width in points.
     *
     * @public
     */
    get width(): number {
        const value: number | undefined = this.shape.width;
        return value !== undefined ? value : 0;
    }
    set width(value: number) {
        this.shape.width = value;
    }

    /**
     * Gets or sets the text box height in points.
     *
     * @public
     */
    get height(): number {
        const value: number | undefined = this.shape.height;
        return value !== undefined ? value : 0;
    }
    set height(value: number) {
        this.shape.height = value;
    }

    /**
     * Gets or sets the horizontal offset, in points, from {@link horizontalOrigin}.
     *
     * @public
     */
    get horizontalPosition(): number {
        const value: number | undefined = this.shape.horizontalPosition;
        return value !== undefined ? value : 0;
    }
    set horizontalPosition(value: number) {
        this.shape.horizontalPosition = value;
    }

    /**
     * Gets or sets the vertical offset, in points, from {@link verticalOrigin}.
     *
     * @public
     */
    get verticalPosition(): number {
        const value: number | undefined = this.shape.verticalPosition;
        return value !== undefined ? value : 0;
    }
    set verticalPosition(value: number) {
        this.shape.verticalPosition = value;
    }

    /**
     * Gets or sets the object that {@link horizontalPosition} is measured from.
     *
     * @public
     */
    get horizontalOrigin(): HorizontalOrigin {
        return this.shape.horizontalOrigin;
    }
    set horizontalOrigin(value: HorizontalOrigin) {
        this.shape.horizontalOrigin = value;
    }

    /**
     * Gets or sets the object that {@link verticalPosition} is measured from.
     *
     * @public
     */
    get verticalOrigin(): VerticalOrigin {
        return this.shape.verticalOrigin;
    }
    set verticalOrigin(value: VerticalOrigin) {
        this.shape.verticalOrigin = value;
    }

    /**
     * Gets or sets the horizontal alignment used when alignment-based positioning is defined.
     *
     * @public
     */
    get horizontalAlignment(): HorizontalAlignment {
        return this.shape.horizontalAlignment;
    }
    set horizontalAlignment(value: HorizontalAlignment) {
        this.shape.horizontalAlignment = value;
    }

    /**
     * Gets or sets the vertical alignment used when alignment-based positioning is defined.
     *
     * @public
     */
    get verticalAlignment(): VerticalAlignment {
        return this.shape.verticalAlignment;
    }
    set verticalAlignment(value: VerticalAlignment) {
        this.shape.verticalAlignment = value;
    }

    /**
     * Gets or sets how surrounding text wraps around the text box.
     *
     * {@link TextWrappingStyle.BehindText} and {@link TextWrappingStyle.InFrontOfText}
     * write `wp:wrapNone` with `wp:anchor/@behindDoc` set to `1` and `0`.
     *
     * @public
     */
    get textWrappingStyle(): TextWrappingStyle {
        return this.shape.wrapFormat.textWrappingStyle;
    }
    set textWrappingStyle(value: TextWrappingStyle) {
        this.shape.wrapFormat.textWrappingStyle = value;
    }

    /**
     * Gets or sets the left wrap distance in points.
     *
     * @public
     */
    get wrapDistanceLeft(): number {
        return this.shape.wrapFormat.distanceLeft;
    }
    set wrapDistanceLeft(value: number) {
        this.shape.wrapFormat.distanceLeft = value;
    }

    /**
     * Gets or sets the right wrap distance in points.
     *
     * @public
     */
    get wrapDistanceRight(): number {
        return this.shape.wrapFormat.distanceRight;
    }
    set wrapDistanceRight(value: number) {
        this.shape.wrapFormat.distanceRight = value;
    }

    /**
     * Gets or sets the top wrap distance in points.
     *
     * @public
     */
    get wrapDistanceTop(): number {
        return this.shape.wrapFormat.distanceTop;
    }
    set wrapDistanceTop(value: number) {
        this.shape.wrapFormat.distanceTop = value;
    }

    /**
     * Gets or sets the bottom wrap distance in points.
     *
     * @public
     */
    get wrapDistanceBottom(): number {
        return this.shape.wrapFormat.distanceBottom;
    }
    set wrapDistanceBottom(value: number) {
        this.shape.wrapFormat.distanceBottom = value;
    }

    /**
     * Gets the spacing, in points, between the text box border and its content.
     *
     * @public
     */
    get internalMargin(): InternalMargin {
        return this.shape.textFrame.internalMargin;
    }

    /**
     * Gets or sets the direction in which text flows inside the text box.
     *
     * @public
     */
    get textDirection(): TextDirection {
        return this.shape.textFrame.textDirection;
    }
    set textDirection(value: TextDirection) {
        this.shape.textFrame.textDirection = value;
    }

    /**
     * Gets or sets the vertical placement of the content inside the text box.
     *
     * @public
     */
    get textVerticalAlignment(): TextVerticalAlignment {
        return this.shape.textFrame.textVerticalAlignment;
    }
    set textVerticalAlignment(value: TextVerticalAlignment) {
        this.shape.textFrame.textVerticalAlignment = value;
    }

    /**
     * Gets or sets the rotation in degrees.
     *
     * @public
     */
    get rotation(): number {
        return this.shape.rotation;
    }
    set rotation(value: number) {
        this.shape.rotation = value;
    }

    /**
     * Gets or sets a value indicating whether the text box is mirrored horizontally.
     *
     * @public
     */
    get flipHorizontal(): boolean {
        return this.shape.flipHorizontal;
    }
    set flipHorizontal(value: boolean) {
        this.shape.flipHorizontal = value;
    }

    /**
     * Gets or sets a value indicating whether the text box is mirrored vertically.
     *
     * @public
     */
    get flipVertical(): boolean {
        return this.shape.flipVertical;
    }
    set flipVertical(value: boolean) {
        this.shape.flipVertical = value;
    }

    /**
     * Gets or sets a value indicating whether the text box resizes to fit its text
     * (`a:spAutoFit`). `false` maps to `a:noAutofit`.
     *
     * A loaded `a:normAutofit` (shrink text on overflow) reads as `false` and is preserved
     * until this property is assigned.
     *
     * @public
     */
    get autoFit(): boolean {
        const mode: { readonly kind: string } | undefined = this.shape.autoFit;
        return mode !== undefined && mode.kind === 'shape';
    }
    set autoFit(value: boolean) {
        if (value !== true && value !== false) {
            throw new RangeError('TextBoxFormat.autoFit must be a boolean');
        }
        if (this.autoFit === value && (value || this.shape.autoFit !== undefined)) {
            return;
        }
        this.shape.autoFit = value ? { kind: 'shape' } : { kind: 'none' };
    }

    /**
     * Gets or sets the solid fill color as an `RRGGBB` hex string. Reads as an empty string when
     * the fill is not a solid sRGB color (no fill, theme, pattern); a theme fill is preserved
     * until a color is assigned.
     *
     * @public
     */
    get fillColor(): string {
        const state: ShapeFill | undefined = this.shape.readShapeFillState();
        return state !== undefined && state.kind === 'solid' ? state.srgb.toUpperCase() : '';
    }
    set fillColor(value: string) {
        const srgb: string = toHex(value, 'fillColor');
        const current: ShapeFill | undefined = this.shape.readShapeFillState();
        const alpha: number | undefined = current !== undefined && current.kind === 'solid' ? current.alpha : undefined;
        this.shape.writeShapeFillState(alpha !== undefined ? { kind: 'solid', srgb, alpha } : { kind: 'solid', srgb });
    }

    /**
     * Gets or sets the fill transparency in percent (0 = opaque, 100 = fully transparent).
     *
     * @public
     */
    get fillTransparency(): number {
        return this.shape.fillFormat.transparency;
    }
    set fillTransparency(value: number) {
        if (this.shape.readShapeFillState() === undefined) {
            this.shape.writeShapeFillState(defaultAuthoredShapeFill());
        }
        this.shape.fillFormat.transparency = value;
    }

    /**
     * Gets or sets the border color as an `RRGGBB` hex string. Reads as an empty string when the
     * border is not a solid sRGB line.
     *
     * @public
     */
    get lineColor(): string {
        const state: ShapeLine | undefined = this.shape.readShapeLineState();
        return state !== undefined && state.srgbColor !== undefined ? state.srgbColor.toUpperCase() : '';
    }
    set lineColor(value: string) {
        const srgb: string = toHex(value, 'lineColor');
        const current: ShapeLine | undefined = this.shape.readShapeLineState();
        const base: ShapeLine = current !== undefined && current.kind === ShapeLineKind.Solid ? current : defaultAuthoredShapeLine();
        this.shape.writeShapeLineState({ ...base, kind: ShapeLineKind.Solid, srgbColor: srgb, residual: false });
    }

    /**
     * Gets or sets the border width in points.
     *
     * @public
     */
    get lineWidth(): number {
        const weight: number | undefined = this.shape.lineFormat.weight;
        return weight !== undefined ? weight : 0;
    }
    set lineWidth(value: number) {
        this.shape.lineFormat.weight = value;
    }

    /**
     * Gets or sets a value indicating whether the text box has no border (`a:ln/a:noFill`).
     *
     * @public
     */
    get noLine(): boolean {
        return !this.shape.lineFormat.line;
    }
    set noLine(value: boolean) {
        if (value !== true && value !== false) {
            throw new RangeError('TextBoxFormat.noLine must be a boolean');
        }
        this.shape.lineFormat.line = !value;
    }

    /**
     * Gets or sets a value indicating whether the text box is placed behind text
     * (Word's Behind Text layout option).
     *
     * @public
     */
    get isBelowText(): boolean {
        return this.shape.isBelowText;
    }
    set isBelowText(value: boolean) {
        this.shape.isBelowText = value;
    }

    /**
     * Gets or sets a value indicating whether other floating objects may overlap the text box.
     *
     * @public
     */
    get allowOverlap(): boolean {
        return this.shape.wrapFormat.allowOverlap;
    }
    set allowOverlap(value: boolean) {
        this.shape.wrapFormat.allowOverlap = value;
    }
    /**
     * Gets or sets the width of the text box as a percentage of the relative-from object
     * (`wp14:sizeRelH/wp14:pctWidth`, VML `mso-width-percent`). Mirrors `WTextBoxFormat.WidthRelativePercent`;
     * the .NET default is `0`. The value is stored once, by {@link TextFrame}, in the shape layout state.
     *
     * @public
     */
    get widthRelativePercent(): number {
        return this.shape.textFrame.widthRelativePercent;
    }
    set widthRelativePercent(value: number) {
        this.shape.textFrame.widthRelativePercent = value;
    }

    /**
     * Gets or sets the height of the text box as a percentage of the relative-from object
     * (`wp14:sizeRelV/wp14:pctHeight`, VML `mso-height-percent`). Mirrors `WTextBoxFormat.HeightRelativePercent`;
     * the .NET default is `0`.
     *
     * @public
     */
    get heightRelativePercent(): number {
        return this.shape.textFrame.heightRelativePercent;
    }
    set heightRelativePercent(value: number) {
        this.shape.textFrame.heightRelativePercent = value;
    }

    /**
     * Gets or sets the horizontal position of the text box as a percentage of the relative-from object
     * (`wp14:pctPosHOffset`, VML `mso-left-percent`). Mirrors `WTextBoxFormat.HorizontalRelativePercent`; like .NET the
     * default is {@link RELATIVE_PERCENT_NOT_SET} (`float.MinValue`) while the position is not relative.
     *
     * @public
     */
    get horizontalRelativePercent(): number {
        return this.shape.textFrame.horizontalRelativePercent;
    }
    set horizontalRelativePercent(value: number) {
        this.shape.textFrame.horizontalRelativePercent = value;
    }

    /**
     * Gets or sets the vertical position of the text box as a percentage of the relative-from object
     * (`wp14:pctPosVOffset`, VML `mso-top-percent`). Mirrors `WTextBoxFormat.VerticalRelativePercent`; like .NET the
     * default is {@link RELATIVE_PERCENT_NOT_SET} (`float.MinValue`) while the position is not relative.
     *
     * @public
     */
    get verticalRelativePercent(): number {
        return this.shape.textFrame.verticalRelativePercent;
    }
    set verticalRelativePercent(value: number) {
        this.shape.textFrame.verticalRelativePercent = value;
    }

    /**
     * Gets or sets the horizontal origin of the object width (`wp14:sizeRelH/@relativeFrom`, VML `mso-width-relative`).
     * Mirrors `WTextBoxFormat.WidthOrigin`; the default value is {@link WidthOrigin.Margin}. The value is stored once, in the
     * shape's relative layout state, so a text box and its shape can never disagree (.NET keeps two copies in sync).
     * `column` and `character` origins, which have no {@link WidthOrigin} member, read as {@link WidthOrigin.Margin} as in .NET.
     *
     * @public
     */
    get widthOrigin(): WidthOrigin {
        return widthOriginOf(this.shape.relativeWidthHorizontalOrigin);
    }
    set widthOrigin(value: WidthOrigin) {
        this.shape.relativeWidthHorizontalOrigin = value as unknown as HorizontalOrigin;
    }

    /**
     * Gets or sets the vertical origin of the object height (`wp14:sizeRelV/@relativeFrom`, VML `mso-height-relative`).
     * Mirrors `WTextBoxFormat.HeightOrigin`; the default value is {@link HeightOrigin.Margin}. `paragraph` and `line` origins,
     * which have no {@link HeightOrigin} member, read as {@link HeightOrigin.Margin} as in .NET.
     *
     * @public
     */
    get heightOrigin(): HeightOrigin {
        return heightOriginOf(this.shape.relativeHeightVerticalOrigin);
    }
    set heightOrigin(value: HeightOrigin) {
        this.shape.relativeHeightVerticalOrigin = value as unknown as VerticalOrigin;
    }
}
