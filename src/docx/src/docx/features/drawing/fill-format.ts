/**
 * Public FillFormat owned by Shape (Shape.md §6).
 *
 * @packageDocumentation
 */
import { Color, colorFromWire, colorToHexWire } from '../document/color';
import { alphaToTransparency, applySchemeColorMods, GradientFillInfo, ShapeFill, transparencyToAlpha } from './sp-pr';

/**
 * Specifies the type of the fill of a shape. Values match the .NET `FillType` enumeration.
 *
 * @public
 */
export enum FillType {
    /** The fill is the same as the background. */
    FillBackground = 5,
    /** Gradient fill. */
    FillGradient = 3,
    /** Mixed fill. */
    FillMixed = -2,
    /** Patterned fill. */
    FillPatterned = 2,
    /** Picture fill. */
    FillPicture = 6,
    /** Solid fill. */
    FillSolid = 1,
    /** Textured fill. */
    FillTextured = 4,
    /** No fill. */
    None = 0
}

/**
 * Default fill enabled for newly authored shapes.
 *
 * @public
 */
export const DEFAULT_SHAPE_FILL_ENABLED: boolean = true;

/**
 * Default solid fill color for newly authored shapes.
 *
 * @public
 */
export const DEFAULT_SHAPE_FILL_COLOR: Color = Color.White;

/**
 * Default fill transparency percent (0 = opaque).
 *
 * @public
 */
export const DEFAULT_SHAPE_FILL_TRANSPARENCY: number = 0;

/**
 *  @private
 *
 * @returns {Object} The result.
 */
export function defaultAuthoredShapeFill(): {
    readonly kind: 'solid';
    readonly srgb: string;
} {
    const srgb: string = colorToHexWire(DEFAULT_SHAPE_FILL_COLOR);
    return { kind: 'solid', srgb };
}

/**
 * Owner hooks for {@link FillFormat} (avoids circular import on Shape).
 *
 * @private
 */
export interface FillFormatOwner {
    /**
     * @private
     */
    readShapeFillState(): ShapeFill | undefined;
    /**
     * @private
     */
    writeShapeFillState(value: ShapeFill | undefined): void;
    /**
     * Resolves a theme scheme color name to hex through the owning document theme.
     *
     * @private
     */
    resolveThemeColor?(scheme: string): string | undefined;
}

/**
 * Shape fill formatting surface.
 *
 * @private
 */
export class FillFormat {
    private readonly owner: FillFormatOwner;

    /**
     *  @private
     *
     * @param {FillFormatOwner} owner - The owner.
     */
    constructor(owner: FillFormatOwner) {
        this.owner = owner;
    }

    /**
     * Gets or sets a value indicating whether the shape has a fill.
     *
     * @public
     */
    get fill(): boolean {
        const state: ShapeFill = this.owner.readShapeFillState();
        if (state === undefined) {
            return false;
        }
        return state.kind !== 'none';
    }

    set fill(value: boolean) {
        if (value !== true && value !== false) {
            throw new RangeError('FillFormat.fill must be a boolean');
        }
        if (!value) {
            this.owner.writeShapeFillState({ kind: 'none' });
            return;
        }
        const current: ShapeFill = this.owner.readShapeFillState();
        if (current !== undefined && (current.kind === 'solid')) {
            this.owner.writeShapeFillState(current);
            return;
        }
        if (current !== undefined && (current.kind === 'gradient' || current.kind === 'pattern' || current.kind === 'theme')) {
            // Already filled with a fill that cannot be re-authored: keep it as is.
            return;
        }
        this.owner.writeShapeFillState(defaultAuthoredShapeFill());
    }

    /**
     * Gets the type of the fill: {@link FillType.None} for no fill or an unmodeled fill,
     * {@link FillType.FillSolid}, {@link FillType.FillGradient} or {@link FillType.FillPatterned}.
     *
     * @public
     */
    get fillType(): FillType {
        const state: ShapeFill = this.owner.readShapeFillState();
        if (state === undefined) {
            return FillType.None;
        }
        switch (state.kind) {
        case 'solid':
        case 'theme':
            return FillType.FillSolid;
        case 'gradient':
            return FillType.FillGradient;
        case 'pattern':
            return FillType.FillPatterned;
        default:
            return FillType.None;
        }
    }

    /**
     * Gets the gradient description (stops, positions, colors, direction) when the fill is a gradient fill
     * (`a:gradFill`); `undefined` otherwise. The gradient is preserved on save and in clones.
     *
     * @public
     */
    get gradientFill(): GradientFillInfo | undefined {
        const state: ShapeFill = this.owner.readShapeFillState();
        return state !== undefined && state.kind === 'gradient' ? state.gradient : undefined;
    }

