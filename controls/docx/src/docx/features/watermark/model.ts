/**
 * Watermark public model types (text and picture).
 *
 * Construction, validation, residual, and layout state for the watermark feature.
 * WordDocument host attachment lives in the owning module. Parse lives in the owning module.
 *
 * OOXML ownership: `docs/ooxml-mapping/watermark.md`. Requirement:
 * `docs/requirements/watermark-basic.md`. Spec: the format specification.
 *
 * @packageDocumentation
 */
import { ParagraphItem } from '../document/paragraph-item';
import { EntityType } from '../document/entity-type';
import { enumValues } from '../../core/compat/object-compat';
import {
    authoredPlacement,
    clonePlacement,
    WatermarkPlacement
} from './placement';
import { defaultWatermarkBox, measureWatermarkText } from './text-measure';
/**
 * Specifies the watermark type.
 *
 * @public
 */
export enum WatermarkType {
    /**
     * No watermark.
     */
    NoWatermark = 'NoWatermark',
    /**
     * Text watermark.
     */
    TextWatermark = 'TextWatermark',
    /**
     * Picture watermark.
     */
    PictureWatermark = 'PictureWatermark'
}
/**
 * Specifies the watermark layout.
 *
 * @public
 */
export enum WatermarkLayout {
    /**
     * Horizontal watermark layout.
     */
    Horizontal = 'Horizontal',
    /**
     * Diagonal watermark layout.
     */
    Diagonal = 'Diagonal'
}
/**
 * Supported picture watermark image encodings for authoring.
 *
 * Public values are the locked API tokens `Jpeg` and `Png` (not MIME strings).
 * Parse maps package content types (`image/jpeg` / `image/png`) onto these tokens.
 *
 * @public
 */
export enum ImageType {
    /** JPEG raster (maps from image/jpeg media part). */
    Jpeg = 'Jpeg',
    /** PNG raster (maps from image/png media part). */
    Png = 'Png'
}
/**
 * Internal tri-state for text watermark opacity parse residual.
 *
 * - `transparent` — parse saw below-full opacity (e.g. `.5`) or author set true
 * - `opaque` — parse saw full opacity or author set false
 * - `unknown` — clean parse with no opacity signal; public getter defaults true
 *   without dirtying
 *
 * @private
 */
export type SemitransparentState = 'transparent' | 'opaque' | 'unknown';
/**
 * Serializable residual bag for a recognized watermark VML shape.
 *
 * Holds markup the structured model does not own so clean load/save can restore
 * it. Serialize merges these back onto dirty rewrite when needed.
 *
 * @private
 */
export interface WatermarkShapeResidual {
    /** Original `v:shape/@id` when present. */
    readonly shapeId?: string;
    /** Original `v:shape/@type` token when present. */
    readonly shapeType?: string;
    /**
     * Full original `style` attribute string when parse keeps it for unknown
     * tokens beyond structured layout/size.
     */
    readonly styleAttribute?: string;
    /** Original `fillcolor` when present (text). */
    readonly fillcolor?: string;
    /** Unknown / extra attribute name→value pairs on `v:shape`. */
    readonly extraShapeAttributes?: Readonly<Record<string, string>>;
    /**
     * Serialized XML of non-owned child elements under `v:shape` (e.g. extra
     * VML nodes). Joined in document order.
     */
    readonly extraChildXml?: ReadonlyArray<string>;
    /** Raw `v:fill/@opacity` token when observed. */
    readonly fillOpacity?: string;
    /** Picture: original header-local relationship id from `v:imagedata`. */
    readonly imageRelationshipId?: string;
    /** Picture: unresolved media path or note when bytes could not be loaded. */
    readonly unresolvedImageNote?: string;
    /** Arbitrary extension bag for future parse fields without public API churn. */
    readonly extensions?: Readonly<Record<string, string>>;
}
/**
 * Picture image effects carried on `v:imagedata` (DocIO `FillFormat.BlipFormat` / `FillRectangle`).
 *
 * Crop values are percentages of the source image (0-100).
 *
 * @private
 */
