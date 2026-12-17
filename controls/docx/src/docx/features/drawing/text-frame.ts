/**
 * Public TextFrame owned by Shape.
 *
 * @packageDocumentation
 */
import { HorizontalOrigin, VerticalOrigin } from '../images/layout-types';
import {
    TextAutoFit,
    TextDirection,
    TextVerticalAlignment,
    isTextVerticalType,
    isTextAnchoring
} from './body-pr';

/**
 * Specifies the horizontal origin of the object width. Port of the .NET `WidthOrigin` enum; the values are the
 * `wp14:sizeRelH/@relativeFrom` tokens (`ST_SizeRelFromH`).
 *
 * @public
 */
export enum WidthOrigin {
    /** Origin to margin. */
    Margin = 'margin',
    /** Origin to page. */
    Page = 'page',
    /** Origin to left margin. */
    LeftMargin = 'leftMargin',
    /** Origin to right margin. */
    RightMargin = 'rightMargin',
    /** Origin to inner margin area. */
    InsideMargin = 'insideMargin',
    /** Origin to outer margin area. */
    OutsideMargin = 'outsideMargin'
}

/**
 * Specifies the vertical origin of the object height. Port of the .NET `HeightOrigin` enum; the values are the
 * `wp14:sizeRelV/@relativeFrom` tokens (`ST_SizeRelFromV`).
 *
 * @public
 */
export enum HeightOrigin {
    /** Origin to margin. */
    Margin = 'margin',
    /** Origin to page. */
    Page = 'page',
    /** Origin to top margin. */
    TopMargin = 'topMargin',
    /** Origin to bottom margin. */
    BottomMargin = 'bottomMargin',
    /** Origin to inner margin area. */
    InsideMargin = 'insideMargin',
    /** Origin to outer margin area. */
    OutsideMargin = 'outsideMargin'
}

/**
 * The .NET `float.MinValue`, which `WTextBoxFormat.HorizontalRelativePercent` and `VerticalRelativePercent` use for
 * "not set". Assigning it clears the relative position.
 *
 * @public
 */
export const RELATIVE_PERCENT_NOT_SET: number = -3.4028234663852886e38;

/**
 * @param {string} origin - A `wp14:sizeRelH` origin token.
 * @returns {WidthOrigin} The member, or Margin for tokens .NET has no member for (column, character).
 * @private
 */
export function widthOriginOf(origin: string): WidthOrigin {
    const known: string[] = [WidthOrigin.Margin, WidthOrigin.Page, WidthOrigin.LeftMargin,
        WidthOrigin.RightMargin, WidthOrigin.InsideMargin, WidthOrigin.OutsideMargin];
    return known.indexOf(origin) >= 0 ? origin as WidthOrigin : WidthOrigin.Margin;
}

/**
 * @param {string} origin - A `wp14:sizeRelV` origin token.
 * @returns {HeightOrigin} The member, or Margin for tokens .NET has no member for (paragraph, line).
 * @private
 */
export function heightOriginOf(origin: string): HeightOrigin {
    const known: string[] = [HeightOrigin.Margin, HeightOrigin.Page, HeightOrigin.TopMargin,
        HeightOrigin.BottomMargin, HeightOrigin.InsideMargin, HeightOrigin.OutsideMargin];
    return known.indexOf(origin) >= 0 ? origin as HeightOrigin : HeightOrigin.Margin;
}

/**
 * Owner hooks for {@link TextFrame} / {@link InternalMargin}.
 *
 * @private
 */
