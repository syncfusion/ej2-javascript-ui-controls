/**
 * Effective (inherited) text formatting for a slide shape, built on the existing text-body resolver.
 *
 * @remarks Builds clone-safe snapshots of the shape and its matched layout / master placeholders with the same readers
 * the renderer uses, then runs {@link resolveTextBody}. Nothing is written back; theme colours stay references in the
 * result, with an RGB view computed separately. Internal.
 */
import { Shape } from '../shapes/shape';
import { OoxmlElement } from '../xml/dom';
import { findChild, getAttr } from '../shapes/dom-utils';
import { getGradientDrawingNamespace } from '../theme/read-gradient';
import { readFontReferenceFills } from '../text/font-reference-fill';
import { readTextBodyLayoutSnapshot, readTextListStyleSnapshot } from '../../worker/rich-text-snapshot';
import { TextMasterStyleSnapshot, TextStyleLevelSnapshot } from '../../worker/text-style-inheritance';
import { LayoutShapeLevels, LayoutShapeSnapshot, LayoutTextBodySnapshot, LayoutTextParagraphSnapshot, LayoutTextContentSnapshot, LayoutThemeSnapshot } from '../layout/layout-model';
import { ResolvedTextBody, ResolvedTextParagraph, resolveTextBody } from '../layout/resolve-text-body';
import { resolveLayoutColor } from '../layout/color-resolution';
import { ThemePart } from '../theme/theme-part';
import { ColorMapping } from '../theme/color-mapping';
import { ColorValue } from '../theme/color-value';
import { COLOR_SCHEME_SLOTS } from '../theme/constants';
import { ThemeColorTransform } from '../theme/theme-render-model';
import { ThemeFontCollection } from '../theme/theme-render-model';
import { TextColorState, TextEffectiveColor, TextEffectiveFormattingState, TEXT_FORMAT_MIXED,
    TextFormatMixed } from '../text/text-format-types';
import { TextFormatSegment, segmentContentIndices } from '../text/text-font-format';
import { TextUnderlineTypeValue, TextStrikeTypeValue, isTextStrikeType } from '../text/font-types';
import { arrayAt } from '../util/es5-compat';
import { LayoutTextColorSnapshot, LayoutTextCharacterSnapshot } from '../layout/layout-model';

/** Inputs gathered by the owning slide. @internal */
export interface ShapeTextSources {
    readonly shape: Shape;
    readonly layoutShape: Shape | undefined;
    readonly masterShape: Shape | undefined;
    readonly masterTxStyles: OoxmlElement | undefined;
    readonly defaultTextStyle: OoxmlElement | undefined;
    readonly theme: LayoutThemeSnapshot | undefined;
}

/**
 * @param {ThemePart | undefined} part - Loaded theme.
 * @param {ColorMapping | undefined} map - Effective colour map of the slide.
 * @returns {LayoutThemeSnapshot | undefined} Colours, map and fonts for the resolver; `undefined` without a theme.
 * @internal
 */
export function buildLayoutTheme(part: ThemePart | undefined, map: ColorMapping | undefined): LayoutThemeSnapshot | undefined {
    if (part === undefined) { return undefined; }
    const colors: Record<string, ColorValue> = {};
    COLOR_SCHEME_SLOTS.forEach((slot: string): void => { colors[slot] = part.getSlot(slot); });
    const collection = (fonts: ThemeFontCollection): { latin: string; eastAsian: string; complexScript: string } =>
        ({ latin: fonts.latin.typeface, eastAsian: fonts.eastAsian.typeface, complexScript: fonts.complexScript.typeface });
    return { colors, colorMap: map === undefined ? {} : map.toRecord(),
        fonts: { major: collection(part.fontScheme.major), minor: collection(part.fontScheme.minor) } };
}

/**
 * @param {OoxmlElement} element - PresentationML or DrawingML element.
 * @returns {string} DrawingML namespace of the same dialect.
 */
function drawingNs(element: OoxmlElement): string {
    const ns: string | undefined = getGradientDrawingNamespace(element.namespaceUri);
    return ns === undefined ? element.namespaceUri : ns;
}

