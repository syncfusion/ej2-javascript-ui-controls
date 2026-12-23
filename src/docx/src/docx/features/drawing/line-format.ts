/**
 * Public LineFormat owned by Shape (Shape.md §7).
 *
 * @packageDocumentation
 */
import { Emus } from '../document/length';
import { Color, colorFromWire, colorToHexWire } from '../document/color';
import { emuToPoint, pointToEmus } from '../document/length';
import { DocxError } from '../../core/errors/docx-error';
import {
    alphaToTransparency,
    GradientFillInfo,
    applySchemeColorMods,
    ArrowheadSize,
    ArrowheadStyle,
    isLineCap,
    isLineEndSize,
    isLineEndType,
    isLineDashing,
    LineCap,
    LineEndSize,
    LineEndType,
    LineStyle,
    LineDashing,
    ShapeLine,
    ShapeLineKind,
    transparencyToAlpha
} from './sp-pr';

/**
 * Default line enabled for newly authored shapes.
 *
 * @public
 */
export const DEFAULT_SHAPE_LINE_ENABLED: boolean = true;

/**
 * Default solid line color for newly authored shapes.
 *
 * @public
 */
export const DEFAULT_SHAPE_LINE_COLOR: Color = Color.Black;

/**
 * Default line width in EMU (1 pt).
 *
 * @public
 */
export const DEFAULT_SHAPE_LINE_WIDTH_EMU: number = 12700;

/**
 * Default line dash for newly authored shapes.
 *
 * @public
 */
export const DEFAULT_SHAPE_LINE_DASH: LineDashing = LineDashing.Solid;

/**
 * Modeled default outline used when authoring new AutoShapes (solid black 1 pt).
 * Parse paths must not invent this when residual `a:ln` is absent.
 *
 * @returns {ShapeLine} The result.
 * @private
 */
export function defaultAuthoredShapeLine(): ShapeLine {
    const srgb: string = colorToHexWire(DEFAULT_SHAPE_LINE_COLOR);
    return {
        kind: ShapeLineKind.Solid,
        widthEmu: DEFAULT_SHAPE_LINE_WIDTH_EMU as Emus,
        srgbColor: srgb.length > 0 ? srgb : '000000',
        alpha: undefined,
        dash: DEFAULT_SHAPE_LINE_DASH,
        cap: undefined,
        beginArrowType: undefined,
        beginArrowSize: undefined,
        endArrowType: undefined,
        endArrowSize: undefined,
        residual: false
    };
}

/**
 * Owner hooks for {@link LineFormat}.
 *
 * @private
 */
export interface LineFormatOwner {
    /**
     * @private
     */
    readShapeLineState(): ShapeLine | undefined;
    /**
     * @private
     */
    writeShapeLineState(value: ShapeLine | undefined): void;
    /**
     * Resolves a theme scheme color name to hex through the owning document theme.
     *
     * @private
     */
    resolveThemeColor?(scheme: string): string | undefined;
}

function emptySolidLine(partial?: Partial<ShapeLine>): ShapeLine {
    const defaults: ShapeLine = defaultAuthoredShapeLine();
    return {
        kind: ShapeLineKind.Solid,
        widthEmu: partial !== undefined && partial.widthEmu !== undefined ? partial.widthEmu : defaults.widthEmu,
        srgbColor:
      partial !== undefined && partial.srgbColor !== undefined ? partial.srgbColor : defaults.srgbColor,
        alpha: partial !== undefined ? partial.alpha : undefined,
        dash: partial !== undefined && partial.dash !== undefined ? partial.dash : defaults.dash,
        cap: partial !== undefined ? partial.cap : undefined,
        beginArrowType: partial !== undefined ? partial.beginArrowType : undefined,
        beginArrowSize: partial !== undefined ? partial.beginArrowSize : undefined,
        endArrowType: partial !== undefined ? partial.endArrowType : undefined,
        endArrowSize: partial !== undefined ? partial.endArrowSize : undefined,
        residual: false
    };
}

function noneLine(): ShapeLine {
    return {
        kind: ShapeLineKind.None,
        widthEmu: undefined,
        srgbColor: undefined,
        alpha: undefined,
        dash: undefined,
        cap: undefined,
        beginArrowType: undefined,
        beginArrowSize: undefined,
        endArrowType: undefined,
        endArrowSize: undefined,
        residual: false
    };
}

