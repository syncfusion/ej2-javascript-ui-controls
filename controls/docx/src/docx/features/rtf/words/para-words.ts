/* eslint-disable security/detect-object-injection -- lookups by control-word key into fixed tables guarded by hasOwnProperty */
import { BorderStyle, ShadingPattern, TabJustification, TabLeader } from '../../document/paragraph-format';
import { _applyFrameWord } from './frame-words';
import { _RtfColorTable } from '../dest/color-table';
import {
    _newTabStop, _RtfBorderEdge, _RtfParagraphBorder, _RtfParagraphFormat, _RtfParagraphState, _RtfTabStop, _RTF_BORDER_EDGES
} from '../state/paragraph-state';

type Handler = (state: _RtfParagraphState, value: string | null, colors: _RtfColorTable) => void;

/**
 * Implementation helper.
 *
 * @param {string | null} value - The value.
 * @returns {number} The result.
 */
function toInt(value: string | null): number {
    return value === null ? 0 : Number(value);
}

/**
 * A flag word: no parameter or a non-zero parameter turns it on, 0 turns it off.
 *
 * @param {string | null} value - The value.
 * @returns {boolean} The result.
 */
function isOn(value: string | null): boolean {
    return value === null || toInt(value) !== 0;
}

/**
 * Implementation helper.
 *
 * @param {string | null} value - The value.
 * @returns {number} The result.
 */
function twips(value: string | null): number {
    return toInt(value) / 20;
}

/**
 * Implementation helper.
 *
 * @param {number} red - The red.
 * @param {number} green - The green.
 * @param {number} blue - The blue.
 * @returns {string} The result.
 */
function hex(red: number, green: number, blue: number): string {
    const part: (n: number) => string = (n: number): string => {
        const c: number = Math.max(0, Math.min(255, Math.round(n)));
        return (c < 16 ? '0' : '') + c.toString(16).toUpperCase();
    };
    return part(red) + part(green) + part(blue);
}

/** Percent shadings the DOM can store. A value between two of them takes the nearer one, ties go to the higher. */
const SHADING_PERCENTS: number[] = [5, 10, 12, 15, 20, 25, 30, 35, 37, 40, 45, 50, 55, 60, 62, 65, 70, 75, 80, 85, 87, 90, 95];
const SHADING_NAMES: ShadingPattern[] = ['pct5', 'pct10', 'pct12', 'pct15', 'pct20', 'pct25', 'pct30', 'pct35', 'pct37', 'pct40', 'pct45', 'pct50',
    'pct55', 'pct60', 'pct62', 'pct65', 'pct70', 'pct75', 'pct80', 'pct85', 'pct87', 'pct90', 'pct95'];

/**
 * The pattern words (`\bghoriz` and so on) and the DOM shading each selects. Light patterns are the thin* names in the
 * DOM, dark ones the plain names (Word's own mapping). The table words use the same names behind a `cl` or `tr` prefix.
 *
 * @private
 */
export const _RTF_PATTERN_WORDS: { [word: string]: ShadingPattern } = {
    bgcross: 'thinHorzCross', bgdkcross: 'horzCross', bgdcross: 'thinDiagCross', bgdkdcross: 'diagCross',
    bgbdiag: 'thinReverseDiagStripe', bgdkbdiag: 'reverseDiagStripe', bgfdiag: 'thinDiagStripe', bgdkfdiag: 'diagStripe',
    bghoriz: 'thinHorzStripe', bgdkhoriz: 'horzStripe', bgvert: 'thinVertStripe', bgdkvert: 'vertStripe'
};

/**
 * The shading a `\shadingN` style value (hundredths of a percent) stands for.
 *
 * @param {number} n - The value.
 * @returns {ShadingPattern} The pattern.
 * @private
 */
export function _shadingPatternOf(n: number): ShadingPattern {
    return shadingPatternOf(n);
}

/**
 * Implementation helper.
 *
 * @param {string | null} value - The value.
 * @returns {ShadingPattern} The result.
 */
function shadingPattern(value: string | null): ShadingPattern {
    return shadingPatternOf(toInt(value));
}

/**
 * Implementation helper.
 *
 * @param {number} n - The value.
 * @returns {ShadingPattern} The result.
 */
