/* eslint-disable security/detect-object-injection -- lookups by control-word key into fixed tables guarded by hasOwnProperty */
import { LineNumberingMode, PageNumberStyle } from '../../document/page-setup';
import { SectionBreakCode } from '../../sections/section-break-code';
import { _RtfColumn, _RtfSectionState } from '../state/section-state';

type Handler = (state: _RtfSectionState, value: string | null) => void;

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
 * Implementation helper.
 *
 * @param {string | null} value - The value.
 * @returns {number} The result.
 */
function twips(value: string | null): number {
    return toInt(value) / 20;
}

/**
 * The width of one equal column at this moment. It uses the page and margins as they are now, so it depends on the
 * order of the words (as in the reference).
 *
 * @param {_RtfSectionState} state - The section state.
 * @param {number} count - The number of columns.
 * @returns {number} The width in points.
 */
function equalColumnWidth(state: _RtfSectionState, count: number): number {
    const fmt: _RtfSectionState['fmt'] = state.fmt;
    const available: number = fmt.pageWidth - (fmt.leftMargin + fmt.rightMargin);
    return (available - 36 * (count - 1)) / count;
}

/**
 * Implementation helper.
 *
 * @param {_RtfSectionState} state - The state.
 * @returns {_RtfColumn | undefined} The result.
 */
function currentColumn(state: _RtfSectionState): _RtfColumn | undefined {
    const index: number = state.direct.currentColumn;
    return index >= 0 && index < state.direct.columns.length ? state.direct.columns[index] : undefined;
}

/**
 * Implementation helper.
 *
 * @param {PageNumberStyle} style - The style.
 * @returns {Handler} The result.
 */
function pageNumber(style: PageNumberStyle): Handler {
    return (state: _RtfSectionState): void => { state.direct.pageNumberStyle = style; };
}

/**
 * Implementation helper.
 *
 * @param {SectionBreakCode} code - The code.
 * @returns {Handler} The result.
 */
function breakCode(code: SectionBreakCode): Handler {
    return (state: _RtfSectionState): void => {
        state.direct.breakCode = code;
        state.isSectionBreak = true;
    };
}

/**
 * Implementation helper.
 *
 * @param {'top' | 'center' | 'both' | 'bottom'} value - The value.
 * @returns {Handler} The result.
 */
function alignment(value: 'top' | 'center' | 'both' | 'bottom'): Handler {
    return (state: _RtfSectionState): void => { state.fmt.verticalAlignment = value; };
}

