/**
 * Theme style (`wps:style`) parsing and resolution for DrawingML shapes.
 *
 * - `a:fillRef`, `a:lnRef`, `a:effectRef` and `a:fontRef` are read into {@link ShapeThemeStyle} without touching the
 *   source element (the reference stays in the residual XML and round-trips verbatim).
 * - The references are resolved against the document theme (`a:clrScheme` and the `a:fmtScheme` style lists) into
 *   {@link ResolvedShapeThemeStyle}. `phClr` inside a style list entry is replaced by the colour of the reference.
 * - Colour transforms are applied in source order (`tint`, `shade`, `lumMod`, `lumOff`, `satMod`, `satOff`, `hueMod`,
 *   `hueOff`, `alpha`, `alphaMod`, `alphaOff`).
 */
import { OpenXmlElement } from '../../core/xml/index';
import { OpenXmlChild } from '../../core/xml/model';
import { ThemeColorSlot, ThemePart } from '../styles/theme';
import { A_NS, WPS_NS } from './host-codec';

/**
 * One colour transform of a DrawingML colour element, in source order.
 *
 * @private
 */
export interface ThemeColorTransform {
    /** Local name of the transform, such as `lumMod`, `tint` or `alpha`. */
    readonly name: string;
    /** Raw `@val` of the transform (1000th of a percent, or 60000th of a degree for `hueOff`). */
    readonly value: number;
}

/**
 * One reference of `wps:style` (`a:fillRef`, `a:lnRef`, `a:effectRef`).
 *
 * @private
 */
export interface ShapeThemeStyleReference {
    /** `@idx` of the reference (0 means "no formatting"). */
    readonly index: number;
    /** `a:schemeClr/@val` of the reference colour, when it is a scheme colour. */
    readonly schemeColor: string | undefined;
    /** `a:srgbClr/@val` of the reference colour, when it is a literal colour. */
    readonly srgb: string | undefined;
    /** Colour transforms of the reference colour in source order. */
    readonly transforms: ReadonlyArray<ThemeColorTransform>;
}

/**
 * Font reference of `wps:style/a:fontRef`.
 *
 * @private
 */
export interface ShapeThemeFontReference {
    /** `@idx`: `minor`, `major` or `none`. */
    readonly index: string | undefined;
    /** `a:schemeClr/@val` of the font colour, when present. */
    readonly schemeColor: string | undefined;
    /** `a:srgbClr/@val` of the font colour, when present. */
    readonly srgb: string | undefined;
    /** Colour transforms of the font colour in source order. */
    readonly transforms: ReadonlyArray<ThemeColorTransform>;
}

/**
 * Parsed `wps:style` references of a shape. The original references are never changed by resolution.
 *
 * @private
 */
export interface ShapeThemeStyle {
    /** `a:lnRef`. */
    readonly lineReference: ShapeThemeStyleReference | undefined;
    /** `a:fillRef`. */
    readonly fillReference: ShapeThemeStyleReference | undefined;
    /** `a:effectRef`. */
    readonly effectReference: ShapeThemeStyleReference | undefined;
    /** `a:fontRef`. */
    readonly fontReference: ShapeThemeFontReference | undefined;
}

/**
 * Effective colour: six uppercase hex digits plus opacity (0…100000).
 *
 * @private
 */
export interface ResolvedThemeColor {
    /** `RRGGBB`. */
    readonly srgb: string;
    /** Opacity 0…100000 (100000 = opaque). */
    readonly alpha: number;
}

/**
 * Effective fill and line of a shape, resolved through explicit formatting, then the theme style.
 *
 * @private
 */