function ensureSolid(state: ShapeLine | undefined): ShapeLine {
    if (state !== undefined && state.kind === ShapeLineKind.Solid) {
        return state;
    }
    return emptySolidLine(state);
}
/**
 * Whether the line is a gradient or patterned line, whose fill is kept as it was loaded: the formatting setters
 * that only change width, dash, cap or arrowheads keep that fill instead of replacing it with a solid colour.
 *
 * @param {ShapeLine | undefined} state - The line state.
 * @returns {boolean} True for a gradient or patterned line.
 * @private
 */
function keepsLoadedFill(state: ShapeLine | undefined): state is ShapeLine {
    return state !== undefined && (state.kind === ShapeLineKind.Gradient || state.kind === ShapeLineKind.Patterned);
}
function withKeptFill(state: ShapeLine, change: Partial<ShapeLine>): ShapeLine {
    return { ...state, ...change, residual: false };
}

/**
 * Type of line format. Values match .NET `LineFormatType`.
 *
 * @public
 */
export enum LineFormatType {
    /** Gradient format. */
    Gradient = 3,
    /** None format. */
    None = -2,
    /** Patterned format. */
    Patterned = 2,
    /** Solid format. */
    Solid = 1
}

/**
 * Shape line formatting surface.
 *
 * @public
 */
export class LineFormat {
    private readonly owner: LineFormatOwner;

    /**
     *  @private
     *
     * @param {LineFormatOwner} owner - The owner.
     */
    constructor(owner: LineFormatOwner) {
        this.owner = owner;
    }

    /**
     * Gets or sets a value indicating whether the shape has a line.
     *
     * @public
     */
    get line(): boolean {
        const state: ShapeLine = this.owner.readShapeLineState();
        if (state === undefined) {
            return false;
        }
        return state.kind !== ShapeLineKind.None;
    }

    set line(value: boolean) {
        if (value !== true && value !== false) {
            throw new RangeError('LineFormat.line must be a boolean');
        }
        if (!value) {
            this.owner.writeShapeLineState(noneLine());
            return;
        }
        this.owner.writeShapeLineState(ensureSolid(this.owner.readShapeLineState()));
    }

    /**
     * Gets or sets the line format type (.NET `LineFormat.LineFormatType`).
     * `None` when the line is absent or `a:noFill`; `Gradient` for `a:ln/a:gradFill`; `Patterned` for
     * `a:ln/a:pattFill`; `Solid` for an explicit or theme line. A loaded gradient or pattern line is kept on save.
     * Setting `Gradient` or `Patterned` is only possible while the line already has that type, because the
     * gradient and pattern content cannot be authored; setting `None` or `Solid` replaces it.
     *
     * @public
     */
    get lineFormatType(): LineFormatType {
        const state: ShapeLine = this.owner.readShapeLineState();
        if (state === undefined || state.kind === ShapeLineKind.None || state.kind === ShapeLineKind.Unknown) {
            return LineFormatType.None;
        }
        if (state.kind === ShapeLineKind.Gradient) {
            return LineFormatType.Gradient;
        }
        if (state.kind === ShapeLineKind.Patterned) {
            return LineFormatType.Patterned;
        }
        return LineFormatType.Solid;
    }

    set lineFormatType(value: LineFormatType) {
        if (value === LineFormatType.None) {
            this.line = false;
        } else if (value === LineFormatType.Solid) {
            const current: ShapeLine = this.owner.readShapeLineState();
            if (current !== undefined && (current.kind === ShapeLineKind.Gradient || current.kind === ShapeLineKind.Patterned)) {
                this.owner.writeShapeLineState(emptySolidLine({ ...current, srgbColor: undefined }));
            } else {
                this.line = true;
            }
        } else if (value === LineFormatType.Gradient || value === LineFormatType.Patterned) {
            if (this.lineFormatType !== value) {
                throw new RangeError('LineFormat.lineFormatType can be set to Gradient or Patterned only when the line already has that type');
            }
        } else {
            throw new RangeError('Invalid LineFormat.lineFormatType "' + String(value) + '"');
        }
    }

    /**
     * Gets the gradient of a gradient line (`a:ln/a:gradFill`: stops, colours, direction); `undefined` for any other line.
     * .NET `LineFormat.GradientFill`.
     *
     * @public
     */
    get gradientFill(): GradientFillInfo | undefined {
        const state: ShapeLine = this.owner.readShapeLineState();
        return state !== undefined && state.kind === ShapeLineKind.Gradient ? state.gradient : undefined;
    }