export interface PictureWatermarkEffects {
    /** `grayscale="t"`. */
    grayscale: boolean;
    /** `bilevel="t"`. */
    bilevel: boolean;
    /** `o:title`; empty for authored pictures. */
    title: string;
    /** `croptop` as percent. */
    cropTop: number;
    /** `cropbottom` as percent. */
    cropBottom: number;
    /** `cropleft` as percent. */
    cropLeft: number;
    /** `cropright` as percent. */
    cropRight: number;
    /** Picture rotation in degrees (style `rotation`). */
    rotation: number;
}
/**
 * Optional constructor bag for {@link PictureWatermark}.
 *
 * @private
 */
export interface PictureWatermarkOptions {
    /** Image content type. */
    imageType?: ImageType;
    /** Scale percentage (100 = 100%). Must be finite and > 0. */
    scaling?: number;
    /** Word washout / washout-like rendering when true. */
    washout?: boolean;
    /** Optional explicit width in points. */
    width?: number;
    /** Optional explicit height in points. */
    height?: number;
}
function assertFiniteNumber(name: string, value: number): void {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new RangeError(`${name} must be a finite number`);
    }
}
function assertOptionalPositive(name: string, value: number | undefined): number | undefined {
    if (value === undefined) {
        return undefined;
    }
    assertFiniteNumber(name, value);
    if (value <= 0) {
        throw new RangeError(`${name} must be greater than zero`);
    }
    return value;
}
const WATERMARK_LAYOUT_VALUES: Set<string> = new Set<string>(enumValues<WatermarkLayout>(WatermarkLayout));
const IMAGE_TYPE_VALUES: Set<string> = new Set<string>(enumValues<ImageType>(ImageType));
function assertLayout(value: WatermarkLayout): WatermarkLayout {
    if (!WATERMARK_LAYOUT_VALUES.has(value)) {
        throw new RangeError('layout must be Horizontal or Diagonal');
    }
    return value;
}
function assertImageType(value: ImageType): ImageType {
    if (!IMAGE_TYPE_VALUES.has(value)) {
        throw new RangeError('imageType must be Jpeg or Png');
    }
    return value;
}
function copyBytes(data: Uint8Array): Uint8Array {
    const copy: Uint8Array = new Uint8Array(data.byteLength);
    copy.set(data);
    return copy;
}
function cloneResidual(residual: WatermarkShapeResidual | undefined): WatermarkShapeResidual | undefined {
    if (residual === undefined) {
        return undefined;
    }
    const next: {
        shapeId?: string;
        shapeType?: string;
        styleAttribute?: string;
        fillcolor?: string;
        extraShapeAttributes?: Record<string, string>;
        extraChildXml?: string[];
        fillOpacity?: string;
        imageRelationshipId?: string;
        unresolvedImageNote?: string;
        extensions?: Record<string, string>;
    } = {};
    if (residual.shapeId !== undefined) {
        next.shapeId = residual.shapeId;
    }
    if (residual.shapeType !== undefined) {
        next.shapeType = residual.shapeType;
    }
    if (residual.styleAttribute !== undefined) {
        next.styleAttribute = residual.styleAttribute;
    }
    if (residual.fillcolor !== undefined) {
        next.fillcolor = residual.fillcolor;
    }
    if (residual.extraShapeAttributes !== undefined) {
        next.extraShapeAttributes = { ...residual.extraShapeAttributes };
    }
    if (residual.extraChildXml !== undefined) {
        next.extraChildXml = [...residual.extraChildXml];
    }
    if (residual.fillOpacity !== undefined) {
        next.fillOpacity = residual.fillOpacity;
    }
    // Clone must not copy live header-local image relationship identity
    // (requirement Clone contract). Omit imageRelationshipId.
    if (residual.unresolvedImageNote !== undefined) {
        next.unresolvedImageNote = residual.unresolvedImageNote;
    }
    if (residual.extensions !== undefined) {
        next.extensions = { ...residual.extensions };
    }
    return next;
}
/**
 * Represents the text or picture that appears behind the document.
 *
 * @public
 */
