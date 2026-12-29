/**
 * `w:framePr/@w:hRule`.
 *
 * @private
 */
export type _RtfFrameHeightRule = 'auto' | 'atLeast' | 'exact';

/**
 * `w:framePr/@w:xAlign`.
 *
 * @private
 */
export type _RtfFrameXAlign = 'left' | 'center' | 'right' | 'inside' | 'outside';

/**
 * `w:framePr/@w:yAlign`.
 *
 * @private
 */
export type _RtfFrameYAlign = 'inline' | 'top' | 'center' | 'bottom' | 'inside' | 'outside';

/**
 * `w:framePr/@w:hAnchor` and `@w:vAnchor`.
 *
 * @private
 */
export type _RtfFrameAnchor = 'text' | 'margin' | 'page';

/**
 * The positioned-paragraph (text frame) properties of one RTF paragraph. A member stays undefined until its control word
 * is read, so an absent property differs from an explicit zero. Lengths are twips, as in the RTF source, and a numeric
 * position is kept apart from an alignment position (the last one read wins, as in the RTF specification).
 *
 * @private
 */
export class _RtfFrame {
    width: number | undefined = undefined;
    /** Absolute value of `\abshN`; the rule says whether it is a minimum or exact. */
    height: number | undefined = undefined;
    heightRule: _RtfFrameHeightRule | undefined = undefined;
    x: number | undefined = undefined;
    xAlign: _RtfFrameXAlign | undefined = undefined;
    hAnchor: _RtfFrameAnchor | undefined = undefined;
    y: number | undefined = undefined;
    yAlign: _RtfFrameYAlign | undefined = undefined;
    vAnchor: _RtfFrameAnchor | undefined = undefined;
    hSpace: number | undefined = undefined;
    vSpace: number | undefined = undefined;
    /** `\nowrap` is true: text does not wrap beside the frame. */
    noWrap: boolean | undefined = undefined;
    /** `\absnoovrlpN`: true when the frame must not overlap another positioned object. */
    noOverlap: boolean | undefined = undefined;
    /** `\overlay`. */
    overlay: boolean | undefined = undefined;
    /** `\abslockN`. */
    anchorLock: boolean | undefined = undefined;
    /** `\dropcaptN`: 0 none, 1 in text, 2 in margin. */
    dropCapType: number | undefined = undefined;
    /** `\dropcapliN`. */
    dropCapLines: number | undefined = undefined;

    /**
     * Makes an independent copy.
     *
     * @returns {_RtfFrame} The copy.
     */
    clone(): _RtfFrame {
        const copy: _RtfFrame = new _RtfFrame();
        copy.width = this.width;
        copy.height = this.height;
        copy.heightRule = this.heightRule;
        copy.x = this.x;
        copy.xAlign = this.xAlign;
        copy.hAnchor = this.hAnchor;
        copy.y = this.y;
        copy.yAlign = this.yAlign;
        copy.vAnchor = this.vAnchor;
        copy.hSpace = this.hSpace;
        copy.vSpace = this.vSpace;
        copy.noWrap = this.noWrap;
        copy.noOverlap = this.noOverlap;
        copy.overlay = this.overlay;
        copy.anchorLock = this.anchorLock;
        copy.dropCapType = this.dropCapType;
        copy.dropCapLines = this.dropCapLines;
        return copy;
    }
}