function shadingPatternOf(n: number): ShadingPattern {
    if (n === 10000) {
        return 'solid';
    }
    // Only exact steps of 2.5 percent (250) are shadings; anything else is none, as in the reference.
    if (n < 250 || n > 9750 || n % 250 !== 0) {
        return 'clear';
    }
    const percent: number = n / 100;
    let best: number = 0;
    for (let i: number = 1; i < SHADING_PERCENTS.length; i++) {
        if (Math.abs(SHADING_PERCENTS[i] - percent) <= Math.abs(SHADING_PERCENTS[best] - percent)) {
            best = i;
        }
    }
    return SHADING_NAMES[best];
}

/**
 * Implementation helper.
 *
 * @param {_RtfParagraphState} state - The state.
 * @param {string | null} value - The value.
 * @param {number} sign - The sign.
 * @param {boolean} left - The left.
 * @returns {void}
 */
function indent(state: _RtfParagraphState, value: string | null, sign: number, left: boolean): void {
    const points: number = sign * twips(value);
    // With a right-to-left paragraph (\rtlpar before it) the logical left indent is the right one.
    const toLeft: boolean = state.pf.bidi === true ? !left : left;
    if (toLeft) {
        state.pf.leftIndent = points;
    } else {
        state.pf.rightIndent = points;
    }
}

/**
 * Implementation helper.
 *
 * @param {'left' | 'center' | 'right' | 'justify'} value - The value.
 * @returns {Handler} The result.
 */
function align(value: 'left' | 'center' | 'right' | 'justify'): Handler {
    return (state: _RtfParagraphState): void => { state.pf.alignment = value; };
}

/**
 * Builds the handler of a flag word whose parameter 0 turns it off.
 *
 * @param {Function} setter - Sets the property from the flag.
 * @returns {Handler} The handler.
 */
function flag(setter: (pf: _RtfParagraphFormat, on: boolean) => void): Handler {
    return (state: _RtfParagraphState, value: string | null): void => { setter(state.pf, isOn(value)); };
}

/**
 * Implementation helper.
 *
 * @param {ShadingPattern} name - The name.
 * @returns {Handler} The result.
 */
function pattern(name: ShadingPattern): Handler {
    return (state: _RtfParagraphState): void => { state.pf.shadingPattern = name; };
}

/**
 * Implementation helper.
 *
 * @param {TabLeader} value - The value.
 * @returns {Handler} The result.
 */
function leader(value: TabLeader): Handler {
    return (state: _RtfParagraphState): void => { state.pendingTab.leader = value; };
}

/**
 * Implementation helper.
 *
 * @param {TabJustification} value - The value.
 * @returns {Handler} The result.
 */
function justification(value: TabJustification): Handler {
    return (state: _RtfParagraphState): void => { state.pendingTab.justification = value; };
}

/** The largest tab position the reference stores, in points. */
const MAX_TAB_POSITION: number = 1584.05;

/**
 * Implementation helper.
 *
 * @param {_RtfParagraphState} state - The state.
 * @param {number} position - The position.
 * @param {boolean} bar - The bar.
 * @returns {void}
 */
function commitTab(state: _RtfParagraphState, position: number, bar: boolean): void {
    if (position > -MAX_TAB_POSITION && position < MAX_TAB_POSITION) {
        const stop: _RtfTabStop = {
            position: position,
            justification: bar ? TabJustification.Bar : state.pendingTab.justification,
            leader: state.pendingTab.leader
        };
        state.tabs.push(stop);
    }
    state.pendingTab = _newTabStop();
}

