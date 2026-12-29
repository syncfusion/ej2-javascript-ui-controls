/* eslint-disable security/detect-object-injection -- integer indexes and fixed edge names into small arrays and objects this module creates */
import { ParagraphAlignment } from '../../document/alignment';
import { ParagraphFormat, TabJustification, TabLeader } from '../../document/paragraph-format';
import { _writeFrame } from './frame-writer';
import { _RtfBorderEdge, _RtfParagraphBorder, _RtfParagraphFormat, _RtfTabStop, _RTF_BORDER_EDGES } from '../state/paragraph-state';

/**
 * Implementation helper.
 *
 * @param {number} value - The value.
 * @param {number} min - The min.
 * @param {number} max - The max.
 * @returns {number} The result.
 */
function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

/**
 * Implementation helper.
 *
 * @param {'left' | 'center' | 'right' | 'justify'} value - The value.
 * @returns {ParagraphAlignment} The result.
 */
function alignmentOf(value: 'left' | 'center' | 'right' | 'justify'): ParagraphAlignment {
    switch (value) {
    case 'center': return ParagraphAlignment.Center;
    case 'right': return ParagraphAlignment.Right;
    case 'justify': return ParagraphAlignment.Justify;
    default: return ParagraphAlignment.Left;
    }
}

/**
 * Implementation helper.
 *
 * @param {ParagraphFormat} target - The target.
 * @param {_RtfBorderEdge} edge - The edge.
 * @param {_RtfParagraphBorder} border - The border.
 * @returns {void}
 */
function writeBorder(target: ParagraphFormat, edge: _RtfBorderEdge, border: _RtfParagraphBorder): void {
    const face: ParagraphFormat['borders']['top'] = edge === 'top' ? target.borders.top
        : edge === 'left' ? target.borders.left
            : edge === 'bottom' ? target.borders.bottom
                : edge === 'right' ? target.borders.right
                    : edge === 'bar' ? target.borders.bar : target.borders.between;
    if (border.style !== undefined) {
        face.borderType = border.style;
    }
    if (border.width !== undefined) {
        face.lineWidth = clamp(border.width, 0, 12);
    }
    if (border.color !== undefined) {
        face.color = border.color;
    }
    if (border.space !== undefined) {
        face.space = clamp(border.space, 0, 31);
    }
}

/**
 * Copies every property that is set in `source` into a DOM paragraph format.
 * A line height is written as a multiple of single spacing (`multiple`), at least, or exactly.
 *
 * @param {ParagraphFormat} target - The DOM paragraph format.
 * @param {_RtfParagraphFormat} source - The collected format.
 * @param {boolean} forceLineSpacing - True to write the line spacing even if the source never set it
 * (the reference does this after `\sl` or `\slmult`).
 * @returns {void}
 * @private
 */
