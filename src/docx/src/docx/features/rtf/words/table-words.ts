/* eslint-disable security/detect-object-injection -- lookups by control-word key into fixed tables guarded by hasOwnProperty */
import { _RtfColorTable } from '../dest/color-table';
import {
    _RtfCellDef, _RtfFrame, _RtfMerge, _RtfPadding, _RtfTableBorder, _RtfTableShading, _RtfTableState
} from '../state/table-state';
import { _RTF_BORDER_STYLES, _RTF_PATTERN_WORDS, _shadingPatternOf } from './para-words';

/** The deepest nesting a table can have (Word's own limit). */
const MAX_LEVEL: number = 63;

/**
 * What a word handler gets: the state, the signed number (0 when there is none), whether it had a number and the colors.
 */
interface Call {
    readonly state: _RtfTableState;
    readonly frame: _RtfFrame;
    readonly n: number;
    readonly hasValue: boolean;
    readonly colors: _RtfColorTable;
}

type Handler = (call: Call) => void;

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

/**
 * The color a `\cbpat`-style index names. Index 0 and unknown indexes give no color.
 *
 * @param {Call} call - The call.
 * @returns {string | undefined} `RRGGBB`, or undefined.
 */
function colorOf(call: Call): string | undefined {
    if (call.n <= 0 || !call.colors.has(call.n)) {
        return undefined;
    }
    const c: { red: number; green: number; blue: number } = call.colors.get(call.n);
    return hex(c.red, c.green, c.blue);
}

/**
 * Selects the cell border the next border-kind words change. A border that is selected starts as "no border"; a kind
 * word then gives it a style.
 *
 * @param {_RtfTableState} state - The state.
 * @param {_RtfFrame} frame - The frame.
 * @param {string} edge - The edge.
 * @returns {void}
 */
function selectCell(state: _RtfTableState, frame: _RtfFrame, edge: string): void {
    state.target = 'cell';
    state.edge = edge;
    frame.pending.borders.border(edge).style = 'nil';
}

/**
 * Selects the row border the next border-kind words change.
 *
 * @param {_RtfTableState} state - The state.
 * @param {_RtfFrame} frame - The frame.
 * @param {string} edge - The edge.
 * @returns {void}
 */
function selectRow(state: _RtfTableState, frame: _RtfFrame, edge: string): void {
    state.target = 'row';
    state.edge = edge;
    frame.row.borders.border(edge).style = 'nil';
}

/**
 * A handler that sets one padding of a row or a cell. The value is kept as it is; a unit flag of 0 later means "ignore".
 *
 * @param {boolean} cell - True for the cell words, false for the row words.
 * @param {string} side - `left`, `top`, `right` or `bottom`.
 * @param {boolean} flag - True for the unit-flag word (`\...fX`), false for the value word.
 * @returns {Handler} The handler.
 */
function padding(cell: boolean, side: 'left' | 'top' | 'right' | 'bottom', flag: boolean): Handler {
    return (call: Call): void => {
        const target: _RtfPadding = (cell ? call.frame.pending.paddings : call.frame.row.paddings)[side];
        if (flag) {
            target.flag = call.n;
        } else {
            target.value = call.n / 20;
        }
    };
}

/**
 * A handler that sets a staged cell spacing side.
 *
 * @param {'left' | 'top' | 'right' | 'bottom'} side - The side.
 * @returns {Handler} The handler.
 */
function spacing(side: 'left' | 'top' | 'right' | 'bottom'): Handler {
    return (call: Call): void => { call.frame.row.spacing[side] = call.n / 20; };
}

/**
 * A handler for the `\trspdfX` words: unit 3 (twips) makes the staged value of that side the cell spacing.
 *
 * @param {'left' | 'top' | 'right' | 'bottom'} side - The side.
 * @returns {Handler} The handler.
 */
function spacingUnit(side: 'left' | 'top' | 'right' | 'bottom'): Handler {
    return (call: Call): void => {
        if (call.n === 3) {
            call.frame.row.cellSpacing = call.frame.row.spacing[side];
        }
    };
}

/**
 * Implementation helper.
 *
 * @param {'top' | 'center' | 'bottom'} value - The value.
 * @returns {Handler} The result.
 */
function vertical(value: 'top' | 'center' | 'bottom'): Handler {
    return (call: Call): void => { call.frame.pending.verticalAlignment = value; };
}

/**
 * Implementation helper.
 *
 * @param {string} value - The DOM text direction.
 * @returns {Handler} The result.
 */
function direction(value: string): Handler {
    return (call: Call): void => { call.frame.pending.textDirection = value; };
}

/**
 * Implementation helper.
 *
 * @param {'left' | 'center' | 'right'} value - The value.
 * @returns {Handler} The result.
 */
function align(value: 'left' | 'center' | 'right'): Handler {
    return (call: Call): void => { call.frame.row.alignment = value; };
}