const HANDLERS: { [word: string]: Handler } = {
    ql: align('left'),
    qc: align('center'),
    qr: align('right'),
    qj: align('justify'),
    // The DOM has no distribute, Thai or Kashida justification; they become justified (DV-019).
    qd: align('justify'),
    qt: align('justify'),
    qk: align('justify'),
    ltrpar: (state: _RtfParagraphState): void => { state.pf.bidi = false; },
    rtlpar: (state: _RtfParagraphState): void => { state.pf.bidi = true; },
    fi: (state: _RtfParagraphState, value: string | null): void => { state.pf.firstLineIndent = twips(value); },
    'fi-': (state: _RtfParagraphState, value: string | null): void => { state.pf.firstLineIndent = -twips(value); },
    li: (state: _RtfParagraphState, value: string | null): void => { indent(state, value, 1, true); },
    'li-': (state: _RtfParagraphState, value: string | null): void => { indent(state, value, -1, true); },
    ri: (state: _RtfParagraphState, value: string | null): void => { indent(state, value, 1, false); },
    'ri-': (state: _RtfParagraphState, value: string | null): void => { indent(state, value, -1, false); },
    lin: (state: _RtfParagraphState, value: string | null): void => { state.pf.leftIndent = twips(value); },
    rin: (state: _RtfParagraphState, value: string | null): void => { state.pf.rightIndent = twips(value); },
    indmirror: (state: _RtfParagraphState): void => { state.pf.mirrorIndents = true; },
    sa: (state: _RtfParagraphState, value: string | null): void => { state.pf.spaceAfter = twips(value); },
    sb: (state: _RtfParagraphState, value: string | null): void => { state.pf.spaceBefore = twips(value); },
    // The reference can only turn these on; the spec also has 0 for off (DV-020).
    saauto: (state: _RtfParagraphState, value: string | null): void => {
        if (value !== null) { state.pf.spaceAfterAuto = toInt(value) === 1 ? true : toInt(value) === 0 ? false : state.pf.spaceAfterAuto; }
    },
    sbauto: (state: _RtfParagraphState, value: string | null): void => {
        if (value !== null) {
            state.pf.spaceBeforeAuto = toInt(value) === 1 ? true : toInt(value) === 0 ? false : state.pf.spaceBeforeAuto;
        }
    },
    sl: (state: _RtfParagraphState, value: string | null): void => {
        state.lineSpacingRule = true;
        const points: number = twips(value);
        if (points !== 0) {
            state.pf.lineSpacing = points;
            state.pf.lineRule = 'atLeast';
        } else {
            // 0 means a single line.
            state.pf.lineSpacing = 12;
            state.pf.lineRule = 'multiple';
        }
    },
    'sl-': (state: _RtfParagraphState, value: string | null): void => {
        state.lineSpacingRule = true;
        const points: number = twips(value);
        if (points !== 0) {
            state.pf.lineSpacing = -points;
            state.pf.lineRule = 'exactly';
        }
    },
    slmult: (state: _RtfParagraphState, value: string | null): void => {
        state.lineSpacingRule = true;
        const pf: _RtfParagraphFormat = state.pf;
        const mode: number = toInt(value);
        if (pf.lineSpacing !== undefined && pf.lineSpacing < 0) {
            pf.lineRule = 'exactly';
            pf.lineSpacing = -pf.lineSpacing;
        } else if (mode === 1) {
            pf.lineRule = 'multiple';
        } else if (mode === 0) {
            pf.lineRule = 'atLeast';
        }
    },
    // The reference ignores the parameter of these and always turns them on; the spec has 0 for off (DV-018).
    contextualspace: flag((pf: _RtfParagraphFormat, on: boolean): void => { pf.contextualSpacing = on; }),
    keep: flag((pf: _RtfParagraphFormat, on: boolean): void => { pf.keepLines = on; }),
    keepn: flag((pf: _RtfParagraphFormat, on: boolean): void => { pf.keepFollow = on; }),
    pagebb: flag((pf: _RtfParagraphFormat, on: boolean): void => { pf.pageBreakBefore = on; }),
    hyphpar: (state: _RtfParagraphState, value: string | null): void => { state.pf.suppressAutoHyphens = !isOn(value); },
    widctlpar: (state: _RtfParagraphState): void => { state.pf.widowControl = true; },
    nowidctlpar: (state: _RtfParagraphState): void => { state.pf.widowControl = false; },
    noline: (state: _RtfParagraphState): void => { state.pf.suppressLineNumbers = true; },
    nowwrap: (state: _RtfParagraphState): void => { state.pf.wordWrap = false; },
    aspalpha: (state: _RtfParagraphState): void => { state.pf.autoSpaceDE = true; },
    aspnum: (state: _RtfParagraphState): void => { state.pf.autoSpaceDN = true; },
    outlinelevel: (state: _RtfParagraphState, value: string | null): void => {
        const n: number = value === null ? 0 : toInt(value);
        state.pf.outlineLevel = n >= 0 && n <= 8 ? n : 9;
    },
    level: (state: _RtfParagraphState, value: string | null): void => {
        const n: number = value === null ? 0 : toInt(value);
        state.pf.outlineLevel = n >= 0 && n <= 8 ? n : 9;
    },
    cbpat: (state: _RtfParagraphState, value: string | null, colors: _RtfColorTable): void => {
        const index: number = toInt(value);
        if (colors.has(index)) {
            const c: { red: number; green: number; blue: number } = colors.get(index);
            state.pf.backColor = hex(c.red, c.green, c.blue);
        }
    },
    cfpat: (state: _RtfParagraphState, value: string | null, colors: _RtfColorTable): void => {
        const index: number = toInt(value);
        if (colors.has(index)) {
            const c: { red: number; green: number; blue: number } = colors.get(index);
            state.pf.foreColor = hex(c.red, c.green, c.blue);
        }
    },
    shading: (state: _RtfParagraphState, value: string | null): void => { state.pf.shadingPattern = shadingPattern(value); },
    bgcross: pattern(_RTF_PATTERN_WORDS.bgcross),
    bgdkcross: pattern(_RTF_PATTERN_WORDS.bgdkcross),
    bgdcross: pattern(_RTF_PATTERN_WORDS.bgdcross),
    bgdkdcross: pattern(_RTF_PATTERN_WORDS.bgdkdcross),
    bgbdiag: pattern(_RTF_PATTERN_WORDS.bgbdiag),
    bgdkbdiag: pattern(_RTF_PATTERN_WORDS.bgdkbdiag),
    bgfdiag: pattern(_RTF_PATTERN_WORDS.bgfdiag),
    bgdkfdiag: pattern(_RTF_PATTERN_WORDS.bgdkfdiag),
    bghoriz: pattern(_RTF_PATTERN_WORDS.bghoriz),
    bgdkhoriz: pattern(_RTF_PATTERN_WORDS.bgdkhoriz),
    bgvert: pattern(_RTF_PATTERN_WORDS.bgvert),
    bgdkvert: pattern(_RTF_PATTERN_WORDS.bgdkvert),
    tqr: justification(TabJustification.Right),
    tqc: justification(TabJustification.Center),
    tqdec: justification(TabJustification.Decimal),
    tldot: leader(TabLeader.Dot),
    tlmdot: leader(TabLeader.Dot),
    tlhyph: leader(TabLeader.Hyphen),
    // The DOM has no equal-sign leader; the reference also uses the hyphen leader (DV-021).
    tleq: leader(TabLeader.Hyphen),
    tlul: leader(TabLeader.Single),
    tlth: leader(TabLeader.Heavy),
    tx: (state: _RtfParagraphState, value: string | null): void => { commitTab(state, twips(value), false); },
    // The reference never completes a bar tab; here it is a stop of its own (owner decision, DV-022).
    tb: (state: _RtfParagraphState, value: string | null): void => { commitTab(state, twips(value), true); }
};

