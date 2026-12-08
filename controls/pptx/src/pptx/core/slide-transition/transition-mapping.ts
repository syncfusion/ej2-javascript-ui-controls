/**
 * Central mapping between the transition enums and Open XML.
 *
 * @remarks
 * One table ({@link RULES}) describes every supported effect: the element it is
 * written as, the attributes that identify it, and the attributes each
 * {@link TransitionEffectOption} writes. Reading and writing both use this table, so
 * a new effect is one new row.
 *
 * Citation: ECMA-376 Transitional `pml.xsd` `CT_SlideTransition` (ECMA-376 effects);
 * `[MS-PPTX]` 2.2.1 and 2.3.1 (`p14` effects, `p14:dur`), 2.4.1.5 / 2.4.3.8
 * (`p15:prstTrans`), 2.6.1.1 (`p159:morph`).
 *
 * @packageDocumentation
 */
import { PML_NS } from '../presentation/constants';
import { TransitionEffect, TransitionEffectOption, TransitionSpeed } from './transition-enums';

/** `p14` (PowerPoint 2010) namespace. `[MS-PPTX]` 2.3. */
export const P14_TRANSITION_NS: string = 'http://schemas.microsoft.com/office/powerpoint/2010/main';
/** `p15` (PowerPoint 2012) namespace. `[MS-PPTX]` 2.4. */
export const P15_TRANSITION_NS: string = 'http://schemas.microsoft.com/office/powerpoint/2012/main';
/** `p159` (PowerPoint 2015) namespace. `[MS-PPTX]` 2.6. */
export const P159_TRANSITION_NS: string = 'http://schemas.microsoft.com/office/powerpoint/2015/09/main';

/** Namespace family of a transition effect element. */
export type TransitionFamily = 'p' | 'p14' | 'p15' | 'p159';

/** Attribute name to attribute value. */
export interface TransitionAttributes {
    [name: string]: string;
}

/** What one {@link TransitionEffectOption} writes. */
export interface TransitionOptionRule {
    readonly option: TransitionEffectOption;
    readonly attributes: TransitionAttributes;
}

/** One effect row. */
export interface TransitionRule {
    readonly effect: TransitionEffect;
    readonly family: TransitionFamily;
    readonly element: string;
    /** Attributes that identify the effect among rules sharing one element. */
    readonly fixed: TransitionAttributes;
    /** Schema defaults used to identify the effect when `fixed` attributes are absent. */
    readonly defaults: TransitionAttributes;
    readonly options: ReadonlyArray<TransitionOptionRule>;
    /** Option written when none is set and the schema requires an attribute. */
    readonly requiredOption?: TransitionEffectOption;
}

/** Namespace and conventional prefix for a family. */
export interface TransitionFamilyInfo {
    readonly uri: string;
    readonly prefix: string;
}

/**
 * @param {TransitionFamily} family - Effect family.
 * @returns {TransitionFamilyInfo} Namespace URI and prefix (also the `Requires` token for extension families).
 */
export function familyInfo(family: TransitionFamily): TransitionFamilyInfo {
    switch (family) {
    case 'p14': return { uri: P14_TRANSITION_NS, prefix: 'p14' };
    case 'p15': return { uri: P15_TRANSITION_NS, prefix: 'p15' };
    case 'p159': return { uri: P159_TRANSITION_NS, prefix: 'p159' };
    default: return { uri: PML_NS, prefix: 'p' };
    }
}

const O: typeof TransitionEffectOption = TransitionEffectOption;
const E: typeof TransitionEffect = TransitionEffect;