export abstract class Watermark extends ParagraphItem {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return this.typeValue === WatermarkType.PictureWatermark ? EntityType.Picture : EntityType.Shape;
    }
    private readonly typeValue: WatermarkType;
    private placementValue: WatermarkPlacement = authoredPlacement();
    protected constructor(type: WatermarkType) {
        super();
        this.typeValue = type;
    }
    /**
     * @returns {WatermarkPlacement} A copy of the modeled placement state.
     * @private
     * Visible, position, margins, origins, alignments, and z-index (.NET `Visible`,
     * `Position`, `HorizontalPosition`, `VerticalPosition`, `HorizontalOrigin`,
     * `VerticalOrigin`, `HorizontalAlignment`, `VerticalAlignment`, `OrderIndex`).
     */
    getPlacement(): WatermarkPlacement {
        return clonePlacement(this.placementValue);
    }
    /**
     * @param {WatermarkPlacement} placement - The placement to store (copied).
     * @returns {void} Nothing is returned.
     * @private
     */
    setPlacement(placement: WatermarkPlacement): void {
        this.placementValue = clonePlacement(placement);
    }
    /**
     * Gets the watermark type.
     *
     * @public
     */
    get type(): WatermarkType {
        return this.typeValue;
    }
    /** Deep copy suitable for independent mutation. */
    public abstract clone(): Watermark;
    /**
     * @param {Watermark} target - The clone receiving this watermark's placement.
     * @returns {void} Nothing is returned.
     * @private
     */
    protected copyPlacementTo(target: Watermark): void {
        target.placementValue = clonePlacement(this.placementValue);
    }
}
/**
 * The "no watermark" value returned by `WordDocument.watermark` when none is set
 * (DocIO `Watermark` with `WatermarkType.NoWatermark`).
 *
 * @private
 */
export class EmptyWatermark extends Watermark {
    public constructor() {
        super(WatermarkType.NoWatermark);
    }
    /** @inheritdoc */
    public clone(): EmptyWatermark {
        return new EmptyWatermark();
    }
}
/**
 * Represents the text that appears behind the document.
 *
 * @public
 */
