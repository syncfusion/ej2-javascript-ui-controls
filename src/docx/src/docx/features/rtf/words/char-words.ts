/* eslint-disable security/detect-object-injection -- lookups by control-word key into fixed tables guarded by hasOwnProperty */
import { SubSuperScript } from '../../document/sub-super-script';
import { UnderlineStyle } from '../../document/underline-style';
import { _RtfColorTable } from '../dest/color-table';
import { _RtfRgb, _RtfTextFormat, _ThreeState } from '../state/text-format';

/**
 * What the character-formatting words need from the parser.
 * Behavior follows the reference implementation; see `docs/rtf/decisions.md` (slice 4).
 *
 * @private
 */
export interface _RtfCharHost {
    /** The current character state. */
    format: _RtfTextFormat;
    /** Set by `\ltrch`. Like the reference it is reset on `{` but not restored on `}`. */
    hasLtr: boolean;
    /** Set by a non-zero `\fcs`. Same scoping quirk as {@link hasLtr}. */
    complexScriptEnabled: boolean;
    readonly colors: _RtfColorTable;
    /** Starts a new character state for `\plain`. */
    startPlain(): void;
    /** Reports a parameter that cannot be used. */
    invalid(word: string): void;
}

type Handler = (host: _RtfCharHost, value: string | null) => void;

/** Language ids whose text is complex script. `\lang` for these sets the bidi language only. */
const COMPLEX_SCRIPT_LCIDS: number[] = [
    1025, 2049, 3073, 4097, 5121, 6145, 7169, 8193, 9217, 10241, 11265, 12289, 13313, 14337, 15361, 16385,
    1037, 1065, 1164, 1056, 1123, 2137, 1120, 2118, 1114, 1125, 1152, 1119, 1085
];

/**
 * Reads a parameter as a number. A missing parameter is 0.
 *
 * @param {string | null} value - The numeric parameter text, or null.
 * @returns {number} The number.
 */
function toInt(value: string | null): number {
    return value === null ? 0 : Number(value);
}

/**
 * A toggle word: no parameter or a non-zero parameter turns it on, 0 turns it off.
 *
 * @param {string | null} value - The numeric parameter text, or null.
 * @returns {boolean} The result.
 */
function isOn(value: string | null): boolean {
    return value === null || toInt(value) !== 0;
}

/**
 * Converts a flag to the reference tri-state.
 *
 * @param {boolean} on - The flag.
 * @returns {_ThreeState} True or False.
 */
function state(on: boolean): _ThreeState {
    return on ? _ThreeState.True : _ThreeState.False;
}

/**
 * `\b` and `\i`. The result depends on the text direction state in an order-dependent way.
 *
 * @param {_RtfCharHost} host - The parser.
 * @param {string | null} value - The parameter.
 * @param {boolean} bold - True for `\b`, false for `\i`.
 * @returns {void}
 */
function boldItalic(host: _RtfCharHost, value: string | null, bold: boolean): void {
    const f: _RtfTextFormat = host.format;
    const setMain: (v: _ThreeState) => void = (v: _ThreeState): void => {
        if (bold) { f.bold = v; } else { f.italic = v; }
    };
    const setBidi: (v: _ThreeState) => void = (v: _ThreeState): void => {
        if (bold) { f.boldBidi = v; } else { f.italicBidi = v; }
    };
    if (!isOn(value)) {
        if ((f.bidirectional && f.complexScript === _ThreeState.Unknown) || f.bidi === _ThreeState.Unknown) {
            setMain(_ThreeState.False);
            setBidi(_ThreeState.False);
        } else if (f.bidi === _ThreeState.True) {
            setBidi(_ThreeState.False);
        } else {
            setMain(_ThreeState.False);
        }
        return;
    }
    if (f.bidirectional && f.complexScript === _ThreeState.Unknown) {
        setMain(_ThreeState.True);
        setBidi(_ThreeState.True);
    } else if ((f.complexScript === _ThreeState.True && (f.bidi !== _ThreeState.False || f.hasRtl))
        || (f.bidi === _ThreeState.True && (host.complexScriptEnabled || f.complexScript === _ThreeState.Unknown))) {
        setBidi(_ThreeState.True);
    } else {
        setMain(_ThreeState.True);
        if (f.bidi === _ThreeState.Unknown && f.complexScript === _ThreeState.Unknown) {
            setBidi(_ThreeState.True);
        }
    }
}