/**
 * The shared snapshot reader does not carry alignment, margins or level (the renderer adds them elsewhere); read the
 * same direct `a:pPr` attributes here, in points.
 *
 * @param {OoxmlElement | undefined} pPr - Paragraph or list-level properties.
 * @returns {Object} Sparse direct values.
 */
function paragraphAttributes(pPr: OoxmlElement | undefined): { alignment?: string; leftMarginPt?: number; indentPt?: number; level?: number } {
    if (pPr === undefined) { return {}; }
    const emu = (name: string): number | undefined => {
        const raw: string | undefined = getAttr(pPr, '', name);
        return raw !== undefined && /^-?\d+$/.test(raw) ? Number(raw) / 12700 : undefined;
    };
    const lvl: string | undefined = getAttr(pPr, '', 'lvl');
    const level: number | undefined = lvl !== undefined && /^\d+$/.test(lvl) && Number(lvl) <= 8 ? Number(lvl) : undefined;
    const alignment: string | undefined = getAttr(pPr, '', 'algn');
    const leftMarginPt: number | undefined = emu('marL');
    const indentPt: number | undefined = emu('indent');
    return { ...(alignment === undefined ? {} : { alignment }), ...(leftMarginPt === undefined ? {} : { leftMarginPt }),
        ...(indentPt === undefined ? {} : { indentPt }), ...(level === undefined ? {} : { level }) };
}

/**
 * @param {OoxmlElement | undefined} list - `lstStyle`, `defaultTextStyle` or a master style bucket.
 * @returns {ReadonlyArray<TextStyleLevelSnapshot>} Level snapshots including alignment and margins.
 */
function listLevels(list: OoxmlElement | undefined): ReadonlyArray<TextStyleLevelSnapshot> {
    if (list === undefined) { return []; }
    return readTextListStyleSnapshot(list).map((level: TextStyleLevelSnapshot): TextStyleLevelSnapshot => {
        const name: string = level.level < 0 ? 'defPPr' : 'lvl' + String(level.level + 1) + 'pPr';
        const { level: ignored, ...extra } = paragraphAttributes(findChild(list, drawingNs(list), name));
        return { ...level, ...extra };
    });
}

/**
 * @param {OoxmlElement} body - Actual text body.
 * @param {LayoutTextBodySnapshot} snapshot - Shared direct snapshot.
 * @returns {LayoutTextBodySnapshot} Snapshot with paragraph level, alignment and margins and enriched list levels.
 */
function enrichBody(body: OoxmlElement, snapshot: LayoutTextBodySnapshot): LayoutTextBodySnapshot {
    const ns: string = drawingNs(body);
    const lst: OoxmlElement | undefined = findChild(body, ns, 'lstStyle');
    const paragraphs: OoxmlElement[] = body.children.filter((child): child is OoxmlElement =>
        child.kind === 'element' && child.namespaceUri === ns && child.localName === 'p');
    return { ...snapshot, listStyle: listLevels(lst), paragraphs: snapshot.paragraphs.map(
        (paragraph: LayoutTextParagraphSnapshot, index: number): LayoutTextParagraphSnapshot => {
            const element: OoxmlElement | undefined = arrayAt(paragraphs, index);
            return { ...paragraph, ...(element === undefined ? {} : paragraphAttributes(findChild(element, ns, 'pPr'))) };
        }) };
}

/**
 * @param {Shape | undefined} shape - Slide, layout or master shape.
 * @returns {LayoutShapeSnapshot | undefined} Snapshot with its direct text body, or `undefined` without a text body.
 */
function snapshot(shape: Shape | undefined): LayoutShapeSnapshot | undefined {
    if (shape === undefined) { return undefined; }
    const root: OoxmlElement = shape.getElement();
    const body: OoxmlElement | undefined = findChild(root, root.namespaceUri, 'txBody');
    if (body === undefined) { return undefined; }
    const ph = shape.placeholder;
    return { id: shape.id, name: shape.name,
        placeholder: ph === undefined ? undefined : { type: String(ph.type), index: ph.idx },
        styleRefs: shape.styleRefs, fontReferenceFills: readFontReferenceFills(root),
        textBody: enrichBody(body, readTextBodyLayoutSnapshot(body)) };
}