/**
 * Border style words and the DOM style each selects. Names follow the RTF specification.
 *
 * @private
 */
export const _RTF_BORDER_STYLES: { [word: string]: BorderStyle } = {
    brdrs: 'single', brdrth: 'thick', brdrdb: 'double', brdrdot: 'dotted', brdrdashsm: 'dashSmallGap', brdrdash: 'dashed',
    brdrdashdd: 'dotDotDash', brdrdashd: 'dotDash', brdrhair: 'single', brdrtriple: 'triple',
    brdrtnthsg: 'thickThinSmallGap', brdrthtnsg: 'thinThickSmallGap', brdrtnthtnsg: 'thinThickThinSmallGap',
    brdrthtnmg: 'thinThickMediumGap', brdrtnthmg: 'thickThinMediumGap', brdrtnthtnmg: 'thinThickThinMediumGap',
    brdrthtnlg: 'thinThickLargeGap', brdrtnthlg: 'thickThinLargeGap', brdrtnthtnlg: 'thinThickThinLargeGap',
    brdrwavy: 'wave', brdrwavydb: 'doubleWave', brdrdashdotstr: 'dashDotStroked', brdremboss: 'threeDEmboss',
    brdrengrave: 'threeDEngrave', brdrinset: 'inset', brdroutset: 'outset', brdrnone: 'none', brdrnil: 'none'
};