export interface ResolvedShapeThemeStyle {
    /** `true` when the effective fill is "no fill". */
    readonly fillNone: boolean;
    /** Effective fill colour (the first stop for gradient theme fills); `undefined` when unknown. */
    readonly fillColor: ResolvedThemeColor | undefined;
    /** `true` when the effective line is "no line". */
    readonly lineNone: boolean;
    /** Effective line colour; `undefined` when unknown. */
    readonly lineColor: ResolvedThemeColor | undefined;
    /** Effective line width in EMU; `undefined` when unknown. */
    readonly lineWidthEmu: number | undefined;
    /** Effective preset dash token (`a:prstDash/@val`); `undefined` when unknown. */
    readonly lineDash: string | undefined;
    /** `true` when the referenced theme effect style defines effects. */
    readonly hasEffect: boolean;
    /** Effective font colour from `a:fontRef`; `undefined` when absent. */
    readonly fontColor: ResolvedThemeColor | undefined;
}

const SCHEME_SLOT: { [scheme: string]: string } = { tx1: 'dk1', bg1: 'lt1', tx2: 'dk2', bg2: 'lt2' };

function elementChildren(el: OpenXmlElement): ReadonlyArray<OpenXmlElement> {
    return el.children.filter((c: OpenXmlChild): c is OpenXmlElement => c.kind === 'element');
}
function attrOf(el: OpenXmlElement, name: string): string | undefined {
    for (const a of el.attributes) {
        if (a.localName === name && (a.namespaceUri === '' || a.namespaceUri === A_NS)) {
            return a.value;
        }
    }
    return undefined;
}
function childOf(el: OpenXmlElement, localName: string): OpenXmlElement | undefined {
    for (const c of elementChildren(el)) {
        if (c.namespaceUri === A_NS && c.localName === localName) {
            return c;
        }
    }
    return undefined;
}
function findDeep(root: OpenXmlElement, ns: string, localName: string): OpenXmlElement | undefined {
    if (root.namespaceUri === ns && root.localName === localName) {
        return root;
    }
    for (const c of elementChildren(root)) {
        const found: OpenXmlElement | undefined = findDeep(c, ns, localName);
        if (found !== undefined) {
            return found;
        }
    }
    return undefined;
}
const COLOR_ELEMENTS: ReadonlyArray<string> = ['srgbClr', 'schemeClr', 'sysClr', 'prstClr', 'scrgbClr', 'hslClr'];
function colorChild(parent: OpenXmlElement): OpenXmlElement | undefined {
    for (const c of elementChildren(parent)) {
        if (c.namespaceUri === A_NS && COLOR_ELEMENTS.indexOf(c.localName) >= 0) {
            return c;
        }
    }
    return undefined;
}
function readTransforms(color: OpenXmlElement): ThemeColorTransform[] {
    const out: ThemeColorTransform[] = [];
    for (const c of elementChildren(color)) {
        if (c.namespaceUri !== A_NS) {
            continue;
        }
        const raw: string | undefined = attrOf(c, 'val');
        const value: number = raw === undefined ? NaN : Number(raw);
        if (Number.isFinite(value)) {
            out.push({ name: c.localName, value });
        }
    }
    return out;
}
function parseReference(ref: OpenXmlElement | undefined): ShapeThemeStyleReference | undefined {
    if (ref === undefined) {
        return undefined;
    }
    const idxRaw: string | undefined = attrOf(ref, 'idx');
    const idx: number = idxRaw === undefined ? NaN : Number(idxRaw);
    const color: OpenXmlElement | undefined = colorChild(ref);
    return {
        index: Number.isFinite(idx) ? idx : 0,
        schemeColor: color !== undefined && color.localName === 'schemeClr' ? attrOf(color, 'val') : undefined,
        srgb: color !== undefined && color.localName === 'srgbClr' ? attrOf(color, 'val') : undefined,
        transforms: color === undefined ? [] : readTransforms(color)
    };
}

/**
 * Reads the `wps:style` references of a shape host.
 *
 * @param {OpenXmlElement} residual - The shape host element.
 * @returns {ShapeThemeStyle | undefined} The references; `undefined` when the shape has no `wps:style`.
 * @private
 */