/**
 * Implementation helper.
 *
 * @param {'column' | 'margin' | 'page'} value - The value.
 * @returns {Handler} The result.
 */
function horizontalOrigin(value: 'column' | 'margin' | 'page'): Handler {
    return (call: Call): void => {
        call.frame.row.positioning.present = true;
        call.frame.row.positioning.horizontalOrigin = value;
    };
}

/**
 * Implementation helper.
 *
 * @param {'margin' | 'paragraph' | 'page'} value - The value.
 * @returns {Handler} The result.
 */
function verticalOrigin(value: 'margin' | 'paragraph' | 'page'): Handler {
    return (call: Call): void => {
        call.frame.row.positioning.present = true;
        call.frame.row.positioning.verticalOrigin = value;
    };
}

/**
 * Implementation helper.
 *
 * @param {'top' | 'bottom' | 'left' | 'right'} side - The side.
 * @returns {Handler} The result.
 */
function distance(side: 'top' | 'bottom' | 'left' | 'right'): Handler {
    return (call: Call): void => {
        call.frame.row.positioning.present = true;
        call.frame.row.positioning[side] = call.n / 20;
    };
}

/**
 * A handler for a position the DOM cannot store: an aligned position such as `\tposxc`.
 *
 * @returns {Handler} The handler.
 */
function alignedPosition(): Handler {
    return (call: Call): void => {
        call.frame.row.positioning.present = true;
        call.frame.row.positioning.aligned = true;
    };
}

/**
 * Implementation helper.
 *
 * @param {_RtfMerge} merge - The merge flag.
 * @param {boolean} vertically - True for the vertical merge.
 * @returns {Handler} The result.
 */
function merge(merge: _RtfMerge, vertically: boolean): Handler {
    return (call: Call): void => {
        if (vertically) {
            call.frame.pending.verticalMerge = merge;
        } else {
            call.frame.pending.horizontalMerge = merge;
        }
    };
}

/**
 * Shading words share one implementation for rows and cells.
 *
 * @param {Call} call - The call.
 * @param {boolean} row - True for the row words.
 * @returns {_RtfTableShading} The shading to change.
 */
function shadingOf(call: Call, row: boolean): _RtfTableShading {
    return row ? call.frame.row.shading : call.frame.pending.shading;
}

