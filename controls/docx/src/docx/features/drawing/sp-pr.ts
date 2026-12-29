/**
 * `wps:spPr` fill/line/geometry codec.
 *
 * Schema cites (transitional `dml-main.xsd`; ECMA-376-1 §20.1):
 * - `CT_ShapeProperties` sequence: `a:xfrm`, `EG_Geometry` (`custGeom` |
 *   `prstGeom`), `EG_FillProperties`, `a:ln`, `EG_EffectProperties`, `scene3d`,
 *   `sp3d`, `extLst`
 * - `CT_PresetGeometry2D`: `@prst` (`ST_ShapeType`) + `a:avLst` child
 * - `CT_NoFillProperties` (empty); `CT_SolidColorFillProperties` (single
 *   `EG_ColorChoice` child — `a:srgbClr` here)
 * - `CT_LineProperties` sequence: `EG_LineFillProperties`, `EG_LineDashProperties`
 *   (`a:prstDash @val` `ST_PresetLineDashVal`), `EG_LineJoinProperties`,
 *   `a:headEnd`/`a:tailEnd` (`CT_LineEndProperties` `@type` `ST_LineEndType`);
 *   `@w` (`ST_LineWidth` EMU 0…20116800), `@cap` (`ST_LineCap`)
 * - `a:headEnd`/`a:tailEnd` arrow types are schema tokens (`ST_LineEndType`).
 *   ShapeRequirements Arrow Settings (begin/end type + size) maps to these;
 *   sizes (`sm|med|lg`) are residual-OK for MVP but the type enums are modeled.
 * - `wps:style` `lnRef`/`fillRef`/`effectRef`/`fontRef` — theme formatting is
 *   **residual**: getters return `undefined`/`'theme'` discriminant instead of
 *   inventing solid colors (GO: don't invent theme resolution).
 *
 * Unknown fill kinds (`gradFill`, `blipFill`, `pattFill`, `grpFill`) and effect
 * siblings (`effectLst`, `scene3d`, `sp3d`) stay residual — GO Q9 deferred.
 *
 * @packageDocumentation
 */
import { presetColorHex } from '../document/color';
import { Emus } from '../document/length';
import { enumValues } from '../../core/compat/object-compat';
import { DocxError } from '../../core/errors/docx-error';
import { OpenXmlAttribute, OpenXmlElement } from '../../core/xml/index';
import { isStShapeType } from './shape-types';
import { A_NS, WPG_NS, WPS_NS } from './host-codec';
import { OpenXmlChild } from '../../core/xml/model';
/**
 * DrawingML line preset dash (`ST_PresetLineDashVal` / `a:prstDash/@val`).
 *
 * Members are schema wire tokens. Prefer these constants over raw strings.
 *
 * @public
 */
/**
 * Specifies the dash style of a line.
 *
 * @public
 */
export enum LineDashing {
    /** Specifies the solid dashing. */
    Solid = 'solid',
    /** Specifies the dot dashing. */
    Dot = 'dot',
    /** Specifies the dash dashing. */
    Dash = 'dash',
    /** Specifies the large dash dashing. */
    LargeDash = 'lgDash',
    /** Specifies the dash dot dashing. */
    DashDot = 'dashDot',
    /** Specifies the large dash dot dashing. */
    LargeDashDot = 'lgDashDot',
    /** Specifies the large dash dot dot dashing. */
    LargeDashDotDot = 'lgDashDotDot',
    /** Specifies the system dash dashing. */
    SystemDash = 'sysDash',
    /** Specifies the system dot dashing. */
    SystemDot = 'sysDot',
    /** Specifies the system dash dot dashing. */
    SystemDashDot = 'sysDashDot',
    /** Specifies the system dash dot dot dashing. */
    SystemDashDotDot = 'sysDashDotDot',
    /** Specifies the unknown dashing. */
    Unknown = 'unknown'
}


/**
 * Closed set of public LineDashing values.
 *
 * @public
 */
export const LINE_DASHING_VALUES: ReadonlyArray<LineDashing> = enumValues<LineDashing>(LineDashing);

/**
 * Wire tokens for `a:prstDash/@val` (excludes model-only Unknown).
 *
 * @private
 */
const PRESET_LINE_DASH_WIRE_VALUES: ReadonlyArray<string> = LINE_DASHING_VALUES.filter(
    function (v: 'dash' | 'dot' | 'unknown' | 'solid' | 'lgDash' | 'dashDot' | 'lgDashDot' | 'lgDashDotDot' | 'sysDash' | 'sysDot' | 'sysDashDot' | 'sysDashDotDot'): boolean {
        return v !== LineDashing.Unknown;
    }
);

const LINE_DASHING_SET: ReadonlySet<string> = new Set(LINE_DASHING_VALUES);
const PRESET_LINE_DASH_WIRE_SET: ReadonlySet<string> = new Set(PRESET_LINE_DASH_WIRE_VALUES);

/**
 * Whether `value` is a public LineDashing token (including Unknown).
 *
 * @param {string} value - The value.
 * @returns {*} The result.
 * @private
 */
export function isLineDashing(value: string): value is LineDashing {
    return LINE_DASHING_SET.has(value);
}

/**
 * Whether `value` is a schema `ST_PresetLineDashVal` wire token.
 *
 * @param {string} value - The value.
 * @returns {boolean} The result.
 * @private
 */
function isPresetLineDashWire(value: string): boolean {
    return PRESET_LINE_DASH_WIRE_SET.has(value);
}

/**
 * Specifies how open line ends are capped.
 *
 * Prefer these constants over raw strings when setting line cap style.
 *
 * @public
 */
export enum LineCap {
    /**
     * Round cap at each open end of the stroke.
     *
     * @public
     */
    Round = 'rnd',
    /**
     * Square cap extending half the line width past each open end.
     *
     * @public
     */
    Square = 'sq',
    /**
     * Flat cap that ends exactly at the line endpoint.
     *
     * @public
     */
    Flat = 'flat'
}


/**
 * Closed set of `ST_LineCap` wire tokens.
 *
 * @public
 */
export const LINE_CAP_VALUES: ReadonlyArray<LineCap> = enumValues<LineCap>(LineCap);

/**
 * Specifies the arrowhead shape drawn at the beginning or end of a line
 *.
 *
 * Prefer these constants over raw strings when setting line end type.
 *
 * @public
 */
export enum LineEndType {
    /**
     * No arrowhead at the line end.
     *
     * @public
     */
    None = 'none',
    /**
     * Specifies a filled triangular arrowhead.
     *
     * @public
     */
    Triangle = 'triangle',
    /**
     * Specifies a stealth (indented) arrowhead.
     *
     * @public
     */
    Stealth = 'stealth',
    /**
     * Diamond-shaped line end marker.
     *
     * @public
     */
    Diamond = 'diamond',
    /**
     * Oval line end marker.
     *
     * @public
     */
    Oval = 'oval',
    /**
     * Specifies an open arrowhead.
     *
     * @public
     */
    Arrow = 'arrow'
}


/**
 * Closed set of `ST_LineEndType` wire tokens.
 *
 * @public
 */
export const LINE_END_TYPE_VALUES: ReadonlyArray<LineEndType> = enumValues<LineEndType>(LineEndType);

/**
 * DrawingML arrow end size tokens (`ST_LineEndWidth` / `ST_LineEndLength`).
 *
 * @public
 */
export const LINE_END_SIZE_VALUES: ReadonlyArray<'sm' | 'med' | 'lg'> = ['sm', 'med', 'lg'] as ReadonlyArray<'sm' | 'med' | 'lg'>;

/**
 * DrawingML arrow end size (`sm` | `med` | `lg`).
 *
 * @public
 */
export type LineEndSize = (typeof LINE_END_SIZE_VALUES)[number];

/**
 * Shape line fill kind discriminant.
 *
 * Members are model tokens (not a single XSD enum). Prefer these constants
 * over raw strings when authoring {@link ShapeLine}.
 *
 * @public
 */