const HANDLERS: { [word: string]: Handler } = {
    paperw: (state: _RtfSectionState, value: string | null): void => { state.fmt.pageWidth = twips(value); },
    paperh: (state: _RtfSectionState, value: string | null): void => { state.fmt.pageHeight = twips(value); },
    pgwsxn: (state: _RtfSectionState, value: string | null): void => { state.fmt.pageWidth = twips(value); },
    pghsxn: (state: _RtfSectionState, value: string | null): void => { state.fmt.pageHeight = twips(value); },
    margl: (state: _RtfSectionState, value: string | null): void => { state.fmt.leftMargin = twips(value); },
    marglsxn: (state: _RtfSectionState, value: string | null): void => { state.fmt.leftMargin = twips(value); },
    margr: (state: _RtfSectionState, value: string | null): void => { state.fmt.rightMargin = twips(value); },
    margrsxn: (state: _RtfSectionState, value: string | null): void => { state.fmt.rightMargin = twips(value); },
    margt: (state: _RtfSectionState, value: string | null): void => { state.fmt.topMargin = twips(value); },
    margtsxn: (state: _RtfSectionState, value: string | null): void => { state.fmt.topMargin = twips(value); },
    margb: (state: _RtfSectionState, value: string | null): void => { state.fmt.bottomMargin = twips(value); },
    margbsxn: (state: _RtfSectionState, value: string | null): void => { state.fmt.bottomMargin = twips(value); },
    // \gutter goes to the section being read; \guttersxn is not read (reference behavior, owner decision D-032).
    gutter: (state: _RtfSectionState, value: string | null): void => { state.direct.gutter = twips(value); },
    lndscpsxn: (state: _RtfSectionState): void => { state.fmt.landscape = true; },
    headery: (state: _RtfSectionState, value: string | null): void => { state.fmt.headerDistance = twips(value); },
    footery: (state: _RtfSectionState, value: string | null): void => { state.fmt.footerDistance = twips(value); },
    deftab: (state: _RtfSectionState, value: string | null): void => { state.fmt.defaultTabWidth = twips(value); },
    facingp: (state: _RtfSectionState): void => { state.fmt.facingPages = true; },
    titlepg: (state: _RtfSectionState): void => { state.direct.titlePage = true; },
    binfsxn: (state: _RtfSectionState, value: string | null): void => { state.fmt.firstPageTray = Math.floor(toInt(value)); },
    binsxn: (state: _RtfSectionState, value: string | null): void => { state.fmt.otherPagesTray = Math.floor(toInt(value)); },
    sbknone: breakCode(SectionBreakCode.Continuous),
    sbkcol: breakCode(SectionBreakCode.NewColumn),
    sbkpage: breakCode(SectionBreakCode.NewPage),
    sbkeven: breakCode(SectionBreakCode.EvenPage),
    sbkodd: breakCode(SectionBreakCode.OddPage),
    cols: (state: _RtfSectionState, value: string | null): void => {
        // The reference appends the columns, so a second \cols adds more; only \sectd clears them.
        const count: number = Math.max(0, Math.min(45, Math.floor(toInt(value))));
        const width: number = equalColumnWidth(state, Math.max(count, 1));
        const first: number = state.direct.columns.length;
        for (let i: number = 0; i < count; i++) {
            state.direct.columns.push({ width: width, space: 36 });
        }
        state.direct.currentColumn = count > 0 ? first : state.direct.currentColumn;
    },
    colno: (state: _RtfSectionState, value: string | null): void => {
        // \colno0 is ignored (the reference throws); a number past the last column keeps the current one.
        const n: number = Math.floor(toInt(value));
        if (n >= 1 && state.direct.columns.length >= n) {
            state.direct.currentColumn = n - 1;
        }
    },
    // \colsx is the gap of every column; \colsr is the gap after the current one (owner decision, DV-026).
    colsx: (state: _RtfSectionState, value: string | null): void => {
        for (let i: number = 0; i < state.direct.columns.length; i++) {
            state.direct.columns[i].space = twips(value);
        }
    },
    colsr: (state: _RtfSectionState, value: string | null): void => {
        const column: _RtfColumn | undefined = currentColumn(state);
        if (column !== undefined) { column.space = twips(value); }
    },
    colw: (state: _RtfSectionState, value: string | null): void => {
        state.direct.equalWidth = false;
        const column: _RtfColumn | undefined = currentColumn(state);
        if (column !== undefined) { column.width = twips(value); }
    },
    linebetcol: (state: _RtfSectionState): void => { state.direct.separatorLine = true; },
    pgnstarts: (state: _RtfSectionState, value: string | null): void => { state.direct.pageStart = Math.floor(toInt(value)); },
    // \pgnrestart sets the start to 1 and so overrides an earlier \pgnstartsN (reference behavior, owner decision, D-030).
    pgnrestart: (state: _RtfSectionState): void => {
        state.direct.restartPageNumbers = true;
        state.direct.pageStart = 1;
    },
    pgndec: pageNumber(PageNumberStyle.Arabic),
    pgnucrm: pageNumber(PageNumberStyle.UpperRoman),
    pgnlcrm: pageNumber(PageNumberStyle.LowerRoman),
    pgnucltr: pageNumber(PageNumberStyle.UpperLetter),
    pgnlcltr: pageNumber(PageNumberStyle.LowerLetter),
    linemod: (state: _RtfSectionState, value: string | null): void => { state.direct.lineNumberStep = Math.floor(toInt(value)); },
    // The distance is in twips; the reference stores the twips as points (owner decision, DV-025).
    linex: (state: _RtfSectionState, value: string | null): void => { state.direct.lineNumberDistance = twips(value); },
    linestarts: (state: _RtfSectionState, value: string | null): void => { state.direct.lineNumberStart = Math.floor(toInt(value)); },
    lineppage: (state: _RtfSectionState): void => { state.direct.lineNumberMode = LineNumberingMode.RestartPage; },
    linecont: (state: _RtfSectionState): void => { state.direct.lineNumberMode = LineNumberingMode.Continuous; },
    linerestart: (state: _RtfSectionState): void => { state.direct.lineNumberMode = LineNumberingMode.RestartSection; },
    vertal: alignment('bottom'),
    vertalb: alignment('bottom'),
    vertalt: alignment('top'),
    vertalc: alignment('center'),
    vertalj: alignment('both')
};

/**
 * Applies a section or page setup word.
 *
 * @param {string} key - The control word without its parameter.
 * @param {string | null} value - The parameter, or null.
 * @param {_RtfSectionState} state - The section state.
 * @returns {boolean} True when the word is a section word.
 * @private
 */
export function _applySectionWord(key: string, value: string | null, state: _RtfSectionState): boolean {
    if (Object.prototype.hasOwnProperty.call(HANDLERS, key)) {
        HANDLERS[key](state, value);
        return true;
    }
    if (key.indexOf('pgn') === 0) {
        // Every other page number word sets the Arabic style and nothing else (reference behavior, D-030).
        state.direct.pageNumberStyle = PageNumberStyle.Arabic;
        return true;
    }
    return false;
}
