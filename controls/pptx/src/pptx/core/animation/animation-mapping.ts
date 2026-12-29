/**
 * Mapping between {@link EffectType} / {@link EffectSubtype} and `p:cTn` preset attributes and behaviour trees.
 *
 * @remarks
 * Every `EffectType` except `Custom` has a template taken from PowerPoint's own output
 * (`animation-templates.ts`). The template carries `presetID`, `presetClass`, the default `presetSubtype` and the
 * behaviour tree. Effects with selectable directions list them in {@link VARIANTS}; the behaviour tree of a variant is the
 * template with the direction-dependent part replaced. An effect without variants accepts `EffectSubtype.None`
 * (and `NotDefined`) and writes its default subtype.
 * Citation: `pml.xsd` `CT_TLCommonTimeNodeData` (`presetID`, `presetClass`, `presetSubtype`); the ids and trees come
 * from PowerPoint output, not from the schema.
 *
 * @packageDocumentation
 */
import { EffectPresetClassType, EffectSubtype, EffectType } from './animation-enums';
import { EFFECT_TEMPLATES, EffectTemplate } from './animation-templates';

/** One supported effect. */
export interface EffectPreset {
    readonly type: EffectType;
    readonly id: number;
    readonly cls: EffectPresetClassType;
    /** `presetSubtype` PowerPoint writes by default. */
    readonly defaultValue: number;
    readonly iterate: string;
    readonly body: string;
    /** `presetSubtype` per selectable subtype (empty when the effect has none). */
    readonly subtypes: { readonly [subtype: number]: number };
    /** Whether the effect can be turned into an exit effect. */
    readonly exitable: boolean;
}

type Apply = (body: string) => string;

interface Variant {
    readonly subtype: EffectSubtype;
    readonly value: number;
    readonly apply: Apply;
}

const filter: (token: string) => Apply = (token: string): Apply => (body: string): string => body.replace(/filter="[^"]*"/, `filter="${token}"`);
const same: Apply = (body: string): string => body;

function fly(x: string, y: string): Apply {
    return (body: string): string => body
        .replace('<p:tav tm="0"><p:val><p:strVal val="#ppt_x"/>', `<p:tav tm="0"><p:val><p:strVal val="${x}"/>`)
        .replace('val="1+#ppt_h/2"', `val="${y}"`);
}

const swapAxes: Apply = (body: string): string => body.replace(/ppt_w|ppt_h/g, (m: string): string => (m === 'ppt_w' ? 'ppt_h' : 'ppt_w'));

const LEFT: string = '0-#ppt_w/2';
const RIGHT: string = '1+#ppt_w/2';
const TOP: string = '0-#ppt_h/2';
const BOTTOM: string = '1+#ppt_h/2';

const ZOOM_OUT_BOTTOM: string = '(6*min(max(#ppt_w*#ppt_h,.3),1)-7.4)/-.7';

function flt(value: string): string {
    return `<p:fltVal val="${value}"/>`;
}

function str(value: string): string {
    return `<p:strVal val="${value}"/>`;
}

function animOf(attribute: string, from: string, to: string): string {
    return `<p:anim calcmode="lin" valueType="num"><p:cBhvr><p:cTn dur="500" fill="hold" id="-1"/><p:tgtEl>@T</p:tgtEl><p:attrNameLst><p:attrName>${attribute}</p:attrName></p:attrNameLst></p:cBhvr>` +
        `<p:tavLst><p:tav tm="0"><p:val>${from}</p:val></p:tav><p:tav tm="100000"><p:val>${str(to)}</p:val></p:tav></p:tavLst></p:anim>`;
}

/** Adds `ppt_x` and `ppt_y` animations (to the shape's own position) after the size animations. */
function appendXY(x: string, y: string): Apply {
    return (body: string): string => body + animOf('ppt_x', x, '#ppt_x') + animOf('ppt_y', y, '#ppt_y');
}

/** Zoom: the size animations start from `factor` times the size instead of 0. */
function zoomFrom(factor: string): Apply {
    return (body: string): string => {
        let count: number = 0;
        return body.replace(/<p:tav tm="0"><p:val><p:fltVal val="0"\/>/g, (): string => {
            count++;
            return `<p:tav tm="0"><p:val>${str(`${factor}${count === 1 ? '#ppt_w' : '#ppt_h'}`)}`;
        });
    };
}

/** Stretch from an edge: the shape's position and the start of the size animations depend on the edge. */
function stretch(x: string, y: string, vertical: boolean): Apply {
    return (body: string): string => {
        const sized: string = vertical
            ? body.replace('<p:fltVal val="0"/>', str('#ppt_w')).replace('<p:tav tm="0"><p:val><p:strVal val="#ppt_h"/>', `<p:tav tm="0"><p:val>${flt('0')}`)
            : body;
        return sized.replace('<p:anim ', `${animOf('ppt_x', str(x), '#ppt_x')}${animOf('ppt_y', str(y), '#ppt_y')}<p:anim `);
    };
}