export enum ShapeLineKind {
    /** Specifies the solid kind. */
    Solid = 'solid',
    /** Specifies the none kind. */
    None = 'none',
    /** Specifies the gradient kind (`a:ln/a:gradFill`); .NET `LineFormatType.Gradient`. */
    Gradient = 'gradient',
    /** Specifies the patterned kind (`a:ln/a:pattFill`); .NET `LineFormatType.Patterned`. */
    Patterned = 'patterned',
    /** Specifies the theme kind. */
    Theme = 'theme',
    /** Specifies the unknown kind. */
    Unknown = 'unknown'
}


const LINE_CAP_SET: ReadonlySet<string> = new Set(LINE_CAP_VALUES);
const LINE_END_TYPE_SET: ReadonlySet<string> = new Set(LINE_END_TYPE_VALUES);
const LINE_END_SIZE_SET: ReadonlySet<string> = new Set(LINE_END_SIZE_VALUES);
/** Schema max for `ST_LineWidth` (`ST_Coordinate32Unqualified` ≤ 20116800). */
const LINE_WIDTH_MAX_EMU: number = 20116800;

/**
 * Whether `value` is a schema `ST_LineCap` token.
 *
 * @param {string} value - The value.
 * @returns {*} The result.
 * @private
 */
export function isLineCap(value: string): value is LineCap {
    return LINE_CAP_SET.has(value);
}
/**
 * Whether `value` is a schema `ST_LineEndType` token.
 *
 * @param {string} value - The value.
 * @returns {*} The result.
 * @private
 */
export function isLineEndType(value: string): value is LineEndType {
    return LINE_END_TYPE_SET.has(value);
}
/**
 * Whether `value` is a schema `ST_LineEndWidth`/`ST_LineEndLength` token.
 *
 * @param {string} value - The value.
 * @returns {*} The result.
 * @private
 */
export function isLineEndSize(value: string): value is LineEndSize {
    return LINE_END_SIZE_SET.has(value);
}
/**
 * Represents the fill of a shape.
 *
 * Only solid and none fills can be set through {@link ShapeOptions.fill}.
 *
 * @public
 */
export type ShapeFill = {
    /**
     * Gets the kind of the fill. Always `solid` for a solid fill.
     */
    readonly kind: 'solid';
    readonly srgb: string;
    /**
     * DrawingML `a:alpha/@val` (0…100000 = 0%…100% opacity).
     * Omitted means fully opaque.
     *
     * @private
     */
    readonly alpha?: number | undefined;
    /**
     * Color transforms of the `a:srgbClr` (`a:shade`, `a:tint`, `a:lumMod`, `a:lumOff`), applied by `colorHex`.
     *
     * @private
     */
    readonly colorMods?: SchemeColorMods | undefined;
} | {
    readonly kind: 'none';
} | {
    readonly kind: 'theme';
    /** Theme color slot of the fill (`a:schemeClr/@val` of the fill or of `wps:style/a:fillRef`), when known. */
    readonly schemeColor?: string | undefined;
    /** Colour transforms of the scheme colour (`a:shade`, `a:tint`, `a:lumMod`, `a:lumOff`). */
    readonly colorMods?: SchemeColorMods | undefined;
} | {
    readonly kind: 'pattern';
    readonly preset: string | undefined;
    /** Foreground colour of the pattern (`a:fgClr`) as 6 lowercase hex digits, when it is an sRGB colour. */
    readonly foreground?: string | undefined;
    /** Background colour of the pattern (`a:bgClr`) as 6 lowercase hex digits, when it is an sRGB colour. */
    readonly background?: string | undefined;
    /**
     * The `a:pattFill` element as loaded. It is written back verbatim, so scheme colours and colour transforms
     * survive a round trip; without it the element is built from {@link preset}, {@link foreground} and {@link background}.
     *
     * @private
     */
    readonly source?: OpenXmlElement | undefined;
} | {
    /**
     * Gradient fill (`a:gradFill`). The loaded element is kept in {@link source} and written back verbatim,
     * so scheme colors and color transforms survive a round trip.
     */
    readonly kind: 'gradient';
    readonly gradient: GradientFillInfo;
    /**
     * The `a:gradFill` element as loaded; written back verbatim. Without it the element is built from {@link gradient}.
     *
     * @private
     */
    readonly source?: OpenXmlElement | undefined;
} | {
    /** Picture fill (`a:blipFill`). The loaded element is preserved and written back. */
    readonly kind: 'picture';
    /** The image and how it is laid out. */
    readonly picture: PictureFillInfo;
} | {
    /** Fill inherited from the parent group (`a:grpFill`). */
    readonly kind: 'group';
    /** The fill of `wps:style/a:fillRef`, used only when the parent group describes no fill. */
    readonly styleFill?: ShapeFill | undefined;
} | {
    readonly kind: 'unknown';
};
/**
 * Picture fill description (`a:blipFill`).
 *
 * @private
 */
export interface PictureFillInfo {
    /** Relationship id of the image (`a:blip/@r:embed`), when the image is embedded. */
    readonly relationshipId: string | undefined;
    /** Cropped part of the image in percent of its size (`a:srcRect`). */
    readonly crop: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number; };
    /** Whether the image is tiled (`a:tile`); otherwise it is stretched. */
    readonly tile: boolean;
}
/**
 * One stop of a gradient fill (`a:gs`).
 *
 * @private
 */
export interface GradientStopInfo {
    /** Position of the stop in percent, 0 to 100 (`a:gs/@pos`, 1000th of a percent on the wire). */
    readonly position: number;
    /** sRGB color of the stop as 6 lowercase hex digits, when the stop color is `a:srgbClr`. */
    readonly srgb: string | undefined;
    /** Theme color name of the stop (`a:schemeClr/@val`), when the stop color is a scheme color. */
    readonly schemeColor: string | undefined;
    /** Opacity percent 0 to 100 (100 = opaque; from `a:alpha`). */
    readonly opacity: number;
    /** Transforms of the stop color (`a:shade`, `a:tint`, `a:lumMod`, `a:lumOff`), when it has any. */
    readonly colorMods?: SchemeColorMods | undefined;
}
/**
 * Gradient fill description (`a:gradFill`).
 *
 * @private
 */
export interface GradientFillInfo {
    /** The stops in document order. */
    readonly stops: ReadonlyArray<GradientStopInfo>;
    /** Shape of the gradient: `linear` (`a:lin`) or a path gradient (`circle`, `rect`, `shape`; `a:path`). */
    readonly shade: 'linear' | 'circle' | 'rect' | 'shape' | undefined;
    /** Linear angle in degrees (`a:lin/@ang`, 60000th of a degree on the wire); 0 when absent. */
    readonly angle: number;
    /** Whether the angle scales with the shape (`a:lin/@scaled`). */
    readonly scaled: boolean;
    /** Whether the gradient rotates with the shape (`a:gradFill/@rotWithShape`). */
    readonly rotateWithShape: boolean;
}
/**
 * Colour transforms of a DrawingML scheme colour, in 1/1000 percent (100000 = 100%).
 *
 * @private
 */
export interface SchemeColorMods {
    readonly shade?: number | undefined;
    readonly tint?: number | undefined;
    readonly lumMod?: number | undefined;
    readonly lumOff?: number | undefined;
}
/**
 * Represents the outline of a shape.
 *
 * Only solid and none lines can be set through {@link ShapeOptions.line}.
 *
 * @public
 */