function opt(option: TransitionEffectOption, attributes: TransitionAttributes): TransitionOptionRule {
    return { option, attributes };
}
function rule(effect: TransitionEffect, family: TransitionFamily, element: string, options: TransitionOptionRule[],
              fixed: TransitionAttributes = {}, defaults: TransitionAttributes = {}, requiredOption?: TransitionEffectOption): TransitionRule {
    return { effect, family, element, fixed, defaults, options, requiredOption };
}
function dirs(pairs: Array<[TransitionEffectOption, string]>, name: string = 'dir'): TransitionOptionRule[] {
    return pairs.map((pair: [TransitionEffectOption, string]): TransitionOptionRule => {
        const attributes: TransitionAttributes = {};
        attributes[name] = pair[1];
        return opt(pair[0], attributes);
    });
}
const SIDES: Array<[TransitionEffectOption, string]> = [[O.Left, 'l'], [O.Up, 'u'], [O.Right, 'r'], [O.Down, 'd']];
const CORNERS: Array<[TransitionEffectOption, string]> = [[O.LeftUp, 'lu'], [O.RightUp, 'ru'], [O.LeftDown, 'ld'], [O.RightDown, 'rd']];
const LEFT_RIGHT: Array<[TransitionEffectOption, string]> = [[O.Left, 'l'], [O.Right, 'r']];
const ORIENT: Array<[TransitionEffectOption, string]> = [[O.Horizontal, 'horz'], [O.Vertical, 'vert']];
const IN_OUT: Array<[TransitionEffectOption, string]> = [[O.In, 'in'], [O.Out, 'out']];
/** PowerPoint names the checkerboard directions Across and Down; they share `horz` and `vert`. Reads report Horizontal/Vertical. */
const CHECKER_ALIASES: Array<[TransitionEffectOption, string]> = [[O.Across, 'horz'], [O.Down, 'vert']];
const CENTER: [TransitionEffectOption, string] = [O.Center, 'center'];
const RIPPLE: Array<[TransitionEffectOption, string]> = [CENTER].concat(CORNERS);
const EIGHT: Array<[TransitionEffectOption, string]> = SIDES.concat(CORNERS);

function wheelSpokes(): TransitionOptionRule[] {
    return [opt(O.Spoke1, { spokes: '1' }), opt(O.Spokes2, { spokes: '2' }), opt(O.Spokes3, { spokes: '3' }),
        opt(O.Spokes4, { spokes: '4' }), opt(O.Spokes8, { spokes: '8' })];
}
function prism(effect: TransitionEffect, isContent: string, isInverted: string): TransitionRule {
    return rule(effect, 'p14', 'prism', dirs(SIDES), { isContent, isInverted }, { isContent: '0', isInverted: '0' });
}
function preset(effect: TransitionEffect, prst: string): TransitionRule {
    return rule(effect, 'p15', 'prstTrans', [], { prst });
}