/**
 * `\ab` and `\ai`: the complex-script variants, with their own direction rules.
 *
 * @param {_RtfCharHost} host - The parser.
 * @param {string | null} value - The parameter.
 * @param {boolean} bold - True for `\ab`, false for `\ai`.
 * @returns {void}
 */
function boldItalicComplex(host: _RtfCharHost, value: string | null, bold: boolean): void {
    const f: _RtfTextFormat = host.format;
    const setMain: (v: _ThreeState) => void = (v: _ThreeState): void => {
        if (bold) { f.bold = v; } else { f.italic = v; }
    };
    const setBidi: (v: _ThreeState) => void = (v: _ThreeState): void => {
        if (bold) { f.boldBidi = v; } else { f.italicBidi = v; }
    };
    if (!isOn(value)) {
        if (f.bidi === _ThreeState.True) {
            setBidi(_ThreeState.False);
        } else if (f.bidi === _ThreeState.False) {
            setMain(_ThreeState.False);
        } else {
            setMain(_ThreeState.False);
            setBidi(_ThreeState.False);
        }
        return;
    }
    if (f.bidi === _ThreeState.False && !f.hasRtl) {
        setMain(_ThreeState.True);
    } else if ((f.bidi === _ThreeState.True && host.hasLtr && host.complexScriptEnabled) || f.complexScript === _ThreeState.True) {
        setBidi(_ThreeState.True);
    } else {
        setMain(_ThreeState.True);
    }
}

/**
 * Builds the handler of an underline-style word: a 0 parameter clears the underline.
 *
 * @param {UnderlineStyle} style - The style the word selects.
 * @returns {Handler} The handler.
 */
function underlineWord(style: UnderlineStyle): Handler {
    return (host: _RtfCharHost, value: string | null): void => {
        host.format.underlineStyle = toInt(value) === 0 && value !== null ? UnderlineStyle.None : style;
    };
}

/**
 * Builds the handler of a language word.
 *
 * @param {boolean} complexToBidi - True when a complex-script language id goes to the bidi language.
 * @param {string} target - `ascii` or `farEast`: the language the word sets for other ids.
 * @param {boolean} complexOnly - True when the word ignores ids that are not complex script.
 * @returns {Handler} The handler.
 */
function languageWord(complexToBidi: boolean, target: 'ascii' | 'farEast', complexOnly: boolean): Handler {
    return (host: _RtfCharHost, value: string | null): void => {
        const id: number = toInt(value);
        if (id > 32767) {
            host.invalid('lang');
            return;
        }
        const complex: boolean = COMPLEX_SCRIPT_LCIDS.indexOf(id) >= 0;
        if (complexOnly) {
            if (complex) { host.format.lidBi = id; }
        } else if (complexToBidi && complex) {
            host.format.lidBi = id;
        } else if (target === 'ascii') {
            host.format.localIdAscii = id;
        } else {
            host.format.localIdFarEast = id;
        }
    };
}

/**
 * Copies a color table entry. An index with no entry gives black.
 *
 * @param {_RtfCharHost} host - The parser state.
 * @param {number} index - The color table index.
 * @returns {_RtfRgb} The color.
 */
function colorEntry(host: _RtfCharHost, index: number): _RtfRgb {
    const c: { red: number; green: number; blue: number } = host.colors.get(index);
    return { red: c.red, green: c.green, blue: c.blue };
}