export interface ShapeLine {
    /**
     * Gets the kind of the line, such as solid or none.
     */
    readonly kind: ShapeLineKind;
    /**
     * Theme colour slot of the line (`a:ln/a:solidFill/a:schemeClr/@val`, or `wps:style/a:lnRef/a:schemeClr/@val`
     * when the line takes its colour from the shape style).
     *
     * @private
     */
    readonly schemeColor?: string | undefined;
    /**
     * Colour transforms of {@link schemeColor} (`a:shade`, `a:tint`, `a:lumMod`, `a:lumOff`).
     *
     * @private
     */
    readonly colorMods?: SchemeColorMods | undefined;
    /**
     * `a:ln/@w` width in EMU (`ST_LineWidth`, 0…20116800).
     *
     * @private
     */
    readonly widthEmu: Emus | undefined;
    /**
     * Gets the srgb color.
     */
    readonly srgbColor: string | undefined;
    /**
     * DrawingML `a:alpha/@val` under line solid fill (0…100000 opacity).
     *
     * @private
     */
    readonly alpha: number | undefined;
    /**
     * Gets the dash pattern of the line.
     */
    readonly dash: LineDashing | undefined;
    /**
     * Gets the cap style at the ends of the line.
     */
    readonly cap: LineCap | undefined;
    /**
     * Gets the begin arrow type.
     */
    readonly beginArrowType: LineEndType | undefined;
    /**
     * Gets the begin arrow size.
     */
    readonly beginArrowSize: LineEndSize | undefined;
    /**
     * Gets the end arrow type.
     */
    readonly endArrowType: LineEndType | undefined;
    /**
     * Gets the end arrow size.
     */
    readonly endArrowSize: LineEndSize | undefined;
    /**
     * Gradient of a gradient line (`a:ln/a:gradFill`); set when {@link kind} is `gradient`.
     *
     * @private
     */
    readonly gradient?: GradientFillInfo | undefined;
    /**
     * Preset pattern of a patterned line (`a:ln/a:pattFill/@prst`); set when {@link kind} is `patterned`.
     *
     * @private
     */
    readonly pattern?: string | undefined;
    /**
     * Pattern foreground colour (`a:fgClr`) as 6 lowercase hex digits.
     *
     * @private
     */
    readonly patternForeground?: string | undefined;
    /**
     * Pattern background colour (`a:bgClr`) as 6 lowercase hex digits.
     *
     * @private
     */
    readonly patternBackground?: string | undefined;
    /**
     * The `a:gradFill` / `a:pattFill` element of the line as loaded; written back verbatim.
     *
     * @private
     */
    readonly fillSource?: OpenXmlElement | undefined;
    /**
     * True when residual line markup is present (`a:custDash`, unmodeled join, …)
     * and the line is not fully represented by the typed fields.
     *
     * @private
     */
    readonly residual: boolean;
}
/**
 * Geometry + fill + line state read from `wps:spPr`.
 *
 * @private
 */
export interface ShapePropertiesState {
    /** `a:prstGeom/@prst` (validated ST_ShapeType); `custGeom` reads `undefined`. */
    readonly presetGeometry: string | undefined;
    readonly useCustomGeometry: boolean;
    readonly fill: ShapeFill | undefined;
    readonly line: ShapeLine | undefined;
    /** Theme formatting present (`wps:style` sibling). */
    readonly hasThemeStyle: boolean;
}
function elementChildren(el: OpenXmlElement): ReadonlyArray<OpenXmlElement> {
    return el.children.filter((c: OpenXmlChild): c is OpenXmlElement => c.kind === 'element');
}
function isElement(el: OpenXmlElement, namespaceUri: string, localName: string): boolean {
    return el.namespaceUri === namespaceUri && el.localName === localName;
}
/**
 * Shallow child lookup under `root` (direct element children only).
 * Use for children of a known `wps:spPr` or `a:ln` parent.
 *
 * @param {OpenXmlElement} root - The root.
 * @param {string} namespaceUri - The namespace uri.
 * @param {string} localName - The local name.
 * @returns {OpenXmlElement | undefined} The result.
 * @private
 */
export function findSpPrElement(root: OpenXmlElement, namespaceUri: string, localName: string): OpenXmlElement | undefined {
    for (const child of elementChildren(root)) {
        if (isElement(child, namespaceUri, localName)) {
            return child;
        }
    }
    return undefined;
}
/**
 * Deep first-match walker under `root` (including `root` itself).
 * Local to this module so residual dual-AC hosts can be searched without a
 * circular import on host-codec `findFirstElement`.
 *
 * @param {OpenXmlElement} root - Specifies the root.
 * @param {string} namespaceUri - Specifies the namespace uri.
 * @param {string} localName - Specifies the local name.
 * @returns {OpenXmlElement | undefined} Returns the result.
 */
function findDeepElement(root: OpenXmlElement, namespaceUri: string, localName: string): OpenXmlElement | undefined {
    if (isElement(root, namespaceUri, localName)) {
        return root;
    }
    for (const child of elementChildren(root)) {
        const found: OpenXmlElement = findDeepElement(child, namespaceUri, localName);
        if (found !== undefined) {
            return found;
        }
    }
    return undefined;
}
/** Basic `a:prstClr` names (ST_PresetColorVal) and the `a:sysClr` names that have a fixed value. */
const PRESET_COLORS: { [name: string]: string } = {
    black: '000000', white: 'ffffff', red: 'ff0000', lime: '00ff00', blue: '0000ff', yellow: 'ffff00', cyan: '00ffff',
    aqua: '00ffff', magenta: 'ff00ff', fuchsia: 'ff00ff', gray: '808080', grey: '808080', silver: 'c0c0c0', maroon: '800000',
    olive: '808000', green: '008000', purple: '800080', teal: '008080', navy: '000080', orange: 'ffa500', brown: 'a52a2a',
    pink: 'ffc0cb', gold: 'ffd700', darkGray: 'a9a9a9', darkGrey: 'a9a9a9', lightGray: 'd3d3d3', lightGrey: 'd3d3d3',
    dkGray: 'a9a9a9', dkGrey: 'a9a9a9', ltGray: 'd3d3d3', ltGrey: 'd3d3d3', dimGray: '696969', dimGrey: '696969',
    windowText: '000000', window: 'ffffff', menuText: '000000', menu: 'ffffff', btnFace: 'f0f0f0', btnText: '000000'
};
/**
 * Resolve `a:sysClr` (its `lastClr` when present, else the fixed system name) or `a:prstClr` below a solid fill.
 *
 * @param {OpenXmlElement} parent - The solid fill (or line fill) element.
 * @returns {string | undefined} Six lowercase hex digits, or `undefined` when neither element is present or the name is not known.
 * @private
 */
function solidFillSystemOrPresetColor(parent: OpenXmlElement): string | undefined {
    const attr: (el: OpenXmlElement, name: string) => string | undefined = (el: OpenXmlElement, name: string): string | undefined => {
        const found: OpenXmlAttribute = el.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === '' && a.localName === name);
        return found === undefined ? undefined : found.value;
    };
    const sys: OpenXmlElement = findSpPrElement(parent, A_NS, 'sysClr');
    if (sys !== undefined) {
        const last: string | undefined = attr(sys, 'lastClr');
        if (last !== undefined && /^[0-9a-fA-F]{6}$/.test(last)) {
            return last.toLowerCase();
        }
        const name: string | undefined = attr(sys, 'val');
        return presetColorByName(name);
    }
    const preset: OpenXmlElement = findSpPrElement(parent, A_NS, 'prstClr');
    if (preset !== undefined) {
        const name: string | undefined = attr(preset, 'val');
        return presetColorByName(name);
    }
    return undefined;
}
function presetColorByName(name: string | undefined): string | undefined {
    const entry: [string, string] | undefined = Object.keys(PRESET_COLORS)
        .map((key: string): [string, string] => [key, PRESET_COLORS[key]]) // eslint-disable-line security/detect-object-injection
        .find((pair: [string, string]): boolean => pair[0] === name);
    return entry === undefined ? undefined : entry[1];
}
/** s:ST_HexColorRGB — six hex digits. */
const HEX6: RegExp = /^[0-9a-fA-F]{6}$/;
/**
 * The `a:srgbClr` or `a:prstClr` child of a colour parent. Both name a fixed colour, so both are read as an sRGB colour.
 *
 * @param {OpenXmlElement} parent - The parent.
 * @returns {OpenXmlElement | undefined} The colour element.
 * @private
 */
function fixedColorElement(parent: OpenXmlElement): OpenXmlElement | undefined {
    const srgb: OpenXmlElement = findSpPrElement(parent, A_NS, 'srgbClr');
    return srgb !== undefined ? srgb : findSpPrElement(parent, A_NS, 'prstClr');
}
/**
 * Read the sRGB color from a `CT_SolidColorFillProperties` (or `a:ln` fill).
 * Only `a:srgbClr` and `a:prstClr` are typed; other `EG_ColorChoice` members read as
 * theme-ish `undefined` so the typed surface never invents values.
 *
 * @param {OpenXmlElement} parent - The parent.
 * @returns {string | undefined} The result.
 * @private
 */
