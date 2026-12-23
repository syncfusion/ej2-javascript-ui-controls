import { _RtfFrame, _RtfFrameAnchor, _RtfFrameXAlign, _RtfFrameYAlign } from '../state/frame-state';
import { _RtfParagraphState } from '../state/paragraph-state';

type FrameHandler = (frame: _RtfFrame, value: string | null) => void;

/**
 * Reads a control-word parameter as a number; a missing parameter is 0.
 *
 * @param {string | null} value - The parameter, or null.
 * @returns {number} The number.
 */
function toInt(value: string | null): number {
    return value === null ? 0 : Number(value);
}

/**
 * Reads a flag word: no parameter or a non-zero parameter is on.
 *
 * @param {string | null} value - The parameter, or null.
 * @returns {boolean} True when on.
 */
function flag(value: string | null): boolean {
    return value === null || toInt(value) !== 0;
}

/**
 * Makes a handler that sets an alignment position.
 *
 * @param {_RtfFrameXAlign} align - The alignment.
 * @returns {FrameHandler} The handler.
 */
function xAlign(align: _RtfFrameXAlign): FrameHandler {
    return (frame: _RtfFrame): void => { frame.xAlign = align; frame.x = undefined; };
}

/**
 * Makes a handler that sets an alignment position.
 *
 * @param {_RtfFrameYAlign} align - The alignment.
 * @returns {FrameHandler} The handler.
 */
function yAlign(align: _RtfFrameYAlign): FrameHandler {
    return (frame: _RtfFrame): void => { frame.yAlign = align; frame.y = undefined; };
}

/**
 * Makes a handler that sets the horizontal origin.
 *
 * @param {_RtfFrameAnchor} anchor - The origin.
 * @returns {FrameHandler} The handler.
 */
function hAnchor(anchor: _RtfFrameAnchor): FrameHandler {
    return (frame: _RtfFrame): void => { frame.hAnchor = anchor; };
}

/**
 * Makes a handler that sets the vertical origin.
 *
 * @param {_RtfFrameAnchor} anchor - The origin.
 * @returns {FrameHandler} The handler.
 */
function vAnchor(anchor: _RtfFrameAnchor): FrameHandler {
    return (frame: _RtfFrame): void => { frame.vAnchor = anchor; };
}

/**
 * The paragraph-frame (positioned paragraph) control words. `\abshN` is 0 for automatic, positive for at least and
 * negative for exactly; an explicit numeric position drops an earlier alignment position and the reverse.
 */
const FRAME_HANDLERS: { [word: string]: FrameHandler } = {
    absw: (frame: _RtfFrame, value: string | null): void => { frame.width = Math.abs(toInt(value)); },
    absh: (frame: _RtfFrame, value: string | null): void => {
        const n: number = toInt(value);
        frame.height = Math.abs(n);
        frame.heightRule = n === 0 ? 'auto' : n > 0 ? 'atLeast' : 'exact';
    },
    // The lexer keeps the minus sign in the key (`\absh-1500` is the key `absh-` with the value 1500).
    'absh-': (frame: _RtfFrame, value: string | null): void => {
        frame.height = Math.abs(toInt(value));
        frame.heightRule = 'exact';
    },
    'posx-': (frame: _RtfFrame, value: string | null): void => { frame.x = -Math.abs(toInt(value)); frame.xAlign = undefined; },
    'posy-': (frame: _RtfFrame, value: string | null): void => { frame.y = -Math.abs(toInt(value)); frame.yAlign = undefined; },
    posx: (frame: _RtfFrame, value: string | null): void => { frame.x = toInt(value); frame.xAlign = undefined; },
    posxc: xAlign('center'),
    posxi: xAlign('inside'),
    posxl: xAlign('left'),
    posxo: xAlign('outside'),
    posxr: xAlign('right'),
    posy: (frame: _RtfFrame, value: string | null): void => { frame.y = toInt(value); frame.yAlign = undefined; },
    posyb: yAlign('bottom'),
    posyc: yAlign('center'),
    posyil: yAlign('inline'),
    posyin: yAlign('inside'),
    posyout: yAlign('outside'),
    posyt: yAlign('top'),
    phcol: hAnchor('text'),
    phmrg: hAnchor('margin'),
    phpg: hAnchor('page'),
    pvpara: vAnchor('text'),
    pvmrg: vAnchor('margin'),
    pvpg: vAnchor('page'),
    nowrap: (frame: _RtfFrame): void => { frame.noWrap = true; },
    dxfrtext: (frame: _RtfFrame, value: string | null): void => {
        frame.hSpace = Math.abs(toInt(value));
        frame.vSpace = Math.abs(toInt(value));
    },
    dfrmtxtx: (frame: _RtfFrame, value: string | null): void => { frame.hSpace = Math.abs(toInt(value)); },
    dfrmtxty: (frame: _RtfFrame, value: string | null): void => { frame.vSpace = Math.abs(toInt(value)); },
    absnoovrlp: (frame: _RtfFrame, value: string | null): void => { frame.noOverlap = flag(value); },
    overlay: (frame: _RtfFrame): void => { frame.overlay = true; },
    abslock: (frame: _RtfFrame, value: string | null): void => { frame.anchorLock = flag(value); },
    dropcapli: (frame: _RtfFrame, value: string | null): void => { frame.dropCapLines = Math.abs(toInt(value)); },
    dropcapt: (frame: _RtfFrame, value: string | null): void => { frame.dropCapType = toInt(value); }
};

/**
 * Applies a paragraph-frame word to the format of the paragraph being read.
 *
 * @param {string} key - The control word without its parameter.
 * @param {string | null} value - The parameter, or null.
 * @param {_RtfParagraphState} state - The paragraph state.
 * @returns {boolean} True when the word is a frame word.
 * @private
 */
export function _applyFrameWord(key: string, value: string | null, state: _RtfParagraphState): boolean {
    if (!Object.prototype.hasOwnProperty.call(FRAME_HANDLERS, key)) {
        return false;
    }
    if (state.pf.frame === undefined) {
        state.pf.frame = new _RtfFrame();
    }
    // eslint-disable-next-line security/detect-object-injection -- guarded by hasOwnProperty on a fixed table
    FRAME_HANDLERS[key](state.pf.frame, value);
    return true;
}