/** Colour change: `Instant` is not offered; `Gradual` blends in RGB; the cycle subtypes run through HSL. */
function colourVariants(): Variant[] {
    return [variant(EffectSubtype.GradualAndCycleClockwise, 6, same), variant(EffectSubtype.GradualAndCycleCounterClockwise, 10, (body: string): string => body.replace('dir="cw"', 'dir="ccw"')),
        variant(EffectSubtype.Gradual, 2, (body: string): string => body.replace(' clrSpc="hsl" dir="cw"', ' clrSpc="rgb"'))];
}

function instantFontSize(body: string): string {
    return body.replace('<p:anim to="1.5" calcmode="lin" valueType="num">', '<p:set>').replace('dur="2000" fill="hold"', 'dur="indefinite"')
        .replace('</p:cBhvr></p:anim>', `</p:cBhvr><p:to>${str('1.5')}</p:to></p:set>`);
}

function firstValue(from: string, to: string): Apply {
    return (body: string): string => body.replace(str(from), str(to));
}

function variant(subtype: EffectSubtype, value: number, apply: Apply): Variant {
    return { subtype, value, apply };
}

function inOut(name: string): Variant[] {
    return [variant(EffectSubtype.In, 16, filter(`${name}(in)`)), variant(EffectSubtype.Out, 32, filter(`${name}(out)`))];
}

function flyVariants(): Variant[] {
    return [
        variant(EffectSubtype.Bottom, 4, fly('#ppt_x', BOTTOM)), variant(EffectSubtype.Top, 1, fly('#ppt_x', TOP)),
        variant(EffectSubtype.Left, 8, fly(LEFT, '#ppt_y')), variant(EffectSubtype.Right, 2, fly(RIGHT, '#ppt_y')),
        variant(EffectSubtype.TopLeft, 9, fly(LEFT, TOP)), variant(EffectSubtype.TopRight, 3, fly(RIGHT, TOP)),
        variant(EffectSubtype.BottomLeft, 12, fly(LEFT, BOTTOM)), variant(EffectSubtype.BottomRight, 6, fly(RIGHT, BOTTOM))
    ];
}

/** Selectable subtypes per effect; the first entry whose value equals the template default needs no change. */
const VARIANTS: { [name: string]: Variant[] } = {
    Blinds: [variant(EffectSubtype.Horizontal, 10, same), variant(EffectSubtype.Vertical, 5, filter('blinds(vertical)'))],
    Checkerboard: [variant(EffectSubtype.Across, 10, same), variant(EffectSubtype.Vertical, 5, filter('checkerboard(down)'))],
    RandomBars: [variant(EffectSubtype.Horizontal, 10, same), variant(EffectSubtype.Vertical, 5, filter('randombar(vertical)'))],
    Box: inOut('box'),
    Circle: inOut('circle'),
    Diamond: inOut('diamond'),
    Plus: inOut('plus'),
    Wheel: [variant(EffectSubtype.Wheel1, 1, same), variant(EffectSubtype.Wheel2, 2, filter('wheel(2)')),
        variant(EffectSubtype.Wheel3, 3, filter('wheel(3)')), variant(EffectSubtype.Wheel4, 4, filter('wheel(4)')),
        variant(EffectSubtype.Wheel8, 8, filter('wheel(8)'))],
    Wipe: [variant(EffectSubtype.Bottom, 4, same), variant(EffectSubtype.Top, 1, filter('wipe(up)')),
        variant(EffectSubtype.Left, 8, filter('wipe(left)')), variant(EffectSubtype.Right, 2, filter('wipe(right)'))],
    Peek: [variant(EffectSubtype.Bottom, 4, same), variant(EffectSubtype.Top, 1, filter('slide(fromTop)')),
        variant(EffectSubtype.Left, 8, filter('slide(fromLeft)')), variant(EffectSubtype.Right, 2, filter('slide(fromRight)'))],
    Split: [variant(EffectSubtype.HorizontalIn, 26, same), variant(EffectSubtype.HorizontalOut, 42, filter('barn(outHorizontal)')),
        variant(EffectSubtype.VerticalIn, 21, filter('barn(inVertical)')), variant(EffectSubtype.VerticalOut, 37, filter('barn(outVertical)'))],
    Fly: flyVariants(),
    Crawl: [variant(EffectSubtype.Bottom, 4, fly('#ppt_x', BOTTOM)), variant(EffectSubtype.Top, 1, fly('#ppt_x', TOP)),
        variant(EffectSubtype.Left, 8, fly(LEFT, '#ppt_y')), variant(EffectSubtype.Right, 2, fly(RIGHT, '#ppt_y'))],
    Swivel: [variant(EffectSubtype.Horizontal, 10, same), variant(EffectSubtype.Vertical, 5, swapAxes)],
    Strips: [variant(EffectSubtype.DownLeft, 12, same), variant(EffectSubtype.DownRight, 6, filter('strips(downRight)')),
        variant(EffectSubtype.UpLeft, 9, filter('strips(upLeft)')), variant(EffectSubtype.UpRight, 3, filter('strips(upRight)'))],
    Stretch: [variant(EffectSubtype.Across, 10, same), variant(EffectSubtype.Right, 2, stretch('#ppt_x+#ppt_w/2', '#ppt_y', false)),
        variant(EffectSubtype.Left, 8, stretch('#ppt_x-#ppt_w/2', '#ppt_y', false)), variant(EffectSubtype.Top, 1, stretch('#ppt_x', '#ppt_y-#ppt_h/2', true)),
        variant(EffectSubtype.Bottom, 4, stretch('#ppt_x', '#ppt_y+#ppt_h/2', true))],
    Zoom: [variant(EffectSubtype.In, 16, same), variant(EffectSubtype.Out, 32, zoomFrom('4*')), variant(EffectSubtype.InSlightly, 272, zoomFrom('2/3*')),
        variant(EffectSubtype.InCenter, 528, appendXY(flt('0.5'), flt('0.5'))),
        variant(EffectSubtype.OutBottom, 36, (body: string): string => appendXY(flt('0.5'), str(`1+${ZOOM_OUT_BOTTOM}*#ppt_h/2`))(zoomFrom(`${ZOOM_OUT_BOTTOM}*`)(body)))],
    ChangeFillColor: colourVariants(),
    ChangeFontColor: colourVariants(),
    ChangeLineColor: colourVariants(),
    ChangeFontSize: [variant(EffectSubtype.Gradual, 2, same), variant(EffectSubtype.Instant, 1, instantFontSize)],
    ChangeFontStyle: [variant(EffectSubtype.FontBold, 1, same), variant(EffectSubtype.FontItalic, 0, firstValue('normal', 'italic')),
        variant(EffectSubtype.FontUnderline, 2, firstValue('false', 'true'))]
};