export function solidFillSrgb(parent: OpenXmlElement): string | undefined {
    let ts330: any;
    const srgb: OpenXmlElement = findSpPrElement(parent, A_NS, 'srgbClr');
    if (srgb === undefined) {
        return solidFillSystemOrPresetColor(parent);
    }
    const val: string = ((ts330 = srgb.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === '' && a.localName === 'val')), ts330 == null ? undefined : ts330.value);
    return val !== undefined && HEX6.test(val) ? val.toLowerCase() : undefined;
}
/**
 * Read DrawingML `a:alpha/@val` under a solid-fill parent (0…100000 opacity units).
 *
 * @param {OpenXmlElement} parent - The parent.
 * @returns {number | undefined} The result.
 * @private
 */
export function solidFillAlpha(parent: OpenXmlElement): number | undefined {
    let ts33a: any;
    const srgb: OpenXmlElement = fixedColorElement(parent);
    if (srgb === undefined) {
        return undefined;
    }
    const alpha: OpenXmlElement = findSpPrElement(srgb, A_NS, 'alpha');
    if (alpha === undefined) {
        return undefined;
    }
    const raw: string = ((ts33a = alpha.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === '' && a.localName === 'val')), ts33a == null ? undefined : ts33a.value);
    if (raw === undefined || !/^\d+$/.test(raw)) {
        return undefined;
    }
    const n: number = Number.parseInt(raw, 10);
    return n >= 0 && n <= 100000 ? n : undefined;
}
/**
 * Convert public transparency percent (0–100) to DrawingML alpha (0–100000 opacity).
 *
 * @param {number} transparency - The transparency.
 * @returns {number} The result.
 * @private
 */
export function transparencyToAlpha(transparency: number): number {
    const t: number = Math.max(0, Math.min(100, transparency));
    return Math.round((100 - t) * 1000);
}
/**
 * Convert DrawingML alpha (0–100000 opacity) to public transparency percent (0–100).
 *
 * @param {number | undefined} alpha - The alpha.
 * @returns {number} The result.
 * @private
 */
export function alphaToTransparency(alpha: number | undefined): number {
    if (alpha === undefined) {
        return 0;
    }
    const a: number = Math.max(0, Math.min(100000, alpha));
    return Math.round(100 - a / 1000);
}
/**
 * Read `wps:spPr` geometry/fill/line MVP state.
 *
 * Residual hosts are dual MC AlternateContent trees (`w:drawing` /
 * `mc:AlternateContent` / `mc:Choice` / `wp:anchor` / `a:graphic` /
 * `wps:wsp`), so `wps:spPr` and sibling `wps:style` are located with a deep
 * walk. Children of the found `spPr` stay shallow.
 *
 * Cites: `CT_ShapeProperties` sequence + `EG_FillProperties`/`CT_LineProperties`
 * (dml-main.xsd); `wps:style` residual theme formatting (CT_ShapeStyle).
 *
 * @param {OpenXmlElement} residual - The residual.
 * @param {Function} themeLineWidth - Optional lookup of `a:lnStyleLst/a:ln@w` of the document theme by `a:lnRef@idx`;
 * when it yields no value, the Office 2013 table is used.
 * @returns {ShapePropertiesState} The result.
 * @private
 */
export function readShapePropertiesState(
    residual: OpenXmlElement,
    themeLineWidth?: (idx: number) => number | undefined
): ShapePropertiesState {
    const lnRefWidth: (idx: string) => Emus | undefined = (idx: string): Emus | undefined => {
        const fromTheme: number | undefined = themeLineWidth === undefined ? undefined : themeLineWidth(Number(idx));
        if (fromTheme !== undefined) {
            return fromTheme as Emus;
        }
        return Object.prototype.hasOwnProperty.call(LN_REF_WIDTH_EMU, idx) ? (LN_REF_WIDTH_EMU[idx as string] as Emus) : undefined;
    };
    let ts331: any;
    // A group carries its own fill and line in `wpg:grpSpPr` (same property groups as `wps:spPr`), which comes
    // before its children in document order; a shape carries them in `wps:spPr`. Whichever comes first is the host's own.
    const spPr: OpenXmlElement = findFirstOwnProperties(residual);
    if (spPr === undefined) {
        return {
            presetGeometry: undefined,
            useCustomGeometry: false,
            fill: undefined,
            line: undefined,
            hasThemeStyle: false
        };
    }
    const prstGeom: OpenXmlElement = findSpPrElement(spPr, A_NS, 'prstGeom');
    const custGeom: OpenXmlElement = findSpPrElement(spPr, A_NS, 'custGeom');
    const prstRaw: string = prstGeom !== undefined
        ? (((ts331 = prstGeom.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === '' && a.localName === 'prst')), ts331 == null ? undefined : ts331.value))
        : undefined;
    const presetGeometry: string = prstRaw !== undefined && isStShapeType(prstRaw) ? prstRaw : undefined;
    let fill: ShapeFill = parseFill(spPr);
    let line: ShapeLine = parseLine(spPr, findSpPrElement(spPr, A_NS, 'ln'));
    const styleElement: OpenXmlElement = spPr.namespaceUri === WPG_NS ? undefined : findDeepElement(residual, WPS_NS, 'style');
    const lnRef: OpenXmlElement = styleElement === undefined ? undefined : findSpPrElement(styleElement, A_NS, 'lnRef');
    if (lnRef !== undefined && line.kind === ShapeLineKind.Solid && line.widthEmu === undefined) {
        // Explicit line colour without `a:ln/@w`: the width still comes from `wps:style/a:lnRef@idx`.
        const refIdx: string = attrOf(lnRef, 'idx');
        const refWidth: Emus | undefined = refIdx === undefined ? undefined : lnRefWidth(refIdx);
        if (refWidth !== undefined) {
            line = { ...line, widthEmu: refWidth };
        }
    }
    if (lnRef !== undefined && line.kind === ShapeLineKind.Theme && line.srgbColor === undefined && line.schemeColor === undefined) {
        // No explicit line colour: the line inherits colour and width from `wps:style/a:lnRef` (idx 0 means no line).
        const idx: string = attrOf(lnRef, 'idx');
        const refScheme: { name: string; mods: SchemeColorMods | undefined } = readSchemeColor(lnRef);
        if (idx === '0') {
            line = { ...line, kind: ShapeLineKind.None };
        } else if (idx !== undefined) {
            line = {
                ...line,
                schemeColor: refScheme === undefined ? undefined : refScheme.name,
                colorMods: refScheme === undefined ? undefined : refScheme.mods,
                widthEmu: line.widthEmu !== undefined ? line.widthEmu : lnRefWidth(idx)
            };
        }
    }
    const hasThemeStyle: boolean = styleElement !== undefined;
    if ((fill === undefined || fill.kind === 'group') && styleElement !== undefined) {
        // No explicit fill: the shape inherits the fill of `wps:style/a:fillRef` (idx 0 means no fill).
        // For `a:grpFill` the style fill is kept only as the fall back for a group that describes no fill, as DocIO does.
        const isGroupFill: boolean = fill !== undefined;
        let styleFill: ShapeFill | undefined;
        const fillRef: OpenXmlElement = findSpPrElement(styleElement, A_NS, 'fillRef');
        if (fillRef !== undefined) {
            const idx: string = attrOf(fillRef, 'idx');
            const scheme: OpenXmlElement = findSpPrElement(fillRef, A_NS, 'schemeClr');
            const srgbRef: string = solidFillSrgb(fillRef);
            if (idx !== undefined && idx !== '0') {
                const schemeRef: { name: string; mods: SchemeColorMods | undefined } =
                    scheme === undefined ? undefined : readSchemeColor(fillRef);
                styleFill = srgbRef !== undefined
                    ? { kind: 'solid', srgb: srgbRef }
                    : (schemeRef === undefined ? { kind: 'theme' } : { kind: 'theme', schemeColor: schemeRef.name, colorMods: schemeRef.mods });
            } else if (idx === '0') {
                styleFill = { kind: 'none' };
            }
        }
        if (styleFill !== undefined) {
            fill = isGroupFill ? { kind: 'group', styleFill: styleFill } : styleFill;
        }
    }
    return {
        presetGeometry,
        useCustomGeometry: prstGeom === undefined && custGeom !== undefined,
        fill,
        line,
        hasThemeStyle
    };
}
/**
 * The shape properties element of the host itself: `wps:spPr` for a shape, `wpg:grpSpPr` for a group. Both precede
 * the host's children, so the first one in document order is the host's own and never a child's.
 *
 * @param {OpenXmlElement} root - The host residual.
 * @returns {OpenXmlElement | undefined} The properties element.
 * @private
 */