/**
 * @param {OoxmlElement | undefined} styles - Master `p:txStyles`.
 * @returns {TextMasterStyleSnapshot | undefined} Title, body and other buckets.
 */
function masterStyles(styles: OoxmlElement | undefined): TextMasterStyleSnapshot | undefined {
    if (styles === undefined) { return undefined; }
    const bucket = (name: string): ReadonlyArray<TextStyleLevelSnapshot> =>
        listLevels(findChild(styles, styles.namespaceUri, name));
    return { titleStyle: bucket('titleStyle'), bodyStyle: bucket('bodyStyle'), otherStyle: bucket('otherStyle') };
}

/**
 * @param {ShapeTextSources} sources - Shape, matched placeholders and style sources.
 * @returns {ResolvedTextBody | undefined} Resolved body, or `undefined` for a shape without text.
 * @internal
 */
export function resolveShapeTextBody(sources: ShapeTextSources): ResolvedTextBody | undefined {
    const own: LayoutShapeSnapshot | undefined = snapshot(sources.shape);
    if (own === undefined) { return undefined; }
    const layout: LayoutShapeSnapshot | undefined = snapshot(sources.layoutShape);
    const master: LayoutShapeSnapshot | undefined = snapshot(sources.masterShape);
    const levels: LayoutShapeLevels = { slide: [own], layout: layout === undefined ? [] : [layout],
        master: master === undefined ? [] : [master], masterTextStyles: masterStyles(sources.masterTxStyles),
        presentationDefaultTextStyle: sources.defaultTextStyle === undefined ? undefined :
            listLevels(sources.defaultTextStyle) };
    return resolveTextBody(own, levels, sources.theme);
}

const PERCENT_TRANSFORMS: ReadonlyArray<string> = ['lumMod', 'lumOff'];

/**
 * @param {ColorValue} value - Authored colour.
 * @param {ReadonlyArray<ThemeColorTransform>} transforms - Authored transforms.
 * @returns {TextColorState} Public colour state; unmodelled shapes are `other`.
 */
function toColorState(value: ColorValue, transforms: ReadonlyArray<ThemeColorTransform>): TextColorState {
    if (value.kind === 'srgb' && transforms.length === 0) { return { kind: 'rgb', rgb: '#' + value.val.toUpperCase() }; }
    if (value.kind === 'scheme' && transforms.every((t: ThemeColorTransform): boolean =>
        PERCENT_TRANSFORMS.indexOf(t.kind) >= 0 && t.value !== undefined)) {
        let lumMod: number | undefined; let lumOff: number | undefined;
        transforms.forEach((t: ThemeColorTransform): void => {
            const amount: number | undefined = t.value;
            if (amount === undefined) { return; }
            if (t.kind === 'lumMod') { lumMod = amount / 1000; } else { lumOff = amount / 1000; }
        });
        return { kind: 'theme', theme: value.val, ...(lumMod === undefined ? {} : { lumMod }),
            ...(lumOff === undefined ? {} : { lumOff }) };
    }
    return { kind: 'other', description: value.kind };
}

/**
 * @param {LayoutTextColorSnapshot | undefined} color - Effective authored colour, if any tier supplied one.
 * @param {LayoutThemeSnapshot | undefined} theme - Theme for the RGB view.
 * @returns {TextEffectiveColor} Reference plus RGB; falls back to `tx1` as PowerPoint's default text colour.
 */
function effectiveColor(color: LayoutTextColorSnapshot | undefined, theme: LayoutThemeSnapshot | undefined): TextEffectiveColor {
    const value: ColorValue = color === undefined ? { kind: 'scheme', val: 'tx1' } : color.value;
    const transforms: ReadonlyArray<ThemeColorTransform> = color === undefined ? [] : color.transforms;
    return { reference: toColorState(value, transforms), rgb: resolveLayoutColor(value, transforms, theme).color };
}