export class TextWatermark extends Watermark {
    private textValue: string = '';
    private fontNameValue: string = 'Times New Roman';
    private sizeValue: number = 36;
    private colorValue: string = '#808080';
    private layoutValue: WatermarkLayout = WatermarkLayout.Diagonal;
    private widthValue: number | undefined;
    private heightValue: number | undefined;
    /**
     * Authoring path starts Opaque-or-Transparent only via this field when the
     * consumer assigns `semitransparent`. Construction default is Transparent
     * (dirty-ready default `true`) without residual Unknown.
     */
    private semitransparentState: SemitransparentState = 'transparent';
    /** Non-preset rotation degrees from parse (e.g. 45). Cleared when layout is set. */
    private customRotationDegreesValue: number | undefined;
    private parseResidualValue: WatermarkShapeResidual | undefined;
    /**
     * Initializes a new instance of the TextWatermark class.
     */
    public constructor();
    /**
     * Initializes a new instance of the TextWatermark class with watermark text.
     *
     * @param text A string that appears behind the document.
     */
    public constructor(text: string);
    /**
     * Initializes a new instance of the TextWatermark class with the specified
     * watermark text, font name, font size and layout options.
     *
     * @param text A string that appears behind the document.
     * @param fontName A string that represents the font name.
     * @param fontSize A number that represents the visual appearance size.
     * @param layout Represents the appearance position of the watermark text.
     */
    public constructor(text: string, fontName: string, fontSize: number, layout: WatermarkLayout);
    /**
     * Initializes a new instance of the TextWatermark class with the specified
     * watermark text, font name, width and height options.
     *
     * @param text A string that appears behind the document.
     * @param fontName A string that represents the font name.
     * @param width Specifies the width of the watermark.
     * @param height Specifies the height of the watermark.
     */
    public constructor(text: string, fontName: string, width: number, height: number);
    /**
     * Initializes a new instance of the TextWatermark class.
     *
     * Also covers the `(document: WordDocument)` form: the owner document creates a watermark with default values.
     *
     * @param {string | WordDocument} textOrDocument The watermark text, or the owner document.
     * @param {string | TextWatermarkOptions} fontName The font name.
     * @param {number | WatermarkLayout} third The font size, or the width.
     * @param {number | WatermarkLayout} fourth The layout, or the height.
     * @private
     */
    public constructor(textOrDocument?: string | object, fontName?: string, third?: number, fourth?: WatermarkLayout | number) {
        super(WatermarkType.TextWatermark);
        if (typeof textOrDocument === 'string') {
            this.textValue = textOrDocument;
        }
        if (fontName === undefined) {
            return;
        }
        if (fontName.length > 0) {
            this.fontNameValue = fontName;
        }
        if (third === undefined || fourth === undefined) {
            throw new RangeError('fontSize and layout, or width and height, are required');
        }
        assertFiniteNumber('argument 3', third);
        if (third <= 0) {
            throw new RangeError('argument 3 must be greater than zero');
        }
        if (typeof fourth === 'number') {
            // (text, fontName, width, height): the font size stays at 1 pt.
            this.sizeValue = 1;
            this.widthValue = third;
            this.heightValue = assertOptionalPositive('height', fourth);
            return;
        }
        this.sizeValue = third;
        this.layoutValue = assertLayout(fourth);
    }
    /**
     * Gets or sets watermark text.
     *
     * @public
     */
    get text(): string {
        return this.textValue;
    }
    set text(value: string) {
        this.textValue = value;
    }
    /**
     * Gets or sets watermark text's font name.
     *
     * @public
     */
    get fontName(): string {
        return this.fontNameValue;
    }
    set fontName(value: string) {
        this.fontNameValue = value;
    }
    /**
     * Gets or sets watermark text's size.
     *
     * @public
     */
    get size(): number {
        return this.sizeValue;
    }
    set size(value: number) {
        assertFiniteNumber('size', value);
        if (value <= 0) {
            throw new RangeError('size must be greater than zero');
        }
        this.sizeValue = value;
    }
    /**
     * Gets or sets watermark text display color.
     *
     * @public
     */
    get color(): string {
        return this.colorValue;
    }
    set color(value: string) {
        this.colorValue = value;
    }
    /**
     * Gets or sets semitransparent property for text watermark.
     * The default value is true.
     *
     * @public
     */
    get semitransparent(): boolean {
        if (this.semitransparentState === 'opaque') {
            return false;
        }
        // transparent | unknown → public default true
        return true;
    }
    set semitransparent(value: boolean) {
        this.semitransparentState = value ? 'transparent' : 'opaque';
    }
    /**
     * Gets or sets layout for watermark text.
     *
     * @public
     */
    get layout(): WatermarkLayout {
        if (this.customRotationDegreesValue !== undefined) {
            return WatermarkLayout.Diagonal;
        }
        return this.layoutValue;
    }
    set layout(value: WatermarkLayout) {
        this.layoutValue = assertLayout(value);
        this.customRotationDegreesValue = undefined;
    }
    /**
     * Gets or sets watermark text's width.
     *
     * @public
     */
    get width(): number | undefined {
        return this.widthValue;
    }
    set width(value: number | undefined) {
        this.widthValue = assertOptionalPositive('width', value);
    }
    /**
     * Gets or sets watermark text's height.
     *
     * @public
     */
    get height(): number | undefined {
        return this.heightValue;
    }
    set height(value: number | undefined) {
        this.heightValue = assertOptionalPositive('height', value);
    }
    /**
     * DocIO `ShapeSize` scaled by 0.6934 / 0.67: text measured with the current font.
     *
     * @returns {object} The measured, unrounded box in points (`width` and `height`).
     * @private
     */
    getMeasuredBox(): { width: number; height: number; } {
        const measured: { width: number; height: number; } = measureWatermarkText(this.textValue, this.fontNameValue, this.sizeValue);
        return { width: measured.width * 0.6934, height: measured.height * 0.67 };
    }
    /**
     * @returns {void} Nothing is returned.
     * @private
     * DocIO `SetDefaultSize`: fills an unset width and/or height with the rounded measured size.
     */
    applyDefaultSize(): void {
        const box: { width: number; height: number; } = defaultWatermarkBox(
            measureWatermarkText(this.textValue, this.fontNameValue, this.sizeValue)
        );
        if (this.widthValue === undefined && box.width > 0) {
            this.widthValue = box.width;
        }
        if (this.heightValue === undefined && box.height > 0) {
            this.heightValue = box.height;
        }
    }
    /**
     * @returns {SemitransparentState} The result.
     * @private
     */
    getSemitransparentState(): SemitransparentState {
        return this.semitransparentState;
    }
    /**
     * Apply parse-observed opacity without forcing author defaults.
     *
     * @param {SemitransparentState} state - The state.
     * @returns {void} Nothing is returned.
     * @private
     */
    setSemitransparentState(state: SemitransparentState): void {
        this.semitransparentState = state;
    }
    /**
     * Custom rotation degrees from style `rotation` when not 0/315.
     *
     * @returns {number | undefined} The result.
     * @private
     */
    getCustomRotationDegrees(): number | undefined {
        return this.customRotationDegreesValue;
    }
    /**
     * @param {number | undefined} degrees - The degrees.
     * @returns {void} Nothing is returned.
     * @private
     */
    setCustomRotationDegrees(degrees: number | undefined): void {
        if (degrees === undefined) {
            this.customRotationDegreesValue = undefined;
            return;
        }
        assertFiniteNumber('customRotationDegrees', degrees);
        this.customRotationDegreesValue = degrees;
    }
    /**
     * Parse residual bag for clean preserve / dirty merge.
     *
     * @returns {WatermarkShapeResidual | undefined} The result.
     * @private
     */
    getParseResidual(): WatermarkShapeResidual | undefined {
        return this.parseResidualValue;
    }
    /**
     * @param {WatermarkShapeResidual | undefined} residual - The residual.
     * @returns {void} Nothing is returned.
     * @private
     */
    setParseResidual(residual: WatermarkShapeResidual | undefined): void {
        this.parseResidualValue = residual;
    }
    /** @inheritdoc */
    public clone(): TextWatermark {
        const copy: TextWatermark = new TextWatermark(this.textValue);
        copy.fontNameValue = this.fontNameValue;
        copy.sizeValue = this.sizeValue;
        copy.colorValue = this.colorValue;
        copy.layoutValue = this.layoutValue;
        copy.widthValue = this.widthValue;
        copy.heightValue = this.heightValue;
        copy.semitransparentState = this.semitransparentState;
        copy.customRotationDegreesValue = this.customRotationDegreesValue;
        copy.parseResidualValue = cloneResidual(this.parseResidualValue);
        this.copyPlacementTo(copy);
        return copy;
    }
}
/**
 * Represents the picture that appears behind the document.
 *
 * @public
 */
