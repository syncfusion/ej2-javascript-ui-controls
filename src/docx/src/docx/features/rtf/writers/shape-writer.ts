/* eslint-disable security/detect-object-injection -- lookups by property name into the pairs of one shape */
import { Paragraph } from '../../document/paragraph';
import { AutoShapeType } from '../../drawing/shape-types';
import { Shape } from '../../drawing/drawing-shape';
import { ShapeLine, ShapeLineKind } from '../../drawing/sp-pr';
import { TextVerticalAlignment } from '../../drawing/body-pr';
import { HorizontalOrigin, TextWrappingStyle, VerticalOrigin } from '../../images/layout-types';
import { _MAX_SHAPE_SIZE, _presetOf, _RtfShape } from '../dest/shape-state';

/** The `wp:anchor/@relativeHeight` that an anchored object gets when none is given. */
const DEFAULT_RELATIVE_HEIGHT: number = 251658240;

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
    // The RTF stacking index keeps its order relative to the default height that anchored objects start from.
    shape.zOrder = DEFAULT_RELATIVE_HEIGHT + Math.max(0, Math.floor(state.z));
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
        } else if (line !== undefined || lineWidth !== undefined) {
            shape.writeShapeLineState({
                ...current, kind: ShapeLineKind.Solid, srgbColor: line === undefined ? (current.srgbColor === undefined ? '000000' : current.srgbColor) : colorOf(line),
                widthEmu: lineWidth === undefined ? current.widthEmu : lineWidth as never
            });
        }
    }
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