export function readShapeThemeStyle(residual: OpenXmlElement): ShapeThemeStyle | undefined {
    const style: OpenXmlElement | undefined = findDeep(residual, WPS_NS, 'style');
    if (style === undefined) {
        return undefined;
    }
    const fontRef: OpenXmlElement | undefined = childOf(style, 'fontRef');
    const font: ShapeThemeStyleReference | undefined = parseReference(fontRef);
    return {
        lineReference: parseReference(childOf(style, 'lnRef')),
        fillReference: parseReference(childOf(style, 'fillRef')),
        effectReference: parseReference(childOf(style, 'effectRef')),
        fontReference: fontRef === undefined || font === undefined ? undefined : {
            index: attrOf(fontRef, 'idx'),
            schemeColor: font.schemeColor,
            srgb: font.srgb,
            transforms: font.transforms
        }
    };
}

// ---------------------------------------------------------------------------------------------
// Colour maths
// ---------------------------------------------------------------------------------------------

interface Rgb { r: number; g: number; b: number; }

function hexToRgb(hex: string): Rgb | undefined {
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
        return undefined;
    }
    return { r: parseInt(hex.slice(0, 2), 16) / 255, g: parseInt(hex.slice(2, 4), 16) / 255, b: parseInt(hex.slice(4, 6), 16) / 255 };
}
function clamp01(v: number): number {
    return v < 0 ? 0 : (v > 1 ? 1 : v);
}
function channelHex(v: number): string {
    const n: number = Math.round(clamp01(v) * 255);
    return (n < 16 ? '0' : '') + n.toString(16).toUpperCase();
}
function rgbToHex(c: Rgb): string {
    return channelHex(c.r) + channelHex(c.g) + channelHex(c.b);
}
function toLinear(v: number): number {
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
function fromLinear(v: number): number {
    return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}
function rgbToHsl(c: Rgb): { h: number; s: number; l: number; } {
    const max: number = Math.max(c.r, c.g, c.b);
    const min: number = Math.min(c.r, c.g, c.b);
    const l: number = (max + min) / 2;
    const d: number = max - min;
    if (d === 0) {
        return { h: 0, s: 0, l };
    }
    const s: number = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h: number;
    if (max === c.r) {
        h = (c.g - c.b) / d + (c.g < c.b ? 6 : 0);
    } else if (max === c.g) {
        h = (c.b - c.r) / d + 2;
    } else {
        h = (c.r - c.g) / d + 4;
    }
    return { h: h * 60, s, l };
}
function hueToRgb(p: number, q: number, tIn: number): number {
    let t: number = tIn;
    if (t < 0) {
        t += 1;
    }
    if (t > 1) {
        t -= 1;
    }
    if (t < 1 / 6) {
        return p + (q - p) * 6 * t;
    }
    if (t < 1 / 2) {
        return q;
    }
    if (t < 2 / 3) {
        return p + (q - p) * (2 / 3 - t) * 6;
    }
    return p;
}
function hslToRgb(h: number, s: number, l: number): Rgb {
    if (s === 0) {
        return { r: l, g: l, b: l };
    }
    const q: number = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p: number = 2 * l - q;
    const hh: number = (((h % 360) + 360) % 360) / 360;
    return { r: hueToRgb(p, q, hh + 1 / 3), g: hueToRgb(p, q, hh), b: hueToRgb(p, q, hh - 1 / 3) };
}

/**
 * Applies DrawingML colour transforms, in source order, to a base colour.
 *
 * @param {string} hex - Base colour `RRGGBB`.
 * @param {ReadonlyArray<ThemeColorTransform>} transforms - The transforms in source order.
 * @param {number} baseAlpha - Starting opacity 0…100000.
 * @returns {ResolvedThemeColor | undefined} The result; `undefined` when `hex` is not a colour.
 * @private
 */
export function applyColorTransforms(
    hex: string,
    transforms: ReadonlyArray<ThemeColorTransform>,
    baseAlpha: number = 100000
): ResolvedThemeColor | undefined {
    let rgb: Rgb | undefined = hexToRgb(hex);
    if (rgb === undefined) {
        return undefined;
    }
    let alpha: number = baseAlpha;
    for (const t of transforms) {
        const pct: number = t.value / 100000;
        switch (t.name) {
        case 'tint':
            rgb = {
                r: fromLinear(1 - (1 - toLinear(rgb.r)) * pct),
                g: fromLinear(1 - (1 - toLinear(rgb.g)) * pct),
                b: fromLinear(1 - (1 - toLinear(rgb.b)) * pct)
            };
            break;
        case 'shade':
            rgb = { r: fromLinear(toLinear(rgb.r) * pct), g: fromLinear(toLinear(rgb.g) * pct), b: fromLinear(toLinear(rgb.b) * pct) };
            break;
        case 'lumMod':
        case 'lumOff':
        case 'satMod':
        case 'satOff':
        case 'hueMod':
        case 'hueOff': {
            const hsl: { h: number; s: number; l: number; } = rgbToHsl(rgb);
            if (t.name === 'lumMod') {
                hsl.l = clamp01(hsl.l * pct);
            } else if (t.name === 'lumOff') {
                hsl.l = clamp01(hsl.l + pct);
            } else if (t.name === 'satMod') {
                hsl.s = clamp01(hsl.s * pct);
            } else if (t.name === 'satOff') {
                hsl.s = clamp01(hsl.s + pct);
            } else if (t.name === 'hueMod') {
                hsl.h = hsl.h * pct;
            } else {
                hsl.h = hsl.h + t.value / 60000;
            }
            rgb = hslToRgb(hsl.h, hsl.s, hsl.l);
            break;
        }
        case 'alpha':
            alpha = Math.max(0, Math.min(100000, t.value));
            break;
        case 'alphaMod':
            alpha = Math.max(0, Math.min(100000, alpha * pct));
            break;
        case 'alphaOff':
            alpha = Math.max(0, Math.min(100000, alpha + t.value));
            break;
        default:
            break;
        }
    }
    return { srgb: rgbToHex(rgb), alpha: Math.round(alpha) };
}

function schemeToHex(scheme: string, theme: ThemePart | undefined): string | undefined {
    if (theme === undefined) {
        return undefined;
    }
    // eslint-disable-next-line security/detect-object-injection -- index/key from a local, controlled structure
    const slot: string = Object.prototype.hasOwnProperty.call(SCHEME_SLOT, scheme) ? SCHEME_SLOT[scheme] : scheme;
    return theme.colorFor(slot as ThemeColorSlot);
}

/**
 * Resolves a DrawingML colour element (`a:srgbClr`, `a:schemeClr`, `a:sysClr`) to a colour. `phClr` resolves to
 * `placeholder`. Returns `undefined` when the colour cannot be resolved (missing theme or unknown scheme name).
 *
 * @param {OpenXmlElement} color - The colour element.
 * @param {ThemePart | undefined} theme - The theme, when the document has one.
 * @param {ResolvedThemeColor | undefined} placeholder - The colour that replaces `phClr`.
 * @returns {ResolvedThemeColor | undefined} The effective colour.
 * @private
 */
export function resolveColorElement(
    color: OpenXmlElement,
    theme: ThemePart | undefined,
    placeholder: ResolvedThemeColor | undefined
): ResolvedThemeColor | undefined {
    const transforms: ThemeColorTransform[] = readTransforms(color);
    const val: string | undefined = attrOf(color, 'val');
    if (color.localName === 'srgbClr') {
        return val === undefined ? undefined : applyColorTransforms(val, transforms);
    }
    if (color.localName === 'sysClr') {
        const last: string | undefined = attrOf(color, 'lastClr');
        return last === undefined ? undefined : applyColorTransforms(last, transforms);
    }
    if (color.localName === 'schemeClr' && val !== undefined) {
        if (val === 'phClr') {
            return placeholder === undefined ? undefined : applyColorTransforms(placeholder.srgb, transforms, placeholder.alpha);
        }
        const hex: string | undefined = schemeToHex(val, theme);
        return hex === undefined ? undefined : applyColorTransforms(hex, transforms);
    }
    return undefined;
}

function resolveReferenceColor(ref: ShapeThemeStyleReference, theme: ThemePart | undefined): ResolvedThemeColor | undefined {
    if (ref.srgb !== undefined) {
        return applyColorTransforms(ref.srgb, ref.transforms);
    }
    if (ref.schemeColor !== undefined) {
        const hex: string | undefined = schemeToHex(ref.schemeColor, theme);
        return hex === undefined ? undefined : applyColorTransforms(hex, ref.transforms);
    }
    return undefined;
}

function fillOfStyleEntry(
    entry: OpenXmlElement,
    theme: ThemePart | undefined,
    placeholder: ResolvedThemeColor | undefined
): { none: boolean; color: ResolvedThemeColor | undefined; } {
    if (entry.localName === 'noFill') {
        return { none: true, color: undefined };
    }
    if (entry.localName === 'solidFill') {
        const c: OpenXmlElement | undefined = colorChild(entry);
        return { none: false, color: c === undefined ? undefined : resolveColorElement(c, theme, placeholder) };
    }
    if (entry.localName === 'gradFill') {
        const list: OpenXmlElement | undefined = childOf(entry, 'gsLst');
        const first: OpenXmlElement | undefined = list === undefined ? undefined : childOf(list, 'gs');
        const c: OpenXmlElement | undefined = first === undefined ? undefined : colorChild(first);
        return { none: false, color: c === undefined ? undefined : resolveColorElement(c, theme, placeholder) };
    }
    return { none: false, color: undefined };
}

/**
 * Resolves the effective fill and line of a shape.
 *
 * Precedence: explicit formatting in `spPr` first, then the `wps:style` references resolved against the theme, then
 * unknown (`undefined`). A missing theme or an out-of-range style index never throws; the affected value is
 * `undefined`.
 *
 * @param {OpenXmlElement} spPr - The shape properties element (`wps:spPr`), when present.
 * @param {ShapeThemeStyle | undefined} style - The parsed `wps:style` references.
 * @param {ThemePart | undefined} theme - The document theme.
 * @returns {ResolvedShapeThemeStyle} The effective values.
 * @private
 */
export function resolveShapeThemeStyle(
    spPr: OpenXmlElement | undefined,
    style: ShapeThemeStyle | undefined,
    theme: ThemePart | undefined
): ResolvedShapeThemeStyle {
    let fillNone: boolean = false;
    let fillColor: ResolvedThemeColor | undefined;
    let lineNone: boolean = false;
    let lineColor: ResolvedThemeColor | undefined;
    let lineWidthEmu: number | undefined;
    let lineDash: string | undefined;
    let hasEffect: boolean = false;
    let fontColor: ResolvedThemeColor | undefined;

    // ---- fill
    let explicitFill: boolean = false;
    if (spPr !== undefined) {
        for (const c of elementChildren(spPr)) {
            if (c.namespaceUri !== A_NS) {
                continue;
            }
            if (c.localName === 'noFill' || c.localName === 'solidFill' || c.localName === 'gradFill') {
                const refColor: ResolvedThemeColor | undefined =
                    style !== undefined && style.fillReference !== undefined
                        ? resolveReferenceColor(style.fillReference, theme)
                        : undefined;
                const r: { none: boolean; color: ResolvedThemeColor | undefined; } = fillOfStyleEntry(c, theme, refColor);
                fillNone = r.none;
                fillColor = r.color;
                explicitFill = true;
                break;
            }
            if (c.localName === 'blipFill' || c.localName === 'pattFill' || c.localName === 'grpFill') {
                explicitFill = true;
                break;
            }
        }
    }
    if (!explicitFill && style !== undefined && style.fillReference !== undefined) {
        const ref: ShapeThemeStyleReference = style.fillReference;
        if (ref.index === 0) {
            fillNone = true;
        } else if (theme !== undefined) {
            const entry: OpenXmlElement | undefined = theme.formatStyleFor('fill', ref.index);
            if (entry !== undefined) {
                const r: { none: boolean; color: ResolvedThemeColor | undefined; } =
                    fillOfStyleEntry(entry, theme, resolveReferenceColor(ref, theme));
                fillNone = r.none;
                fillColor = r.color;
            }
        }
    }

    // ---- line
    const ln: OpenXmlElement | undefined = spPr === undefined ? undefined : childOf(spPr, 'ln');
    const refLine: ShapeThemeStyleReference | undefined = style === undefined ? undefined : style.lineReference;
    const refLineColor: ResolvedThemeColor | undefined = refLine === undefined ? undefined : resolveReferenceColor(refLine, theme);
    let themeLn: OpenXmlElement | undefined;
    if (refLine !== undefined && refLine.index > 0 && theme !== undefined) {
        themeLn = theme.formatStyleFor('line', refLine.index);
    }
    type ApplyLn = (source: OpenXmlElement) => { none: boolean; color: ResolvedThemeColor | undefined; };
    const applyLn: ApplyLn = (source: OpenXmlElement): { none: boolean; color: ResolvedThemeColor | undefined; } => {
        for (const c of elementChildren(source)) {
            if (c.namespaceUri === A_NS && (c.localName === 'noFill' || c.localName === 'solidFill' || c.localName === 'gradFill')) {
                return fillOfStyleEntry(c, theme, refLineColor);
            }
        }
        return { none: false, color: undefined };
    };
    let lineDecided: boolean = false;
    if (ln !== undefined) {
        const r: { none: boolean; color: ResolvedThemeColor | undefined; } = applyLn(ln);
        if (r.none || r.color !== undefined) {
            lineNone = r.none;
            lineColor = r.color;
            lineDecided = true;
        }
        const w: string | undefined = attrOf(ln, 'w');
        if (w !== undefined && /^\d+$/.test(w)) {
            lineWidthEmu = Number(w);
        }
        const dash: OpenXmlElement | undefined = childOf(ln, 'prstDash');
        if (dash !== undefined) {
            lineDash = attrOf(dash, 'val');
        }
    }
    if (refLine !== undefined && refLine.index === 0 && !lineDecided) {
        lineNone = true;
        lineDecided = true;
    }
    if (themeLn !== undefined) {
        if (!lineDecided) {
            const r: { none: boolean; color: ResolvedThemeColor | undefined; } = applyLn(themeLn);
            lineNone = r.none;
            lineColor = r.color;
        }
        if (lineWidthEmu === undefined) {
            const w: string | undefined = attrOf(themeLn, 'w');
            if (w !== undefined && /^\d+$/.test(w)) {
                lineWidthEmu = Number(w);
            }
        }
        if (lineDash === undefined) {
            const dash: OpenXmlElement | undefined = childOf(themeLn, 'prstDash');
            if (dash !== undefined) {
                lineDash = attrOf(dash, 'val');
            }
        }
    }

    // ---- effect and font
    if (style !== undefined && style.effectReference !== undefined && style.effectReference.index > 0 && theme !== undefined) {
        const entry: OpenXmlElement | undefined = theme.formatStyleFor('effect', style.effectReference.index);
        if (entry !== undefined) {
            const list: OpenXmlElement | undefined = childOf(entry, 'effectLst');
            hasEffect = list !== undefined ? elementChildren(list).length > 0 : elementChildren(entry).some((c: OpenXmlElement) => c.localName !== 'effectLst');
        }
    }
    if (style !== undefined && style.fontReference !== undefined) {
        fontColor = resolveReferenceColor({
            index: 0, schemeColor: style.fontReference.schemeColor, srgb: style.fontReference.srgb,
            transforms: style.fontReference.transforms
        }, theme);
    }
    return { fillNone, fillColor, lineNone, lineColor, lineWidthEmu, lineDash, hasEffect, fontColor };
}