export class PictureWatermark extends Watermark {
    private imageDataValue: Uint8Array | undefined;
    private imageTypeValue: ImageType | undefined;
    private scalingValue: number = 100;
    private washoutValue: boolean = true;
    private widthValue: number | undefined;
    private heightValue: number | undefined;
    private parseResidualValue: WatermarkShapeResidual | undefined;
    private effectsValue: PictureWatermarkEffects = {
        grayscale: false,
        bilevel: false,
        title: '',
        cropTop: 0,
        cropBottom: 0,
        cropLeft: 0,
        cropRight: 0,
        rotation: 0
    };
    /**
     * Creates a picture watermark.
     *
     * `(imageData, washout)` mirrors the Syncfusion DocIO `PictureWatermark(Image, bool)` constructor.
     *
     * @param {Uint8Array} imageData - Specifies the optional image bytes (defensively copied).
     * @param {PictureWatermarkOptions | boolean} second - Specifies the optional styling overrides, or the washout flag.
     */
    public constructor(imageData?: Uint8Array, options?: PictureWatermarkOptions);
    public constructor(imageData: Uint8Array, washout: boolean);
    public constructor(imageData?: Uint8Array, second?: PictureWatermarkOptions | boolean) {
        super(WatermarkType.PictureWatermark);
        if (imageData !== undefined) {
            this.imageDataValue = copyBytes(imageData);
        }
        if (typeof second === 'boolean') {
            this.washoutValue = second;
            return;
        }
        const options: PictureWatermarkOptions | undefined = second;
        if (options === undefined) {
            return;
        }
        if (options.imageType !== undefined) {
            this.imageTypeValue = assertImageType(options.imageType);
        }
        if (options.scaling !== undefined) {
            assertFiniteNumber('scaling', options.scaling);
            if (options.scaling <= 0) {
                throw new RangeError('scaling must be greater than zero');
            }
            this.scalingValue = options.scaling;
        }
        if (options.washout !== undefined) {
            this.washoutValue = options.washout;
        }
        if (options.width !== undefined) {
            this.widthValue = assertOptionalPositive('width', options.width);
        }
        if (options.height !== undefined) {
            this.heightValue = assertOptionalPositive('height', options.height);
        }
    }
    /**
     * Gets or sets the picture for picture watermark.
     *
     * @public
     */
    get imageData(): Uint8Array | undefined {
        if (this.imageDataValue === undefined) {
            return undefined;
        }
        return copyBytes(this.imageDataValue);
    }
    set imageData(value: Uint8Array | undefined) {
        this.imageDataValue = value === undefined ? undefined : copyBytes(value);
    }
    /** Image content type when known. */
    get imageType(): ImageType | undefined {
        return this.imageTypeValue;
    }
    set imageType(value: ImageType | undefined) {
        this.imageTypeValue = value === undefined ? undefined : assertImageType(value);
    }
    /**
     * Gets or sets the picture scaling value in percents.
     *
     * @public
     */
    get scaling(): number {
        return this.scalingValue;
    }
    set scaling(value: number) {
        assertFiniteNumber('scaling', value);
        if (value <= 0) {
            throw new RangeError('scaling must be greater than zero');
        }
        this.scalingValue = value;
    }
    /**
     * Gets or sets a value indicating whether the washout property is enabled for the picture watermark.
     *
     * @public
     */
    get washout(): boolean {
        return this.washoutValue;
    }
    set washout(value: boolean) {
        this.washoutValue = value;
    }
    /**
     * Gets or sets the width of the watermark in points.
     *
     * @public
     */
    get width(): number | undefined {
        return this.widthValue;
    }
    set width(value: number | undefined) {
        this.widthValue = assertOptionalPositive('width', value);
    }
    /**
     * Gets or sets the height of the watermark in points.
     *
     * @public
     */
    get height(): number | undefined {
        return this.heightValue;
    }
    set height(value: number | undefined) {
        this.heightValue = assertOptionalPositive('height', value);
    }
    /**
     * Replace picture bytes and optional type (defensive copy).
     *
     * @param {Uint8Array} data - Specifies the image bytes.
     * @param {ImageType} imageType - Specifies the optional content type.
     * @returns {void} Nothing.
     */
    public loadPicture(data: Uint8Array, imageType?: ImageType): void {
        this.imageDataValue = copyBytes(data);
        if (imageType !== undefined) {
            this.imageTypeValue = assertImageType(imageType);
        }
    }
    /**
     * @returns {PictureWatermarkEffects} A copy of the image effects (grayscale, bilevel, title, crop).
     * @private
     */
    getEffects(): PictureWatermarkEffects {
        return {
            grayscale: this.effectsValue.grayscale,
            bilevel: this.effectsValue.bilevel,
            title: this.effectsValue.title,
            cropTop: this.effectsValue.cropTop,
            cropBottom: this.effectsValue.cropBottom,
            cropLeft: this.effectsValue.cropLeft,
            cropRight: this.effectsValue.cropRight,
            rotation: this.effectsValue.rotation
        };
    }
    /**
     * @param {PictureWatermarkEffects} effects - The effects to store (copied).
     * @returns {void} Nothing is returned.
     * @private
     */
    setEffects(effects: PictureWatermarkEffects): void {
        this.effectsValue = {
            grayscale: effects.grayscale,
            bilevel: effects.bilevel,
            title: effects.title,
            cropTop: effects.cropTop,
            cropBottom: effects.cropBottom,
            cropLeft: effects.cropLeft,
            cropRight: effects.cropRight,
            rotation: effects.rotation
        };
    }
    /**
     * @returns {WatermarkShapeResidual | undefined} The result.
     * @private
     */
    getParseResidual(): WatermarkShapeResidual | undefined {
        return this.parseResidualValue;
    }
    /**
     * @param {WatermarkShapeResidual | undefined} residual - The residual.
     * @returns {void} Nothing is returned.
     * @private
     */
    setParseResidual(residual: WatermarkShapeResidual | undefined): void {
        this.parseResidualValue = residual;
    }
    /** @inheritdoc */
    public clone(): PictureWatermark {
        const options: PictureWatermarkOptions = {
            scaling: this.scalingValue,
            washout: this.washoutValue
        };
        if (this.imageTypeValue !== undefined) {
            options.imageType = this.imageTypeValue;
        }
        if (this.widthValue !== undefined) {
            options.width = this.widthValue;
        }
        if (this.heightValue !== undefined) {
            options.height = this.heightValue;
        }
        // exactOptionalPropertyTypes: only pass imageData when present.
        const copy: PictureWatermark = this.imageDataValue === undefined
            ? new PictureWatermark(undefined, options)
            : new PictureWatermark(this.imageDataValue, options);
        copy.parseResidualValue = cloneResidual(this.parseResidualValue);
        copy.setEffects(this.effectsValue);
        this.copyPlacementTo(copy);
        return copy;
    }
}