export function _writeParagraphFormat(target: ParagraphFormat, source: _RtfParagraphFormat, forceLineSpacing: boolean): void {
    if (source.alignment !== undefined) { target.horizontalAlignment = alignmentOf(source.alignment); }
    if (source.leftIndent !== undefined) { target.leftIndent = source.leftIndent; }
    if (source.rightIndent !== undefined) { target.rightIndent = source.rightIndent; }
    if (source.firstLineIndent !== undefined) { target.firstLineIndent = source.firstLineIndent; }
    if (source.spaceBefore !== undefined) { target.beforeSpacing = clamp(source.spaceBefore, 0, 1584); }
    if (source.spaceAfter !== undefined) { target.afterSpacing = clamp(source.spaceAfter, 0, 1584); }
    if (source.spaceBeforeAuto !== undefined) { target.beforeAutospacing = source.spaceBeforeAuto; }
    if (source.spaceAfterAuto !== undefined) { target.afterAutospacing = source.spaceAfterAuto; }
    if (source.lineSpacing !== undefined || source.lineRule !== undefined || forceLineSpacing) {
        const points: number = source.lineSpacing !== undefined ? source.lineSpacing : 12;
        const rule: string = source.lineRule !== undefined ? source.lineRule : 'multiple';
        if (rule === 'multiple') {
            target.lineSpacingRule = 'auto';
            target.lineSpacingCount = clamp(points / 12, 0, 100);
        } else {
            target.lineSpacingRule = rule === 'exactly' ? 'exact' : 'atLeast';
            target.lineSpacing = clamp(Math.abs(points), 0.7, 1584);
        }
    }
    if (source.keepLines !== undefined) { target.keepLines = source.keepLines; }
    if (source.keepFollow !== undefined) { target.keepFollow = source.keepFollow; }
    if (source.pageBreakBefore !== undefined) { target.pageBreakBefore = source.pageBreakBefore; }
    if (source.pageBreakAfter !== undefined) { target.pageBreakAfter = source.pageBreakAfter; }
    if (source.widowControl !== undefined) { target.widowControl = source.widowControl; }
    if (source.suppressLineNumbers !== undefined) { target.suppressLineNumbers = source.suppressLineNumbers; }
    if (source.suppressAutoHyphens !== undefined) { target.suppressAutoHyphens = source.suppressAutoHyphens; }
    if (source.wordWrap !== undefined) { target.wordWrap = source.wordWrap; }
    if (source.autoSpaceDE !== undefined) { target.autoSpaceDE = source.autoSpaceDE; }
    if (source.autoSpaceDN !== undefined) { target.autoSpaceDN = source.autoSpaceDN; }
    if (source.contextualSpacing !== undefined) { target.contextualSpacing = source.contextualSpacing; }
    if (source.mirrorIndents !== undefined) { target.mirrorIndents = source.mirrorIndents; }
    if (source.bidi !== undefined) { target.bidi = source.bidi; }
    if (source.outlineLevel !== undefined) { target.outlineLevel = source.outlineLevel; }
    if (source.backColor !== undefined) { target.backColor = source.backColor; }
    if (source.foreColor !== undefined) { target.foreColor = source.foreColor; }
    if (source.shadingPattern !== undefined) { target.shadingPattern = source.shadingPattern; }
    for (let i: number = 0; i < _RTF_BORDER_EDGES.length; i++) {
        const border: _RtfParagraphBorder | undefined = source.read(_RTF_BORDER_EDGES[i]);
        if (border !== undefined) {
            writeBorder(target, _RTF_BORDER_EDGES[i], border);
        }
    }
    if (source.frame !== undefined) {
        _writeFrame(target, source.frame);
    }
}

/**
 * Adds tab stops to a DOM paragraph format, then a "clear" stop for each stop of the paragraph's style that the
 * paragraph does not restate (an RTF paragraph does not inherit style tabs unless it repeats them).
 *
 * @param {ParagraphFormat} target - The DOM paragraph format.
 * @param {ReadonlyArray<_RtfTabStop>} stops - The stops of the paragraph.
 * @param {ReadonlyArray<number>} styleTabs - Positions of the tab stops the paragraph style defines.
 * @returns {void}
 * @private
 */
export function _writeTabs(target: ParagraphFormat, stops: ReadonlyArray<_RtfTabStop>, styleTabs: ReadonlyArray<number>): void {
    for (let i: number = 0; i < stops.length; i++) {
        const stop: _RtfTabStop = stops[i];
        target.tabs.addTab(clamp(stop.position, 0, 1584), stop.justification, stop.leader);
    }
    for (let i: number = 0; i < styleTabs.length; i++) {
        let restated: boolean = false;
        for (let j: number = 0; j < stops.length; j++) {
            if (stops[j].position === styleTabs[i]) {
                restated = true;
            }
        }
        if (!restated) {
            target.tabs.addTab(clamp(styleTabs[i], 0, 1584), TabJustification.Clear, TabLeader.NoLeader);
        }
    }
}