const CLASS_BY_TOKEN: { [token: string]: EffectPresetClassType } = {
    entr: EffectPresetClassType.Entrance, exit: EffectPresetClassType.Exit, emph: EffectPresetClassType.Emphasis, path: EffectPresetClassType.Path
};

/** Class tokens the writer supports. */
export const CLASS_TOKENS: { [cls: number]: string } = {};
CLASS_TOKENS[EffectPresetClassType.Entrance] = 'entr';
CLASS_TOKENS[EffectPresetClassType.Exit] = 'exit';
CLASS_TOKENS[EffectPresetClassType.Emphasis] = 'emph';
CLASS_TOKENS[EffectPresetClassType.Path] = 'path';

const EXITABLE: RegExp = /^<p:set>(?:(?!<\/p:set>).)*<\/p:set>(?:<p:animEffect [^>]*>(?:(?!<\/p:animEffect>).)*<\/p:animEffect>)?$/;

function buildPreset(template: EffectTemplate): EffectPreset {
    const subtypes: { [subtype: number]: number } = {};
    const list: Variant[] = VARIANTS[template.name] === undefined ? [] : VARIANTS[template.name];
    for (let i: number = 0; i < list.length; i++) { subtypes[list[i].subtype] = list[i].value; }
    return {
        type: EffectType[template.name as keyof typeof EffectType], id: template.id, cls: CLASS_BY_TOKEN[template.cls],
        defaultValue: template.sub, iterate: template.iterate, body: template.body, subtypes,
        exitable: template.cls === 'entr' && EXITABLE.test(template.body)
    };
}

/** Supported effects. */
export const EFFECT_PRESETS: ReadonlyArray<EffectPreset> = EFFECT_TEMPLATES.map(buildPreset);

/**
 * @internal
 * @param {EffectType} type - Effect type.
 * @returns {EffectPreset | undefined} Preset, or `undefined` when unsupported (`Custom` or not a member).
 */
export function presetForType(type: EffectType): EffectPreset | undefined {
    for (let i: number = 0; i < EFFECT_PRESETS.length; i++) {
        if (EFFECT_PRESETS[i].type === type) { return EFFECT_PRESETS[i]; }
    }
    return undefined;
}

/**
 * Looks a preset up by the attributes of a `p:cTn`. An exit effect uses the entrance preset it was made from.
 *
 * @internal
 * @param {number} id - `presetID`.
 * @param {string | undefined} token - `presetClass`.
 * @returns {EffectPreset | undefined} Preset, or `undefined` when unknown.
 */