export interface TextFrameOwner {
    /**
     * @private
     */
    readTextFrameDirection(): TextDirection | undefined;
    /**
     * @private
     */
    writeTextFrameDirection(value: TextDirection): void;
    /**
     * @private
     */
    readTextFrameVerticalAlignment(): TextVerticalAlignment | undefined;
    /**
     * @private
     */
    writeTextFrameVerticalAlignment(value: TextVerticalAlignment): void;
    /**
     * @private
     */
    readInternalMarginLeft(): number;
    /**
     * @private
     */
    writeInternalMarginLeft(value: number): void;
    /**
     * @private
     */
    readInternalMarginTop(): number;
    /**
     * @private
     */
    writeInternalMarginTop(value: number): void;
    /**
     * @private
     */
    readInternalMarginRight(): number;
    /**
     * @private
     */
    writeInternalMarginRight(value: number): void;
    /**
     * @private
     */
    readInternalMarginBottom(): number;
    /**
     * @private
     */
    writeInternalMarginBottom(value: number): void;
    /** Shape relative layout (`wp14:sizeRelH/V`, `wp14:pctPosH/VOffset`) shared with the shape itself. */
    isRelativeWidth: boolean;
    relativeWidth: number;
    relativeWidthHorizontalOrigin: HorizontalOrigin;
    isRelativeHeight: boolean;
    relativeHeight: number;
    relativeHeightVerticalOrigin: VerticalOrigin;
    isRelativeHorizontalPosition: boolean;
    relativeHorizontalPosition: number;
    isRelativeVerticalPosition: boolean;
    relativeVerticalPosition: number;
    /** `a:bodyPr/@wrap` and the autofit choice. */
    textWrapInside: string | undefined;
    autoFit: TextAutoFit | undefined;
}

/**
 * Internal text-frame margins in points.
 *
 * @public
 */
export class InternalMargin {
    private readonly owner: TextFrameOwner;

    /**
     *  @private
     *
     * @param {TextFrameOwner} owner - The owner.
     */
    constructor(owner: TextFrameOwner) {
        this.owner = owner;
    }

    /**
     * Gets or sets the distance between the text and the left shape boundary, in points.
     *
     * @public
     */
    get left(): number {
        return this.owner.readInternalMarginLeft();
    }

    set left(value: number) {
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
            throw new RangeError('InternalMargin.left must be a finite non-negative number of points');
        }
        this.owner.writeInternalMarginLeft(value);
    }

    /**
     * Gets or sets the distance between the text and the top shape boundary, in points.
     *
     * @public
     */
    get top(): number {
        return this.owner.readInternalMarginTop();
    }

    set top(value: number) {
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
            throw new RangeError('InternalMargin.top must be a finite non-negative number of points');
        }
        this.owner.writeInternalMarginTop(value);
    }

    /**
     * Gets or sets the distance between the text and the right shape boundary, in points.
     *
     * @public
     */
    get right(): number {
        return this.owner.readInternalMarginRight();
    }

    set right(value: number) {
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
            throw new RangeError('InternalMargin.right must be a finite non-negative number of points');
        }
        this.owner.writeInternalMarginRight(value);
    }

    /**
     * Gets or sets the distance between the text and the bottom shape boundary, in points.
     *
     * @public
     */
    get bottom(): number {
        return this.owner.readInternalMarginBottom();
    }

    set bottom(value: number) {
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
            throw new RangeError('InternalMargin.bottom must be a finite non-negative number of points');
        }
        this.owner.writeInternalMarginBottom(value);
    }
}

/**
 * Text frame body properties.
 *
 * @public
 */
export class TextFrame {
    private readonly owner: TextFrameOwner;
    private readonly internalMarginValue: InternalMargin;

    /**
     *  @private
     *
     * @param {TextFrameOwner} owner - The owner.
     */
    constructor(owner: TextFrameOwner) {
        this.owner = owner;
        this.internalMarginValue = new InternalMargin(owner);
    }

    /**
     * Gets or sets the text direction.
     *
     * @public
     */
    get textDirection(): TextDirection {
        const value: TextDirection = this.owner.readTextFrameDirection();
        return value !== undefined ? value : TextDirection.Horizontal;
    }

    set textDirection(value: TextDirection) {
        if (!isTextVerticalType(value)) {
            throw new RangeError(`Invalid TextFrame.textDirection "${String(value)}"`);
        }
        if ((value as string) === 'unknown') {
            throw new RangeError('TextFrame.textDirection cannot be set to Unknown');
        }
        this.owner.writeTextFrameDirection(value);
    }