/**
 * Implementation helper.
 *
 * @param {_RtfParagraphState} state - The state.
 * @param {_RtfBorderEdge[]} edges - The edges.
 * @returns {void}
 */
function selectBorders(state: _RtfParagraphState, edges: _RtfBorderEdge[]): void {
    state.borderTargets = {};
    for (let i: number = 0; i < edges.length; i++) {
        state.borderTargets[edges[i]] = true;
    }
}

/**
 * Applies a border word to the borders selected by the last `\brdrt`, `\brdrb`, `\brdrl`, `\brdrr`, `\box`,
 * `\brdrbar` or `\brdrbtw`. The selection lasts until `\pard`.
 *
 * @param {string} key - The control word without its parameter.
 * @param {string | null} value - The parameter, or null.
 * @param {_RtfParagraphState} state - The paragraph state.
 * @param {_RtfColorTable} colors - The color table.
 * @returns {boolean} True when the word is a paragraph border word.
 * @private
 */
export function _applyBorderWord(key: string, value: string | null, state: _RtfParagraphState, colors: _RtfColorTable): boolean {
    switch (key) {
    case 'brdrt': selectBorders(state, ['top']); return true;
    case 'brdrb': selectBorders(state, ['bottom']); return true;
    case 'brdrl': selectBorders(state, ['left']); return true;
    case 'brdrr': selectBorders(state, ['right']); return true;
    // The reference ignores \box, \brdrbar and \brdrbtw; here they select their borders (owner decision, DV-022).
    case 'box': selectBorders(state, ['top', 'left', 'bottom', 'right']); return true;
    case 'brdrbar': selectBorders(state, ['bar']); return true;
    case 'brdrbtw': selectBorders(state, ['between']); return true;
    default: break;
    }
    const isStyle: boolean = Object.prototype.hasOwnProperty.call(_RTF_BORDER_STYLES, key);
    if (!isStyle && key !== 'brdrw' && key !== 'brdrcf' && key !== 'brsp' && key !== 'brdrsh') {
        return false;
    }
    for (let i: number = 0; i < _RTF_BORDER_EDGES.length; i++) {
        const edge: _RtfBorderEdge = _RTF_BORDER_EDGES[i];
        if (state.borderTargets[edge] !== true) {
            continue;
        }
        const border: _RtfParagraphBorder = state.pf.border(edge);
        if (isStyle) {
            border.style = _RTF_BORDER_STYLES[key];
        } else if (key === 'brdrw') {
            border.width = twips(value);
        } else if (key === 'brdrcf') {
            const index: number = toInt(value);
            if (index === 0) {
                // Automatic color. The reference gives black for index 0 (DV-022).
                border.color = 'auto';
            } else {
                const c: { red: number; green: number; blue: number } = colors.get(index);
                border.color = hex(c.red, c.green, c.blue);
            }
        } else if (key === 'brsp') {
            border.space = twips(value);
        } else {
            border.shadow = true;
        }
    }
    return true;
}

/**
 * Applies a paragraph-formatting word (not `\pard`, which resets state).
 *
 * @param {string} key - The control word without its parameter.
 * @param {string | null} value - The parameter, or null.
 * @param {_RtfParagraphState} state - The paragraph state.
 * @param {_RtfColorTable} colors - The color table.
 * @returns {boolean} True when the word is a paragraph word.
 * @private
 */
export function _applyParagraphWord(key: string, value: string | null, state: _RtfParagraphState, colors: _RtfColorTable): boolean {
    if (Object.prototype.hasOwnProperty.call(HANDLERS, key)) {
        HANDLERS[key](state, value, colors);
        return true;
    }
    return _applyBorderWord(key, value, state, colors) || _applyFrameWord(key, value, state);
}