export function presetForId(id: number, token: string | undefined): EffectPreset | undefined {
    const cls: EffectPresetClassType = token === 'exit' ? EffectPresetClassType.Entrance : classFromToken(token);
    for (let i: number = 0; i < EFFECT_PRESETS.length; i++) {
        if (EFFECT_PRESETS[i].id === id && EFFECT_PRESETS[i].cls === cls) { return EFFECT_PRESETS[i]; }
    }
    return undefined;
}

/**
 * @internal
 * @param {EffectPreset} preset - Preset.
 * @param {number} value - `presetSubtype`.
 * @returns {EffectSubtype} Matching subtype; `None` for the default of an effect without variants, else `NotDefined`.
 */
export function subtypeForValue(preset: EffectPreset, value: number): EffectSubtype {
    const keys: string[] = Object.keys(preset.subtypes);
    for (let i: number = 0; i < keys.length; i++) {
        if (preset.subtypes[Number(keys[i])] === value) { return Number(keys[i]); }
    }
    return keys.length === 0 && value === preset.defaultValue ? EffectSubtype.None : EffectSubtype.NotDefined;
}

/**
 * Whether the preset accepts a subtype: one of its own, or `None` / `NotDefined` meaning "the default".
 *
 * @internal
 * @param {EffectPreset} preset - Preset.
 * @param {EffectSubtype} subtype - Subtype.
 * @returns {boolean} Result.
 */
export function acceptsSubtype(preset: EffectPreset, subtype: EffectSubtype): boolean {
    return subtype in preset.subtypes || subtype === EffectSubtype.None || subtype === EffectSubtype.NotDefined;
}

/**
 * @internal
 * @param {EffectPreset} preset - Preset.
 * @returns {string} Names of the subtypes the preset accepts, for messages.
 */
export function describeSubtypes(preset: EffectPreset): string {
    const names: string[] = ['None'].concat(Object.keys(preset.subtypes).map((key: string): string => EffectSubtype[Number(key)]));
    return names.join(', ');
}

/**
 * @internal
 * @param {string | undefined} token - `presetClass`.
 * @returns {EffectPresetClassType} Class.
 */
export function classFromToken(token: string | undefined): EffectPresetClassType {
    return token !== undefined && token in CLASS_BY_TOKEN ? CLASS_BY_TOKEN[token] : EffectPresetClassType.None;
}

/** Where an effect points: a shape id, optionally one paragraph. */
export interface EffectTarget {
    readonly spid: string;
    readonly paragraph?: number;
}

/** The pieces of an effect node that depend on the preset. */
export interface EffectParts {
    readonly presetId: number;
    readonly presetClass: string;
    readonly presetSubtype: number;
    readonly iterate: string;
    readonly children: string;
}

function spTgtXml(target: EffectTarget): string {
    const inner: string = target.paragraph === undefined ? '' : `<p:txEl><p:pRg st="${target.paragraph}" end="${target.paragraph}"/></p:txEl>`;
    return inner === '' ? `<p:spTgt spid="${target.spid}"/>` : `<p:spTgt spid="${target.spid}">${inner}</p:spTgt>`;
}

/**
 * Preset attributes and behaviour nodes for an effect.
 *
 * @internal
 * @param {EffectPreset} preset - Effect.
 * @param {EffectSubtype} subtype - Subtype; `None` / `NotDefined` use the default.
 * @param {EffectPresetClassType} cls - Class to write; `Exit` is only valid for an exitable preset.
 * @param {EffectTarget} target - Target.
 * @returns {EffectParts} Parts, with time-node ids left as `-1`.
 */
export function effectParts(preset: EffectPreset, subtype: EffectSubtype, cls: EffectPresetClassType, target: EffectTarget): EffectParts {
    const list: Variant[] = VARIANTS[EffectType[preset.type]] === undefined ? [] : VARIANTS[EffectType[preset.type]];
    let body: string = preset.body;
    let value: number = preset.defaultValue;
    for (let i: number = 0; i < list.length; i++) {
        if (list[i].subtype === subtype) { body = list[i].apply(body); value = list[i].value; }
    }
    if (cls === EffectPresetClassType.Exit) {
        const dur: RegExpMatchArray | null = body.match(/<p:animEffect [^>]*>.*?<p:cTn dur="(\d+)"/);
        const delay: number = dur === null ? 0 : Math.max(Number(dur[1]) - 1, 0);
        body = body.replace('val="visible"', 'val="hidden"').replace('transition="in"', 'transition="out"')
            .replace('<p:cond delay="0"/>', `<p:cond delay="${delay}"/>`);
    }
    return {
        presetId: preset.id, presetClass: CLASS_TOKENS[cls], presetSubtype: value, iterate: preset.iterate,
        children: body.split('@T').join(spTgtXml(target))
    };
}
