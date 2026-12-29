/* eslint-disable security/detect-object-injection -- lookups by property name into the pairs of one shape */
import { Paragraph } from '../../document/paragraph';
import { AutoShapeType } from '../../drawing/shape-types';
import { Shape } from '../../drawing/drawing-shape';
import { LineCap, ShapeLine, ShapeLineKind } from '../../drawing/sp-pr';
import { TextVerticalAlignment } from '../../drawing/body-pr';
import { HorizontalOrigin, TextWrappingStyle, VerticalOrigin } from '../../images/layout-types';
import { _MAX_SHAPE_SIZE, _presetOf, _RtfShape } from '../dest/shape-state';

/** The shadow offset (2 points) and color (gray) of a shape whose shadow does not name them. */
const DEFAULT_SHADOW_OFFSET_EMU: number = 25400;
const DEFAULT_SHADOW_COLOR: string = '808080';

/** The largest `zOrderPosition` the document model accepts. */
const MAX_Z_ORDER_POSITION: number = 4294967295;

/** The width of a shape line (0.75 point) when `lineWidth` is not given. */
const DEFAULT_LINE_WIDTH_EMU: number = 9525;

/**
 * The number a `\sv` value holds, or undefined when it is not one (a bad value is ignored, with the shape kept).
 *
 * @param {_RtfShape} shape - The shape.
 * @param {string} name - The property name.
 * @returns {number | undefined} The number.
 */
function numberOf(shape: _RtfShape, name: string): number | undefined {
    if (!Object.prototype.hasOwnProperty.call(shape.properties, name)) {
        return undefined;
    }
    const n: number = Number(shape.properties[name].trim());
    return isFinite(n) ? n : undefined;
}

/**
 * `RRGGBB` for a color property, which is stored as `0x00BBGGRR`.
 *
 * @param {number} value - The property value.
 * @returns {string} The hex color.
 */
function colorOf(value: number): string {
    const part: (n: number) => string = (n: number): string => (n < 16 ? '0' : '') + n.toString(16).toUpperCase();
    return part(value & 255) + part((value >> 8) & 255) + part((value >> 16) & 255);
}

/**
 * Writes the shadow of a shape (`fShadow`, `shadowColor`, `shadowOpacity`, `shadowOffsetX`, `shadowOffsetY`) as an outer shadow.
 * The offsets are in EMU (25400 each when not given); the distance is the length of the offset and the direction its
 * angle in whole degrees. The opacity is a 16.16 fraction; the reference keeps one half whenever the word is present.
 *
 * @param {Shape} shape - The shape.
 * @param {_RtfShape} state - The shape state.
 * @returns {void}
 */
function writeShadow(shape: Shape, state: _RtfShape): void {
    if (numberOf(state, 'fShadow') !== 1) {
        return;
    }
    const x: number | undefined = numberOf(state, 'shadowOffsetX');
    const y: number | undefined = numberOf(state, 'shadowOffsetY');
    const offsetX: number = x === undefined ? DEFAULT_SHADOW_OFFSET_EMU : x;
    const offsetY: number = y === undefined ? DEFAULT_SHADOW_OFFSET_EMU : y;
    const color: number | undefined = numberOf(state, 'shadowColor');
    const degrees: number = Math.round((Math.atan2(offsetY, offsetX) * 180) / Math.PI);
    try {
        shape.writeShapeShadowState({
            distanceEmu: Math.round(Math.sqrt(offsetX * offsetX + offsetY * offsetY)),
            direction: ((degrees % 360) + 360) % 360 * 60000,
            srgbColor: color === undefined ? DEFAULT_SHADOW_COLOR : colorOf(color),
            alpha: numberOf(state, 'shadowOpacity') === undefined ? 100000 : 50000
        });
    } catch (error) {
        // An offset or a color outside its range leaves the shape without a shadow.
    }
}

/**
 * Writes a shape (and the text box it may hold) into the paragraph and applies the properties read so far.
 *
 * @param {Paragraph} paragraph - The paragraph that holds the shape.
 * @param {_RtfShape} state - The shape state.
 * @param {Function} warn - Reports something that could not be read.
 * @returns {Shape | undefined} The shape, or undefined when none could be written.
 * @private
 */