const HANDLERS: { [word: string]: Handler } = {
    // Structure: the row and the nesting depth.
    intbl: (call: Call): void => {
        if (!call.hasValue || call.n !== 0) {
            call.state.inTable = true;
            call.state.isRow = true;
            call.state.level = Math.max(call.state.level, 1);
        } else {
            call.state.level = 0;
        }
    },
    itap: (call: Call): void => { call.state.level = Math.max(0, Math.min(MAX_LEVEL, call.n)); },
    ltrrow: (call: Call): void => { call.state.isRow = true; },
    rtlrow: (call: Call): void => { call.frame.row.bidi = true; },
    taprtl: (call: Call): void => { call.frame.row.bidi = true; },
    tsrowd: (call: Call): void => { call.frame.row.bidi = false; },
    cellx: (call: Call): void => {
        call.frame.pending.right = call.n;
        call.frame.cells.push(call.frame.pending);
        call.frame.pending = new _RtfCellDef();
        if (call.state.target === 'cell') {
            call.state.target = 'none';
        }
    },
    // Row words.
    trql: align('left'),
    trqc: align('center'),
    trqr: align('right'),
    trrh: (call: Call): void => { call.frame.row.height = call.n === 0 ? undefined : call.n; },
    trhdr: (call: Call): void => { call.frame.row.header = true; },
    trkeep: (call: Call): void => { call.frame.row.cantSplit = true; },
    trautofit: (call: Call): void => { call.frame.row.autoFit = call.n === 1; },
    trgaph: (call: Call): void => { call.frame.row.gap = call.n / 20; },
    trleft: (call: Call): void => {
        call.frame.row.left = call.n;
        call.frame.row.leftDefined = true;
    },
    tblind: (call: Call): void => { call.frame.row.indent = call.n; },
    // The type of \tblind is read but not needed: the value is taken as twips (the specification's only common unit).
    tblindtype: (): void => undefined,
    trftsWidth: (call: Call): void => { call.frame.row.widthType = call.n; },
    trwWidth: (call: Call): void => { call.frame.row.widthValue = call.n; },
    // The widths of the cells before and after the row cannot be stored; they are read so they are not text.
    trftsWidthB: (): void => undefined,
    trwWidthB: (): void => undefined,
    trftsWidthA: (): void => undefined,
    trwWidthA: (): void => undefined,
    trpaddl: padding(false, 'left', false),
    trpaddt: padding(false, 'top', false),
    trpaddr: padding(false, 'right', false),
    trpaddb: padding(false, 'bottom', false),
    trpaddfl: padding(false, 'left', true),
    trpaddft: padding(false, 'top', true),
    trpaddfr: padding(false, 'right', true),
    trpaddfb: padding(false, 'bottom', true),
    trspdl: spacing('left'),
    trspdt: spacing('top'),
    trspdr: spacing('right'),
    trspdb: spacing('bottom'),
    trspdfl: spacingUnit('left'),
    trspdft: spacingUnit('top'),
    trspdfr: spacingUnit('right'),
    trspdfb: spacingUnit('bottom'),
    trbrdrt: (call: Call): void => { selectRow(call.state, call.frame, 'top'); },
    trbrdrb: (call: Call): void => { selectRow(call.state, call.frame, 'bottom'); },
    trbrdrl: (call: Call): void => { selectRow(call.state, call.frame, 'left'); },
    trbrdrr: (call: Call): void => { selectRow(call.state, call.frame, 'right'); },
    trbrdrh: (call: Call): void => { selectRow(call.state, call.frame, 'insideH'); },
    trbrdrv: (call: Call): void => { selectRow(call.state, call.frame, 'insideV'); },
    // Floating table position.
    tdfrmtxtLeft: distance('left'),
    tdfrmtxtRight: distance('right'),
    tdfrmtxtTop: distance('top'),
    tdfrmtxtBottom: distance('bottom'),
    tphcol: horizontalOrigin('column'),
    tphmrg: horizontalOrigin('margin'),
    tphpg: horizontalOrigin('page'),
    tpvmrg: verticalOrigin('margin'),
    tpvpara: verticalOrigin('paragraph'),
    tpvpg: verticalOrigin('page'),
    tposx: (call: Call): void => {
        call.frame.row.positioning.present = true;
        call.frame.row.positioning.horizontal = call.n / 20;
    },
    tposnegx: (call: Call): void => {
        call.frame.row.positioning.present = true;
        call.frame.row.positioning.horizontal = call.n / 20;
    },
    tposy: (call: Call): void => {
        call.frame.row.positioning.present = true;
        call.frame.row.positioning.vertical = call.n / 20;
    },
    tposnegy: (call: Call): void => {
        call.frame.row.positioning.present = true;
        call.frame.row.positioning.vertical = call.n / 20;
    },
    tposxc: alignedPosition(),
    tposxi: alignedPosition(),
    tposxl: alignedPosition(),
    tposxo: alignedPosition(),
    tposxr: alignedPosition(),
    tposyt: alignedPosition(),
    tposyc: alignedPosition(),
    tposyb: alignedPosition(),
    tposyin: alignedPosition(),
    tposyout: alignedPosition(),
    tabsnoovrlp: (): void => undefined,
    // Cell words.
    clmgf: merge(_RtfMerge.Start, false),
    clmrg: merge(_RtfMerge.Continue, false),
    clvmgf: merge(_RtfMerge.Start, true),
    clvmrg: merge(_RtfMerge.Continue, true),
    clvertalt: vertical('top'),
    clvertalc: vertical('center'),
    clvertalb: vertical('bottom'),
    // An explicit \cltxlrtb is kept (w:textDirection lrTb); only an absent control leaves the cell without a direction.
    cltxlrtb: direction('lrTb'),
    cltxtbrl: direction('tbRl'),
    cltxbtlr: direction('btLr'),
    cltxlrtbv: direction('lrTbV'),
    cltxtbrlv: direction('tbRlV'),
    clNoWrap: (call: Call): void => { call.frame.pending.noWrap = true; },
    clFitText: (call: Call): void => { call.frame.pending.fitText = true; },
    clhidemark: (): void => undefined,
    clpadl: padding(true, 'left', false),
    clpadt: padding(true, 'top', false),
    clpadr: padding(true, 'right', false),
    clpadb: padding(true, 'bottom', false),
    clpadfl: padding(true, 'left', true),
    clpadft: padding(true, 'top', true),
    clpadfr: padding(true, 'right', true),
    clpadfb: padding(true, 'bottom', true),
    clftsWidth: (call: Call): void => { call.frame.pending.widthType = call.n; },
    clwWidth: (call: Call): void => { call.frame.pending.widthValue = call.n; },
    clbrdrt: (call: Call): void => { selectCell(call.state, call.frame, 'top'); },
    clbrdrb: (call: Call): void => { selectCell(call.state, call.frame, 'bottom'); },
    clbrdrl: (call: Call): void => { selectCell(call.state, call.frame, 'left'); },
    clbrdrr: (call: Call): void => { selectCell(call.state, call.frame, 'right'); },
    // The upper-left to lower-right diagonal and the upper-right to lower-left one, each with its own border (DV-036).
    cldglu: (call: Call): void => { selectCell(call.state, call.frame, 'diagDown'); },
    cldgll: (call: Call): void => { selectCell(call.state, call.frame, 'diagUp'); },
    clcbpat: (call: Call): void => { call.frame.pending.shading.back = colorOf(call); },
    clcfpat: (call: Call): void => { call.frame.pending.shading.fore = colorOf(call); },
    clshdng: (call: Call): void => { call.frame.pending.shading.pattern = _shadingPatternOf(call.n); },
    trcbpat: (call: Call): void => { call.frame.row.shading.back = colorOf(call); },
    trcfpat: (call: Call): void => { call.frame.row.shading.fore = colorOf(call); },
    trshdng: (call: Call): void => { call.frame.row.shading.pattern = _shadingPatternOf(call.n); }
};