    /**
     * Gets the preset pattern token of a patterned line (`a:ln/a:pattFill/@prst`); `undefined` for any other line.
     * .NET `LineFormat.Pattern`.
     *
     * @public
     */
    get pattern(): string | undefined {
        const state: ShapeLine = this.owner.readShapeLineState();
        return state !== undefined && state.kind === ShapeLineKind.Patterned ? state.pattern : undefined;
    }

    /**
     * Gets the foreground colour (`a:fgClr`) of a patterned line as 6 lowercase hex digits; `undefined` when absent or not sRGB.
     * .NET `LineFormat.ForeColor` for a patterned line.
     *
     * @private
     */
    get patternForeColorHex(): string | undefined {
        const state: ShapeLine = this.owner.readShapeLineState();
        return state !== undefined && state.kind === ShapeLineKind.Patterned ? state.patternForeground : undefined;
    }

    /**
     * Gets the background colour (`a:bgClr`) of a patterned line as 6 lowercase hex digits; `undefined` when absent or not sRGB.
     *
     * @private
     */
    get patternBackColorHex(): string | undefined {
        const state: ShapeLine = this.owner.readShapeLineState();
        return state !== undefined && state.kind === ShapeLineKind.Patterned ? state.patternBackground : undefined;
    }

    /**
     * Gets or sets the solid line color.
     *
     * @public
     */
    /**
     * Gets the line colour as 6 lowercase hex digits (`rrggbb`), resolved through the theme for a scheme colour
     * (explicit `a:schemeClr`, or `wps:style/a:lnRef`); `undefined` when the line has no colour or none.
     * Unlike {@link LineFormat.color}, it is not limited to the named {@link Color} members.
     *
     * @private
     */
    get colorHex(): string | undefined {
        const state: ShapeLine = this.owner.readShapeLineState();
        if (state === undefined || state.kind === ShapeLineKind.None) {
            return undefined;
        }
        if (state.srgbColor !== undefined) {
            return applySchemeColorMods(state.srgbColor, state.colorMods).toLowerCase();
        }
        if (state.schemeColor === undefined || this.owner.resolveThemeColor === undefined) {
            return undefined;
        }
        const resolved: string = this.owner.resolveThemeColor(state.schemeColor);
        return resolved === undefined ? undefined : applySchemeColorMods(resolved, state.colorMods).toLowerCase();
    }

    get color(): Color {
        const state: ShapeLine = this.owner.readShapeLineState();
        if (state !== undefined && state.kind !== ShapeLineKind.None && state.srgbColor === undefined
            && state.schemeColor !== undefined && this.owner.resolveThemeColor !== undefined) {
            const resolved: string = this.owner.resolveThemeColor(state.schemeColor);
            const fromTheme: Color = resolved === undefined ? undefined : colorFromWire(applySchemeColorMods(resolved, state.colorMods));
            return fromTheme !== undefined ? fromTheme : Color.Transparent;
        }
        if (state === undefined || state.kind !== ShapeLineKind.Solid || state.srgbColor === undefined) {
            return Color.Transparent;
        }
        const mapped: Color = colorFromWire(state.srgbColor);
        return mapped !== undefined ? mapped : Color.Transparent;
    }