function findFirstOwnProperties(root: OpenXmlElement): OpenXmlElement | undefined {
    if ((root.namespaceUri === WPS_NS && root.localName === 'spPr') || (root.namespaceUri === WPG_NS && root.localName === 'grpSpPr')) {
        return root;
    }
    for (const child of elementChildren(root)) {
        const found: OpenXmlElement = findFirstOwnProperties(child);
        if (found !== undefined) {
            return found;
        }
    }
    return undefined;
}
function parseFill(spPr: OpenXmlElement): ShapeFill | undefined {
    let ts332: any;
    if (findSpPrElement(spPr, A_NS, 'noFill') !== undefined) {
        return { kind: 'none' };
    }
    const solid: OpenXmlElement = findSpPrElement(spPr, A_NS, 'solidFill');
    if (solid !== undefined) {
        const srgb: string = solidFillSrgb(solid);
        if (srgb === undefined) {
            const schemeFill: { name: string; mods: SchemeColorMods | undefined } = readSchemeColor(solid);
            return schemeFill === undefined ? { kind: 'theme' } : { kind: 'theme', schemeColor: schemeFill.name, colorMods: schemeFill.mods };
        }
        const alpha: number = solidFillAlpha(solid);
        const srgbMods: SchemeColorMods | undefined = solidFillSrgbMods(solid);
        return {
            kind: 'solid',
            srgb,
            ...(alpha !== undefined ? { alpha } : {}),
            ...(srgbMods !== undefined ? { colorMods: srgbMods } : {})
        };
    }
    if (findSpPrElement(spPr, A_NS, 'pattFill') !== undefined) {
        const patt: OpenXmlElement = findSpPrElement(spPr, A_NS, 'pattFill');
        const prst: string = patt !== undefined
            ? (((ts332 = patt.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === '' && a.localName === 'prst')), ts332 == null ? undefined : ts332.value))
            : undefined;
        const pattColors: { foreground: string | undefined; background: string | undefined; } = readPatternColors(patt);
        return { kind: 'pattern', preset: prst, foreground: pattColors.foreground, background: pattColors.background, source: patt };
    }
    const grad: OpenXmlElement = findSpPrElement(spPr, A_NS, 'gradFill');
    if (grad !== undefined) {
        return { kind: 'gradient', gradient: parseGradientFill(grad), source: grad };
    }
    const blipFill: OpenXmlElement = findSpPrElement(spPr, A_NS, 'blipFill');
    if (blipFill !== undefined) {
        return { kind: 'picture', picture: parsePictureFill(blipFill) };
    }
    if (findSpPrElement(spPr, A_NS, 'grpFill') !== undefined) {
        return { kind: 'group' };
    }
    return undefined;
}
function parsePictureFill(blipFill: OpenXmlElement): PictureFillInfo {
    const blip: OpenXmlElement | undefined = findSpPrElement(blipFill, A_NS, 'blip');
    const embed: OpenXmlAttribute | undefined = blip === undefined ? undefined
        : blip.attributes.filter((a: OpenXmlAttribute) => a.localName === 'embed')[0];
    const srcRect: OpenXmlElement | undefined = findSpPrElement(blipFill, A_NS, 'srcRect');
    const side: (name: string) => number = (name: string): number => {
        const value: number = srcRect === undefined ? 0 : Number(attrOf(srcRect, name) || 0);
        return isFinite(value) ? value / 1000 : 0;
    };
    return {
        relationshipId: embed === undefined ? undefined : embed.value,
        crop: { left: side('l'), top: side('t'), right: side('r'), bottom: side('b') },
        tile: findSpPrElement(blipFill, A_NS, 'tile') !== undefined
    };
}
function attrOf(el: OpenXmlElement, name: string): string | undefined {
    const found: OpenXmlAttribute = el.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === '' && a.localName === name);
    return found === undefined ? undefined : found.value;
}
function onOffAttr(value: string | undefined): boolean {
    return value === '1' || value === 'true';
}
/**
 * Parse an `a:gradFill` element.
 *
 * @param {OpenXmlElement} grad - The `a:gradFill` element.
 * @returns {GradientFillInfo} The gradient description.
 * @private
 */
export function parseGradientFill(grad: OpenXmlElement): GradientFillInfo {
    const stops: GradientStopInfo[] = [];
    const gsLst: OpenXmlElement = findSpPrElement(grad, A_NS, 'gsLst');
    if (gsLst !== undefined) {
        for (const gs of elementChildren(gsLst)) {
            if (!isElement(gs, A_NS, 'gs')) {
                continue;
            }
            const posRaw: string = attrOf(gs, 'pos');
            const pos: number = posRaw !== undefined && /^-?\d+$/.test(posRaw) ? Number.parseInt(posRaw, 10) / 1000 : 0;
            const scheme: OpenXmlElement = findSpPrElement(gs, A_NS, 'schemeClr');
            const alpha: number = solidFillAlpha(gs);
            const schemeAlphaEl: OpenXmlElement = scheme === undefined ? undefined : findSpPrElement(scheme, A_NS, 'alpha');
            const schemeAlphaRaw: string = schemeAlphaEl === undefined ? undefined : attrOf(schemeAlphaEl, 'val');
            const schemeAlpha: number = schemeAlphaRaw !== undefined && /^\d+$/.test(schemeAlphaRaw)
                ? Number.parseInt(schemeAlphaRaw, 10) : undefined;
            const opacityUnits: number = alpha !== undefined ? alpha : schemeAlpha;
            const colorMods: SchemeColorMods | undefined = scheme === undefined ? solidFillSrgbMods(gs) : readColorMods(scheme);
            stops.push({
                position: Math.max(0, Math.min(100, pos)),
                srgb: solidFillSrgb(gs),
                schemeColor: scheme === undefined ? undefined : attrOf(scheme, 'val'),
                opacity: opacityUnits === undefined ? 100 : Math.max(0, Math.min(100, opacityUnits / 1000)),
                ...(colorMods === undefined ? {} : { colorMods })
            });
        }
    }
    const lin: OpenXmlElement = findSpPrElement(grad, A_NS, 'lin');
    const path: OpenXmlElement = findSpPrElement(grad, A_NS, 'path');
    let shade: GradientFillInfo['shade'];
    let angle: number = 0;
    let scaled: boolean = false;
    if (lin !== undefined) {
        shade = 'linear';
        const angRaw: string = attrOf(lin, 'ang');
        angle = angRaw !== undefined && /^-?\d+$/.test(angRaw) ? Number.parseInt(angRaw, 10) / 60000 : 0;
        scaled = onOffAttr(attrOf(lin, 'scaled'));
    } else if (path !== undefined) {
        const pathRaw: string = attrOf(path, 'path');
        shade = pathRaw === 'circle' || pathRaw === 'rect' || pathRaw === 'shape' ? pathRaw : undefined;
    }
    return { stops, shade, angle, scaled, rotateWithShape: onOffAttr(attrOf(grad, 'rotWithShape')) };
}
function parseLineEnd(parent: OpenXmlElement, localName: 'headEnd' | 'tailEnd'): {
    readonly type: LineEndType | undefined;
    readonly size: LineEndSize | undefined;
} {
    let ts333: any; let ts334: any;
    const el: OpenXmlElement = findSpPrElement(parent, A_NS, localName);
    if (el === undefined) {
        return { type: undefined, size: undefined };
    }
    const typeRaw: string = ((ts333 = el.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === '' && a.localName === 'type')), ts333 == null ? undefined : ts333.value);
    const sizeRaw: string = ((ts334 = el.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === '' && a.localName === 'w')), ts334 == null ? undefined : ts334.value);
    return {
        type: typeRaw !== undefined && isLineEndType(typeRaw) ? typeRaw : undefined,
        size: sizeRaw !== undefined && isLineEndSize(sizeRaw) ? sizeRaw : undefined
    };
}