const HANDLERS: { [word: string]: Handler } = {
    plain: (host: _RtfCharHost): void => { host.startPlain(); },
    b: (host: _RtfCharHost, value: string | null): void => { boldItalic(host, value, true); },
    i: (host: _RtfCharHost, value: string | null): void => { boldItalic(host, value, false); },
    ab: (host: _RtfCharHost, value: string | null): void => { boldItalicComplex(host, value, true); },
    ai: (host: _RtfCharHost, value: string | null): void => { boldItalicComplex(host, value, false); },
    ul: (host: _RtfCharHost, value: string | null): void => {
        const on: boolean = isOn(value);
        host.format.underline = state(on);
        host.format.underlineStyle = on ? UnderlineStyle.Single : UnderlineStyle.None;
    },
    ulnone: (host: _RtfCharHost): void => {
        host.format.underlineStyle = UnderlineStyle.None;
        host.format.underline = _ThreeState.False;
    },
    uld: underlineWord(UnderlineStyle.Dotted),
    uldb: underlineWord(UnderlineStyle.Double),
    uldash: underlineWord(UnderlineStyle.Dash),
    uldashd: underlineWord(UnderlineStyle.DotDash),
    uldashdd: underlineWord(UnderlineStyle.DotDotDash),
    ulwave: underlineWord(UnderlineStyle.Wavy),
    ulhwave: underlineWord(UnderlineStyle.WavyHeavy),
    ulldash: underlineWord(UnderlineStyle.DashLong),
    ulth: underlineWord(UnderlineStyle.Thick),
    ulthd: underlineWord(UnderlineStyle.DottedHeavy),
    ululdbwave: underlineWord(UnderlineStyle.WavyDouble),
    ulw: underlineWord(UnderlineStyle.Words),
    ulthldash: underlineWord(UnderlineStyle.DashLongHeavy),
    ulthdashdd: underlineWord(UnderlineStyle.DotDotDashHeavy),
    ulthdashd: underlineWord(UnderlineStyle.DotDashHeavy),
    ulthdash: underlineWord(UnderlineStyle.DashHeavy),
    strike: (host: _RtfCharHost, value: string | null): void => { host.format.strike = state(isOn(value)); },
    striked: (host: _RtfCharHost, value: string | null): void => {
        // A bare \striked means on (spec and Word; the reference turns it off: DV-015).
        if (value === null) {
            host.format.doubleStrike = _ThreeState.True;
        } else if (toInt(value) === 1) {
            host.format.doubleStrike = _ThreeState.True;
        } else if (toInt(value) === 0) {
            host.format.doubleStrike = _ThreeState.False;
        }
    },
    caps: (host: _RtfCharHost, value: string | null): void => { host.format.allCaps = state(isOn(value)); },
    scaps: (host: _RtfCharHost, value: string | null): void => { host.format.smallCaps = state(isOn(value)); },
    super: (host: _RtfCharHost): void => { host.format.subSuperScript = SubSuperScript.SuperScript; },
    sub: (host: _RtfCharHost): void => { host.format.subSuperScript = SubSuperScript.SubScript; },
    nosupersub: (host: _RtfCharHost): void => { host.format.subSuperScript = SubSuperScript.None; },
    up: (host: _RtfCharHost, value: string | null): void => { host.format.position = value === null ? 3 : toInt(value) / 2; },
    dn: (host: _RtfCharHost, value: string | null): void => { host.format.position = value === null ? -3 : -(toInt(value) / 2); },
    expnd: (host: _RtfCharHost, value: string | null): void => {
        if (value !== null) { host.format.characterSpacing = toInt(value) / 4; }
    },
    'expnd-': (host: _RtfCharHost, value: string | null): void => {
        if (value !== null) { host.format.characterSpacing = -(toInt(value) / 4); }
    },
    expndtw: (host: _RtfCharHost, value: string | null): void => {
        if (value !== null) { host.format.characterSpacing = toInt(value) / 20; }
    },
    'expndtw-': (host: _RtfCharHost, value: string | null): void => {
        if (value !== null) { host.format.characterSpacing = -(toInt(value) / 20); }
    },
    charscalex: (host: _RtfCharHost, value: string | null): void => {
        if (value !== null) { host.format.scaling = toInt(value); }
    },
    fs: (host: _RtfCharHost, value: string | null): void => { host.format.fontSize = value === null ? 0 : toInt(value) / 2; },
    cf: (host: _RtfCharHost, value: string | null): void => {
        const index: number = toInt(value);
        host.format.fontColor = index === 0 ? { red: 0, green: 0, blue: 0 } : colorEntry(host, index);
    },
    chcbpat: (host: _RtfCharHost, value: string | null): void => {
        const index: number = toInt(value);
        if (host.colors.has(index)) { host.format.backColor = colorEntry(host, index); }
    },
    chcfpat: (host: _RtfCharHost, value: string | null): void => {
        const index: number = toInt(value);
        if (host.colors.has(index)) { host.format.foreColor = colorEntry(host, index); }
    },
    highlight: (host: _RtfCharHost, value: string | null): void => {
        const index: number = toInt(value);
        if (!host.colors.has(index)) {
            host.format.highlightColor = undefined;
            return;
        }
        const c: _RtfRgb = colorEntry(host, index);
        // The reference replaces pure green (0,128,0) with dark green (0,100,0).
        host.format.highlightColor = c.red === 0 && c.green === 128 && c.blue === 0 ? { red: 0, green: 100, blue: 0 } : c;
    },
    v: (host: _RtfCharHost, value: string | null): void => { host.format.hidden = isOn(value); },
    spv: (host: _RtfCharHost, value: string | null): void => { host.format.specVanish = isOn(value); },
    shad: (host: _RtfCharHost, value: string | null): void => { host.format.shadow = isOn(value); },
    embo: (host: _RtfCharHost, value: string | null): void => { host.format.emboss = state(isOn(value)); },
    impr: (host: _RtfCharHost, value: string | null): void => { host.format.engrave = state(isOn(value)); },
    lang: languageWord(true, 'ascii', false),
    langnp: languageWord(false, 'ascii', false),
    langfe: languageWord(true, 'farEast', false),
    langfenp: languageWord(false, 'farEast', false),
    alang: languageWord(true, 'ascii', true),
    rtlch: (host: _RtfCharHost): void => {
        host.format.hasRtl = true;
        host.format.bidi = _ThreeState.True;
    },
    ltrch: (host: _RtfCharHost): void => {
        host.hasLtr = true;
        host.format.bidi = _ThreeState.False;
    },
    fbidis: (host: _RtfCharHost): void => { host.format.bidirectional = true; },
    fcs: (host: _RtfCharHost, value: string | null): void => {
        if (toInt(value) === 0) {
            host.format.complexScript = _ThreeState.False;
        } else {
            host.format.complexScript = _ThreeState.True;
            host.complexScriptEnabled = true;
        }
    },
    lbr: (host: _RtfCharHost, value: string | null): void => {
        const n: number = toInt(value);
        host.format.breakClear = n >= 1 && n <= 3 ? n : 0;
    }
};

/** Words whose glued text (`\fs20abc`) is read as the next token, as in the reference. */
const GLUED_TEXT_WORDS: { [word: string]: boolean } = { fs: true, cf: true, chcbpat: true, chcfpat: true, f: true };

/**
 * Applies a character-formatting word.
 *
 * @param {string} key - The control word without its parameter.
 * @param {string | null} value - The parameter, or null.
 * @param {_RtfCharHost} host - The parser state.
 * @returns {boolean} True when the word is a character-formatting word.
 * @private
 */
export function _applyCharWord(key: string, value: string | null, host: _RtfCharHost): boolean {
    if (!Object.prototype.hasOwnProperty.call(HANDLERS, key)) {
        return false;
    }
    HANDLERS[key](host, value);
    return true;
}

/**
 * Tells whether text glued to the word is read as the next token.
 *
 * @param {string} key - The control word.
 * @returns {boolean} True for `\f`, `\fs`, `\cf`, `\chcbpat` and `\chcfpat`.
 * @private
 */
export function _readsGluedText(key: string): boolean {
    return GLUED_TEXT_WORDS[key] === true;
}