/**
 * Effective formatting of one run, field or the paragraph end.
 *
 * @param {ResolvedTextParagraph} paragraph - Resolved paragraph.
 * @param {LayoutTextCharacterSnapshot | undefined} item - Resolved content item, or the end properties.
 * @param {LayoutThemeSnapshot | undefined} theme - Theme for RGB views.
 * @returns {Object} Per-property effective values.
 */
function effectiveOf(paragraph: ResolvedTextParagraph, item: LayoutTextCharacterSnapshot | undefined,
                     theme: LayoutThemeSnapshot | undefined): {
    bold: boolean; italic: boolean; underline: TextUnderlineTypeValue; strikeType: TextStrikeTypeValue; fontSize: number; fontFamily: string;
    color: TextEffectiveColor;
} {
    const own: LayoutTextCharacterSnapshot = item === undefined ? {} : item;
    return {
        bold: own.bold !== undefined ? own.bold : paragraph.defaultBold,
        italic: own.italic !== undefined ? own.italic : paragraph.defaultItalic,
        underline: own.underline !== undefined ? own.underline : 'none',
        strikeType: own.strike !== undefined && isTextStrikeType(own.strike) ? own.strike : 'noStrike',
        fontSize: own.fontSizePt !== undefined ? own.fontSizePt : paragraph.defaultFontSizePt,
        fontFamily: own.fontFamily !== undefined ? own.fontFamily : paragraph.defaultFontFamily,
        color: effectiveColor(own.color !== undefined ? own.color : paragraph.defaultColor, theme)
    };
}

/**
 * @param {ResolvedTextBody} body - Resolved body of the shape.
 * @param {ReadonlyArray<TextFormatSegment & { index: number }>} segments - Selected paragraph slices with paragraph indices.
 * @param {LayoutThemeSnapshot | undefined} theme - Theme for RGB views.
 * @returns {TextEffectiveFormattingState} Common-or-mixed effective values.
 * @internal
 */
export function effectiveFormattingOf(body: ResolvedTextBody, segments: ReadonlyArray<TextFormatSegment & { readonly index: number }>,
                                      theme: LayoutThemeSnapshot | undefined): TextEffectiveFormattingState {
    const all: Array<ReturnType<typeof effectiveOf>> = [];
    segments.forEach((segment: TextFormatSegment & { readonly index: number }): void => {
        const paragraph: ResolvedTextParagraph | undefined = arrayAt(body.paragraphs, segment.index);
        if (paragraph === undefined) { return; }
        const content: ReadonlyArray<LayoutTextContentSnapshot> = paragraph.content === undefined ? [] : paragraph.content;
        const indices: number[] = segmentContentIndices(segment);
        if (indices.length === 0) { all.push(effectiveOf(paragraph, paragraph.endParagraphProperties, theme)); }
        indices.forEach((index: number): void => { all.push(effectiveOf(paragraph, arrayAt(content, index), theme)); });
    });
    if (all.length === 0) { all.push(effectiveOf(arrayAt(body.paragraphs, 0), undefined, theme)); }
    const common = <T>(pick: (value: ReturnType<typeof effectiveOf>) => T, key: (value: T) => string): T | TextFormatMixed => {
        const first: T = pick(all[0]);
        for (let i: number = 1; i < all.length; i++) { if (key(pick(all[i])) !== key(first)) { return TEXT_FORMAT_MIXED; } }
        return first;
    };
    const plain = (value: boolean | number | string): string => typeof value + ':' + String(value);
    return {
        bold: common<boolean>((v) => v.bold, plain), italic: common<boolean>((v) => v.italic, plain),
        underline: common<TextUnderlineTypeValue>((v) => v.underline, plain), strikeType: common<TextStrikeTypeValue>((v) => v.strikeType, plain),
        fontSize: common<number>((v) => v.fontSize, plain), fontName: common<string>((v) => v.fontFamily, plain),
        color: common((v) => v.color, (c: TextEffectiveColor): string => JSON.stringify(c))
    };
}