/**
 * Reads the `a:schemeClr` child of a colour parent (`a:solidFill`, `a:lnRef`, `a:fillRef`): its name and transforms.
 *
 * @param {OpenXmlElement} parent - The parent.
 * @returns {{ name: string, mods: SchemeColorMods } | undefined} The scheme colour, when the parent has one.
 * @private
 */
export function readSchemeColor(parent: OpenXmlElement): { name: string; mods: SchemeColorMods | undefined } | undefined {
    const scheme: OpenXmlElement = findSpPrElement(parent, A_NS, 'schemeClr');
    const name: string = scheme === undefined ? undefined : attrOf(scheme, 'val');
    if (name === undefined) {
        return undefined;
    }
    return { name, mods: readColorMods(scheme) };
}
/**
 * Read the `a:shade`, `a:tint`, `a:lumMod` and `a:lumOff` transforms of a color element (`a:schemeClr` or `a:srgbClr`).
 *
 * @param {OpenXmlElement} color - The color element.
 * @returns {SchemeColorMods | undefined} The transforms, or undefined when the color has none.
 * @private
 */
function readColorMods(color: OpenXmlElement): SchemeColorMods | undefined {
    const mods: { [key: string]: number } = {};
    for (const key of ['shade', 'tint', 'lumMod', 'lumOff']) {
        const el: OpenXmlElement = findSpPrElement(color, A_NS, key);
        const raw: string = el === undefined ? undefined : attrOf(el, 'val');
        if (raw !== undefined && /^-?\d+$/.test(raw)) {
            mods[key as string] = Number.parseInt(raw, 10);
        }
    }
    return Object.keys(mods).length === 0 ? undefined : (mods as SchemeColorMods);
}
/**
 * Read the color transforms of the `a:srgbClr` or `a:prstClr` under a solid-fill parent.
 *
 * @param {OpenXmlElement} parent - The parent.
 * @returns {SchemeColorMods | undefined} The transforms, or undefined when there is no `a:srgbClr` or no transform.
 * @private
 */