/** Every supported effect. A rule's order is also the preference order when reading. */
const RULES: ReadonlyArray<TransitionRule> = [
    rule(E.Blinds, 'p', 'blinds', dirs(ORIENT)),
    rule(E.Checkerboard, 'p', 'checker', dirs(ORIENT.concat(CHECKER_ALIASES))),
    rule(E.Circle, 'p', 'circle', []),
    rule(E.Comb, 'p', 'comb', dirs(ORIENT)),
    rule(E.Cover, 'p', 'cover', dirs(EIGHT)),
    rule(E.Cut, 'p', 'cut', [opt(O.ThroughBlack, { thruBlk: '1' })]),
    rule(E.Diamond, 'p', 'diamond', []),
    rule(E.Dissolve, 'p', 'dissolve', []),
    rule(E.FadeAway, 'p', 'fade', [opt(O.ThroughBlack, { thruBlk: '1' }), opt(O.Smoothly, { thruBlk: '0' })], {}, { thruBlk: '0' }),
    rule(E.Newsflash, 'p', 'newsflash', []),
    rule(E.Plus, 'p', 'plus', []),
    rule(E.Push, 'p', 'push', dirs(SIDES)),
    rule(E.Random, 'p', 'random', []),
    rule(E.RandomBars, 'p', 'randomBar', dirs(ORIENT)),
    rule(E.Split, 'p', 'split', [opt(O.HorizontalOut, { orient: 'horz', dir: 'out' }), opt(O.HorizontalIn, { orient: 'horz', dir: 'in' }),
        opt(O.VerticalOut, { orient: 'vert', dir: 'out' }), opt(O.VerticalIn, { orient: 'vert', dir: 'in' })], {},
        { orient: 'horz', dir: 'out' }),
    rule(E.Strips, 'p', 'strips', dirs(CORNERS)),
    rule(E.Wedge, 'p', 'wedge', []),
    rule(E.Wheel, 'p', 'wheel', wheelSpokes()),
    rule(E.Wheel, 'p14', 'wheelReverse', [opt(O.Reverse1Spoke, { spokes: '1' })]),
    rule(E.Wipe, 'p', 'wipe', dirs(SIDES)),
    rule(E.Zoom, 'p', 'zoom', dirs(IN_OUT)),
    rule(E.Uncover, 'p', 'pull', dirs(EIGHT)),
    rule(E.Vortex, 'p14', 'vortex', dirs(SIDES)),
    rule(E.Switch, 'p14', 'switch', dirs(LEFT_RIGHT)),
    rule(E.Flip, 'p14', 'flip', dirs(LEFT_RIGHT)),
    rule(E.Ripple, 'p14', 'ripple', dirs(RIPPLE)),
    rule(E.Honeycomb, 'p14', 'honeycomb', []),
    prism(E.Cube, '0', '0'),
    prism(E.Box, '1', '0'),
    prism(E.Rotate, '0', '1'),
    prism(E.Orbit, '1', '1'),
    rule(E.Doors, 'p14', 'doors', dirs(ORIENT)),
    rule(E.Window, 'p14', 'window', dirs(ORIENT)),
    rule(E.FerrisWheel, 'p14', 'ferris', dirs(LEFT_RIGHT)),
    rule(E.Gallery, 'p14', 'gallery', dirs(LEFT_RIGHT)),
    rule(E.Conveyor, 'p14', 'conveyor', dirs(LEFT_RIGHT)),
    rule(E.Pan, 'p14', 'pan', dirs(SIDES)),
    rule(E.GlitterDiamond, 'p14', 'glitter', dirs(SIDES), { pattern: 'diamond' }, { pattern: 'diamond' }),
    rule(E.GlitterHexagon, 'p14', 'glitter', dirs(SIDES), { pattern: 'hexagon' }, { pattern: 'diamond' }),
    rule(E.Warp, 'p14', 'warp', dirs(IN_OUT)),
    rule(E.FlyThrough, 'p14', 'flythrough', [opt(O.In, { dir: 'in', hasBounce: '0' }), opt(O.Out, { dir: 'out', hasBounce: '0' }),
        opt(O.InBounce, { dir: 'in', hasBounce: '1' }), opt(O.OutBounce, { dir: 'out', hasBounce: '1' })], {},
        { dir: 'in', hasBounce: '0' }),
    rule(E.Flashbulb, 'p14', 'flash', []),
    rule(E.Shred, 'p14', 'shred', [opt(O.StripsIn, { pattern: 'strip', dir: 'in' }), opt(O.StripsOut, { pattern: 'strip', dir: 'out' }),
        opt(O.RectangleIn, { pattern: 'rectangle', dir: 'in' }), opt(O.RectangleOut, { pattern: 'rectangle', dir: 'out' })], {},
        { pattern: 'strip', dir: 'in' }),
    rule(E.Reveal, 'p14', 'reveal', [opt(O.SmoothLeft, { thruBlk: '0', dir: 'l' }), opt(O.SmoothRight, { thruBlk: '0', dir: 'r' }),
        opt(O.BlackLeft, { thruBlk: '1', dir: 'l' }), opt(O.BlackRight, { thruBlk: '1', dir: 'r' })], {},
        { thruBlk: '0', dir: 'l' }),
    preset(E.FallOver, 'fallOver'),
    preset(E.Drape, 'drape'),
    preset(E.Curtains, 'curtains'),
    preset(E.Wind, 'wind'),
    preset(E.Prestige, 'prestige'),
    preset(E.Fracture, 'fracture'),
    preset(E.Crush, 'crush'),
    preset(E.PeelOff, 'peelOff'),
    preset(E.PageCurlSingle, 'pageCurlSingle'),
    preset(E.PageCurlDouble, 'pageCurlDouble'),
    preset(E.Origami, 'origami'),
    preset(E.Airplane, 'airplane'),
    rule(E.Morph, 'p159', 'morph', dirs([[O.ByObject, 'byObject'], [O.ByWord, 'byWord'], [O.ByChar, 'byChar']], 'option'), {}, {}, O.ByObject)
];

/**
 * @param {TransitionEffect} effect - Effect to look up.
 * @returns {TransitionRule | undefined} The rule that writes the effect by default, if supported.
 */
export function ruleForEffect(effect: TransitionEffect): TransitionRule | undefined {
    for (let i: number = 0; i < RULES.length; i++) {
        if (RULES[i].effect === effect) { return RULES[i]; }
    }
    return undefined;
}

/**
 * @param {TransitionEffect} effect - Effect.
 * @param {TransitionEffectOption} option - Option.
 * @returns {TransitionRule | undefined} The rule of `effect` that can write `option`; `None` selects the default rule.
 */
export function ruleForOption(effect: TransitionEffect, option: TransitionEffectOption): TransitionRule | undefined {
    if (option === TransitionEffectOption.None) { return ruleForEffect(effect); }
    for (let i: number = 0; i < RULES.length; i++) {
        if (RULES[i].effect !== effect) { continue; }
        for (let j: number = 0; j < RULES[i].options.length; j++) {
            if (RULES[i].options[j].option === option) { return RULES[i]; }
        }
    }
    return undefined;
}

/**
 * @param {TransitionRule} source - Rule.
 * @param {TransitionEffectOption} option - Option (`None` yields only the identifying attributes).
 * @returns {TransitionAttributes} Attributes to write on the effect element.
 */