/** The words that choose a paragraph border: they end a table border selection. */
const PARAGRAPH_SELECTORS: { [word: string]: boolean } = {
    brdrt: true, brdrb: true, brdrl: true, brdrr: true, box: true, brdrbar: true, brdrbtw: true
};

/**
 * Applies a border-kind word to the border the last `\clbrdr*`, `\cldgl*` or `\trbrdr*` word selected.
 *
 * @param {string} key - The control word without its parameter.
 * @param {Call} call - The call.
 * @returns {boolean} True when the word was taken.
 */
function applyBorderKind(key: string, call: Call): boolean {
    const isStyle: boolean = Object.prototype.hasOwnProperty.call(_RTF_BORDER_STYLES, key);
    const zero: boolean = key === 'brdrnone' || key === 'brdrnil' || key === 'brdrtbl';
    if (!isStyle && !zero && key !== 'brdrw' && key !== 'brdrcf' && key !== 'brdrsh') {
        return false;
    }
    const state: _RtfTableState = call.state;
    const frame: _RtfFrame = call.frame;
    const border: _RtfTableBorder = state.target === 'row' ? frame.row.borders.border(state.edge)
        : frame.pending.borders.border(state.edge);
    if (zero) {
        border.style = 'nil';
    } else if (isStyle) {
        border.style = _RTF_BORDER_STYLES[key];
    } else if (key === 'brdrw') {
        border.width = call.n / 20;
    } else if (key === 'brdrcf') {
        if (call.n === 0) {
            // Color index 0 is the automatic color. The reference gives black (DV-039).
            border.color = 'auto';
        } else if (call.colors.has(call.n)) {
            const c: { red: number; green: number; blue: number } = call.colors.get(call.n);
            border.color = hex(c.red, c.green, c.blue);
        }
    } else {
        border.shadow = true;
    }
    return true;
}

/**
 * Applies a pattern word of a cell or a row: `\clbghoriz`, `\trbgdkcross`, and the `raw` forms.
 *
 * @param {string} key - The control word without its parameter.
 * @param {Call} call - The call.
 * @returns {boolean} True when the word was taken.
 */
function applyPatternWord(key: string, call: Call): boolean {
    const row: boolean = key.indexOf('trbg') === 0;
    if (!row && key.indexOf('clbg') !== 0) {
        return false;
    }
    const name: string = 'bg' + key.substring(4).replace(/raw$/, '');
    if (!Object.prototype.hasOwnProperty.call(_RTF_PATTERN_WORDS, name)) {
        return false;
    }
    shadingOf(call, row).pattern = _RTF_PATTERN_WORDS[name];
    return true;
}

/**
 * Applies a table control word. Words that start or end rows and cells (`\trowd`, `\cell`, `\row`, `\nestcell`,
 * `\nestrow`) are not here: they change the structure and belong to the parser.
 *
 * @param {string} key - The control word without its parameter; a trailing `-` marks a negative parameter.
 * @param {string | null} value - The parameter, or null.
 * @param {_RtfTableState} state - The table state.
 * @param {_RtfColorTable} colors - The color table.
 * @returns {boolean} True when the word is a table word and was taken.
 * @private
 */
export function _applyTableWord(key: string, value: string | null, state: _RtfTableState, colors: _RtfColorTable): boolean {
    if (Object.prototype.hasOwnProperty.call(PARAGRAPH_SELECTORS, key)) {
        // A paragraph border is chosen: the following border words are the paragraph's, not the table's.
        state.target = 'none';
        return false;
    }
    const negative: boolean = key.length > 1 && key.charAt(key.length - 1) === '-';
    const base: string = negative ? key.substring(0, key.length - 1) : key;
    const amount: number = value === null ? 0 : Number(value);
    const call: Call = {
        state: state, frame: state.frame, n: negative ? -amount : amount, hasValue: value !== null, colors: colors
    };
    if (state.target !== 'none' && applyBorderKind(base, call)) {
        return true;
    }
    if (Object.prototype.hasOwnProperty.call(HANDLERS, base)) {
        HANDLERS[base](call);
        return true;
    }
    return applyPatternWord(base, call);
}