export function solidFillSrgbMods(parent: OpenXmlElement): SchemeColorMods | undefined {
    const color: OpenXmlElement = fixedColorElement(parent);
    return color === undefined ? undefined : readColorMods(color);
}
function toLinear(channel: number): number {
    const c: number = channel / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function fromLinear(value: number): number {
    const c: number = value <= 0.0031308 ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - 0.055;
    return Math.max(0, Math.min(255, Math.round(c * 255)));
}
/**
 * Applies the `a:shade`, `a:tint`, `a:lumMod` and `a:lumOff` transforms to a 6-digit hex colour.
 *
 * @param {string} hex - The colour as 6 hex digits.
 * @param {SchemeColorMods | undefined} mods - The transforms.
 * @returns {string} The transformed colour as 6 lowercase hex digits.
 * @private
 */
export function applySchemeColorMods(hex: string, mods: SchemeColorMods | undefined): string {
    if (mods === undefined || !HEX6.test(hex)) {
        return hex;
    }
    let rgb: number[] = [0, 2, 4].map((i: number) => Number.parseInt(hex.substr(i, 2), 16));
    if (mods.lumMod !== undefined || mods.lumOff !== undefined) {
        const r: number = rgb[0] / 255; const g: number = rgb[1] / 255; const b: number = rgb[2] / 255;
        const max: number = Math.max(r, g, b); const min: number = Math.min(r, g, b);
        let h: number = 0; let sat: number = 0; let l: number = (max + min) / 2;
        if (max !== min) {
            const d: number = max - min;
            sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            h = max === r ? (g - b) / d + (g < b ? 6 : 0) : (max === g ? (b - r) / d + 2 : (r - g) / d + 4);
            h /= 6;
        }
        const lumMod: number = mods.lumMod === undefined ? 1 : mods.lumMod / 100000;
        const lumOff: number = mods.lumOff === undefined ? 0 : mods.lumOff / 100000;
        l = Math.max(0, Math.min(1, l * lumMod + lumOff));
        const hue: (p: number, q: number, t: number) => number = (p: number, q: number, t: number): number => {
            const u: number = t < 0 ? t + 1 : (t > 1 ? t - 1 : t);
            return u < 1 / 6 ? p + (q - p) * 6 * u : (u < 1 / 2 ? q : (u < 2 / 3 ? p + (q - p) * (2 / 3 - u) * 6 : p));
        };
        if (sat === 0) {
            rgb = [l, l, l].map((v: number) => Math.round(v * 255));
        } else {
            const q: number = l < 0.5 ? l * (1 + sat) : l + sat - l * sat;
            const p: number = 2 * l - q;
            rgb = [hue(p, q, h + 1 / 3), hue(p, q, h), hue(p, q, h - 1 / 3)].map((v: number) => Math.round(v * 255));
        }
    }
    if (mods.shade !== undefined) {
        rgb = rgb.map((c: number) => fromLinear(toLinear(c) * mods.shade / 100000));
    }
    if (mods.tint !== undefined) {
        rgb = rgb.map((c: number) => fromLinear(1 - (1 - toLinear(c)) * mods.tint / 100000));
    }
    return rgb.map((c: number) => ('0' + c.toString(16)).slice(-2)).join('');
}
/** Line width in EMU of `wps:style/a:lnRef@idx` in the Office 2013 and later theme; used only when the document theme has no `a:lnStyleLst` entry. */
const LN_REF_WIDTH_EMU: { [idx: string]: number } = { '1': 6350, '2': 12700, '3': 19050 };
function parseLine(spPr: OpenXmlElement, lnElement: OpenXmlElement | undefined): ShapeLine {
    let ts335: any; let ts336: any; let ts337: any;
    if (lnElement === undefined) {
        // Absent a:ln: line formatting is inherited from wps:style lnRef (theme) —
        // never invent a solid color.
        return {
            kind: ShapeLineKind.Theme,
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
    // noFill inside a:ln == no line (EG_LineFillProperties choice).
    const lnNoFill: boolean = findSpPrElement(lnElement, A_NS, 'noFill') !== undefined;
    const lnSolid: OpenXmlElement = findSpPrElement(lnElement, A_NS, 'solidFill');
    const lnGrad: OpenXmlElement = lnSolid === undefined && !lnNoFill ? findSpPrElement(lnElement, A_NS, 'gradFill') : undefined;
    const lnPatt: OpenXmlElement = lnSolid === undefined && !lnNoFill && lnGrad === undefined ? findSpPrElement(lnElement, A_NS, 'pattFill') : undefined;
    const kind: ShapeLine['kind'] = lnSolid !== undefined ? ShapeLineKind.Solid
        : (lnGrad !== undefined ? ShapeLineKind.Gradient : (lnPatt !== undefined ? ShapeLineKind.Patterned : ShapeLineKind.Theme));
    const lnPattColors: { foreground: string | undefined; background: string | undefined; } = lnPatt === undefined
        ? { foreground: undefined, background: undefined } : readPatternColors(lnPatt);
    const widthRaw: string = ((ts335 = lnElement.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === '' && a.localName === 'w')), ts335 == null ? undefined : ts335.value);
    const widthEmu: Emus = widthRaw !== undefined && /^\d+$/.test(widthRaw)
        ? (Number.parseInt(widthRaw, 10) as Emus)
        : undefined;
    const capRaw: string = ((ts336 = lnElement.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === '' && a.localName === 'cap')), ts336 == null ? undefined : ts336.value);
    const dashEl: OpenXmlElement = findSpPrElement(lnElement, A_NS, 'prstDash');
    const dashRaw: string = dashEl !== undefined
        ? ((ts337 = dashEl.attributes.find((a: OpenXmlAttribute) => a.namespaceUri === '' && a.localName === 'val')), ts337 == null ? undefined : ts337.value) : undefined;
    const head: { readonly type: LineEndType; readonly size: LineEndSize; } = parseLineEnd(lnElement, 'headEnd');
    const tail: { readonly type: LineEndType; readonly size: LineEndSize; } = parseLineEnd(lnElement, 'tailEnd');
    const residual: boolean = findSpPrElement(lnElement, A_NS, 'custDash') !== undefined ||
        findSpPrElement(lnElement, A_NS, 'round') !== undefined ||
        findSpPrElement(lnElement, A_NS, 'bevel') !== undefined ||
        findSpPrElement(lnElement, A_NS, 'miter') !== undefined ||
        (dashEl !== undefined && dashRaw !== undefined && !isPresetLineDashWire(dashRaw));
    const lnScheme: { name: string; mods: SchemeColorMods | undefined } = lnSolid !== undefined && solidFillSrgb(lnSolid) === undefined
        ? readSchemeColor(lnSolid) : undefined;
    return {
        kind: lnNoFill ? ShapeLineKind.None : kind,
        schemeColor: lnScheme === undefined ? undefined : lnScheme.name,
        colorMods: lnScheme !== undefined ? lnScheme.mods : (lnSolid !== undefined ? solidFillSrgbMods(lnSolid) : undefined),
        widthEmu,
        srgbColor: lnSolid !== undefined ? solidFillSrgb(lnSolid) : undefined,
        alpha: lnSolid !== undefined ? solidFillAlpha(lnSolid) : undefined,
        dash: dashRaw !== undefined && isPresetLineDashWire(dashRaw) ? (dashRaw as LineDashing) : undefined,
        cap: capRaw !== undefined && isLineCap(capRaw) ? capRaw : undefined,
        beginArrowType: head.type,
        beginArrowSize: head.size,
        endArrowType: tail.type,
        endArrowSize: tail.size,
        ...(lnGrad !== undefined ? { gradient: parseGradientFill(lnGrad), fillSource: lnGrad } : {}),
        ...(lnPatt !== undefined ? {
            pattern: attrOf(lnPatt, 'prst'),
            patternForeground: lnPattColors.foreground,
            patternBackground: lnPattColors.background,
            fillSource: lnPatt
        } : {}),
        residual
    };
}
/**
 * Reads the `a:fgClr` / `a:bgClr` sRGB colours of an `a:pattFill`.
 *
 * @param {OpenXmlElement} patt - The `a:pattFill` element.
 * @returns {Object} The foreground and background as 6 lowercase hex digits, when they are sRGB colours.
 * @private
 */
function readPatternColors(patt: OpenXmlElement): { foreground: string | undefined; background: string | undefined; } {
    const fg: OpenXmlElement = findSpPrElement(patt, A_NS, 'fgClr');
    const bg: OpenXmlElement = findSpPrElement(patt, A_NS, 'bgClr');
    return {
        foreground: fg === undefined ? undefined : solidFillSrgb(fg),
        background: bg === undefined ? undefined : solidFillSrgb(bg)
    };
}
function buildSrgbClr(val: string, alpha?: number | undefined): OpenXmlElement {
    const children: OpenXmlElement[] = [];
    if (alpha !== undefined && alpha >= 0 && alpha < 100000) {
        children.push({
            kind: 'element',
            namespaceUri: A_NS,
            localName: 'alpha',
            prefix: 'a',
            attributes: [
                { namespaceUri: '', localName: 'val', prefix: '', value: String(Math.round(alpha)) }
            ],
            namespaceDeclarations: [],
            children: []
        });
    }
    return {
        kind: 'element',
        namespaceUri: A_NS,
        localName: 'srgbClr',
        prefix: 'a',
        attributes: [
            { namespaceUri: '', localName: 'val', prefix: '', value: val.toLowerCase() }
        ],
        namespaceDeclarations: [],
        children
    };
}
function buildSolidFill(srgb: string, alpha?: number | undefined): OpenXmlElement {
    return {
        kind: 'element',
        namespaceUri: A_NS,
        localName: 'solidFill',
        prefix: 'a',
        attributes: [],
        namespaceDeclarations: [],
        children: [buildSrgbClr(srgb, alpha)]
    };
}
/**
 * The outer shadow of a shape (`a:effectLst/a:outerShdw`): its offset, direction, color and opacity.
 *
 * @private
 */
export interface ShapeShadow {
    /** `a:outerShdw/@dist`: the distance of the shadow from the shape, in EMU. */
    readonly distanceEmu: number;
    /** `a:outerShdw/@dir`: the direction of the shadow, in 60000ths of a degree (0 to 21600000). */
    readonly direction: number;
    /** The shadow color as `RRGGBB`. */
    readonly srgbColor: string;
    /** `a:alpha/@val`: the opacity, 0 to 100000. */
    readonly alpha: number;
}

/**
 * Builds the `a:effectLst` that holds the outer shadow of a shape.
 *
 * @param {ShapeShadow} shadow - The shadow.
 * @returns {OpenXmlElement} The `a:effectLst` element.
 * @private
 */
export function buildEffectListElement(shadow: ShapeShadow): OpenXmlElement {
    const outer: OpenXmlElement = aEl('outerShdw', [
        valAttr('dist', String(Math.round(shadow.distanceEmu))),
        valAttr('dir', String(Math.round(shadow.direction)))
    ], [buildSrgbClr(shadow.srgbColor, shadow.alpha)]);
    return aEl('effectLst', [], [outer]);
}
function buildNoFill(): OpenXmlElement {
    return {
        kind: 'element',
        namespaceUri: A_NS,
        localName: 'noFill',
        prefix: 'a',
        attributes: [],
        namespaceDeclarations: [],
        children: []
    };
}
function aEl(localName: string, attributes: OpenXmlAttribute[], children: OpenXmlElement[]): OpenXmlElement {
    return { kind: 'element', namespaceUri: A_NS, localName, prefix: 'a', attributes, namespaceDeclarations: [], children };
}
function valAttr(localName: string, value: string): OpenXmlAttribute {
    return { namespaceUri: '', localName, prefix: '', value };
}
/**
 * Builds an `a:gradFill` from a {@link GradientFillInfo} (used when no loaded element is available).
 *
 * @param {GradientFillInfo} gradient - The gradient description.
 * @returns {OpenXmlElement} The `a:gradFill` element.
 * @private
 */
export function buildGradientFillElement(gradient: GradientFillInfo): OpenXmlElement {
    const stops: OpenXmlElement[] = gradient.stops.map((stop: GradientStopInfo): OpenXmlElement => {
        const alpha: number = Math.round(stop.opacity * 1000);
        const mods: OpenXmlElement[] = alpha >= 0 && alpha < 100000 ? [aEl('alpha', [valAttr('val', String(alpha))], [])] : [];
        const color: OpenXmlElement = stop.srgb !== undefined
            ? aEl('srgbClr', [valAttr('val', stop.srgb.toLowerCase())], mods)
            : aEl('schemeClr', [valAttr('val', stop.schemeColor === undefined ? 'phClr' : stop.schemeColor)], mods);
        return aEl('gs', [valAttr('pos', String(Math.round(stop.position * 1000)))], [color]);
    });
    const children: OpenXmlElement[] = [aEl('gsLst', [], stops)];
    if (gradient.shade === 'linear') {
        const linAttrs: OpenXmlAttribute[] = [valAttr('ang', String(Math.round(gradient.angle * 60000)))];
        if (gradient.scaled) {
            linAttrs.push(valAttr('scaled', '1'));
        }
        children.push(aEl('lin', linAttrs, []));
    } else if (gradient.shade !== undefined) {
        children.push(aEl('path', [valAttr('path', gradient.shade)], []));
    }
    return aEl('gradFill', gradient.rotateWithShape ? [valAttr('rotWithShape', '1')] : [], children);
}
/**
 * Builds an `a:pattFill` (used when no loaded element is available).
 *
 * @param {string | undefined} preset - The `ST_PresetPatternVal` token.
 * @param {string | undefined} foreground - The foreground sRGB colour.
 * @param {string | undefined} background - The background sRGB colour.
 * @returns {OpenXmlElement} The `a:pattFill` element.
 * @private
 */
export function buildPatternFillElement(
    preset: string | undefined, foreground: string | undefined, background: string | undefined
): OpenXmlElement {
    const children: OpenXmlElement[] = [];
    if (foreground !== undefined) {
        children.push(aEl('fgClr', [], [buildSrgbClr(foreground)]));
    }
    if (background !== undefined) {
        children.push(aEl('bgClr', [], [buildSrgbClr(background)]));
    }
    return aEl('pattFill', preset === undefined ? [] : [valAttr('prst', preset)], children);
}
/**
 * Fill that can be written to `a:spPr`: solid, none, gradient or pattern.
 *
 * @private
 */
export type AuthoredFill = {
    readonly kind: 'solid';
    readonly srgb: string;
    readonly alpha?: number | undefined;
} | {
    readonly kind: 'none';
} | {
    readonly kind: 'gradient';
    readonly gradient: GradientFillInfo;
    readonly source?: OpenXmlElement | undefined;
} | {
    readonly kind: 'pattern';
    readonly preset: string | undefined;
    readonly foreground?: string | undefined;
    readonly background?: string | undefined;
    readonly source?: OpenXmlElement | undefined;
};
/**
 * Line that can be written to `a:ln`: solid, none, gradient or patterned.
 *
 * @private
 */
export type AuthoredLine = {
    readonly kind: 'solid';
    readonly widthEmu?: Emus | undefined;
    readonly srgb: string;
    readonly alpha?: number | undefined;
    readonly dash?: LineDashing | undefined;
    readonly cap?: LineCap | undefined;
    readonly beginArrowType?: LineEndType | undefined;
    readonly beginArrowSize?: LineEndSize | undefined;
    readonly endArrowType?: LineEndType | undefined;
    readonly endArrowSize?: LineEndSize | undefined;
} | {
    readonly kind: 'none';
    readonly widthEmu?: Emus | undefined;
    readonly cap?: LineCap | undefined;
    readonly dash?: LineDashing | undefined;
    readonly beginArrowType?: LineEndType | undefined;
    readonly beginArrowSize?: LineEndSize | undefined;
    readonly endArrowType?: LineEndType | undefined;
    readonly endArrowSize?: LineEndSize | undefined;
} | {
    readonly kind: 'gradient' | 'patterned';
    readonly widthEmu?: Emus | undefined;
    readonly srgb?: string | undefined;
    readonly alpha?: number | undefined;
    readonly dash?: LineDashing | undefined;
    readonly cap?: LineCap | undefined;
    readonly beginArrowType?: LineEndType | undefined;
    readonly beginArrowSize?: LineEndSize | undefined;
    readonly endArrowType?: LineEndType | undefined;
    readonly endArrowSize?: LineEndSize | undefined;
    readonly gradient?: GradientFillInfo | undefined;
    readonly pattern?: string | undefined;
    readonly patternForeground?: string | undefined;
    readonly patternBackground?: string | undefined;
    readonly fillSource?: OpenXmlElement | undefined;
};
/**
 * Build the fill element of `a:spPr`. Solid, none, gradient and pattern fills are supported; a loaded
 * `a:gradFill` / `a:pattFill` is written back as it was read.
 *
 * @param {AuthoredFill} fill - The fill.
 * @returns {OpenXmlElement} The result.
 * @private
 */
export function buildFillElement(fill: AuthoredFill): OpenXmlElement {
    if (fill.kind === 'solid') {
        return buildSolidFill(fill.srgb, fill.alpha);
    }
    if (fill.kind === 'none') {
        return buildNoFill();
    }
    if (fill.kind === 'gradient') {
        return fill.source !== undefined ? fill.source : buildGradientFillElement(fill.gradient);
    }
    if (fill.kind === 'pattern') {
        return fill.source !== undefined ? fill.source : buildPatternFillElement(fill.preset, fill.foreground, fill.background);
    }
    throw new DocxError('content/invalid-shape', `Fill kind "${String((fill as { kind: string }).kind)}" cannot be written`);
}
function buildHeadTail(localName: 'headEnd' | 'tailEnd', type: LineEndType | undefined, size: LineEndSize | undefined): OpenXmlElement | undefined {
    if (type === undefined && size === undefined) {
        return undefined;
    }
    const attributes: OpenXmlAttribute[] = [];
    if (type !== undefined) {
        attributes.push({ namespaceUri: '', localName: 'type', prefix: '', value: type });
    }
    if (size !== undefined) {
        attributes.push({ namespaceUri: '', localName: 'w', prefix: '', value: size });
    }
    return {
        kind: 'element',
        namespaceUri: A_NS,
        localName,
        prefix: 'a',
        attributes,
        namespaceDeclarations: [],
        children: []
    };
}
/**
 * Build `a:ln` from the modeled MVP subset; residual line children (join,
 * custDash) are not re-emitted on this path.
 *
 * @param {Object} line - The line.
 * @returns {OpenXmlElement} The result.
 * @private
 */
export function buildLineElement(line: AuthoredLine): OpenXmlElement {
    const attributes: OpenXmlAttribute[] = [];
    if (line.widthEmu !== undefined) {
        if (line.widthEmu < 0 || line.widthEmu > LINE_WIDTH_MAX_EMU) {
            throw new DocxError('content/invalid-shape', `Line width ${String(line.widthEmu)} EMU outside ST_LineWidth range 0…20116800`);
        }
        attributes.push({
            namespaceUri: '',
            localName: 'w',
            prefix: '',
            value: String(line.widthEmu)
        });
    }
    if (line.cap !== undefined) {
        attributes.push({ namespaceUri: '', localName: 'cap', prefix: '', value: line.cap });
    }
    const children: OpenXmlElement[] = [];
    if (line.kind === 'solid') {
        if (line.srgb === undefined) {
            throw new DocxError('content/invalid-shape', 'Solid line requires an sRGB color');
        }
        children.push(buildSolidFill(line.srgb, line.alpha));
    }
    else if (line.kind === 'gradient') {
        if (line.fillSource === undefined && line.gradient === undefined) {
            throw new DocxError('content/invalid-shape', 'Gradient line requires a gradient');
        }
        children.push(line.fillSource !== undefined ? line.fillSource : buildGradientFillElement(line.gradient));
    }
    else if (line.kind === 'patterned') {
        children.push(line.fillSource !== undefined ? line.fillSource
            : buildPatternFillElement(line.pattern, line.patternForeground, line.patternBackground));
    }
    else {
        children.push(buildNoFill());
    }
    if (line.dash !== undefined) {
        children.push({
            kind: 'element',
            namespaceUri: A_NS,
            localName: 'prstDash',
            prefix: 'a',
            attributes: [
                { namespaceUri: '', localName: 'val', prefix: '', value: line.dash }
            ],
            namespaceDeclarations: [],
            children: []
        });
    }
    const head: OpenXmlElement = buildHeadTail('headEnd', line.beginArrowType, line.beginArrowSize);
    if (head !== undefined) {
        children.push(head);
    }
    const tail: OpenXmlElement = buildHeadTail('tailEnd', line.endArrowType, line.endArrowSize);
    if (tail !== undefined) {
        children.push(tail);
    }
    return {
        kind: 'element',
        namespaceUri: A_NS,
        localName: 'ln',
        prefix: 'a',
        attributes,
        namespaceDeclarations: [],
        children
    };
}

/**
 * Specifies the compound line style of a shape outline.
 *
 * @public
 */
export enum LineStyle {
    /** Specifies the single style. */
    Single = 'single'
}
/**
 * Specifies the arrowhead style at the end of a line.
 *
 * @public
 */
export enum ArrowheadStyle {
    /** Specifies the none style. */
    None = 'none',
    /** Specifies the triangle style. */
    Triangle = 'triangle',
    /** Specifies the stealth style. */
    Stealth = 'stealth',
    /** Specifies the diamond style. */
    Diamond = 'diamond',
    /** Specifies the oval style. */
    Oval = 'oval',
    /** Specifies the arrow style. */
    Arrow = 'arrow'
}
/**
 * Arrowhead size.
 *
 * @private
 */
export enum ArrowheadSize {
    /** Specifies the small size. */
    Small = 'sm',
    /** Specifies the medium size. */
    Medium = 'med',
    /** Specifies the large size. */
    Large = 'lg'
}