    /**
     * Gets the preset pattern token of a patterned fill (`a:pattFill/@prst`); `undefined` for any other fill.
     * .NET `FillFormat.Pattern`. The pattern is preserved on save and in clones.
     *
     * @public
     */
    get pattern(): string | undefined {
        const state: ShapeFill = this.owner.readShapeFillState();
        return state !== undefined && state.kind === 'pattern' ? state.preset : undefined;
    }

    /**
     * Gets the foreground colour (`a:fgClr`) of a patterned fill as 6 lowercase hex digits; `undefined` when absent or not sRGB.
     * .NET `FillFormat.ForeColor` for a patterned fill.
     *
     * @private
     */
    get patternForeColorHex(): string | undefined {
        const state: ShapeFill = this.owner.readShapeFillState();
        return state !== undefined && state.kind === 'pattern' ? state.foreground : undefined;
    }

    /**
     * Gets the background colour (`a:bgClr`) of a patterned fill as 6 lowercase hex digits; `undefined` when absent or not sRGB.
     * .NET `FillFormat.Color` for a patterned fill.
     *
     * @private
     */
    get patternBackColorHex(): string | undefined {
        const state: ShapeFill = this.owner.readShapeFillState();
        return state !== undefined && state.kind === 'pattern' ? state.background : undefined;
    }

    /**
     * Gets or sets the solid fill color.
     *
     * @public
     */
    /**
     * Gets the fill colour as 6 lowercase hex digits (`rrggbb`), resolved through the theme for a scheme colour
     * (explicit `a:schemeClr`, or `wps:style/a:fillRef`) with its shade, tint and luminance transforms;
     * `undefined` when the fill has no colour. Unlike {@link FillFormat.color}, it is not limited to the named
     * {@link Color} members.
     *
     * @private
     */
    get colorHex(): string | undefined {
        const state: ShapeFill = this.owner.readShapeFillState();
        if (state === undefined) {
            return undefined;
        }
        if (state.kind === 'solid') {
            return applySchemeColorMods(state.srgb, state.colorMods).toLowerCase();
        }
        if (state.kind !== 'theme' || state.schemeColor === undefined || this.owner.resolveThemeColor === undefined) {
            return undefined;
        }
        const resolved: string = this.owner.resolveThemeColor(state.schemeColor);
        return resolved === undefined ? undefined : applySchemeColorMods(resolved, state.colorMods).toLowerCase();
    }

    get color(): Color {
        const state: ShapeFill = this.owner.readShapeFillState();
        if (state !== undefined && state.kind === 'theme' && state.schemeColor !== undefined
            && this.owner.resolveThemeColor !== undefined) {
            const resolved: string = this.owner.resolveThemeColor(state.schemeColor);
            const fromTheme: Color = resolved === undefined ? undefined : colorFromWire(applySchemeColorMods(resolved, state.colorMods));
            return fromTheme !== undefined ? fromTheme : Color.Transparent;
        }
        if (state === undefined || state.kind !== 'solid') {
            return Color.Transparent;
        }
        const mapped: Color = colorFromWire(state.srgb);
        return mapped !== undefined ? mapped : Color.Transparent;
    }

    set color(value: Color) {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
            throw new RangeError('FillFormat.color must be a Color enum member');
        }
        if (value === Color.Transparent) {
            this.owner.writeShapeFillState({ kind: 'none' });
            return;
        }
        const hex: string = colorToHexWire(value);
        if (hex.length === 0) {
            throw new RangeError('FillFormat.color could not be serialized to sRGB');
        }
        const current: ShapeFill = this.owner.readShapeFillState();
        const alpha: number = current !== undefined && current.kind === 'solid' ? current.alpha : undefined;
        this.owner.writeShapeFillState(
            alpha !== undefined
                ? { kind: 'solid', srgb: hex, alpha }
                : { kind: 'solid', srgb: hex }
        );
    }

    /**
     * Gets or sets the transparency percent 0–100 (0 = opaque, 100 = fully transparent).
     *
     * @public
     */
    get transparency(): number {
        const state: ShapeFill = this.owner.readShapeFillState();
        if (state === undefined || state.kind !== 'solid') {
            return 0;
        }
        return alphaToTransparency(state.alpha);
    }

    set transparency(value: number) {
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
            throw new RangeError('FillFormat.transparency must be a finite number from 0 through 100');
        }
        let current: ShapeFill = this.owner.readShapeFillState();
        if (current === undefined || current.kind !== 'solid') {
            current = defaultAuthoredShapeFill();
        }
        const solid: { readonly kind: 'solid'; readonly srgb: string; readonly alpha?: number; } = current;
        const alpha: number = transparencyToAlpha(value);
        // Fully opaque: omit alpha on wire.
        this.owner.writeShapeFillState(
            alpha >= 100000
                ? { kind: 'solid', srgb: solid.srgb }
                : { kind: 'solid', srgb: solid.srgb, alpha }
        );
    }
}
