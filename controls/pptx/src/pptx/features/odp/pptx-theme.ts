/**
 * Theme and colour resolution for the PPTX to ODP direction.
 *
 * @remarks
 * ODF has no theme references, so scheme colours and theme fonts are resolved to literal values
 * on the way out. The source package is never changed. Colour transforms follow ECMA-376 Part 1
 * §20.1.2.3 (`lumMod`, `lumOff`, `tint`, `shade`, `alpha`); other transforms are ignored.
 *
 * @packageDocumentation
 */
import { OoxmlElement } from '../../core/xml/index';
import { oa, ox, oxAll } from './pptx-package';

/** A resolved colour. */
export interface ResolvedColour {
    hex: string;
    /** 0 to 100. */
    opacityPercent?: number;
}

/** Theme data needed for resolution. */
export class ThemeContext {
    private readonly colours: { [name: string]: string } = {};
    majorFont: string | undefined;
    minorFont: string | undefined;
    /** Line widths in EMU from `a:lnStyleLst`. */
    lineWidths: number[] = [];

    /**
     * @param {OoxmlElement | undefined} theme - Root of the theme part.
     * @param {OoxmlElement | undefined} colourMap - `p:clrMap` of the master.
     */
    constructor(theme: OoxmlElement | undefined, private readonly colourMap: OoxmlElement | undefined) {
        const elements: OoxmlElement | undefined = ox(theme, 'themeElements');
        const scheme: OoxmlElement | undefined = ox(elements, 'clrScheme');
        const list: OoxmlElement[] = oxAll(scheme);
        for (let i: number = 0; i < list.length; i++) {
            const child: OoxmlElement | undefined = oxAll(list[i])[0];
            if (child !== undefined) {
                const value: string | undefined = child.localName === 'sysClr' ? oa(child, 'lastClr') : oa(child, 'val');
                if (value !== undefined) {
                    this.colours[list[i].localName] = value.toLowerCase();
                }
            }
        }
        const fonts: OoxmlElement | undefined = ox(elements, 'fontScheme');
        this.majorFont = oa(ox(ox(fonts, 'majorFont'), 'latin'), 'typeface');
        this.minorFont = oa(ox(ox(fonts, 'minorFont'), 'latin'), 'typeface');
        const lines: OoxmlElement[] = oxAll(ox(ox(elements, 'fmtScheme'), 'lnStyleLst'), 'ln');
        for (let i: number = 0; i < lines.length; i++) {
            this.lineWidths.push(parseInt(oa(lines[i], 'w') || '0', 10));
        }
    }

    /**
     * Resolves a theme font reference such as `+mj-lt`.
     *
     * @param {string | undefined} typeface - `a:latin/@typeface`.
     * @returns {string | undefined} The font name.
     */
    font(typeface: string | undefined): string | undefined {
        if (typeface === '+mj-lt') {
            return this.majorFont;
        }
        if (typeface === '+mn-lt') {
            return this.minorFont;
        }
        if (typeface !== undefined && typeface.charAt(0) === '+') {
            return undefined;
        }
        return typeface;
    }

    private scheme(name: string): string | undefined {
        let mapped: string = name;
        if (this.colourMap !== undefined) {
            const through: string | undefined = oa(this.colourMap, name);
            if (through !== undefined) {
                mapped = through;
            }
        }
        return this.colours[mapped];
    }

    /**
     * Resolves a colour choice element (`a:srgbClr`, `a:schemeClr`, `a:sysClr`, ...).
     *
     * @param {OoxmlElement | undefined} element - The colour element.
     * @returns {ResolvedColour | undefined} The colour, or undefined when it cannot be resolved.
     */
    resolve(element: OoxmlElement | undefined): ResolvedColour | undefined {
        if (element === undefined) {
            return undefined;
        }
        let hex: string | undefined;
        if (element.localName === 'srgbClr') {
            hex = (oa(element, 'val') || '').toLowerCase();
        } else if (element.localName === 'sysClr') {
            hex = (oa(element, 'lastClr') || '').toLowerCase();
        } else if (element.localName === 'schemeClr') {
            hex = this.scheme(oa(element, 'val') || '');
        } else if (element.localName === 'prstClr') {
            hex = { black: '000000', white: 'ffffff', red: 'ff0000', green: '008000', blue: '0000ff', yellow: 'ffff00' }[oa(element, 'val') || ''];
        }
        if (hex === undefined || !/^[0-9a-f]{6}$/.test(hex)) {
            return undefined;
        }
        let rgb: number[] = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
        let opacity: number | undefined;
        const transforms: OoxmlElement[] = oxAll(element);
        for (let i: number = 0; i < transforms.length; i++) {
            const value: number = parseInt(oa(transforms[i], 'val') || '', 10) / 100000;
            const name: string = transforms[i].localName;
            if (isNaN(value)) {
                continue;
            }
            if (name === 'lumMod' || name === 'lumOff') {
                const hsl: number[] = toHsl(rgb);
                hsl[2] = name === 'lumMod' ? hsl[2] * value : hsl[2] + value;
                rgb = fromHsl(hsl[0], hsl[1], Math.max(0, Math.min(1, hsl[2])));
            } else if (name === 'tint') {
                rgb = rgb.map((c: number): number => Math.round(c + (255 - c) * (1 - value)));
            } else if (name === 'shade') {
                rgb = rgb.map((c: number): number => Math.round(c * value));
            } else if (name === 'alpha') {
                opacity = Math.round(value * 100);
            }
        }
        const out: string = rgb.map((c: number): string => ('0' + Math.max(0, Math.min(255, c)).toString(16)).slice(-2)).join('');
        return opacity === undefined || opacity >= 100 ? { hex: out } : { hex: out, opacityPercent: opacity };
    }
}

function toHsl(rgb: number[]): number[] {
    const r: number = rgb[0] / 255;
    const g: number = rgb[1] / 255;
    const b: number = rgb[2] / 255;
    const max: number = Math.max(r, g, b);
    const min: number = Math.min(r, g, b);
    const l: number = (max + min) / 2;
    if (max === min) {
        return [0, 0, l];
    }
    const d: number = max - min;
    const s: number = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h: number;
    if (max === r) {
        h = (g - b) / d + (g < b ? 6 : 0);
    } else if (max === g) {
        h = (b - r) / d + 2;
    } else {
        h = (r - g) / d + 4;
    }
    return [h / 6, s, l];
}

function fromHsl(h: number, s: number, l: number): number[] {
    if (s === 0) {
        const v: number = Math.round(l * 255);
        return [v, v, v];
    }
    const q: number = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p: number = 2 * l - q;
    const channel: (t: number) => number = (t: number): number => {
        let x: number = t;
        if (x < 0) { x += 1; }
        if (x > 1) { x -= 1; }
        if (x < 1 / 6) { return p + (q - p) * 6 * x; }
        if (x < 1 / 2) { return q; }
        if (x < 2 / 3) { return p + (q - p) * (2 / 3 - x) * 6; }
        return p;
    };
    return [Math.round(channel(h + 1 / 3) * 255), Math.round(channel(h) * 255), Math.round(channel(h - 1 / 3) * 255)];
}