export function _writeShape(paragraph: Paragraph, state: _RtfShape, warn: (message: string) => void): Shape | undefined {
    const width: number = (state.right - state.left) / 20;
    const height: number = (state.bottom - state.top) / 20;
    // A size above the limit is lost, as in the reference, and a shape with no size cannot be written.
    if (!(width > 0 && width <= _MAX_SHAPE_SIZE && height > 0 && height <= _MAX_SHAPE_SIZE)) {
        warn('A shape has no usable size and is not read.');
        return undefined;
    }
    const type: number | undefined = numberOf(state, 'shapeType');
    const preset: string | undefined = type === undefined ? 'rect' : _presetOf(type);
    if (preset === undefined) {
        warn('Shape type ' + type + ' is not mapped; a rectangle is written.');
    }
    const shape: Shape = paragraph.appendShape((preset === undefined ? 'rect' : preset) as AutoShapeType, width, height);
    shape.horizontalOrigin = state.horizontalOrigin === 'page' ? HorizontalOrigin.Page
        : state.horizontalOrigin === 'margin' ? HorizontalOrigin.Margin : HorizontalOrigin.Column;
    shape.verticalOrigin = state.verticalOrigin === 'page' ? VerticalOrigin.Page
        : state.verticalOrigin === 'margin' ? VerticalOrigin.Margin : VerticalOrigin.Paragraph;
    shape.horizontalPosition = state.left / 20;
    shape.verticalPosition = state.top / 20;
    const styles: { [wrap: number]: TextWrappingStyle } = {
        1: TextWrappingStyle.TopAndBottom, 2: TextWrappingStyle.Square, 3: TextWrappingStyle.None,
        4: TextWrappingStyle.Tight, 5: TextWrappingStyle.Through
    };
    if (state.wrap !== undefined && Object.prototype.hasOwnProperty.call(styles, state.wrap)) {
        shape.wrapFormat.textWrappingStyle = styles[state.wrap];
    }
    shape.isBelowText = state.behindText;
    // The position the document sorts and writes as `relativeHeight` is the `\shpz` value itself, as in the reference.
    // `zOrder` (the `z-index` of the VML fallback) takes the same value, so the two stackings agree.
    const stacking: number = Math.min(MAX_Z_ORDER_POSITION, Math.max(0, Math.floor(state.z)));
    shape.zOrderPosition = stacking;
    shape.zOrder = stacking;
    // Wrap distances: a square, tight or through wrap keeps 9 points left and right, any other wrap none, and a `dxWrapDist*` value is in EMU.
    const sideWrap: boolean = state.wrap === 2 || state.wrap === 4 || state.wrap === 5;
    const distances: Array<[string, 'distanceLeft' | 'distanceRight' | 'distanceTop' | 'distanceBottom', number]> = [
        ['dxWrapDistLeft', 'distanceLeft', sideWrap ? 9 : 0], ['dxWrapDistRight', 'distanceRight', sideWrap ? 9 : 0],
        ['dyWrapDistTop', 'distanceTop', 0], ['dyWrapDistBottom', 'distanceBottom', 0]
    ];
    distances.forEach((entry: [string, 'distanceLeft' | 'distanceRight' | 'distanceTop' | 'distanceBottom', number]): void => {
        const emu: number | undefined = numberOf(state, entry[0]);
        const points: number = emu === undefined ? entry[2] : Math.round(emu / 127) / 100;
        if (isFinite(points) && points >= 0 && points <= 1584) {
            shape.wrapFormat[entry[1]] = points;
        }
    });
    if (state.lockAnchor) {
        shape.lockAnchor = true;
    }
    const layoutInCell: number | undefined = numberOf(state, 'fLayoutInCell');
    if (layoutInCell !== undefined) {
        shape.layoutInCell = layoutInCell === 1;
    }
    const name: string | undefined = state.properties.wzName;
    if (name !== undefined && name.length > 0) {
        shape.name = name;
    }
    const description: string | undefined = state.properties.wzDescription;
    if (description !== undefined && description.length > 0) {
        shape.alternativeText = description;
    }
    const rotation: number | undefined = numberOf(state, 'rotation');
    if (rotation !== undefined) {
        shape.rotation = ((rotation / 65536) % 360 + 360) % 360;
    }
    shape.flipHorizontal = numberOf(state, 'fFlipH') === 1;
    shape.flipVertical = numberOf(state, 'fFlipV') === 1;
    const fill: number | undefined = numberOf(state, 'fillColor');
    if (numberOf(state, 'fFilled') === 0) {
        shape.writeShapeFillState({ kind: 'none' });
    } else if (fill !== undefined) {
        shape.writeShapeFillState({ kind: 'solid', srgb: colorOf(fill) });
    }
    const current: ShapeLine | undefined = shape.readShapeLineState();
    const line: number | undefined = numberOf(state, 'lineColor');
    const lineWidth: number | undefined = numberOf(state, 'lineWidth');
    if (current !== undefined) {
        if (numberOf(state, 'fLine') === 0) {
            shape.writeShapeLineState({ ...current, kind: ShapeLineKind.None });
        } else {
            // `\lineEndCapStyle`: 0 round, 1 square, 2 flat; a line that does not name one is flat, as in the reference.
            // A line with no `lineWidth` is 0.75 point (9525 EMU) wide and one with no `lineColor` is black, as in the reference.
            const capStyle: number | undefined = numberOf(state, 'lineEndCapStyle');
            shape.writeShapeLineState({
                ...current, kind: ShapeLineKind.Solid, srgbColor: line === undefined ? '000000' : colorOf(line),
                widthEmu: (lineWidth === undefined ? DEFAULT_LINE_WIDTH_EMU : lineWidth) as never,
                cap: capStyle === 0 ? LineCap.Round : capStyle === 1 ? LineCap.Square : LineCap.Flat
            });
        }
    }
    writeShadow(shape, state);
    const anchors: TextVerticalAlignment[] = [TextVerticalAlignment.Top, TextVerticalAlignment.Center, TextVerticalAlignment.Bottom];
    const anchor: number | undefined = numberOf(state, 'anchorText');
    if (anchor !== undefined && anchor >= 0 && anchor < anchors.length) {
        shape.textFrame.textVerticalAlignment = anchors[anchor];
    }
    const left: number | undefined = numberOf(state, 'dxTextLeft');
    const top: number | undefined = numberOf(state, 'dyTextTop');
    const right: number | undefined = numberOf(state, 'dxTextRight');
    const bottom: number | undefined = numberOf(state, 'dyTextBottom');
    if (left !== undefined || top !== undefined || right !== undefined || bottom !== undefined) {
        // Text margins in the file are in EMU (12700 per point); the defaults are 7.2 points left and right, 3.6 top and bottom.
        const margin: Shape['textFrame']['internalMargin'] = shape.textFrame.internalMargin;
        margin.left = left === undefined ? 7.2 : left / 12700;
        margin.top = top === undefined ? 3.6 : top / 12700;
        margin.right = right === undefined ? 7.2 : right / 12700;
        margin.bottom = bottom === undefined ? 3.6 : bottom / 12700;
    }
    return shape;
}