export function attributesFor(source: TransitionRule, option: TransitionEffectOption): TransitionAttributes {
    const result: TransitionAttributes = {};
    copyAttributes(source.fixed, result);
    const chosen: TransitionEffectOption = option === TransitionEffectOption.None && source.requiredOption !== undefined
        ? source.requiredOption : option;
    for (let i: number = 0; i < source.options.length; i++) {
        if (source.options[i].option === chosen) { copyAttributes(source.options[i].attributes, result); }
    }
    return result;
}

function copyAttributes(from: TransitionAttributes, to: TransitionAttributes): void {
    const keys: string[] = Object.keys(from);
    for (let i: number = 0; i < keys.length; i++) { to[keys[i]] = from[keys[i]]; }
}

/**
 * @param {TransitionFamily} family - Namespace family of an element found in a transition.
 * @param {string} element - Local name.
 * @param {(name: string) => string | undefined} read - Reads an attribute value (booleans normalised to `1`/`0`).
 * @returns {{ effect: TransitionEffect; option: TransitionEffectOption } | undefined} Recognised effect, or `undefined` when unsupported.
 */
export function effectFromElement(family: TransitionFamily, element: string,
                                  read: (name: string) => string | undefined): { effect: TransitionEffect; option: TransitionEffectOption } | undefined {
    for (let i: number = 0; i < RULES.length; i++) {
        const candidate: TransitionRule = RULES[i];
        if (candidate.family !== family || candidate.element !== element || !fixedMatches(candidate, read)) { continue; }
        return { effect: candidate.effect, option: optionFrom(candidate, read) };
    }
    return undefined;
}

function fixedMatches(candidate: TransitionRule, read: (name: string) => string | undefined): boolean {
    const names: string[] = Object.keys(candidate.fixed);
    for (let i: number = 0; i < names.length; i++) {
        const actual: string | undefined = read(names[i]);
        const effective: string | undefined = actual === undefined ? candidate.defaults[names[i]] : actual;
        if (effective !== candidate.fixed[names[i]]) { return false; }
    }
    return true;
}

/**
 * An option matches when every attribute it writes is present with that value, or is absent but equal to the schema
 * default, provided at least one is present. A missing attribute alone is never reported as an option.
 */
function optionFrom(candidate: TransitionRule, read: (name: string) => string | undefined): TransitionEffectOption {
    for (let i: number = 0; i < candidate.options.length; i++) {
        const names: string[] = Object.keys(candidate.options[i].attributes);
        let present: boolean = false;
        let matches: boolean = true;
        for (let j: number = 0; j < names.length; j++) {
            const actual: string | undefined = read(names[j]);
            if (actual === undefined) {
                if (candidate.defaults[names[j]] !== candidate.options[i].attributes[names[j]]) { matches = false; }
            }
            else if (actual === candidate.options[i].attributes[names[j]]) { present = true; }
            else { matches = false; }
        }
        if (matches && present) { return candidate.options[i].option; }
    }
    return TransitionEffectOption.None;
}

const SPEED_TOKENS: Array<[TransitionSpeed, string]> = [[TransitionSpeed.Slow, 'slow'], [TransitionSpeed.Medium, 'med'], [TransitionSpeed.Fast, 'fast']];

/**
 * @param {string | undefined} token - `ST_TransitionSpeed` token.
 * @returns {TransitionSpeed} Matching speed; unknown or absent is `None`.
 */
export function speedFromToken(token: string | undefined): TransitionSpeed {
    for (let i: number = 0; i < SPEED_TOKENS.length; i++) {
        if (SPEED_TOKENS[i][1] === token) { return SPEED_TOKENS[i][0]; }
    }
    return TransitionSpeed.None;
}

/**
 * @param {TransitionSpeed} speed - Speed.
 * @returns {string | undefined} `ST_TransitionSpeed` token, or `undefined` for `None`.
 */
export function speedToToken(speed: TransitionSpeed): string | undefined {
    for (let i: number = 0; i < SPEED_TOKENS.length; i++) {
        if (SPEED_TOKENS[i][0] === speed) { return SPEED_TOKENS[i][1]; }
    }
    return undefined;
}

/**
 * @param {TransitionEffect} effect - Effect.
 * @returns {boolean} `true` when the effect is written in a `p14`, `p15` or `p159` namespace and needs `mc:AlternateContent`.
 */
export function needsExtension(effect: TransitionEffect): boolean {
    const found: TransitionRule | undefined = ruleForEffect(effect);
    return found !== undefined && found.family !== 'p';
}