    /**
     * Gets or sets the vertical text alignment inside the frame.
     *
     * @public
     */
    get textVerticalAlignment(): TextVerticalAlignment {
        const value: TextVerticalAlignment = this.owner.readTextFrameVerticalAlignment();
        return value !== undefined ? value : TextVerticalAlignment.Top;
    }

    set textVerticalAlignment(value: TextVerticalAlignment) {
        if (!isTextAnchoring(value)) {
            throw new RangeError(`Invalid TextFrame.textVerticalAlignment "${String(value)}"`);
        }
        if ((value as string) === 'unknown') {
            throw new RangeError('TextFrame.textVerticalAlignment cannot be set to Unknown');
        }
        this.owner.writeTextFrameVerticalAlignment(value);
    }

    /**
     * Gets the internal margins between the shape boundary and its text (points). The returned object is owned by the text frame for the shape lifetime.
     *
     * @public
     */
    get internalMargin(): InternalMargin {
        return this.internalMarginValue;
    }

    /**
     * Gets or sets the width of the shape as a percentage of the relative-from object (`wp14:sizeRelH/wp14:pctWidth`;
     * the wire value is in thousandths of a percent, 40000 = 40). Mirrors `TextFrame.WidthRelativePercent`; the default
     * value is `0`, and a non-zero value makes the width relative.
     *
     * ```typescript
     * let document: WordDocument = new WordDocument();
     * let paragraph: Paragraph = document.addSection().body.addParagraph();
     * let textBox: TextBox = paragraph.appendTextBox(200, 100);
     * textBox.textFrame.widthRelativePercent = 40;
     * document.save('Result.docx');
     * ```
     *
     * @public
     */
    get widthRelativePercent(): number {
        return this.owner.isRelativeWidth ? this.owner.relativeWidth : 0;
    }
    set widthRelativePercent(value: number) {
        this.owner.isRelativeWidth = value !== 0;
        this.owner.relativeWidth = value;
    }

    /**
     * Gets or sets the height of the shape as a percentage of the relative-from object (`wp14:sizeRelV/wp14:pctHeight`).
     * Mirrors `TextFrame.HeightRelativePercent`; the default value is `0`, and a non-zero value makes the height relative.
     *
     * @public
     */
    get heightRelativePercent(): number {
        return this.owner.isRelativeHeight ? this.owner.relativeHeight : 0;
    }
    set heightRelativePercent(value: number) {
        this.owner.isRelativeHeight = value !== 0;
        this.owner.relativeHeight = value;
    }

    /**
     * Gets or sets the horizontal position of the shape as a percentage of the relative-from object
     * (`wp14:pctPosHOffset`). Mirrors `TextFrame.HorizontalRelativePercent`; the default value is
     * {@link RELATIVE_PERCENT_NOT_SET} (`float.MinValue`) and assigning it clears the relative position.
     *
     * ```typescript
     * let textBox: TextBox = paragraph.appendTextBox(200, 100);
     * textBox.textFrame.horizontalRelativePercent = 10;
     * textBox.textFrame.verticalRelativePercent = 20;
     * ```
     *
     * @public
     */
    get horizontalRelativePercent(): number {
        return this.owner.isRelativeHorizontalPosition ? this.owner.relativeHorizontalPosition : RELATIVE_PERCENT_NOT_SET;
    }
    set horizontalRelativePercent(value: number) {
        this.owner.isRelativeHorizontalPosition = value !== RELATIVE_PERCENT_NOT_SET;
        this.owner.relativeHorizontalPosition = value === RELATIVE_PERCENT_NOT_SET ? 0 : value;
    }

    /**
     * Gets or sets the vertical position of the shape as a percentage of the relative-from object
     * (`wp14:pctPosVOffset`). Mirrors `TextFrame.VerticalRelativePercent`; the default value is
     * {@link RELATIVE_PERCENT_NOT_SET} (`float.MinValue`) and assigning it clears the relative position.
     *
     * @public
     */
    get verticalRelativePercent(): number {
        return this.owner.isRelativeVerticalPosition ? this.owner.relativeVerticalPosition : RELATIVE_PERCENT_NOT_SET;
    }
    set verticalRelativePercent(value: number) {
        this.owner.isRelativeVerticalPosition = value !== RELATIVE_PERCENT_NOT_SET;
        this.owner.relativeVerticalPosition = value === RELATIVE_PERCENT_NOT_SET ? 0 : value;
    }