    set color(value: Color) {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
            throw new RangeError('LineFormat.color must be a Color enum member');
        }
        if (value === Color.Transparent) {
            this.owner.writeShapeLineState(noneLine());
            return;
        }
        const hex: string = colorToHexWire(value);
        if (hex.length === 0) {
            throw new RangeError('LineFormat.color could not be serialized to sRGB');
        }
        const base: ShapeLine = ensureSolid(this.owner.readShapeLineState());
        this.owner.writeShapeLineState({
            ...base, kind: ShapeLineKind.Solid, srgbColor: hex, schemeColor: undefined, colorMods: undefined, residual: false
        });
    }

    /**
     * Gets or sets the dash style.
     *
     * @public
     */
    get dashStyle(): LineDashing {
        const state: ShapeLine = this.owner.readShapeLineState();
        if (state === undefined || state.dash === undefined) {
            return LineDashing.Solid;
        }
        return isLineDashing(state.dash) ? state.dash : LineDashing.Unknown;
    }

    set dashStyle(value: LineDashing) {
        if (!isLineDashing(value)) {
            throw new RangeError(`Invalid LineFormat.dashStyle "${String(value)}"`);
        }
        if (value === LineDashing.Unknown) {
            throw new RangeError('LineFormat.dashStyle cannot be set to LineDashing.Unknown');
        }
        const loaded: ShapeLine = this.owner.readShapeLineState();
        if (keepsLoadedFill(loaded)) {
            this.owner.writeShapeLineState(withKeptFill(loaded, { dash: value }));
            return;
        }
        const base: ShapeLine = ensureSolid(loaded);
        this.owner.writeShapeLineState({ ...base, kind: ShapeLineKind.Solid, dash: value, residual: false });
    }

    /**
     * Gets or sets the cap style.
     *
     * @public
     */
    get capStyle(): LineCap {
        const state: ShapeLine = this.owner.readShapeLineState();
        if (state === undefined || state.cap === undefined) {
            return LineCap.Flat;
        }
        return state.cap;
    }

    set capStyle(value: LineCap) {
        if (!isLineCap(value)) {
            throw new RangeError(`Invalid LineFormat.capStyle "${String(value)}"`);
        }
        const loaded: ShapeLine = this.owner.readShapeLineState();
        if (keepsLoadedFill(loaded)) {
            this.owner.writeShapeLineState(withKeptFill(loaded, { cap: value }));
            return;
        }
        const base: ShapeLine = ensureSolid(loaded);
        this.owner.writeShapeLineState({ ...base, kind: ShapeLineKind.Solid, cap: value, residual: false });
    }

    /**
     * Gets or sets the compound line style.
     *
     * @public
     */
    get style(): LineStyle {
        return LineStyle.Single;
    }

    set style(value: LineStyle) {
        if (value !== LineStyle.Single) {
            throw new RangeError(`Invalid LineFormat.style "${String(value)}"; only LineStyle.Single is supported`);
        }
        this.owner.writeShapeLineState(ensureSolid(this.owner.readShapeLineState()));
    }

    /**
     * Gets or sets the line weight in points.
     *
     * @public
     */
    get weight(): number | undefined {
        const state: ShapeLine = this.owner.readShapeLineState();
        if (state === undefined || state.widthEmu === undefined) {
            return undefined;
        }
        return emuToPoint(state.widthEmu);
    }

    set weight(value: number | undefined) {
        if (value === undefined) {
            const loadedWidth: ShapeLine = this.owner.readShapeLineState();
            if (keepsLoadedFill(loadedWidth)) {
                this.owner.writeShapeLineState(withKeptFill(loadedWidth, { widthEmu: undefined }));
                return;
            }
            const base: ShapeLine = ensureSolid(loadedWidth);
            this.owner.writeShapeLineState({ ...base, kind: ShapeLineKind.Solid, widthEmu: undefined, residual: false });
            return;
        }
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
            throw new RangeError('LineFormat.weight must be a finite non-negative number of points');
        }
        let widthEmu: any;
        try {
            widthEmu = pointToEmus(value === 0 ? 0.0001 : value);
            if (value === 0) {
                widthEmu = 0 as typeof widthEmu;
            }
        } catch (error) {
            if (error instanceof RangeError) {
                throw new RangeError('LineFormat.weight must be a finite non-negative number of points');
            }
            throw error;
        }
        const loaded: ShapeLine = this.owner.readShapeLineState();
        if (keepsLoadedFill(loaded)) {
            this.owner.writeShapeLineState(withKeptFill(loaded, { widthEmu }));
            return;
        }
        const base: ShapeLine = ensureSolid(loaded);
        this.owner.writeShapeLineState({ ...base, kind: ShapeLineKind.Solid, widthEmu, residual: false });
    }

    /**
     * Gets or sets the transparency percent 0–100 (0 = opaque).
     *
     * @public
     */
    get transparency(): number {
        const state: ShapeLine = this.owner.readShapeLineState();
        if (state === undefined || state.kind !== ShapeLineKind.Solid) {
            return 0;
        }
        return alphaToTransparency(state.alpha);
    }

    set transparency(value: number) {
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
            throw new RangeError('LineFormat.transparency must be a finite number from 0 through 100');
        }
        const current: ShapeLine = this.owner.readShapeLineState();
        if (current === undefined || current.kind !== ShapeLineKind.Solid) {
            throw new DocxError(
                'content/invalid-shape',
                'LineFormat.transparency requires an explicit solid line; set color or line first'
            );
        }
        const alpha: number = transparencyToAlpha(value);
        this.owner.writeShapeLineState({
            ...current,
            alpha: alpha >= 100000 ? undefined : alpha,
            residual: false
        });
    }

    /**
     * Gets or sets the begin arrowhead style.
     *
     * @public
     */
    get beginArrowheadStyle(): ArrowheadStyle {
        const state: ShapeLine = this.owner.readShapeLineState();
        const t: string = state !== undefined ? state.beginArrowType : undefined;
        return t !== undefined ? (t as ArrowheadStyle) : ArrowheadStyle.None;
    }

    set beginArrowheadStyle(value: ArrowheadStyle) {
        if (!isLineEndType(value)) {
            throw new RangeError(`Invalid LineFormat.beginArrowheadStyle "${String(value)}"`);
        }
        const loaded: ShapeLine = this.owner.readShapeLineState();
        if (keepsLoadedFill(loaded)) {
            this.owner.writeShapeLineState(withKeptFill(loaded, { beginArrowType: value as LineEndType }));
            return;
        }
        const base: ShapeLine = ensureSolid(loaded);
        this.owner.writeShapeLineState({
            ...base,
            kind: ShapeLineKind.Solid,
            beginArrowType: value as LineEndType,
            residual: false
        });
    }

    /**
     * Gets or sets the end arrowhead style.
     *
     * @public
     */
    get endArrowheadStyle(): ArrowheadStyle {
        const state: ShapeLine = this.owner.readShapeLineState();
        const t: string = state !== undefined ? state.endArrowType : undefined;
        return t !== undefined ? (t as ArrowheadStyle) : ArrowheadStyle.None;
    }

    set endArrowheadStyle(value: ArrowheadStyle) {
        if (!isLineEndType(value)) {
            throw new RangeError(`Invalid LineFormat.endArrowheadStyle "${String(value)}"`);
        }
        const loaded: ShapeLine = this.owner.readShapeLineState();
        if (keepsLoadedFill(loaded)) {
            this.owner.writeShapeLineState(withKeptFill(loaded, { endArrowType: value as LineEndType }));
            return;
        }
        const base: ShapeLine = ensureSolid(loaded);
        this.owner.writeShapeLineState({
            ...base,
            kind: ShapeLineKind.Solid,
            endArrowType: value as LineEndType,
            residual: false
        });
    }

    /**
     * Gets or sets the begin arrowhead size.
     *
     * @public
     */
    get beginArrowheadSize(): ArrowheadSize | undefined {
        const state: ShapeLine = this.owner.readShapeLineState();
        return state !== undefined ? (state.beginArrowSize as ArrowheadSize | undefined) : undefined;
    }

    set beginArrowheadSize(value: ArrowheadSize | undefined) {
        if (value !== undefined && !isLineEndSize(value)) {
            throw new RangeError(`Invalid LineFormat.beginArrowheadSize "${String(value)}"`);
        }
        const loaded: ShapeLine = this.owner.readShapeLineState();
        if (keepsLoadedFill(loaded)) {
            this.owner.writeShapeLineState(withKeptFill(loaded, { beginArrowSize: value as LineEndSize | undefined }));
            return;
        }
        const base: ShapeLine = ensureSolid(loaded);
        this.owner.writeShapeLineState({
            ...base,
            kind: ShapeLineKind.Solid,
            beginArrowSize: value as LineEndSize | undefined,
            residual: false
        });
    }

    /**
     * Gets or sets the end arrowhead size.
     *
     * @public
     */
    get endArrowheadSize(): ArrowheadSize | undefined {
        const state: ShapeLine = this.owner.readShapeLineState();
        return state !== undefined ? (state.endArrowSize as ArrowheadSize | undefined) : undefined;
    }

    set endArrowheadSize(value: ArrowheadSize | undefined) {
        if (value !== undefined && !isLineEndSize(value)) {
            throw new RangeError(`Invalid LineFormat.endArrowheadSize "${String(value)}"`);
        }
        const loaded: ShapeLine = this.owner.readShapeLineState();
        if (keepsLoadedFill(loaded)) {
            this.owner.writeShapeLineState(withKeptFill(loaded, { endArrowSize: value as LineEndSize | undefined }));
            return;
        }
        const base: ShapeLine = ensureSolid(loaded);
        this.owner.writeShapeLineState({
            ...base,
            kind: ShapeLineKind.Solid,
            endArrowSize: value as LineEndSize | undefined,
            residual: false
        });
    }
}