    /**
     * Gets or sets the horizontal origin of the width (`wp14:sizeRelH/@relativeFrom`). Mirrors the internal
     * `TextFrame.WidthOrigin`, whose default is {@link WidthOrigin.Page} (unlike `TextBoxFormat.widthOrigin`, which defaults
     * to `Margin`): while the width is not relative, `Page` is reported. `column`/`character` origins read as `Margin`.
     *
     * @private
     */
    get widthOrigin(): WidthOrigin {
        if (!this.owner.isRelativeWidth) {
            return WidthOrigin.Page;
        }
        return widthOriginOf(this.owner.relativeWidthHorizontalOrigin);
    }
    set widthOrigin(value: WidthOrigin) {
        this.owner.relativeWidthHorizontalOrigin = value as unknown as HorizontalOrigin;
    }

    /**
     * Gets or sets the vertical origin of the height (`wp14:sizeRelV/@relativeFrom`). Mirrors the internal
     * `TextFrame.HeightOrigin`, whose default is {@link HeightOrigin.Page}; while the height is not relative, `Page` is reported.
     *
     * @private
     */
    get heightOrigin(): HeightOrigin {
        if (!this.owner.isRelativeHeight) {
            return HeightOrigin.Page;
        }
        return heightOriginOf(this.owner.relativeHeightVerticalOrigin);
    }
    set heightOrigin(value: HeightOrigin) {
        this.owner.relativeHeightVerticalOrigin = value as unknown as VerticalOrigin;
    }

    /**
     * Gets or sets a value indicating whether the text does not wrap inside the shape (`a:bodyPr/@wrap="none"`).
     * Mirrors the internal `TextFrame.NoWrap`.
     *
     * @private
     */
    get noWrap(): boolean {
        return this.owner.textWrapInside === 'none';
    }
    set noWrap(value: boolean) {
        if (value) {
            this.owner.textWrapInside = 'none';
        } else if (this.owner.textWrapInside === 'none') {
            this.owner.textWrapInside = undefined;
        }
    }

    /**
     * Gets or sets a value indicating whether autofit is off (`a:noAutofit`). Mirrors the internal `TextFrame.NoAutoFit`.
     *
     * @private
     */
    get noAutoFit(): boolean {
        const fit: TextAutoFit | undefined = this.owner.autoFit;
        return fit !== undefined && fit.kind === 'none';
    }
    set noAutoFit(value: boolean) {
        this.writeAutoFit('none', value);
    }

    /**
     * Gets or sets a value indicating whether the text shrinks on overflow (`a:normAutofit`). Mirrors the internal
     * `TextFrame.NormalAutoFit`.
     *
     * @private
     */
    get normalAutoFit(): boolean {
        const fit: TextAutoFit | undefined = this.owner.autoFit;
        return fit !== undefined && fit.kind === 'normal';
    }
    set normalAutoFit(value: boolean) {
        this.writeAutoFit('normal', value);
    }

    /**
     * Gets or sets a value indicating whether the shape resizes to fit its text (`a:spAutoFit`). Mirrors the internal
     * `TextFrame.ShapeAutoFit`.
     *
     * @private
     */
    get shapeAutoFit(): boolean {
        const fit: TextAutoFit | undefined = this.owner.autoFit;
        return fit !== undefined && fit.kind === 'shape';
    }
    set shapeAutoFit(value: boolean) {
        this.writeAutoFit('shape', value);
    }

    private writeAutoFit(kind: 'none' | 'normal' | 'shape', enabled: boolean): void {
        const current: TextAutoFit | undefined = this.owner.autoFit;
        if (enabled) {
            if (current === undefined || current.kind !== kind) {
                this.owner.autoFit = { kind } as TextAutoFit;
            }
        } else if (current !== undefined && current.kind === kind) {
            this.owner.autoFit = undefined;
        }
    }
}
